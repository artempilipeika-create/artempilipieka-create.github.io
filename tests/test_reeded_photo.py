"""One simulated image edit, with pane assignments from actual saved Modus doors."""
import base64
import json
from types import SimpleNamespace

import pytest

from backend.v2 import sales_render, wardrobe_photo
from backend.v2.photo_direction import STYLES
from backend.v2.photo_glass import reeded_summary
from backend.v2.photo_prompt import PROMPT_LIMIT
from backend.v2.three_d_api import Scene, normalized_project_scene
from tests.test_kitchen_album import image
from tests.test_modus_frames import example


def saved_glass(kitchen=False):
    data, _ = example(('MZ 13', 'MZ 13'), vitrine=kitchen)
    for it in data['items']:
        hinges = it['assistant_carcass']['spec']['front']['hinges']
        for key, ids in [('door-left', ['reeded-bronze']), ('door-right', ['clear'])]:
            if kitchen:
                ids += ['clear' if key == 'door-left' else 'reeded-graphite']
            hinges[key]['modusOptions'] = dict(finish='A25', mount='overlay', glass=ids)
    saved = Scene.model_validate(data).model_dump_json()
    return normalized_project_scene(Scene.model_validate_json(saved).model_dump(mode='json'))


@pytest.mark.parametrize('kitchen', [False, True])
def test_glass_in_one_photo_edit(monkeypatch, kitchen):
    scene = saved_glass(kitchen)
    calls = []
    jpeg = base64.b64encode(image()).decode()

    class Provider:
        def __init__(self, **kwargs): pass
        def __enter__(self): return self
        def __exit__(self, *args): pass
        def post(self, url, **kwargs):
            calls.append(kwargs)
            return SimpleNamespace(status_code=200, json=lambda:{'data': [{'b64_json': jpeg}]})

    monkeypatch.setenv('MF_IMAGE_API_KEY', 'test')
    monkeypatch.setattr(sales_render.httpx, 'Client', Provider)
    sales_render.generate('qa', scene, {}, 'data:image/jpeg;base64,' + jpeg)
    request, = calls
    assert request['data']['n'] == '1'
    prompt = request['data']['prompt']
    assert 'vertically fluted 4 mm glass' in prompt and 'lateral optical refraction' in prompt
    assert 'reeded-bronze = transparent bronze' in prompt
    rows = json.loads(prompt[prompt.index('{'):])['reeded_fronts']
    by_key = {r['leaf']:r for r in rows}
    left = by_key['door-left']
    assert left['rotation_deg'] == 90 and left['finish'] == 'Чёрный браш'
    assert len(rows) == len(reeded_summary(scene)) == (2 if kitchen else 1)
    if kitchen:
        assert left['panes_bottom_to_top'] == ['reeded-bronze', 'clear']
        assert by_key['door-right']['panes_bottom_to_top'] == ['clear', 'reeded-graphite']
        assert left['divider_axes_from_bottom_mm'] == [330]
        assert 'reeded-graphite = smoked graphite' in prompt
    else:
        assert left['panes_bottom_to_top'] == ['reeded-bronze']
        assert reeded_summary(scene) == [{'name':'Стекло рифлёное бронза', 'count':1}]


def test_plain_and_mixed_glass_in_all_styles_and_in_large_scenes():
    scene = saved_glass()
    for part in scene['items']:
        settings = part['assistant_carcass']['spec']['front']['hinges']
        settings['door-left']['modusOptions']['glass'] = ['clear']
    assert not reeded_summary(scene)
    assert 'reeded' not in wardrobe_photo.prompt(scene, {}, 'catalog')
    for part in scene['items']:
        settings = part['assistant_carcass']['spec']['front']['hinges']
        settings['door-right']['modusOptions']['glass'] = ['reeded']
    scene['items'].append(dict(module_type='base_cabinet', width=600, height=800, depth=550, x=1000, z=0))
    for style in STYLES:
        prompt = wardrobe_photo.prompt(scene, {'board':'Я' * PROMPT_LIMIT}, style)
        assert len(prompt.encode()) <= PROMPT_LIMIT
        assert 'exact furniture arrangement' in prompt and 'reeded = transparent neutral' in prompt
        facts = json.loads(prompt[prompt.index('{'):])
        row, = facts['reeded_fronts']
        assert row['leaf'] == 'door-right' and row['panes_bottom_to_top'] == ['reeded']
    scene['items'] *= 180
    prompt = wardrobe_photo.prompt(scene, {}, 'evening')
    assert len(prompt.encode()) <= PROMPT_LIMIT
    assert len(json.loads(prompt[prompt.index('{'):])['reeded_fronts']) == 180
