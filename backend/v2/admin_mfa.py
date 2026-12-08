"""Authenticator enrollment, replay prevention and one-use administrator recovery codes."""
import base64
from hashlib import sha256
import hmac
import io
import re
import secrets
import time

from cryptography.fernet import Fernet, InvalidToken
from fastapi import APIRouter, Query, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field
import pyotp
import segno

from .db import transaction
from .events import record_event
from .security import digest, error, identity, new_session, password_valid, rate_limit, throttle_auth

SETUP_VERSION_PATTERN = r'^[0-9a-f]{64}$'


class Enrollment(BaseModel):
    model_config = ConfigDict(extra='forbid')
    password: str = Field(min_length=1, max_length=128)
    current_code: str = Field(default='', max_length=40)


class Confirmation(BaseModel):
    model_config = ConfigDict(extra='forbid')
    code: str = Field(pattern=r'^[0-9]{6}$')
    version: str | None = Field(default=None, pattern=SETUP_VERSION_PATTERN)


def cipher(policy):
    key = hmac.digest(base64.urlsafe_b64decode(policy.email_seal_key), b'Martin Forest administrator TOTP v1', 'sha256')
    return Fernet(base64.urlsafe_b64encode(key))


def available_factor(conn, user_id):
    return conn.execute('SELECT * FROM mf_admin_mfa WHERE user_id=%s', (user_id,)).fetchone()


def authenticator_name(version):
    return 'Martin Forest '+version[:6].upper()


def otp_step(policy, sealed_secret, code, last_step=-1):
    if not re.fullmatch(r'[0-9]{6}', code):
        return None
    try:
        totp = pyotp.TOTP(cipher(policy).decrypt(bytes(sealed_secret)).decode('ascii'))
    except InvalidToken:
        # A recovery code still works if the application sealing key had to be rotated.
        return None
    step = int(time.time()) // totp.interval
    for candidate in (step, step - 1, step + 1):
        if candidate > last_step and hmac.compare_digest(totp.generate_otp(candidate), code):
            return candidate
    return None


def consume_code(conn, policy, factor, code):
    # Callers serialize all changes to a factor by locking its mf_users row.
    code = code.strip()
    normalized = code.replace('-', '').upper()
    if re.fullmatch(r'[0-9A-F]{20}', normalized):
        hashed = digest(normalized)
        if any(hmac.compare_digest(hashed, stored) for stored in factor['recovery_hashes']):
            conn.execute('UPDATE mf_admin_mfa SET recovery_hashes=array_remove(recovery_hashes,%s) WHERE user_id=%s',
                         (hashed, factor['user_id']))
            return 'recovery'
    step = otp_step(policy, factor['sealed_secret'], code, factor['last_step'])
    if step is not None:
        conn.execute('UPDATE mf_admin_mfa SET last_step=%s WHERE user_id=%s', (step, factor['user_id']))
        return 'totp'
    return None


def invalid_code(code='ADMIN_MFA_INVALID'):
    # Returning the error commits the attempt counter. HTTPException would roll it back.
    return JSONResponse({'detail': {'code': code}}, status_code=401)


def audit(conn, settings, user, event, reason):
    user_id = user['user_id']
    record_event(conn, settings, actor=user_id, action=event, object_type='user', object_id=user_id, reason=reason)


def enrollment_user(conn, request, *, lock=False):
    user = identity(conn, request, allow_admin_setup=True)
    if user['roles'] != {'admin'}:
        error(403, 'PERMISSION_DENIED')
    if lock:
        conn.execute('SELECT 1 FROM mf_users WHERE user_id=%s FOR UPDATE', (user['user_id'],))
        user = identity(conn, request, allow_admin_setup=True)
        if user['roles'] != {'admin'}:
            error(403, 'PERMISSION_DENIED')
    return user


def pending(conn, user, version):
    row = conn.execute('''SELECT sealed_secret FROM mf_admin_mfa_setup
        WHERE user_id=%s AND session_id=%s AND expires_at>statement_timestamp()''',
        (user['user_id'], user['session_id'])).fetchone()
    if not row:
        error(409, 'ADMIN_MFA_SETUP_EXPIRED')
    sealed = bytes(row['sealed_secret'])
    if version is not None and version != sha256(sealed).hexdigest():
        error(409, 'ADMIN_MFA_SETUP_EXPIRED')
    return sealed


