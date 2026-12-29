"""Transferring drawer assemblies must also work in saved scenes."""
import json
import subprocess

from backend.v2.three_d_api import Scene


def test_drawer_move_column_lift_and_custom_width_roundtrip():
    script = """
        import {liftBank, relocateBank} from './backend/v2/cabinet_assets/planner/wardrobe-bank-move.mjs';
        import {reshapeDrawerBand} from './backend/v2/cabinet_assets/planner/wardrobe-interior-ui.mjs';
        import {newWardrobe,wardrobeSpec} from './backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
        import {buildCarcass,placeCarcass,CARCASS_BACK_MATERIAL_ID} from './backend/v2/cabinet_assets/planner/carcass-model.mjs';
        const group_id='20000000-0000-4000-8000-000000000193',position={x:20,z:0,elevation_mm:0,rotation:90};
        const bodyMaterialId='71118e45-0ce3-534b-ad68-db1238304f18';
        const bank={kind:'internal',layout:'equal',gap:30,swingPads:{},railLength:400,
          faces:[{height:null,box:{height:110}},{height:null}]};
        const f={...newWardrobe(),width:1700,height:2100,depth:600,sections:2,sectionShelves:[2,1],clearLayout:true,
          drawerBanks:[bank],nicheSplits:[{kind:'shelves',section:1,level:0,
          columns:[{gaps:[440,null]},{gaps:[480,null]}]}]};
        const scenes=[liftBank(f,0,120),relocateBank(f,0,{section:1,level:0,column:1,opening:1}),
          reshapeDrawerBand(f,{section:0,level:0,column:0,index:1,mode:'pair',leftWidth:370})].map(({fields})=>{
          const spec=wardrobeSpec(fields);
          const built=buildCarcass(spec,{idPrefix:group_id,bodyMaterialId,frontMaterialId:bodyMaterialId,backMaterialId:CARCASS_BACK_MATERIAL_ID});
          return placeCarcass(built,position).map(i=>({...i,assistant_carcass:{group_id,name:'QA',spec,position}}));
        });
        console.log(JSON.stringify(scenes));
    """
    scenes = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', script]))
    for slot, items in zip([3, 34, 36], scenes, strict=True):
        scene = Scene.model_validate(dict(schema_version=2, module_type='blank', width=18, height=2100, depth=600,
                                          room=dict(width=5000, height=2700, depth=3800), items=items))
        saved = Scene.model_validate_json(scene.model_dump_json()).model_dump(mode='json')
        parts = {p['item_id'].split(':')[-1]: p for p in saved['items']}
        spec = parts[f'drawer-{slot}-0-face']['assistant_carcass']['spec']
        assert spec['drawerBanks'][slot]['railLength'] == 400
        if slot == 34:
            assert spec['drawerBanks'][slot]['columnOpening'] == 1
        if slot == 36:
            assert next(z for z in spec['nicheSplits'] if z['section'] == 0)['leftWidth'] == 370


