from fastapi.testclient import TestClient

from backend.v2.security import COOKIE


def fixture_login(api,email,password):
    """Keep the same synthetic customer browser when switching API test actors."""
    sessions = getattr(api,'fixture_customer_sessions',{})
    previous = sessions.get(email)
    headers = {'Cookie':f'{COOKIE}={previous}'} if previous else {}
    api.cookies.clear()
    response = api.post('/api/v2/auth/login',json={'email':email,'password':password},headers=headers)
    assert response.status_code==200,response.text
    if response.json()['roles']==['client']:
        sessions[email] = api.cookies.get(COOKIE)
        api.fixture_customer_sessions = sessions


def release_fixture_session(api,email):
    """End a synthetic API browser session before handing the account to Chromium."""
    session = getattr(api,'fixture_customer_sessions',{}).pop(email,None)
    if session:
        with TestClient(api.app,base_url='https://testserver') as browser:
            response = browser.post('/api/v2/auth/logout',json={},
                headers={'Origin':'https://testserver','Cookie':f'{COOKIE}={session}'})
            assert response.status_code==204,response.text
