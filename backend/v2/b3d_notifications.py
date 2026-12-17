"""One queue receipt and one outcome, only for jobs submitted while the station was offline."""
import asyncio
from datetime import datetime, timedelta, timezone
from html import escape
import logging
import time

from . import b3d_archive, b3d_station as station, mail
from .constructor_access import can_download_b3d, can_export
from .db import transaction
from .localization import language, text

logger = logging.getLogger(__name__)
RETRIES = (30, 120, 600, 3600, 10800)
LEASE = 300


def recipient(settings, scope, owner_id):
    """Resolve the current verified mailbox on each attempt. Never trust a scene address."""
    uid = station.permitted_members(settings, {scope}).get(scope) if scope else owner_id
    if not uid:
        return None
    with transaction(settings) as conn:
        user = conn.execute("""SELECT u.user_id,u.email,u.language,u.account_status,u.email_verified_at,
            array_agg(r.role) AS roles FROM mf_users u JOIN mf_user_roles r USING(user_id)
            WHERE u.user_id=%s AND u.archived_at IS NULL AND u.account_status='active'
            AND u.email_verified_at IS NOT NULL GROUP BY u.user_id""", (uid,)).fetchone()
        if not user:
            return None
        user['roles'] = set(user['roles'])
        if scope:
            if not station.shared() or not can_download_b3d(conn, user) or station.owner_enabled(user):
                return None
        elif not station.owner_enabled(user) or not can_export(conn, user):
            return None
        return user


def message(job, user, origin, cfg, *, queued=False):
    lang = language(user['language'])

    def tr(value):
        return text(value, lang)

    lines = []
    if queued:
        title = tr('Заявка на модель БАЗИС принята в очередь')
        action = tr('Открыть задание')
        lines.append(tr('В момент отправки станция БАЗИС была выключена. Сборка начнётся автоматически после её подключения.'))
        lines.append(tr('Окно конструктора можно закрыть. О результате сборки сообщим отдельным письмом.'))
        color = '#154c35'
    elif job['state'] == 'failed':
        title = tr('Не удалось собрать модель БАЗИС')
        action = tr('Открыть задание')
        if job.get('reason') == 'queue_expired':
            lines.append(tr('За 72 часа станция не приступила к сборке.'))
        elif job.get('reason') == 'expired':
            lines.append(tr('Время сборки истекло.'))
        else:
            lines.append(tr('БАЗИС не смог завершить сборку. Проверьте состав проекта.'))
        lines.append(tr('Откройте проект в конструкторе и запустите сборку ещё раз.'))
        color = '#943827'
    else:
        if job.get('partial'):
            title = tr('Модель БАЗИС собрана частично')
            action = tr('Проверить модель в кабинете')
            loaded = job['stats']['loaded']
            if loaded < job['expected']:
                lines.append(tr('Перенесено {0} из {1} элементов.').format(loaded, job['expected']))
            lines.append(tr('Перед производством откройте список предупреждений и проверьте модель.'))
            color = '#855312'
        else:
            title = tr('Модель БАЗИС готова')
            action = tr('Открыть модель в кабинете')
            lines.append(tr('Файл .b3d можно скачать в личном кабинете.'))
            color = '#154c35'
        until = datetime.fromtimestamp(job['expires'], timezone(timedelta(hours=3)))
        lines.append(tr('Скачать до') + ' ' + until.strftime('%d.%m.%Y %H:%M (UTC+3)'))
    name = ' '.join(job['name'].split())[:100]
    project = f'{tr("Проект")} «{name}»'
    url = origin + '/account#b3d/' + job['id']
    msg = mail.envelope(cfg, user['email'], title + ' — Martin Forest')
    if len(msg['To'].addresses) != 1 or msg['To'].addresses[0].addr_spec != user['email']:
        raise mail.MailRejected('INVALID_RECIPIENT')
    msg.set_content('\n\n'.join([title, project, *lines, action, url, 'Martin Forest']) + '\n')
    paragraphs = ''.join(f'<p style="margin:12px 0">{escape(line)}</p>' for line in lines)
    msg.add_alternative(
        f'<!doctype html><html lang="{lang}" dir="ltr"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width, initial-scale=1">'
        f'<title>{escape(str(msg["Subject"]))}</title></head>'
        '<body style="margin:0;background:#f2f5f2;color:#1b3529">'
        f'<div lang="{lang}" dir="ltr" style="max-width:520px;margin:20px auto;background:#fff;'
        'font:16px/1.5 Arial,sans-serif;padding:24px;border-radius:12px">'
        '<strong style="color:#154c35">Martin Forest</strong>'
        f'<h1 style="font-size:24px;line-height:1.2;color:{color};margin:24px 0 12px">{escape(title)}</h1>'
        f'<p style="overflow-wrap:anywhere;word-break:break-word">{escape(project)}</p>{paragraphs}'
        f'<a href="{escape(url, quote=True)}" style="display:inline-block;margin:12px 0 0;padding:13px 18px;'
        'border-radius:8px;color:#fff;background:#154c35;text-decoration:none;font-weight:bold">'
        f'{escape(action)}</a></div></body></html>', subtype='html')
    return msg


