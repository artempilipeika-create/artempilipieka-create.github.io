"""Cross-language checks of a shelf niche containing several independently sized columns."""
import json
import subprocess
import pytest

from backend.v2.three_d_api import Scene
from backend.v2.wardrobe_estimate import rod_lengths


@pytest.mark.parametrize("layout", ["posts", "side", "offset", "top"])
def test_reopen_multi_post_niche(layout):
    script = """
        import {editPartition} from './backend/v2/cabinet_assets/planner/wardrobe-partition.mjs';
        import {newWardrobe,wardrobeSpec} from './backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
        import {installBank} from './backend/v2/cabinet_assets/planner/wardrobe-interior-ui.mjs';
        import {buildCarcass,placeCarcass,CARCASS_BACK_MATERIAL_ID} from './backend/v2/cabinet_assets/planner/carcass-model.mjs';
        const group_id='20000000-0000-4000-8000-000000000193',position={x:20,z:0,elevation_mm:0,rotation:90};
        const bodyMaterialId='71118e45-0ce3-534b-ad68-db1238304f18';
        let f={...newWardrobe(),width:1290,sectionShelves:[2],depth:600};
        const layout=process.argv[1];
        if(layout==='posts'){
          for(const req of [{through:2},{addColumn:0},{addColumn:2}])f=editPartition(f,{section:0,level:0,...req}).fields;
          f.rods=[{id:'oak',article:'22109',anchor:'top',section:0,level:0,column:3,opening:2,offset:180}];
        }else{
          f.width=1190;
          if(layout==='side')f=editPartition(f,{section:0,level:0,through:1}).fields;
          const ui={fields:f,output:{},changed(){}};
          installBank(ui,0,0,null,false,'internal',layout==='side'?{column:1,opening:1,count:2}:{origin:layout,height:400,offset:200});
          if(ui.output.textContent)throw Error(ui.output.textContent);
          f=ui.fields;
        }
        const spec=wardrobeSpec(f);
        const built=buildCarcass(spec,{idPrefix:group_id,bodyMaterialId,frontMaterialId:bodyMaterialId,backMaterialId:CARCASS_BACK_MATERIAL_ID});
        console.log(JSON.stringify(placeCarcass(built,position).map(i=>({...i,assistant_carcass:{group_id,name:'QA',spec,position}}))));
    """
    items=json.loads(subprocess.check_output(['node','--input-type=module','-e',script,layout]))
    scene=Scene.model_validate(dict(schema_version=2,module_type='blank',width=18,height=2200,depth=600,
                                   room=dict(width=5000,height=2700,depth=3800),items=items))
    saved=Scene.model_validate_json(scene.model_dump_json()).model_dump(mode='json')
    parts={p['item_id'].split(':')[-1]:p for p in saved['items']}
    if layout!="posts":
        [bank]=[b for b in parts['left']['assistant_carcass']['spec']['drawerBanks'] if b]
        assert bank['columnOpening']==1 if layout=='side' else bank['height']==400
        return
    assert 'niche-0-0-2-divider' in parts
    assert len([p for p in parts if p.startswith('shelf-niche')])==8
    spec=parts['left']['assistant_carcass']['spec']
    assert len(spec['nicheSplits'][0]['columns'])==4
    [(article,cut,_)]=rod_lengths(spec)
    assert article=='22109' and 250<cut<=300
