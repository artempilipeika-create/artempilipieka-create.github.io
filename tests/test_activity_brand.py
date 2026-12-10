"""Foreground activity and client branding on a private test database and volume."""
import base64
from io import BytesIO
from uuid import uuid4

from PIL import Image, ImageChops
from pypdf import PdfReader

from backend.v2 import kitchen_album, sales_album, sales_render
from backend.v2.db import transaction
from backend.v2.localization import document_language
from tests.stage03.test_api import PASSWORD, admin_user, api, login, post, settings
from tests.test_assembly_workshop import gola_item
from tests.test_constructor_orders import create_client
from tests.test_kitchen_album import image


def new_project(api):
    module = {**gola_item(), 'countertopEnabled':False}
    return post(api, '/3d-projects', {
        'name':'Кухня Сосна', 'scene':{'schema_version':2, 'items':[module]},
    }, status=201)


def test_activity_joins_sessions_and_shows_actions_only_to_admin(api, settings, admin_user):
    admin_headers = {'Cookie':'mf_v2_session='+api.cookies.get('mf_v2_session')}
    api.cookies.clear()
    pulse = '/api/v2/activity/presence'
    assert api.post(pulse, json={'section':'site','extra':'x'*512}).status_code == 413
    assert api.post(pulse, json={'section':'site'}).status_code == 204
    cookie = api.cookies.get('mf_visit')
    assert cookie and api.post(pulse, json={'section':'site'}).status_code == 204
    assert cookie == api.cookies.get('mf_visit')
    assert api.get('/api/v2/admin/activity').status_code == 401
    overview = api.get('/api/v2/admin/activity?days=1', headers=admin_headers).json()
    assert overview['online']['guests'] == 1

    customer, email = create_client(settings, admin_user['user_id'])
    assert api.post('/api/v2/auth/login',json={'email':email,'password':PASSWORD}).status_code == 200
    with transaction(settings) as conn:
        last_login = conn.execute('SELECT last_seen_at FROM mf_sessions WHERE user_id=%s',(customer,)).fetchone()
    assert api.post(pulse, json={'section':'constructor'}).status_code == 204
    assert api.post(pulse, json={'section':'constructor'}).status_code == 204
    assert not api.cookies.get('mf_visit')
    with transaction(settings) as conn:
        assert conn.execute('SELECT last_seen_at FROM mf_sessions WHERE user_id=%s',(customer,)).fetchone() == last_login
    project = new_project(api)
    route = '/api/v2/3d-projects/'+project['project_id']
    assert api.get(route).status_code == 200
    assert api.get(route+'/specification.pdf').status_code == 200
    assert api.get('/api/v2/admin/activity').status_code == 403
    info_path = '/api/v2/admin/activity/'+str(customer)
    assert api.get(info_path).status_code == 403
    assert api.post('/api/v2/activity/bazis/'+project['project_id'],json={}).status_code == 403

    overview = api.get('/api/v2/admin/activity', params={'days':1,'q':email}, headers=admin_headers).json()
    assert overview['online'] == {'accounts':1,'guests':0,'constructor':1}
    entry, = overview['items']
    assert entry['user_id'] == str(customer) and entry['section_now'] == 'constructor'
    assert entry['minutes'] == entry['constructor_minutes'] and 1 <= entry['minutes'] <= 2
    assert overview['totals']['actions']['pdf'] == 1
    history = api.get(info_path+'?days=1', headers=admin_headers).json()
    assert {row['action'] for row in history['items']} == {'project_opened','project_created','pdf'}
    assert all(row['project']=='Кухня Сосна' for row in history['items'])
    assert api.post('/api/v2/auth/logout',json={}).status_code == 204
    overview = api.get('/api/v2/admin/activity?days=1', headers=admin_headers).json()
    assert overview['online']['accounts'] == 0
    assert any(r['user_id']==str(customer) and r['minutes'] for r in overview['items'])


