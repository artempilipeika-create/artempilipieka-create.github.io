import os
import subprocess

import pytest
from pydantic import ValidationError

from backend.v2.assistant_model import CarcassDesign
from backend.v2.three_d_api import Scene, normalized_project_scene
from backend.v2.three_d_document import hardware_for
from backend.v2.wardrobe_estimate import rod_lengths


def test_upper_rods_roundtrip_pricing_and_clearances(tmp_path):
    subprocess.run(['node', '--test', '--test-concurrency=1', 'tests/webgl/wardrobe-upper-rods.test.mjs'],
                   env=dict(os.environ, MF_UPPER_TEST_OUTPUT=str(tmp_path)), check=True)
    scene = Scene.model_validate_json((tmp_path / 'upper-rods.json').read_bytes())
    data = normalized_project_scene(Scene.model_validate_json(scene.model_dump_json()).model_dump(mode='json'))
    top = next(i for i in data['items'] if i['item_id'].endswith(':top'))
    spec = top['assistant_carcass']['spec']
    assert list(rod_lengths(spec)) == [('72536', 472, '22631')]
    assert '72536' in str(hardware_for(top))
    upper = spec['surround']['upper']
    rod = upper['rods'][0]
    for changes in ({'section': 3}, {'offset': 400}, {'level': 2}, {'fromBack': 559}, {'column': 0}):
        upper['rods'] = [{**rod, **changes}]
        with pytest.raises(ValidationError):
            CarcassDesign.model_validate(spec)
    upper['rods'] = [rod, {**rod, 'id': 'another'}]
    with pytest.raises(ValidationError):
        CarcassDesign.model_validate(spec)
    for label in ('open', 'lift', 'swing', 'custom', 'lift-rod'):
        loaded = Scene.model_validate_json((tmp_path / ('split-' + label + '.json')).read_bytes())
        clean = normalized_project_scene(Scene.model_validate_json(loaded.model_dump_json()).model_dump(mode='json'))
        upper = next(i for i in clean['items'] if i['item_id'].endswith(':bottom') and i['elevation_mm'] == 1900)
        saved = upper['assistant_carcass']['spec']
        assert saved['height'] == 540
        if label.startswith('lift'):
            assert saved['liftFront']['opening'] == 'lift'
        if label != 'lift':
            assert saved['rods'][0]['article'] == '72536'
            assert saved['shelfLevels'][0][0]['mm'] == 190
    single = Scene.model_validate_json((tmp_path / 'lift-single.json').read_bytes())
    single_spec = next(i.assistant_carcass.spec for i in single.items if i.item_id.endswith(':top'))
    assert single_spec.upper_rod_widths() == [964]
    groove = Scene.model_validate_json((tmp_path / 'lift-groove.json').read_bytes())
    with_groove = next(i.assistant_carcass.spec for i in groove.items if i.item_id.endswith(':top'))
    assert with_groove.surround.upper.rods[0].fromBack == with_groove.rods[0].fromBack == 120
    for rotation,cut in [(0,472),(90,305),(180,222),(270,472)]:
        loaded = Scene.model_validate_json((tmp_path / f'lift-rod-{rotation}.json').read_bytes())
        clean = normalized_project_scene(Scene.model_validate_json(loaded.model_dump_json()).model_dump(mode='json'))
        top = next(i for i in clean['items'] if i['item_id'].endswith(':top'))
        spec = top['assistant_carcass']['spec']
        assert list(rod_lengths(spec)) == [('72536', cut, '22631')]
        assert '72536' in str(hardware_for(top))
        post = next(i for i in clean['items'] if ':mezz-divider' in i['item_id'])
        post['elevation_mm'] += 2
        with pytest.raises(ValidationError):
            Scene.model_validate(clean)
        post['elevation_mm'] -= 2
        shelf = next(i for i in clean['items'] if ':mezz-shelf-0-0' in i['item_id'])
        shelf['elevation_mm'] += 2
        with pytest.raises(ValidationError):
            Scene.model_validate(clean)
        upper = spec['surround']['upper']
        upper['rods'][0]['fromBack'] = 455
        with pytest.raises(ValidationError):
            CarcassDesign.model_validate(spec)
