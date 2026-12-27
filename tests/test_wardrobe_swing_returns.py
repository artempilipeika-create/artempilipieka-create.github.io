"""Exercise the same questionnaire, saved scene, drilling and purchasing path."""
import json
import subprocess

import pytest

from backend.v2.assistant_model import CarcassDesign
from backend.v2.estimate_drilling import drill_key
from backend.v2.three_d_api import Scene, normalized_project_scene
from backend.v2.three_d_document import hardware_for
from backend.v2.wardrobe_estimate import ratebook


@pytest.mark.parametrize('family', ['ball', 'soft', 'push'])
def test_swing_returns_roundtrip(family):
    script = """
        import {newWardrobe,wardrobeSpec} from './backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
        import {buildCarcass,placeCarcass,CARCASS_BACK_MATERIAL_ID} from './backend/v2/cabinet_assets/planner/carcass-model.mjs';
        const group_id='20000000-0000-4000-8000-000000000161';
        const bodyMaterialId='71118e45-0ce3-534b-ad68-db1238304f18';
        const opening=process.argv[1];
        const bank={kind:'internal',layout:'equal',gap:20,faces:[{height:null},{height:null},{height:null}],
            swingReturn:{left:60,right:60},...(opening==='ball'?{}:{opening,railFamily:'concealed'})};
        const f={...newWardrobe(),width:900,height:1800,depth:600,sectionShelves:[1],clearLayout:true,
          shelfLevels:[[{mode:'floor',mm:680}]],drawerBanks:[bank],front:{swing:'pair',offset:90,hinges:{
          'door-left':{article:'71B7550',manual:true},'door-right':{article:'71B7550',manual:true}}}};
        f.assembly.visibleLeft=true;
        const spec=wardrobeSpec(f),position={x:20,z:0,elevation_mm:0,rotation:90};
        const built=buildCarcass(spec,{idPrefix:group_id,bodyMaterialId,frontMaterialId:bodyMaterialId,backMaterialId:CARCASS_BACK_MATERIAL_ID});
        const items=placeCarcass(built,position).map(i=>({...i,assistant_carcass:{group_id,name:'QA',spec,position}}));
        console.log(JSON.stringify(items));
    """
    items = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', script, family]))
    value = Scene.model_validate(dict(schema_version=2, module_type='blank', width=18, height=1800, depth=600,
                                      room=dict(width=5000, height=2700, depth=3800), items=items))
    scene = normalized_project_scene(value.model_dump(mode='json'))
    by_key = {i['item_id'].split(':')[-1]: i for i in scene['items']}
    assert by_key['drawer-0-0-face']['width'] == 741
    spec = by_key['left']['assistant_carcass']['spec']
    assert spec['drawerBanks'][0]['swingReturn'] == {'left': 60, 'right': 60}
    # Export again from the normalized save, not the pre-save questionnaire.
    export = """
        import {readFileSync} from 'node:fs';
        import {nativeCarcassJoints} from './backend/v2/cabinet_assets/planner/carcass-joints.mjs';
        const items=JSON.parse(readFileSync(0,'utf8'));
        console.log(JSON.stringify(nativeCarcassJoints(items).filter(j=>j.joined_panel_id.includes('-spacer-'))));
    """
    joints = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', export],
                                               input=json.dumps(scene['items']).encode()))
    _, _, drilling = ratebook()
    for side, pairs, bolts in [('left', 4, 4), ('right', 2, 6)]:
        key = 'drawer-0-spacer-' + side
        nose = by_key[key+'-nose']
        assert nose['width'] == 60 and nose['blank_edge_code'] == '1111'
        assert not hardware_for(nose)[0]
        rows, _ = hardware_for(by_key[key])
        post = by_key[key]['item_id']
        fixings = [j for j in joints if j['joined_panel_id'] in (post, nose['item_id'])]
        for kind, prefix, qty in [('cam', 'Эксцентрик', pairs), ('dowel', 'Шкант', pairs),
                                  ('confirmat', 'Конфирмат', bolts)]:
            assert sum(j['joint_part'] == kind for j in fixings) == qty
            assert sum(row['qty'] for row in rows if row['name'].startswith(prefix)) == qty
        assert sum(j['host_blank_id'] == nose['item_id'] and j['joined_panel_id'] == post and
                   j['joint_part'] == 'dowel' for j in fixings) == 2
        assert all(j['joined_panel_id'] == post and j['joint_part'] == 'confirmat'
                   for j in fixings if abs(j['joint_roll_deg']) == 90)
        assert not any(row.get('article') == '12867' for row in rows)
        for row in rows:
            assert drill_key(by_key[key], row, drilling) in drilling
    spec['drawerBanks'][0]['spacerRightMm'] = 40
    with pytest.raises(ValueError, match='планки'):
        CarcassDesign.model_validate(spec)


