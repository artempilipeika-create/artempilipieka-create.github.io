"""Deliver frozen orders from the durable queue without starting production."""
import asyncio
import json
import logging
from uuid import uuid4

from .constructor_document import document_name, materials_for_scene, render_document
from .constructor_telegram import caption, configured_destination, send_document
from .db import transaction
from .files import read_verified, save_private_file
from .storage import VolumeStore

logger = logging.getLogger(__name__)


def claim(settings, can_send):
    with transaction(settings) as conn:
        # A crashed renderer can safely try again. A crashed Telegram request could
        # have delivered already, so only a person can choose to send it again.
        conn.execute('''UPDATE mf_constructor_order_handoffs SET
            status=CASE WHEN status='building' THEN 'pending' ELSE 'uncertain' END,
            lease_id=NULL, lease_until=NULL, next_attempt_at=now()
            WHERE status IN ('building','sending') AND lease_until<=now()''')
        return conn.execute('''WITH next_order AS (
            SELECT order_id FROM mf_constructor_order_handoffs
            WHERE (status='pending' OR (%s AND status='queued')) AND next_attempt_at<=now()
            ORDER BY next_attempt_at, submitted_at, order_id FOR UPDATE SKIP LOCKED LIMIT 1
        ) UPDATE mf_constructor_order_handoffs AS h SET
            status=CASE WHEN h.status='pending' THEN 'building' ELSE 'sending' END,
            lease_id=%s, lease_until=now()+interval '3 minutes', delivery_error=NULL
            FROM next_order AS candidate JOIN mf_orders o USING(order_id)
            WHERE h.order_id=candidate.order_id RETURNING h.*,o.display_number''',
            (can_send, uuid4())).fetchone()


def finish(settings, row, state, *, error=None, message_id=None, wait=0):
    with transaction(settings) as conn:
        conn.execute('''UPDATE mf_constructor_order_handoffs
            SET status=%s, delivery_error=%s, telegram_message_id=%s,
                next_attempt_at=now()+make_interval(secs=>%s), lease_id=NULL, lease_until=NULL
            WHERE order_id=%s AND lease_id=%s''',
            (state, error, message_id, wait, row['order_id'], row['lease_id']))


def build_file(settings, row):
    with transaction(settings) as conn:
        if row['kind']=='commercial_cut':
            from .commercial_native import render
            from .calculation_service import get as get_calculation
            from .order_revisions import get as get_revision
            order=conn.execute('SELECT * FROM mf_orders WHERE order_id=%s',(row['order_id'],)).fetchone()
            revision=get_revision(conn,row['order_id'],row['revision_id'])
            data=render(order,revision,get_calculation(conn,row['calculation_id']))
            mime='application/xml'
        else:
            materials = materials_for_scene(conn, row['scene'], row['catalogue_release_id'])
            data = render_document(row, materials)
            mime='application/json'

    def bind_file(conn, file_id):
        updated = conn.execute('''UPDATE mf_constructor_order_handoffs SET
            status='queued', file_id=%s, next_attempt_at=now(), lease_id=NULL, lease_until=NULL
            WHERE order_id=%s AND lease_id=%s RETURNING order_id''',
            (file_id, row['order_id'], row['lease_id'])).fetchone()
        if not updated:
            raise ValueError('CONSTRUCTOR_ORDER_LEASE_EXPIRED')

    save_private_file(settings, VolumeStore(settings.storage_root), actor=row['sender_id'],
                      order_id=row['order_id'], revision_id=row['revision_id'], data=data,
                      name=filename(row), kind='internal', mime=mime, on_ready=bind_file)


def filename(row):
    if row.get('kind')=='commercial_cut':
        return row['display_number']+'.oblx'
    return document_name(row['order_id'],row['project_name'])


def cutting_summary(conn, calculation_id):
    from .calculation_service import get as get_calculation

    calculation = get_calculation(conn, calculation_id)
    result = calculation['result']
    details = calculation['input_snapshot']['revision']['details']
    return {'material_count':len(result['sheet_estimates']), 'detail_count':sum(d['qty'] for d in details),
            'total':result['total'],'calculated_part':result['calculated_part'],'currency':result['currency']}


def dispatch_one(settings, *, destination=None, transport=send_document, site_origin=''):
    row = claim(settings, can_send=destination is not None)
    if not row:
        return False
    if row['status'] == 'building':
        try:
            build_file(settings, row)
        except Exception as exc:
            # Do not log project data, file contents, or provider credentials.
            code = 'COMMERCIAL_CUT_EXPORT_FAILED' if row['kind']=='commercial_cut' else 'CONSTRUCTOR_EXPORT_FAILED'
            if str(exc)=='CONSTRUCTOR_MATERIAL_UNAVAILABLE': code='CONSTRUCTOR_MATERIAL_UNAVAILABLE'
            logger.warning('Order document failed: %s (%s)', row['order_id'], code)
            finish(settings, row, 'failed', error=code)
        return True
    try:
        with transaction(settings) as conn:
            data = read_verified(conn, VolumeStore(settings.storage_root), row['file_id'])
            document = cutting_summary(conn,row['calculation_id']) if row['kind']=='commercial_cut' else json.loads(data)
    except (OSError, ValueError):
        finish(settings, row, 'failed', error='CONSTRUCTOR_DOCUMENT_UNAVAILABLE')
        return True
    outcome, result = transport(destination, data, filename(row), caption(row, document, site_origin=site_origin))
    if outcome == 'sent':
        finish(settings, row, 'sent', message_id=result)
    elif outcome == 'retry':
        finish(settings, row, 'queued', error='TELEGRAM_RATE_LIMIT', wait=result)
    else:
        finish(settings, row, outcome, error='TELEGRAM_REJECTED' if outcome == 'failed' else 'TELEGRAM_DELIVERY_UNKNOWN')
    return True


async def run_worker(settings, *, site_origin):
    destination = configured_destination()
    while True:
        try:
            worked = await asyncio.to_thread(dispatch_one, settings, destination=destination, site_origin=site_origin)
        except Exception:
            logger.warning('3D order worker will retry its queue')
            worked = False
        await asyncio.sleep(.2 if worked else 5)
