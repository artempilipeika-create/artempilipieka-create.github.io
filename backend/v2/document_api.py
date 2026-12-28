from uuid import UUID
from fastapi import APIRouter,Request,Response
from pydantic import Field,ValidationError
from psycopg.types.json import Jsonb
from .auth_api import StrictModel
from .db import transaction
from .localization import document_language
from .security import identity,error
from .events import record_event
from .calculation_service import get
from . import document_service as ds,cabinet_service as cs

class Generate(StrictModel): pass
class Profile(StrictModel):
    display_name:str=Field(max_length=200)
    company_name:str=Field(max_length=200)


def router(settings,policy):
    api=APIRouter(prefix='/api/v2')
    @api.post('/calculations/{calculation_id}/documents/preliminary',status_code=201)
    def generate(calculation_id:UUID,body:Generate,request:Request): return ds.generate(settings,request,calculation_id)
    @api.get('/calculations/{calculation_id}/documents')
    def documents(calculation_id:UUID,request:Request):
        with transaction(settings) as c:
            user=identity(c,request);calc=get(c,calculation_id);ds.authorize(c,user,calc['order_id'])
            if 'client' in user['roles'] and not cs.visible(c,calc['order_id'],direct=True): error(404,'ORDER_NOT_FOUND')
            return {'items':[ds.dto(r) for r in c.execute("SELECT d.* FROM mf_documents d JOIN mf_files f USING(file_id) WHERE calculation_id=%s AND f.status='ready' ORDER BY document_version",(calculation_id,))]}
    @api.get('/calculations/{calculation_id}/preview')
    def calculation_preview(calculation_id:UUID,request:Request):
        with transaction(settings) as c:
            user=identity(c,request);calc=get(c,calculation_id);ds.authorize(c,user,calc['order_id'],generate=True)
            if 'client' in user['roles'] and not cs.visible(c,calc['order_id'],direct=True): error(404,'ORDER_NOT_FOUND')
            return ds.presentation(c,calc)
    @api.api_route('/documents/{file_id}',methods=['GET','HEAD'])
    def download(file_id:UUID,request:Request,inline:bool=False):
        with transaction(settings) as c: return ds.download(c,settings,identity(c,request),file_id,request.method=='HEAD',inline)
    @api.get('/account/profile')
    def profile(request:Request):
        with transaction(settings) as c:
            u=identity(c,request);cs.client(u)
            return {k:u.get(k) or '' for k in ('display_name','company_name')}
    @api.patch('/account/profile')
    def save_profile(body:Profile,request:Request):
        with transaction(settings) as c:
            u=identity(c,request);cs.client(u)
            if u['account_status']!='active': error(403,'ACCOUNT_BLOCKED')
            c.execute('UPDATE mf_users SET display_name=%s,company_name=%s,updated_at=now() WHERE user_id=%s',(body.display_name,body.company_name,u['user_id']))
            record_event(c,settings,actor=u['user_id'],action='customer.profile.updated',object_type='user',object_id=u['user_id'],reason='Customer display profile changed')
            return body.model_dump()
    @api.get('/account/orders')
    def orders(request:Request,after:str=''):
        with transaction(settings) as c:
            u=identity(c,request);cs.client(u);items=[]
            for o in c.execute('SELECT * FROM mf_orders WHERE owner_user_id=%s AND order_id>%s ORDER BY order_id',(u['user_id'],after)):
                if cs.visible(c,o['order_id']):
                    cs.own(c,u,o['order_id']);items.append(cs.order_view(c,u,o))
                if len(items)==101: break
            return {'items':items[:100],'next':items[99]['order_id'] if len(items)>100 else None}
    @api.get('/account/orders/{order_id}')
    def detail(order_id:str,request:Request):
        with transaction(settings) as c:
            u=identity(c,request);return cs.order_view(c,u,cs.own(c,u,order_id),True)
    @api.get('/account/orders/{order_id}/assembly.pdf')
    @api.get('/account/orders/{order_id}/manual-assembly.pdf')
    @api.get('/account/orders/{order_id}/assembly-steps.pdf')
    @api.api_route('/account/orders/{order_id}/panel-a4.pdf',methods=['GET','HEAD'])
    @api.api_route('/account/orders/{order_id}/machining.pdf',methods=['GET','HEAD'])
    @api.get('/account/orders/{order_id}/drawing-package.zip')
    def order_assembly(order_id:str,request:Request):
        from .assembly_documents import order_snapshot,response
        from . import production_drawing_pack
        from .constructor_access import can_export_assembly
        from .constructor_orders import ASSEMBLY_POSITION_ORDER
        manual=request.url.path.endswith('/manual-assembly.pdf')
        steps=request.url.path.endswith('/assembly-steps.pdf')
        package=steps or manual or request.url.path.endswith('/drawing-package.zip')
        with transaction(settings) as c:
            u=identity(c,request)
            order=cs.own(c,u,order_id)
            if not can_export_assembly(c,u):
                error(403,'ASSEMBLY_PDF_ACCESS_REQUIRED')
            project=order_snapshot(c,order_id,order['active_revision_id'])
            if not project:
                error(404,'ASSEMBLY_PDF_UNAVAILABLE')
            drilling=c.execute('''SELECT report FROM mf_assembly_native_reports
                WHERE order_id=%s AND revision_id=%s''',(order_id,order['active_revision_id'])).fetchone()
            if package:
                release=c.execute('''SELECT catalogue_release_id FROM mf_order_revisions
                    WHERE order_id=%s AND revision_id=%s''',(order_id,order['active_revision_id'])).fetchone()
                labels,stocks=production_drawing_pack.drawing_materials(c,project['scene'],release['catalogue_release_id'])
        legacy_module_order = not project['scene'].get(ASSEMBLY_POSITION_ORDER)
        with document_language(u.get('language')):
            if package:
                return production_drawing_pack.response(project['project_name'],project['scene'],labels,stocks,
                    version=project['project_version'],order=order['display_number'],book='manual' if manual else 'steps' if steps else None,
                    native_report=drilling['report'] if drilling else None,legacy_module_order=legacy_module_order)
            labels={k:' · '.join(str(v) for v in (m.get('article'),m.get('name')) if v)
                    for k,m in (project['scene'].get('materialIdentities') or {}).items()}
            if request.url.path.endswith('/panel-a4.pdf'):
                from .panel_a4 import response as panel_response
                return panel_response(project['project_name'],project['scene'],labels,project['project_version'],
                                      mark=request.query_params.get('mark',''),
                                      native_report=drilling['report'] if drilling else None,
                                      legacy_module_order=legacy_module_order)
            return response(project['project_name'],project['scene'],labels,version=project['project_version'],
                            machining=request.url.path.endswith('/machining.pdf'),
                            order=order['display_number'],native_report=drilling['report'] if drilling else None,
                            legacy_module_order=legacy_module_order)

    @api.post('/assembly-native/{order_id}',status_code=204)
    async def receive_drilling(order_id:UUID,request:Request):
        from .assembly_drilling import MAX_BYTES,Report,bearer
        token=bearer(request.headers.get('authorization'))
        if not token:
            error(403,'ASSEMBLY_IMPORT_ACCESS_REQUIRED')
        target=(str(order_id),token)
        with transaction(settings) as c:
            accepted=c.execute('''SELECT r.revision_id FROM mf_assembly_native_reports r JOIN mf_orders o USING(order_id)
                WHERE r.order_id=%s AND r.token_digest=%s AND r.revision_id=o.active_revision_id
                  AND r.expires_at>now()''',target).fetchone()
        if not accepted:
            error(403,'ASSEMBLY_IMPORT_ACCESS_REQUIRED')
        data=bytearray()
        async for chunk in request.stream():
            if len(data)+len(chunk)>MAX_BYTES:
                error(413,'ASSEMBLY_IMPORT_TOO_LARGE')
            data.extend(chunk)
        try:
            report=Jsonb(Report.model_validate_json(data).model_dump(mode='json',by_alias=True))
        except ValidationError:
            error(422,'INVALID_ASSEMBLY_REPORT')
        with transaction(settings) as c:
            saved=c.execute('''UPDATE mf_assembly_native_reports r SET report=%s FROM mf_orders o
                WHERE r.order_id=%s AND r.token_digest=%s AND r.revision_id=%s AND o.order_id=r.order_id
                  AND r.revision_id=o.active_revision_id AND r.expires_at>now()
                  AND (r.report IS NULL OR r.report=%s)
                RETURNING r.order_id''',(report,*target,accepted['revision_id'],report)).fetchone()
            if not saved:
                error(409,'ASSEMBLY_IMPORT_ALREADY_RECORDED')
        return Response(status_code=204)
    @api.get('/orders/{order_id}/revisions/{revision_id}/hardware.pdf')
    def order_hardware(order_id:str,revision_id:UUID,request:Request):
        from .customer_hardware_pdf import render
        with transaction(settings) as c:
            u=identity(c,request)
            if 'client' in u['roles']:
                cs.own(c,u,order_id)
            else:
                if not u['roles'] & {'admin','manager'}:error(403,'PERMISSION_DENIED')
                cs.require(c,u,'orders.read',order_id=order_id)
            row=c.execute("SELECT content->'module_hardware' AS report FROM mf_order_revisions WHERE order_id=%s AND revision_id=%s",(order_id,revision_id)).fetchone()
            if not row or not row['report']: error(404,'Комплектация для этой редакции отсутствует.')
        with document_language(u.get('language')):
            data = render(row['report'])
        return Response(data, media_type='application/pdf',
                        headers={'Content-Disposition':'attachment; filename=Martin_Forest_Komplektaciya.pdf','Cache-Control':'no-store'})

    @api.get('/account/orders/{order_id}/timeline')
    def timeline(order_id:str,request:Request):
        with transaction(settings) as c:
            u=identity(c,request);order=cs.own(c,u,order_id)
            return {'items':cs.timeline(c,order_id,commercial_cut=order['commercial_cut'],
                                        project_production=bool(order['project_production_route']))}
    @api.get('/account/orders/{order_id}/documents')
    def order_documents(order_id:str,request:Request):
        with transaction(settings) as c:
            u=identity(c,request);cs.own(c,u,order_id);return {'items':cs.file_list(c,u,order_id)}
    return api
