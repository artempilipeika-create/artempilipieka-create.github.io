import json
import subprocess
from pathlib import Path
from uuid import uuid4
import pytest
from pydantic import ValidationError
from backend.v2 import assistant_api as assistant
from backend.v2.assistant_model import AssistantPlan, CarcassDesign
from backend.v2.three_d_api import FurnitureItem, Scene
from backend.v2.db import transaction
from backend.v2.security import grant
from tests.stage03.test_api import settings, api, admin_user

SPEC = dict(recipe='shelves', width=800, height=2200, depth=577, thickness=18,
            shelves=4, sections=1, back=True, elevation=0, shelfSetback=20,
            shelfGap=0, edgeThickness=1, edgePolicy='front')

@pytest.mark.parametrize('layout,kind,offset,trim',[
    ('sides','groove',46,50), ('perimeter','groove',10,0),
    ('left','rabbet',None,4), ('right','rabbet',None,4),
])
def test_hdf_preset_survives_project_roundtrip(layout,kind,offset,trim):
    mount={'kind':kind,'layout':layout,'width':4,'depth':5 if kind=='groove' else 8}
    if offset is not None:
        mount['offset']=offset
    design=CarcassDesign.model_validate({**SPEC,'backMount':mount})
    assert design.backMount.board_trim==trim
    assert CarcassDesign.model_validate_json(design.model_dump_json()).backMount==design.backMount
    with pytest.raises(ValidationError):
        CarcassDesign.model_validate({**SPEC,'backMount':{**mount,'kind':'rabbet' if kind=='groove' else 'groove'}})

def request(**patch):
    return assistant.PlanRequest(request_id=uuid4(), message='Шкаф 800 2200 577', room_height=2700, **patch)

def test_receipts_never_retry_or_exceed_persistent_trial_cap(tmp_path, monkeypatch):
    monkeypatch.setattr(assistant, 'TRIAL_REQUESTS', 2)
    calls=[]
    def generate(body):
        calls.append(body.request_id)
        return {'action':'create','message':'Корпус','spec':SPEC}
    body=request()
    first=assistant.once(tmp_path,'owner',body,generate)
    assert first==assistant.once(tmp_path,'owner',body,generate)
    assert len(calls)==1
    with pytest.raises(ValueError):
        assistant.once(tmp_path,'owner',body.model_copy(update={'message':'другое'}),generate)
    def failed(body):
        calls.append(body.request_id)
        raise RuntimeError('secret provider response')
    failed_body=request()
    failure=assistant.once(tmp_path,'owner',failed_body,failed)
    assert 'secret' not in json.dumps(failure)
    assert failure==assistant.once(tmp_path,'owner',failed_body,generate)
    assert len(calls)==2
    with pytest.raises(ValueError,match='закончились'):
        assistant.once(tmp_path,'other-owner',request(),generate)

def test_provider_is_fixed_bounded_and_checks_structured_output(monkeypatch):
    monkeypatch.setenv('MF_IMAGE_API_KEY','synthetic-secret')
    monkeypatch.setenv('MF_AI_OPENAI_ORGANIZATION','synthetic-org')
    captured={}
    class Response:
        status_code=200
        def json(self): return {'status':'completed','output':[{'type':'message','content':[{'type':'output_text','text':json.dumps({'action':'create','message':'Корпус','spec':SPEC})}]}]}
    class Client:
        def __init__(self,**kwargs): assert kwargs=={'timeout':16,'follow_redirects':False}
        def __enter__(self): return self
        def __exit__(self,*args): pass
        def post(self,url,headers,content):
            captured.update(url=url,headers=headers,payload=json.loads(content))
            assert len(content)<=32000
            return Response()
    monkeypatch.setattr(assistant.httpx,'Client',Client)
    assert assistant.generate(request())['spec']==SPEC
    assert captured['url']=='https://api.openai.com/v1/responses'
    assert captured['headers']['OpenAI-Organization']=='synthetic-org'
    assert captured['payload']['store'] is False
    assert captured['payload']['max_output_tokens']==2000
    assert captured['payload']['service_tier']=='default'
    assert 'synthetic-secret' not in json.dumps(captured['payload'])

@pytest.mark.parametrize('patch', [dict(width=150),dict(shelves=11),dict(sections=3,width=200),dict(recipe='sink')])
def test_invalid_model_plans_are_rejected(patch):
    with pytest.raises(ValidationError):
        AssistantPlan.model_validate(dict(action='create',message='x',spec={**SPEC,**patch}))

def generated_scene(spec=None,room_height=2700):
    script="""import {prepareAssistantPlan} from './backend/v2/cabinet_assets/planner/assistant-model.mjs';
    import {StateAdapter} from './backend/v2/cabinet_assets/planner/state-adapter.mjs';
    const scene={room:{width:6000,depth:5000,height:Number(process.argv[2]),setup_complete:true},items:[]};
    const a=new StateAdapter({state:()=>scene,projectId:()=>null,selected:()=>null,material:()=>null});
    scene.items=prepareAssistantPlan(a,{action:'create',spec:JSON.parse(process.argv[1])}).items;
    console.log(JSON.stringify(scene));"""
    return json.loads(subprocess.check_output(['node','--input-type=module','-e',script,json.dumps(spec or SPEC),str(room_height)],cwd=Path(__file__).resolve().parents[1]))

