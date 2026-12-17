"""Delivery is per account. No real workstation, S3 account or billing."""
from types import SimpleNamespace
import io
import base64

from fastapi.testclient import TestClient

from backend.v2 import b3d_archive, b3d_station as api3d
from backend.v2.three_d_base import BASE_SOURCE_REVISION
from tests.stage03.test_api import settings, api, admin_user, login, publish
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
    _, customer = create_client(settings, admin_user['user_id'])
    _, other = create_client(settings, admin_user['user_id'])
    _, blocked = create_client(settings, admin_user['user_id'], constructor=False)
    login(api, customer)
    assert api.get(ROOT + 'jobs').status_code == 403
    monkeypatch.setenv('MF_B3D_USERS', 'station')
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
    assert 'scope' not in ticket and 'digest' not in ticket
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
        j = next_job(station='waiting', reader=4)
        assert j['id'] == ticket['id']
        job = ROOT + 'worker/' + j['id']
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
    api3d.archive_tick(settings)
    assert len(bucket.data) == 1
    login(api, admin_user['email'])
    assert api.get(url).status_code == 404
    login(api, customer)
    record = api.get(ROOT + 'jobs').json()['jobs'][0]
    assert record['partial'] and 'Skipped test object' in record['warnings']
    downloaded = api.get(url)
    assert downloaded.content == raw and '-partial.b3d' in downloaded.headers['content-disposition']
    login(api, other)
    assert api.get(url).status_code == 404
    monkeypatch.setattr(api3d, 'time', SimpleNamespace(time=lambda: record['expires'] + 1))
    api3d.archive_tick(settings)
    assert bucket.data == {}
