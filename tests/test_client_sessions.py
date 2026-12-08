from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from fastapi.testclient import TestClient

from backend.v2.db import transaction
from backend.v2.security import COOKIE, CLIENT_SESSION_IDLE, digest
from tests.stage03.test_api import PASSWORD, admin_user, api, settings
from tests.test_constructor_orders import create_client


ORIGIN = 'https://testserver'
LOGIN = '/api/v2/auth/login'
ME = '/api/v2/auth/me'
LOGOUT = '/api/v2/auth/logout'


def browser(api):
    return TestClient(api.app,base_url=ORIGIN,headers={'Origin':ORIGIN})


def test_second_browser_preserves_first_session_and_projects(api,settings,admin_user):
    _,email = create_client(settings,admin_user['user_id'])
    credentials = {'email':email,'password':PASSWORD}
    with browser(api) as first, browser(api) as second:
        assert first.post(LOGIN,json=credentials).status_code==200
        token = first.cookies.get(COOKIE)
        assert second.post(LOGIN,json={**credentials,'password':'Invalid-Password!'}).status_code==401
        denied = second.post(LOGIN,json=credentials)
        assert denied.status_code==409 and denied.json()['detail']['code']=='ACCOUNT_IN_USE'
        assert COOKIE not in second.cookies
        assert first.cookies.get(COOKIE)==token and first.get(ME).status_code==200
        assert first.post(LOGIN,json=credentials).status_code==200  # The same browser may rotate its cookie.
        new_token = first.cookies.get(COOKIE)
        assert new_token!=token and first.get(ME).status_code==200
        assert second.get(ME,headers={'Cookie':f'{COOKIE}={token}'}).status_code==401
        project = first.post('/api/v2/3d-projects',json={'name':'Черновик первого браузера','scene':{}})
        assert project.status_code==201
        project_id = project.json()['project_id']
        assert first.post(LOGOUT,json={}).status_code==204
        assert second.post(LOGIN,json=credentials).status_code==200
        assert second.get('/api/v2/3d-projects/'+project_id).json()['name']=='Черновик первого браузера'
        assert first.get(ME,headers={'Cookie':f'{COOKIE}={new_token}'}).status_code==401


def test_idle_client_session_is_released_without_resurrecting_old_browser(api,settings,admin_user):
    _,email = create_client(settings,admin_user['user_id'])
    credentials = {'email':email,'password':PASSWORD}
    with browser(api) as first, browser(api) as second:
        assert first.post(LOGIN,json=credentials).status_code==200
        key = digest(first.cookies.get(COOKIE))
        with transaction(settings) as conn:
            activity = conn.execute('''UPDATE mf_sessions
                SET last_seen_at=now()-INTERVAL '2 minutes' WHERE token_hash=%s RETURNING last_seen_at''',(key,)).fetchone()
        assert first.get(ME).status_code==200
        with transaction(settings) as conn:
            assert conn.execute('SELECT last_seen_at FROM mf_sessions WHERE token_hash=%s',(key,)).fetchone()['last_seen_at'] > activity['last_seen_at']
            conn.execute('''UPDATE mf_sessions SET last_seen_at=now()-%s-INTERVAL '1 second'
                WHERE token_hash=%s''',(CLIENT_SESSION_IDLE,key))
        assert second.post(LOGIN,json=credentials).status_code==200
        assert first.get(ME).status_code==401
        assert first.post(LOGIN,json=credentials).status_code==409
        assert second.get(ME).status_code==200


def test_concurrent_first_sign_ins_issue_only_one_client_session(api, settings, admin_user):
    customer,email = create_client(settings,admin_user['user_id'])
    start = Barrier(2)
    with browser(api) as first, browser(api) as second, ThreadPoolExecutor(max_workers=2) as pool:
        def sign_in(client):
            start.wait(timeout=10)
            return client.post(LOGIN,json={'email':email,'password':PASSWORD})
        replies = list(pool.map(sign_in,(first,second)))
        assert sorted(response.status_code for response in replies)==[200,409]
        assert sorted(client.get(ME).status_code for client in (first,second))==[200,401]
    with transaction(settings) as conn:
        active = conn.execute('SELECT count(*) AS n FROM mf_sessions WHERE user_id=%s AND revoked_at IS NULL',
                              (customer,)).fetchone()['n']
        assert active==1