def test_appliance_tower_handle_preset_survives_scene_roundtrip():
    pull={'article':'92253','edge':'top','from':'center','offset':0,'inset':0}
    spec={**SPEC,'width':600,'height':2082,'depth':550,'shelves':1,'back':False,
          'kitchenModel':'tall-appliance','kitchenStandard':8,'bottomFit':'overlay',
          'kitchenPenalLowerHandle':pull,'workshop':{'ovenLevel':380,'microwave':True,'drawers':0},
          'feet':{'layout':'width','article':'86502','front':75,'rear':50},
          'front':{'swing':'left','offset':90,'autoHinges':True,
                   'hinges':{'door-lower-left':{'article':'112595'},'door-upper-left':{'article':'112595'}},
                   'handles':{'door-lower-left':{**pull},'door-upper-left':{**pull,'article':'92255','edge':'bottom'}}}}
    scene=generated_scene(spec)
    scene['kitchenParameters']={'profile':20,'surface':20,'plinth':50,'penalLowerHandle':pull}
    saved=Scene.model_validate_json(Scene.model_validate(scene).model_dump_json()).model_dump(mode='json')
    assert saved['kitchenParameters']['penalLowerHandle']==pull
    stored=saved['items'][0]['assistant_carcass']['spec']
    assert stored['kitchenPenalLowerHandle']==pull
    assert stored['front']['handles']['door-upper-left']['article']=='92255'

def test_generated_scene_metadata_survives_validation_and_assets_are_served():
    before=generated_scene()
    saved=Scene.model_validate(before).model_dump(mode='json')
    assert saved['items'][0]['assistant_carcass']==before['items'][0]['assistant_carcass']
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from backend.v2.cabinet_ui import router
    app=FastAPI();app.include_router(router())
    with TestClient(app) as client:
        for name in ('assistant-model.mjs','assistant-ui.mjs','assistant.css','wardrobe-questionnaire.mjs','wardrobe-surround.mjs','wardrobe-surround-ui.mjs','wardrobe-surround-drawing.mjs','wardrobe-push-product-ui.mjs'):
            assert client.get('/account/planner/'+name).status_code==200

def surround_scene():
    upper={'height':540,'divider':True,'leaves':2,'side':'left','opening':'swing',
           'push':{'article':'70787','mount':'auto','support':'auto','heightMm':1050}}
    surround={'left':{'kind':'filler','width':64,'heightMode':'custom','height':2000,'bottom':0},
              'right':{'kind':'end','depth':100,'projection':20,'heightMode':'full','bottom':0},
              'upper':upper,'cap':{'height':42}}
    return generated_scene({**SPEC,'width':1000,'height':2080,'surround':surround})

def test_surround_board_measurements_and_materials_survive_scene_validation():
    scene=surround_scene()
    saved=Scene.model_validate(scene).model_dump(mode='json')
    parts={i['item_id'].split(':')[-1]:i for i in saved['items']}
    assert parts['trim-left-face']['blank_length_mm']==64
    assert parts['trim-cap-upright']['blank_width_mm']==24
    assert parts['trim-right-end']['height']==2620
    door=parts['mezz-door-right']
    assert (door['width'],door['height'],door['elevation_mm'])==(497,537,2081.5)
    assert CarcassDesign.model_validate(door['assistant_carcass']['spec']).installed_height==2662
    assert len({p['assistant_carcass']['group_id'] for p in parts.values()})==1
    with pytest.raises(ValidationError):
        Scene.model_validate({**saved,'room':{**saved['room'],'height':2661}})


def height_spec():
    return {**SPEC,'width':950,'height':1950,'elevation':50,'overallHeight':2720,
            'front':{'swing':'pair','offset':90,'autoHinges':True},
            'feet':{'article':'86502','front':80,'rear':60,'layout':'width'},
            'surround':{'upper':{'height':550,'leaves':2,'side':'left','divider':True,'opening':'swing',
                                  'push':{'article':'70787','mount':'auto'}},
                        'left':{'kind':'filler','width':64,'heightMode':'assembly','start':'facade','bottom':0,'split':'equal'},
                        'right':{'kind':'end','depth':100,'projection':20,'heightMode':'assembly','start':'floor','bottom':0,'split':'joint'},
                        'cap':{'height':70,'fit':'over'}}}


