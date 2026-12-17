"""Delivery is per account. No real workstation, S3 account or billing."""
from types import SimpleNamespace
from uuid import uuid4
import io
import base64

from fastapi.testclient import TestClient

from backend.v2 import b3d_archive, b3d_notifications, b3d_station as api3d
from backend.v2.db import transaction
from backend.v2.three_d_base import BASE_SOURCE_REVISION
from tests.stage03.test_api import PASSWORD, settings, api, admin_user, login, post, publish
from tests.test_constructor_orders import create_client

ROOT = '/api/v2/b3d/'


class PrivateBucket:
    def __init__(self):
        self.data = {}

    def put_object(self, Bucket, Key, Body, Metadata, **kwargs):
        assert Bucket == 'test-models' and Key.startswith('models/v1/') and kwargs['CacheControl'] == 'private, no-store'
        self.data[Key] = (Body.read(), Metadata)

    def head_object(self, Bucket, Key):
        raw, meta = self.data[Key]
        return dict(ContentLength=len(raw), Metadata=meta)

    def get_object(self, Bucket, Key):
        return dict(self.head_object(Bucket, Key), Body=io.BytesIO(self.data[Key][0]))

    def delete_object(self, Bucket, Key):
        del self.data[Key]


def test_customer_b3d_queue_isolation_and_s3(api, settings, admin_user, monkeypatch):
    _, release = publish(api)
    variant = api.get('/api/v2/catalogue/materials', params={'release': release, 'thickness': 18}).json()['items'][0]['variant_id']
    monkeypatch.setenv('MF_B3D_OWNER_SHA256', api3d.digest(admin_user['email'].encode()))
    monkeypatch.setenv('MF_B3D_STATION_SHA256', api3d.digest(b'w' * 48))
    customer_id, customer = create_client(settings, admin_user['user_id'])
    other_id, other = create_client(settings, admin_user['user_id'])
    _, blocked = create_client(settings, admin_user['user_id'], constructor=False)
    headers = {'Cookie': f"mf_v2_session={api.cookies.get('mf_v2_session')}"}

    def set_download(uid, enabled):
        response = api.put(f'/api/v2/admin/customers/{uid}/access',
                           json=dict(constructor=True, b3d_download=enabled), headers=headers)
        assert response.status_code == 200, response.text

    login(api, customer)
    assert api.get(ROOT + 'jobs').status_code == 403
    monkeypatch.setenv('MF_B3D_USERS', 'station')
    caps = api.get('/api/v2/auth/me').json()['capabilities']
    assert caps['constructor_edit'] and not caps.get('constructor_b3d')
    assert api.get(ROOT + 'jobs').status_code == 403
    assert api.post(ROOT + 'jobs', json={}).status_code == 403
    access = f'/api/v2/admin/customers/{customer_id}/access'
    assert api.put(access, json=dict(constructor=True, b3d_download=True)).status_code == 403
    assert api.put(access, json=dict(constructor=False, b3d_download=True), headers=headers).status_code == 422
    set_download(customer_id, True)
    set_download(other_id, True)
    assert api.put(access, json=dict(constructor=True), headers=headers).status_code == 200
    caps = api.get('/api/v2/auth/me').json()['capabilities']
    assert caps['constructor_b3d'] and caps['constructor_b3d_scene'] and not caps['constructor_bazis_export']
    assert api.post(ROOT + 'jobs', json={'items': [{'source_file': 'unknown.fr3d'}]}).status_code == 400
    panel = dict(item_id='base', name='Cabinet', module_type='base_cabinet',
                 bazis_id=BASE_SOURCE_REVISION['id'], bazis_file=BASE_SOURCE_REVISION['file'],
                 bazis_sha256=BASE_SOURCE_REVISION['current'], bazis_resize=True,
                 width=600, height=820, depth=510, layout='doors', drawers=0, base='plinth',
                 x=0, z=0, rotation=0, body_variant_id=variant, front_variant_id=variant)
    data = dict(name='My cabinet', scene={'schema_version': 2, 'items': [panel]})
    saved = api.post('/api/v2/3d-projects', json=data)
    assert saved.status_code == 201
    data['project_id'] = saved.json()['project_id']
    res = api.post(ROOT + 'jobs', json=data)
    assert res.status_code == 202, res.text
    ticket = res.json()
    assert ticket['queued_offline'] and not {'scope', 'digest', 'notification', 'queue_notification'} & ticket.keys()
    assert api.post(ROOT + 'jobs', json=data).json()['id'] == ticket['id']
    url = ROOT + 'jobs/' + ticket['id'] + '/file'
    login(api, other)
    assert api.post(ROOT + 'jobs', json=data).status_code == 404
    assert api.get(ROOT + 'jobs').json()['jobs'] == []
    assert api.get(url).status_code == 404
    login(api, blocked)
    assert api.get(ROOT + 'jobs').status_code == 403
    monkeypatch.setattr(api3d, 'time', SimpleNamespace(time=lambda: ticket['created'] + 7200))
    with TestClient(api.app, base_url='https://testserver',
                    headers={'Origin': 'https://testserver', 'Authorization': 'Bearer ' + 'w' * 48}) as worker:
        def next_job(**data):
            return worker.post(ROOT + 'worker/next', json=data).json()['job']
        assert next_job(station='off', reader=4) is None
        assert next_job(station='waiting') is None
        set_download(customer_id, False)
        assert next_job(station='waiting', reader=4) is None
        assert worker.post(ROOT + 'worker/' + ticket['id'] + '/project', json={}).status_code == 409
        set_download(customer_id, True)
        j = next_job(station='waiting', reader=4)
        assert j['id'] == ticket['id']
        job = ROOT + 'worker/' + j['id']
        set_download(customer_id, False)
        assert worker.post(job + '/project', json={}).status_code == 409
        assert next_job(station='waiting', reader=4) is None
        set_download(customer_id, True)
        assert next_job(station='waiting', reader=4)['id'] == ticket['id']
        source = worker.post(job + '/project', json={})
        assert api3d.digest(source.content) == j['digest']
        assert source.json()['items'][0]['source_sha256'] == panel['bazis_sha256']
        raw = b'BZ85' + b'0' * 4096
        part = dict.fromkeys(api3d.COUNTERS, 1)
        part.update(hash=api3d.digest(raw), digest=j['digest'], offset=0, data=base64.b64encode(raw).decode(),
                    bytes=len(raw), warnings=['Skipped test object'])
        assert worker.post(job + '/part', json=part).json()['state'] == 'ready'
        assert worker.get(url).status_code == 401
    bucket = PrivateBucket()
    monkeypatch.setenv('MF_B3D_STORAGE', 's3')
    monkeypatch.setattr(b3d_archive, 'storage', lambda: (bucket, 'test-models'))
    received = []

    def fake_mail(build, key):
        received.append(build(dict(sender_name='Martin Forest', sender='mf@example.invalid', reply_to='')))
        assert key == ('mf-b3d-queue-' if len(received) == 1 else 'mf-b3d-') + ticket['id']

    # The station reconnected before the mail worker started. The receipt is
    # still first and the result must wait for the private upload.
    assert b3d_notifications.send_one(settings, 'https://testserver', send=fake_mail)
    assert 'принята в очередь' in str(received[0]['Subject'])
    assert not b3d_notifications.send_one(settings, 'https://testserver', send=fake_mail)
    api3d.archive_tick(settings)
    assert len(bucket.data) == 1
    assert b3d_notifications.send_one(settings, 'https://testserver', send=fake_mail)
    assert not b3d_notifications.send_one(settings, 'https://testserver', send=fake_mail)
    assert len(received) == 2 and all(str(m['To']) == customer for m in received)
    assert 'собрана частично' in str(received[1]['Subject'])
    body = received[1].get_body(preferencelist=('plain',)).get_content()
    assert 'https://testserver/account#b3d/' + ticket['id'] in body and 'Skipped test object' not in body
    login(api, admin_user['email'])
    headers = {'Cookie': f"mf_v2_session={api.cookies.get('mf_v2_session')}"}
    assert api.get(url).status_code == 404
    login(api, customer)
    record = api.get(ROOT + 'jobs').json()['jobs'][0]
    assert record['partial'] and 'Skipped test object' in record['warnings']
    downloaded = api.get(url)
    assert downloaded.content == raw and '-partial.b3d' in downloaded.headers['content-disposition']
    set_download(customer_id, False)
    assert api.get(url).status_code == api.get(ROOT + 'jobs').status_code == 403
    assert api.post(ROOT + 'jobs', json=data).status_code == 403
    assert api.get('/api/v2/3d-projects/' + data['project_id']).status_code == 200
    set_download(customer_id, True)
    assert api.get(url).content == raw
    assert not b3d_notifications.send_one(settings, 'https://testserver', send=fake_mail)
    assert api.put(access, json=dict(constructor=False), headers=headers).status_code == 200
    assert api.put(access, json=dict(constructor=True), headers=headers).status_code == 200
    assert api.get(url).status_code == 403
    login(api, other)
    assert api.get(url).status_code == 404
    monkeypatch.setattr(api3d, 'time', SimpleNamespace(time=lambda: record['expires'] + 1))
    api3d.archive_tick(settings)
    assert bucket.data == {}


