import os
import subprocess

import pytest
from pydantic import ValidationError

from backend.v2.assistant_model import CarcassDesign
from backend.v2.three_d_api import Scene, normalized_project_scene
from backend.v2.three_d_document import hardware_for
from backend.v2.wardrobe_estimate import rod_lengths


def test_upper_rods_roundtrip_pricing_and_clearances(tmp_path):
    subprocess.run(['node', '--test', 'tests/webgl/wardrobe-upper-rods.test.mjs'],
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
    for label in ('open', 'lift', 'swing', 'custom'):
        loaded = Scene.model_validate_json((tmp_path / ('split-' + label + '.json')).read_bytes())
        clean = normalized_project_scene(Scene.model_validate_json(loaded.model_dump_json()).model_dump(mode='json'))
        upper = next(i for i in clean['items'] if i['item_id'].endswith(':bottom') and i['elevation_mm'] == 1900)
        saved = upper['assistant_carcass']['spec']
        assert saved['height'] == 540
        if label == 'lift':
            assert saved['liftFront']['opening'] == 'lift'
        else:
            assert saved['rods'][0]['article'] == '72536'
            assert saved['shelfLevels'][0][0]['mm'] == 190
