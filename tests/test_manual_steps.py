from io import BytesIO

from pypdf import PdfReader
from reportlab.lib.units import mm

from backend.v2.production_drawing_pack import render
from tests.test_manual_assembly import shelf_case, workshop_scene, gola_item
from backend.v2.manual_assembly_steps import step_fasteners
from backend.v2.installation_elevations import end_contacts
from types import SimpleNamespace


def extract(scene):
    data = render('Сборка',scene,{},version=4,edition=True,book='steps')
    pdf = PdfReader(BytesIO(data))
    for page in pdf.pages:
        width,height = sorted((page.mediabox.width/mm,page.mediabox.height/mm))
        assert abs(width-210)<.02 and abs(height-297)<.02
    return [page.extract_text() for page in pdf.pages]


def test_steps_supplement_the_standard_a4_sheet_and_preserve_marks():
    scene=shelf_case(6)
    face,body,shelves=extract(scene)
    assert 'не сверлить' in face
    assert 'Шаг 1 из 2' in body and 'Шаг 2 из 2' in shelves
    for i in range(1,11):
        mark='M1-'+str(i).zfill(2)
        assert mark in face
        assert mark in (body if i<=4 else shelves)


def test_installed_bounds_and_drawer_continuations_render_for_multi_product():
    data=extract(workshop_scene())
    plan, = [sheet for sheet in data if 'Положение изделий' in sheet]
    assert 'Слева' in plan and 'Сзади' in plan and 'Низ' in plan and 'Верх' in plan
    drawers=[p for p in data if 'Шуфляды · группа' in p]
    assert len(drawers)>=2
    assert all('Разнесённый вид' in p for p in drawers)


def test_native_module_schedule_is_not_multiplied_on_every_step():
    pages = extract({'items':[gola_item()]})
    assert not any('Крепёж и фурнитура по деталям шага' in p for p in pages)
    assert any('Количество на весь модуль' in p for p in pages)


def test_confirmed_component_counts_are_filtered_after_matching(monkeypatch):
    seen = []
    def per_piece(items, *, source_ids):
        seen.append((items,source_ids))
        return [{'name':'Петля','article':'447','installed':'2 шт.'}] if 'u:door' in source_ids else []
    monkeypatch.setattr('backend.v2.manual_assembly_steps.module_rows',per_piece)
    parts = [{'mark':'M1-'+str(n), 'id':k, 'source_item_id':k} for n,k in enumerate(['u:door','u:bottom'])]
    data = {'items':[{'item_id':p['id']} for p in parts], 'parts':parts}
    module = SimpleNamespace(view=SimpleNamespace(data=data),hardware=[('5','Петля · 447','4 шт.')])
    assert step_fasteners(module,[SimpleNamespace(part=parts[0])]) == [('5','Петля · 447','2 шт.')]
    assert seen == [(data['items'],{'u:door'})]
    data['parts'].append({**parts[0], 'mark':'M1-09'})
    assert not step_fasteners(module,[SimpleNamespace(part=parts[0])])


def test_machining_detail_in_steps_uses_same_panel_mark_as_manual():
    scene = shelf_case(3)
    scene['items'][0]['blank_cutouts'] = [dict(kind='rect',x=70,y=320,w=90,h=95,fromX=False,fromY=False)]
    sheets = extract(scene)
    job, = [p for p in sheets if 'Узлы обработки' in p]
    assert 'M1-01' in job and '90' in job and '95' in job
    assert 'НА СОГЛАСОВАНИЕ' in job and 'Прямоугольный вырез' in job


def test_measure_end_contact_requires_one_kind_one_depth_and_no_gap():
    left = ('Цоколь','M1-03',(45,0,1240,97,521,18))
    right = ('Цоколь','M2-09',(1285,0,700,97,521,18))
    assert list(end_contacts([left,right])) == [('M1-03','M2-09','Цоколь',(1285,0,0,97,521),1240,700)]
    for bad in [('Закладная',*right[1:]),('Цоколь','M2-09',(1286,0,700,97,521,18)),
                ('Цоколь','M2-09',(1285,0,700,97,522,18)),('Цоколь','M2-09',(1285,0,700,97,521,16))]:
        assert not list(end_contacts([left,bad]))
