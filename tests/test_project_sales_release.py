import json
import secrets
from hashlib import sha256
from io import BytesIO
from uuid import uuid4
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from psycopg.types.json import Jsonb
from pypdf import PdfReader

from backend.v2 import project_sales_release as release
from backend.v2.db import transaction
from tests.stage03.test_api import admin_user, api, login, post, publish, settings, PASSWORD
from tests.test_wardrobe_estimate import panel


def test_continuous_marks_and_native_drawer_slots_match_in_custom_module_order():
    from backend.v2.assembly_documents import build_modules

    items = [dict(panel(), item_id=key, x=0, z=0, assistant_carcass={'group_id':group})
             for key, group in [('d-rear', 'drawers'), ('base', 'body'), ('d-bottom', 'drawers')]]
    scene = {'items':items}
    geometry = {'moduleLayout':[{'id':k,'tier':'lower'} for k in ('drawers','body')]}
    modules, missing = build_modules(scene, geometry, module_numbers={'drawers':10,'body':2})
    assert not missing
    rows = [dict(module=m['mark'], module_id=m['items'][0]['assistant_carcass']['group_id'],
                 position=p['mark'], part_id=p['id']) for m in modules for p in m['parts']]
    assert [r['position'] for r in rows] == ['M10-02','M10-03','M2-01']
    native = {'items':[{'name':'Шуфляда','blank_item_id':'d-bottom','metal_drawer_materials':{'rear':'A'}}]}
    quote = {'number':1, 'snapshot':{'project_version':1}}
    export = json.loads(release.align_native(native, rows, scene, quote))
    assert export['production_release']['parts'] == rows
    meta = export['items'][0]['assembly_module']
    assert (meta['number'], meta['part'], meta['rear_part']) == (10,2,1)


def test_shared_run_ids_and_continuous_positions_survive_production_release():
    from backend.v2.assembly_documents import build_modules
    from backend.v2.constructor_cutlist import part_identity

    ids = ['plinth:'+str(uuid4()), 'kitchen:'+':'.join(str(uuid4()) for _ in range(4))+':counter:0']
    marks = ['Ц1','СТ1']
    geometry = {'moduleLayout':[], 'extraPanels':[dict(display_mark=mark,id=key) for mark,key in zip(marks,ids)]}
    modules, missing = build_modules({'items':[]},geometry)
    assert not missing
    rows = [dict(module=m['mark'], module_id=None, position=p['mark'], part_id=part_identity(p))
            for m in modules for p in m['parts']]
    assert [r['position'] for r in rows] == ['Ц1-01','СТ1-02']
    assert rows[-1]['part_id'] != ids[-1]
    native = {'items':[
        dict(name='Цоколь',construction={'key':'row.plinth','parts':[{'part_id':ids[0]}]},
             assembly_module={'number':1,'display_mark':'Ц1'}),
        dict(name='Столешница',construction={'key':'countertop','countertop':{'parts':[ids[1]]}},
             assembly_module={'number':2,'display_mark':'СТ1'})]}
    export = json.loads(release.align_native(native,rows,{}, {'number':1,'snapshot':{'project_version':1}}))
    for item,row in zip(export['items'],rows):
        meta = item['assembly_module']
        assert meta['item'] == row['part_id']
        assert meta['display_mark'] == row['module']


def test_readiness_only_allows_a_confirmation_for_this_quotation():
    project = {'version':12}
    quote = {'quote_id':uuid4(),'number':4,'variant':'B','accepted_at':True,'is_final':True,
             'snapshot':{'project_version':10}}
    scene = {'items':[{'item_id':'a'}]}
    workspace = {'questions':[]}
    checks = [
        {'code':'measure','item_id':'a','category':'size','reason':'Подтвердите замер.','confirmable':True},
        {'code':'collision','item_id':'a','category':'collision','reason':'Шкаф выходит за стену.'},
    ]
    result = release.readiness_row(quote,project,workspace,scene,{'a':9},checks)
    assert not result['ready'] and result['project_version']==10
    assert result['live_version']==12 and result['checked_modules']==1 and result['reviewer'] is None
    assigned={**workspace,'card':{'responsible':'Менеджер','technologist_name':'Мастер'}}
    assert release.readiness_row(quote,project,assigned,scene,{'a':9},checks)['reviewer']=='Мастер'
    soft, hard = result['issues']
    assert soft['module_mark']==hard['module_mark']=='M9'
    assert soft['confirmable'] and not hard['confirmable']
    workspace['questions'] = [
        {'check_key':row['id'],'owner':'Технолог','resolved':True} for row in result['issues']
    ]
    assert release.readiness_row(quote,project,workspace,scene,{'a':9},checks)['issues']==[hard]
    changed = {**quote,'quote_id':uuid4()}
    assert len(release.readiness_row(changed,project,workspace,scene,{'a':9},checks)['issues'])==2


