"""Private, synthetic projects only. No production notifications or orders."""
from uuid import uuid4

from tests.stage03.test_api import settings, api, admin_user, login, PASSWORD
from tests.test_project_safety_api import payload
from backend.v2.security import password_hash, grant
from backend.v2.db import transaction
from backend.v2.project_desk import edit_note


def test_recover_preserves_checkpoint_id_and_requires_exact_archive(api, admin_user):
    project = api.post('/api/v2/3d-projects', json=payload()).json()
    url = '/api/v2/3d-projects/' + project['project_id']
    v = api.post(url+'/versions',json=dict(version=1,request_id=str(uuid4()),label='Первая')).json()
    assert api.delete(url).status_code == 204
    archive = '/api/v2/3d-project-archive'
    row, = api.get(archive).json()['items']
    assert 'scene' not in row and row['links'] == 0
    body = {key:row[key] for key in ('version','archived_at')}
    assert api.post(url+'/recover',json={**body,'version':9}).status_code==409
    assert api.post(url+'/recover',json=body).status_code==200
    assert api.post(url+'/recover',json=body).status_code==404
    assert api.get(archive).json()['items']==[]
    assert api.get(url).json()['scene']==project['scene']
    assert api.get(url+'/versions').json()['items'][0]['version_id']==v['version_id']
    assert api.get(url+'/history').json()['items'][0]['action']=='Проект возвращён из корзины'
    assert api.delete(url).status_code==204
    assert api.post(url+'/recover',json=body).status_code==409


def test_old_public_links_must_be_confirmed_and_cross_owner_access_denied(api, admin_user, settings):
    p=api.post('/api/v2/3d-projects',json=payload()).json()
    url='/api/v2/3d-projects/'+p['project_id']
    assert api.post(url+'/shares',json={}).status_code in (200,201)
    assert api.delete(url).status_code==204
    row,=api.get('/api/v2/3d-project-archive').json()['items']
    body={key:row[key] for key in ('version','archived_at','links')}
    assert body['links']==1
    assert api.post(url+'/recover',json={**body,'links':0}).status_code==409
    assert api.post(url+'/recover',json=body).status_code==200
    extra=api.post('/api/v2/3d-projects',json=payload()).json()
    assert api.delete('/api/v2/3d-projects/'+extra['project_id']).status_code==204
    row,=api.get('/api/v2/3d-project-archive').json()['items']
    other=uuid4()
    email=other.hex+'@example.invalid'
    with transaction(settings) as c:
        c.execute('INSERT INTO mf_users(user_id,email,password_hash,email_verified_at) VALUES(%s,%s,%s,now())',
                  (other,email,password_hash(PASSWORD)))
        c.execute("INSERT INTO mf_user_roles VALUES(%s,'client')",(other,))
        grant(c,user_id=other,permission='constructor.use',scope='own',actor=admin_user['user_id'])
    login(api,email)
    assert api.get('/api/v2/3d-project-archive').json()['items']==[]
    assert api.get('/api/v2/3d-project-desk').status_code==403
    assert api.get(url+'/history').status_code==404
    assert api.get(url+'/version-view').status_code==404
    assert api.post('/api/v2/3d-projects/'+extra['project_id']+'/recover',
                    json={k:row[k] for k in ('version','archived_at','links')}).status_code==404


