"""No native software, production database or real model is used here."""
import base64
from contextlib import nullcontext
from types import SimpleNamespace

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.v2 import b3d_station as b3d

PREFIX = '/api/v2/b3d'
BEARER = {'Authorization': 'Bearer ' + 'x' * 48}


@pytest.fixture
def site(tmp_path, monkeypatch):
    user = {'user_id': 'owner', 'email': 'studio@example.test', 'roles': {'admin'}, 'account_status': 'active'}
    monkeypatch.setenv('MF_B3D_OWNER_SHA256', b3d.digest(user['email'].encode()))
    monkeypatch.setenv('MF_B3D_STATION_SHA256', b3d.digest(b'x' * 48))
    monkeypatch.setattr(b3d, 'transaction', lambda settings: nullcontext(None))
    monkeypatch.setattr(b3d, 'identity', lambda conn, request: user)
    monkeypatch.setattr(b3d, 'can_export', lambda conn, u: True)
    project = {'format': 'martin-forest-bazis-native-v2', 'project_name': 'Тест',
               'items': [{'source_file': 'Панель.fr3d', 'source_sha256': 'e' * 64}]}
    app = FastAPI()
    app.include_router(b3d.router(SimpleNamespace(storage_root=tmp_path)))
    with TestClient(app) as client:
        yield client, user, project


def test_restricted_to_bound_owner_and_non_browser_station(site, monkeypatch):
    c, user, data = site
    assert c.get(PREFIX + '/jobs').json() == {'jobs': [], 'station': 'off'}
    for headers in ({}, {'Authorization': 'Bearer ' + 'w' * 48}, {**BEARER, 'Cookie': 'x=1'},
                    {**BEARER, 'Sec-Fetch-Site': 'same-origin'}):
        assert c.post(PREFIX + '/worker/next', headers=headers, json={'station': 'waiting'}).status_code == 403
    original = user.copy()
    for change in ({'email': 'someone@example.test'}, {'roles': {'manager'}}, {'account_status': 'blocked'},
                   {'user_id': 'new'}):
        user.update(change)
        assert c.post(PREFIX + '/jobs', json=data).status_code == 403
        assert c.get(PREFIX + '/jobs').status_code == 403
        assert c.get(PREFIX + '/jobs/' + 'a' * 32 + '/file').status_code == 403
        user.update(original)
    monkeypatch.delenv('MF_B3D_STATION_SHA256')
    assert not b3d.owner_enabled(user)
    assert c.get(PREFIX + '/jobs').status_code == 403


def test_reject_incomplete_or_unpinned(site):
    c, _, data = site
    for changes in ({'skipped_non_bazis': [{}]}, {'assembly_delivery': True}, {'production_release': True},
                    {'items': []}, {'items': [{'source_file': 'a.fr3d'}]},
                    {'items': [{**data['items'][0], 'source_file': '../a.fr3d'}]}):
        assert c.post(PREFIX + '/jobs', json={**data, **changes}).status_code == 400
    assert c.get(PREFIX + '/jobs').json()['jobs'] == []


def part(j, raw, start):
    block = raw[start:start + b3d.CHUNK]
    return {**dict.fromkeys(b3d.COUNTERS, 1), 'loaded': j['expected'], 'digest': j['digest'],
            'bytes': len(raw), 'offset': start, 'data': base64.b64encode(block).decode(), 'hash': b3d.digest(raw)}


def test_only_verified_completed_job_available_to_second_browser(site, monkeypatch, tmp_path):
    c, user, data = site
    monkeypatch.setattr(b3d, 'CHUNK', 3000)
    ticket = c.post(PREFIX + '/jobs', json=data).json()
    assert 'digest' not in ticket
    key = ticket['id']
    url = PREFIX + '/jobs/' + key + '/file'
    worker = PREFIX + '/worker/' + key
    assert c.get(url).status_code == 409
    j = c.post(PREFIX + '/worker/next', headers=BEARER, json={'station': 'busy'}).json()['job']
    assert j['id'] == key
    source = c.post(worker + '/project', headers=BEARER, json={})
    assert b3d.digest(source.content) == j['digest'] and source.json() == data
    raw = b'BZ85' + b'f' * 4000
    send = lambda payload: c.post(worker + '/part', headers=BEARER, json=payload)
    assert send(part(j, raw, 3000)).status_code == 409
    assert send(part(j, b'x' * len(raw), 0)).status_code == 400
    assert send({**part(j, raw, 0), 'loaded': 2}).status_code == 400
    assert send({**part(j, raw, 0), 'digest': 'a' * 64}).status_code == 409
    assert send(part(j, raw, 0)).json()['offset'] == 3000
    assert c.get(url).status_code == 409
    assert send({**part(j, raw, 3000), 'data': base64.b64encode(b'a' * 1004).decode()}).status_code == 409
    assert send(part(j, raw, 0)).status_code == 200
    assert send(part(j, raw, 3000)).json()['state'] == 'ready'
    assert send(part(j, raw, 0)).status_code == 409
    assert not list(tmp_path.rglob('*.input'))
    assert c.post(worker + '/project', headers=BEARER, json={}).status_code == 409
    with TestClient(c.app) as other:
        download = other.get(url)
        assert download.content == raw and 'attachment' in download.headers['content-disposition']
        assert download.headers['X-B3D-SHA256'] == b3d.digest(raw)
        user['email'] = 'another@example.test'
        assert other.get(url).status_code == 403
        user['email'] = 'studio@example.test'
    file = next(tmp_path.rglob('*.b3d'))
    file.write_bytes(raw[:-1] + b'x')
    assert c.get(url).status_code == 409
    monkeypatch.setattr(b3d, 'time', SimpleNamespace(time=lambda: ticket['created'] + b3d.LIFETIME + 100))
    assert c.get(url).status_code == 404 and not file.exists()


def test_expiry_and_failed_native_jobs(site, monkeypatch):
    c, _, data = site
    job = c.post(PREFIX + '/jobs', json=data).json()
    assert c.post(PREFIX + '/jobs', json=data).status_code == 202
    assert c.post(PREFIX + '/jobs', json=data).status_code == 429
    result = c.post(PREFIX + '/worker/next', headers=BEARER, json={'station': 'off'}).json()['job']
    c.post(PREFIX + '/worker/next', headers=BEARER, json={'station': 'off', 'state': 'failed', 'id': result['id']})
    monkeypatch.setattr(b3d, 'time', SimpleNamespace(time=lambda: job['created'] + b3d.TIMEOUT + 60))
    assert {j['reason'] for j in c.get(PREFIX + '/jobs').json()['jobs']} == {'expired', 'verification'}
