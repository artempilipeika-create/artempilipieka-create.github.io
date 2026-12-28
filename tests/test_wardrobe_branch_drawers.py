"""Persist the actual drawing and rail placements of a converted branch."""
import os
import subprocess

import pytest

from backend.v2.three_d_api import Scene, normalized_project_scene


def test_branch_bank_roundtrip(tmp_path):
    result = tmp_path / 'branch-bank.json'
    subprocess.run(['node', '--test', '--test-concurrency=1', 'tests/webgl/wardrobe-branch-drawers.test.mjs'],
                   env=dict(os.environ, MF_BRANCH_BANK=str(result)), check=True)
    parsed = Scene.model_validate_json(result.read_bytes())
    scene = normalized_project_scene(Scene.model_validate_json(parsed.model_dump_json()).model_dump(mode='json'))
    by_key = {i['item_id'].split(':')[-1]: i for i in scene['items']}
    bank = by_key['drawer-0-0-side-left']['assistant_carcass']['spec']['drawerBanks'][0]
    assert (bank['bottomOffset'], bank['height']) == (458, 440)
    assert by_key['niche-0-0-divider']['height'] == 1030
    assert by_key['shelf-niche-0-0-cap-0-bottom']['blank_shelf'] == 'board/cam_dowel'
    by_key['shelf-niche-0-0-cap-0-bottom']['blank_shelf'] = 'board/confirmat'
    with pytest.raises(ValueError, match='Крепёж опорной полки'):
        Scene.model_validate(scene)
    mixed = Scene.model_validate_json((tmp_path / 'branch-bank.json.gaps').read_bytes())
    scene = normalized_project_scene(mixed.model_dump(mode='json'))
    by_key = {i['item_id'].split(':')[-1]: i for i in scene['items']}
    zone = by_key['top']['assistant_carcass']['spec']['nicheSplits'][0]
    assert zone['columnLocks'] == [0, 1]
    assert zone['postRanges'][0]['aboveGaps'] == [133, 197]
    assert by_key['shelf-niche-0-0-cap-0-top-0']['elevation_mm'] == 1657
    assert by_key['shelf-niche-0-0-cap-0-bottom-0']['elevation_mm'] == 208