def test_dispose_requires_owner_admin_exact_archive_and_no_linked_records(api,admin_user,settings):
    p=api.post('/api/v2/3d-projects',json=payload()).json()
    url='/api/v2/3d-projects/'+p['project_id']
    def archived(endpoint):
        assert api.delete(endpoint).status_code==204
        return next(r for r in api.get('/api/v2/3d-project-archive').json()['items']
                    if endpoint.endswith(r['project_id']))
    def confirmation(row):
        return {'archived_at':row['archived_at'],'version':row['version'],'confirm_name':row['name']}
    row=archived(url)
    assert row['may_dispose']
    old=confirmation(row)
    assert api.post(url+'/dispose',json={**old,'confirm_name':'wrong'}).status_code==409
    assert api.post(url+'/recover',json={'version':row['version'],'archived_at':row['archived_at']}).status_code==200
    assert api.post(url+'/dispose',json=old).status_code==404
    again=archived(url)
    assert api.post(url+'/dispose',json=old).status_code==409
    assert api.post(url+'/dispose',json=confirmation(again)).status_code==200
    assert api.post(url+'/recover',json={'version':again['version'],'archived_at':again['archived_at']}).status_code==404
    saved=api.post('/api/v2/3d-projects',json=payload()).json()
    base='/api/v2/3d-projects/'+saved['project_id']
    assert api.post(base+'/shares',json={}).status_code in (200,201)
    safe=archived(base)
    assert not safe['may_dispose']
    assert api.post(base+'/dispose',json=confirmation(safe)).status_code==409
    other=uuid4()
    email=other.hex+'@example.invalid'
    with transaction(settings) as c:
        c.execute('INSERT INTO mf_users(user_id,email,password_hash,email_verified_at) VALUES(%s,%s,%s,now())',
                  (other,email,password_hash(PASSWORD)))
        c.execute("INSERT INTO mf_user_roles VALUES(%s,'client')",(other,))
        grant(c,user_id=other,permission='constructor.use',scope='own',actor=admin_user['user_id'])
    login(api,email)
    assert api.post(base+'/dispose',json=confirmation(safe)).status_code==403


def test_owner_history_and_readonly_comparison(api, admin_user):
    obj=api.post('/api/v2/3d-projects',json=payload()).json()
    url='/api/v2/3d-projects/'+obj['project_id']
    version_id=api.post(url+'/versions',json=dict(label='before',version=1,request_id=str(uuid4()))).json()['version_id']
    body=payload('После')
    body['scene']['width']=1480
    newer=api.patch(url,json={**body,'version':1}).json()
    old=api.get(url+'/version-view?version_id='+version_id).json()
    assert old['version']==1 and old['scene']==obj['scene']
    assert api.get(url+'/version-view').json()['scene']==newer['scene']
    assert api.get(url+'/version-view?version_id='+str(uuid4())).status_code==404
    assert api.get(url).json()['version']==2
    history=api.get(url+'/history').json()['items']
    assert len(history)==3 and history[0]['version']==2 and 'название' in history[0]['action']
    assert 'После' not in str(history)
    note=edit_note({'items':[dict(item_id='abc',name='secret',width=1)]},
                   {'items':[dict(item_id='abc',name='secret',width=2)]},False)
    assert 'размеры' in note and 'secret' not in note


def test_schedule_fields_are_optional_and_private(api, admin_user):
    obj=api.post('/api/v2/3d-projects',json=payload()).json()
    url='/api/v2/3d-projects/'+obj['project_id']+'/sales'
    card=dict(order_reference='0120',address='Тестовая улица',measure_by='Мастер',designer='Технолог',
              project_stage='Замер',measure_date='2026-01-28',production_due='2026-02-15',
              installation_date='2026-02-21',measure_done=True)
    assert api.patch(url,json=dict(revision=0,card={'measure_date':'2026-02-31'})).status_code==422
    fields={**card,'document_reference':'https://example.invalid/docs'}
    assert api.patch(url,json=dict(revision=0,card=fields)).status_code==200
    assert api.patch(url,json=dict(revision=1,card={'client_name':'Клиент'})).status_code==200
    assert api.get(url).json()['card']['document_reference']==fields['document_reference']
    data,=api.get('/api/v2/3d-project-desk').json()['items']
    assert data['card']['client_name']=='Клиент'
    assert {key:data['card'][key] for key in card}==card
    assert 'Тестовая улица' not in api.get('/api/v2/3d-projects?summary=true').text