def test_cut_side_parts_and_finished_facade_anchor_roundtrip_through_saved_scene():
    scene=generated_scene(height_spec(),3000)
    rows=Scene.model_validate(scene).model_dump(mode='json')['items']
    parts={row['item_id'].split(':')[-1]:row for row in rows}
    left=parts['trim-left-face'];next_left=parts['trim-left-2-face']
    assert left['elevation_mm']==parts['door-left']['elevation_mm']==151.5
    assert (left['height'],next_left['height'])==(1249.5,1249)
    assert left['height']+next_left['height']==2498.5
    assert next_left['elevation_mm']==1401
    assert parts['trim-left-2-return']['height']==next_left['blank_width_mm']
    assert parts['trim-right-end']['elevation_mm']==0
    assert parts['trim-right-2-end']['elevation_mm']==2100
    assert parts['trim-cap-face']['blank_length_mm']==1032
    assert parts['trim-cap-face']['elevation_mm']+70==2720
    with pytest.raises(ValidationError,match='точность|размер'):
        FurnitureItem.model_validate({**next_left,'item_id':next_left['item_id'].replace('trim-left-2-face','custom-board'),
                                      'height':1249.25,'body_height':1249.25,'blank_width_mm':1249.25})
    with pytest.raises(ValidationError,match='2780'):
        FurnitureItem.model_validate({**next_left,'height':2780.125,'blank_width_mm':2780.125,'body_height':2780.125})
    with pytest.raises(ValidationError,match='точность'):
        FurnitureItem.model_validate({**next_left,'elevation_mm':1400.7501})
    for row in scene['items']:
        if row['item_id'].endswith(':trim-left-face'):
            row['elevation_mm']+=1
    with pytest.raises(ValidationError,match='готовым фасадом'):
        Scene.model_validate(scene)


@pytest.mark.parametrize(('start','expected'),[('floor',0),('custom',137.125),('plinth',150),('plinthEdge',147)])
def test_start_levels_and_custom_fractions(start,expected):
    raw=height_spec()
    side=raw['surround']['left']
    side.update(start=start,bottom=137.125,heightMode='custom',height=800.375,split='equal')
    spec=CarcassDesign.model_validate(raw)
    assert spec.side_limits(spec.surround.left)==(expected,expected+800.375)
    assert spec.installed_top==2720
    scene=generated_scene(raw,3000)
    checked=Scene.model_validate(scene)
    left=[p for p in checked.items if ':trim-left-' in p.item_id and p.item_id.endswith('face')]
    assert len(left)==2
    assert min(p.elevation_mm for p in left)==expected
    assert max(p.elevation_mm+p.height for p in left)==expected+800.375


def test_height_mismatch_plinth_edge_and_short_forced_joint_rejected_and_legacy_unsplit_preserved():
    raw=height_spec()
    with pytest.raises(ValidationError,match='Общая высота'):
        CarcassDesign.model_validate({**raw,'overallHeight':2721})
    raw['surround']['left'].update(start='plinthEdge')
    without_feet={k:v for k,v in raw.items() if k!='feet'}
    with pytest.raises(ValidationError,match='кромки цоколя'):
        CarcassDesign.model_validate({**without_feet,'overallHeight':2620})
    raw['surround']['right'].update(heightMode='custom',height=2150)
    with pytest.raises(ValidationError,match='стыка'):
        CarcassDesign.model_validate(raw)
    legacy={**SPEC,'surround':{'left':{'kind':'end','depth':100,'projection':20,'heightMode':'custom','bottom':0,'height':3000}}}
    saved=Scene.model_validate(generated_scene(legacy,3100))
    assert next(p for p in saved.items if p.item_id.endswith(':trim-left-end')).height==3000
    assert 'overallHeight' not in saved.items[0].assistant_carcass.spec.model_dump(exclude_none=True)


def test_centred_manual_cap_only_trims_sides_in_its_footprint():
    raw=height_spec()
    raw['surround']['cap']={'height':70,'length':1100}
    raw['surround']['left']['start']='floor'
    raw['surround']['right'].update(depth=40,projection=180)
    spec=CarcassDesign.model_validate(raw)
    assert spec.side_limits(spec.surround.left)==(0,2650)
    assert spec.side_limits(spec.surround.right)==(0,2720)
    rows=Scene.model_validate(generated_scene(raw,3000)).items
    def top(key):
        return max(p.elevation_mm+p.height for p in rows if ':trim-'+key+'-' in p.item_id)
    assert (top('left'),top('right'))==(2650,2720)

def test_surround_project_reopen_edit(api,admin_user):
    scene=surround_scene()
    made=api.post('/api/v2/3d-projects',json={'name':'QA шкаф с антресолью','scene':scene})
    assert made.status_code==201,made.text
    url='/api/v2/3d-projects/'+made.json()['project_id']
    saved=api.get(url).json()
    assert saved['scene']['items'][0]['assistant_carcass']['spec']['surround']==scene['items'][0]['assistant_carcass']['spec']['surround']
    for part in saved['scene']['items']:
        part['assistant_carcass']['spec']['surround']['right']['projection']=25
        if part['item_id'].endswith(':trim-right-end'):
            part['z']+=5
    changed=api.patch(url,json={'name':saved['name'],'version':saved['version'],'scene':saved['scene']})
    assert changed.status_code==200,changed.text
    reopened=api.get(url).json()['scene']['items']
    assert next(i for i in reopened if i['item_id'].endswith(':trim-right-end'))['assistant_carcass']['spec']['surround']['right']['projection']==25

