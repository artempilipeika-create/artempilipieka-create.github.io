"""Use the cabinet APIs, real export workers and a local Telegram substitute."""
import json
from decimal import Decimal
from io import BytesIO
from uuid import uuid4
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from backend.v2.commercial_telegram_review import handle_update
from backend.v2.constructor_dispatch import dispatch_one
from backend.v2.constructor_telegram import Destination
from backend.v2.db import transaction
from backend.v2.security import grant
from tests.stage03.test_api import admin_user, api, login, post, publish, settings, PASSWORD
from tests.stage03.support import master
from tests.test_wardrobe_estimate import panel


def test_project_cut_routes_lamination_to_two_18_mm_blanks_and_wide_edge(api, settings, admin_user):
    from backend.v2.calculation_engine import calculate
    from backend.v2.calculation_math import plain
    from backend.v2.calculation_service import calculation_inputs
    from backend.v2.project_cut_details import build

    _, release = publish(api, master([
        ['QA-GLUE PO','ЛДСП QA-GLUE PO','кв.м','999',2800,2070,18,'PO','','M1','false',''],
        ['QA-GLUE-22','Кромка 22','м',0,0,22,1,'QA-GLUE PO','','M2','false',''],
        ['QA-GLUE-42','Кромка 42','м',0,0,42,1.8,'QA-GLUE PO','','M2','false',''],
    ]))
    board = next(m for m in api.get('/api/v2/catalogue/materials',params={'release':release}).json()['items']
                 if m['article']=='QA-GLUE PO')
    edges = [e for e in api.get('/api/v2/catalogue/edges',params={'release':release}).json()['items']
             if e['article'] in ('QA-GLUE-22','QA-GLUE-42')]
    for edge in edges:
        post(api,'/catalogue/edge-mappings',{'variant_id':board['variant_id'],'edge_id':edge['edge_id'],
             'source':'Fixture','reason':'Confirmed match for the fixture'},status=201)
    solid = dict(panel(), body_variant_id=board['variant_id'], blank_edge_code='1000', blank_edge_thickness_mm=1)
    glued = dict(solid, item_id='glued', height=36, blank_thickness_mm=36, blank_lamination='glued_18_18')
    project = post(api,'/3d-projects',{'name':'Контроль склейки','scene':{'items':[solid,glued]}},status=201)
    post(api,f"/3d-projects/{project['project_id']}/production/preview",{'version':1,'route':'cut'})
    with transaction(settings) as conn:
        details,warnings = build(conn,project,release)
        context = {'order_id':None, 'owner_user_id':admin_user['user_id']}
        inputs = calculation_inputs(conn,context,{'commercial_cut':True,'details':details},release)
    assert not warnings
    assert [row['route'] for row in details]==['solid','glued_18_18']
    assert [row['edges']['L1']['edge']['article'] for row in details]==['QA-GLUE-22','QA-GLUE-42']
    assert [row['detail_id'] for row in details]==[solid['item_id'],'glued']
    assert {row['bazis_position'] for row in details}=={'M1-01','M2-02'}
    preview = post(api,'/3d-estimates/preview',project['scene'])
    edge = next(row for row in preview['groups']['materials']['rows'] if row.get('article')=='QA-GLUE-42')
    assert '42 × 1.8 мм' in edge['name']
    xlsx = api.get(f"/api/v2/3d-projects/{project['project_id']}/detalization.xlsx?version=1")
    assert xlsx.status_code==200, xlsx.text
    with ZipFile(BytesIO(xlsx.content)) as archive:
        text=archive.read('xl/worksheets/sheet1.xml').decode('utf-8')
    assert 'X1 42 мм' in text and 'ID детали glued' in text
    result = calculate(plain(inputs))
    recipe, = result['manufacturing_recipes']
    assert recipe['same_material'] and recipe['front_qty']==recipe['backing_qty']==1 and recipe['child_qty']==2
    assert tuple(Decimal(recipe[field]) for field in ('finished_thickness','blank_length','blank_width'))==(36,620,420)


