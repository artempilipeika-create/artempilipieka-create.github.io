"""Disposable PostgreSQL, a private volume and a fake Telegram transport."""
import base64
import json
import time
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from uuid import uuid4
import pytest

from tests.stage03.test_api import settings, api, admin_user, login, publish, post, PASSWORD
from backend.v2 import constructor_telegram
from backend.v2.constructor_dispatch import dispatch_one
from backend.v2.constructor_telegram import Destination
from backend.v2.db import transaction
from backend.v2.security import grant, password_hash
from backend.v2.three_d_base import BASE_SOURCE_REVISION

DESTINATION = Destination('fake-test-token', '123456')


def create_client(settings, admin_id, constructor=True):
    user_id = uuid4()
    email = f'{user_id.hex}@example.invalid'
    with transaction(settings) as conn:
        conn.execute('''INSERT INTO mf_users(user_id,email,password_hash,email_verified_at,display_name)
            VALUES(%s,%s,%s,now(),%s)''', (user_id, email, password_hash(PASSWORD), 'Контрольный менеджер'))
        conn.execute("INSERT INTO mf_user_roles VALUES(%s,'client')", (user_id,))
        permissions = ['catalogue.read', 'orders.draft.write', 'orders.revision.create', 'orders.submit', 'orders.read',
                       'commercial_cut.use']
        if constructor:
            permissions.append('constructor.use')
        for permission in permissions:
            grant(conn, user_id=user_id, permission=permission, scope='own', actor=admin_id)
    return user_id, email


def native_order(api, settings, admin, variant, *, module=None):
    sender, email = create_client(settings, admin['user_id'])
    login(api, email)
    assert api.get('/api/v2/3d-bazis-export/access').status_code == 403
    name = 'Контрольная кухня ' + uuid4().hex[:6]
    scene = {'schema_version': 2, 'production_note': 'Сохранённая версия до отправки', 'items': [{
        'item_id': 'qa-base', 'name': 'Тумба 600', 'module_type': 'base_cabinet',
        'bazis_id': BASE_SOURCE_REVISION['id'], 'bazis_file': BASE_SOURCE_REVISION['file'],
        'bazis_sha256': BASE_SOURCE_REVISION['current'], 'bazis_resize': True,
        'width': 600, 'height': 820, 'depth': 510, 'layout': 'doors', 'drawers': 0, 'base': 'plinth',
        'x': 0, 'z': 0, 'rotation': 0, 'body_variant_id': variant, 'front_variant_id': variant,
    }]}
    if module:
        scene['items'][0].update(module)
    project = post(api, '/3d-projects', {'name': name, 'scene': scene}, status=201)
    made = post(api, '/3d-projects/'+project['project_id']+'/hardware-draft',
                {'version': project['version'], 'comment': 'Контрольная заявка'}, status=201)
    order_id = made['order_id']
    current = api.get('/api/v2/orders/'+order_id).json()
    assert current['constructor_handoff'] == 'draft'
    headers = {'If-Match': str(current['optimistic_lock_version']), 'Idempotency-Key': str(uuid4())}
    route = '/api/v2/orders/'+order_id+'/submit-constructor'
    body = {'revision_id': made['revision_id'], 'comment': 'Контрольная заявка',
            'hardware_supply': 'partner', 'hardware_note': 'Петли закупает партнёр'}
    assert api.post(route, json={'revision_id': made['revision_id']}, headers=headers).status_code == 422
    sent = api.post(route, json=body, headers=headers)
    assert sent.status_code == 200, sent.text
    assert sent.json()['constructor_handoff'] == 'pending'
    assert api.post(route, json=body, headers=headers).json() == sent.json()
    assert api.post(route, json=body, headers={**headers, 'Idempotency-Key': str(uuid4())}).status_code == 412
    changed = api.patch('/api/v2/3d-projects/'+project['project_id'],
                         json={'name': 'Новая версия', 'version': project['version'],
                               'scene': {**scene, 'production_note': 'После передачи'}})
    assert changed.status_code == 200, changed.text
    return order_id, name, sender, email


