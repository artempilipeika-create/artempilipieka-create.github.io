"""Only synthetic local modules. Verify the same machined geometry used by save and lighting quote."""
import json
import subprocess

import pytest

from backend.v2.assistant_model import ROD_CATALOGUE
from backend.v2.three_d_api import Scene
from backend.v2.wardrobe_lighting_kit import project_lighting_kits


@pytest.mark.parametrize('action', ['notch', 'split', 'mezz', 'rod', 'depth'])
def test_shelf_lights_and_rods_survive_save(action, monkeypatch):
    script = """
        import {newWardrobe,wardrobeSpec} from './backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
        import {buildCarcass,placeCarcass,CARCASS_BACK_MATERIAL_ID} from './backend/v2/cabinet_assets/planner/carcass-model.mjs';
        import {lightCrossings,resolveLightCrossing,shelfClearance} from './backend/v2/cabinet_assets/planner/wardrobe-light-crossings.mjs';
        const group_id='20000000-0000-4000-8000-000000000493',position={x:20,z:0,elevation_mm:0,rotation:90};
        const bodyMaterialId='71118e45-0ce3-534b-ad68-db1238304f18';
        const op={system:'lira-1708',anchor:'front',offset:70,face:0,circuit:'g1'};
        const action=process.argv[1];
        let f={...newWardrobe(),sectionShelves:[2],depth:600,lighting:{left:[op]}};
        if(action==='mezz'){
          f.surround={upper:{height:440,divider:false,leaves:2,side:'left',opening:'swing',shelfCounts:[1],
            push:{article:'70787',mount:'auto',support:'auto',heightMm:1050}}};
          f.lighting={'mezz-left':[{...op,niche:'mezz-shelf-0-0'}]};
        }else if(action==='rod'){
          delete f.lighting;
          f.rods=[{id:'one',article:'22109',level:0,section:0,anchor:'bottom',offset:150,floorMm:350,frontMm:240,lockDepth:true}];
        }else{
          const built=buildCarcass(wardrobeSpec(f),{idPrefix:group_id});
          const hits=lightCrossings(built.parts,f.lighting);
          if(action==='depth'){
            f=shelfClearance(f,built,hits).fields;
            f.front={swing:'pair',offset:90,leafGrain:{'door-left':'width','door-right':'length'}};
          }else f=resolveLightCrossing(f,built,hits[0],action,{depth:3});
        }
        const spec=wardrobeSpec(f);
        const built=buildCarcass(spec,{idPrefix:group_id,bodyMaterialId,frontMaterialId:bodyMaterialId,backMaterialId:CARCASS_BACK_MATERIAL_ID});
        console.log(JSON.stringify(placeCarcass(built,position).map(i=>({...i,assistant_carcass:{group_id,name:'QA',spec,position}}))));
    """
    items = json.loads(subprocess.check_output(['node','--input-type=module','-e',script,action]))
    scene = Scene.model_validate(dict(schema_version=2,module_type='blank',width=18,height=2200,depth=600,
                                      room=dict(width=5000,height=3000,depth=3800),items=items))
    parts = Scene.model_validate_json(scene.model_dump_json()).model_dump(mode='json')['items']
    if action=='notch':
        assert sum(len(p.get('blank_cutouts') or []) for p in parts)==2
    if action=='depth':
        assert [p['blank_width_mm'] for p in parts if ':shelf-' in p['item_id']]==[511,511]
        assert [p['blank_grain']['axis'] for p in parts if ':door-' in p['item_id']]==['width','length']
    if action=='rod':
        assert not project_lighting_kits(parts)
        assert parts[0]['assistant_carcass']['spec']['rods'][0]['offset']==332
        # The real catalogue has no illuminated rod today. A compatible future
        # kit must consume the actual tube length and be counted exactly once.
        monkeypatch.setitem(ROD_CATALOGUE['22109'],'lightSystem','aq-4x8')
    [quote] = project_lighting_kits(parts).values()
    assert len(quote['lines'])==(3 if action=='split' else 1)
    assert quote['groups'][0]['watts']>0
    if action=='rod':
        assert quote['lines'][0]['length']==764-ROD_CATALOGUE['22109']['cutAllowance']
