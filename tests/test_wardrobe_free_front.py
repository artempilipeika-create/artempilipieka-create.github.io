"""Production scene round trip of horizontal and vertical manual seams."""
import os
import subprocess
from copy import deepcopy

import pytest
from pydantic import ValidationError

from backend.v2.three_d_api import Scene, normalized_project_scene


def test_free_front_joint(tmp_path):
    result = tmp_path / 'front.json'
    subprocess.run(['node', '--test', 'tests/webgl/wardrobe-front-edit.test.mjs'],
                   env=dict(os.environ, MF_FRONT_TEST_OUTPUT=str(result)), check=True)
    parsed = Scene.model_validate_json(result.read_bytes())
    niche = Scene.model_validate_json(result.with_suffix('.json.niche').read_bytes())
    door = next(i for i in niche.items if i.item_id.endswith(':door-right'))
    assert door.height == 691 and door.elevation_mm == 704.5
    scene = normalized_project_scene(Scene.model_validate_json(parsed.model_dump_json()).model_dump(mode='json'))
    by_key = {i['item_id'].split(':')[-1]: i for i in scene['items']}
    part = by_key['door-upper-right']
    split = part['assistant_carcass']['spec']['front']['division']
    assert split['axisMm'] == 1070.5 and 'shelf' not in split and 'section' not in split
    assert part['elevation_mm'] == 1072 and part['height'] == 1026.5
    assert by_key['door-lower-left']['height'] == 1067.5
    for changes in ({'axisMm': 54}, {'axisMm': 1770.25}, {'section': 0, 'shelf': 0},
                    {'gola': True}, {'above': 'open', 'below': 'open'}, {'axisMm': None}):
        wrong = deepcopy(scene)
        for it in wrong['items']:
            it['assistant_carcass']['spec']['front']['division'].update(changes)
        with pytest.raises(ValidationError):
            Scene.model_validate(wrong)
