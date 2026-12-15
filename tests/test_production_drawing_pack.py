from io import BytesIO
import json
from math import isclose
import re
import subprocess
from zipfile import ZipFile

from pypdf import PdfReader
from reportlab.lib.units import mm

from backend.v2.assembly_documents import prepare
from backend.v2.kitchen_worktop import WORKTOP, WORKTOP_ID
from backend.v2.production_cover_materials import project_finishes
from backend.v2.production_drawing_geometry import build_views
from backend.v2.production_drawing_overview import SurfaceBuffer
from backend.v2.production_drawing_pack import FILES, render
from tests.test_assembly_workshop import ROOT, blank, gola_item, workshop_scene


def documents(archive_bytes):
    with ZipFile(BytesIO(archive_bytes)) as archive:
        assert tuple(archive.namelist()) == FILES
        assert archive.testzip() is None
        for name in FILES:
            pages = PdfReader(BytesIO(archive.read(name))).pages
            assert all(isclose(float(p.mediabox.width)/mm,420,abs_tol=.001) and
                       isclose(float(p.mediabox.height)/mm,297,abs_tol=.001) for p in pages)
            yield [page.extract_text() for page in pages]


def test_pack_uses_matching_positions_and_geometric_cutouts_without_drilling_pages():
    scene = workshop_scene()
    report = {'panels': [{'item':'pinned-gola:side-L','mark':'M1-71','module':'M1','name':'Боковая',
                         'size':[510,702,18],'material':'ЛДСП','holes':[{'diameter':5,'depth':8}]}]}
    source = prepare(scene,report,production=True)
    assert any(p['mark']=='M1-71' and p.get('drawing') for p in source.modules[0]['parts'])
    plans, assembly, machining = documents(render('Кухня для цеха',scene,{},version=7,native_report=report))
    assert 'Нижние шкафы и пеналы' in plans[0] and 'Верхние шкафы и пеналы' in plans[0]
    assert 'Внутреннее устройство' in plans[1] and 'Столешница' in plans[2]
    assert 'Очередность сборки' in assembly[0] and 'Указатель модулей' in assembly[0]
    assert 'Разнесённая сборка' in assembly[1] and 'Вид справа' in assembly[1]
    assert 'Крепёж и фурнитура' in assembly[1] and 'M1-71' in assembly[1]
    assert any('M1-71' in page and 'R5' in page for page in machining)
    assert all('Координаты входа' not in page for page in assembly + machining)
    assert all('Версия 7' in page for page in plans + assembly + machining)


def test_unmachined_model_still_has_three_pdfs():
    scene = {'items':[blank('part','Заготовка',[])]}
    _, assembly, machining = documents(render('Панель',scene,{}))
    assert 'M1-01' in assembly[1]
    assert len(machining)==1 and 'Карта обработок' in machining[0]
    assert 'Назначенные фигурные обработки · 0' in machining[0]


def test_module_numbers_match_position_in_drawings_and_native_export():
    left = {**gola_item(), 'name':'Левая тумба','countertopEnabled':False}
    right = {**left, 'item_id':'right', 'name':'Правая тумба', 'x':-250}
    upper = blank('upper','Верхняя панель',[])
    upper.update(blank_axis='front',blank_thickness_mm=18,depth=18,height=730,x=-930,z=-1400,
                 blank_length_mm=730,blank_width_mm=600,elevation_mm=1440,body_variant_id=None)
    scene = {'items':[upper,right,left],'room':{'width':5000,'depth':4000,'height':2700}}
    data = render('Сборка по рядам',scene,{})
    plans, assembly, machining = documents(data)
    assert all(mark in plans[0] for mark in ('M1','M2','M3'))
    assert all(f'{mark} · {name}' in assembly[i] for i,(mark,name) in enumerate(
        [('M1',left['name']),('M2',right['name']),('M3',upper['name'])],1))
    assert any('M1-' in page and 'M2-' in page and 'R5' in page for page in machining)
    with ZipFile(BytesIO(data)) as archive:
        page = PdfReader(BytesIO(archive.read(FILES[1]))).pages[0]
        marks = overview_marks(page)
        assert marks['M1'][0] < marks['M2'][0] and marks['M3'][1] > marks['M1'][1]
    numbered = prepare(scene)
    marks = [p['mark'] for m in numbered.modules for p in m['parts']]
    assert [int(mark.split('-')[1]) for mark in marks] == list(range(1, len(marks)+1))
    assert numbered.modules[1]['parts'][0]['mark'] == f"M2-{len(numbered.modules[0]['parts'])+1:02d}"
    assert f'M3-{len(marks):02d}' in assembly[3]
    legacy = prepare(scene,legacy_module_order=True)
    assert [(m['mark'],m['items'][0]['item_id']) for m in legacy.modules] == [
        ('M1','upper'),('M2','right'),('M3','pinned-gola')]
    # Native export uses the same cabinet numbers without changing the order of native fragments.
    for legacy_module_order, expected in ((False,[2,1]),(True,[1,2])):
        payload = {'name':'Native checks','scene':{**scene,'items':[right,left]},'materials':{},
                   'legacyModuleOrder':legacy_module_order}
        exported = json.loads(subprocess.check_output(['node','backend/v2/constructor_native.mjs'],
                                                       input=json.dumps(payload).encode(),cwd=ROOT))
        assert [row['assembly_module']['number'] for row in exported['items'][:2]] == expected


