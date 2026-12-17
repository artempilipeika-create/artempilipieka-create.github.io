"""Durable encrypted verification email queue with SMTP delivery and an explicit fake collector for tests."""
from datetime import timedelta
from email.message import EmailMessage
from email.utils import formataddr
from html import escape
import json
import os
import secrets
import smtplib
import ssl
import httpx
from uuid import uuid4
from cryptography.fernet import Fernet
from .db import transaction
from .localization import language, text
from .events import record_event
from .security import digest, error, rate_limit
from .storage import VolumeStore, new_key, sha256


class MailDeliveryError(RuntimeError):
    pass


class MailRejected(MailDeliveryError):
    """A permanent rejection must not be retried with the same message."""


def provider_name():
    provider = os.environ.get('MF_EMAIL_PROVIDER', '').strip().lower()
    if provider not in {'fake', 'smtp', 'resend'}:
        raise RuntimeError('MF_EMAIL_PROVIDER must explicitly be fake, smtp or resend')
    return provider


def validate_mail_config():
    provider = provider_name()
    if provider == 'smtp':
        _smtp_config()
    elif provider == 'resend':
        _resend_config()
    return provider


def _smtp_config():
    host = os.environ.get('MF_SMTP_HOST', '').strip()
    username = os.environ.get('MF_SMTP_USERNAME', '').strip()
    password = os.environ.get('MF_SMTP_PASSWORD', '')
    sender = os.environ.get('MF_SMTP_FROM', '').strip() or username
    sender_name = os.environ.get('MF_SMTP_FROM_NAME', 'Martin Forest').strip() or 'Martin Forest'
    reply_to = os.environ.get('MF_SMTP_REPLY_TO', '').strip()
    security = os.environ.get('MF_SMTP_SECURITY', 'starttls').strip().lower()
    try:
        port = int(os.environ.get('MF_SMTP_PORT', '587'))
    except ValueError:
        raise MailDeliveryError('SMTP_NOT_CONFIGURED') from None
    if not host or not username or not password or not sender or not 1 <= port <= 65535:
        raise MailDeliveryError('SMTP_NOT_CONFIGURED')
    if security not in {'starttls', 'ssl'}:
        raise MailDeliveryError('SMTP_NOT_CONFIGURED')
    return {
        'host': host, 'port': port, 'username': username, 'password': password,
        'sender': sender, 'sender_name': sender_name, 'reply_to': reply_to, 'security': security,
    }


def queue_verification(conn, settings, policy, user, network):
    # All callers lock mf_users first. This serializes resend/change/confirm for an account.
    if user['email_verified_at']:
        return None
    rows = conn.execute('''SELECT created_at, now() AS current_time FROM mf_email_verifications
        WHERE user_id=%s AND created_at>now()-interval '1 day' ORDER BY created_at DESC''',(user['user_id'],)).fetchall()
    if rows:
        now = rows[0]['current_time']
        if ((now-rows[0]['created_at']).total_seconds() < policy.resend_seconds
            or len(rows) >= policy.emails_per_day
            or sum((now-r['created_at']).total_seconds()<3600 for r in rows) >= policy.emails_per_hour):
            error(429,'RATE_LIMITED')
    rate_limit(conn,'email:'+network,maximum=policy.network_emails_per_hour,seconds=3600)
    conn.execute('UPDATE mf_email_verifications SET revoked_at=now() WHERE user_id=%s AND consumed_at IS NULL AND revoked_at IS NULL',
                 (user['user_id'],))
    token = secrets.token_urlsafe(32)
    verification_id, delivery_id = uuid4(), uuid4()
    conn.execute('''INSERT INTO mf_email_verifications
        (verification_id,user_id,email,email_version,token_hash,expires_at)
        VALUES (%s,%s,%s,%s,%s,now()+%s)''',
        (verification_id,user['user_id'],user['email'],user['email_version'],digest(token),timedelta(hours=policy.verification_hours)))
    provider = provider_name()
    event_id = record_event(conn,settings,actor=user['user_id'],action='email.verification.queued',object_type='verification',
                            object_id=verification_id,reason='Verification email queued for '+provider)
    selected = language(user.get('language'))
    destination = '/verify-email' + ('?lang=' + selected if selected != 'ru' else '')
    message = {'to':user['email'],'url':(policy.public_origin or policy.origin)+destination+'#token='+token,
               'purpose':'verify_email','language':selected}
    sealed = Fernet(policy.email_seal_key).encrypt(json.dumps(message).encode()).decode()
    conn.execute('''INSERT INTO mf_email_deliveries(delivery_id,verification_id,event_id,sealed_message,provider)
        VALUES (%s,%s,%s,%s,%s)''',(delivery_id,verification_id,event_id,sealed,provider))
    return delivery_id


