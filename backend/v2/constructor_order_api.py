"""Client handoff and administrator-only archive, grouped by the real sender."""
from urllib.parse import quote

from fastapi import APIRouter, Query, Request, Response

from . import order_revisions
from .calculation_models import SubmitRequest
from .constructor_access import require_design
from .constructor_telegram import configured_destination
from .db import transaction
from .domain_api import require
from .events import record_event
from .files import read_verified
from .security import error, identity, verified
from .storage import VolumeStore


def archive_access(conn, request):
    user = identity(conn, request)
    if user['roles'] != {'admin'}:
        error(403, 'PERMISSION_DENIED')
    require(conn, user, 'orders.read')
    require(conn, user, 'customers.pii.read')
    verified(user)
    return user


def router(settings):
    api = APIRouter(prefix='/api/v2')

    @api.post('/orders/{order_id}/submit-constructor')
    def submit_constructor(order_id: str, body: SubmitRequest, request: Request):
        with transaction(settings) as conn:
            user = identity(conn, request)
            require(conn, user, 'orders.submit', order_id=order_id)
            require_design(conn, user)
            verified(user)
            return order_revisions.submit(conn, settings, user['user_id'], order_id, body,
                request.headers.get('idempotency-key'), request.headers.get('if-match'), constructor_only=True)

    @api.get('/admin/constructor-orders')
    def archive(request: Request, before: str = Query('', max_length=80)):
        with transaction(settings) as conn:
            archive_access(conn, request)
            cursor = None
            if before:
                cursor = conn.execute('''SELECT submitted_at, order_id FROM mf_constructor_order_handoffs
                    WHERE order_id=%s AND submitted_at IS NOT NULL''', (before,)).fetchone()
                if not cursor:
                    error(404, 'CONSTRUCTOR_ORDER_NOT_FOUND')
            rows = conn.execute('''SELECT h.order_id, h.project_name, h.project_version, h.sender_id,
                h.sender_email, h.sender_name, h.sender_company, h.submitted_at, h.status, h.delivery_error,
                h.telegram_message_id, o.display_number, f.original_name AS filename
                FROM mf_constructor_order_handoffs h JOIN mf_orders o USING(order_id)
                LEFT JOIN mf_files f ON f.file_id=h.file_id AND f.status='ready'
                WHERE h.submitted_at IS NOT NULL
                    AND (%s::timestamptz IS NULL OR (h.submitted_at, h.order_id)<(%s,%s))
                ORDER BY h.submitted_at DESC, h.order_id DESC LIMIT 101''',
                (cursor['submitted_at'], cursor['submitted_at'], cursor['order_id']) if cursor else (None,None,None)).fetchall()
            return {'items': rows[:100], 'next': rows[99]['order_id'] if len(rows) > 100 else None,
                    'telegram_configured': configured_destination() is not None}

    @api.api_route('/admin/constructor-orders/{order_id}/file', methods=['GET', 'HEAD'])
    def archive_file(order_id: str, request: Request):
        with transaction(settings) as conn:
            user = archive_access(conn, request)
            row = conn.execute('''SELECT f.file_id, f.original_name FROM mf_constructor_order_handoffs AS h
                JOIN mf_files AS f ON f.file_id=h.file_id AND f.order_id=h.order_id AND f.revision_id=h.revision_id
                WHERE h.order_id=%s AND h.submitted_at IS NOT NULL AND f.status='ready'
                  AND f.kind='internal' AND f.classification='internal' ''', (order_id,)).fetchone()
            if not row:
                error(404, 'CONSTRUCTOR_DOCUMENT_UNAVAILABLE')
            try:
                data = read_verified(conn, VolumeStore(settings.storage_root), row['file_id'])
            except (OSError, ValueError):
                error(409, 'CONSTRUCTOR_DOCUMENT_UNAVAILABLE')
            record_event(conn, settings, actor=user['user_id'], action='file.accessed', object_type='file',
                         object_id=row['file_id'], reason='Administrator downloaded 3D order document')
            return Response(b'' if request.method=='HEAD' else data, media_type='application/json', headers={
                'Content-Disposition': "attachment; filename*=UTF-8''" + quote(row['original_name'], safe=''),
                'Content-Length': str(len(data)), 'Accept-Ranges': 'none',
            })

    @api.post('/admin/constructor-orders/{order_id}/retry')
    def retry(order_id: str, request: Request):
        with transaction(settings) as conn:
            user = archive_access(conn, request)
            row = conn.execute('''UPDATE mf_constructor_order_handoffs
                SET status=CASE WHEN file_id IS NULL OR delivery_error='CONSTRUCTOR_DOCUMENT_UNAVAILABLE'
                                THEN 'pending' ELSE 'queued' END,
                    file_id=CASE WHEN delivery_error='CONSTRUCTOR_DOCUMENT_UNAVAILABLE' THEN NULL ELSE file_id END,
                    delivery_error=NULL, next_attempt_at=now()
                WHERE order_id=%s AND status IN ('failed','uncertain') RETURNING status''', (order_id,)).fetchone()
            if not row:
                error(409, 'CONSTRUCTOR_RETRY_UNAVAILABLE')
            record_event(conn, settings, actor=user['user_id'], action='constructor.order.retry', object_type='order',
                         object_id=order_id, reason='Administrator retried a 3D order delivery')
            return row

    return api
