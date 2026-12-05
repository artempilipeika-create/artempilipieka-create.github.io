from io import BytesIO
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from backend.v2.constructor_cutlist import MAIN, render
from tests.test_wardrobe_estimate import panel


def test_workshop_sheet_has_exact_columns_and_printable_material_groups():
    board = dict(panel(), blank_edge_code='1001', production_note='Сверить текстуру')
    second = dict(board, item_id='second', blank_thickness_mm=16, production_note='=Примечание')
    boards = [board, dict(board, item_id='another'), second]
    data = render('Проверка', {'items': boards}, {str(board['body_variant_id']): 'Плита'}, 'Телефон')
    ns = {'m': MAIN}

    with ZipFile(BytesIO(data)) as book:
        xml = ET.fromstring(book.read('xl/workbook.xml'))
        assert len(xml.findall('m:sheets/m:sheet', ns)) == 1
        assert xml.findtext('m:definedNames/m:definedName', namespaces=ns) == "'Деталировка'!$A$1:$I$8"
        sheet = ET.fromstring(book.read('xl/worksheets/sheet1.xml'))
        assert [c.get('ref') for c in sheet.findall('m:mergeCells/m:mergeCell', ns)] == [
            'A1:I1', 'A2:I2', 'A4:I4', 'A6:I6', 'A7:I7']
        assert not sheet.findall('.//m:f', ns)

    def values(number):
        row = sheet.find(f"m:sheetData/m:row[@r='{number}']", ns)
        return [float(cell.findtext('m:v', namespaces=ns)) if cell.find('m:v', ns) is not None
                else cell.findtext('m:is/m:t', namespaces=ns) for cell in row]

    assert values(1)[0] == 'Телефон'
    assert values(2)[0] == 'Заказ Проверка'
    assert values(3) == ['№', 'длина (Х)', 'ширина (У)', 'кол-во', 'Х1', 'Х2', 'Y1', 'Y2', 'Примечание']
    assert values(4)[0] == 'Плита - 18мм'
    assert values(5) == [1, 599.2, 399.2, 2, 'x', None, None, 'y', 'Сверить текстуру']
    assert values(7)[0] == 'Плита - 16мм'
    assert values(8) == [1, 599.2, 399.2, 1, 'x', None, None, 'y', '=Примечание']
