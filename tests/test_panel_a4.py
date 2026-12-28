from io import BytesIO

import pytest
from pypdf import PdfReader
from reportlab.lib.units import mm

from backend.v2.panel_a4 import render
from tests.test_manual_assembly import shelf_case, native
from tests.test_assembly_workshop import gola_item


def pages(scene, **pick):
    data = render('Сборка', scene, {}, 7, **pick)
    pdf = PdfReader(BytesIO(data))
    for page in pdf.pages:
        assert abs(page.mediabox.width/mm-297) < .02
        assert abs(page.mediabox.height/mm-210) < .02
    return [p.extract_text() for p in pdf.pages]


def test_panel_selection_and_refusal_of_unknown_positions():
    scene = shelf_case()
    scene['items'][0]['blank_edge_code'] = '1000'
    page, = pages(scene, item_id='unit:left')
    assert 'Стойка левая' in page and 'Стойка правая' not in page
    assert '1000' in page and 'передний' in page and 'не сверлить' in page
    with pytest.raises(ValueError):
        pages(scene, mark='M1-999')
    with pytest.raises(ValueError):
        pages(scene)


def test_native_attached_only_to_exact_board_and_positive_entry():
    report = native()
    face, drill = pages(shelf_case(), mark='м1-01', native_report=report)
    assert 'Карта присадки' in face and drill.count('Ø5 × 12') == 8
    for hole in report['panels'][0]['holes']:
        hole['dz'] = -1
    page, = pages(shelf_case(), mark='M1-01', native_report=report)
    assert 'не сверлить' in page
    report = native()
    report['panels'][0]['size'][1] += 1
    page, = pages(shelf_case(), mark='M1-01', native_report=report)
    assert 'не сверлить' in page


def test_a4_shows_profile_and_exact_machining():
    it = gola_item()
    sheets = pages({'items':[it]}, item_id=it['item_id'])
    assert len(sheets) > 1
    view, detail = pages({'items':[it]}, mark='M1-05')
    assert 'Вид на пласть' in view and 'Боковая' in view
    assert 'L · верхний угол' in detail and 'C · вырез в переднем торце' in detail
    assert 'Вырезать насквозь 18 мм' in detail and 'R5' in detail
