"""Central web security policy; no legacy router or cached staff grants."""
from dataclasses import dataclass
from datetime import timedelta
import hashlib
import hmac
import ipaddress
import os
import secrets
from urllib.parse import urlsplit
from uuid import uuid4
from cryptography.fernet import Fernet
from fastapi import HTTPException
from .db import transaction

COOKIE = 'mf_v2_session'
CLIENT_SESSION_IDLE = timedelta(minutes=15)
CLIENT_ACTIVITY_INTERVAL = timedelta(minutes=1)
CLIENT_PERMISSIONS = ('orders.read','orders.draft.write','orders.submit','orders.revision.create',
                      'orders.approve','files.source.read','files.preliminary_pdf.read','customers.pii.read',
                      'orders.prices.read','catalogue.read','templates.own.manage','calculations.create','documents.generate','calculations.read')
DOCUMENT_TASKS = {'surveyor':'measure','fabricator':'factory','assembler':'assembly','installer':'install'}
STAFF_ROLES = {'manager','production','accounting','viewer','admin','service_agent'} | set(DOCUMENT_TASKS)

@dataclass(frozen=True, repr=False)
class WebPolicy:
    origin: str
    email_seal_key: bytes
    verification_hours: int = 24
    resend_seconds: int = 60
    emails_per_hour: int = 5
    emails_per_day: int = 20
    network_emails_per_hour: int = 50
    network_auth_per_hour: int = 100
    session_days: int = 7
    public_origin: str = ''
    admin_mfa_required: bool = False

    def __post_init__(self):
        for value in (self.origin, self.public_origin or self.origin):
            url = urlsplit(value)
            if url.scheme != 'https' or not url.hostname or url.path or url.query or url.fragment or url.username is not None:
                raise ValueError('Exact trusted HTTPS application origin required')
        Fernet(self.email_seal_key)

    @classmethod
    def from_env(cls):
        return cls(os.environ.get('MF_WEB_ORIGIN',''), os.environ.get('MF_EMAIL_SEAL_KEY','').encode(),
                   public_origin=os.environ.get('MF_PUBLIC_WEB_ORIGIN',''),
                   admin_mfa_required=os.environ.get('MF_ADMIN_MFA_REQUIRED') == 'enabled')

    def allows_origin(self, origin):
        return origin == self.origin or (bool(self.public_origin) and origin == self.public_origin)


def error(status, code):
    raise HTTPException(status, detail={'code': code})


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def password_hash(password):
    salt = secrets.token_bytes(16)
    value = hashlib.pbkdf2_hmac('sha256', password.encode(), salt, 600_000)
    return f'pbkdf2_sha256$600000${salt.hex()}${value.hex()}'


def password_valid(password, encoded):
    # Compatible with v9 260000-round hashes; rehash on successful login, never import role/verified state.
    try:
        algorithm, rounds, salt, expected = encoded.split('$')
        rounds = int(rounds)
        if algorithm != 'pbkdf2_sha256' or not 260_000 <= rounds <= 2_000_000 or len(salt) != 32:
            return False
        actual = hashlib.pbkdf2_hmac('sha256', password.encode(), bytes.fromhex(salt), rounds).hex()
        return hmac.compare_digest(actual, expected)
    except (TypeError, ValueError, AttributeError):
        return False


def network_bucket(request):
    # Forwarded headers are deliberately not trusted. Proxies share a conservative limit.
    host = request.client.host if request.client else 'unknown'
    try:
        ip = ipaddress.ip_address(host)
        host = str(ipaddress.ip_network(f'{ip}/{24 if ip.version == 4 else 64}', strict=False))
    except ValueError:
        pass
    return digest(host)


def rate_limit(conn, bucket, *, maximum, seconds):
    conn.execute('SELECT pg_advisory_xact_lock(hashtextextended(%s, 2))', (bucket,))
    count = conn.execute('SELECT count(*) AS n FROM mf_rate_events WHERE bucket=%s AND created_at > now() - %s',
                         (bucket, timedelta(seconds=seconds))).fetchone()['n']
    if count >= maximum:
        error(429, 'RATE_LIMITED')
    conn.execute('INSERT INTO mf_rate_events(event_id,bucket) VALUES (%s,%s)', (uuid4(),bucket))


def throttle_auth(settings, policy, request):
    # Own transaction: failed password attempts also consume the budget.
    with transaction(settings) as conn:
        rate_limit(conn, 'auth:'+network_bucket(request), maximum=policy.network_auth_per_hour, seconds=3600)


