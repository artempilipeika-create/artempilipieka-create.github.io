"""Validate a real rotated assembly including the nested return and processed support."""
import os
import subprocess

import pytest
from pydantic import ValidationError

from backend.v2.three_d_api import Scene, normalized_project_scene


def test_independent_heights_and_processed_shelf(tmp_path):
    result = tmp_path / 'heights'
    subprocess.run(['node', '--test', 'tests/webgl/wardrobe-post-height.test.mjs'],
                   env=dict(os.environ, MF_HEIGHT_SCENE=str(result)), check=True)
    for kind in ('hinged', 'coupe'):
        model = Scene.model_validate_json(result.with_suffix('.' + kind).read_bytes())
        scene = normalized_project_scene(model.model_dump(mode='json'))
        items = {p['item_id'].split(':')[-1]: p for p in scene['items']}
        cap = items['shelf-niche-0-0-cap-0-top']
        spec = cap['assistant_carcass']['spec']
        row = spec['nicheSplits'][0]
        assert [p['top'] for p in row['postRanges']] == [1082, 1702]
        assert row['branches'][0]['autoEnds'] == ['top']
        assert cap['blank_shelf'] == 'board/confirmat_dowel'
        assert cap['blank_binding']['right_id'] == items['niche-0-0-1-divider']['item_id']
        assert cap['elevation_mm'] == 1100
        assert spec['lighting'] and spec['machining'] and spec['drawerBanks']
        assert bool(spec.get('coupeMS161')) == (kind == 'coupe')
        Scene.model_validate(scene)
        cap['elevation_mm'] += 1
        with pytest.raises(ValidationError):
            Scene.model_validate(scene)