@pytest.mark.parametrize('mirror', [False, True])
def test_independent_swing_pads_roundtrip_and_cost(mirror):
    script = """
        import {newWardrobe,wardrobeSpec} from './backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
        import {buildCarcass,placeCarcass,CARCASS_BACK_MATERIAL_ID} from './backend/v2/cabinet_assets/planner/carcass-model.mjs';
        const group_id='20000000-0000-4000-8000-000000000162';
        const bodyMaterialId='71118e45-0ce3-534b-ad68-db1238304f18',mirror=process.argv[1]==='1';
        const swingPads={left:'return',leftDepth:485,leftWidth:65,...(mirror?{mirror:true}:{right:'straight',rightDepth:475})};
        const bank={kind:'internal',layout:'equal',gap:30,faces:[{height:null},{height:null},{height:null}],railLength:450,swingPads};
        const f={...newWardrobe(),width:600,height:1800,depth:600,sectionShelves:[1],clearLayout:true,
          shelfLevels:[[{mode:'floor',mm:680}]],drawerBanks:[bank],front:{swing:mirror?'left':'pair',offset:90,hinges:{
          'door-left':{article:'112595',manual:true,lockedAxes:[90]},...(mirror?{}:{'door-right':{article:'112595',manual:true}})}}};
        const spec=wardrobeSpec(f),position={x:20,z:0,elevation_mm:0,rotation:90};
        const built=buildCarcass(spec,{idPrefix:group_id,bodyMaterialId,frontMaterialId:bodyMaterialId,backMaterialId:CARCASS_BACK_MATERIAL_ID});
        const items=placeCarcass(built,position).map(i=>({...i,assistant_carcass:{group_id,name:'QA',spec,position}}));
        console.log(JSON.stringify(items));
    """
    items = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', script, str(int(mirror))]))
    value = Scene.model_validate(dict(schema_version=2, module_type='blank', width=18, height=1800, depth=600,
                                      room=dict(width=5000, height=2700, depth=3800), items=items))
    scene = normalized_project_scene(value.model_dump(mode='json'))
    by_key = {i['item_id'].split(':')[-1]: i for i in scene['items']}
    spec = by_key['left']['assistant_carcass']['spec']
    assert spec['front']['hinges']['door-left']['lockedAxes'] == [90]
    assert spec['drawerBanks'][0]['railLength'] == 450
    assert by_key['drawer-0-0-face']['width'] == 600 - 36 - 65 - (65 if mirror else 18) - 3
    assert by_key['drawer-0-0-side-left']['depth'] == 450
    assert by_key['drawer-0-spacer-left']['depth'] == 485
    assert by_key['drawer-0-spacer-right']['depth'] == (485 if mirror else 475)
    assert ('drawer-0-spacer-right-nose' in by_key) is mirror
    rows, _ = hardware_for(by_key['drawer-0-spacer-right'])
    assert sum(r['qty'] for r in rows if r.get('article') == '12867') == (0 if mirror else 6)
    assert sum(r['qty'] for r in rows if r['name'].startswith('Конфирмат')) == (6 if mirror else 0)
    rows, _ = hardware_for(by_key['drawer-0-0-face'])
    assert any('450 × 45 мм' in r['name'] for r in rows)
    if mirror:
        del spec['drawerBanks'][0]['swingPads']['mirror']
        with pytest.raises(ValueError, match='петель'):
            CarcassDesign.model_validate(spec)