def identity(conn, request, *, allow_admin_setup=False):
    token = request.cookies.get(COOKIE, '')
    if not token or len(token) > 256:
        error(401, 'AUTH_REQUIRED')
    row = conn.execute('''SELECT u.*, s.session_id, s.admin_mfa_verified, m.user_id IS NOT NULL AS admin_mfa_enrolled
        FROM mf_sessions s JOIN mf_users u USING(user_id) LEFT JOIN mf_admin_mfa m USING(user_id)
        WHERE s.token_hash=%s AND s.revoked_at IS NULL AND s.expires_at>now()
        AND u.archived_at IS NULL''',(digest(token),)).fetchone()
    if not row or row['account_status'] == 'disabled':
        error(401,'AUTH_REQUIRED')
    row['roles'] = {r['role'] for r in conn.execute('SELECT role FROM mf_user_roles WHERE user_id=%s',(row['user_id'],))}
    if row['account_status'] == 'blocked' and row['roles'] != {'client'}:
        error(403,'ACCOUNT_BLOCKED')
    if not row['roles'] or 'service_agent' in row['roles']:
        # No browser credential can become an Agent identity. Leased job transport is out of scope.
        error(403,'PERMISSION_DENIED')
    if row['roles'].intersection(DOCUMENT_TASKS):
        # A document-only account cannot inherit an employee's order or project routes.
        path=request.url.path
        if len(row['roles'])!=1 or not (
            path.startswith('/api/v2/auth/') or
            path in ('/production-reviews','/api/v2/production-reviews','/api/v2/workshop-files') or
            path.startswith('/api/v2/workshop-files/')):
            error(403,'PERMISSION_DENIED')
    if 'admin' in row['roles']:
        if row['admin_mfa_enrolled'] and not row['admin_mfa_verified']:
            error(401,'AUTH_REQUIRED')
        row['admin_mfa_setup_required'] = request.app.state.policy.admin_mfa_required and not row['admin_mfa_enrolled']
        if row['admin_mfa_setup_required'] and not allow_admin_setup:
            error(403,'ADMIN_MFA_SETUP_REQUIRED')
    if row['roles'] == {'client'}:
        active = conn.execute('''SELECT 1 FROM mf_sessions s
            WHERE s.session_id=%s AND s.revoked_at IS NULL AND s.expires_at>statement_timestamp()
            AND s.last_seen_at>statement_timestamp()-%s AND NOT EXISTS (
                SELECT 1 FROM mf_sessions newer WHERE newer.user_id=s.user_id
                AND (newer.created_at,newer.session_id)>(s.created_at,s.session_id)
            )''',(row['session_id'],CLIENT_SESSION_IDLE)).fetchone()
        if not active:
            error(401,'AUTH_REQUIRED')
    return row


def verified(user):
    if not user['email_verified_at']:
        error(403,'EMAIL_NOT_VERIFIED')


def refresh_client_session(conn, user):
    if user['roles'] == {'client'}:
        conn.execute('''UPDATE mf_sessions SET last_seen_at=statement_timestamp()
            WHERE session_id=%s AND revoked_at IS NULL AND expires_at>statement_timestamp()
            AND last_seen_at>statement_timestamp()-%s AND last_seen_at<=statement_timestamp()-%s''',
            (user['session_id'],CLIENT_SESSION_IDLE,CLIENT_ACTIVITY_INTERVAL))


def admit_client_session(conn, user_id, old_token_hash):
    # Login locks the user row before this check, including concurrent attempts from other devices.
    current = conn.execute('''SELECT token_hash, revoked_at IS NULL AND expires_at>statement_timestamp()
            AND last_seen_at>statement_timestamp()-%s AS active
        FROM mf_sessions WHERE user_id=%s
        ORDER BY created_at DESC,session_id DESC LIMIT 1 FOR UPDATE''',(CLIENT_SESSION_IDLE,user_id)).fetchone()
    if current and current['active'] and current['token_hash'] != old_token_hash:
        error(409,'ACCOUNT_IN_USE')
    conn.execute('UPDATE mf_sessions SET revoked_at=statement_timestamp() WHERE user_id=%s AND revoked_at IS NULL',
                 (user_id,))


def new_session(conn, policy, user_id, response, *, admin_mfa_verified=False, setup_only=False):
    token = secrets.token_urlsafe(32)
    lifetime = timedelta(minutes=20) if setup_only else timedelta(days=policy.session_days)
    conn.execute('''INSERT INTO mf_sessions(session_id,user_id,token_hash,created_at,last_seen_at,expires_at,admin_mfa_verified)
        VALUES (%s,%s,%s,statement_timestamp(),statement_timestamp(),statement_timestamp()+%s,%s)''',
        (uuid4(),user_id,digest(token),lifetime,admin_mfa_verified))
    response.set_cookie(COOKIE,token,httponly=True,secure=True,samesite='lax',path='/',
                        max_age=int(lifetime.total_seconds()))


def grant(conn, *, user_id, permission, scope, actor, scope_id=None, expires_at=None):
    grant_id = uuid4()
    conn.execute('''INSERT INTO mf_permission_grants(grant_id,user_id,permission,scope_type,scope_id,granted_by,expires_at)
        VALUES (%s,%s,%s,%s,%s,%s,%s)''',(grant_id,user_id,permission,scope,scope_id,actor,expires_at))
    return grant_id