def test_questionnaire_ai_cannot_change_form_parameters(monkeypatch):
    from backend.v2.assistant_model import CarcassDesign
    spec={**SPEC,'recipe':'divided','width':1200,'sections':3,'shelves':5,'sectionShelves':[2,0,5]}
    body=assistant.QuestionnaireRequest(request_id=uuid4(),action='create',spec=spec,fronts='none',body_material_id=uuid4(),back_material_id=uuid4(),room_height=2700)
    monkeypatch.setattr(assistant,'provider_text',lambda payload:json.dumps({'approved':True,'message':'Параметры совместимы'}))
    result=assistant.review_questionnaire(body)
    assert result['spec']==spec
    assert result['action']=='create'
    with pytest.raises(ValidationError): CarcassDesign.model_validate({**spec,'sectionShelves':[2,0]})
    with pytest.raises(ValidationError): assistant.QuestionnaireRequest.model_validate({**body.model_dump(),'fronts':'doors'})
    monkeypatch.setattr(assistant,'provider_text',lambda payload:json.dumps({'approved':True,'message':'OK','spec':{**spec,'width':1800}}))
    with pytest.raises(ValueError,match='проверить анкету'):assistant.review_questionnaire(body)

def test_questionnaire_section_metadata_roundtrip():
    data=generated_scene()
    # A real three-section scene is generated by JS, not a test-only geometry.
    script="""import {buildCarcass,placeCarcass} from './backend/v2/cabinet_assets/planner/carcass-model.mjs';
    const spec=JSON.parse(process.argv[1]),group=crypto.randomUUID(),position={x:0,z:0,elevation_mm:0,rotation:0};
    const b=buildCarcass(spec,{idPrefix:group});console.log(JSON.stringify({items:placeCarcass(b,position).map(i=>({...i,assistant_carcass:{group_id:group,spec,position}}))}));"""
    spec={**SPEC,'recipe':'divided','width':1200,'sections':3,'shelves':5,'sectionShelves':[2,0,5]}
    data=json.loads(subprocess.check_output(['node','--input-type=module','-e',script,json.dumps(spec)],cwd=Path(__file__).resolve().parents[1]))
    saved=Scene.model_validate(data).model_dump(mode='json')
    assert saved['items'][0]['assistant_carcass']['spec']==spec
    assert len([i for i in saved['items'] if ':shelf-' in i['item_id']])==7

def test_api_private_and_project_save_reopen(api,admin_user,settings,monkeypatch):
    monkeypatch.setenv('MF_AI_ASSISTANT','enabled')
    monkeypatch.setenv('MF_IMAGE_API_KEY','fake')
    monkeypatch.setenv('MF_AI_OPENAI_ORGANIZATION','fake')
    calls=[]
    def once(*args):
        calls.append(True)
        return {'state':'ready','plan':{'action':'create','message':'Корпус','spec':SPEC}}
    monkeypatch.setattr(assistant,'once',once)
    assert api.get('/api/v2/3d-assistant/status').json()['available']
    assert api.post('/api/v2/3d-assistant/plan',json=request().model_dump(mode='json')).status_code==200
    scene=generated_scene()
    made=api.post('/api/v2/3d-projects',json={'name':'QA assistant','scene':scene})
    assert made.status_code==201,made.text
    url='/api/v2/3d-projects/'+made.json()['project_id']
    saved=api.get(url).json()
    assert saved['scene']['items'][0]['assistant_carcass']==scene['items'][0]['assistant_carcass']
    saved['scene']['items'][0]['production_note']='Ручная пометка'
    assert api.patch(url,json={'name':saved['name'],'version':saved['version'],'scene':saved['scene']}).status_code==200
    assert api.get(url).json()['scene']['items'][0]['production_note']=='Ручная пометка'
    with transaction(settings) as conn:
        conn.execute("UPDATE mf_user_roles SET role='manager' WHERE user_id=%s",(admin_user['user_id'],))
    assert api.get('/api/v2/3d-assistant/status').status_code==403
    assert api.post('/api/v2/3d-assistant/plan',json=request().model_dump(mode='json')).status_code==403
    assert len(calls)==1
    # Draft access and old staff-wide grants do not authorize the constructor.
    with transaction(settings) as conn:
        conn.execute("UPDATE mf_user_roles SET role='client' WHERE user_id=%s",(admin_user['user_id'],))
        grant(conn,user_id=admin_user['user_id'],permission='orders.draft.write',scope='own',actor=admin_user['user_id'])
    assert api.get('/api/v2/3d-assistant/status').status_code==403
    with transaction(settings) as conn:
        grant(conn,user_id=admin_user['user_id'],permission='constructor.use',scope='own',actor=admin_user['user_id'])
    assert api.get('/api/v2/3d-assistant/status').json()['available'] is True
    assert api.post('/api/v2/3d-assistant/plan',json=request().model_dump(mode='json')).status_code==200
    assert len(calls)==2
    material_id=uuid4()
    monkeypatch.setattr(assistant.catalogue,'active',lambda conn:uuid4())
    monkeypatch.setattr(assistant.catalogue,'get_item',lambda conn,release,variant,kind:{'variant_id':str(material_id),'thickness':18 if variant==material_id else 3})
    form={'request_id':str(uuid4()),'action':'create','spec':{**SPEC,'sectionShelves':[4]},'fronts':'none','body_material_id':str(material_id),'back_material_id':str(uuid4()),'room_height':2700}
    assert api.post('/api/v2/3d-assistant/questionnaire',json=form).status_code==200
    assert len(calls)==3
    assert api.post('/api/v2/3d-assistant/questionnaire',json={**form,'body_material_id':str(uuid4())}).status_code==422
    assert len(calls)==3
    with transaction(settings) as conn:
        conn.execute("UPDATE mf_users SET account_status='blocked' WHERE user_id=%s",(admin_user['user_id'],))
    assert api.post('/api/v2/3d-assistant/plan',json=request().model_dump(mode='json')).status_code==403
    assert len(calls)==3
    api.cookies.clear()
    assert api.get('/api/v2/3d-assistant/status').status_code==401

