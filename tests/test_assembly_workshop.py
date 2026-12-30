"""Verify that scaled and full-size workshop drawings use the production geometry."""
import json
import subprocess
from io import BytesIO
from math import isclose
from pathlib import Path

import pytest
from pypdf import PdfReader
from pypdf.generic import ContentStream
from reportlab.lib.units import mm

from backend.v2.assembly_documents import build_modules, machining_jobs, render
from backend.v2.kitchen_estimate import project_geometry
from backend.v2.three_d_gola import VARIANTS

ROOT=Path(__file__).resolve().parents[1]


def gola_item(variant=None):
    p=variant or next(v for v in VARIANTS if v['id']=='bazis.3a209387ab60')
    return {'item_id':'pinned-gola','name':'Тумба с GOLA L и C','module_type':'base_cabinet',
            'bazis_id':p['id'],'bazis_file':p['source_file'],'bazis_sha256':p['source_sha256'],'bazis_resize':True,
            'width':600,'height':820,'depth':510,'body_height':720,'base_height':100,'base':'legs',
            'layout':p['kind'],'drawers':p['drawer_count'],'x':-930,'z':-1400,'rotation':0}


def blank(item_id, name, cuts, *, width=600):
    return {'item_id':item_id,'module_type':'blank','name':name,'width':width,'height':18,'depth':581.5,
            'blank_axis':'horizontal','blank_length_mm':width,'blank_width_mm':581.5,'blank_thickness_mm':18,
            'blank_machining':cuts,'blank_edge_code':'1000','x':1200,'z':500,'rotation':0,'elevation_mm':100,
            'body_variant_id':'demo-board'}


def workshop_scene():
    return {'items':[
        gola_item(),
        blank('demo-floor','Дно пенала',[{'kind':'groove','face':1,'edge':'x0','width':4,'depth':5,
                                        'offset':46,'start':13,'end':13}]),
        blank('demo-rabbet','Заготовка с четвертью',[{'kind':'rabbet','face':0,'edge':'y0','width':13,'depth':2}],width=490),
        blank('demo-miter','Заготовка с запилом',[{'kind':'miter','face':1,'edge':'x1','land':2}]),
    ],'room':{'width':6000,'height':2700,'depth':3200}}


def workshop_jobs(scene):
    modules,_=build_modules(scene,project_geometry(scene,include_drawings=True))
    return machining_jobs(modules)


def printed_lengths(page):
    cursor=None
    for operands,operation in ContentStream(page.get_contents(),page.pdf).operations:
        if operation==b'm':
            cursor=tuple(map(float,operands))
        elif operation==b'l' and cursor is not None:
            x,y=map(float,operands)
            if isclose(y,cursor[1],abs_tol=.001):
                yield abs(x-cursor[0])/mm
            cursor=(x,y)


def test_native_gola_template_uses_actual_dimensions_and_controls_1_to_1():
    scene=workshop_scene()
    jobs=[j for j in workshop_jobs(scene) if j['part']['id'].startswith('pinned-gola:')]
    assert {job['shape']['hand'] for job in jobs}=={'left','right'}
    for job in jobs:
        gola=[op for op in job['operations'] if op['kind']=='gola']
        assert [(q['profile'],q['bounds'][2]-q['bounds'][0],q['bounds'][3]-q['bounds'][1])
                for q in gola]==[('L',27,57),('C',27,73)]
        assert [[p['radius'] for p in cut['radii']] for cut in gola]==[[5],[5,5]]
    pdf=PdfReader(BytesIO(render('Кухня',scene,{},templates=True)))
    assert len(pdf.pages)==4
    assert pdf.trailer['/Root']['/ViewerPreferences']['/PrintScaling']=='/None'
    for page in pdf.pages:
        assert isclose(float(page.mediabox.width)/mm,210,abs_tol=.001)
        assert isclose(float(page.mediabox.height)/mm,297,abs_tol=.001)
        lengths=list(printed_lengths(page))
        assert any(isclose(v,100,abs_tol=.001) for v in lengths)
        assert any(isclose(v,27,abs_tol=.001) for v in lengths)
        assert '100 мм' in page.extract_text()