def test_assembly_album_is_granted_per_customer_and_uses_verified_drilling(api, settings, admin_user):
    from tests.test_assembly_workshop import gola_item
    from tests.test_production_drawing_pack import documents

    _, release = publish(api)
    material = api.get('/api/v2/catalogue/materials',params={'release':release,'thickness':18}).json()['items'][0]['variant_id']
    order_id, _, sender, email = native_order(api,settings,admin_user,material,module=gola_item())
    album=f'/api/v2/account/orders/{order_id}/assembly.pdf'
    manual=f'/api/v2/account/orders/{order_id}/manual-assembly.pdf'
    panel=f'/api/v2/account/orders/{order_id}/panel-a4.pdf?mark=M1-01'
    assert api.get(panel).status_code==403
    assert api.get(f'/api/v2/account/orders/{order_id}/assembly-steps.pdf').status_code==403
    machining=f'/api/v2/account/orders/{order_id}/machining.pdf'
    templates=f'/api/v2/account/orders/{order_id}/gola-templates.pdf'
    package=f'/api/v2/account/orders/{order_id}/drawing-package.zip'
    assert api.get(album).status_code==403
    assert api.get(manual).status_code==403
    assert api.get(machining).status_code==403
    assert api.get(package).status_code==403
    assert dispatch_one(settings,site_origin='https://www.martinforest.by')
    login(api,admin_user['email'])
    access=f'/api/v2/admin/customers/{sender}/access'
    grants={'constructor':True,'commercial_cut':True,'excel_export':False,'assembly_pdf':True}
    assert api.put(access,json=grants).status_code==200
    export=api.get(f'/api/v2/admin/constructor-orders/{order_id}/file').json()
    delivery=export['assembly_delivery']
    assert delivery['order']==order_id
    assert dispatch_one(settings,destination=DESTINATION,transport=lambda *args,**kwargs:('sent',46))
    login(api,email)
    before=api.get(album)
    assert api.head(panel).status_code==200
    assert api.get(panel).content.startswith(b'%PDF')
    assert api.get(f'/api/v2/account/orders/{order_id}/assembly-steps.pdf').content.startswith(b'%PDF')
    assert before.status_code==200 and before.content.startswith(b'%PDF')
    assert api.get(templates).status_code==404
    assert api.head(templates).status_code==404
    upload=f'/api/v2/assembly-native/{order_id}'
    report={'schema':1,'panels':[{'mark':'M1-01','module':'M1','name':'Дно','material':'ЛДСП',
           'size':[489,510,18],'holes':[{'x':9,'y':50,'z':0,'dx':0,'dy':0,'dz':1,'diameter':8,'depth':18}]}]}
    assert api.post(upload,json=report).status_code==403
    headers={'Authorization':'Bearer '+delivery['token']}
    assert api.post(f'/api/v2/assembly-native/{uuid4()}',json=report,headers=headers).status_code==403
    assert api.post(upload,json={**report,'schema':2},headers=headers).status_code==422
    response=api.post(upload,json=report,headers=headers)
    assert response.status_code==204,response.text
    assert api.post(upload,json=report,headers=headers).status_code==204
    changed={'schema':1,'panels':[{**report['panels'][0],'holes':[]}]}
    assert api.post(upload,json=changed,headers=headers).status_code==409
    after=api.get(album)
    assert after.status_code==200 and len(after.content)>len(before.content)
    sheet=api.get(manual)
    assert sheet.status_code==200 and sheet.content.startswith(b'%PDF')
    assert 'MF_05_Manual_Assembly_A4.pdf' in sheet.headers['content-disposition']
    cutout_pdf=api.get(machining)
    assert cutout_pdf.status_code==200 and cutout_pdf.content.startswith(b'%PDF')
    assert 'Martin_Forest_Cutouts_A3.pdf' in cutout_pdf.headers['content-disposition']
    assert api.head(machining).status_code==200
    bundle=api.get(package)
    assert bundle.status_code==200 and bundle.headers['content-type']=='application/zip'
    assert 'no-store' in {value.strip() for value in bundle.headers['Cache-Control'].split(',')}
    plans,sheets,cutouts=documents(bundle.content)
    assert 'Контрольная кухня' in plans[0] or 'КОНТРОЛЬНАЯ КУХНЯ' in plans[0]
    assert 'Очередность сборки' in sheets[0]
    assert all('Координаты входа' not in page for page in cutouts)
    login(api,admin_user['email'])
    _, outsider=create_client(settings,admin_user['user_id'])
    login(api,outsider)
    assert api.get(album).status_code in (403,404)
    assert api.get(manual).status_code in (403,404)
    assert api.get(package).status_code in (403,404)
    login(api,admin_user['email'])
    assert api.put(access,json={**grants,'assembly_pdf':False}).status_code==200
    login(api,email)
    assert api.get(album).status_code==403
    assert api.get(manual).status_code==403
    assert api.get(machining).status_code==403
    assert api.get(package).status_code==403


