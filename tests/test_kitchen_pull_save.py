"""The browser's real kitchen parts must pass save, estimate and client PDF validation."""
import base64
from copy import deepcopy
from io import BytesIO
import json
from pathlib import Path
import subprocess

from pydantic import ValidationError
from pypdf import PdfReader
import pytest

from backend.v2 import sales_render
from backend.v2.three_d_api import Scene
from backend.v2.three_d_document import hardware_for
from tests.stage03.test_api import settings, api, admin_user
from tests.test_kitchen_album import image

ROOT = Path(__file__).resolve().parents[1]
BUILD = """
import {kitchenFields} from './backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {saveKitchen} from './backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {StateAdapter} from './backend/v2/cabinet_assets/planner/state-adapter.mjs';
const state={schema_version:2,room:{width:3000,height:2700,depth:3600,setup_complete:true},items:[]};
const a=new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,
 selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
 select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
let left=-1500;
for(const [id,width,article,edge,depth] of JSON.parse(process.argv[1])){
 const f=kitchenFields(id);
 Object.assign(f,{width,handle:article,orientation:'horizontal'});
 if(!id.startsWith('tall-'))f.height=722;
 if(depth)f.depth=depth;
 if(edge)f.handlePosition={edge,from:'center',offset:0,inset:0};
 if(id==='base-drawer-unit'){f.workshop.drawers=3;f.drawerSeries='aq';}
 if(id==='base-sink')f.swing='left';
 const pos={x:left+width/2,z:-1450,rotation:0,elevation_mm:0};
 saveKitchen(a,{fields:f,rowPosition:pos});left+=width;
}
process.stdout.write(JSON.stringify(state));
"""


def kitchen(*units):
    return json.loads(subprocess.check_output(
        ['node', '--input-type=module', '-e', BUILD, json.dumps(units)], cwd=ROOT))


def test_inset_dishwasher_in_a_kitchen_can_save_estimate_and_export(api, admin_user, monkeypatch):
    monkeypatch.setattr(sales_render, 'generate', lambda *a, **kw: pytest.fail('A free view cannot trigger billing'))
    project = {'name': 'QA kitchen', 'scene': kitchen(
        ['base-sink', 600, '67698', 'top', 510],
        ['base-dishwasher', 600, '67698', 'top', 550],
        ['base-drawer-unit', 900, '67698', 'top', 510])}
    panel = project['scene']['items'][8]
    assert panel['item_id'].endswith(':dishwasher-face')
    assert panel['blank_edge_pull'] == {'article': '67698', 'edge': 'top'}
    assert (panel['width'], panel['height']) == (597, 684)
    rows, _ = hardware_for(panel)
    assert [(r['unit'], r['qty']) for r in rows if r.get('article') == '67698'] == [('m', .597)]
    created = api.post('/api/v2/3d-projects', json=project)
    assert created.status_code == 201, created.text[:400]
    url = '/api/v2/3d-projects/' + created.json()['project_id']
    project['scene']['albumSettings'] = {'order_number': 'QA-100'}
    response = api.patch(url, json={**project, 'version': created.json()['version']})
    assert response.status_code == 200, response.text[:400]
    opened = api.get(url).json()
    assert opened['scene']['items'][8]['blank_edge_pull'] == panel['blank_edge_pull']
    quote = api.post('/api/v2/3d-estimates/preview', json=project['scene'])
    assert quote.status_code == 200, quote.text[:400]
    preflight = {'version': opened['version'], 'edition': 'r05', 'include_hardware': True}
    ready = api.post(url + '/sales-album/preflight', json=preflight)
    assert ready.status_code == 200, ready.text[:400]
    view = 'data:image/jpeg;base64,' + base64.b64encode(image()).decode()
    response = api.post(url + '/sales-album.pdf', json={
        **preflight, 'layout': 'client', 'photo': False, 'hero_data_url': view})
    assert response.status_code == 200, response.text[:400]
    assert len(PdfReader(BytesIO(response.content)).pages) == 5

    # Use the same stored revision and a real test database for all four PDFs.
    for book in ('assembly-book', 'xray-2d', 'purchase'):
        doc = api.get(url + '/' + book + '.pdf', params={'version': opened['version']})
        assert doc.status_code == 200, (book, doc.text[:300])
        assert doc.headers['content-type'].startswith('application/pdf')
        pages = PdfReader(BytesIO(doc.content)).pages
        assert len(pages) >= 1
        assert all(abs(float(p.mediabox.width)-1190.55)<.1 for p in pages), book
        assert all(p.extract_text().strip() for p in pages), book

    invalid = deepcopy(project)
    invalid['scene']['items'][8]['blank_edge_pull']['article'] = '75975'
    bad = api.patch(url, json={**invalid, 'version': opened['version']})
    assert bad.status_code == 422
    issue = bad.json()['detail']['issues'][0]
    assert issue['item_index'] == 8 and 'торец' in issue['message']
    assert api.get(url).json()['version'] == opened['version']