def claim(settings):
    # The receipt shares the job's atomic writes and expiry. Old jobs and
    # workstation samples were never enrolled and must not trigger a mailing.
    with station.locked(settings) as root:
        now = int(time.time())
        for job in reversed(station.jobs(root)):
            if job['sample'] or not job.get('queued_offline'):
                continue
            # A quick reconnection can finish the job before the first poll.
            # Lease the receipt first, even if the outcome is already available.
            queued = job.get('queue_notification', {}).get('status') in ('pending', 'sending')
            field = 'queue_notification' if queued else 'notification'
            notice = job.get(field, {})
            if notice.get('status') not in ('pending', 'sending') or notice.get('next', 0) > now:
                continue
            ready = job['state'] == 'ready' and (not b3d_archive.configured() or job.get('archived'))
            if not queued and not ready and job['state'] != 'failed':
                continue
            if notice.get('attempt', 0) > len(RETRIES) or now - notice.get('first', now) >= 12 * 3600:
                notice.update(status='failed')
                station.save(root, job)
                continue
            owner = root / 'owner'
            uid = station.read(owner) if not job.get('scope') and owner.exists() else None
            notice.setdefault('first', now)
            notice.update(status='sending', attempt=notice.get('attempt', 0) + 1, next=now + LEASE)
            station.save(root, job)
            return job, uid, field
    return None


def send_one(settings, origin, *, send=mail.send_transactional):
    claimed = claim(settings)
    if not claimed:
        return False
    job, owner_id, field = claimed
    queued = field == 'queue_notification'
    attempt = job[field]['attempt']
    # No disk lock or database transaction is held during the provider request.
    result = 'cancelled'
    try:
        user = recipient(settings, job.get('scope'), owner_id)
        if user and job['expires'] > time.time():
            key = ('mf-b3d-queue-' if queued else 'mf-b3d-') + job['id']
            send(lambda cfg: message(job, user, origin, cfg, queued=queued), key)
            result = 'sent'
    except mail.MailRejected:
        result = 'failed'
    except Exception:
        result = 'pending' if attempt <= len(RETRIES) else 'failed'
    with station.locked(settings) as root:
        if station.path(root, job['id'], '.json').exists():
            current = station.find(root, job['id'])
            if current.get(field) == job[field]:
                notice = current[field]
                notice.update(status=result)
                if result == 'pending':
                    notice['next'] = int(time.time()) + RETRIES[attempt - 1]
                station.save(root, current)
    if result in ('pending', 'failed'):
        logger.warning('B3D email %s on attempt %d', result, attempt)
    return True


async def run_worker(settings, origin):
    if mail.provider_name() == 'fake' or not all(station.SHA.fullmatch(v) for v in station.configuration()):
        return
    logging.getLogger('uvicorn.error').info('B3D offline queue and outcome notifications enabled')
    while True:
        try:
            worked = await asyncio.to_thread(send_one, settings, origin)
        except Exception as exc:
            logger.warning('B3D notification queue retry (%s)', type(exc).__name__)
            worked = False
        await asyncio.sleep(1 if worked else 15)
