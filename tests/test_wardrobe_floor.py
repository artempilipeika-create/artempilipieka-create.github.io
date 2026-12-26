"""Swing fronts below the bottom. Browser recipe -> saved scene -> station payload."""
import json
import subprocess
from datetime import datetime, timezone

import pytest
from pydantic import ValidationError

from backend.v2.b3d_station import editable_input, project
from backend.v2.constructor_cutlist import item_panels
from backend.v2.constructor_document import render_document
from backend.v2.three_d_api import Scene, normalized_project_scene
from backend.v2.wardrobe_estimate import calculate


@pytest.mark.parametrize('article,gap,front,glass', [
    ('86502', 12, 48, 'reeded-bronze'),
    ('86502', 10, 83, 'reeded-graphite'),
    ('118779', 5, 50, 'reeded'),
])
def test_floor_door_station_and_drilling(article, gap, front, glass):
    toe = '2140253e-7311-4fa8-abdb-2ac6957bc5a0'
    body = '71118e45-0ce3-534b-ad68-db1238304f18'
    feet = dict(article=article, floorGap=gap, front=front, rear=50)
    if article == '86502':
        feet['plinthMaterial'] = toe
    js = """
    import {wardrobeSpec} from './backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
    import {buildCarcass,placeCarcass} from './backend/v2/cabinet_assets/planner/carcass-model.mjs';
    import {frameSetting} from './backend/v2/cabinet_assets/planner/modus-frame.mjs';
    const [feet,glass,body]=JSON.parse(process.argv[1]);
    const setup=frameSetting('MZ 13',null,{finish:'A21',mount:'overlay',glass:[glass]});
    const spec=wardrobeSpec({width:900,height:2200-(feet.article==='118779'?10:100),depth:580,
      thickness:18,sections:1,sectionShelves:[2],back:false,feet,front:{swing:'pair',offset:90,
      hinges:{'door-left':setup,'door-right':setup}}});
    const group_id='20000000-0000-4000-8000-000000000161',position={x:850,z:970,rotation:0,elevation_mm:0};
    const built=buildCarcass(spec,{idPrefix:group_id,bodyMaterialId:body});
    const items=placeCarcass(built,position).map(p=>({...p,assistant_carcass:{spec,group_id,position}}));
    console.log(JSON.stringify({schema_version:2,room:{width:5000,depth:3800,height:2700},items}));
    """
    raw = json.loads(subprocess.check_output(['node','--input-type=module','-e',js,json.dumps([feet,glass,body])]))
    saved = Scene.model_validate_json(Scene.model_validate(raw).model_dump_json())
    scene = normalized_project_scene(saved.model_dump(mode='json'))
    parts = {i['item_id'].split(':')[-1]: i for i in scene['items']}
    face=parts['bottom']['z']+parts['bottom']['depth']/2
    assert parts['bottom']['elevation_mm'] == (10 if article=='118779' else 100)
    for key in ('door-left','door-right'):
        door = parts[key]
        assert door['elevation_mm'] == gap and door['height'] == 2198.5-gap
        pane, = item_panels(door,{})
        assert 'рифлёное' in pane['materialName'] and pane['thickness'] == 4
    if article=='86502':
        plinth = parts['plinth']
        assert plinth['body_variant_id']==toe and plinth['height']==97
        assert plinth['blank_edge_code']=='1111' and plinth['elevation_mm']==0
        assert face-plinth['z']-plinth['depth']/2==front-48
    else:
        assert 'plinth' not in parts
    quote = calculate(scene,include_module_breakdown=True)
    panes = [row for row in quote['groups']['materials']['rows'] if 'рифлёное' in row['name']]
    assert len(panes)==1 and panes[0]['qty']>0
    materials = {body:dict(name='QA body',thickness=18),toe:dict(name='QA plinth',thickness=18)}
    row = dict(scene=scene,project_name='Floor QA',submitted_at=datetime.now(timezone.utc))
    doc = json.loads(render_document(row,materials,editable_b3d=True))
    assert not editable_input(doc)
    rows = json.loads(project(doc))['items']
    frames = [r for r in rows if r.get('modus_frame')]
    assert len(frames)==2 and all(r['modus_frame']['options']['glass']==[glass] for r in frames)
    assert all(r['position']['y']==gap and r['target']['height']==2198.5-gap for r in frames)
    legs = [r for r in rows if r.get('article')==article]
    assert len(legs)==6
    assert max(r['position']['z'] for r in legs)==face-front
    assert all(r['position']['y']==parts['bottom']['elevation_mm'] for r in legs)
    hinges = [r for r in rows if r.get('wardrobe_blum_part')=='hinge']
    assert len(hinges)==10
    assert min(r['position']['y'] for r in hinges)>=parts['bottom']['elevation_mm']+50
    for item in raw['items']:
        item['assistant_carcass']['spec']['feet']['floorGap']=0
    with pytest.raises(ValidationError):
        Scene.model_validate(raw)
