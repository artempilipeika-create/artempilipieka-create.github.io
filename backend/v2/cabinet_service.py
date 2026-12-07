"""Client account is a projection of canonical orders/revisions/calculations, never a second model."""
from datetime import datetime,timezone,timedelta
from .security import error
from .domain_api import require
from .constructor_access import can_commercial_cut, can_export_assembly
from .rbac import allowed
from .calculation_math import plain
from . import document_service as documents

STATUS={'draft':'Черновик','submitted':'Передан на обработку','review':'На проверке у менеджера',
 'awaiting_approval':'Ожидает согласования','approved':'Согласован',
 'production':'В производстве','in_production':'В производстве',
 'ready':'Готов к выдаче','issued':'Выдан','completed':'Завершён','cancelled':'Отменён'}
NEXT_STEP={
 'draft':'Проверьте расчёт и передайте заказ на обработку.',
 'submitted':'Заказ отправлен. Менеджер проверит параметры и свяжется с вами.',
 'review':'Менеджер проверяет заказ. При необходимости он запросит уточнения.',
 'awaiting_approval':'Заказ подготовлен к согласованию. Проверьте документы и уточните условия у менеджера.',
 'approved':'Заказ согласован. Менеджер уточнит срок запуска в производство.',
 'production':'Заказ в производстве. Менеджер сообщит о готовности.',
 'in_production':'Заказ в производстве. Менеджер сообщит о готовности.',
 'ready':'Заказ готов. Согласуйте получение с менеджером.',
 'issued':'Заказ выдан. Документы доступны в этом кабинете.',
 'completed':'Заказ завершён. Документы доступны в этом кабинете.',
 'cancelled':'Заказ отменён. По вопросам возобновления обратитесь к менеджеру.',
}
MODE={'manager_assisted':'С помощью менеджера','self_prepared':'Самостоятельная подготовка'}


def client(user):
    if user['roles']!={'client'}: error(403,'CLIENT_ACCOUNT_REQUIRED')


def visible(conn,order_id,direct=False):
    policy=conn.execute('SELECT * FROM mf_history_policy WHERE singleton').fetchone()
    if direct and policy['direct_history_access']: return True
    days=policy['completed_visibility_days']
    if days is None: return True
    # Legacy completion timestamp only. NC-08 does not invent a new completion event or delete anything.
    row=conn.execute('SELECT to_jsonb(o) data FROM mf_orders o WHERE order_id=%s',(order_id,)).fetchone()
    completed=row['data'].get('completed_at')
    return not completed or datetime.fromisoformat(completed)>datetime.now(timezone.utc)-timedelta(days=days)


def own(conn,user,order_id):
    client(user);require(conn,user,'orders.read',order_id=order_id)
    row=conn.execute('SELECT * FROM mf_orders WHERE order_id=%s AND owner_user_id=%s',(order_id,user['user_id'])).fetchone()
    if not row or not visible(conn,order_id,direct=True): error(404,'ORDER_NOT_FOUND')
    return row


def file_list(conn,user,order_id):
    items=[]
    for f in conn.execute("SELECT * FROM mf_files WHERE order_id=%s AND classification='private' AND kind IN ('source','preliminary_pdf') AND status='ready' AND job_id IS NULL ORDER BY created_at",(order_id,)):
        permission='files.source.read' if f['kind']=='source' else 'files.preliminary_pdf.read'
        if not allowed(conn,user['user_id'],permission,order_id=order_id,file_kind=f['kind']): continue
        if f['kind']=='source':
            if f['created_by']!=user['user_id']: continue
            items.append({'file_id':f['file_id'],'kind':'source','name':'Исходный файл заказа','created_at':f['created_at'],'download_url':'/api/v2/files/'+str(f['file_id'])+'/download'})
        else:
            d=conn.execute('SELECT * FROM mf_documents WHERE file_id=%s',(f['file_id'],)).fetchone()
            if d: items.append({**documents.dto(d),'kind':'preliminary_pdf','name':'Предварительный расчёт','download_url':'/api/v2/documents/'+str(f['file_id'])})
    revision=conn.execute("""SELECT r.revision_id,r.revision_number,r.created_at FROM mf_orders o
        JOIN mf_order_revisions r ON r.revision_id=o.active_revision_id AND r.order_id=o.order_id
        WHERE o.order_id=%s AND r.content ? 'module_hardware'""",(order_id,)).fetchone()
    if revision:
        items.append(dict(kind='module_hardware',name='Фурнитура по модулям',created_at=revision['created_at'],
                          download_url=f"/api/v2/orders/{order_id}/revisions/{revision['revision_id']}/hardware.pdf"))
    return plain(items)