def overview_marks(page):
    """Read the vector tags over the illustration, above the module index."""
    marks = {}
    def visit(text, _, matrix, _font, _size):
        x,y = matrix[4:6]
        text = text.strip()
        if 34<x<715 and 187<y<669 and re.fullmatch(r'M\d+',text):
            marks[text] = (x,y)
    page.extract_text(visitor_text=visit)
    return marks


def test_assembly_overview_labels_the_model_and_2d_omits_the_sheet_layout():
    backing = blank('backing','Задняя стенка ЛХДФ',[])
    backing.update(blank_axis='back',blank_thickness_mm=3,depth=3,height=720,
                   blank_length_mm=720,blank_width_mm=600,body_variant_id='hdf-probe')
    lower = {**gola_item(),'countertopEnabled':False}
    scene = {'items':[lower,backing],'room':{'width':5000,'depth':4000,'height':2700}}
    data = render('Сборка',scene,{'hdf-probe':'ЛХДФ 3 мм'},
                  {'hdf-probe':{'family':'HDF','length':2800,'width':2070}})
    plan, assembly, _ = documents(data)
    assert all('раскладка ЛХДФ' not in page and 'Схема раскладки' not in page for page in plan)
    assert any('Задняя стенка ЛХДФ' in page for page in assembly[1:])
    with ZipFile(BytesIO(data)) as archive:
        page = PdfReader(BytesIO(archive.read(FILES[1]))).pages[0]
        marks = overview_marks(page)
        assert marks['M1'][0] < marks['M2'][0]
        assert len(page.images) == 1


def test_overview_visibility_uses_each_pixel_depth_at_intersecting_faces():
    surface = SurfaceBuffer(40,40)
    surface.face([(1,1,0),(39,1,40),(39,39,40),(1,39,0)],1,'M1',2,'front')
    surface.face([(1,1,20),(39,1,20),(39,39,20),(1,39,20)],2,'M2',2,'counter')
    marks = surface.samples()
    assert max(x for x,_ in marks['M2'][2]) < min(x for x,_ in marks['M1'][2])
    assert {mark for mark in marks} == {'M1','M2'}


def test_cover_samples_the_verified_texture_with_the_saved_scale_and_rotation():
    settings={WORKTOP_ID:{'scale':2,'rotation':90}}
    finish=project_finishes({WORKTOP_ID:WORKTOP},settings)(WORKTOP_ID)
    assert finish.levels and finish.size==(2600,5600)
    assert tuple(round(n,6) for n in finish.uv(2800,1300))==(0.5,-0.5)
    patch=SurfaceBuffer(100,100)
    patch.face([(x,y,0,*finish.uv(u,v)) for x,y,u,v in
                [(0,0,0,0),(100,0,2800,0),(100,100,2800,1300),(0,100,0,1300)]],1,'M1',2,'counter',finish)
    img=patch.image()
    assert len(img.crop((10,10,90,90)).getcolors(6400))>30
    swatch=project_finishes({'pearl':{'name':'ЛДСП BYSPAN 890 PO','article':'890 PO'}},{})('pearl')
    assert swatch.color==(225,215,203) and not swatch.levels


