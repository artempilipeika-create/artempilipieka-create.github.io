import os
import subprocess

import pytest
from pydantic import ValidationError

from backend.v2.three_d_api import Scene, normalized_project_scene


def test_facade_links_roundtrip_and_validate(tmp_path):
    subprocess.run(['node', '--test', 'tests/webgl/wardrobe-facade-links.test.mjs'],
                   env=dict(os.environ, MF_FACADE_DIR=str(tmp_path)), check=True)
    for tag in ('shared', 'left', 'right', 'materials', 'grid'):
        scene = Scene.model_validate_json((tmp_path / f'fronts17-{tag}.json').read_bytes())
        data = normalized_project_scene(Scene.model_validate_json(scene.model_dump_json()).model_dump(mode='json'))
        items = {it['item_id'].split(':')[-1]: it for it in data['items']}
        spec = items['left']['assistant_carcass']['spec']
        if tag == 'grid':
            assert len(spec['front']['leafMaterials']) == 4
            assert spec['front']['division']['axisMm'] == 805.5
            spec['front']['division']['axisMm'] = 5
        elif tag == 'materials':
            assert spec['front']['leafMaterials']['door-left'] == items['door-left']['body_variant_id']
            assert items['door-right']['body_variant_id'] != items['door-left']['body_variant_id']
            spec['front']['leafMaterials']['door-lower-right'] = items['door-left']['body_variant_id']
        elif tag == 'shared':
            assert spec['surround']['upper']['sharedFront']
            assert 'mezz-door-left' not in items
            assert items['door-right']['height'] == 2247
            del spec['surround']['upper']['sharedSides']
        else:
            assert spec['front']['coverage']['followLevel'] == 1
            spec['front']['coverage']['high'] -= 1
        with pytest.raises(ValidationError):
            Scene.model_validate(data)
