from uuid import uuid4
from pydantic import BaseModel, ConfigDict, Field, field_validator
from fastapi import APIRouter, Request, Response
from psycopg.errors import UniqueViolation
from . import admin_mfa
from .db import transaction
from .localization import Language, DEFAULT_LANGUAGE, language, set_language_cookie
from .pricing_currency import Currency, default_currency
from .events import record_event
from .security import (COOKIE, CLIENT_PERMISSIONS, admit_client_session, digest, error, grant, identity, network_bucket,
                       new_session, password_hash, password_valid, rate_limit, refresh_client_session, throttle_auth)
from .mail import queue_verification, confirm, deliver_verification, provider_name, MailDeliveryError

class StrictModel(BaseModel):
    model_config = ConfigDict(extra='forbid')

class Credentials(StrictModel):
    email: str = Field(min_length=3,max_length=254)
    password: str = Field(min_length=12,max_length=128)

    @field_validator('email')
    @classmethod
    def normalize_email(cls,value):
        import re
        value = value.strip().lower()
        if not re.fullmatch(r'[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+',value) or any(ord(c)<32 for c in value):
            raise ValueError('Invalid email')
        return value

class LanguagePreference(StrictModel):
    language: Language


class CurrencyPreference(StrictModel):
    currency: Currency


class Registration(Credentials):
    language: Language = DEFAULT_LANGUAGE
    currency: Currency = 'BYN'


class LoginCredentials(Credentials):
    # Existing v9 hashes may have passwords shorter than the new registration policy.
    password: str = Field(min_length=1,max_length=128)

class Login(LoginCredentials):
    verification_code: str = Field(default='', max_length=40)

class Confirmation(StrictModel):
    token: str = Field(min_length=40,max_length=128)

class EmailRequest(StrictModel):
    email: str = Field(min_length=3,max_length=254)

    @field_validator('email')
    @classmethod
    def normalize_email(cls,value):
        import re
        value = value.strip().lower()
        if not re.fullmatch(r'[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+',value) or any(ord(c)<32 for c in value):
            raise ValueError('Invalid email')
        return value


def user_dto(user):
    return {'user_id':str(user['user_id']), 'email':user['email'],'roles':sorted(user['roles']),
            'account_status':user['account_status'],'email_verified':bool(user['email_verified_at']),
            'language':language(user.get('language')), 'currency':default_currency(user.get('currency')),
            # Exact capabilities filled from current grants by /me; no secrets or session hash.
            'verification_required':not bool(user['email_verified_at'])}