def test_column_banks_keep_separate_dimensions_fixings_and_guides():
    from copy import deepcopy

    import pytest
    from pydantic import ValidationError

    from backend.v2.three_d_document import hardware_for

    script = """
        import {buildCarcass,placeCarcass,CARCASS_BACK_MATERIAL_ID} from './backend/v2/cabinet_assets/planner/carcass-model.mjs';
        import {newWardrobe,wardrobeSpec} from './backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
        import {installBank} from './backend/v2/cabinet_assets/planner/wardrobe-interior-ui.mjs';
        import {msDefault} from './backend/v2/cabinet_assets/planner/modus-ms161.mjs';
        import {openingSlot} from './backend/v2/cabinet_assets/planner/wardrobe-layout.mjs';
        function example(coupe=false){
         const f={...newWardrobe(),width:1036,height:2200,depth:600,sections:1,sectionShelves:[0],clearLayout:true,
         nicheSplits:[{kind:'shelves',section:0,level:0,leftWidth:300,columns:[{gaps:[440,460,null]},{gaps:[480,null]}]}]};
         if(coupe)f.coupeMS161=msDefault();
         return {fields:f,output:{},changed(){},sourceKeys:new Map()};
        }
        function add(ui,opening,column=0,count=1){
         ui.output.textContent='';
         installBank(ui,0,0,null,false,'internal',{count,column,opening});
         if(ui.output.textContent)throw Error(ui.output.textContent);
         const slot=openingSlot(ui.fields,0,0,column,opening);
         return ui.fields.drawerBanks[slot];
        }
        function stacked(coupe=false){
         const ui=example(coupe);
         ui.fields.partFits={'shelf-niche-0-0-0-0':{shelfFixing:'confirmat_dowel'},'shelf-niche-0-0-0-1':{shelfFixing:'cam_dowel'}};
         const lower=add(ui,0);
         lower.railLength=350;lower.gap=23;
         const upper=add(ui,1,0,2);
         upper.railLength=400;
         return ui;
        }
        const group_id='20000000-0000-4000-8000-000000000193',position={x:20,z:0,elevation_mm:0,rotation:90};
        const bodyMaterialId='71118e45-0ce3-534b-ad68-db1238304f18';
        import {widenSheetRow} from './backend/v2/cabinet_assets/planner/wardrobe-sheet-model.mjs';
        const ui=example();
        ui.fields.nicheSplits[0].columns[1].gaps=[null];
        add(ui,0).railLength=350;
        add(ui,1).railLength=400;
        const wide=widenSheetRow(ui.fields,880,0,1,new Map());
        const scenes=[stacked().fields,stacked(true).fields,wide.fields].map(fields=>{
          const spec=wardrobeSpec(fields);
          const built=buildCarcass(spec,{idPrefix:group_id,bodyMaterialId,frontMaterialId:bodyMaterialId,backMaterialId:CARCASS_BACK_MATERIAL_ID});
          return placeCarcass(built,position).map(i=>({...i,assistant_carcass:{group_id,name:'QA',spec,position}}));
        });
        console.log(JSON.stringify(scenes));
    """
    for items in json.loads(subprocess.check_output(['node', '--input-type=module', '-e', script])):
        scene = Scene.model_validate(dict(schema_version=2, module_type='blank', width=18, height=2200, depth=600,
                                          room=dict(width=5000, height=2700, depth=3800), items=items))
        saved = Scene.model_validate_json(scene.model_dump_json()).model_dump(mode='json', exclude_none=True)
        parts = {p['item_id'].split(':')[-1]: p for p in saved['items']}
        assert len(parts) == len(saved['items'])
        if 'drawer-3-0-face' in parts:
            wide = parts['drawer-3-0-face']['assistant_carcass']['spec']
            assert wide['drawerReturns'][0]['origin'] == 880
            assert wide['drawerBanks'][0]['columnOpening'] == 0
            assert wide['drawerBanks'][0]['railLength'] == 350
            assert wide['drawerBanks'][3]['railLength'] == 400
            continue
        spec = parts['drawer-880-1-face']['assistant_carcass']['spec']
        lower, upper = [b for b in spec['drawerBanks'] if b]
        assert [lower['height'], upper['height']] == [440, 460]
        assert [lower['railLength'], upper['railLength']] == [350, 400]
        assert [lower['coverFixing'], upper['coverFixing']] == ['confirmat_dowel', 'cam_dowel']
        assert [lower['columnOpening'], upper['columnOpening']] == [0, 1]
        assert 'drawer-0-0-face' in parts
        assert 'drawer-880-0-face' in parts
        hardware = [row['name'] for item in parts.values() for row in hardware_for(item)[0]]
        for length, count in [(350, 1), (400, 2)]:
            assert sum('Направляющие' in name and str(length) in name for name in hardware) == count
        invalid = deepcopy(scene.items[0].assistant_carcass.spec.model_dump())
        invalid['drawerBanks'][880]['columnOpening'] = 0
        with pytest.raises(ValidationError, match='В этом проёме'):
            type(scene.items[0].assistant_carcass.spec).model_validate(invalid)
