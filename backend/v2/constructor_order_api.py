"""Client handoff and administrator-only archive, grouped by the real sender."""
import os
import re
from secrets import compare_digest
from typing import Literal
from urllib.parse import quote
from uuid import UUID

from fastapi import APIRouter, Query, Request, Response

from . import order_revisions
from .calculation_models import ConstructorSubmit, ReasonRequest
from .constructor_access import require_commercial_cut, require_design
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


def folder_access(request):
    token = os.environ.get('MF_CONSTRUCTOR_FOLDER_TOKEN', '')
    authorization = request.headers.get('authorization', '').encode()
    if not re.fullmatch(r'[a-f0-9]{64}', token) or not compare_digest(authorization, f'Bearer {token}'.encode()):
        error(403, 'PERMISSION_DENIED')


def archive_cursor(conn, before, kind='constructor'):
    if not before:
        return (None, None, None)
    cursor = conn.execute('''SELECT submitted_at, order_id FROM mf_constructor_order_handoffs
        WHERE order_id=%s AND kind=%s AND submitted_at IS NOT NULL''', (str(before),kind)).fetchone()
    if not cursor:
        error(404, 'CONSTRUCTOR_ORDER_NOT_FOUND')
    return (cursor['submitted_at'], cursor['submitted_at'], cursor['order_id'])


READY_ARCHIVE_FILES = '''FROM mf_constructor_order_handoffs AS h
    JOIN mf_orders AS o USING (order_id)
    JOIN mf_files AS f ON f.file_id=h.file_id AND f.order_id=h.order_id AND f.revision_id=h.revision_id
    WHERE h.submitted_at IS NOT NULL AND f.status='ready'
    AND f.kind='internal' AND f.classification='internal' '''


def archive_document(conn, settings, order_id, kind=None):
    row = conn.execute('SELECT f.file_id, f.original_name, f.mime_type ' + READY_ARCHIVE_FILES +
                       'AND h.order_id=%s AND (%s::text IS NULL OR h.kind=%s)', (str(order_id),kind,kind)).fetchone()
    if not row:
        error(404, 'CONSTRUCTOR_DOCUMENT_UNAVAILABLE')
    try:
        data = read_verified(conn, VolumeStore(settings.storage_root), row['file_id'])
    except (OSError, ValueError):
        error(409, 'CONSTRUCTOR_DOCUMENT_UNAVAILABLE')
    return row, data


def document_response(row, data, *, head=False):
    return Response(b'' if head else data, media_type=row['mime_type'], headers={
        'Content-Disposition': "attachment; filename*=UTF-8''" + quote(row['original_name'], safe=''),
        'Content-Length': str(len(data)), 'Accept-Ranges': 'none',
    })


