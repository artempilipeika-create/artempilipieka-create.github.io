"""Save and reopen the same parametric parts as the client."""
import json
import subprocess
from copy import deepcopy
from pathlib import Path

import pytest
from pydantic import ValidationError

from backend.v2.three_d_api import Scene


@pytest.fixture(scope="module")
def layouts():
    js = """
        import {setup} from './tests/webgl/hood-sample.mjs';
        import {routeDraft} from './backend/v2/cabinet_assets/planner/hood-project.mjs';
        const scenes=[];
        for (const [y,target,cover] of [[2600,'slot','box'],[2250,'slot','horizon'],[2200,'','box']]){
          const {a,owner}=setup({y});
          const {items}=routeDraft(a,owner,{target,cover});
          scenes.push({schema_version:2,items,room:a.room});
        }
        process.stdout.write(JSON.stringify(scenes));
    """
    return json.loads(subprocess.check_output(
        ['node','--input-type=module','-e',js],cwd=Path(__file__).parents[1],timeout=40))


def test_save_ducts(layouts):
    for raw in layouts:
        saved = Scene.model_validate(raw)
        assert Scene.model_validate_json(saved.model_dump_json()) == saved
        assert any(p.blank_vent for p in saved.items)
        assert any(p.assistant_carcass.spec.kitchenHood for p in saved.items)
        assert all(p.blank_vent.diameter == 160 for p in saved.items if p.blank_vent)


def test_wrong_hole_is_rejected(layouts):
    raw = deepcopy(layouts[0])
    part = next(p for p in raw['items'] if p.get('blank_vent'))
    part['blank_vent']['u'] = 1
    with pytest.raises(ValidationError,match='воздуховод'):
        Scene.model_validate(raw)