def order_view(conn,user,o,detail=False):
    rev=conn.execute('SELECT * FROM mf_order_revisions WHERE revision_id=%s',(o['active_revision_id'],)).fetchone() if o['active_revision_id'] else None
    c=conn.execute('SELECT * FROM mf_calculations WHERE order_id=%s AND revision_id=%s ORDER BY created_at DESC,calculation_id DESC LIMIT 1',
        (o['order_id'],o['active_revision_id'])).fetchone() if rev else None
    can_price=allowed(conn,user['user_id'],'orders.prices.read',order_id=o['order_id']) and allowed(conn,user['user_id'],'calculations.read',order_id=o['order_id'])
    if not can_price: c=None
    state=c['completeness'] if c else 'not_available'
    state_label=('Предварительный расчёт подготовлен' if state=='complete' else 'Требует уточнения стоимости') if c else ('Расчёт после обработки менеджером' if o['preparation_mode']=='manager_assisted' else 'Предварительный расчёт ещё не подготовлен')
    out={'order_id':o['order_id'],'number':o['display_number'],'name':o['business_name'],'created_at':o['created_at'],
      'preparation_mode':o['preparation_mode'],'preparation_label':MODE[o['preparation_mode']],
      'status':o['workflow_status'],'status_label':STATUS.get(o['workflow_status'],'В обработке'),
      'revision_number':rev['revision_number'] if rev else None,'revision_id':rev['revision_id'] if rev else None,
      'optimistic_lock_version':o['optimistic_lock_version'],'calculation_state':state,'calculation_label':state_label,
      'calculation_id':c['calculation_id'] if c else None,'amount':c['result']['total'] if c and state=='complete' else None,
      'documents':file_list(conn,user,o['order_id']),
      'next_step':NEXT_STEP.get(o['workflow_status'],'Уточните состояние заказа у менеджера.'),
      'can_submit':o['workflow_status']=='draft' and bool(user['email_verified_at']) and allowed(conn,user['user_id'],'orders.submit',order_id=o['order_id']),
      'can_generate':bool(c) and allowed(conn,user['user_id'],'documents.generate',order_id=o['order_id'])}
    project_route=o.get('project_production_route')
    if detail and rev and can_export_assembly(conn,user):
        from .assembly_documents import order_snapshot
        out['assembly_pdf'] = bool(order_snapshot(conn,o['order_id'],rev['revision_id']))
    if project_route and rev:
        project=rev['content'].get('project_production') or {}
        estimate=project.get('estimate') if can_price else None
        warnings=project.get('warnings',[])
        if c and not estimate:
            estimate={key:c['result'][key] for key in ('total','calculated_part','currency')}
            if warnings:
                estimate['total']=None
        out.update(project_production={**project,'route':project_route,'estimate':estimate},can_submit=False,
                   preparation_label='Распил из 3D' if project_route=='cut' else 'Распил с присадкой из 3D')
        if estimate:
            out.update(amount=estimate['total'],calculation_label='Предварительный расчёт подготовлен'
                       if estimate['total'] is not None else 'Требует уточнения стоимости')
    elif o.get('commercial_cut'):
        out.update(commercial_cut=True,preparation_label='Коммерческий распил',
                   can_submit=out['can_submit'] and bool(c) and can_commercial_cut(conn,user))
    if o.get('commercial_cut') or project_route:
        if o.get('cut_return_reason'):
            out.update(status_label='Возвращена на доработку',problem_message=o['cut_return_reason'],can_submit=False,
                       next_step='Внесите правки в 3D-проект и отправьте заявку снова.' if project_route
                       else 'Откройте деталировку, внесите правки и отправьте заявку снова.')
        elif o['workflow_status']=='draft':
            out['next_step']='Проверьте расчёт и отправьте заявку на распил.' if c else 'Продолжите деталировку и подготовьте расчёт.'
        elif o['workflow_status']=='submitted':
            out.update(status_label='Ожидает принятия',next_step='Заявка сохранена. Статус обновится после решения мастерской.')
        elif o['workflow_status']=='review' and o.get('cut_taken_at'):
            out.update(status_label='Принято в работу',next_step='Martin Forest принял заявку в работу.' if project_route
                       else 'Martin Forest принял заявку на распил.')
    if detail:
        out['calculation']=documents.presentation(conn,c) if c else None
        out['revisions']=[{'number':r['revision_number'],'created_at':r['created_at'],'status_label':STATUS.get(r['lifecycle'],'Редакция сохранена')} for r in conn.execute('SELECT revision_number,created_at,lifecycle FROM mf_order_revisions WHERE order_id=%s ORDER BY revision_number',(o['order_id'],))]
        out['calculations']=[{'calculation_id':r['calculation_id'],'revision_number':r['revision_number'],'created_at':r['created_at'],'state':r['completeness'],'amount':r['result']['total'],
           'can_generate':allowed(conn,user['user_id'],'documents.generate',order_id=o['order_id'])} for r in conn.execute('SELECT c.*,v.revision_number FROM mf_calculations c JOIN mf_order_revisions v USING(revision_id) WHERE c.order_id=%s ORDER BY c.created_at',(o['order_id'],))] if can_price else []
        from .document_projection import material
        out['materials']=[material(d['material']) for d in (rev['content'].get('details',[]) if rev else []) if d.get('material')]
        out.setdefault('problem_message','Параметры заказа требуют проверки специалистом' if rev and rev['content'].get('issues') else None)
    return plain(out)