def router(settings, policy):
    api = APIRouter(prefix='/api/v2/auth/admin-mfa')

    @api.post('/setup')
    def setup(body: Enrollment, request: Request):
        throttle_auth(settings, policy, request)
        with transaction(settings) as conn:
            user = enrollment_user(conn, request, lock=True)
            rate_limit(conn, 'admin-mfa-setup:'+str(user['user_id']), maximum=8, seconds=600)
            if not password_valid(body.password, user['password_hash']):
                return JSONResponse({'detail': {'code': 'REAUTH_REQUIRED'}}, status_code=403)
            factor = available_factor(conn, user['user_id'])
            if factor and not consume_code(conn, policy, factor, body.current_code):
                return invalid_code()
            secret = pyotp.random_base32()
            sealed = cipher(policy).encrypt(secret.encode('ascii'))
            conn.execute('''INSERT INTO mf_admin_mfa_setup(user_id,session_id,sealed_secret,expires_at)
                VALUES (%s,%s,%s,statement_timestamp()+interval '10 minutes')
                ON CONFLICT (user_id) DO UPDATE SET session_id=excluded.session_id,
                    sealed_secret=excluded.sealed_secret, expires_at=excluded.expires_at''',
                (user['user_id'], user['session_id'], sealed))
            version = sha256(sealed).hexdigest()
            return {'secret': secret, 'version': version, 'authenticator_name': authenticator_name(version)}

    @api.get('/setup-qr')
    def setup_qr(request: Request, version: str | None = Query(default=None, pattern=SETUP_VERSION_PATTERN)):
        with transaction(settings) as conn:
            user = enrollment_user(conn, request)
            sealed = pending(conn, user, version)
            secret = cipher(policy).decrypt(sealed).decode('ascii')
        issuer = authenticator_name(sha256(sealed).hexdigest())
        uri = pyotp.TOTP(secret).provisioning_uri(name=user['email'], issuer_name=issuer)
        png = io.BytesIO()
        segno.make_qr(uri).save(png, kind='png', scale=5)
        return Response(png.getvalue(), media_type='image/png',
                        headers={'Cross-Origin-Resource-Policy': 'same-origin'})

    @api.post('/confirm')
    def confirm(body: Confirmation, request: Request, response: Response):
        throttle_auth(settings, policy, request)
        with transaction(settings) as conn:
            user = enrollment_user(conn, request, lock=True)
            sealed = pending(conn, user, body.version)
            rate_limit(conn, 'admin-mfa-confirm:'+str(user['user_id']), maximum=8, seconds=600)
            step = otp_step(policy, sealed, body.code)
            if step is None:
                return invalid_code('ADMIN_MFA_SETUP_CODE_MISMATCH')
            codes = [secrets.token_hex(10).upper() for _ in range(8)]
            conn.execute('''INSERT INTO mf_admin_mfa(user_id,sealed_secret,last_step,recovery_hashes)
                VALUES (%s,%s,%s,%s) ON CONFLICT (user_id) DO UPDATE SET sealed_secret=excluded.sealed_secret,
                last_step=excluded.last_step, recovery_hashes=excluded.recovery_hashes''',
                (user['user_id'], sealed, step, [digest(code) for code in codes]))
            conn.execute('DELETE FROM mf_admin_mfa_setup WHERE user_id=%s', (user['user_id'],))
            conn.execute('UPDATE mf_sessions SET revoked_at=statement_timestamp() WHERE user_id=%s AND revoked_at IS NULL',
                         (user['user_id'],))
            new_session(conn, policy, user['user_id'], response, admin_mfa_verified=True)
            audit(conn, settings, user, 'auth.admin_mfa_configured', 'Authenticator verified; previous sessions revoked')
        return {'recovery_codes': ['-'.join(code[i:i+5] for i in range(0,20,5)) for code in codes]}

    return api
