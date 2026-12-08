"""Deliver frozen orders from the durable queue without starting production."""
import asyncio
import json
import logging
from uuid import uuid4

from .constructor_document import document_name, materials_for_scene, render_document
from .constructor_orders import ASSEMBLY_POSITION_ORDER
from .constructor_telegram import caption, configured_destination, cutting_keyboard, send_document
from .db import transaction
from .files import read_verified, save_private_file
from .storage import VolumeStore

logger = logging.getLogger(__name__)


def claim(settings, can_send):
    with transaction(settings) as conn:
        # A cutting handoff can retry unconfirmed delivery once using the same revision.
        conn.execute('''UPDATE mf_constructor_order_handoffs h SET
            status=CASE WHEN h.status='building' THEN 'pending'
                        WHEN (h.kind='commercial_cut' OR o.project_production_route IS NOT NULL)
                             AND NOT h.cut_uncertain_retried THEN 'queued'
                        ELSE 'uncertain' END,
            cut_uncertain_retried=h.cut_uncertain_retried OR
                (h.status='sending' AND (h.kind='commercial_cut' OR o.project_production_route IS NOT NULL)),
            lease_id=NULL, lease_until=NULL, next_attempt_at=now()
            FROM mf_orders o WHERE o.order_id=h.order_id AND h.status IN ('building','sending') AND h.lease_until<=now()''')
        return conn.execute('''WITH next_order AS (
            SELECT order_id FROM mf_constructor_order_handoffs
            WHERE (status='pending' OR (%s AND status='queued')) AND next_attempt_at<=now()
            ORDER BY next_attempt_at, submitted_at, order_id FOR UPDATE SKIP LOCKED LIMIT 1
        ) UPDATE mf_constructor_order_handoffs AS h SET
            status=CASE WHEN h.status='pending' THEN 'building' ELSE 'sending' END,
            lease_id=%s, lease_until=now()+interval '3 minutes', delivery_error=NULL
            FROM next_order AS candidate JOIN mf_orders o USING(order_id)
            WHERE h.order_id=candidate.order_id RETURNING h.*,o.display_number,o.project_production_route''',
            (can_send, uuid4())).fetchone()


def finish(settings, row, state, *, error=None, message_id=None, wait=0, retried=False):
    with transaction(settings) as conn:
        conn.execute('''UPDATE mf_constructor_order_handoffs
            SET status=%s, delivery_error=%s, telegram_message_id=%s,
                next_attempt_at=now()+make_interval(secs=>%s), lease_id=NULL, lease_until=NULL,
                cut_uncertain_retried=cut_uncertain_retried OR %s
            WHERE order_id=%s AND lease_id=%s''',
            (state, error, message_id, wait, retried, row['order_id'], row['lease_id']))


def build_file(settings, row, site_origin=''):
    upload_digest = None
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
            data = render_document(row, materials, legacy_module_order=not row['scene'].get(ASSEMBLY_POSITION_ORDER))
            if site_origin == 'https://www.martinforest.by':
                from .assembly_drilling import attach_delivery
                data, upload_digest = attach_delivery(data, row['order_id'])
            mime='application/json'

    def bind_file(conn, file_id):
        updated = conn.execute('''UPDATE mf_constructor_order_handoffs SET
            status='queued', file_id=%s, next_attempt_at=now(), lease_id=NULL, lease_until=NULL
            WHERE order_id=%s AND lease_id=%s RETURNING order_id''',
            (file_id, row['order_id'], row['lease_id'])).fetchone()
        if not updated:
            raise ValueError('CONSTRUCTOR_ORDER_LEASE_EXPIRED')
        if upload_digest:
            conn.execute('''INSERT INTO mf_assembly_native_reports (order_id,revision_id,token_digest)
                VALUES (%s,%s,%s)
                ON CONFLICT (order_id,revision_id) DO UPDATE SET token_digest=excluded.token_digest,
                       expires_at=excluded.expires_at
                WHERE mf_assembly_native_reports.report IS NULL''',(row['order_id'],row['revision_id'],upload_digest))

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
    revision = calculation['input_snapshot']['revision']
    warnings = (revision.get('project_production') or {}).get('warnings',[])
    return {'material_count':len(result['sheet_estimates']), 'detail_count':sum(d['qty'] for d in revision['details']),
            'total':result['total'] if not warnings else None,'calculated_part':result['calculated_part'],
            'currency':result['currency'],'warnings':warnings}


