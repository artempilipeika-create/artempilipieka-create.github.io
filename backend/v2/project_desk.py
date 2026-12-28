"""Owner-only project views, recovery, and explicit disposal of unissued admin drafts."""

from datetime import datetime
from uuid import UUID

from fastapi import Request
from pydantic import Field

from .auth_api import StrictModel
from .constructor_access import require_design
from .db import transaction
from .events import record_event
from .security import identity, error
from .wardrobe_estimate_api import can_price

# Only references and counts may enter the audit stream. Never store scene data,
# customer names or text entered by a manager in the immutable audit log.
PREFIX = '3D changes · '
ACTIONS = {
    '3d.project.created': 'Проект создан',
    '3d.project.updated': 'Проект сохранён',
    '3d.project.duplicated': 'Создана копия',
    '3d.project.version.created': 'Сохранена именованная версия',
    '3d.project.version.restored': 'Восстановлена версия',
    '3d.project.share.created': 'Создана ссылка на просмотр',
    '3d.project.share.revoked': 'Закрыт доступ по ссылке',
    '3d.project.archived': 'Проект отправлен в корзину',
    '3d.project.recovered': 'Проект возвращён из корзины',
    '3d.sales.workspace.updated': 'Изменена карточка или вопросы',
    '3d.sales.variant.saved': 'Сохранена комплектация',
    '3d.sales.variant.restored': 'Восстановлена комплектация',
    '3d.sales.release.created': 'Зафиксированы документы',
    '3d.sales.quote.published': 'Подготовлено предложение',
    '3d.sales.attachment.added': 'Добавлен файл в карточку',
    '3d.sales.attachment.archive': 'Файл карточки отправлен в архив',
    '3d.sales.attachment.restore': 'Восстановлен файл карточки',
}


def edit_note(old, new, renamed):
    def index(scene):
        return {it.get('item_id', str(i)): it for i, it in enumerate(scene.get('items') or [])}

    before, after = index(old), index(new)
    changes = ['название'] if renamed else []
    if old.get('room') != new.get('room'):
        changes.append('помещение')
    for label, keys in [('добавлено', after.keys() - before.keys()), ('убрано', before.keys() - after.keys())]:
        if keys:
            changes.append(f'{label} {len(keys)}')
    changed = [key for key in after.keys() & before.keys() if after[key] != before[key]]
    if changed:
        changes.append(f'изменено {len(changed)}')
        fields = {k for key in changed for k in before[key].keys() | after[key].keys()
                  if before[key].get(k) != after[key].get(k)}
        for label, keys in [('размеры', {'width', 'height', 'depth', 'blank_thickness_mm'}),
                            ('положение', {'x', 'z', 'rotation', 'elevation_mm'}),
                            ('материалы', {'body_variant_id', 'front_variant_id', 'back_variant_id', 'part_materials','blank_backing_variant_id'}),
                            ('обработка', {'blank_machining', 'blank_edge_overrides', 'blank_openings'}),
                            ('конструкция', {'assistant_carcass', 'shelves', 'drawers', 'handles'})]:
            if keys & fields:
                changes.append(label)
    if old.get('displaySettings') != new.get('displaySettings'):
        changes.append('вид')
    if not changes:
        changes.append('параметры проекта' if old != new else 'без изменения состава')
    return PREFIX + ' · '.join(changes)


class Recovery(StrictModel):
    version: int = Field(ge=1)
    archived_at: datetime
    links: int = Field(default=0, ge=0)


class Disposal(StrictModel):
    version: int = Field(ge=1,strict=True)
    archived_at: datetime
    confirm_name: str = Field(min_length=1,max_length=200)


# Even an administrator cannot remove somebody else's design or break a link
# to a saved version, order, quote, production file, estimate or customer card.
PROTECTED = ('mf_3d_project_shares', 'mf_3d_project_versions', 'mf_3d_estimates',
             'mf_constructor_order_handoffs', 'mf_3d_sales_workspace', 'mf_3d_sales_quotes',
             'mf_3d_sales_releases', 'mf_project_assembly_editions', 'mf_project_card_files')
UNISSUED = ' AND '.join(
    f'NOT EXISTS (SELECT 1 FROM {table} AS related WHERE related.project_id=p.project_id)'
    for table in PROTECTED)