def timeline(conn,order_id,*,commercial_cut=False,project_production=False):
    rows=[]
    actions={'order.draft.created':'Черновик создан','order.draft.saved':'Черновик обновлён','order.submitted':'Заказ передан на обработку','order.review.started':'Менеджер начал проверку'}
    if commercial_cut: actions.update({'order.submitted':'Ожидает принятия','commercial_cut.order.accepted':'Принято в работу',
                                      'commercial_cut.order.returned':'Возвращена на доработку'})
    if project_production: actions.update({'order.submitted':'Ожидает принятия','project_production.order.accepted':'Принято в работу',
                                           'project_production.order.returned':'Возвращена на доработку'})
    for r in conn.execute("SELECT action,created_at FROM mf_audit WHERE object_type='order' AND object_id=%s AND action=ANY(%s)",(order_id,list(actions))):
        rows.append({'date':r['created_at'],'label':actions[r['action']]})
    for r in conn.execute('SELECT revision_number,created_at,parent_revision_id,lifecycle FROM mf_order_revisions WHERE order_id=%s',(order_id,)):
        rows.append({'date':r['created_at'],'label':('Редакция менеджера' if r['lifecycle']=='review' else 'Редакция сохранена')+' · '+str(r['revision_number'])})
    for r in conn.execute('SELECT created_at FROM mf_calculations WHERE order_id=%s',(order_id,)): rows.append({'date':r['created_at'],'label':'Предварительный расчёт подготовлен'})
    for r in conn.execute('SELECT created_at,document_version FROM mf_documents WHERE order_id=%s',(order_id,)): rows.append({'date':r['created_at'],'label':'Документ сформирован · версия '+str(r['document_version'])})
    return plain(sorted(rows,key=lambda r:r['date']))
