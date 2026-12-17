"""Private B3D outcome notifications. All SMTP and HTTP delivery is simulated."""
from types import SimpleNamespace
import json
import os
import time

import httpx
import pytest

from backend.v2 import b3d_notifications as notices, b3d_station as station, mail
from tests.stage03.test_api import settings, api, admin_user
from tests.test_constructor_orders import create_client

CFG = dict(sender='mf@example.invalid', sender_name='Martin Forest', reply_to='')
ORIGIN = 'https://testserver'
PROJECT = {'format': 'martin-forest-bazis-native-v2', 'project_name': 'Тест <img src=x> & "М1"',
           'items': [{'source_file': 'Панель.fr3d', 'source_sha256': 'b' * 64}]}


@pytest.fixture
def clock(monkeypatch, admin_user):
    now = [int(time.time())]
    fake = SimpleNamespace(time=lambda: now[0], time_ns=lambda: now[0] * 10**9)
    monkeypatch.setattr(station, 'time', fake)
    monkeypatch.setattr(notices, 'time', fake)
    monkeypatch.setenv('MF_B3D_OWNER_SHA256', station.digest(admin_user['email'].encode()))
    monkeypatch.setenv('MF_B3D_STATION_SHA256', 'a' * 64)
    monkeypatch.setenv('MF_B3D_USERS', 'station')
    monkeypatch.setenv('MF_B3D_STORAGE', 's3')
    return now


def test_new_owner_jobs_and_timeouts_only(api, settings, admin_user, clock):
    sent = []
    def collect(build, key):
        sent.append((build(CFG), key))
        assert not notices.send_one(settings, ORIGIN, send=collect)

    with station.locked(settings, admin_user['user_id']) as root:
        # Legacy receipts and examples are deliberately not opted in.
        for sample in (False, True):
            old = station.new_job(root, 'Old', 'f'*64, 1, sample=sample)
            station.fail(root, old, 'verification')
    assert not notices.send_one(settings, ORIGIN, send=collect)
    job = api.post('/api/v2/b3d/jobs', json=PROJECT).json()
    assert job['queued_offline']
    assert notices.send_one(settings, ORIGIN, send=collect)
    assert sent[0][1] == 'mf-b3d-queue-' + job['id']
    assert 'принята в очередь' in str(sent[0][0]['Subject'])
    assert 'Скачать до' not in sent[0][0].get_body(preferencelist=('plain',)).get_content()
    assert not notices.send_one(settings, ORIGIN, send=collect)
    with station.locked(settings) as root:
        fresh = station.find(root, job['id'])
        fresh.update(state='ready', archived=True, partial=False)
        station.save(root, fresh)
    assert notices.send_one(settings, ORIGIN, send=collect)
    msg, key = sent[1]
    assert key == 'mf-b3d-' + job['id'] and str(msg['To']) == admin_user['email']
    assert 'Модель БАЗИС готова' in str(msg['Subject'])
    html = msg.get_body(preferencelist=('html',)).get_content()
    assert 'Скачать до' in html and 'UTC+3' in html and '&lt;img' in html and '<img' not in html
    assert ORIGIN + '/account#b3d/' + job['id'] in html and '/api/' not in html
    assert all(not part.get_filename() for part in msg.walk())
    assert not notices.send_one(settings, ORIGIN, send=collect)
    for wait, label in [(station.TIMEOUT, 'Время сборки истекло'), (station.LIFETIME, '72 часа')]:
        current = api.post('/api/v2/b3d/jobs', json=PROJECT).json()
        assert notices.send_one(settings, ORIGIN, send=collect)
        assert sent[-1][1] == 'mf-b3d-queue-' + current['id']
        clock[0] += wait + 1
        assert notices.send_one(settings, ORIGIN, send=collect)
        msg, key = sent[-1]
        assert key == 'mf-b3d-' + current['id'] and 'Не удалось собрать' in str(msg['Subject'])
        body = msg.get_body(preferencelist=('plain',)).get_content()
        assert label in body and 'Скачать до' not in body
        assert not (root / (current['id'] + '.input')).exists()
    assert len(sent) == 6 and len({key for _,key in sent}) == 6


def test_online_or_busy_jobs_stay_silent_after_disconnect(api, settings, admin_user, clock):
    for mode, outcome in [('waiting', 'ready'), ('busy', 'partial'), ('waiting', 'failed')]:
        with station.locked(settings, admin_user['user_id']) as root:
            station.write(root / 'pulse', mode)
            os.utime(root / 'pulse', (clock[0], clock[0]))
        assert api.get('/api/v2/b3d/jobs').json()['station'] == mode
        job = api.post('/api/v2/b3d/jobs', json=PROJECT).json()
        assert job['queued_offline'] is False
        assert not notices.claim(settings)
        with station.locked(settings) as root:
            station.write(root / 'pulse', 'off')
            current = station.find(root, job['id'])
            if outcome == 'failed':
                station.fail(root, current, 'verification')
            else:
                current.update(state='ready', archived=True, partial=outcome == 'partial')
                station.save(root, current)
        assert not notices.claim(settings)

    with station.locked(settings) as root:
        station.write(root / 'pulse', 'waiting')
        os.utime(root / 'pulse', (clock[0]-46, clock[0]-46))
    assert api.get('/api/v2/b3d/jobs').json()['station'] == 'off'
    assert api.post('/api/v2/b3d/jobs', json=PROJECT).json()['queued_offline']
    assert notices.claim(settings)[2] == 'queue_notification'