@pytest.mark.parametrize('kind,width,edge,edges', [
    ('base-dishwasher', 450, 'right', ['right']),
    ('base-dishwasher', 600, 'free', ['top']),
    ('tall-fridge', 600, None, ['top', 'bottom']),
    ('tall-cargo', 300, None, ['top']),
    ('base-geo', 400, None, ['top']),
    ('base-basket', 600, None, ['top']),
    ('base-cargo', 200, None, ['top']),
])
def test_special_front_profile_matches_article_and_edge(kind, width, edge, edges):
    raw = kitchen([kind, width, '75975', edge])
    saved = Scene.model_validate(raw).model_dump(mode='json')
    Scene.model_validate(saved)
    faces = [p for p in raw['items'] if p.get('blank_edge_pull')]
    assert [p['blank_edge_pull']['edge'] for p in faces] == edges
    for part in faces:
        rows, _ = hardware_for(part)
        length = part['height'] if part['blank_edge_pull']['edge'] in ('left', 'right') else part['width']
        assert [(r['unit'], r['qty']) for r in rows if r.get('article') == '75975'] == [('m', length / 1000)]
    face = faces[0]
    grip = face.pop('blank_edge_pull')
    with pytest.raises(ValidationError, match='Врезная ручка'):
        Scene.model_validate(raw)
    face['blank_edge_pull'] = {**grip, 'edge': 'left'}
    with pytest.raises(ValidationError, match='Врезная ручка'):
        Scene.model_validate(raw)
    face['blank_edge_pull'] = {**grip, 'grooveWidth': 3, 'grooveDepth': 14}
    Scene.model_validate(raw)
    face['blank_edge_pull']['grooveDepth'] = 3000
    with pytest.raises(ValidationError):
        Scene.model_validate(raw)


def test_half_sizes_stored_in_scene_and_cutlist(api,admin_user):
    from zipfile import ZipFile
    from xml.etree import ElementTree as ET
    from decimal import Decimal
    from tests.test_blanks import board
    from backend.v2.constructor_cutlist import item_panels
    import uuid
    part=board(item_id=str(uuid.uuid4()), width=500.5,depth=360.5,blank_length_mm=500.5,
               blank_width_mm=360.5, blank_edge_code='1111', blank_edge_thickness_mm=1)
    data={'name':'QA sizes', 'scene':{'schema_version':2,'room':{
        'width':3000,'height':2800,'depth':3000,'setup_complete':True},'items':[part]}}
    data['scene'].update(module_type='blank', width=500.5, height=18, depth=360.5,
                         layout='doors', drawers=0, base='wall', handles='handleless')
    response=api.post('/api/v2/3d-projects',json=data)
    assert response.status_code==201, response.text[:300]
    url='/api/v2/3d-projects/'+response.json()['project_id']
    saved=api.get(url).json()
    assert (saved['scene']['width'],saved['scene']['depth'])==(500.5,360.5)
    panel=item_panels(saved['scene']['items'][0],{})[0]
    assert (panel['length'],panel['width'])==(500.5,360.5)
    result=api.get(url+'/detalization.xlsx',params={'version':saved['version']})
    assert result.status_code==200, result.text[:300]
    with ZipFile(BytesIO(result.content)) as archive:
        sheet=ET.fromstring(archive.read('xl/worksheets/sheet1.xml'))
        numbers={Decimal(node.text) for node in sheet.findall('.//{*}v') if node.text}
        # Finished size less 1 mm at both ends of each axis.
        assert {Decimal('498.5'),Decimal('358.5')}<=numbers
