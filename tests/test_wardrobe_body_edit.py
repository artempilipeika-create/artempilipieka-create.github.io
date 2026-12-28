"""Read the actual browser-generated panels, anchors and mixed gauges."""
import json
import os
import subprocess

from pydantic import ValidationError
import pytest

from backend.v2.three_d_api import Scene, normalized_project_scene


def test_wardrobe_body_edit(tmp_path):
    target = tmp_path / 'cases.json'
    subprocess.run(['node', '--test', 'tests/webgl/wardrobe-body-edit.test.mjs'],
                   env=dict(os.environ, MF_BODY_OUTPUT=str(target)), check=True)
    records = json.loads(target.read_text(encoding='utf-8'))
    assert len(records) >= 12
    mixed = rear = 0
    with_niches = 0
    for record in records:
        scene = Scene.model_validate(record)
        loaded = normalized_project_scene(Scene.model_validate_json(scene.model_dump_json()).model_dump(mode='json'))
        parts = {p['item_id'].split(':')[-1]: p for p in loaded['items']}
        s = parts['left']['assistant_carcass']['spec']
        if s.get('nicheSplits') and s['nicheSplits'][0].get('postStock'):
            assert s['nicheSplits'][0]['postStock'] == 16
            upright = parts.get('niche-0-0-100-divider', parts['niche-0-0-divider'])
            assert upright['width'] == 16
            upright['z' if upright.get('rotation') in (90, 270) else 'x'] += 2
            with pytest.raises(ValidationError):
                Scene.model_validate(loaded)
        if s.get('backPanels'):
            rear += 1
            assert s['backPanels'] == ['hdf', 'body', 'open']
            assert 'back-section-2' not in parts
            assert parts['back-section-1']['depth'] == s['thickness']
            assert parts['back-section-0']['depth'] == 3
        if s.get('partFits') and s.get('nicheSplits'):
            with_niches += 1
            assert parts['top']['height'] == 25
            assert parts['left']['width'] == (18 if s.get('drawerBanks') else 16)
            assert parts['niche-0-0-100-divider']['width'] == 18
        elif s.get('partFits'):
            mixed += 1
            assert parts['left']['width'] == 16 and parts['right']['width'] == 25
            assert parts['bottom']['height'] == 16 and parts['top']['height'] == 25
            parts['top']['body_variant_id'] = parts['left']['body_variant_id']
            with pytest.raises(ValidationError):
                Scene.model_validate(loaded)
    assert mixed == 4 and rear == 2
    assert with_niches == 2
