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
