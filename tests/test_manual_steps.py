from io import BytesIO

from pypdf import PdfReader
from reportlab.lib.units import mm

from backend.v2.production_drawing_pack import render
from tests.test_manual_assembly import shelf_case, workshop_scene, gola_item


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
