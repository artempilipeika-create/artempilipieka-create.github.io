"""Fitted drawer changes must survive an actual scene save and reopen."""
import os
import subprocess

from backend.v2.three_d_api import Scene, normalized_project_scene


def test_drawer_materials_grooves_and_perimeter_roundtrip(tmp_path):
    result = tmp_path / 'drawers.json'
    subprocess.run(['node', '--test', 'tests/webgl/wardrobe-individual-drawers.test.mjs'],
                   env=dict(os.environ, MF_DRAWER_TEST_OUTPUT=str(result)), check=True)
    parsed = Scene.model_validate_json(result.read_bytes())
    scene = normalized_project_scene(Scene.model_validate_json(parsed.model_dump_json()).model_dump(mode='json'))
    by_key = {i['item_id'].split(':')[-1]: i for i in scene['items']}
    bottom = by_key['drawer-0-0-bottom']
    spec = bottom['assistant_carcass']['spec']
    bank = spec['drawerBanks'][0]
    assert bank['perimeter'] == dict(left=3, right=4.5, top=22.5, bottom=3)
    assert bank['faces'][0]['panels']['bottom']['material'] == bottom['body_variant_id']
    assert bank['faces'][0]['floorGroove'] == dict(width=4, depth=6, offset=8)
    assert bottom['blank_width_mm'] == 424
    assert by_key['drawer-0-1-bottom']['blank_width_mm'] == 446
    assert by_key['drawer-0-0-rear']['blank_machining'][0]['edge'] == 'x1'
