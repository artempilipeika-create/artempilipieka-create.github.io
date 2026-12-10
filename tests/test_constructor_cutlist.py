from io import BytesIO
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from backend.v2.commercial_dimensions import GLUED_FINISHED_SIZES
from backend.v2.constructor_cutlist import DETAIL_HEADERS, MAIN, SHEET, render
from backend.v2.excel_import import parse
from backend.v2.xlsx import read_workbook
from tests.test_wardrobe_estimate import panel


def test_workshop_sheet_has_exact_columns_and_printable_material_groups():
    board = dict(panel(), name='Левая боковая', x=-600, z=0, blank_edge_code='1001', production_note='Сверить текстуру')
    second = dict(board, item_id='second', name='Полка', x=600, blank_thickness_mm=16, production_note='=Примечание')
    boards = [second, dict(board, item_id='another', name='Правая боковая', x=0), board]
    data = render('Проверка', {'items': boards}, {str(board['body_variant_id']): 'Плита'}, 'Телефон')
    ns = {'m': MAIN}

    with ZipFile(BytesIO(data)) as book:
        xml = ET.fromstring(book.read('xl/workbook.xml'))
        assert len(xml.findall('m:sheets/m:sheet', ns)) == 1
        assert xml.findtext('m:definedNames/m:definedName', namespaces=ns) == "'Деталировка'!$A$1:$J$9"
        sheet = ET.fromstring(book.read('xl/worksheets/sheet1.xml'))
        assert [c.get('ref') for c in sheet.findall('m:mergeCells/m:mergeCell', ns)] == [
            'A1:J1', 'A2:J2', 'A4:J4', 'A7:J7', 'A8:J8']
        assert not sheet.findall('.//m:f', ns)

    def values(number):
        row = sheet.find(f"m:sheetData/m:row[@r='{number}']", ns)
        return [float(cell.findtext('m:v', namespaces=ns)) if cell.find('m:v', ns) is not None
                else cell.findtext('m:is/m:t', namespaces=ns) for cell in row]

    assert values(1)[0] == 'Телефон'
    assert values(2)[0] == 'Заказ Проверка'
    assert values(3) == ['Позиция', 'Наименование', 'Длина (Х)', 'Ширина (У)', 'Количество', 'Х1', 'Х2', 'Y1', 'Y2', 'Комментарий']
    assert values(4)[0] == 'Плита - 18мм'
    assert values(5) == ['M1-01', 'Боковина левая', 599.2, 399.2, 1, 'x', None, None, 'y', 'Сверить текстуру']
    assert values(6) == ['M2-01', 'Боковина правая', 599.2, 399.2, 1, 'x', None, None, 'y', 'Сверить текстуру']
    assert values(8)[0] == 'Плита - 16мм'
    assert values(9) == ['M3-01', 'Полка', 599.2, 399.2, 1, 'x', None, None, 'y', '=Примечание']


def test_glued_workshop_row_keeps_finished_dimensions_when_imported():
    solid = dict(panel(), x=0, z=0, blank_edge_code='1001')
    glued = dict(solid, item_id='glued', x=600, height=36, blank_thickness_mm=36, blank_lamination='glued_18_18')
    workbook = read_workbook(render('Склейка', {'items': [solid, glued]}, {solid['body_variant_id']: 'ЛДСП 621 PO'}))
    template = dict(headers=dict(zip('ABCDEFGHIJ', DETAIL_HEADERS)),
                    sheet_policy={'mode': 'named', 'sheets': [SHEET], 'header_row': 3},
                    mapping=dict(zip(('position','name','length','width','qty','L1','L2','W1','W2','comments'), 'ABCDEFGHIJ')),
                    inheritance={'enabled': True, 'confirmed': True, 'material_blocks': True, 'blank_resets': True,
                                 'size_basis': 'blank', 'default_texture': 'length'},
                    edge_dictionary={'x':'present', 'y':'present', '':'none'}, units={'length':'mm','width':'mm'})
    rows = parse(workbook, template, [SHEET])['rows']
    first, second = [row['values'] for row in rows if row['disposition']=='valid']
    assert first['material']==second['material']=='ЛДСП 621 PO - 18мм'
    assert first['size_basis']=='blank'
    assert second['size_basis']=='finished' and GLUED_FINISHED_SIZES in second['comments']
    assert (float(second['length']),float(second['width']),second['qty'])==(600,400,1)


def test_release_cut_row_uses_rough_gluing_size_and_the_width_frozen_in_the_quote():
    from backend.v2.assembly_documents import prepare
    from backend.v2.commercial_dimensions import glue_tape_key
    from backend.v2.project_sales_release import part_rows

    glued = dict(panel(), item_id='glued', x=0, z=0, height=36, blank_thickness_mm=36, blank_lamination='glued_18_18',
                 blank_edge_code='1000')
    variant = glued['body_variant_id']
    source = prepare({'items': [glued]})
    widths = {glue_tape_key(variant, glued['blank_edge_thickness_mm']): '45'}
    row, = part_rows(source,{variant:'Плита'},frozen_glue_widths=widths)
    assert row['part_id']=='glued'
    assert row['finished']==(600,400,36) and row['cut']==(620,420,18)
    assert row['edges'][0]['tape_width']=='45'
