from dataclasses import replace
from types import SimpleNamespace
from urllib.parse import parse_qs, urlsplit

from fastapi.testclient import TestClient
import pyotp

from backend.v2 import admin_mfa
from backend.v2.app import create_app
from backend.v2.db import connect
from backend.v2.security import COOKIE
from tests.stage03.test_api import PASSWORD, admin_user, api, settings


def test_admin_enrollment_revokes_old_sessions_and_requires_a_fresh_factor(api, settings, admin_user, monkeypatch):
    now = SimpleNamespace(seconds=1_780_000_000)
    monkeypatch.setattr(admin_mfa, 'time', SimpleNamespace(time=lambda: now.seconds))
    qr_uris = []
    encoder = admin_mfa.segno.make_qr

    def observe_qr(uri):
        qr_uris.append(uri)
        return encoder(uri)

    monkeypatch.setattr(admin_mfa.segno, 'make_qr', observe_qr)
    policy = replace(api.app.state.policy, admin_mfa_required=True)
    app = create_app(settings, policy)
    origin = {'Origin':policy.origin}
    old_cookie = api.cookies.get(COOKIE)
    credentials = {'email':admin_user['email'], 'password':PASSWORD}
    staff = '/api/v2/admin/customers'
    login = '/api/v2/auth/login'
    me = '/api/v2/auth/me'
    setup = '/api/v2/auth/admin-mfa/setup'
    qr = '/api/v2/auth/admin-mfa/setup-qr'
    confirm = '/api/v2/auth/admin-mfa/confirm'
    old_browser = {'Cookie':f'{COOKIE}={old_cookie}'}
    with (TestClient(app, base_url=policy.origin, headers=origin) as owner,
          TestClient(app, base_url=policy.origin, headers=origin) as other):
        assert owner.get(staff, headers=old_browser).json()['detail']['code'] == 'ADMIN_MFA_SETUP_REQUIRED'
        assert owner.get(me, headers=old_browser).json()['capabilities'] == {}
        assert owner.post(login, json=credentials).status_code == 200
        assert owner.get(staff).status_code == 403
        assert owner.post(setup, json={'password':'wrong'}).status_code == 403
        setup_result = owner.post(setup, json={'password':PASSWORD})
        assert setup_result.status_code == 200
        first = setup_result.json()
        first_image = owner.get(qr, params={'version':first['version']})
        assert first_image.content.startswith(b'\x89PNG') and first_image.headers['cache-control'] == 'no-store'
        retried = owner.post(setup, json={'password':PASSWORD})
        assert retried.status_code == 200
        fresh_setup = retried.json()
        assert fresh_setup['version'] != first['version']
        assert fresh_setup['authenticator_name'] != first['authenticator_name']
        assert owner.get(qr, params={'version':first['version']}).status_code == 409
        image = owner.get(qr, params={'version':fresh_setup['version']})
        assert image.content.startswith(b'\x89PNG') and image.content != first_image.content
        assert parse_qs(urlsplit(qr_uris[-1]).query)['issuer'] == [fresh_setup['authenticator_name']]
        first_code = pyotp.TOTP(first['secret']).generate_otp(now.seconds//30)
        stale_confirmation = owner.post(confirm, json={'code':first_code,'version':first['version']})
        assert stale_confirmation.status_code == 409
        assert stale_confirmation.json()['detail']['code'] == 'ADMIN_MFA_SETUP_EXPIRED'
        app_code = pyotp.TOTP(fresh_setup['secret'])
        current = app_code.generate_otp(now.seconds//30)
        wrong = next(f'{n:06d}' for n in range(10)
                     if f'{n:06d}' not in {app_code.generate_otp(now.seconds//30+i) for i in (-1,0,1)})
        assert other.get(qr).status_code == 401
        assert other.post(login, json=credentials).status_code == 200
        assert other.get(qr).status_code == 409
        mismatch = owner.post(confirm, json={'code':wrong,'version':fresh_setup['version']})
        assert mismatch.status_code == 401
        assert mismatch.json()['detail']['code'] == 'ADMIN_MFA_SETUP_CODE_MISMATCH'
        activation = owner.post(confirm, json={'code':current,'version':fresh_setup['version']})
        assert activation.status_code == 200
        recovery = activation.json()['recovery_codes']
        assert len(set(recovery)) == 8
        assert owner.get(me).json()['admin_mfa'] == 'enabled'
        assert owner.get(staff).status_code == 200
        assert owner.get(qr).status_code == 409
        assert other.get(staff).status_code == 401
        assert other.get(staff, headers=old_browser).status_code == 401
        other.cookies.clear()
        assert other.post(login, json=credentials).json()['detail']['code'] == 'ADMIN_MFA_REQUIRED'
        assert not other.cookies.get(COOKIE)
        assert other.post(login, json={**credentials, 'verification_code':current}).status_code == 401
        now.seconds += 30
        fresh = app_code.generate_otp(now.seconds//30)
        assert other.post(login, json={**credentials, 'verification_code':fresh}).status_code == 200
        assert other.get(staff).status_code == 200
        assert other.post(login, json={**credentials, 'verification_code':fresh}).status_code == 401
        assert other.post(login, json={**credentials, 'verification_code':recovery[0]}).status_code == 200
        assert other.post(login, json={**credentials, 'verification_code':recovery[0]}).status_code == 401
        assert owner.post(setup, json={'password':PASSWORD}).status_code == 401
        replacement = owner.post(setup, json={'password':PASSWORD, 'current_code':recovery[1]})
        assert replacement.status_code == 200
        new_secret = replacement.json()['secret']
        code = pyotp.TOTP(new_secret).generate_otp(now.seconds//30)
        assert owner.post(confirm, json={'code':code}).status_code == 200
        assert other.get(staff).status_code == 401
        assert other.post(login, json={**credentials, 'verification_code':recovery[2]}).status_code == 401
        for _ in range(2):
            assert other.post(login, json={**credentials, 'verification_code':wrong+'0'}).status_code == 401
        assert other.post(login, json={**credentials, 'verification_code':wrong+'0'}).status_code == 429
    with connect(settings) as conn:
        factor = admin_mfa.available_factor(conn, admin_user['user_id'])
        assert new_secret.encode() not in factor['sealed_secret']
        assert all(code.replace('-','') not in factor['recovery_hashes'] for code in recovery)