def test_glass_and_board_answers_survive_storage_and_reject_incompatible_fittings():
    from backend.v2.assistant_model import CarcassDesign
    mixed={**SPEC,'sectionShelves':[4],'shelfChoices':[['board/95388','board/134286','4/48846','6/80936']]}
    assert CarcassDesign.model_validate(mixed).model_dump(mode='json')==mixed
    with pytest.raises(ValidationError):
        CarcassDesign.model_validate({**mixed,'shelfChoices':[['4/80936']*4]})


def test_fixed_shelves_validate_and_report_exact_fittings():
    from backend.v2.assistant_model import CarcassDesign
    from backend.v2.three_d_document import hardware_for
    spec = dict(SPEC, sectionShelves=[4], shelfChoices=[['board/confirmat','board/cam_dowel','board/134286','6/80936']])
    assert CarcassDesign.model_validate(spec).shelfChoices == spec['shelfChoices']
    assert CarcassDesign.model_validate(dict(spec,thickness=16,depth=200)).thickness==16
    for change in ({'depth':200,'backThickness':16}, {'thickness':12}):
        with pytest.raises(ValidationError):
            CarcassDesign.model_validate(dict(spec, **change))
    for value, expected in zip(spec['shelfChoices'][0], ([4],[4,4],[4],[4])):
        rows,_ = hardware_for(dict(item_id='q:shelf-0',module_type='blank',blank_axis='horizontal',blank_binding={'mounting':'none'},blank_shelf=value))
        assert [row['qty'] for row in rows] == expected


def test_divider_bom_counts_both_ends_and_defaults_to_confirmats():
    from backend.v2.three_d_document import hardware_for
    divider=dict(item_id='q:divider-0', module_type='blank', blank_axis='side',width=18)
    assert [r['qty'] for r in hardware_for(divider)[0]]==[4]
    divider['assistant_carcass']={'spec':{'joints':{'top':'cam_dowel','bottom':'confirmat'}}}
    assert [r['qty'] for r in hardware_for(divider)[0]]==[2,2,2]


def test_custom_divider_choices_round_trip_and_count_only_selected_ends():
    from backend.v2.assistant_model import CarcassDesign
    from backend.v2.three_d_document import hardware_for
    settings=[dict(top='none',bottom='cam_dowel'),dict(top='none',bottom='none')]
    spec=dict(SPEC,recipe='divided',sections=3,sectionShelves=[4]*3,dividerJoints=settings)
    assert CarcassDesign.model_validate(spec).model_dump(mode='json')['dividerJoints']==settings
    assert CarcassDesign.model_validate(dict(spec,thickness=16,depth=200)).dividerJoints[0].bottom=='cam_dowel'
    for change in ({'sections':2},{'thickness':12},{'depth':200,'backMount':dict(kind='groove',layout='sides',width=4,depth=5,offset=25)}):
        with pytest.raises(ValidationError):
            CarcassDesign.model_validate(dict(spec,**change))
    for index,expected in enumerate(([2,2],[])):
        divider=dict(item_id=f'q:divider-{index}',module_type='blank',blank_axis='side',width=18,assistant_carcass={'spec':spec})
        assert [r['qty'] for r in hardware_for(divider)[0]]==expected


def test_wardrobe_manual_openings_and_actual_divider_depth():
    from backend.v2.assistant_model import CarcassDesign
    valid=dict(SPEC,recipe='divided',width=1200,sections=3,sectionShelves=[4]*3,
               shelfSetback=1,dividerSetback=1,dividerPositions=[320,800],
               dividerJoints=[dict(top='cam_dowel',bottom='none')]*2)
    assert CarcassDesign.model_validate(valid).model_dump(mode='json')==valid
    for change in ({'dividerPositions':[320]}, {'dividerPositions':[320,418]},
                   {'dividerPositions':[320,1080]},
                   {'depth':200,'backMount':dict(kind='groove',layout='sides',width=4,depth=5,offset=25)}):
        with pytest.raises(ValidationError):
            CarcassDesign.model_validate(dict(valid,**change))


