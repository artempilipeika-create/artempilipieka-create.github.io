import os
import subprocess

from backend.v2.three_d_api import Scene, normalized_project_scene
from backend.v2.three_d_document import hardware_for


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
    assert len(list(tmp_path.glob('*.json'))) == 19
