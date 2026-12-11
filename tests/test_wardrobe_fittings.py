import json
import subprocess
from io import BytesIO
from pathlib import Path

import pytest
from pydantic import ValidationError
from pypdf import PdfReader
from backend.v2.assistant_model import CarcassDesign
from backend.v2.three_d_document import hardware_for, render

SPEC = dict(recipe='shelves',width=600,height=2200,depth=580,thickness=18,shelves=0,sections=1,
            sectionShelves=[0],back=True,elevation=0,shelfSetback=1,shelfGap=0,
            edgeThickness=1,edgePolicy='front',clearLayout=True)


def test_saved_fittings_purchase_the_correct_stock_holders_and_door_parts():
    fame=dict(id='rail',variant='113749-side',section=0,level=0,offset=100)
    design=CarcassDesign(**SPEC,fittings=[fame],front=dict(swing='right',offset=90,autoHinges=True),
                         doorFittings={'door-right':dict(variant='83332',quantity=2)}).model_dump()
    assert design['fittings']==[fame]
    def purchase(key):
        rows,_=hardware_for(dict(module_type='blank',item_id='qa:'+key,assistant_carcass=dict(group_id='qa',spec=design)))
        return {r['article']:r['qty'] for r in rows if r.get('article') in ('113749','113741','83332','113748','113740')}
    assert purchase('top')=={'113749':1,'113741':2}
    assert purchase('door-right')=={'83332':2}
    assert purchase('left')=={}
    for bad in [dict(fame,variant='unknown'),dict(fame,variant='111049'),dict(fame,level=1),
                dict(fame,variant='123795'),dict(fame,column=1,opening=0)]:
        with pytest.raises(ValidationError):
            CarcassDesign(**SPEC,fittings=[bad])
    with pytest.raises(ValidationError):
        CarcassDesign(**SPEC,doorFittings={'door-left':dict(variant='111049',quantity=1)})


def test_specification_counts_extra_plinth_foot_and_screws_only_for_a_joined_corner():
    script = """
        import {StateAdapter} from './backend/v2/cabinet_assets/planner/state-adapter.mjs';
        import {kitchenFields, kitchenSpec} from './backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
        import {standardFields, saveKitchen} from './backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
        import {selectedCarcass} from './backend/v2/cabinet_assets/planner/assistant-model.mjs';
        import {surroundLayout} from './backend/v2/cabinet_assets/planner/wardrobe-surround.mjs';
        import {splitPlinths} from './backend/v2/cabinet_assets/planner/wardrobe-plinth-runs.mjs';

        const state = {room:{width:5000,depth:3600,height:2700,setup_complete:true},items:[]};
        const adapter = new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,material:()=>null,
          selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
          select:id=>{state.selected_item_id=id;},refresh(){},status(){}});
        const stock = (id, patch) => ({...standardFields(adapter,id), handle:'92253',
          offsets:{profile:.5,surface:20,plinth:80},swing:'right',...patch});
        const fields = stock('base-corner', {width:800});
        const corner = saveKitchen(adapter,{fields,
          rowPosition:{x:908.5,z:-1193+surroundLayout(kitchenSpec(fields)).centerZ,rotation:0,elevation_mm:0}});
        adapter.select(corner+':left');
        const current = selectedCarcass(adapter);
        saveKitchen(adapter,{current,fields:kitchenFields('base-corner',current.metadata.spec),
          returnFields:stock('base-swing',{width:600,depth:300,worktopDepth:400,rearGap:12})});
        const originalBoards = splitPlinths(state.items);
        const isolated = originalBoards.filter(it=>it.assistant_carcass?.group_id===corner);
        const hidden = originalBoards.filter(it=>it.item_id!==corner+':plinth');
        console.log(JSON.stringify({joined:{...state,items:originalBoards},
          isolated:{...state,items:isolated},hidden:{...state,items:hidden}}));
    """
    root = Path(__file__).resolve().parents[1]
    scenes = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', script], cwd=root))
    for key, legs, screws in [('joined', 5, 20), ('isolated', 4, 16), ('hidden', 4, 16)]:
        pdf = render('Угловая кухня', scenes[key], {})
        text = '\n'.join(page.extract_text() for page in PdfReader(BytesIO(pdf)).pages)
        assert f'\n86502\n{legs}\n' in text
        assert f'\n29164\n{screws}\n' in text
        if key != 'joined':
            assert '\n86502\n5\n' not in text
            assert '\n29164\n20\n' not in text
