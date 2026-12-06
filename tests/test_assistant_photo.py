import base64
import json
from io import BytesIO
from pathlib import Path
from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from PIL import Image

from backend.v2 import assistant_api
from backend.v2.assistant_photo import MAX_BODY, PhotoDraftRequest, photo_draft


def test_photo_draft_keeps_the_two_roles_and_reuses_the_request(tmp_path, monkeypatch):
    source = BytesIO()
    photo = Image.new('RGB', (40, 30))
    exif = Image.Exif()
    exif[274] = 6
    photo.save(source, 'JPEG', exif=exif)
    sample = base64.b64encode(source.getvalue()).decode()
    calls = []

    def provider(payload, **_):
        calls.append(payload)
        assert payload['store'] is False
        content = payload['input'][0]['content']
        labels = [x['text'] for x in content if x['type'] == 'input_text']
        assert labels[:2] == ['Внешний вид', 'Наполнение']
        assert json.loads(labels[2].split(': ', 1)[1]) == {
            'requested_type': 'dresser', 'dimensions': {'width': 1240, 'depth': 450},
            'layout_notes': 'Комод справа, шуфляды по центру.',
        }
        inputs = [x for x in content if x['type'] == 'input_image']
        assert len(inputs) == 2
        for value in inputs:
            with Image.open(BytesIO(base64.b64decode(value['image_url'].split(',', 1)[1]))) as image:
                assert image.size == (30, 40)
                assert not image.getexif()
        return json.dumps({'product':'wardrobe', 'sections':[], 'door_count':2, 'desk_layout':None,
                           'desk_hutch':None, 'appearance':'Дубовые фасады.', 'wardrobe_layout':None})

    monkeypatch.setattr(assistant_api, 'configured', lambda:True)
    monkeypatch.setattr(assistant_api, 'TRIAL_REQUESTS', 0)
    monkeypatch.setattr(assistant_api, 'authorize', lambda *_:'test-designer')
    monkeypatch.setattr(assistant_api, 'provider_text', provider)
    app = FastAPI()
    app.include_router(assistant_api.router(SimpleNamespace(storage_root=tmp_path)))
    client = TestClient(app)
    url = '/api/v2/3d-assistant/photo-draft'
    status_url = '/api/v2/3d-assistant/status'
    assert client.get(status_url).json() == {'available':True,'remaining':0,'photo_remaining':5}
    assert client.post(url, json={'request_id':str(uuid4())}).status_code == 422
    assert client.post(url, json={'request_id':str(uuid4()), 'exterior':sample,
                                  'dimensions':{'width':100}}).status_code == 422
    assert client.post(url, content=b'x'*(MAX_BODY+1)).status_code == 413
    request_id = str(uuid4())
    invalid = client.post(url, json={'request_id':str(uuid4()), 'interior':'fakejpeg'}).json()
    assert invalid['state'] == 'failed' and not calls
    body = {'request_id':request_id, 'exterior':sample, 'interior':sample, 'requested_type':'dresser',
            'dimensions':{'width':1240, 'depth':450}, 'layout_notes':'Комод справа, шуфляды по центру.'}
    first = client.post(url, json=body).json()
    assert first['state'] == 'ready' and first['plan']['product'] == 'dresser'
    assert client.post(url, json=body).json() == first
    assert len(calls) == 1
    assert client.get(status_url).json() == {'available':True,'remaining':0,'photo_remaining':3}
    assert all(sample not in p.read_text() for p in tmp_path.rglob('*.json'))


def test_wardrobe_layout_keeps_separate_rods_and_an_elevated_drawer_bank():
    stream = BytesIO()
    Image.new('RGB', (40, 30)).save(stream, 'PNG')
    sample = base64.b64encode(stream.getvalue()).decode()
    layout = json.loads((Path(__file__).parent/'webgl/fixtures/photo-wardrobes.json').read_text())[2]
    request = PhotoDraftRequest(request_id=uuid4(),interior=sample,requested_type='wardrobe')
    output = {'product':'wardrobe','sections':[],'door_count':None,'desk_layout':None,'desk_hutch':None,
              'appearance':'Открытый корпус.','wardrobe_layout':layout}
    plan = photo_draft(request,model='test',provider=lambda _:json.dumps(output))
    sections = plan['wardrobe_layout']['sections']
    assert [r['opening'] for r in sections[-1]['rails']]==[0,0]
    assert [s['drawers'][0]['opening'] for s in sections[1:3]]==[2,2]
    assert all(len(s['drawers'][0]['faces'])==2 for s in sections[1:3])
    output['wardrobe_layout']=None
    with pytest.raises(ValueError,match='Не удалось разобрать наполнение'):
        photo_draft(request,model='test',provider=lambda _:json.dumps(output))
