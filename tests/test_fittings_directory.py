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


def test_blum_assembly_status_never_spreads_to_shelves_or_sibling_models():
    rows=[row for row in json.loads(catalogue()) if row[0]=='Blum']
    assert len(rows)==2359
    kits=[r for r in rows if r[8] and len(r)==9]
    assert len(kits)==79
    assert len({sku for r in kits for sku in r[8]})==64
    assert all(r[5] and len(r[8])==1 and 'полка' not in r[2].lower() and 'Внутр.' not in r[2] for r in kits)
    assert sum('550F3000T' in r[8] for r in rows)==1
    assert sum('760H5000S' in r[8] for r in rows)==2


def test_blum_box_directory_uses_exact_kit_rows_and_only_runner_or_side_skus():
    from backend.v2.assistant_model import METAL_DRAWER_KITS as products
    rows=[r for r in json.loads(catalogue()) if r[0]=='Blum']
    seen=set()
    for key,product in products.items():
        if not product.get('box'):
            continue
        for kit in product['sizes'][0]['kits']:
            pos=kit['row']
            assert pos not in seen
            seen.add(pos)
            row=rows[pos]
            assert row[9]==key and row[5] and row[8][0]==kit['hardware'][0]['article'].split()[0]
            assert product['name'] in row[2] and product['finish'] in row[2]
            assert all(code[4:7]==str(kit['length']) for code in row[8])
            assert kit['fragment']['original']==kit['fragment']['sha']
            assert kit['boards']['bottom']['h']==kit['boards']['rear']['d']==product['stock']
    assert len(seen)>500
    assert not any(r[8] for r in rows if 'мойку' in r[2])

def test_mounting_notes_are_scoped_to_native_assembly():
    rows = json.loads(catalogue())
    restricted = {'read', 'cup', 'h2410', 'outer', 'strip'}
    for row in rows:
        assert set(row[8]).issubset(row[3])
        if len(row) == 9:
            continue
        if len(row) == 11:
            assert row[0] == 'Blum' and not row[8] and row[9] in {'box-copy','box-base','box-axes','box-inner','box-sink'}
            assert len(row[10]) == 2 and row[10][1] in row[3]
        else:
            assert len(row) == 10
        if row[0]=='Blum' and row[9].startswith('clip-'):
            sku = row[9].removeprefix('clip-').removesuffix('-ONS')
            assert row[5] and row[8] == [sku]
            assert row[3] == [sku] + {'70T453T.TLMB':['71B453T'], '71B3580':['71B3590'], '71T7500N':['175H3100']}.get(sku, [])
            continue
        if row[0]=='Blum' and row[9].startswith(('tb-','lb-','mb-')):
            assert row[5] and row[8] and 'ЛДСП' in row[2]
            continue
        if row[0]=='Blum' and row[9].startswith('box-'):
            assert not row[8]
            continue
        if row[9] in restricted or row[9] == 'kd16':
            assert not row[8]
        else:
            assert row[9] in {'sensys', 'sensys95', 'h2510', 'gap1', 'glass6', 'glass8', 'shelf38', 'shelf41', 'shelf42'}
            assert row[8]
    assert {s for r in rows if len(r) == 10 and r[9] == 'sensys95' for s in r[8]} == {'9090260','9090261'}
    assert any('H302A02/2410' in r[3] and not r[8] and r[9]=='h2410' for r in rows)
    assert any(r[8]==['H302A02/2510'] and r[9]=='h2510' for r in rows)
    strips = [r for r in rows if len(r) == 10 and r[9] == 'shelf38']
    assert len(strips) == 14 and all(r[0] == 'Hettich' and r[5] and len(r[8]) == 2 for r in strips)
    assert len({sku for r in strips for sku in r[8]}) == 28
    shelves = [r for r in rows if '9047735' in r[3] and len(r) == 10]
    assert any(r[9] == 'outer' and not r[8] for r in shelves)
    assert any(r[9] == 'shelf41' and '9047735' in r[8] for r in shelves)
    assert any(r[0] == 'BOYARD' and 'H319A02' in r[3] and r[9] == 'cup' for r in rows)
    assert any('9071205' in r[8] and r[9] == 'sensys' for r in rows)


def test_slash_codes_are_searchable_without_activating_unqualified_mounts():
    rows = json.loads(catalogue())
    for maker, code in [('BOYARD','H641C02/2110'), ('BOYARD','N330BL.2/100'), ('Gamet','UG4104/128')]:
        assert any(r[0] == maker and code in r[3] and code not in r[8] for r in rows)


