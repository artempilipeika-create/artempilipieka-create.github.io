import os
import subprocess

from backend.v2.three_d_api import Scene, normalized_project_scene
from backend.v2.three_d_document import hardware_for


def test_mezzanine_options_survive_scene_roundtrip(tmp_path):
    subprocess.run(['node', '--test', '--test-name-pattern=Editable mezzanine', 'tests/webgl/wardrobe-surround.test.mjs'],
                   env=dict(os.environ, MF_UPPER_TEST_OUTPUT=str(tmp_path)), check=True)
    for kind in ('shared', 'lift', 'separate', 'open'):
        scene = Scene.model_validate_json((tmp_path / (kind + '.json')).read_bytes())
        data = normalized_project_scene(Scene.model_validate_json(scene.model_dump_json()).model_dump(mode='json'))
        items = {it['item_id'].split(':')[-1]: it for it in data['items']}
        upper = items['left']['assistant_carcass']['spec']['surround']['upper']
        assert items['mezz-bottom']['elevation_mm'] == items['top']['elevation_mm'] + 18
        assert ('mezz-left' in items) == (kind == 'separate')
        assert upper['shelfCounts'][0] >= 1
        assert items['mezz-shelf-0-0']['blank_binding']['mounting'] == 'sekura-95388'
        assert items['trim-left-return']['depth'] == 135
        if upper.get('sharedSides'):
            for key in ('mezz-bottom', 'mezz-top'):
                assert hardware_for(items[key])[0]
        if kind == 'shared':
            assert hardware_for(items['mezz-divider-own-0'])[0]