def test_back_hardware_uses_panel_height_and_each_horizontal_length():
    from backend.v2.three_d_document import hardware_for
    for thickness in (16, 18):
        spec = {'backThickness': thickness, 'width': 836, 'bottomFit': 'overlay'}
        back = {'module_type': 'blank', 'item_id': 'g:back', 'width': 800,
                'assistant_carcass': {'group_id': 'g', 'spec': spec}}
        for height, per_side in [(120, 2), (600, 2), (601, 3), (1500, 5), (2200, 6), (2201, 7), (2980, 8)]:
            hardware, _ = hardware_for({**back, 'height': height})
            assert [r['qty'] for r in hardware] == [2 * per_side + 3] * 2

def test_aks_drawer_control_spec_roundtrip_and_hardware():
    from backend.v2.assistant_model import CarcassDesign
    from backend.v2.three_d_document import hardware_for
    spec={**SPEC,'width':600,'height':1600,'depth':600,'shelves':0,'sectionShelves':[0],
          'front':{'swing':'left','offset':130},'drawerBanks':[{'kind':'internal','height':400,
          'faces':[{'height':197},{'height':None,'width':450}]}]}
    design=CarcassDesign.model_validate(spec)
    assert design.drawerBanks[0].span()==400
    assert CarcassDesign.model_validate_json(design.model_dump_json())==design
    group=str(uuid4())
    meta={'group_id':group,'spec':spec,'position':{'x':300,'z':310,'rotation':0,'elevation_mm':0}}
    rows,_=hardware_for({'module_type':'blank','item_id':group+':drawer-0-0-face','blank_axis':'front',
                         'width':543,'height':197,'assistant_carcass':meta})
    assert [(r['article'],r['qty']) for r in rows if r['article'] in ('114798','20646','112595')]==[('114798',1),('20646',18)]
    for bank in ({'kind':'internal','faces':[{'height':197,'width':580}]},
                 {'kind':'internal','height':250,'faces':[{'height':197},{'height':None}]}):
        with pytest.raises(ValidationError):
            CarcassDesign.model_validate({**spec,'drawerBanks':[bank]})

def test_inset_drawers_in_an_open_cabinet_keep_faces_clearances_and_direct_rail_mounting(api, admin_user):
    from backend.v2.assistant_model import CarcassDesign
    spec = {**SPEC, 'width': 1000, 'height': 2200, 'sectionShelves': [1], 'shelves': 1,
            'clearLayout': True, 'drawerFixing': 'cam_dowel',
            'shelfChoices': [['board/cam_dowel']], 'drawerBanks': [
                {'kind': 'internal', 'layout': 'equal', 'height': 1073, 'bottomOffset': 0,
                 'coverFixing': 'cam_dowel', 'gap': 12, 'faces': [{'height': None}] * 3}]}
    assert CarcassDesign.model_validate(spec).front is None
    scene = generated_scene(spec)
    created = api.post('/api/v2/3d-projects', json={'name': 'QA · вкладные шуфляды', 'scene': scene})
    assert created.status_code == 201, created.text
    saved = api.get('/api/v2/3d-projects/' + created.json()['project_id']).json()['scene']
    parts = {p['item_id'].split(':')[-1]: p for p in saved['items']}
    assert not any(k.startswith('door-') or 'spacer-' in k for k in parts)
    assert all(parts[f'drawer-0-{i}-face']['width'] == 961 for i in range(3))
    upper = parts['drawer-0-2-face']
    assert parts['shelf-0-0']['elevation_mm'] - upper['elevation_mm'] - upper['height'] == pytest.approx(30)


def test_saved_wardrobe_drawers_reopen_with_exact_board_identity(api,admin_user):
    spec={**SPEC,'width':600,'depth':600,'height':1800,'shelves':1,'sectionShelves':[1],
          'shelfLevels':[[{'mode':'gap','mm':250}]],'front':{'swing':'left','offset':130},
          'drawerBanks':[{'kind':'internal','faces':[{'height':197},{'height':147}]}]}
    scene=generated_scene(spec)
    made=api.post('/api/v2/3d-projects',json={'name':'QA AKS 550','scene':scene})
    assert made.status_code==201,made.text
    url='/api/v2/3d-projects/'+made.json()['project_id']
    saved=api.get(url).json()
    before={i['item_id']:i for i in scene['items']}
    after={i['item_id']:i for i in saved['scene']['items']}
    assert set(before)==set(after)
    for key,item in before.items():
        assert after[key]['assistant_carcass']['spec']['drawerBanks']==spec['drawerBanks']
        for prop in ('width','height','depth','x','z','elevation_mm','body_variant_id'):
            assert after[key][prop]==item.get(prop)
    assert sum(k.endswith('spacer-left') for k in after)==1
    assert not any(k.endswith('spacer-right') for k in after)
    # Change a real construction parameter on the reopened group and save the rebuilt scene.
    spec['drawerBanks'][0]['bottomOffset']=280
    rebuilt=generated_scene(spec)
    moved={i['item_id'].split(':')[-1]:i for i in rebuilt['items']}
    previous={k.split(':')[-1]:v for k,v in after.items()}
    assert moved['drawer-0-spacer-left']['elevation_mm']-previous['drawer-0-spacer-left']['elevation_mm']==280
    for item in rebuilt['items']:
        original=previous[item['item_id'].split(':')[-1]]
        item['item_id']=original['item_id']
        item['assistant_carcass']['group_id']=original['assistant_carcass']['group_id']
        if item.get('blank_binding'):
            for field in ('left_id','right_id'):
                item['blank_binding'][field]=previous[item['blank_binding'][field].split(':')[-1]]['item_id']
    saved['scene']=rebuilt
    saved['scene']['items'][0]['production_note']='Контроль проёма 564 мм'
    change=api.patch(url,json={'name':saved['name'],'version':saved['version'],'scene':saved['scene']})
    assert change.status_code==200,change.text
    assert api.get(url).json()['scene']['items'][0]['production_note']=='Контроль проёма 564 мм'