def _resend_config():
    # Keep the dedicated sending key only in the authorized Railway secret variable.
    cfg = {
        'password': os.environ.get('MF_SMTP_PASSWORD', ''),
        'sender': os.environ.get('MF_SMTP_FROM', '').strip(),
        'sender_name': os.environ.get('MF_SMTP_FROM_NAME', 'Martin Forest').strip(),
        'reply_to': os.environ.get('MF_SMTP_REPLY_TO', '').strip(),
    }
    if not cfg['password'].startswith('re_') or not cfg['sender']:
        raise MailDeliveryError('RESEND_NOT_CONFIGURED')
    return cfg


def envelope(cfg, recipient, subject):
    msg = EmailMessage()
    msg['Subject'] = subject
    msg['From'] = formataddr((cfg['sender_name'], cfg['sender']))
    msg['To'] = recipient
    if cfg['reply_to']:
        msg['Reply-To'] = cfg['reply_to']
    return msg


def _verification_message(payload, cfg):
    url = payload['url']
    selected = language(payload.get('language'))
    msg = envelope(cfg, payload['to'], text('Подтвердите email — Martin Forest', selected))
    greetings = text('Здравствуйте!', selected)
    intro = text('Чтобы завершить регистрацию в Martin Forest, подтвердите адрес электронной почты.', selected)
    expiry = text('Ссылка действует ограниченное время.', selected)
    ignore = text('Если вы не регистрировались на сайте Martin Forest, просто проигнорируйте это письмо.', selected)
    confirm = text('Подтвердить email', selected)
    msg.set_content('\n\n'.join((greetings, intro, url, expiry, ignore)) + '\n')
    safe_url = escape(url, quote=True)
    msg.add_alternative(
        f'<!doctype html><html lang="{selected}"><head><meta charset="utf-8"><title>{escape(str(msg["Subject"]))}</title>'
        '</head><body style="font-family:Arial,sans-serif;color:#173f2e">'
        f'<h1>{escape(confirm)}</h1><p>{escape(intro)}</p>'
        f'<p><a href="{safe_url}" style="display:inline-block;padding:12px 18px;background:#173f2e;'
        f'color:#fff;text-decoration:none;border-radius:6px">{escape(confirm)}</a></p>'
        f'<p style="color:#5f6f66">{escape(expiry)} {escape(ignore)}</p></body></html>',
        subtype='html'
    )
    return msg


def _send_resend(payload, delivery_id):
    cfg = _resend_config()
    msg = _verification_message(payload, cfg)
    _resend_message(cfg, msg, 'mf-verification-'+str(delivery_id))


