"""Synthetic mixed-gauge cabinets including manual support reference points."""
import copy
import json
import os
import subprocess

from pydantic import ValidationError
import pytest

from backend.v2.three_d_api import Scene, normalized_project_scene
from backend.v2.assistant_model import CarcassDesign


def test_supports_use_the_host_panel_stock(tmp_path):
    target = tmp_path / 'mixed-supports.json'
    subprocess.run(['node', '--test', 'tests/webgl/wardrobe-support-stock.test.mjs'],
                   env=dict(os.environ, MF_FEET_STOCK=str(target)), check=True)
    records = json.loads(target.read_text(encoding='utf-8'))
    post_rotations = set()
    for record in records:
        scene = Scene.model_validate(record)
        restored = normalized_project_scene(Scene.model_validate_json(scene.model_dump_json()).model_dump(mode='json'))
        parts = {p['item_id'].split(':')[-1]: p for p in restored['items']}
        spec = parts['left']['assistant_carcass']['spec']
        if not spec.get('partFits'):
            assert parts['left']['width'] == parts['right']['width'] == 18
            assert spec['feet']['rear'] == 10
            continue
        assert parts['left']['width'] == 16 and parts['right']['width'] == 25
        if spec['feet'].get('toeRear'):
            post_rotations.add(parts['left']['rotation'])
            assert parts['plinth-rear']['width'] == 1064
            assert spec['feet']['positions']['rf']['x'] == 84
            invalid = copy.deepcopy(spec)
            invalid['feet']['positions']['rf']['x'] = 35
            with pytest.raises(ValidationError):
                CarcassDesign.model_validate(invalid)
            parts['plinth-rear']['width'] -= 2
            with pytest.raises(ValidationError):
                Scene.model_validate(restored)
        elif spec['feet']['article'] == '118779' and 'bottom' not in parts:
            for key, value in [('mr', 27.5), ('mf', 10.5)]:
                invalid = copy.deepcopy(spec)
                invalid['feet'].setdefault('positions', {})[key] = {'z': value}
                with pytest.raises(ValidationError, match='М6.*10 мм'):
                    CarcassDesign.model_validate(invalid)
            invalid = copy.deepcopy(spec)
            invalid['feet'].pop('positions', None)
            invalid['feet']['rear'] = 20
            with pytest.raises(ValidationError, match='М6.*10 мм'):
                CarcassDesign.model_validate(invalid)
        elif spec['feet']['article'] == '118779' and 'bottom' in parts:
            assert parts['bottom']['height'] == 25
            invalid = copy.deepcopy(spec)
            invalid['partFits']['bottom']['stock'] = 16
            with pytest.raises(ValidationError):
                CarcassDesign.model_validate(invalid)
    assert post_rotations == {0, 90, 180, 270}
