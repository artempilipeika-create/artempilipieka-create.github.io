"""Only an explicitly chosen ball drawer can use a thinner back."""
import os
import subprocess

from pydantic import ValidationError
import pytest

from backend.v2.three_d_api import Scene, normalized_project_scene


def test_box_materials_and_floor_can_be_reopened(tmp_path):
    result = tmp_path / 'fitted-box.json'
    subprocess.run(['node', '--test', '--test-concurrency=1', 'tests/webgl/wardrobe-box-stocks.test.mjs'],
                   env=dict(os.environ, MF_BOX_STOCK_SCENE=str(result), MF_BOX_THIN_SCENE=str(tmp_path/'thin.json')), check=True)
    mixed = Scene.model_validate_json((tmp_path/'thin.json').read_bytes())
    reopened = normalized_project_scene(Scene.model_validate_json(mixed.model_dump_json()).model_dump(mode='json'))
    subset = {it['item_id'].split(':')[-1]: it for it in reopened['items']}
    panel = subset['drawer-0-0-front']
    floor = subset['drawer-0-0-bottom']
    assert panel['blank_thickness_mm'] == subset['drawer-0-0-side-left']['blank_thickness_mm'] == 16
    assert floor['blank_thickness_mm'] == 4 and floor['blank_width_mm'] == 428
    floor['body_variant_id'] = panel['body_variant_id']
    with pytest.raises(ValidationError, match='ХДФ 4'):
        Scene.model_validate(reopened)
    parsed = Scene.model_validate_json(result.read_bytes())
    scene = normalized_project_scene(Scene.model_validate_json(parsed.model_dump_json()).model_dump(mode='json'))
    by_key = {i['item_id'].split(':')[-1]: i for i in scene['items']}
    rear = by_key['drawer-0-0-rear']
    face = rear['assistant_carcass']['spec']['drawerBanks'][0]['faces'][0]
    assert face['rearStock'] == rear['blank_thickness_mm'] == 16
    assert face['panels']['rear']['material'] == rear['body_variant_id']
    assert by_key['drawer-0-0-bottom']['blank_width_mm'] == 426
    assert by_key['drawer-0-1-rear']['blank_thickness_mm'] == 18
    assert face['panels']['side-right']['material'] == by_key['drawer-0-0-side-right']['body_variant_id']
    rear['body_variant_id'] = face['panels']['sides']['material']
    with pytest.raises(ValidationError, match='задней стенки'):
        Scene.model_validate(scene)
    rear['body_variant_id'] = face['panels']['rear']['material']
    face['floorGroove']['depth'] = 16
    with pytest.raises(ValidationError, match='Глубина паза'):
        Scene.model_validate(scene)