def test_blum_special_doors_bill_and_pictures_follow_actual_mount():
    from backend.v2.three_d_document import hardware_for, module_contents
    from backend.v2.assistant_model import DoorHingeSetting
    from backend.v2.customer_hardware_pdf import pictures
    import pytest
    images, _ = pictures()
    spec = dict(width=450, height=610, thickness=18, front=dict(swing='left',offset=90))
    door = dict(item_id='qa:door-left',module_type='blank',blank_axis='front',width=447,height=607,depth=6,
                blank_front_material='glass',assistant_carcass=dict(group_id='qa',spec=spec))
    def select(**fitting):
        special = dict(kind='glass',material='glass',production=True,thickness=6,**fitting)
        setting = dict(article='71B3550',manual=True,special=special)
        DoorHingeSetting.model_validate(setting)
        spec['front']['hinges']={'door-left':setting}
        rows,note=hardware_for(door)
        assert not note
        return {r['article']:r['qty'] for r in rows}
    for article in ('75T4100','75T4200','75T4300'):
        for plate in (['175H3100'] if article=='75T4300' else ['175H3100','175H3130']):
            assert select(glassArticle=article,glassPlate=plate)=={article:2,plate:2,'84.4140':2}
            assert 'Ø26' in module_contents(door)
            assert images[article].is_file()
    with pytest.raises(ValueError):
        select(glassArticle='75T4300',glassPlate='175H3130')
    with pytest.raises(ValueError):
        select(glassArticle='75T4200',reversePlate='175M4C20')
    for plate,dist in [('175M4C20','21,5'),('175M4C20N','22,5')]:
        assert select(reversePlate=plate)=={'71B9750':2,plate:2}
        assert dist in module_contents(door) and 'без сверления' in module_contents(door)
    assert select()=={'71B4500C':2,'70T4568C-V25SMNI':2,'175H3100':2}
    for sku in ('175L6000.21MPL','175L6030.21MPL','175M4C20','175M4C20N','79B9950'):
        assert images[sku].is_file()


def test_hinge_switch_replaces_bill_of_materials_plate_and_picture():
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from backend.v2.cabinet_ui import router
    from backend.v2.customer_hardware_pdf import pictures
    from backend.v2.three_d_document import hardware_for
    from backend.v2.assistant_model import DOOR_HINGES

    app = FastAPI()
    app.include_router(router())
    client = TestClient(app)
    images, sources = pictures()
    spec = dict(width=540, height=720, thickness=18, front=dict(swing='left',offset=90))
    door = dict(item_id='qa:door-left',module_type='blank',blank_axis='front',width=537,height=717,depth=18,
                assistant_carcass=dict(group_id='qa',spec=spec))
    for sku,plate in [('9090260','9071577'),('9090261','9071698'),('H301A02/0910/BN',None),
                      ('H302A02/2510',None),('ZM-DCHC09-3DBEO',None),('ZM-DCHC09-3DZEO',None)]:
        spec['front']['hinges'] = {'door-left':dict(article=sku,manual=True)}
        rows,note = hardware_for(door)
        assert not note
        assert [(r['article'],r['qty']) for r in rows] == [(sku,2)] + ([(plate,2)] if plate else [])
        fit = DOOR_HINGES[sku]
        response = client.get(fit['photo'])
        assert response.status_code == 200 and response.content == images[sku].read_bytes()
        assert sources[sku] == fit['photoSource']
    from backend.v2.assistant_model import BLUM_PLATES
    for sku in ('71B3590','71B3690','71B3790'):
        for plate in ('174H7100E','177H3100E'):
            spec['front']['hinges'] = {'door-left':dict(article=sku,manual=True,plate=plate)}
            rows,note = hardware_for(door)
            assert not note
            expected = [(sku,2),(plate,2)]
            if sku == '71B3690':
                expected.append(('70T3553',2))
            assert [(r['article'],r['qty']) for r in rows] == expected
            for record in (DOOR_HINGES[sku], BLUM_PLATES[plate,'NI']):
                preview = client.get(record['photo'])
                assert preview.status_code == 200 and preview.content.startswith(b'\x89PNG')
    assert client.get(BLUM_PLATES['174H7100E','ONS']['photo']).status_code == 200
    assert 'H302A02/2410' not in DOOR_HINGES