def seed_quote(settings, project, user_id, release_id, number=1, *, accepted=False):
    quote_id = str(uuid4())
    scene = project['scene']
    snapshot = {'project_name':project['name'],'project_version':project['version'],'scene':scene,
                'module_numbers':{scene['items'][0]['item_id']:9},'catalogue_release_id':str(release_id)}
    with transaction(settings) as conn:
        conn.execute('''INSERT INTO mf_3d_sales_quotes
            (quote_id,project_id,number,variant,public_token,snapshot,is_final,pdf,view_one,view_two,created_by,accepted_at)
            VALUES(%s,%s,%s,'B',%s,%s,true,%s,%s,%s,%s,CASE WHEN %s THEN now() END)''',
            (quote_id,project['project_id'],number,secrets.token_urlsafe(32),Jsonb(snapshot),
             b'pdf',b'one',b'two',user_id,accepted))
    return quote_id


def test_release_freezes_workshop_files_and_checks_native_drilling(api,settings,admin_user):
    _, release_id = publish(api)
    board = next(row for row in api.get('/api/v2/catalogue/materials',params={'release':release_id}).json()['items']
                 if row['article']=='621 PO')
    part = {**panel(),'body_variant_id':board['variant_id'],'rotation':90,'production_note':'Проверить сторону паза'}
    scene = {'room':{'setup_complete':True,'survey':'none'},'items':[part]}
    project = post(api,'/3d-projects',{'name':'Контроль выпуска','scene':scene},status=201)
    project_id = project['project_id']
    quote_id = seed_quote(settings,project,admin_user['user_id'],release_id)
    base = '/3d-projects/'+project_id+'/sales'
    url = '/api/v2'+base
    params = {'quote_id':quote_id}
    first = api.get(url+'/readiness',params=params)
    assert first.status_code==200, first.text
    assert not first.json()['ready'] and any('подтверждением клиента' in row['reason'] for row in first.json()['issues'])
    with transaction(settings) as conn:
        conn.execute('UPDATE mf_3d_sales_quotes SET accepted_at=now() WHERE quote_id=%s',(quote_id,))
    state = api.get(url+'/readiness',params=params).json()
    assert state['ready'], state
    native = api.get(state['native_url'])
    assert native.status_code==200 and sha256(native.content).hexdigest()==state['native_sha256']
    assert state['importer_version'] == native.json()['minimum_importer']
    plan = native.json()['production_release']['parts']
    assert len(plan)==1 and plan[0]['position']=='M9-01'
    assert native.json()['hierarchical_positions'] is False
    assert [edge['side_name'] if edge else None for edge in plan[0]['edges']]==['Перед','Зад',None,None]
    assert plan[0]['cut']==plan[0]['finished']
    assert [float(edge['thick']) for edge in plan[0]['edges'] if edge]==[.8,.8]
    report = {'schema':1,'export_sha256':state['native_sha256'],
              'panels':[{'mark':'M9-01','module':'M9','item':part['item_id'],'name':part['name'],
             'material':'ЛДСП','size':list(map(float,plan[0]['finished'])),
             'edges':[{'side':edge['side_name'],'thickness':1,'clip':True}
                      for edge in plan[0]['edges'] if edge],
             'holes':[{'x':10,'y':20,'z':0,'dx':0,'dy':0,'dz':1,'diameter':5,'depth':12}]}]}
    request = {'quote_id':quote_id,'native_sha256':state['native_sha256'],'native_report':report}
    post(api,base+'/releases',{**request,'native_sha256':'0'*64},status=422)
    post(api,base+'/releases',{**request,'native_report':{**report,'export_sha256':'0'*64}},status=422)
    wrong_edge = {**report,'panels':[{**report['panels'][0],'edges':[]}]}
    post(api,base+'/releases',{**request,'native_report':wrong_edge},status=422)
    wrong_gauge = {**report,'panels':[{**report['panels'][0],'edges':[
        {**edge,'thickness':.8} for edge in report['panels'][0]['edges']]}]}
    post(api,base+'/releases',{**request,'native_report':wrong_gauge},status=422)
    released = post(api,base+'/releases',request,status=201)
    assert released['number']==1 and released['native_verified']
    stored = api.get(released['download_url'])
    assert stored.status_code==200
    with ZipFile(BytesIO(stored.content)) as bundle:
        manifest = json.loads(bundle.read('Состав_выпуска.json'))
        assert manifest['project_version']==1 and manifest['parts']==plan
        [fragment] = manifest['source_fragments']
        assert sha256(bundle.read(fragment['path'])).hexdigest()==fragment['sha256']
        assert bundle.read(release.NATIVE_FILE)==native.content
        assert len([name for name in bundle.namelist() if name.endswith('.pdf')])==3
        drilling_pages = PdfReader(BytesIO(bundle.read('03_Обработка_деталей_A3.pdf'))).pages
        assert any('Координаты входа' in p.extract_text() and 'M9-01' in p.extract_text() for p in drilling_pages)
        with ZipFile(BytesIO(bundle.read('02_Деталировка.xlsx'))) as xlsx:
            page = ET.fromstring(xlsx.read('xl/worksheets/sheet1.xml'))
            texts = [element.text for element in page.iter() if element.tag.endswith('}t')]
            assert {'X1','X2','Y1','Y2','M9-01','Перед · 0.8 мм','Зад · 0.8 мм',part['item_id']} <= set(texts)
            assert [name for name in xlsx.namelist() if name.startswith('xl/worksheets/')]==['xl/worksheets/sheet1.xml']
    updated = api.patch('/api/v2/3d-projects/'+project_id,json={
        'name':'Последующая версия','version':1,'scene':{**scene,'items':[{
            **part,'width':part['width']+50,'blank_length_mm':part['blank_length_mm']+50
        }]}})
    assert updated.status_code==200, updated.text
    assert post(api,base+'/releases',request,status=201)['id']==released['id']
    assert api.get(released['download_url']).content==stored.content

    tech_id = str(uuid4())
    with transaction(settings) as conn:
        staff = conn.execute('SELECT password_hash FROM mf_users WHERE user_id=%s',(admin_user['user_id'],)).fetchone()
        email = tech_id+'@example.invalid'
        conn.execute('''INSERT INTO mf_users(user_id,email,password_hash,account_status,email_verified_at)
            VALUES(%s,%s,%s,'active',now())''',(tech_id,email,staff['password_hash']))
        conn.execute("INSERT INTO mf_user_roles VALUES(%s,'production')",(tech_id,))
        conn.execute('''INSERT INTO mf_3d_sales_workspace(project_id,revision,document) VALUES(%s,1,%s)''',
            (project_id,Jsonb({'card':{'technologist_id':tech_id}})))
    unit=part['item_id']
    working=api.post(url+'/review-activity',json={'unit':unit,'editing':True})
    assert working.status_code==200 and working.json()['units']=={}
    login(api,email)
    assigned = api.get('/api/v2/production-reviews')
    assert assigned.status_code==200 and assigned.json()['items'][0]['id']==project_id
    status=api.post(url+'/review-activity',json={'unit':unit})
    assert status.status_code==200
    assert unit in status.json()['units'] and 'выбрано одно изделие' in status.json()['status']
    assert 'редактирует' in status.json()['status']
    diff=api.get(url+'/readiness',params=params).json()['since_release']
    assert diff['current']==2 and diff['number']==1 and any('габариты' in s for s in diff['changes'])
    assert 'Проверить сторону паза' not in str(diff)
    assert api.get(url+'/readiness',params=params).status_code==200
    assert api.get(released['download_url']).content==stored.content
    assert api.post(url+'/releases',json=request).status_code==403
