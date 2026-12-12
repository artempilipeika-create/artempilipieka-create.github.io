import json
from types import SimpleNamespace
from uuid import uuid4

from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.v2 import assistant_api as assistant


def test_kitchen_intent_staff_only_no_audio_or_project_and_no_double_billing(tmp_path, monkeypatch):
    user = {'user_id': 'synthetic-designer', 'roles': {'client'}}
    calls = []
    answer = {key: None for key in assistant.KitchenIntent.model_fields}
    answer.update(action='create', shape='corner', width=3200, depth=2400, dishwasher=600,
                  microwave=True, tower=True, message='Проверьте замеры.')

    def provider(payload):
        calls.append(payload)
        return json.dumps(answer)

    monkeypatch.setattr(assistant, 'authorize', lambda *_: user)
    monkeypatch.setattr(assistant, 'configured', lambda: True)
    monkeypatch.setattr(assistant, 'provider_text', provider)
    monkeypatch.setattr(assistant, 'TRIAL_REQUESTS', 2)
    app = FastAPI()
    app.include_router(assistant.router(SimpleNamespace(storage_root=tmp_path)))
    client = TestClient(app)
    url = '/api/v2/3d-assistant/kitchen-intent'
    data = {'request_id': str(uuid4()), 'message': 'Угловая 3200 на 2400', 'has_items': False}
    assert client.post(url, json=data).status_code == 403
    user['roles'] = {'manager'}
    assert client.post(url, json={**data, 'audio': 'test'}).status_code == 422
    assert client.post(url, json={**data, 'message': 'x' * 2001}).status_code == 422
    assert not calls
    result = client.post(url, json=data).json()
    assert result == {'state': 'ready', 'plan': answer, 'remaining': 1}
    assert client.post(url, json=data).json() == result
    assert len(calls) == 1
    assert json.loads(calls[0]['input']) == {'message': data['message'], 'has_items': False}
    assert not calls[0]['store']
    assert calls[0]['text']['format']['strict']
    assert client.post(url, json={**data, 'message': 'Другая кухня'}).json()['state'] == 'failed'
    assert len(calls) == 1
    answer.update(action='delete', items=[])
    invalid = {**data, 'request_id': str(uuid4())}
    assert client.post(url, json=invalid).json()['state'] == 'failed'
    assert client.post(url, json={**data, 'request_id': str(uuid4())}).json()['state'] == 'failed'
    assert len(calls) == 2
