"""Private saved project history. One full scene per 24 saves, intervening edits by item id."""
from uuid import uuid4

from psycopg.types.json import Jsonb
from .security import error

PERIOD = 24


def patch(old, new):
    # Replacing a complete changed item also preserves any nested deletions.
    if not all(isinstance(s.get('items'), list) for s in (old, new)):
        return None
    a, b = [{it['item_id']: it for it in scene['items']} for scene in (old, new)]
    if len(a) != len(old['items']) or len(b) != len(new['items']):
        return None
    result = dict(remove=sorted(old.keys() - new.keys()),
                  fields={k: v for k, v in new.items() if k != 'items' and (k not in old or old[k] != v)},
                  items={k: it for k, it in b.items() if a.get(k) != it})
    if list(a) != list(b):
        result['order'] = list(b)
    return result


def apply(scene, delta):
    updated = {**scene, **delta['fields']}
    for key in delta['remove']:
        updated.pop(key, None)
    items = {it['item_id']: it for it in scene['items']}
    items.update(delta['items'])
    updated['items'] = [items[k] for k in delta.get('order', items)]
    return updated


def track(conn, actor_id, old, new, note):
    # Caller holds the project lock and has checked optimistic revision and receipt.
    sql = """INSERT INTO mf_project_timeline
        (project_id,project_version,version_id,name,actor_id,created_at,note,complete,changes)
        VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)"""
    pid = old['project_id']
    if not conn.execute("""SELECT 1 FROM mf_project_timeline WHERE project_id=%s AND project_version=%s""",
                        (pid, old['version'])).fetchone():
        conn.execute(sql, (pid, old['version'], uuid4(), old['name'], None, old['updated_at'],
                           'Начальное состояние', True, Jsonb(old['scene'])))
    delta = None if new['version'] % PERIOD == 0 else patch(old['scene'], new['scene'])
    conn.execute(sql, (pid, new['version'], uuid4(), new['name'], actor_id, new['updated_at'],
                       note, delta is None, Jsonb(new['scene'] if delta is None else delta)))


def saved(conn, pid, vid):
    row = conn.execute("""SELECT project_version AS version, name, note AS label
                           FROM mf_project_timeline WHERE project_id=%s AND version_id=%s""",
                       (pid, vid)).fetchone()
    if not row:
        return None
    version = row['version']
    chain = conn.execute("""SELECT project_version,complete,changes FROM mf_project_timeline
        WHERE project_id=%s AND project_version BETWEEN %s AND %s ORDER BY project_version""",
                         (pid, max(1, version - version % PERIOD), version)).fetchall()
    scene, previous = None, None
    for part in chain:
        if part['complete']:
            scene = part['changes']
        elif scene is not None and previous + 1 == part['project_version']:
            scene = apply(scene, part['changes'])
        else:
            error(409, 'PROJECT_TIMELINE_INCOMPLETE')
        previous = part['project_version']
    if scene is None or previous != version:
        error(409, 'PROJECT_TIMELINE_INCOMPLETE')
    return {**row, 'scene': scene}


def page(conn, pid, before):
    if before < 1 or before > 2147483647:
        error(422, 'BAD_VERSION')
    order = conn.execute("""SELECT h.project_version AS version, o.display_number AS number
          FROM mf_constructor_order_handoffs h JOIN mf_orders o USING(order_id)
          WHERE h.project_id=%s AND h.submitted_at IS NOT NULL
          ORDER BY h.submitted_at DESC,h.order_id DESC LIMIT 1""", (pid,)).fetchone()
    rows = conn.execute("""SELECT t.project_version,t.version_id,t.created_at,t.name,t.note AS label,
             u.display_name AS actor,'automatic' AS kind
          FROM mf_project_timeline t LEFT JOIN mf_users u ON u.user_id=t.actor_id
          WHERE t.project_id=%s AND t.project_version<%s ORDER BY t.project_version DESC LIMIT 41""",
                        (pid, before)).fetchall()
    if order:
        match = conn.execute("""SELECT project_version,version_id,created_at,name,note AS label,'automatic' AS kind
                   FROM mf_project_timeline WHERE project_id=%s AND project_version=%s""",
                             (pid, order['version'])).fetchone()
        order['checkpoint'] = match
    return dict(items=rows[:40], more=len(rows) > 40, production=order)