def test_search_and_person_details_include_an_account_without_usage(api, settings, admin_user):
    admin_headers = {'Cookie':'mf_v2_session='+api.cookies.get('mf_v2_session')}
    customer, original_email = create_client(settings, admin_user['user_id'])
    email = f'romanyuk.{original_email}'
    with transaction(settings) as conn:
        conn.execute("UPDATE mf_users SET email=%s,display_name='' WHERE user_id=%s", (email,customer))
    result = api.get('/api/v2/admin/activity?days=1').json()
    assert str(customer) not in {row['user_id'] for row in result['items']}
    for query in (email, 'Романюк'):
        report = api.get('/api/v2/admin/activity',params={'days':1,'q':query}).json()
        row = next(item for item in report['items'] if item['user_id']==str(customer))
        assert row['minutes']==row['constructor_minutes']==0 and row['section_now'] is None
        assert report['online']==result['online'] and report['totals']==result['totals']
    detail = '/api/v2/admin/activity/'+str(customer)
    history = api.get(detail).json()
    assert history['account']['email']==email and history['account']['last_login_at'] is None
    assert history['items']==[] and history['sections']=={}
    login(api, email)
    assert api.get(detail).status_code==403
    history = api.get(detail,headers=admin_headers).json()
    assert history['account']['last_login_at'] and history['items']==[] and history['sections']=={}
    assert api.get('/api/v2/admin/activity/'+str(uuid4()),headers=admin_headers).status_code==404


def test_downloaded_photo_uses_company_without_another_generation(api, settings, admin_user, monkeypatch):
    _, email = create_client(settings, admin_user['user_id'])
    login(api, email)
    profile = '/api/v2/account/profile'
    assert api.patch(profile,json={'display_name':'Менеджер','company_name':'Уют мебель'}).status_code == 200
    project = new_project(api)
    route = '/api/v2/3d-projects/'+project['project_id']+'/sales-photo'
    picture = image()
    url = 'data:image/jpeg;base64,'+base64.b64encode(picture).decode()
    requests = []

    def generate(*args):
        requests.append(args[0])
        return url

    monkeypatch.setattr(sales_render,'generate',generate)
    command = {'version':project['version'],'preview_data_url':url,'request_id':str(uuid4()),'paid_confirmed':True}
    result = api.post(route,json=command).json()
    assert result['state'] == 'ready' and result['brand_name'] == 'Уют мебель'
    assert result['image_data_url'] == url
    photo_url = route+'/'+result['request_id']+'/image'
    first = api.get(photo_url)
    assert first.status_code == 200 and first.headers['content-type'] == 'image/jpeg'
    before = Image.open(BytesIO(picture)).convert('RGB')
    after = Image.open(BytesIO(first.content))
    assert before.size == after.size
    assert ImageChops.difference(before,after).getbbox()

    assert api.patch(profile,json={'display_name':'Менеджер','company_name':'Корона мебель'}).status_code == 200
    assert api.get(route).json()['brand_name'] == 'Корона мебель'
    second = api.get(photo_url)
    assert second.content != first.content and len(requests) == 1
    assert api.post(route,json=command).json()['state'] == 'ready' and len(requests) == 1
    owner = requests[0]
    with transaction(settings) as conn:
        rows = conn.execute('''SELECT action, count(*) AS n FROM mf_activity_actions
            WHERE user_id=%s GROUP BY action''',(owner,)).fetchall()
    assert {r['action']:r['n'] for r in rows} == {'photo_ready':1,'photo_downloaded':2}
    _, outside = create_client(settings, admin_user['user_id'])
    login(api, outside)
    assert api.get(photo_url).status_code == 404


def test_customer_brand_on_both_album_layouts():
    scene = {'items':[gola_item()], 'room':{'width':3000,'height':2700,'depth':3000}}
    for brand, language in (('Уют мебель','lt'),('Korona Meble','pl')):
        with document_language(language):
            for builder in (kitchen_album.render, sales_album.render):
                result = PdfReader(BytesIO(builder('Кухня Сосна',scene,{},image(),brand=brand)))
                assert result.metadata.author == brand
                assert result.root_object.get('/Lang') == language
                assert brand in result.pages[0].extract_text()
                assert 'MARTIN FOREST' not in result.pages[0].extract_text()
