"""Run with the isolated Postgres fixtures. No production notifications or orders."""
import base64
from io import BytesIO
from uuid import uuid4

from PIL import Image
from tests.stage03.test_api import settings, api, admin_user


def test_private_project_covers_and_intake(api, admin_user):
    base = '/api/v2/3d-projects'
    data = dict(name='QA Gallery', request_id=str(uuid4()),
                desk=dict(product_kind='kitchen', client_name='QA', order_reference='QA-01'),
                scene=dict(items=[], room=dict(width=3650, depth=3100, height=2660, setup_complete=True)))
    created = api.post(base, json=data)
    assert created.status_code == 201, created.text
    project = created.json()
    pid = project['project_id']
    assert api.post(base, json=data).json()['project_id'] == pid
    url = base + '/' + pid
    path = url + '/cover'
    listing = lambda: next(x for x in api.get(base+'?summary=true&desk=true').json()['items']
                           if x['project_id'] == pid)
    assert listing()['sales_card']['client_name'] == 'QA'
    assert listing()['product_kind'] == 'kitchen'
    assert 'scene' not in listing()
    assert api.get(url).json()['scene']['room']['width'] == 3650
    assert api.patch(path, json={'preset': 'https://example.invalid/x'}).status_code == 422
    assert api.patch(path, json={'preset': 'coupe', 'favorite': True}).status_code == 200
    assert api.get(url).json()['version'] == project['version']
    scene = data['scene']
    scene['items'] = [dict(item_id='a', name='Cabinet', width=600, height=820, depth=510)]
    changed = api.patch(url, json=dict(version=project['version'], name=data['name'], scene=scene))
    assert changed.status_code == 200, changed.text
    v = changed.json()['version']
    image = BytesIO()
    Image.new('RGB', (480, 300), '#703621').save(image, 'JPEG')
    frame = base64.b64encode(image.getvalue()).decode()
    assert api.post(path, json=dict(version=v, preview='a'*32)).status_code == 400
    assert api.post(path, json=dict(version=v-1, preview=frame)).status_code == 409
    assert api.post(path, json=dict(version=v, preview=frame, alternate=frame)).status_code == 204
    meta = listing()['cover']
    assert meta['ready'] and meta['alternate'] and meta['favorite'] and meta['preset'] == 'coupe'
    assert 'preview' not in meta
    assert api.patch(path, json={'preset':'auto'}).json()['favorite']
    response = api.get(path+'?version='+str(v))
    assert response.status_code == 200 and 'no-store' in response.headers['cache-control']
    assert Image.open(BytesIO(response.content)).size == (480,300)
    assert api.get(path+'?version='+str(v)+'&alternate=true').status_code == 200
    assert api.get(url).json()['version'] == v
    duplicate = api.post(url+'/duplicate', json={}).json()['project_id']
    assert api.get(base+'/'+duplicate+'/cover?version=1').status_code == 200
    assert api.patch(url, json=dict(version=v, name=data['name'], scene=scene)).status_code == 200
    assert not listing()['cover']['ready']
    assert api.get(path+'?version='+str(v)).status_code == 404
    assert api.patch(base+'/'+str(uuid4())+'/cover', json={'preset':'kitchen'}).status_code == 404
    api.cookies.clear()
    assert api.get(base+'/'+duplicate+'/cover?version=1').status_code in (401,403)