def test_draft_drawing_package_requires_the_saved_version(api, admin_user):
    from tests.test_assembly_workshop import gola_item
    from tests.test_production_drawing_pack import documents

    scene={'schema_version':2,'items':[gola_item()]}
    project=post(api,'/3d-projects',{'name':'Контрольная кухня','scene':scene},status=201)
    endpoint='/api/v2/3d-projects/'+project['project_id']
    first=api.get(endpoint+'/drawing-package.zip',params={'version':project['version']})
    assert first.status_code==200
    assert api.get(endpoint+'/gola-templates.pdf',params={'version':project['version']}).status_code==404
    assert 'Контрольная кухня' in next(documents(first.content))[0]
    sheet=api.get(endpoint+'/manual-assembly.pdf',params={'version':project['version']})
    pick={'version':project['version'],'item':scene['items'][0]['item_id']}
    panel=api.get(endpoint+'/panel-a4.pdf',params=pick)
    assert panel.status_code==200 and panel.content.startswith(b'%PDF')
    assert api.get(endpoint+'/panel-a4.pdf',params=dict(pick,item='unknown')).status_code==422
    from uuid import uuid4
    snapshot=api.post(endpoint+'/versions',json={'version':project['version'],'label':'Сборка А4','request_id':str(uuid4())})
    assert snapshot.status_code==201
    query=dict(version=project['version'],checkpoint=snapshot.json()['version_id'])
    issue=endpoint+'/assembly-steps.pdf?version='+str(project['version'])
    frozen=api.post(issue)
    assert frozen.status_code==200 and frozen.content.startswith(b'%PDF'),frozen.text[:100] if not frozen.is_success else ''
    assert api.post(issue).content==frozen.content
    version,=[v for v in api.get(endpoint+'/versions').json()['items'] if v.get('assembly_language')]
    original=endpoint+'/versions/'+version['version_id']+'/assembly-original.pdf'
    assert api.get(original).content==frozen.content
    assert api.get(endpoint+'/assembly-steps.pdf',params=dict(query,checkpoint=str(uuid4()))).status_code==404
    assert sheet.status_code==200 and sheet.headers['content-type']=='application/pdf'
    assert 'no-store' in sheet.headers['cache-control']
    changed=api.patch(endpoint,json={'name':'Новая кухня','version':project['version'],'scene':scene})
    assert changed.status_code==200
    stale=api.get(endpoint+'/drawing-package.zip',params={'version':project['version']})
    assert stale.status_code==409
    assert api.get(endpoint+'/manual-assembly.pdf',params={'version':project['version']}).status_code==409
    assert api.get(endpoint+'/panel-a4.pdf',params=pick).status_code==409
    old=api.get(endpoint+'/assembly-steps.pdf',params=query)
    assert api.get(original).content==frozen.content
    assert api.post(issue).status_code==409
    assert old.status_code==200 and old.content.startswith(b'%PDF')
    assert api.get(endpoint).json()['name']=='Новая кухня'
    current=api.get(endpoint+'/drawing-package.zip',params={'version':changed.json()['version']})
    assert current.status_code==200
    assert 'Новая кухня' in next(documents(current.content))[0]


