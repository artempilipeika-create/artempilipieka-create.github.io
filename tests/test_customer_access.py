from uuid import uuid4

from cryptography.fernet import Fernet
from fastapi.testclient import TestClient

from backend.v2.app import create_app
from backend.v2.db import transaction
from backend.v2.security import WebPolicy
from tests.stage03.test_api import PASSWORD, admin_user, api, login, settings


def test_customer_rights_require_explicit_admin_approval(api, settings, admin_user):
    admin_cookie = api.cookies.get('mf_v2_session')
    email = f'{uuid4().hex}@example.invalid'
    response = api.post('/api/v2/auth/register', json={'email': email, 'password': PASSWORD})
    assert response.status_code == 201, response.text
    user_id = response.json()['user_id']
    customers = '/api/v2/admin/customers'
    access = f'{customers}/{user_id}/access'
    items = api.get(customers, params={'q': email}).json()['items']
    assert [(u['email_verified'], u['constructor'], u['commercial_cut'], u['excel_export']) for u in items] == [
        (False, False, False, False)]
    with transaction(settings) as conn:
        conn.execute('UPDATE mf_users SET email_verified_at=now() WHERE user_id=%s', (user_id,))

    def set_access(constructor, commercial_cut, excel_export):
        response = api.put(access, json={'constructor': constructor, 'commercial_cut': commercial_cut, 'excel_export': excel_export},
                           headers={'Cookie': f'mf_v2_session={admin_cookie}'})
        assert response.status_code == 200, response.text

    login(api, email)
    projects = '/api/v2/3d-projects'
    exporter = '/api/v2/3d-bazis-export/access'
    assert api.get(customers).status_code == 403
    assert api.put(access, json={'constructor': True, 'commercial_cut': True, 'excel_export': True}).status_code == 403
    assert api.get(projects).status_code == 403
    assert api.get(exporter).status_code == 403
    assert api.put('/api/v2/account/estimate-settings', json={'markup': 25}).json() == {'markup': 25}

    set_access(False, True, True)
    assert api.get(exporter).status_code == 403
    assert api.get(f'{projects}/{uuid4()}/detalization.xlsx?version=1').status_code == 403
    assert api.post('/api/v2/orders', json={'business_name':'Проверка распила'}).status_code == 201
    set_access(True, False, False)
    assert api.get(projects).status_code == 200
    assert api.get(exporter).status_code == 403
    assert api.post('/api/v2/orders', json={'business_name':'Проверка распила'}).status_code == 403
    saved = api.post(projects, json={'name': 'Проверка прав', 'scene': {'items': []}})
    assert saved.status_code == 201, saved.text
    project = f"{projects}/{saved.json()['project_id']}"
    assert api.post(project + '/hardware-draft', json={'version': 1}).status_code == 403
    excel = project + '/detalization.xlsx?version=1'
    assert api.get(excel).status_code == 403
    set_access(True, False, True)
    assert api.get(exporter).status_code == 403
    assert api.get(excel).status_code == 422
    assert api.get(project + '/prices?version=1').status_code == 200
    assert api.get(project + '/prices?version=2').status_code == 409
    assert api.get(f'{projects}/{uuid4()}/detalization.xlsx?version=1').status_code == 404
    set_access(False, True, True)
    assert api.get(project).status_code == 403
    assert api.get(project + '/specification.pdf').status_code == 403
    assert api.get(exporter).status_code == 403
    assert api.get(excel).status_code == 403
    set_access(True, False, True)
    assert api.get(project).status_code == 200


def test_exact_public_origin_and_current_railway_origin(settings):
    current, public = 'https://staging.example.invalid', 'https://www.example.invalid'
    policy = WebPolicy(current, Fernet.generate_key(), public_origin=public)
    with TestClient(create_app(settings, policy), base_url=public) as client:
        for origin, expected in ((public, 401), (current, 401),
                                 ('https://www.example.invalid.attacker.invalid', 403), (None, 403)):
            response = client.post('/api/v2/auth/login', json={'email': 'nobody@example.invalid', 'password': PASSWORD},
                                   headers={'Origin': origin} if origin else {})
            assert response.status_code == expected


def test_customer_trash_revokes_access_and_allows_registration_with_the_same_email(api, settings, admin_user):
    admin_headers = {'Cookie': f"mf_v2_session={api.cookies.get('mf_v2_session')}"}
    email = f'{uuid4().hex}@example.invalid'
    credentials = {'email': email, 'password': PASSWORD}
    customers = '/api/v2/admin/customers'
    projects = '/api/v2/3d-projects'

    def register(body):
        response = api.post('/api/v2/auth/register', json=body)
        assert response.status_code == 201, response.text
        user_id = response.json()['user_id']
        with transaction(settings) as conn:
            conn.execute('UPDATE mf_users SET email_verified_at=now() WHERE user_id=%s', (user_id,))
        return user_id

    original_user = register(credentials)
    original_path = f'{customers}/{original_user}'
    assert api.put(original_path + '/access', json={'constructor': True, 'bazis_export': False},
                   headers=admin_headers).status_code == 200
    login(api, email)
    assert api.delete(original_path).status_code == 403
    assert api.post(original_path + '/restore', json={}).status_code == 403
    old_session = {'Cookie': f"mf_v2_session={api.cookies.get('mf_v2_session')}"}
    project = api.post(projects, json={'name': 'Проверка корзины', 'scene': {'items': []}}).json()
    project_path = f"{projects}/{project['project_id']}"
    share = api.post(project_path + '/shares', json={}).json()['url'].split('token=', 1)[1]
    share_path = '/api/v2/3d-shares/' + share
    assert api.get(share_path).status_code == 200

    assert api.delete(f"{customers}/{admin_user['user_id']}", headers=admin_headers).status_code == 404
    assert api.delete(original_path, headers=admin_headers).status_code == 204
    assert api.get(project_path, headers=old_session).status_code == 401
    assert api.get(share_path).status_code == 404
    assert api.post('/api/v2/auth/login', json=credentials).status_code == 401
    assert api.get(customers, params={'q': email}, headers=admin_headers).json()['items'] == []
    trash = api.get(customers, params={'q': email, 'archived': True}, headers=admin_headers).json()['items']
    assert len(trash) == 1 and trash[0]['user_id'] == original_user and trash[0]['archived_at']

    new_credentials = {**credentials, 'password': PASSWORD + 'Second registration'}
    new_user = register(new_credentials)
    new_path = f'{customers}/{new_user}'
    assert new_user != original_user
    assert api.put(new_path + '/access', json={'constructor': True, 'bazis_export': False},
                   headers=admin_headers).status_code == 200
    assert api.post('/api/v2/auth/login', json=new_credentials).json()['user_id'] == new_user
    assert api.get(project_path).status_code == 404
    collision = api.post(original_path + '/restore', json={}, headers=admin_headers)
    assert collision.status_code == 409 and collision.json()['detail']['code'] == 'CUSTOMER_EMAIL_IN_USE'

    assert api.delete(new_path, headers=admin_headers).status_code == 204
    assert api.post(original_path + '/restore', json={}, headers=admin_headers).status_code == 204
    assert api.get(project_path, headers=old_session).status_code == 401
    login(api, email)
    assert api.get(project_path).json()['name'] == project['name']
    assert api.get(share_path).status_code == 200