def test_staff_download_requires_explicit_personal_grant(api, settings, admin_user, monkeypatch):
    monkeypatch.setenv('MF_B3D_OWNER_SHA256', api3d.digest(admin_user['email'].encode()))
    monkeypatch.setenv('MF_B3D_STATION_SHA256', api3d.digest(b'w' * 48))
    monkeypatch.setenv('MF_B3D_USERS', 'station')
    headers = {'Cookie': f"mf_v2_session={api.cookies.get('mf_v2_session')}"}
    staff = '/api/v2/admin/staff/'
    assert api.get('/api/v2/auth/me').json()['capabilities']['constructor_b3d']
    assert api.put(staff + admin_user['user_id'] + '/b3d', json={'b3d_download': False}).status_code == 422
    email = uuid4().hex + '@example.invalid'
    uid = post(api, '/admin/staff', dict(email=email, password=PASSWORD, role='manager'), status=201)['user_id']
    route = staff + uid + '/b3d'
    assert api.put(route, json={'b3d_download': True}).status_code == 422
    post(api, '/admin/staff/' + uid + '/grants',
         dict(permission='orders.draft.write', scope_type='assigned'), status=201)
    rows = api.get(staff.rstrip('/')).json()['items']
    assert next(row for row in rows if row['user_id'] == admin_user['user_id'])['b3d_owner']
    assert not next(row for row in rows if row['user_id'] == uid)['b3d_download']
    login(api, email)
    assert api.get(ROOT + 'jobs').status_code == 403
    assert api.put(route, json={'b3d_download': True}).status_code == 403
    assert api.put(route, json={'b3d_download': True}, headers=headers).status_code == 200
    assert api.get(ROOT + 'jobs').status_code == 200
    scope = api3d.user_scope(uid)
    assert b3d_notifications.recipient(settings, scope, admin_user['user_id']) is None
    with transaction(settings) as conn:
        conn.execute('UPDATE mf_users SET email_verified_at=now() WHERE user_id=%s', (uid,))
    assert b3d_notifications.recipient(settings, scope, None)['email'] == email
    assert api.put(route, json={'b3d_download': False}, headers=headers).status_code == 200
    assert b3d_notifications.recipient(settings, scope, admin_user['user_id']) is None
    assert api.get(ROOT + 'jobs').status_code == 403
