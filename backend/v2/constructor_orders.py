"""Bind a saved design to an order without exposing its production file."""
from psycopg.types.json import Jsonb

from .events import record_event


def capture_scene(conn, order_id, source, project, release):
    # Older generic modules can still be submitted through the legacy cut-list path.
    if not any(item.get('bazis_file') or item.get('module_type') == 'blank'
               for item in project['scene'].get('items', ())):
        conn.execute("DELETE FROM mf_constructor_order_handoffs WHERE order_id=%s AND status='draft'", (order_id,))
        return
    conn.execute('''INSERT INTO mf_constructor_order_handoffs
        (order_id, project_id, project_version, project_name, scene, catalogue_release_id)
        VALUES (%s,%s,%s,%s,%s,%s)
        ON CONFLICT (order_id) DO UPDATE SET project_id=excluded.project_id, project_version=excluded.project_version,
            project_name=excluded.project_name, scene=excluded.scene, catalogue_release_id=excluded.catalogue_release_id
            WHERE mf_constructor_order_handoffs.status='draft' ''',
        (order_id, source.project_id, source.version, project['name'], Jsonb(project['scene']), release))


def order_handoff(conn, order_id):
    return conn.execute("SELECT status, file_id FROM mf_constructor_order_handoffs WHERE order_id=%s AND kind='constructor'",
                        (order_id,)).fetchone()


def queue_cut_handoff(conn, settings, order, revision, calculation, actor):
    from .commercial_native import render
    from .security import error

    try:
        render(order,revision,calculation)
    except (ValueError,ArithmeticError):
        error(422,'CUT_EXPORT_DETAILS_INVALID')
    conn.execute('''INSERT INTO mf_constructor_order_handoffs
        (order_id, project_name, kind, catalogue_release_id, revision_id, calculation_id,
         sender_id, sender_email, sender_name, sender_company, submitted_at, status)
        SELECT %s,%s,'commercial_cut',%s,%s,%s,u.user_id,u.email,u.display_name,u.company_name,now(),'pending'
        FROM mf_users u WHERE u.user_id=%s''',
        (order['order_id'],order['business_name'],revision['catalogue_release_id'],revision['revision_id'],calculation['calculation_id'],actor))
    record_event(conn,settings,actor=actor,action='commercial_cut.order.queued',object_type='order',
                 object_id=order['order_id'],reason='Saved cutting order queued for private delivery')


def queue_handoff(conn, settings, order_id, revision_id, actor, hardware_supply, hardware_note):
    row = conn.execute('''UPDATE mf_constructor_order_handoffs AS h SET status='pending',
        hardware_supply=%s, hardware_note=%s,
        revision_id=%s, sender_id=u.user_id, sender_email=u.email,
        sender_name=u.display_name, sender_company=u.company_name, submitted_at=now(), next_attempt_at=now()
        FROM mf_users AS u WHERE h.order_id=%s AND h.status='draft' AND u.user_id=%s
        RETURNING h.order_id''', (hardware_supply, hardware_note, revision_id, order_id, actor)).fetchone()
    if row:
        record_event(conn, settings, actor=actor, action='constructor.order.queued', object_type='order',
                     object_id=order_id, reason='Frozen 3D order queued for private delivery')
    return bool(row)