def test_wardrobe_native_kit_is_staff_only(api,admin_user):
    import io, zipfile
    url='/api/v2/3d-assistant/wardrobe-aks-kit'
    response=api.get(url)
    assert response.status_code==200
    with zipfile.ZipFile(io.BytesIO(response.content)) as archive:
        assert 'Martin Forest AKS/MF_AKS_spacerLeft.fr3d' in archive.namelist()
    api.cookies.clear()
    assert api.get(url).status_code in (401,403)

def test_fitted_drawer_niches_save_reopen_edit_and_validate_geometric_bounds(api,admin_user):
    from backend.v2.assistant_model import CarcassDesign
    def bank(count,gap):
        return dict(kind='internal',layout='equal',gap=gap,faces=[{'height':None} for _ in range(count)])
    spec={**SPEC,'recipe':'divided','width':1000,'height':2000,'depth':600,'sections':2,'shelves':2,
          'sectionShelves':[2,1],'front':dict(swing='pair',offset=90,autoHinges=True),
          'shelfLevels':[[dict(mode='floor',mm=621),dict(mode='floor',mm=1200)],[dict(mode='floor',mm=740)]],
          'drawerBanks':[bank(4,30),bank(3,30),None,bank(2,10)]}
    scene=generated_scene(spec)
    response=api.post('/api/v2/3d-projects',json={'name':'QA · ниши шкафа','scene':scene})
    assert response.status_code==201,response.text
    url='/api/v2/3d-projects/'+response.json()['project_id']
    saved=api.get(url).json()
    def face(data,index):
        return next(i for i in data['items'] if i['item_id'].endswith(':drawer-'+str(index)+'-0-face'))
    assert face(saved['scene'],0)['height']==127.5
    def section_heights(data):
        return [next(i for i in data['items'] if i['item_id'].endswith(f':drawer-1-{idx}-face'))['height']
                for idx in range(3)]
    assert section_heights(saved['scene'])==[219.5,220,219.5]
    assert face(saved['scene'],3)['height']==274
    old=face(saved['scene'],0)['assistant_carcass']['spec']
    assert old['drawerBanks'][0]['gap']==30
    spec['drawerBanks'][0]['gap']=20
    revised=generated_scene(spec)
    assert api.patch(url,json={'name':saved['name'],'version':saved['version'],'scene':revised}).status_code==200
    reopened=api.get(url).json()['scene']
    assert face(reopened,0)['height']==135
    assert section_heights(reopened)==[219.5,220,219.5]
    assert sum(section_heights(reopened))==659
    invalid=face(reopened,0)['assistant_carcass']['spec']
    invalid['drawerBanks'][0]['height']+=1
    with pytest.raises(ValidationError,match='геометрией ниши'):
        CarcassDesign.model_validate(invalid)


def test_aks_cover_gap_and_fixing_match_received_scene():
    from backend.v2.assistant_model import CarcassDesign
    for thickness in (16,18,25):
        for scheme in ('cam_dowel','confirmat'):
            spec={**SPEC,'thickness':thickness,'width':800,'height':2200,'shelves':1,'sectionShelves':[1],
                  'front':{'swing':'pair','offset':90,'autoHinges':True},
                  'shelfLevels':[[{'mode':'floor','mm':650}]],'shelfChoices':[['board/'+scheme]],
                  'drawerBanks':[{'kind':'internal','layout':'equal','coverFixing':scheme,'gap':30,'height':650-thickness,
                                  'bottomOffset':0,'faces':[{'height':None},{'height':None}]}]}
            assert CarcassDesign.model_validate(spec).drawerBanks[0].coverFixing==scheme
            with pytest.raises(ValidationError,match='закреплённая полка'):
                CarcassDesign.model_validate({**spec,'shelfChoices':[['board/95388']]})