def router(settings):
    api = APIRouter(prefix='/api/v2')

    @api.post('/orders/{order_id}/submit-constructor')
    def submit_constructor(order_id: str, body: ConstructorSubmit, request: Request):
        with transaction(settings) as conn:
            user = identity(conn, request)
            require(conn, user, 'orders.submit', order_id=order_id)
            require_design(conn, user)
            require_commercial_cut(conn, user)
            verified(user)
            return order_revisions.submit(conn, settings, user['user_id'], order_id, body,
                request.headers.get('idempotency-key'), request.headers.get('if-match'), constructor_only=True)

    @api.get('/admin/constructor-orders')
    def archive(request: Request, before: str = Query('', max_length=80), kind: Literal['constructor','commercial_cut']='constructor'):
        with transaction(settings) as conn:
            archive_access(conn, request)
            rows = conn.execute('''SELECT h.order_id, h.project_name, h.project_version, h.sender_id, h.kind,
                h.sender_email, h.sender_name, h.sender_company, h.submitted_at, h.status, h.delivery_error,
                h.hardware_supply, h.hardware_note, h.telegram_message_id, o.display_number,
                o.workflow_status, o.cut_taken_at, o.cut_return_reason, f.original_name AS filename
                FROM mf_constructor_order_handoffs h JOIN mf_orders o USING(order_id)
                LEFT JOIN mf_files f ON f.file_id=h.file_id AND f.status='ready'
                WHERE h.submitted_at IS NOT NULL AND h.kind=%s
                    AND (%s::timestamptz IS NULL OR (h.submitted_at, h.order_id)<(%s,%s))
                ORDER BY h.submitted_at DESC, h.order_id DESC LIMIT 101''',
                (kind,*archive_cursor(conn, before, kind))).fetchall()
            return {'items': rows[:100], 'next': rows[99]['order_id'] if len(rows) > 100 else None,
                    'telegram_configured': configured_destination() is not None}

    @api.api_route('/admin/constructor-orders/{order_id}/file', methods=['GET', 'HEAD'])
    def archive_file(order_id: str, request: Request):
        with transaction(settings) as conn:
            user = archive_access(conn, request)
            row, data = archive_document(conn, settings, order_id)
            record_event(conn, settings, actor=user['user_id'], action='file.accessed', object_type='file',
                         object_id=row['file_id'], reason='Administrator downloaded a production handoff document')
            return document_response(row, data, head=request.method == 'HEAD')

    @api.post('/admin/commercial-cut/{order_id}/accept')
    def accept_cut(order_id:str,request:Request):
        with transaction(settings) as conn:
            user=archive_access(conn,request);require(conn,user,'orders.review',order_id=order_id)
            order=order_revisions.locked(conn,order_id)
            if not order['commercial_cut'] or order['workflow_status'] not in {'submitted','review'}:
                error(409,'CUT_REVIEW_UNAVAILABLE')
            row,data=archive_document(conn,settings,order_id,kind='commercial_cut')
            if not order['cut_taken_at']:
                conn.execute('''UPDATE mf_orders SET workflow_status='review',cut_taken_at=now(),updated_at=now(),
                    optimistic_lock_version=optimistic_lock_version+1 WHERE order_id=%s''',(order_id,))
                record_event(conn,settings,actor=user['user_id'],action='commercial_cut.order.accepted',object_type='order',
                             object_id=order_id,reason='Downloaded the cutting file and accepted the order')
            return document_response(row,data)

    @api.post('/admin/commercial-cut/{order_id}/return')
    def return_cut(order_id:str,body:ReasonRequest,request:Request):
        reason=body.reason.strip()
        if len(reason)<3: error(422,'VALIDATION_ERROR')
        with transaction(settings) as conn:
            user=archive_access(conn,request);require(conn,user,'orders.review',order_id=order_id)
            order=order_revisions.locked(conn,order_id)
            if not order['commercial_cut'] or order['workflow_status'] not in {'submitted','review'}:
                error(409,'CUT_REVIEW_UNAVAILABLE')
            handoff=conn.execute('SELECT status FROM mf_constructor_order_handoffs WHERE order_id=%s FOR UPDATE',(order_id,)).fetchone()
            if not handoff or handoff['status'] in {'building','sending'}:
                error(409,'CUT_DELIVERY_IN_PROGRESS')
            conn.execute("UPDATE mf_constructor_order_handoffs SET status='returned' WHERE order_id=%s",(order_id,))
            result=conn.execute('''UPDATE mf_orders SET workflow_status='draft',cut_taken_at=NULL,cut_return_reason=%s,
                updated_at=now(),optimistic_lock_version=optimistic_lock_version+1 WHERE order_id=%s
                RETURNING workflow_status,cut_return_reason''',(reason,order_id)).fetchone()
            record_event(conn,settings,actor=user['user_id'],action='commercial_cut.order.returned',object_type='order',
                         object_id=order_id,reason=reason)
            return result

    @api.get('/agent/constructor-orders')
    def folder_archive(request: Request, before: UUID | None = None):
        folder_access(request)
        with transaction(settings) as conn:
            rows = conn.execute('''SELECT h.order_id, h.sender_id, h.sender_email, h.submitted_at,
                o.display_number, f.sha256 ''' + READY_ARCHIVE_FILES + '''
                AND h.kind='constructor' AND (%s::timestamptz IS NULL OR (h.submitted_at, h.order_id)<(%s,%s))
                ORDER BY h.submitted_at DESC, h.order_id DESC LIMIT 101''',
                archive_cursor(conn, before)).fetchall()
            return {'items': rows[:100], 'next': rows[99]['order_id'] if len(rows) > 100 else None}

    @api.get('/agent/constructor-orders/{order_id}/file')
    def folder_archive_file(order_id: UUID, request: Request):
        folder_access(request)
        with transaction(settings) as conn:
            row, data = archive_document(conn, settings, order_id, kind='constructor')
            return document_response(row, data)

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