def may_dispose(user):
    return user['roles'] == {'admin'} and user['account_status'] == 'active'


LINKS = """(SELECT count(*) FROM mf_3d_project_shares s WHERE s.project_id=p.project_id AND s.revoked_at IS NULL)
        + (SELECT count(*) FROM mf_3d_sales_quotes q WHERE q.project_id=p.project_id)"""


def register(api, settings, own, project_materials):
    @api.get('/3d-project-archive')
    def archive(request: Request):
        with transaction(settings) as conn:
            user = identity(conn, request)
            require_design(conn, user)
            disposable = UNISSUED if may_dispose(user) else 'false'
            rows = conn.execute(f"""SELECT p.project_id, p.name, p.archived_at, p.version, {LINKS} AS links,
                ({disposable}) AS may_dispose
                FROM mf_3d_projects p WHERE p.owner_user_id=%s AND p.archived_at IS NOT NULL
                ORDER BY p.archived_at DESC,p.project_id""", (user['user_id'],)).fetchall()
            return {'items': rows}

    @api.post('/3d-projects/{project_id}/dispose')
    def dispose(project_id: UUID, body: Disposal, request: Request):
        with transaction(settings) as conn:
            user = identity(conn, request)
            require_design(conn, user)
            if not may_dispose(user):
                error(403, 'PROJECT_DISPOSAL_FORBIDDEN')
            key = (project_id,user['user_id'])
            archived = conn.execute('''SELECT version, archived_at, name FROM mf_3d_projects
                WHERE project_id=%s AND owner_user_id=%s AND archived_at IS NOT NULL FOR UPDATE''',key).fetchone()
            if not archived:
                error(404,'PROJECT_3D_NOT_FOUND')
            if (archived['version'], archived['archived_at'], archived['name']) != (
                    body.version, body.archived_at, body.confirm_name):
                error(409,'PROJECT_ARCHIVE_CHANGED')
            # Use a fresh statement snapshot after acquiring the parent lock.
            removed = conn.execute(f'''DELETE FROM mf_3d_projects AS p WHERE p.project_id=%s
                AND p.owner_user_id=%s AND p.archived_at IS NOT NULL AND {UNISSUED}
                RETURNING p.project_id''',key).fetchone()
            if not removed:
                error(409,'PROJECT_DISPOSAL_PROTECTED')
            record_event(conn, settings, actor=user['user_id'], action='3d.project.disposed',
                         object_type='3d_project', object_id=project_id, version=archived['version'],
                         reason='Owner administrator disposed of archived draft')
            return {'project_id':project_id}

    @api.post('/3d-projects/{project_id}/recover')
    def recover(project_id: UUID, body: Recovery, request: Request):
        with transaction(settings) as conn:
            user = identity(conn, request)
            require_design(conn, user)
            row = conn.execute(f"""SELECT p.archived_at, p.version, {LINKS} AS links
                FROM mf_3d_projects p WHERE p.project_id=%s AND p.owner_user_id=%s AND p.archived_at IS NOT NULL
                FOR UPDATE OF p""", (project_id, user['user_id'])).fetchone()
            if not row:
                error(404, 'PROJECT_3D_NOT_FOUND')
            # The timestamp identifies this particular trip to the bin. An old
            # browser tab cannot undo a second deletion of the same revision.
            if (row['version'], row['archived_at'], row['links']) != (body.version, body.archived_at, body.links):
                error(409, 'PROJECT_ARCHIVE_CHANGED')
            conn.execute('UPDATE mf_3d_projects SET archived_at=NULL, updated_at=now() WHERE project_id=%s',
                         (project_id,))
            record_event(conn, settings, actor=user['user_id'], action='3d.project.recovered',
                         object_type='3d_project', object_id=project_id, version=row['version'],
                         reason='Owner restored archived 3D project')
            return {'project_id': project_id, 'version': row['version']}

    @api.get('/3d-projects/{project_id}/history')
    def history(project_id: UUID, request: Request, offset: int = 0):
        with transaction(settings) as conn:
            user = identity(conn, request)
            own(conn, user, project_id)
            if offset < 0 or offset > 2147483647:
                error(422, 'BAD_OFFSET')
            rows = conn.execute("""SELECT a.action,a.created_at,a.object_version AS version,
                    a.reason, u.display_name, a.actor_user_id
                FROM mf_audit a JOIN mf_users u ON u.user_id=a.actor_user_id
                WHERE a.object_type='3d_project' AND a.object_id=%s
                ORDER BY a.created_at DESC, a.event_id DESC LIMIT 101 OFFSET %s""",
                                (str(project_id), offset)).fetchall()
            result = []
            for item in rows[:100]:
                name = item['display_name'] or ('Вы' if item['actor_user_id'] == user['user_id'] else
                                                'Сотрудник ' + str(item['actor_user_id'])[:8])
                action = ACTIONS.get(item['action'], 'Событие проекта')
                if item['action'] == '3d.project.updated' and (item['reason'] or '').startswith(PREFIX):
                    action += ' · ' + item['reason'][len(PREFIX):]
                result.append(dict(actor=name, action=action, version=item['version'], created_at=item['created_at']))
            return {'items': result, 'more': len(rows) > 100}

    @api.get('/3d-projects/{project_id}/version-view')
    def version_view(project_id: UUID, request: Request, version_id: UUID | None = None):
        from .three_d_api import normalized_project_scene
        with transaction(settings) as conn:
            user = identity(conn, request)
            current = own(conn, user, project_id)
            if version_id:
                snapshot = conn.execute("""SELECT project_version AS version,label,name,scene FROM mf_3d_project_versions
                     WHERE project_id=%s AND version_id=%s""", (project_id, version_id)).fetchone()
                if not snapshot:
                    from .project_timeline import saved
                    snapshot = saved(conn, project_id, version_id)
                if not snapshot:
                    error(404, 'PROJECT_3D_VERSION_NOT_FOUND')
                scene = normalized_project_scene(snapshot['scene'])
            else:
                snapshot, scene = current, current['scene']
            price = None
            if can_price(user):
                issued = conn.execute("""SELECT selling_snapshot->'project_prices' AS price
                    FROM mf_3d_estimates WHERE project_id=%s AND project_version=%s AND selling_snapshot IS NOT NULL
                    ORDER BY created_at DESC,estimate_id DESC LIMIT 1""", (project_id, snapshot['version'])).fetchone()
                if issued:
                    price = issued['price']
            return dict(version=snapshot['version'], name=snapshot['name'], scene=scene,
                        materials=project_materials(conn, scene, uid=user['user_id']), price=price)

    @api.get('/3d-project-desk')
    def desk(request: Request):
        with transaction(settings) as conn:
            user = identity(conn, request)
            require_design(conn, user)
            if not can_price(user) or not set(user['roles']) & {'admin', 'manager'}:
                error(403, 'MANAGER_ESTIMATE_REQUIRED')
            rows = conn.execute("""SELECT p.project_id,p.name,p.version,p.updated_at,
                    w.document->'card' AS card, q.accepted_at,q.number AS proposal,
                    o.display_number AS number,o.workflow_status AS workflow
                FROM mf_3d_projects p
                LEFT JOIN mf_3d_sales_workspace w USING(project_id)
                LEFT JOIN LATERAL (
                    SELECT accepted_at,number FROM mf_3d_sales_quotes WHERE project_id=p.project_id
                    ORDER BY number DESC LIMIT 1
                ) q ON true
                LEFT JOIN LATERAL (
                    SELECT so.display_number,so.workflow_status
                    FROM mf_constructor_order_handoffs h JOIN mf_orders so USING(order_id)
                    WHERE h.project_id=p.project_id AND h.submitted_at IS NOT NULL
                    ORDER BY h.submitted_at DESC,h.order_id DESC LIMIT 1
                ) o ON true
                WHERE p.owner_user_id=%s AND p.archived_at IS NULL
                ORDER BY p.updated_at DESC,p.project_id""", (user['user_id'],)).fetchall()
            for row in rows:
                card = row['card'] or {}
                row['card'] = {key: card.get(key) or '' for key in (
                    'client_name', 'responsible', 'contact_at', 'address', 'order_reference', 'measure_date',
                    'measure_by', 'designer', 'production_due', 'installation_date', 'project_stage',
                    'manager_notes', 'contact_done', 'measure_done', 'production_done', 'installation_done')}
            return {'items': rows}
