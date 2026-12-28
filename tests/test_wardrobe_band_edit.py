"""Verify that the real new shelf/post layout survives scene persistence."""
import json
import subprocess

import pytest

from backend.v2.three_d_api import Scene
from backend.v2.assistant_model import CarcassDesign


def test_single_drawer_band_splits_and_spans_roundtrip():
    script = """
        import {reshapeDrawerBand} from './backend/v2/cabinet_assets/planner/wardrobe-interior-ui.mjs';
        import {newWardrobe,wardrobeSpec} from './backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
        import {buildCarcass,placeCarcass,CARCASS_BACK_MATERIAL_ID} from './backend/v2/cabinet_assets/planner/carcass-model.mjs';
        const group_id='20000000-0000-4000-8000-000000000193',position={x:20,z:0,elevation_mm:0,rotation:90};
        const bodyMaterialId='71118e45-0ce3-534b-ad68-db1238304f18';
        const bank=()=>({kind:'internal',layout:'equal',gap:30,faces:[{height:null},{height:null},{height:null}]});
        const f={...newWardrobe(),sectionShelves:[1],height:2000,width:900,depth:600,drawerBanks:[bank()],clearLayout:true,
          shelfLevels:[[{mode:'floor',mm:780}]],nicheSplits:[{kind:'drawers',section:0,level:0,edge:'open'}]};
        f.drawerBanks[33]=bank();
        const edit=(fields,mode,level,index)=>reshapeDrawerBand(fields,{section:0,level,index,column:0,mode}).fields;
        const full=edit(f,'wide',0,1);
        const scenes=['wide','pair','left','right'].map(mode=>{
          const spec=wardrobeSpec(mode==='wide'?full:edit(full,mode,1,0));
          const built=buildCarcass(spec,{idPrefix:group_id,bodyMaterialId,frontMaterialId:bodyMaterialId,backMaterialId:CARCASS_BACK_MATERIAL_ID});
          return placeCarcass(built,position).map(i=>({...i,assistant_carcass:{group_id,name:'QA',spec,position}}));
        });
        console.log(JSON.stringify(scenes));
    """
    scenes=json.loads(subprocess.check_output(['node','--input-type=module','-e',script]))
    for mode,items in zip(('wide','pair','left','right'),scenes):
        scene=Scene.model_validate(dict(schema_version=2,module_type='blank',width=18,height=2000,depth=600,
                                       room=dict(width=5000,height=2700,depth=3800),items=items))
        saved=Scene.model_validate_json(scene.model_dump_json()).model_dump(mode='json')
        parts={p['item_id'].split(':')[-1]:p for p in saved['items']}
        assert ('niche-0-1-divider' in parts)==(mode!='wide')
        assert ('drawer-3-0-face' in parts)==(mode!='right')
        assert ('drawer-36-0-face' in parts)==(mode in ('pair','right'))
        assert 'niche-0-0-divider' in parts and 'niche-0-2-divider' in parts
        if mode in ('left','right'):
            spec=parts['left']['assistant_carcass']['spec']
            middle=next(z for z in spec['nicheSplits'] if z['level']==1)
            assert middle.pop('emptySide')==('right' if mode=='left' else 'left')
            with pytest.raises(ValueError,match='два блока'):
                CarcassDesign.model_validate(spec)