def router(settings, policy):
    api = APIRouter(prefix='/api/v2/auth')

    @api.post('/register',status_code=201)
    def register(body: Registration, request: Request, response: Response):
        throttle_auth(settings,policy,request)
        user_id = uuid4()
        encoded = password_hash(body.password)
        try:
            with transaction(settings) as conn:
                user = conn.execute('''INSERT INTO mf_users(user_id,email,password_hash,language,currency)
                    VALUES (%s,%s,%s,%s,%s) RETURNING *''',(user_id,body.email,encoded,body.language,body.currency)).fetchone()
                conn.execute("INSERT INTO mf_user_roles VALUES (%s,'client')",(user_id,))
                for permission in CLIENT_PERMISSIONS:
                    grant(conn,user_id=user_id,permission=permission,scope='own',actor=user_id)
                record_event(conn,settings,actor=user_id,action='auth.registered',object_type='user',object_id=user_id,reason='Client registration')
                delivery_id = queue_verification(conn,settings,policy,user,network_bucket(request))
                result = user_dto({**user,'roles':{'client'}})
        except UniqueViolation:
            error(409,'REGISTRATION_UNAVAILABLE')
        try:
            deliver_verification(settings,policy,delivery_id)
        except MailDeliveryError:
            error(503,'EMAIL_DELIVERY_FAILED')
        result['registration_pending'] = True
        result['provider'] = provider_name()
        set_language_cookie(response, body.language)
        return result

    @api.post('/login')
    def login(body: Login, request: Request, response: Response):
        throttle_auth(settings,policy,request)
        with transaction(settings) as conn:
            user = conn.execute('SELECT * FROM mf_users WHERE lower(email)=%s AND archived_at IS NULL FOR UPDATE',
                                (body.email,)).fetchone()
            encoded = user['password_hash'] if user else password_hash('dummy-login-value')
            valid = password_valid(body.password,encoded)
            if not user or not valid:
                error(401,'LOGIN_FAILED')
            roles = {r['role'] for r in conn.execute('SELECT role FROM mf_user_roles WHERE user_id=%s',(user['user_id'],))}
            if user['account_status'] != 'active' and not (user['account_status']=='blocked' and roles=={'client'}):
                error(403,'ACCOUNT_BLOCKED')
            if not roles or 'service_agent' in roles:
                error(403,'PERMISSION_DENIED')
            if roles == {'client'} and not user['email_verified_at']:
                error(403,'EMAIL_NOT_VERIFIED')
            factor = admin_mfa.available_factor(conn, user['user_id']) if 'admin' in roles else None
            if factor:
                if not body.verification_code.strip():
                    error(401,'ADMIN_MFA_REQUIRED')
                rate_limit(conn, 'admin-mfa-login:'+str(user['user_id']), maximum=8, seconds=600)
                method = admin_mfa.consume_code(conn, policy, factor, body.verification_code)
                if not method:
                    return admin_mfa.invalid_code()
                if method == 'recovery':
                    admin_mfa.audit(conn, settings, user, 'auth.admin_mfa_recovery_used', 'One-time recovery code used')
            old = request.cookies.get(COOKIE,'')
            old_hash = digest(old) if old and len(old)<=256 else None
            if roles == {'client'}:
                admit_client_session(conn,user['user_id'],old_hash)
            if not encoded.startswith('pbkdf2_sha256$600000$'):
                conn.execute('UPDATE mf_users SET password_hash=%s WHERE user_id=%s',(password_hash(body.password),user['user_id']))
            if old_hash:
                conn.execute('UPDATE mf_sessions SET revoked_at=statement_timestamp() WHERE token_hash=%s AND revoked_at IS NULL',(old_hash,))
            new_session(conn,policy,user['user_id'],response,admin_mfa_verified=bool(factor),
                        setup_only='admin' in roles and policy.admin_mfa_required and not factor)
            set_language_cookie(response, language(user.get('language')))
            return user_dto({**user,'roles':roles})

    @api.patch('/language')
    def save_language(body: LanguagePreference, request: Request, response: Response):
        with transaction(settings) as conn:
            user = identity(conn, request)
            if user['account_status'] != 'active':
                error(403, 'ACCOUNT_BLOCKED')
            conn.execute('UPDATE mf_users SET language=%s, updated_at=now() WHERE user_id=%s',
                         (body.language, user['user_id']))
        set_language_cookie(response, body.language)
        return body.model_dump()

    @api.patch('/currency')
    def save_currency(body: CurrencyPreference, request: Request):
        with transaction(settings) as conn:
            user = identity(conn, request)
            if user['account_status'] != 'active':
                error(403, 'ACCOUNT_BLOCKED')
            conn.execute('UPDATE mf_users SET currency=%s, updated_at=now() WHERE user_id=%s',
                         (body.currency, user['user_id']))
        return body.model_dump()

    @api.get('/me')
    def me(request: Request):
        from .rbac import allowed
        from .constructor_access import can_commercial_cut, can_design, can_download_b3d, can_export, can_export_assembly, can_export_excel
        with transaction(settings) as conn:
            user = identity(conn,request,allow_admin_setup=True)
            result = user_dto(user)
            if user.get('admin_mfa_setup_required'):
                return {**result, 'admin_mfa':'required', 'capabilities':{}}
            if 'admin' in user['roles']:
                result['admin_mfa'] = 'enabled' if user['admin_mfa_enrolled'] else 'available'
            refresh_client_session(conn,user)
            result['capabilities'] = {'draft_create':allowed(conn,user['user_id'],'orders.draft.write'),
                                      'constructor_edit':can_design(conn,user),
                                      'constructor_bazis_export':can_export(conn,user),
                                      'constructor_excel_export':can_export_excel(conn,user),
                                      'constructor_assembly_pdf':can_export_assembly(conn,user),
                                      'commercial_cut':can_commercial_cut(conn,user),
                                      'email_verification_request':user['account_status']=='active' and not user['email_verified_at']}
            from .b3d_station import owner_enabled, shared
            if result['capabilities']['constructor_bazis_export'] and owner_enabled(user):
                result['capabilities']['constructor_b3d'] = True
                result['capabilities']['workshop_labels'] = True
            elif shared() and result['capabilities']['constructor_edit'] and can_download_b3d(conn, user):
                result['capabilities'].update(constructor_b3d=True, constructor_b3d_scene=True)
            return result

    @api.post('/logout',status_code=204)
    def logout(request: Request, response: Response):
        with transaction(settings) as conn:
            token = request.cookies.get(COOKIE,'')
            conn.execute('UPDATE mf_sessions SET revoked_at=now() WHERE token_hash=%s',(digest(token),))
        response.delete_cookie(COOKIE,path='/',secure=True,httponly=True,samesite='lax')

    @api.post('/email-verification/request',status_code=202)
    def request_verification(request: Request):
        with transaction(settings) as conn:
            user = identity(conn,request)
            user = conn.execute('SELECT * FROM mf_users WHERE user_id=%s FOR UPDATE',(user['user_id'],)).fetchone()
            if user['archived_at'] or user['account_status'] != 'active':
                error(403,'ACCOUNT_BLOCKED')
            delivery_id = queue_verification(conn,settings,policy,user,network_bucket(request))
        try:
            deliver_verification(settings,policy,delivery_id)
        except MailDeliveryError:
            error(503,'EMAIL_DELIVERY_FAILED')
        return {'status':'accepted','provider':provider_name()}

    @api.post('/email-verification/resend',status_code=202)
    def resend_verification(body: EmailRequest, request: Request):
        throttle_auth(settings,policy,request)
        delivery_id = None
        with transaction(settings) as conn:
            user = conn.execute('SELECT * FROM mf_users WHERE lower(email)=%s AND archived_at IS NULL FOR UPDATE',
                                (body.email,)).fetchone()
            if user and user['account_status'] == 'active' and not user['email_verified_at']:
                roles = {r['role'] for r in conn.execute('SELECT role FROM mf_user_roles WHERE user_id=%s',(user['user_id'],))}
                if roles == {'client'}:
                    delivery_id = queue_verification(conn,settings,policy,user,network_bucket(request))
        if delivery_id:
            try:
                deliver_verification(settings,policy,delivery_id)
            except MailDeliveryError:
                error(503,'EMAIL_DELIVERY_FAILED')
        return {'status':'accepted'}

    @api.post('/email-verification/confirm')
    def confirm_verification(body: Confirmation, request: Request):
        throttle_auth(settings,policy,request)
        with transaction(settings) as conn:
            confirm(conn,settings,body.token)
        return {'email_verified':True}

    @api.post('/email/change')
    def change_email(body: LoginCredentials, request: Request, response: Response):
        throttle_auth(settings,policy,request)
        try:
            with transaction(settings) as conn:
                user = identity(conn,request)
                user = conn.execute('SELECT * FROM mf_users WHERE user_id=%s FOR UPDATE',(user['user_id'],)).fetchone()
                if user['archived_at'] or user['account_status']!='active' or not password_valid(body.password,user['password_hash']):
                    error(403,'REAUTH_REQUIRED')
                if user['email'] == body.email:
                    error(409,'EMAIL_UNCHANGED')
                conn.execute('UPDATE mf_email_verifications SET revoked_at=now() WHERE user_id=%s AND revoked_at IS NULL AND consumed_at IS NULL',(user['user_id'],))
                user = conn.execute('''UPDATE mf_users SET email=%s,email_version=email_version+1,email_verified_at=NULL,
                    verification_migration_state='unverified',updated_at=now() WHERE user_id=%s RETURNING *''',(body.email,user['user_id'])).fetchone()
                conn.execute('UPDATE mf_sessions SET revoked_at=now() WHERE user_id=%s AND revoked_at IS NULL',(user['user_id'],))
                delivery_id = queue_verification(conn,settings,policy,user,network_bucket(request))
                record_event(conn,settings,actor=user['user_id'],action='email.changed',object_type='user',object_id=user['user_id'],reason='Password reauthentication; sessions revoked; verification required')
        except UniqueViolation:
            error(409,'EMAIL_UNAVAILABLE')
        response.delete_cookie(COOKIE,path='/',secure=True,httponly=True,samesite='lax')
        try:
            deliver_verification(settings,policy,delivery_id)
        except MailDeliveryError:
            error(503,'EMAIL_DELIVERY_FAILED')
        return {'email_verified':False,'verification_request_required':False}
    return api
