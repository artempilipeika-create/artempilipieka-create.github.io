"""Cross-check the saved wardrobe, specification, costing and BAZIS payload."""
from datetime import datetime, timezone
import json
import subprocess

from pydantic import ValidationError
import pytest

from backend.v2.b3d_station import editable_input, project
from backend.v2.constructor_cutlist import item_panels
from backend.v2.constructor_document import render_document
from backend.v2.modus_frames import FRAMES
from backend.v2.three_d_api import Scene
from backend.v2.three_d_document import module_contents, module_materials
from backend.v2.wardrobe_estimate import calculate


def example(mode):
    source = """
import {newWardrobe,wardrobeSpec} from './backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass,placeCarcass} from './backend/v2/cabinet_assets/planner/carcass-model.mjs';

const scene={schema_version:2,room:{width:3600,depth:3300,height:2400,setup_complete:true},items:[]};
import {frameSetting} from './backend/v2/cabinet_assets/planner/modus-frame.mjs';
const glass=true;
const covered=process.argv[1]==='closed';
const card=process.argv[1]==='card';
const frame=()=>frameSetting('MF 60',undefined,{glass:[card?'fluted-graphite':'fluted'],mount:'overlay',finish:'A25'});
const spec=wardrobeSpec({...newWardrobe(),width:1000,overallWidth:1000,overallHeight:2000,depth:glass?573.5:579,
  feet:{article:'86502',front:80,rear:60,...(covered?{floorGapMm:10}:{})},
  sections:2,sectionShelves:[5,2],clearLayout:true,
  front:{swing:'pair',offset:90,...(card?{mf60GapMm:2,mf60Light:70}:{}),...(glass?{hinges:{'door-left':frame(),'door-right':frame()}}:{})}});
const group_id='ebd98a20-11cb-4a2d-b06f-2ae52719f782',position={x:0,z:-1200,rotation:0,elevation_mm:0};
const built=buildCarcass(spec,{idPrefix:group_id});
scene.items=placeCarcass(built,position).map(p=>({...p,assistant_carcass:{spec,group_id,position}}));
console.log(JSON.stringify(scene));
"""
    data = json.loads(subprocess.check_output(['node','--input-type=module','-e',source,mode]))
    materials = {}
    for it in data['items']:
        if not it.get('blank_front_frame') and it['blank_thickness_mm'] != 4:
            t = it['blank_thickness_mm']
            mid = f'188922f2-7f38-47cc-a025-3a8b4618be{t:02}'
            it['body_variant_id'] = mid
            materials[mid] = dict(thickness=t, name=f'QA board {t}')
    return data, materials


@pytest.mark.parametrize('mode,height,bottom', [('open',1897,101.5),('closed',1988.5,10)])
def test_fluted_export(mode,height,bottom):
    data,materials = example(mode)
    saved = Scene.model_validate(data).model_dump_json(exclude_unset=True)
    scene = Scene.model_validate_json(saved).model_dump(mode='json',exclude_unset=True)
    doors = [it for it in scene['items'] if it.get('blank_front_frame')]
    assert len(doors)==2
    for it in doors:
        assert (it['height'],it['width'],it['elevation_mm'])==(height,497,bottom)
        pane, = item_panels(it,{})
        assert (pane['length'],pane['width'],pane['thickness'])==(height-6,431,4)
        assert 'Moru' in str(module_materials(it,None,None))
        note=module_contents(it)
        assert f'{bottom:g} мм' in note and 'Взвешивание не выполнено' in note
        assert ('10,90 кг' if mode=='closed' else '10,41 кг') in note
    spec=doors[0]['assistant_carcass']['spec']
    assert not spec['front'].get('leafWeights')
    key=doors[0]['item_id'].split(':')[-1]
    measured=dict(width=497,height=height,kg=12,finish='A25',glass='fluted',
                  article=spec['front']['hinges'][key]['article'])
    spec['front']['leafWeights']={key:measured}
    assert 'По взвешиванию 12,00 кг' in module_contents(doors[0])
    measured['height']-=1
    assert 'Взвешивание не выполнено' in module_contents(doors[0])
    del spec['front']['leafWeights']
    cost = calculate(scene)
    rates = {r['article']:r['qty'] for r in cost['groups']['hardware']['rows']}
    assert rates['MF 60 3.5x30']==12
    assert rates['MF 62']==pytest.approx(2*(height-13.6)/1000)
    assert '175H3100-ONS' not in rates
    price, = [r for r in cost['groups']['materials']['rows'] if 'Moru' in r['name']]
    assert price['qty']==pytest.approx(2*431*(height-6)/1e6)
    assert not cost['complete']
    row = dict(scene=scene,project_name='QA',submitted_at=datetime.now(timezone.utc))
    doc = json.loads(render_document(row,materials,editable_b3d=True))
    warnings = doc['b3d_warnings']
    assert len(warnings)==1 and 'MF 62' in warnings[0]
    assert editable_input(doc)==warnings
    batch = json.loads(project(doc))['items']
    metal = [p for p in batch if p.get('modus_frame')]
    assert len(metal)==2
    assert all(part['blank']['size_step_mm']==.5 for part in batch
               if part.get('blank') and part['blank']['width']%1)
    for part in metal:
        assert part['source_sha256']==FRAMES['MF 60']['sha']
        info=part['frame_review']
        assert info['hinges'] is info['drilling'] is info['weighed_kg'] is None
        assert info['glass_mm']['height']==height-6
        assert info['glass_mm']['relief']=='vertical'
        assert info['glass_kg']==pytest.approx(431*(height-6)*.00001)
        assert not any(it.get('joined_panel_id')==part['blank_item_id'] for it in batch)
    for it in data['items']:
        it['assistant_carcass']['spec']['feet']['floorGapMm']=15
    with pytest.raises(ValidationError):
        Scene.model_validate(data)


def test_mf60_card_and_scoped_quote():
    scene, materials=example('card')
    frames=[i for i in scene['items'] if i.get('blank_front_frame')]
    assert [(i['width'],i['height']) for i in frames]==[(496,1896)]*2
    article=frames[0]['assistant_carcass']['spec']['front']['hinges']['door-left']['article']
    rates={'glass':224,'MF 60':10,'MF 61':24,'MF 62':34,'screw':.12,'seal':8,
           'hinges':30,'processing':9,'assembly':23}
    for item in scene['items']:
        item['assistant_carcass']['spec']['front']['mf60Offer']=dict(
            width=496,height=1896,finish='A25',glass='fluted-graphite',article=article,rates=rates)
    data=Scene.model_validate(scene).model_dump(mode='json',exclude_unset=True)
    cost=calculate(data)
    quoted=[r for g in cost['groups'].values() for r in g['rows'] if ':offer:' in r['key']]
    assert len(quoted)==9
    assert {r['baseUnit'] for r in quoted}==set(rates.values())
    assert not cost['complete']
    assert all('priceable' not in row for row in quoted)
    row=dict(scene=data,project_name='QA',submitted_at=datetime.now(timezone.utc))
    doc=json.loads(render_document(row,materials,editable_b3d=True))
    for part in [p for p in doc['items'] if p.get('modus_frame')]:
        rev=part['frame_review']
        assert rev['profile_gap_mm']==2 and rev['glass_mm']['relief']=='vertical'
        assert (rev['glass_mm']['width'],rev['glass_mm']['height'])==(430,1890)
        assert rev['drilling'] is rev['hinges'] is None
    for item in data['items']:
        item['assistant_carcass']['spec']['front']['mf60Offer']['height']=1900
    assert not any(':offer:' in r['key'] for g in calculate(data)['groups'].values() for r in g['rows'])
