"""Fitted drawers in three adjacent columns under individual shelves."""
import os
import subprocess

from backend.v2.three_d_api import Scene, normalized_project_scene


def test_additional_column_roundtrip(tmp_path):
    result = tmp_path / 'more-columns.json'
    subprocess.run(['node', '--test', '--test-concurrency=1', 'tests/webgl/wardrobe-more-columns.test.mjs'],
                   env=dict(os.environ, MF_MULTI_SCENE=str(result)), check=True)
    parsed = Scene.model_validate_json(result.read_bytes())
    scene = normalized_project_scene(Scene.model_validate_json(parsed.model_dump_json()).model_dump(mode='json'))
    by_key = {i['item_id'].split(':')[-1]: i for i in scene['items']}
    banks = by_key['drawer-88-0-side-left']['assistant_carcass']['spec']['drawerBanks']
    assert [banks[i]['height'] for i in (0, 33, 88)] == [440, 480, 530]