def test_constructor_subscription_expires_in_an_existing_session(api, settings, admin_user, monkeypatch):
    from backend.v2 import sales_render
    from tests.test_assembly_workshop import gola_item
    from tests.test_kitchen_album import image

    publish(api)
    admin = {'Cookie':'mf_v2_session='+api.cookies.get('mf_v2_session')}
    customer,email = create_client(settings,admin_user['user_id'],constructor=False)
    access = f'/api/v2/admin/customers/{customer}/access'
    assert api.put(access,json={'constructor':True,'assembly_pdf':True}).status_code==200
    login(api,email)
    scene = {'items':[gola_item()]}
    project = post(api,'/3d-projects',{'name':'Контрольный 3D-черновик','scene':scene},status=201)
    url = '/api/v2/3d-projects/'+project['project_id']
    version = project['version']
    share = api.post(url+'/shares').json()['url'].split('token=')[-1]
    share_url = '/api/v2/3d-shares/'+share
    assert api.get(share_url).status_code==200
    draft = api.post(url+'/hardware-draft',json={'version':version})
    assert draft.status_code==201,draft.text
    order_url = '/api/v2/orders/'+draft.json()['order_id']
    order_version = api.get(order_url).json()['optimistic_lock_version']
    monkeypatch.setattr(sales_render,'generate',lambda *args,**kwargs: pytest.fail('A blocked render contacted the provider'))

    expiry = datetime.now(timezone.utc)+timedelta(seconds=2)
    update = api.put(access,json={'constructor':True,'constructor_access_until':expiry.isoformat()},headers=admin)
    assert update.status_code==200,update.text
    assert api.get(url).status_code==200
    limit = time.monotonic()+8
    while api.get(url).status_code==200 and time.monotonic()<limit:
        time.sleep(.1)
    denied = api.get(url)
    assert denied.status_code==403 and denied.json()['detail']['code']=='CONSTRUCTOR_ACCESS_REQUIRED'
    listed = api.get('/api/v2/admin/customers',params={'q':email},headers=admin).json()['items'][0]
    assert not listed['constructor'] and listed['constructor_configured']
    assert datetime.fromisoformat(listed['constructor_access_until'])==expiry
    assert api.patch(url,json={'name':'Изменения после окончания доступа','scene':scene,'version':version}).status_code==403
    preview = 'data:image/jpeg;base64,'+base64.b64encode(image()).decode()
    render = {'version':version,'request_id':str(uuid4()),'paid_confirmed':True,'preview_data_url':preview}
    assert api.post(url+'/sales-photo',json=render).status_code==403
    assert api.get(url+'/drawing-package.zip',params={'version':version}).status_code==403
    assert api.get(share_url).status_code==404
    assert api.patch(order_url+'/draft',headers={'If-Match':str(order_version)},
                     json={'business_name':'Изменение после окончания доступа'}).status_code==403
    assert api.get('/api/v2/account/orders').status_code==200

    renewed = (expiry+timedelta(days=30)).isoformat()
    assert api.put(access,json={'constructor':True,'constructor_access_until':renewed},headers=admin).status_code==200
    opened = api.get(url).json()
    assert opened['version']==version and opened['name']==project['name']
    assert api.get(share_url).status_code==200
    assert api.put(access,json={'constructor':False},headers=admin).status_code==200
    assert api.get(url).status_code==403 and api.get(share_url).status_code==404


