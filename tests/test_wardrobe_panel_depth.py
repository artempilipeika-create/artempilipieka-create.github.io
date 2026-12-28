"""One local, synthetic cabinet with individual depths saved at a quarter turn."""
import os
import subprocess

from backend.v2.three_d_api import Scene, normalized_project_scene


def test_individual_panel_depth_and_bindings_roundtrip(tmp_path):
    result = tmp_path / 'individual.json'
    subprocess.run(['node', '--test', 'tests/webgl/wardrobe-panel-depth.test.mjs'],
                   env=dict(os.environ, MF_DEPTH_TEST_OUTPUT=str(result)), check=True)
    parsed = Scene.model_validate_json(result.read_bytes())
    scene = normalized_project_scene(Scene.model_validate_json(parsed.model_dump_json()).model_dump(mode='json'))
    by_key = {i['item_id'].split(':')[-1]: i for i in scene['items']}
    left = by_key['left']
    spec = left['assistant_carcass']['spec']
    assert spec['partFits']['shelf-0-0']['offset'] == 21
    assert left['body_variant_id'] == spec['partFits']['left']['material']
    assert left['blank_grain']['axis'] == 'width'
    assert by_key['top']['depth'] == left['depth'] == 540
    assert by_key['shelf-0-0']['depth'] == 410
    assert by_key['shelf-1-0']['depth'] == by_key['divider-0']['depth'] == 480
