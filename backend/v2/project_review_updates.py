"""Panel-level revision notices and selection sharing for already assigned reviews."""
from uuid import UUID
from fastapi import Request
from pydantic import Field

from .auth_api import StrictModel
from .db import transaction
from .project_sales import load_sales
from .security import error


class Selection(StrictModel):
    unit: str=Field(default='',max_length=240)
    editing: bool=Field(default=False,strict=True)


def changes_since(old, new):
    # Return only product titles and the kind of production change. No project
    # notes, customer details, catalogue prices, design JSON or version payloads.
    a,b=({p['item_id']:p for p in scene.get('items',())} for scene in (old,new))
    sizes=('width','height','depth','blank_length_mm','blank_width_mm','blank_thickness_mm')
    groups=[
        ('габариты',sizes),
        ('положение',('x','z','rotation','elevation_mm')),
        ('материал',('body_variant_id','back_variant_id','front_variant_id','part_materials','blank_grain','blank_backing_variant_id')),
        ('кромка',('blank_edge_code','blank_edge_thickness_mm','blank_edge_materials')),
        ('обработка',('blank_machining','blank_cutouts','blank_vent','blank_hook'))]
    def dims(p):
        return ' × '.join(str(p.get(k,'?')) for k in sizes[:3])
    output=[]
    noted=set()
    if old.get('room')!=new.get('room'):
        output.append('Изменён замер помещения')
    for key in dict.fromkeys([*a,*b]):
        first,last=a.get(key),b.get(key)
        if first==last:
            continue
        name=((last or first).get('name') or 'Деталь')[:160]
        if first is None or last is None:
            output.append(('Добавлено · ' if first is None else 'Удалено · ')+name)
            continue
        info=[]
        for title,keys in groups:
            if any(first.get(k)!=last.get(k) for k in keys):
                info.append(title+(' '+dims(first)+' → '+dims(last)+' мм' if title=='габариты' and dims(first)!=dims(last) else ''))
        if not info:
            ignore={'doors_open','placementGroup'}
            if all(first.get(k)==last.get(k) for k in (first.keys()|last.keys())-ignore):
                continue
            meta=last.get('assistant_carcass') or {}
            old_meta=first.get('assistant_carcass') or {}
            if meta and all(first.get(k)==last.get(k) for k in (first.keys()|last.keys())-ignore-{'assistant_carcass'}):
                group=meta.get('group_id')
                if group in noted or all(meta.get(k)==old_meta.get(k) for k in (meta.keys()|old_meta.keys())-ignore):
                    continue
                noted.add(group)
                name=(meta.get('name') or name)[:160]
            info=['настройки конструкции']
        output.append(name+' · '+', '.join(info))
    return output


def latest_updates(conn, project):
    row=conn.execute('''SELECT r.number,q.snapshot->'scene' AS scene,q.snapshot->>'project_version' AS version
                        FROM mf_3d_sales_releases r JOIN mf_3d_sales_quotes q USING(quote_id)
                        WHERE r.project_id=%s ORDER BY r.number DESC LIMIT 1''',(project['project_id'],)).fetchone()
    if not row or not row['scene']:
        return None
    from .three_d_api import normalized_project_scene
    before=normalized_project_scene(row['scene'])
    return dict(number=row['number'],version=row['version'],current=project['version'],
                changes=changes_since(before,project['scene']))


def register(api,settings,review_project,module_id):
    @api.post('/3d-projects/{project_id}/sales/review-activity')
    def activity(project_id:UUID,body:Selection,request:Request):
        with transaction(settings) as conn:
            actor,project=review_project(conn,settings,request,project_id)
            workspace=load_sales(conn,project_id)
            assigned=workspace['card'].get('technologist_id')
            if not assigned:
                error(404,'PROJECT_REVIEW_NOT_ASSIGNED')
            tech=actor['roles']=={'production'}
            me=actor['user_id']
            other=project['owner_user_id'] if tech else assigned
            # Recheck the assignment inside this transaction on every refresh.
            if tech and str(me)!=str(assigned):
                error(404,'PROJECT_3D_NOT_FOUND')
            units={}
            for item in project['scene'].get('items',[]):
                uid=str(module_id(item))
                if uid in units:
                    continue
                number=workspace['module_numbers'].get(uid)
                title=(item.get('assistant_carcass') or {}).get('name') or item.get('name') or 'Изделие'
                units[uid]=(f'M{number} · ' if number else '')+title[:120]
            chosen=body.unit if body.unit in units else ''
            conn.execute('''DELETE FROM mf_constructor_review_activity WHERE project_id=%s
                        AND (active_at<now()-interval '65 seconds' OR actor_id NOT IN (%s,%s))''',
                        (project_id,me,other))
            conn.execute('''INSERT INTO mf_constructor_review_activity(project_id,actor_id,unit_key,version,editing)
                         VALUES (%s,%s,%s,%s,%s) ON CONFLICT(project_id,actor_id) DO UPDATE SET
                         unit_key=excluded.unit_key,version=excluded.version,editing=excluded.editing,active_at=now()''',
                         (project_id,me,chosen,project['version'],bool(chosen and not tech and body.editing)))
            peer=conn.execute('''SELECT a.unit_key,a.version,a.editing,u.display_name
                           FROM mf_constructor_review_activity a JOIN mf_users u ON u.user_id=a.actor_id
                           WHERE a.project_id=%s AND a.actor_id=%s AND a.active_at>now()-interval '55 seconds'
                           AND u.archived_at IS NULL AND u.account_status='active' ''',(project_id,other)).fetchone()
            status=''
            if peer:
                role='Менеджер' if tech else 'Технолог'
                person=role+(' · '+peer['display_name'] if peer['display_name'] else '')
                focus=units.get(peer['unit_key'])
                action=('редактирует' if peer['editing'] else 'выбрано изделие') if tech else 'проверка изделия'
                status=person+' · '+action+' · '+focus if focus else person+' · открыт проект'
                if chosen and peer['unit_key']==chosen:
                    status+=' · выбрано одно изделие'
                if peer['version']!=project['version']:
                    status+=' · сверьте редакции'
            return dict(status=status,version=project['version'],units=units if tech else {})