def test_native_order_is_frozen_private_and_sent_once(api, settings, admin_user, monkeypatch):
    monkeypatch.setenv('MF_B3D_OWNER_SHA256', 'a' * 64)
    monkeypatch.setenv('MF_B3D_STATION_SHA256', 'b' * 64)
    monkeypatch.setenv('MF_B3D_USERS', 'station')
    _, release = publish(api)
    materials = api.get('/api/v2/catalogue/materials', params={'release': release, 'thickness': 18}).json()['items']
    assert materials
    variant = materials[0]['variant_id']
    order_id, name, sender, email = native_order(api, settings, admin_user, variant)
    assert api.get('/api/v2/b3d/jobs').status_code == 403
    assert not api.get('/api/v2/auth/me').json()['capabilities'].get('constructor_b3d')
    archive = '/api/v2/admin/constructor-orders'
    route = archive+'/'+order_id+'/file'
    assert api.get(archive).status_code == 403 and api.get(route).status_code == 403

    assert dispatch_one(settings)
    assert not dispatch_one(settings)  # Keep a downloadable file even without a configured bot.
    with transaction(settings) as conn:
        row = conn.execute('SELECT file_id FROM mf_constructor_order_handoffs WHERE order_id=%s', (order_id,)).fetchone()
        assert row['file_id']
        assert conn.execute('SELECT count(*) AS n FROM mf_production_jobs WHERE order_id=%s', (order_id,)).fetchone()['n'] == 0
    assert api.get('/api/v2/files/'+str(row['file_id'])+'/download').status_code == 403

    calls = []
    def transport(destination, data, filename, text):
        assert destination == DESTINATION
        calls.append((data, filename, text))
        return 'sent', 45

    assert dispatch_one(settings, destination=DESTINATION, transport=transport)
    assert not dispatch_one(settings, destination=DESTINATION, transport=transport)
    data, filename, text = calls[0]
    assert len(calls) == 1 and filename.endswith('.mf-bazis.json') and email in text and order_id in text
    assert 'Без фурнитуры — комплектует партнёр' in text and 'Петли закупает партнёр' in text
    payload = json.loads(data)
    assert payload['project_name'] == name and payload['project_note'] == 'Сохранённая версия до отправки'
    assert payload['items'][0]['source_sha256'] == BASE_SOURCE_REVISION['current']

    login(api, admin_user['email'])
    item = next(o for o in api.get(archive).json()['items'] if o['order_id'] == order_id)
    assert item['status'] == 'sent' and item['sender_id'] == str(sender) and item['telegram_message_id'] == 45
    expected = [order_id]
    for query in [name.upper(), '№ '+(item['display_number'] or order_id[:8]), order_id[:8]]:
        matches = api.get(archive, params={'q':query,'status':'sent'}).json()['items']
        assert [row['order_id'] for row in matches] == expected
    assert api.get(archive,params={'q':name,'status':'failed'}).json()['items'] == []
    assert api.get(archive,params={'q':'%'}).json()['items'] == []
    assert api.get(archive,params={'status':'all'}).status_code == 422
    assert item['hardware_supply'] == 'partner' and item['hardware_note'] == 'Петли закупает партнёр'
    assert api.get(route).content == data
    assert api.post(archive+'/'+order_id+'/retry', json={}).status_code == 409

    folder_archive = '/api/v2/agent/constructor-orders'
    folder_file = folder_archive+'/'+order_id+'/file'
    monkeypatch.setenv('MF_STAGING_AGENT_API', 'enabled')
    monkeypatch.setenv('MF_CONSTRUCTOR_FOLDER_TOKEN', 'a'*64)
    headers = {'Authorization': 'Bearer '+'a'*64}
    assert api.get(folder_archive, headers=headers).status_code == 403  # Browser cookie present.
    api.cookies.clear()
    api.headers.pop('Origin', None)
    assert api.get(folder_archive).status_code == 403
    assert api.get(folder_file, headers={'Authorization': 'Bearer '+'b'*64}).status_code == 403
    response = api.get(folder_archive, headers=headers)
    assert response.status_code == 200 and response.headers['cache-control'] == 'no-store'
    saved = next(o for o in response.json()['items'] if o['order_id'] == order_id)
    assert set(saved) == {'order_id', 'sender_id', 'sender_email', 'submitted_at', 'display_number', 'sha256'}
    assert saved['sender_email'] == email and saved['sha256'] == sha256(data).hexdigest()
    assert not any(o['order_id'] == order_id for o in api.get(folder_archive, params={'before': order_id},
                                                              headers=headers).json()['items'])
    assert api.get(folder_file, headers=headers).content == data
    assert api.get(folder_archive+'/'+str(uuid4())+'/file', headers=headers).status_code == 404
    assert api.get(archive, headers=headers).status_code in (401, 403)
    assert api.post(folder_archive+'/'+order_id+'/retry', headers=headers, json={}).status_code == 404


def test_telegram_upload_is_a_document_in_the_configured_chat(monkeypatch):
    calls = []

    class FakeResponse:
        status = 200

        def read(self, limit):
            return b'{"ok":true,"result":{"message_id":17}}'

    class FakeConnection:
        def __init__(self, host, timeout):
            assert host == 'api.telegram.org'
            self.connected = False

        def connect(self):
            self.connected = True

        def request(self, method, path, body, headers):
            assert self.connected
            calls.append((method, path, body, headers['Content-Type']))

        def getresponse(self):
            return FakeResponse()

        def close(self):
            pass

    monkeypatch.setattr(constructor_telegram, 'HTTPSConnection', FakeConnection)
    document = b'{"format":"martin-forest-bazis-native-v2"}'
    assert constructor_telegram.send_document(DESTINATION, document, 'test.mf-bazis.json', 'Заказ 001') == ('sent', 17)
    method, path, body, content_type = calls[0]
    assert method=='POST' and path.endswith('/sendDocument') and content_type.startswith('multipart/form-data; boundary=')
    assert b'name="chat_id"\r\n\r\n123456' in body
    assert b'name="document"; filename="test.mf-bazis.json"' in body and document in body
