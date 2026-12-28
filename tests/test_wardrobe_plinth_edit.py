"""Production scene serialization with real edge codes, a rear board and a row notch."""
from copy import deepcopy
import os
import subprocess

from pydantic import ValidationError
import pytest

from backend.v2.three_d_api import Scene, normalized_project_scene


def test_plinth_clearance_and_returns(tmp_path):
    target = tmp_path / 'toe.json'
    subprocess.run(['node', '--test', 'tests/webgl/wardrobe-plinth-edit.test.mjs'],
                   env=dict(os.environ, MF_TOE_TEST_OUTPUT=str(target)), check=True)
    parsed = Scene.model_validate_json(target.read_bytes())
    grouped = Scene.model_validate_json(target.with_suffix('.json.row').read_bytes())
    assert sorted(p.width for p in grouped.items if p.item_id.endswith(':plinth')) == [982,1982]
    assert sum(bool(p.blank_plinth_notch) for p in grouped.items)==4
    scene = normalized_project_scene(Scene.model_validate_json(parsed.model_dump_json()).model_dump(mode='json'))
    by_key = {i['item_id'].split(':')[-1]: i for i in scene['items']}
    assert by_key['plinth-rear']['height']==92
    assert by_key['plinth-return-left']['depth']==542.5
    for key in ('plinth-rear', 'plinth-return-left', 'plinth-return-right'):
        wrong=deepcopy(scene)
        next(p for p in wrong['items'] if p['item_id'].endswith(':'+key))['x']+=1
        with pytest.raises(ValidationError):
            Scene.model_validate(wrong)
    for changes in ({'toeGap': 2}, {'toeGap': 18}, {'toeRear': None}, {'rear': 30}, {'toeSkipFront': True}):
        wrong=deepcopy(scene)
        for it in wrong['items']:
            it['assistant_carcass']['spec']['feet'].update(changes)
        with pytest.raises(ValidationError):
            Scene.model_validate(wrong)