def test_workshop_album_draws_mirrored_sides_sections_and_dimensions():
    scene=workshop_scene()
    pdf=PdfReader(BytesIO(render('Кухня',scene,{'demo-board':'ЛДСП BYSPAN 18 мм'})))
    pages=[page.extract_text() for page in pdf.pages]
    assert 'Карта обработок' in pages[1]
    page=next(t for t in pages if 'Левая · внутренняя пласть' in t)
    assert 'Правая · внутренняя пласть' in page and 'R5' in page
    groove=next(t for t in pages if 'До ближней кромки паза' in t)
    for value in ('574 мм','46 мм','ЛЕВО 13 мм','ПРАВО 13 мм','4','5','18'):
        assert value in groove
    assert any('Четверть · Нижняя' in text for text in pages)
    assert any('Запил 45°' in text for text in pages)


def test_detail_drawings_include_cutouts_and_keep_native_drilling_out_of_the_file():
    scene=workshop_scene()
    reports={'panels':[{'mark':'M1-01','module':'M1','name':'Отдельная деталь','material':'ЛДСП',
                        'size':[510,702,18],'holes':[{'x':12,'y':19,'z':0,'dx':0,'dy':0,'dz':1,'diameter':5,'depth':8}]}]}
    reader=PdfReader(BytesIO(render('Кухня',scene,{},native_report=reports,machining=True)))
    pages=[page.extract_text() for page in reader.pages]
    assert 'Карта обработок и правила разметки' in pages[0]
    assert 'Увеличенные контуры вырезов' in pages[1] and 'Вырезать насквозь 18 мм' in pages[1]
    assert 'Левая · внутренняя пласть' in pages[1] and 'Правая · внутренняя пласть' in pages[1]
    assert all('Координаты входа' not in text and 'присадка БАЗИС' not in text for text in pages)
    full=PdfReader(BytesIO(render('Кухня',scene,{},native_report=reports)))
    assert 'Координаты входа' in full.pages[-1].extract_text()


@pytest.mark.parametrize("layout", ["shared", "legacy"])
def test_assisted_kitchen_gola_cuts_are_73_mm_and_centered_between_the_drawer_fronts(layout):
    source="""
import {kitchenFields,kitchenSpec} from './backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {StateAdapter} from './backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {prepareAssistantPlan} from './backend/v2/cabinet_assets/planner/assistant-model.mjs';
const room={width:5000,height:2700,depth:3600,setup_complete:true};
const state={room,items:[]};
const adapter=new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,
  selected:()=>null,select(){},refresh(){},material:()=>null});
const fields=kitchenFields('base-drawer-unit');
const spec=kitchenSpec({...fields,handle:'118124',workshop:{...fields.workshop,drawers:3}});
if(process.argv[1]==='legacy'){
  spec.kitchenStandard=3;
  spec.drawerBanks[0].faces.forEach((face,i)=>{face.height=[329,149,150][i];});
}
const plan=prepareAssistantPlan(adapter,{action:'create',spec},{id:'qa-gola',cabinetName:'Шкаф с GOLA'});
console.log(JSON.stringify({items:plan.items,room}));
"""
    scene=json.loads(subprocess.check_output(['node','--input-type=module','-e',source,layout],cwd=ROOT))
    jobs={job['part']['id']:job for job in workshop_jobs(scene)}
    parts={item['item_id']:item for item in scene['items']}
    fronts=sorted((item for item in scene['items'] if item['item_id'].endswith('-face')),
                  key=lambda item:item['elevation_mm'])
    assert len(fronts)==3
    expected=1 if layout=='shared' else 2
    assert fronts[2]['elevation_mm']-(fronts[1]['elevation_mm']+fronts[1]['height'])==(3 if layout=='shared' else 30)
    for side in ('left','right'):
        key='qa-gola:'+side
        floor=parts[key]['elevation_mm']
        cuts=sorted((cut for cut in jobs[key]['operations'] if cut.get('profile')=='C'),
                    key=lambda cut:cut['bounds'][1])
        assert len(cuts)==expected
        for cut,lower,upper in zip(cuts,fronts[:expected],fronts[1:expected+1],strict=True):
            left,low,right,high=cut['bounds']
            center=floor+(high+low)/2
            assert (right-left,high-low)==(27,73)
            assert center-(lower['elevation_mm']+lower['height'])==15
            assert upper['elevation_mm']-center==15
            assert [r['radius'] for r in cut['radii']]==[5,5]
            assert sum('arc' in segment for segment in cut['outline'])==2
        top,=[cut for cut in jobs[key]['operations'] if cut.get('profile')=='L']
        assert top['bounds'][3]-top['bounds'][1]==57