def test_revoking_during_retry_cancels_mail(api, settings, admin_user, clock):
    uid, email = create_client(settings, admin_user['user_id'])
    access = f'/api/v2/admin/customers/{uid}/access'
    assert api.put(access, json={'constructor':True, 'b3d_download':True}).status_code == 200
    with station.locked(settings) as root:
        job = station.new_job(root, 'Кухня', 'a'*64, 1, scope=station.user_scope(uid))
        job.update(queued_offline=True, queue_notification={'status':'sent'}, notification={'status':'pending'})
        station.fail(root, job, 'verification')
    attempts = []
    def temporary_failure(build, key):
        attempts.append((str(build(CFG)['To']), key))
        raise TimeoutError('No real provider')

    assert notices.send_one(settings, ORIGIN, send=temporary_failure)
    assert not notices.send_one(settings, ORIGIN, send=temporary_failure)
    assert api.put(access, json={'constructor':True, 'b3d_download':False}).status_code == 200
    clock[0] += notices.RETRIES[0] + 1
    assert notices.send_one(settings, ORIGIN, send=temporary_failure)
    assert attempts == [(email, 'mf-b3d-' + job['id'])]
    assert station.find(root, job['id'])['notification']['status'] == 'cancelled'
    assert api.put(access, json={'constructor':True, 'b3d_download':True}).status_code == 200
    assert not notices.send_one(settings, ORIGIN, send=temporary_failure)


def test_claim_restart_retry_and_rejection(api, settings, clock):
    job = api.post('/api/v2/b3d/jobs', json=PROJECT).json()
    assert notices.send_one(settings, ORIGIN, send=lambda build,key: None)
    with station.locked(settings) as root:
        station.fail(root, station.find(root, job['id']), 'verification')
    assert notices.claim(settings)
    assert not notices.claim(settings)
    clock[0] += notices.LEASE + 1
    keys = []
    def send(build, key):
        keys.append(key)
        if len(keys) == 1:
            raise TimeoutError()
    assert notices.send_one(settings, ORIGIN, send=send)
    clock[0] += notices.RETRIES[1] + 1
    assert notices.send_one(settings, ORIGIN, send=send)
    assert keys == ['mf-b3d-' + job['id']] * 2
    assert station.find(root, job['id'])['notification']['status'] == 'sent'
    assert not notices.send_one(settings, ORIGIN, send=send)
    job = api.post('/api/v2/b3d/jobs', json=PROJECT).json()
    assert notices.send_one(settings, ORIGIN, send=lambda build,key: None)
    with station.locked(settings) as root:
        station.fail(root, station.find(root, job['id']), 'verification')
    def reject(build, key):
        raise mail.MailRejected()
    assert notices.send_one(settings, ORIGIN, send=reject)
    assert station.find(root, job['id'])['notification']['status'] == 'failed'


@pytest.mark.parametrize('lang', ['ru','lt','en','pl'])
def test_resend_outcomes_and_privacy(monkeypatch, lang):
    monkeypatch.setenv('MF_EMAIL_PROVIDER','resend')
    monkeypatch.setenv('MF_SMTP_PASSWORD','re_synthetic_test_only')
    monkeypatch.setenv('MF_SMTP_FROM', CFG['sender'])
    user = {'language':lang, 'email':'qa@example.invalid'}
    bodies = []
    def handler(request):
        payload = json.loads(request.content)
        assert request.headers['Idempotency-Key'] == 'mf-b3d-' + job['id']
        assert payload['to'] == [user['email']]
        assert payload['html'].count('<h1 ') == 1 and f'lang="{lang}"' in payload['html']
        assert payload['html'].count('href=') == 1 and 'attachments' not in payload
        for key in ('text','html'):
            assert 'do-not-include' not in payload[key]
            assert ORIGIN + '/account#b3d/' + job['id'] in payload[key]
        bodies.append(payload)
        return httpx.Response(200, json={'id':'synthetic'})
    client = httpx.Client
    monkeypatch.setattr(mail.httpx, 'Client', lambda **kwargs: client(transport=httpx.MockTransport(handler), **kwargs))
    for idx, (state, partial) in enumerate([('ready', False), ('ready', True), ('failed', True), ('queued', False)]):
        job = dict(state=state, partial=partial, name='Model 25', id=str(idx)*32, expected=8,
                   warnings=['do-not-include'], stats={'loaded':6}, expires=1900000000)
        mail.send_transactional(lambda config: notices.message(job, user, ORIGIN, config, queued=state=='queued'),
                                'mf-b3d-' + job['id'])
    assert len({m['subject'] for m in bodies}) == 4
    assert '6' in bodies[1]['text'] and '8' in bodies[1]['text']
    if lang != 'ru':
        assert not any('а' <= char.lower() <= 'я' for m in bodies for char in m['text'])


def test_smtp_stable_message_id(monkeypatch):
    monkeypatch.setenv('MF_EMAIL_PROVIDER', 'smtp')
    monkeypatch.setattr(mail, '_smtp_config', lambda: CFG)
    sent = []
    monkeypatch.setattr(mail, '_smtp_message', lambda cfg, msg: sent.append(msg))
    job = dict(state='failed', name='Model 1', id='1'*32, reason='expired')
    mail.send_transactional(lambda cfg: notices.message(job, dict(email='user@example.invalid', language='ru'),
                                                       ORIGIN, cfg), 'mf-b3d-' + job['id'])
    assert str(sent[0]['Message-ID']) == '<mf-b3d-' + job['id'] + '@example.invalid>'
