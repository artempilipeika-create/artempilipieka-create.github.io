import json
from io import BytesIO
from zipfile import ZipFile

import pytest
from backend.v2.fittings_directory import catalogue, parse_prices


def test_directory_has_no_source_paths():
    data = catalogue()
    rows = json.loads(data)
    assert len(rows) == 19230
    assert len({r[0] for r in rows}) == 38
    assert any(r[0]=='Gamet' and r[6]=='МДМ' for r in rows)
    assert all(r[0]=='Cinetto' for r in rows if 'Cinetto' in r[2] and r[6]=='МДМ')
    assert sum(r[0]=='Прочие' for r in rows)==413
    assert sum(r[7]=='База BOYARD' for r in rows)==1032
    assert any(r[0]=='BOYARD' and r[3]==['RT021BL.1/000/160'] for r in rows)
    assert not any('KIMANA' in r[2] and r[0]=='BOYARD' for r in rows)
    assert b'.fr3d' not in data.lower() and b'@' not in data
    assert any(r[0]=='Blum' and '79T8500' in r[3] and r[5] for r in rows)


def test_mounting_notes_are_scoped_to_native_assembly():
    rows = json.loads(catalogue())
    restricted = {'read', 'cup', 'outer', 'strip'}
    for row in rows:
        assert set(row[8]).issubset(row[3])
        if len(row) == 9:
            continue
        assert len(row) == 10
        if row[9] in restricted or row[9] == 'kd16':
            assert not row[8]
        else:
            assert row[9] in {'sensys', 'gap1', 'glass6', 'glass8', 'shelf38', 'shelf41', 'shelf42'}
            assert row[8]
    strips = [r for r in rows if len(r) == 10 and r[9] == 'shelf38']
    assert len(strips) == 14 and all(r[0] == 'Hettich' and r[5] and len(r[8]) == 2 for r in strips)
    assert len({sku for r in strips for sku in r[8]}) == 28
    shelves = [r for r in rows if '9047735' in r[3] and len(r) == 10]
    assert any(r[9] == 'outer' and not r[8] for r in shelves)
    assert any(r[9] == 'shelf41' and '9047735' in r[8] for r in shelves)
    assert any(r[0] == 'BOYARD' and 'H319A02' in r[3] and r[9] == 'cup' for r in rows)
    assert any('9071205' in r[8] and r[9] == 'sensys' for r in rows)


def test_preview_preserves_source_rows_and_zero():
    f = BytesIO()
    ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
    with ZipFile(f,'w') as z:
        z.writestr('xl/workbook.xml',f'<workbook xmlns="{ns}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="MF" r:id="w"/></sheets></workbook>')
        z.writestr('xl/_rels/workbook.xml.rels','<Relationships><Relationship Id="w" Target="sheet.xml"/></Relationships>')
        z.writestr('xl/sheet.xml',f'''<worksheet xmlns="{ns}"><sheetData>
            <row r="1"><c r="A1" t="inlineStr"><is><t>Артикул</t></is></c><c r="B1" t="inlineStr"><is><t>Цена</t></is></c></row>
            <row r="4"><c r="A4" t="inlineStr"><is><t>001</t></is></c><c r="B4"><v>0</v></c></row>
            <row r="5"><c r="A5"><v>12</v></c><c r="B5"><f>1+2</f><v>3</v></c></row>
            <row r="8"><c r="A8"><v>42</v></c><c r="B8"><v>-100</v></c></row>
            </sheetData></worksheet>''')
    result = parse_prices(f.getvalue())
    assert result['rows']==[['MF',4,'','001','0.0000','BYN']]
    assert [r[1] for r in result['issues']]==[5,8]
    with pytest.raises(ValueError):
        parse_prices(b'not excel')
