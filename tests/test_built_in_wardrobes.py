import os
import subprocess

import pytest

from backend.v2.three_d_api import Scene, normalized_project_scene
from backend.v2.three_d_document import hardware_for
from backend.v2.wardrobe_estimate import rod_lengths


def test_built_in_wardrobe_shells_round_trip_and_match_the_wall_schedule(tmp_path):
    subprocess.run(['node', '--test', '--test-concurrency=1', 'tests/webgl/built-in-wardrobes.test.mjs'],
                   env=dict(os.environ, MF_BUILTIN_OUTPUT=str(tmp_path)), check=True)
    for path in sorted(tmp_path.glob('*.json')):
        scene = Scene.model_validate_json(path.read_bytes())
        data = normalized_project_scene(Scene.model_validate_json(scene.model_dump_json()).model_dump(mode='json'))
        parts = {p['item_id'].split(':')[-1]: p for p in data['items']}
        spec = data['items'][0]['assistant_carcass']['spec']
        if path.name.startswith('roof-'):
            assert parts['top']['height'] == 16 and 'builtIn' not in spec
            continue
        removed = set(spec['builtIn']['omit'])
        assert not removed.intersection(parts)
        if path.name.startswith('rail-'):
            rail = [r for p in parts.values() for r in hardware_for(p)[0] if r['article']=='22109']
            assert len(rail)==1 and rail[0]['qty']==1
            from backend.v2.assistant_model import CarcassDesign
            from backend.v2.three_d_document import WARDROBE_RODS
            width = CarcassDesign.model_validate(spec).clear_widths()[spec['rods'][0]['section']]
            assert list(rod_lengths(spec))[0][1] == width-WARDROBE_RODS['22109']['cutAllowance']
            if path.name=='rail-4.json':
                broken=scene.model_dump(mode='json')
                broken['items']=[row for row in broken['items'] if not row['item_id'].endswith(':divider-1')]
                with pytest.raises(ValueError,match='опорная стойка'):
                    Scene.model_validate(broken)
            continue
        for key, part in parts.items():
            rows, note = hardware_for(part)
            if key.startswith('shelf-') and not part.get('blank_binding'):
                assert not rows
                assert 'к стене' in note and '365.5' in note
            if key.startswith('divider-') and {'top', 'bottom'} <= removed:
                assert not rows
            if key in ('top', 'bottom'):
                sides = 2 - len(removed.intersection({'left','right'}))
                assert sum(r['qty'] for r in rows) == sides * 2
    assert len(list(tmp_path.glob('*.json'))) == 25
