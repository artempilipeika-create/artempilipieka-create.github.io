"""Manual support coordinates survive validation and affect the procurement list."""
import os
import subprocess
from copy import deepcopy

import pytest
from pydantic import ValidationError

from backend.v2.assistant_model import PLINTH_FEET
from backend.v2.three_d_api import Scene, normalized_project_scene
from backend.v2.three_d_document import hardware_for


def test_manual_feet_positions_and_estimate(tmp_path):
    result = tmp_path / 'manual-feet.json'
    subprocess.run(['node', '--test', 'tests/webgl/wardrobe-manual-feet.test.mjs'],
                   env=dict(os.environ, MF_FEET_TEST_OUTPUT=str(result)), check=True)
    parsed = Scene.model_validate_json(result.read_bytes())
    scene = normalized_project_scene(Scene.model_validate_json(parsed.model_dump_json()).model_dump(mode='json'))
    by_key = {i['item_id'].split(':')[-1]: i for i in scene['items']}
    bottom = by_key['bottom']
    spec = bottom['assistant_carcass']['spec']
    assert spec['feet']['positions']['lr'] == {'x': 90.5, 'z': 61}
    leg = PLINTH_FEET[spec['feet']['article']]
    rows, _ = hardware_for(bottom)
    assert any(r['article'] == leg['article'] and r['qty'] == 7 for r in rows)
    assert any(r['article'] == leg['screw'] and r['qty'] == leg['screws'] * 7 for r in rows)
    for positions in ({'extra1': {'x': 47, 'z': 80}}, {'extra1': {'x': 400}}, {'lr': {'x': 100.25}},
                      {'lf': {'z': 90}}, {'rf': {'x': 20}}, {'bogus': {'z': 44}}, {'c': {'z': 304}}):
        invalid = deepcopy(scene)
        for it in invalid['items']:
            it['assistant_carcass']['spec']['feet']['positions'] = positions
        with pytest.raises(ValidationError):
            Scene.model_validate(invalid)
    decorative = deepcopy(scene)
    for it in decorative['items']:
        it['assistant_carcass']['spec']['feet'] = {
            'layout': 'width', 'article': '113003', 'front': 10, 'rear': 10,
            'positions': {'rr': {'x': 48.5, 'z': 38}, 'c': {'x': 405, 'z': 350}},
        }
    # Isolate the typed spec rather than validating an altered scene at the wrong foot height.
    design = parsed.items[0].assistant_carcass.spec
    loaded = type(design).model_validate(decorative['items'][0]['assistant_carcass']['spec'])
    assert loaded.feet.positions['rr'].x == 48.5