def test_saved_project_production_routes_and_independent_excel(api, settings, admin_user):
    _, release = publish(api)
    board = next(m for m in api.get('/api/v2/catalogue/materials',params={'release':release}).json()['items']
                 if m['article']=='621 PO')
    edge = next(e for e in api.get('/api/v2/catalogue/edges',params={'release':release}).json()['items']
                if e['article']=='E-22')
    post(api,'/catalogue/edge-mappings',{'variant_id':board['variant_id'],'edge_id':edge['edge_id'],
         'source':'Fixture','reason':'Confirmed match for the fixture'},status=201)
    email = f'{uuid4().hex}@example.invalid'
    customer = post(api,'/auth/register',{'email':email,'password':PASSWORD},status=201)
    with transaction(settings) as conn:
        conn.execute('UPDATE mf_users SET email_verified_at=now() WHERE user_id=%s',(customer['user_id'],))
        grant(conn,user_id=customer['user_id'],permission='constructor.use',scope='own',actor=admin_user['user_id'])
    login(api,email)
    me=api.get('/api/v2/auth/me').json()
    assert me['capabilities']['constructor_edit'] and not me['capabilities']['commercial_cut']
    first=dict(panel(),body_variant_id=board['variant_id'],blank_edge_code='1000',
               blank_edge_thickness_mm=.4,production_note='Первый торец')
    second=dict(first,item_id='second',name='Фасад',blank_edge_code='0001',blank_edge_thickness_mm=2)
    scene={'items':[first,second],'production_note':'Сохранённое задание к заказу'}
    project=post(api,'/3d-projects',{'name':'Контрольный 3D-проект','scene':scene},status=201)
    base='/3d-projects/'+project['project_id']
    excel='/api/v2'+base+'/detalization.xlsx?version=1'
    assert api.get(excel).status_code==403
    with transaction(settings) as conn:
        grant(conn,user_id=customer['user_id'],permission='constructor.excel.export',scope='own',actor=admin_user['user_id'])
    workbook=api.get(excel)
    assert workbook.status_code==200 and workbook.content[:2]==b'PK'
    assert api.get('/api/v2/account/orders').json()['items']==[]
    assert not dispatch_one(settings)

    cut={'version':1,'route':'cut'}
    cut_quote=post(api,base+'/production/preview',cut)
    drill={'version':1,'route':'cut_with_drilling','hardware_supply':'partner'}
    drill_quote=post(api,base+'/production/preview',drill)
    assert cut_quote['fingerprint']!=drill_quote['fingerprint']
    assert cut_quote['currency']==drill_quote['currency']=='BYN'
    post(api,base+'/production/submit',{**cut,'fingerprint':'0'*64,'request_id':str(uuid4())},status=409)
    assert api.get('/api/v2/account/orders').json()['items']==[]

    cut_request={**cut,'fingerprint':cut_quote['fingerprint'],'request_id':str(uuid4())}
    cutting=post(api,base+'/production/submit',cut_request,status=201)
    drilling=post(api,base+'/production/submit',{**drill,'fingerprint':drill_quote['fingerprint'],
                  'request_id':str(uuid4()),'hardware_note':'Петли поставляет партнёр'},status=201)
    edited=api.patch('/api/v2'+base,json={'name':'Новая версия','version':1,'scene':{
        **scene,'items':[dict(first,width=700,blank_length_mm=700)]}})
    assert edited.status_code==200,edited.text
    timeline=api.get('/api/v2'+base+'/versions').json()['timeline']
    production=timeline['production']
    assert production['version']==1 and production['number'] in {drilling['number'],cutting['number']}
    assert [r['project_version'] for r in timeline['items']]==[2,1]
    original=api.get('/api/v2'+base+'/version-view?version_id='+production['checkpoint']['version_id']).json()
    assert original['scene']['items'][0]['width']==first['width'] and original['version']==1
    assert post(api,base+'/production/submit',cut_request,status=201)==cutting
    assert api.post('/api/v2'+base+'/production/preview',json=cut).status_code==409
    account='/api/v2/account/orders/'
    assert api.get(account+cutting['order_id']).json()['status_label']=='Ожидает принятия'
    assert api.get(account+drilling['order_id']).json()['project_production']['estimate']['total']==drill_quote['total']
    order_excel='/api/v2/orders/'+cutting['order_id']+'/commercial-cut.xlsx'
    assert api.get(order_excel).content[:2]==b'PK'
    with transaction(settings) as conn:
        conn.execute("""UPDATE mf_permission_grants SET revoked_at=now()
            WHERE user_id=%s AND permission='constructor.excel.export'""",(customer['user_id'],))
        grant(conn,user_id=customer['user_id'],permission='commercial_cut.use',scope='own',actor=admin_user['user_id'])
    assert api.get(excel).status_code==403 and api.get(order_excel).status_code==403

    destination=Destination('test-telegram','123456')
    deliveries={}

    def transport(dest,data,filename,caption,*,reply_markup):
        assert dest==destination
        message_id=100+len(deliveries)
        deliveries[filename.rsplit('.',1)[1]]=(data,caption,reply_markup['inline_keyboard'],message_id)
        return 'sent',message_id

    for _ in range(4):
        assert dispatch_one(settings,destination=destination,transport=transport)
    assert not dispatch_one(settings,destination=destination,transport=transport)
    cut_file,caption,cut_buttons,cut_message=deliveries['oblx']
    assert caption.startswith('Распил · '+cutting['number']) and email in caption
    root=ET.fromstring(cut_file)
    assert root.findtext('Order')==cutting['number']
    parts=root.findall('.//Detail')
    assert [p.findtext('Pos') for p in parts]==['1','2']
    for part in parts:
        assert part.findtext('Length')==part.findtext('WithoutButLength')=='600'
        assert part.findtext('Width')==part.findtext('WithoutButWidth')=='400'
    assert parts[0].findtext('TopEdge_L1/Thickness')==parts[0].findtext('TopEdge_L1/Allowance')=='1'
    assert parts[0].findtext('TopEdge_L1/Code')=='E-22' and not parts[0].findtext('BottomEdge_L2/Name')
    assert parts[1].findtext('RightEdge_W2/Name')=='В цвет плиты'
    assert parts[1].findtext('RightEdge_W2/Thickness')=='2'
    assert parts[1].findtext('RightEdge_W2/Allowance')=='2'
    assert 'Сохранённое задание' in root.findtext('OrderComment')

    model,caption,drill_buttons,drill_message=deliveries['json']
    assert caption.startswith('Распил с присадкой · '+drilling['number'])
    assert 'Без фурнитуры' in caption and 'Петли поставляет партнёр' in caption
    assert json.loads(model)['project_note']=='Сохранённое задание к заказу'
    assert api.get('/api/v2/admin/constructor-orders/'+drilling['order_id']+'/file').status_code==403
    assert api.get('/api/v2/3d-bazis-export/access').status_code==403

    def bot(dest,method,fields):
        assert dest==destination
        return 200,{'ok':True,'result':{'message_id':200}}

    def press(buttons, index, message_id):
        handle_update(settings,destination,{'callback_query':{
            'id':str(uuid4()),'data':buttons[index][0]['callback_data'],'from':{'id':123456},
            'message':{'chat':{'id':123456},'message_id':message_id}}},bot)

    press(cut_buttons,0,cut_message)
    press(drill_buttons,1,drill_message)
    handle_update(settings,destination,{'message':{'chat':{'id':123456},'from':{'id':123456},
        'reply_to_message':{'message_id':200},'text':'Уточните присадку для полки'}},bot)
    assert api.get(account+cutting['order_id']).json()['status_label']=='Принято в работу'
    returned=api.get(account+drilling['order_id']).json()
    assert returned['status_label']=='Возвращена на доработку'
    assert returned['problem_message']=='Уточните присадку для полки'
    full=api.get('/api/v2/3d-projects').json()['items'][0]
    display=full['production_order']
    brief=api.get('/api/v2/3d-projects?summary=true')
    assert brief.headers['cache-control']=='no-store'
    assert brief.json()['items'][0]=={**{k:v for k,v in full.items() if k!='scene'},
                                    'has_items':bool(full['scene']['items'])}
    assert display['version']==1 and display['number']==drilling['number']

    login(api,admin_user['email'])
    assert api.post('/api/v2'+base+'/production/preview',json={**cut,'version':2}).status_code==404
    for order,data in [(drilling,model),(cutting,cut_file)]:
        assert api.get('/api/v2/admin/constructor-orders/'+order['order_id']+'/file').content==data
    with transaction(settings) as conn:
        assert conn.execute('SELECT count(*) n FROM mf_production_jobs').fetchone()['n']==0
