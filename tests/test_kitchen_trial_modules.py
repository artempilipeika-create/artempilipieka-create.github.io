"""Production shapes stay reviewable, without relaxing ordinary kitchen saves."""
import json
from pathlib import Path
import subprocess

import pytest
from pydantic import ValidationError

from backend.v2.three_d_api import Scene


def test_workshop_samples_save_round_trip_and_reject_mismatched_parts():
    source = """
    import {sample} from './tests/webgl/kitchen-appliance-sample.mjs';
    import {standardFields,saveKitchen} from './backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
    import {startSample,kitchenSamples,sampleSystems} from './backend/v2/cabinet_assets/planner/kitchen-samples.mjs';
    import {KITCHEN_DRAWER_BOARD} from './backend/v2/cabinet_assets/planner/kitchen-planning.mjs';
    const scenes=[];
    for(const [key,card] of Object.entries(kitchenSamples)){
      for(const system of (key==='microwave'?[undefined]:sampleSystems(key))){
      const {a,scene}=sample();
      const f=startSample(standardFields(a,card.model),key);
      if(key!=='microwave')f.materials.drawer=KITCHEN_DRAWER_BOARD;
      f.sampleSystem=system;
      saveKitchen(a,{fields:f});
      scenes.push(scene());
      }
    }
    console.log(JSON.stringify(scenes));
    """
    raw = subprocess.check_output(['node','--input-type=module','-'], input=source.encode(),
                                  cwd=Path(__file__).resolve().parents[1])
    scenes = json.loads(raw)
    assert len(scenes) == 8
    for scene in scenes:
        parsed = Scene.model_validate(scene)
        assert Scene.model_validate_json(parsed.model_dump_json()) == parsed
        s = scene['items'][0]['assistant_carcass']['spec']
        if s['kitchenSample'] == 'microwave':
            s['shelfLevels'][0][0]['mm'] = 380
        elif s['kitchenSample'] == 'drawer-doors':
            s['drawerBanks'][3]['faces'][0]['guideLength'] = 500
        else:
            s['front']['hinges']['door-left']['article'] = '112595'
        with pytest.raises(ValidationError):
            Scene.model_validate(scene)