def test_saved_material_changes_the_cover_without_moving_module_labels():
    first=blank('red-front','Фасад',[])
    first.update(blank_axis='front',blank_thickness_mm=18,depth=18,height=730,x=0,z=0,
                 blank_length_mm=730,blank_width_mm=600,body_variant_id='front')
    scene={'items':[first]}
    appearances=[{},
                 {'front':{'visual':{'render_color':'#bc302c'}}},
                 {'front':WORKTOP}]
    covers=[]
    for stock in appearances:
        with ZipFile(BytesIO(render('Кухня',scene,{},stock))) as packet:
            covers.append(PdfReader(BytesIO(packet.read(FILES[1]))).pages[0])
    assert overview_marks(covers[0])==overview_marks(covers[1])==overview_marks(covers[2])
    plain, red, texture=(page.images[0].image for page in covers)
    center=(red.width//2,red.height//2)
    r,g,b=red.getpixel(center)
    assert r>2*max(g,b) and plain.getpixel(center) != (r,g,b)
    x,y=center
    panel=(x-70,y-80,x+70,y+80)
    assert len(red.crop(panel).getcolors(22400))==1
    assert len(texture.crop(panel).getcolors(22400))>30


def test_turned_corner_and_tall_niches_come_from_saved_model():
    js = """
import {CORNER_VARIANTS,PRODUCTION_MODELS as models,normalizeKitchen,cornerReturnPlacement}
  from './backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {kitchenFields,kitchenSpec} from './backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {prepareAssistantPlan} from './backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {StateAdapter} from './backend/v2/cabinet_assets/planner/state-adapter.mjs';
const room={width:5000,depth:3600,height:2700,setup_complete:true};
const state={room,items:[]};
const adapter=new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,
  selected:()=>null,select(){},refresh(){},material:()=>null});
const pinned=(id,key,name,at)=>{
  const p=models[id];
  return normalizeKitchen({item_id:key,name,module_type:'base_cabinet',bazis_id:id,
    bazis_file:p.source_file,bazis_sha256:p.source_sha256,bazis_resize:true,width:p.native_defaults.width,
    height:820,body_height:720,base_height:100,depth:510,base:'plinth',countertopJoint:'euro',...at});
};
const id=CORNER_VARIANTS.find(v=>v.side==='left'&&v.purpose==='sink'&&v.door_count===1).id;
const corner=pinned(id,'corner','Угловая тумба',{x:-1600,z:-1545,rotation:0});
const returning=cornerReturnPlacement(corner,pinned('bazis.0211e4f77fc4','return','Возврат',{x:0,z:0,rotation:0}));
const fields=kitchenFields('tall-appliance');
const plan=prepareAssistantPlan(adapter,{action:'create',spec:kitchenSpec(fields)},
  {id:'tall',cabinetName:'Пенал под технику'});
const fridge=prepareAssistantPlan(adapter,{action:'create',spec:kitchenSpec(kitchenFields('tall-fridge'))},
  {id:'fridge',cabinetName:'Пенал под холодильник',rowPosition:{x:1400,z:1000,rotation:0,elevation_mm:0}});
console.log(JSON.stringify({items:[corner,returning,...plan.items,...fridge.items],room}));
"""
    scene = json.loads(subprocess.check_output(['node','--input-type=module','-e',js],cwd=ROOT))
    source = prepare(scene,production=True)
    views,owners = build_views(source)
    assert owners['corner'].frame.angle != owners['return'].frame.angle
    assert owners['tall:bottom'].mark == 'M1' and owners['return'].mark == 'M4'
    worktops = [s for view in views for s in view.solids if s.kind=='counter']
    assert len(worktops)==2
    assert sum(len(s.part['drawing']['joints']) for s in worktops)>=1
    heights = {n['name']:n['height'] for n in source.geometry['technical']['niches']}
    assert heights['Духовка']==595 and heights['СВЧ']==380 and heights['Холодильник']>1800
    plans, _, _ = documents(render('Угловая кухня с пеналом',scene,{}))
    assert sum('Внутреннее устройство' in page for page in plans)>=2
    assert any('Стык в плане' in page and 'Сечение по толщине' in page for page in plans)
    niches = next(page for page in plans if 'Пеналы · внутреннее устройство' in page)
    assert '564 × 595' in niches and '564 × 380' in niches and 'Пенал под холодильник' in niches


def test_drawer_grain_matches_doors_for_wide_and_narrow_facades():
    from types import SimpleNamespace
    from backend.v2.production_drawing_overview import grain_axis

    for suffix, axis, direction in [('drawer-0-0-face', 'front', 1), ('door-left', 'front', 1),
                                     ('drawer-0-0-bottom', 'horizontal', 0), ('drawer-0-0-rear', 'back', 0)]:
        panel = SimpleNamespace(part={'id':'group:'+suffix, 'role':'blank', 'drawing':{'axis':axis}})
        assert grain_axis(panel, [(0,597),(0,173),(0,18)]) == direction