def dispatch_cut_excel(settings, destination, transport):
    with transaction(settings) as conn:
        conn.execute("""UPDATE mf_cut_excel_delivery SET
            status=CASE WHEN uncertain_retried THEN 'uncertain' ELSE 'queued' END,
            uncertain_retried=true,lease_id=NULL,lease_until=NULL
            WHERE status='sending' AND lease_until<=now()""")
        row = conn.execute('''WITH next_file AS (
            SELECT d.revision_id,d.file_id,h.telegram_message_id,o.display_number,f.original_name
            FROM mf_cut_excel_delivery d
            JOIN mf_constructor_order_handoffs h USING(order_id,revision_id)
            JOIN mf_orders o USING(order_id) JOIN mf_files f ON f.file_id=d.file_id
            WHERE d.status='queued' AND d.next_attempt_at<=now() AND h.status='sent'
            ORDER BY d.next_attempt_at,f.created_at,d.file_id FOR UPDATE OF d SKIP LOCKED LIMIT 1
        ) UPDATE mf_cut_excel_delivery d SET status='sending',lease_id=%s,lease_until=now()+interval '3 minutes'
            FROM next_file n WHERE d.revision_id=n.revision_id AND d.file_id=n.file_id
            RETURNING d.*,n.telegram_message_id AS reply_to,n.display_number,n.original_name''',(uuid4(),)).fetchone()
        if not row:
            return False
        try:
            data = read_verified(conn, VolumeStore(settings.storage_root), row['file_id'])
        except (OSError,ValueError):
            data = None

    outcome,result = ('failed',None) if data is None else transport(
        destination,data,row['original_name'],'Исходный Excel · '+row['display_number'],reply_to=row['reply_to'])
    retried = outcome=='uncertain' and not row['uncertain_retried']
    state = 'queued' if outcome=='retry' or retried else outcome
    delay = result if outcome=='retry' else 5 if retried else 0
    with transaction(settings) as conn:
        conn.execute('''UPDATE mf_cut_excel_delivery SET status=%s,telegram_message_id=%s,lease_id=NULL,lease_until=NULL,
            next_attempt_at=now()+make_interval(secs=>%s),uncertain_retried=uncertain_retried OR %s
            WHERE revision_id=%s AND file_id=%s AND lease_id=%s''',
            (state,result if state=='sent' else None,delay,retried,row['revision_id'],row['file_id'],row['lease_id']))
    if state in {'failed','uncertain'}:
        logger.warning('Cutting Excel delivery %s for %s',state,row['display_number'])
    return True


def dispatch_one(settings, *, destination=None, transport=send_document, site_origin=''):
    row = claim(settings, can_send=destination is not None)
    if not row:
        return dispatch_cut_excel(settings,destination,transport) if destination else False
    if row['status'] == 'building':
        try:
            build_file(settings, row, site_origin)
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
    options={}
    reviewable=row['kind']=='commercial_cut' or bool(row['project_production_route'])
    if reviewable and destination.operator_id:
        options['reply_markup']=cutting_keyboard(row['revision_id'])
    outcome, result = transport(destination, data, filename(row), caption(row, document, site_origin=site_origin), **options)
    if outcome == 'sent':
        finish(settings, row, 'sent', message_id=result)
    elif outcome == 'retry':
        finish(settings, row, 'queued', error='TELEGRAM_RATE_LIMIT', wait=result)
    elif outcome == 'uncertain' and reviewable and not row['cut_uncertain_retried']:
        logger.info('Retrying unconfirmed cutting delivery for %s',row['display_number'])
        finish(settings,row,'queued',error='TELEGRAM_DELIVERY_UNKNOWN',wait=5,retried=True)
    else:
        logger.warning('Telegram delivery %s for %s',outcome,row['display_number'])
        finish(settings, row, outcome, error='TELEGRAM_REJECTED' if outcome == 'failed' else 'TELEGRAM_DELIVERY_UNKNOWN')
    return True


async def run_worker(settings, *, site_origin):
    destination = configured_destination()
    review_worker = None
    if destination:
        if destination.operator_id:
            from .commercial_telegram_review import run_review_worker
            review_worker = asyncio.create_task(run_review_worker(settings,destination))
        else:
            logger.warning('Cutting review needs a Telegram operator for this chat')
    try:
        while True:
            try:
                worked = await asyncio.to_thread(dispatch_one, settings, destination=destination, site_origin=site_origin)
            except Exception:
                logger.warning('Order worker will retry its queue')
                worked = False
            await asyncio.sleep(.2 if worked else 1)
    finally:
        if review_worker:
            review_worker.cancel()
            await asyncio.gather(review_worker,return_exceptions=True)