@pytest.mark.parametrize('system', ['lb-m-c16','lb-m-i-c16','lb-f-o16'])
def test_legrabox_500_purchasing_preserves_the_physical_kit(system):
    from backend.v2.assistant_model import METAL_DRAWER_KITS
    from backend.v2.sales_hardware import LEGRABOX_F500_PARTS, purchasing_rows
    from backend.v2.sink_drawers import BLACK_M500_PAIR, BLACK_M500_SIDES, BLACK_COVERS
    kit = next(k for k in METAL_DRAWER_KITS[system]['sizes'][0]['kits'] if k['length'] == 500)
    physical = [dict(r,qty=r['quantity']) for r in kit['hardware']]
    parts = {r['article']:r['qty'] for r in physical}
    buy, _ = purchasing_rows(dict(module_type='blank', drawer_kit=dict(system=system)), physical)
    assert {r['article']:r['qty'] for r in physical} == parts
    if system == 'lb-f-o16':
        assert parts.pop('770F5002S Z R+L V1 OG-M') == 1
        parts.update({sku:n for sku,_,n in LEGRABOX_F500_PARTS})
    else:
        for code in BLACK_M500_SIDES:
            assert parts.pop(code) == 1
        for code in BLACK_COVERS:
            assert parts.pop(code) == 2
        parts[BLACK_M500_PAIR] = 1
    assert len(buy) == len(parts)
    assert {r['article']:r['qty'] for r in buy} == parts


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


def test_blum_tip_on_means_motion_not_assembly_type():
    rows = [r for r in json.loads(catalogue()) if r[0] == 'Blum']
    assert all(r[1] == 'Направляющие' for r in rows if r[2].startswith(('Направляющая','Направляющие Movento')) and 'TIP-ON' in r[2].upper())
    assert any(r[1] == 'Толкатели' and '956.1002' in r[3] for r in rows)
    assert not any(r[1] == 'Толкатели' and 'AVENTOS' in r[2] for r in rows)
    assert sum(r[1] == 'Направляющие' and bool(r[8]) for r in rows) >= 70


def test_blum_unavailable_box_notes_cannot_override_a_valid_combination():
    rows = [r for r in json.loads(catalogue()) if r[0] == 'Blum']
    blocked = [r for r in rows if len(r) >= 10 and r[9].startswith('box-')]
    assert len(blocked) == 84 and not any(r[8] for r in blocked)
    assert sum(r[9] == 'box-inner' for r in blocked) == 16
    assert sum(r[9] == 'box-sink' for r in blocked) == 47
    assert not any(r[9] == 'box-length' for r in blocked)
    clips = [r for r in rows if len(r)==10 and r[9].startswith('clip-')]
    assert len(clips) == len({r[9] for r in clips}) == 87
    by_id = {r[9][5:]:r for r in clips}
    assert {'199.8130','99B9550','99M9550','79T9550','79B9550-ONS','71B453T-ONS','70T453T.TLMB','71T7500N-ONS','71B3580'} <= by_id.keys()
    assert {'75T4100','75T4200','75T4300','79B9950','175L6000.21MPL','175L6030.21MPL'} <= by_id.keys()
    assert {'175M4C20','175M4C20N'} <= by_id.keys()
    assert '175H9190.22MPL' not in by_id
    ready = [r for r in rows if len(r)==10 and r[8] and not r[9].startswith('clip-')]
    assert len(ready) == 834
    assert len(ready) + len(blocked) == 918
    sinks = [r for r in blocked if r[9] == 'box-sink']
    assert len({r[10][0] for r in sinks}) == 47
    assert all(r[10][0].startswith('sink:') and r[10][1] in r[3] for r in sinks)
    assert any('Z30C000S.22HO-R' in r[3] for r in sinks)
    assert not any('Z30C000S' in r[3] for r in sinks)
    assert rows[1175][9] == 'box-f350' and len(rows[1175]) == 10
    assert '578.4001B' not in rows[1710][3] and '578.4001M' in rows[1710][8]
    links = [r for r in blocked if len(r) == 11 and r[9] != 'box-sink']
    assert len(links) == 36
    for row in links:
        system, runner = row[10]
        matches = [r for r in ready if r[9] == system and runner in r[8]]
        assert len(matches) == 1 and runner in row[3]
        assert 'ЛДСП 16 мм' in matches[0][2]
    grey550 = [r for r in ready if r[9].startswith('tb-') and 'Серый металлик' in r[2] and ' · 550 мм · ' in r[2]]
    assert len(grey550) >= 15 and not any('378M5002SA' in r[3] for r in grey550)
    assert sum(r[9].startswith('mb-') and 'внутренний' in r[2] and 'ЛДСП 16 мм' in r[2] for r in ready) == 16
    assert all('18 мм' in r[2] for r in blocked if r[9] == 'box-inner')
    assert any(set(r[3]) & set(b[8]) for r in blocked for b in ready)