def _resend_message(cfg, msg, key):
    body = {
        'from': str(msg['From']), 'to': [str(msg['To'])], 'subject': str(msg['Subject']),
        'text': msg.get_body(preferencelist=('plain',)).get_content(),
        'html': msg.get_body(preferencelist=('html',)).get_content(),
    }
    if cfg['reply_to']:
        body['reply_to'] = cfg['reply_to']
    with httpx.Client(timeout=20, follow_redirects=False, trust_env=False) as client:
        response = client.post('https://api.resend.com/emails', json=body, headers={
            'Authorization': 'Bearer '+cfg['password'],
            'Idempotency-Key': key,
        })
    if 400 <= response.status_code < 500 and response.status_code not in {408, 409, 429}:
        raise MailRejected('RESEND_REJECTED')
    if response.status_code not in {200, 201} or not response.json().get('id'):
        raise MailDeliveryError('RESEND_DELIVERY_FAILED')


def _send_smtp(payload):
    cfg = _smtp_config()
    msg = _verification_message(payload, cfg)
    _smtp_message(cfg, msg)


def _smtp_message(cfg, msg):
    context = ssl.create_default_context()
    if cfg['security'] == 'ssl':
        smtp = smtplib.SMTP_SSL(cfg['host'], cfg['port'], timeout=20, context=context)
    else:
        smtp = smtplib.SMTP(cfg['host'], cfg['port'], timeout=20)
    with smtp:
        smtp.ehlo()
        if cfg['security'] == 'starttls':
            smtp.starttls(context=context)
            smtp.ehlo()
        smtp.login(cfg['username'], cfg['password'])
        smtp.send_message(msg)


def send_transactional(build, key):
    """Render with the same sender and transport as account verification."""
    provider = provider_name()
    if provider == 'resend':
        cfg = _resend_config()
        _resend_message(cfg, build(cfg), key)
    elif provider == 'smtp':
        cfg = _smtp_config()
        msg = build(cfg)
        msg['Message-ID'] = f"<{key}@{cfg['sender'].rsplit('@', 1)[-1]}>"
        try:
            _smtp_message(cfg, msg)
        except smtplib.SMTPResponseException as exc:
            if 500 <= exc.smtp_code < 600:
                raise MailRejected('SMTP_REJECTED') from None
            raise
        except smtplib.SMTPRecipientsRefused as exc:
            if all(500 <= code < 600 for code, _ in exc.recipients.values()):
                raise MailRejected('SMTP_REJECTED') from None
            raise
    else:
        raise MailDeliveryError('MAIL_NOT_ENABLED')


def deliver_verification(settings, policy, delivery_id):
    if not delivery_id:
        return False
    with transaction(settings) as conn:
        row = conn.execute('''SELECT d.*,v.user_id,v.email,v.email_version,v.revoked_at,v.consumed_at,
            v.expires_at>now() AS valid FROM mf_email_deliveries d JOIN mf_email_verifications v USING(verification_id)
            WHERE delivery_id=%s FOR UPDATE OF d''',(delivery_id,)).fetchone()
        if not row:
            raise MailDeliveryError('DELIVERY_NOT_FOUND')
        if row['provider'] == 'fake':
            return False
        if row['status'] == 'sent':
            return True
        if row['status'] != 'queued' or not row['valid'] or row['revoked_at'] or row['consumed_at']:
            if row['status'] == 'queued':
                conn.execute("UPDATE mf_email_deliveries SET status='cancelled' WHERE delivery_id=%s",(delivery_id,))
            return False
        plaintext = Fernet(policy.email_seal_key).decrypt(row['sealed_message'].encode())
        payload = json.loads(plaintext)
        user_id = row['user_id']
    try:
        if row['provider'] == 'resend':
            _send_resend(payload, delivery_id)
        elif row['provider'] == 'smtp':
            _send_smtp(payload)
        else:
            raise MailDeliveryError('UNKNOWN_DELIVERY_PROVIDER')
    except Exception:
        with transaction(settings) as conn:
            conn.execute("UPDATE mf_email_deliveries SET status='failed',failed_at=now() WHERE delivery_id=%s AND status='queued'",
                         (delivery_id,))
            record_event(conn,settings,actor=user_id,action='email.verification.failed',object_type='delivery',
                         object_id=delivery_id,reason='Email provider delivery failed')
        raise MailDeliveryError('EMAIL_DELIVERY_FAILED') from None
    with transaction(settings) as conn:
        updated = conn.execute("UPDATE mf_email_deliveries SET status='sent',sent_at=now() WHERE delivery_id=%s AND status='queued' RETURNING delivery_id",
                               (delivery_id,)).fetchone()
        if updated:
            record_event(conn,settings,actor=user_id,action='email.verification.sent',object_type='delivery',
                         object_id=delivery_id,reason='Email provider delivery completed')
    return True


