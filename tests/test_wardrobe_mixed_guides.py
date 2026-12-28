import copy
import os
import subprocess

import pytest
from pydantic import ValidationError

from backend.v2.three_d_api import Scene, normalized_project_scene
from backend.v2.three_d_document import hardware_for
from backend.v2.assistant_model import WoodenDrawerGuide


def test_separate_runner_types_roundtrip_with_matching_hardware(tmp_path):
    subprocess.run(['node', '--test', '--test-name-pattern=separate guides', 'tests/webgl/wardrobe-mixed-guides.test.mjs'],
                   env=dict(os.environ, MF_GUIDE_TEST_OUTPUT=str(tmp_path)), check=True)
    for kind in ('internal', 'external'):
        parsed = Scene.model_validate_json((tmp_path / (kind + '.json')).read_bytes())
        scene = normalized_project_scene(Scene.model_validate_json(parsed.model_dump_json()).model_dump(mode='json'))
        parts = {i['item_id'].split(':')[-1]: i for i in scene['items']}
        bank = parts['left']['assistant_carcass']['spec']['drawerBanks'][0]
        rows = bank['faces']
        assert 'guide' not in rows[0]
        assert rows[1]['guide']['railLength'] == 400
        assert rows[2]['guide']['faceFixing'] == 'plank'
        for index, article in enumerate(('114798','113645','113665')):
            keys = [f'drawer-0-{index}-face', f'drawer-0-{index}-bottom']
            items = [r for key in keys for r in hardware_for(parts[key])[0]]
            matches = [r for r in items if r['article'] == article]
            assert len(matches) == 1 and matches[0]['qty'] == 1
            assert bool([r for r in items if r['article'] == '114679']) == (index == 2)
        invalid = copy.deepcopy(parsed.model_dump(mode='json'))
        for it in invalid['items']:
            it['assistant_carcass']['spec']['drawerBanks'][0]['faces'][2]['guide']['railLength'] = 450
        with pytest.raises(ValidationError):
            Scene.model_validate(invalid)


@pytest.mark.parametrize('bad', [
    {'railFamily':'ball','faceFixing':'cam'},
    {'railFamily':'concealed','opening':'push','faceFixing':'cam','railLength':600},
    {'railFamily':'concealed','opening':'invalid'},
    {'railFamily':'ball','railLength':320},
])
def test_bad_runner_types(bad):
    with pytest.raises(ValidationError):
        WoodenDrawerGuide.model_validate(bad)