def test_reopen_and_update_split_bottomless_wardrobe(api,admin_user):
    from backend.v2.three_d_document import hardware_for
    bank=dict(kind='internal',layout='equal',gap=12,coverFixing='confirmat',bottomOffset=100,height=646,faces=[{'height':None}]*2)
    drawers=[None]*34
    drawers[0]=drawers[33]=bank
    spec={**SPEC,'width':1000,'height':2400,'shelves':1,'sectionShelves':[1],'shelfSetback':1,'dividerSetback':1,
          'bottomFit':'none','clearLayout':True,'drawerFixing':'confirmat','drawerBanks':drawers,
          'front':{'swing':'pair','offset':90,'autoHinges':True},'shelfChoices':[['board/confirmat']],
          'shelfLevels':[[{'mode':'floor','mm':764}]],'nicheSplits':[
              {'section':0,'level':0,'kind':'drawers','edge':'overlay'},
              {'section':0,'level':1,'kind':'shelves','leftWidth':425,'columns':[{'gaps':[500,None,None],'locks':[0]},{'gaps':[500,600,None]}]}]}
    scene=generated_scene(spec)
    made=api.post('/api/v2/3d-projects',json={'name':'QA · деление ниши','scene':scene})
    assert made.status_code==201,made.text
    url='/api/v2/3d-projects/'+made.json()['project_id']
    saved=api.get(url).json()
    group=saved['scene']['items'][0]['assistant_carcass']['group_id']
    # A new wardrobe upgrades the old zero default. Only the removable shelves
    # inside the two columns lose width, never the boards supporting the drawers.
    expected={**spec,'shelfGap':1,'shelfSetback':5}
    assert all(i['assistant_carcass']['spec']==expected for i in saved['scene']['items'])
    shelves={i['item_id'].rsplit(':',1)[1]:i for i in saved['scene']['items'] if ':shelf-' in i['item_id']}
    for key,width in [('shelf-base-0',964),('shelf-0-0',964),('shelf-niche-0-1-0-0',423),('shelf-niche-0-1-1-0',519)]:
        shelf=shelves[key]
        assert shelf['width']==shelf['blank_length_mm']==width
        assert shelf['depth']==shelf['blank_width_mm']==spec['depth']-5
        gap=1 if key.startswith('shelf-niche-') else 0
        assert shelf['blank_binding']['gap_left_mm']==shelf['blank_binding']['gap_right_mm']==gap
    face=next(i for i in saved['scene']['items'] if i['item_id'].endswith(':drawer-33-0-face'))
    assert any('3,5×18' in r['name'] for r in hardware_for(face)[0])
    face['production_note']='Проверено после открытия'
    update=api.patch(url,json={'name':saved['name'],'version':saved['version'],'scene':saved['scene']})
    assert update.status_code==200,update.text
    assert {i['assistant_carcass']['group_id'] for i in api.get(url).json()['scene']['items']}=={group}


def test_fourth_section_preserves_legacy_slots_and_accepts_both_sides_of_a_local_divider():
    from backend.v2.assistant_model import CarcassDesign
    from backend.v2.three_d_document import hardware_for
    drawers=[None]*78
    drawers[66]=drawers[77]=dict(kind='internal',layout='equal',gap=12,coverFixing='confirmat',
                                 bottomOffset=0,height=540,faces=[{'height':None}]*2)
    spec={**SPEC,'recipe':'divided','width':1200,'height':2000,'shelves':1,'sections':4,'sectionShelves':[0,0,0,1],
          'dividerPositions':[220,458,736],'shelfSetback':1,'dividerSetback':1,'shelfChoices':[[],[],[],['board/confirmat']],
          'shelfLevels':[[],[],[],[{'mode':'gap','mm':540}]],'drawerFixing':'confirmat','clearLayout':True,'drawerBanks':drawers,
          'front':{'swing':'pair','offset':90,'autoHinges':True},'nicheSplits':[{'section':3,'level':0,'kind':'drawers','edge':'open'}]}
    design=CarcassDesign.model_validate(spec)
    assert design.clear_widths()==[220,220,260,410]
    scene=generated_scene(spec)
    for slot in (66,77):
        face=next(it for it in scene['items'] if it['item_id'].endswith(f':drawer-{slot}-0-face'))
        rows,_=hardware_for(face)
        assert any('общая стойка' in r['name'] for r in rows)
    with pytest.raises(ValidationError,match='перегородка'):
        CarcassDesign.model_validate({**spec,'nicheSplits':None})


def test_saved_wardrobes_receive_workshop_pvc_on_reopen():
    spec={**SPEC,'shelves':2,'sectionShelves':[2],'shelfChoices':[['board/95388','board/confirmat']],
          'front':{'swing':'pair','offset':90,'autoHinges':True,'handles':{'door-left':{'article':'75975','edge':'right'}}},
          'backMount':{'kind':'rabbet','width':4,'depth':8}}
    scene=generated_scene(spec)
    legacy={'door-left':'0111','shelf-0-0':'1000','right':'1011'}
    parts={i['item_id'].split(':')[-1]:i for i in scene['items']}
    for key,code in legacy.items():
        parts[key]['blank_edge_code']=code
    parts['left']['blank_edge_code']='0010'
    saved=Scene.model_validate(scene).model_dump(mode='json')
    parts={i['item_id'].split(':')[-1]:i for i in saved['items']}
    assert all(parts[key]['blank_edge_code']=='1111' for key in legacy)
    assert parts['shelf-0-1']['blank_edge_code']=='1000' and parts['left']['blank_edge_code']=='0010'
    assert parts['back']['blank_edge_code']=='0000'
    from backend.v2.three_d_document import module_contents
    assert 'торец под ручкой оклеить ПВХ 1 мм' in module_contents(parts['door-left'])
    assert 'торец под ручкой оклеить ПВХ 2 мм' in module_contents(dict(parts['door-left'],blank_edge_thickness_mm=2))