def confirm(conn, settings, token):
    match = conn.execute('SELECT user_id FROM mf_email_verifications WHERE token_hash=%s',(digest(token),)).fetchone()
    if not match:
        error(400,'TOKEN_INVALID')
    user = conn.execute('SELECT * FROM mf_users WHERE user_id=%s FOR UPDATE',(match['user_id'],)).fetchone()
    row = conn.execute('''UPDATE mf_email_verifications SET consumed_at=now()
        WHERE token_hash=%s AND user_id=%s AND email=%s AND email_version=%s AND purpose='verify_email'
        AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at>now() RETURNING verification_id''',
        (digest(token),user['user_id'],user['email'],user['email_version'])).fetchone()
    if not row or user['archived_at'] or user['account_status'] != 'active':
        error(400,'TOKEN_INVALID')
    conn.execute("UPDATE mf_users SET email_verified_at=now(),verification_migration_state='verified',updated_at=now() WHERE user_id=%s",(user['user_id'],))
    conn.execute('''UPDATE mf_email_verifications SET revoked_at=now() WHERE user_id=%s
        AND consumed_at IS NULL AND revoked_at IS NULL''',(user['user_id'],))
    record_event(conn,settings,actor=user['user_id'],action='email.verified',object_type='user',
                 object_id=user['user_id'],reason='One-time token confirmed')


class FakeCollector:
    """Operator/test interface only. No HTTP route and no external network."""
    def collect(self, settings, policy, delivery_id):
        with transaction(settings) as conn:
            row = conn.execute('''SELECT d.*,v.user_id,v.email,v.email_version,v.revoked_at,v.consumed_at,
                v.expires_at>now() AS valid FROM mf_email_deliveries d JOIN mf_email_verifications v USING(verification_id)
                WHERE delivery_id=%s FOR UPDATE OF d''',(delivery_id,)).fetchone()
            if not row:
                raise ValueError('Unknown delivery')
            if row['provider'] != 'fake':
                return None
            if row['status'] == 'collected':
                return row['sink_file_id']
            if row['status'] != 'queued' or not row['valid'] or row['revoked_at'] or row['consumed_at']:
                if row['status'] == 'queued':
                    conn.execute("UPDATE mf_email_deliveries SET status='cancelled' WHERE delivery_id=%s",(delivery_id,))
                return None
            plaintext = Fernet(policy.email_seal_key).decrypt(row['sealed_message'].encode())
            file_id, key = uuid4(), new_key()
            # A rollback can leave unreferenced private bytes, never a publicly readable file.
            VolumeStore(settings.storage_root).put(key,plaintext)
            conn.execute('''INSERT INTO mf_files(file_id,kind,classification,original_name,storage_key,
                sha256,size_bytes,mime_type,created_by,status) VALUES (%s,'internal','internal','fake-email.json',
                %s,%s,%s,'application/json',%s,'ready')''',(file_id,key,sha256(plaintext),len(plaintext),row['user_id']))
            conn.execute("UPDATE mf_email_deliveries SET status='collected',sink_file_id=%s,collected_at=now() WHERE delivery_id=%s",(file_id,delivery_id))
            record_event(conn,settings,actor=row['user_id'],action='email.fake_collected',object_type='delivery',
                         object_id=delivery_id,reason='Private local sink; no external mail sent')
            return file_id
