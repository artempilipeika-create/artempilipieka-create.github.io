"""Use the browser's generator with synthetic boards, then use the real queue serializer."""
from datetime import datetime, timezone
from decimal import Decimal
import json
import subprocess

import pytest
from pydantic import ValidationError

from backend.v2.assistant_model import DoorHingeSetting
from backend.v2.b3d_station import editable_input, project
from backend.v2.constructor_cutlist import item_panels
from backend.v2.constructor_document import render_document
from backend.v2.estimate_market import EstimateMarket
from backend.v2.kitchen_estimate import audit_parts
from backend.v2.modus_frames import FRAMES, hinge_count
from backend.v2.three_d_api import Scene, normalized_project_scene
from backend.v2.three_d_document import module_materials
from backend.v2.wardrobe_estimate import calculate, ratebook


def example(pair=None, *, vitrine=False, settings=None):
    js = """
    import {wardrobeSpec} from './backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
    import {buildCarcass,placeCarcass} from './backend/v2/cabinet_assets/planner/carcass-model.mjs';
    import {frameSetting} from './backend/v2/cabinet_assets/planner/modus-frame.mjs';
    const hinges={'door-left':frameSetting(process.argv[1]),'door-right':frameSetting(process.argv[2])};
    import {kitchenFields,kitchenSpec} from './backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
    import {mirrorSetting} from './backend/v2/cabinet_assets/planner/modus-frame-ui.mjs';
    function mirroredVitrine(){
        hinges['door-left']=frameSetting('MZ 01',{style:'MZR 02',row:1,divs:[330]});
        const fields={...kitchenFields('wall-vitrine'),width:806,height:1003,
                      vitrineLeftWidth:372.5,hingeSettings:hinges};
        const original=kitchenSpec(fields);
        hinges['door-right']=mirrorSetting(original.front,...buildCarcass(original).doors);
        return kitchenSpec(fields);
    }
    if(process.argv[4])Object.assign(hinges,JSON.parse(process.argv[4]));
    const spec=process.argv[3]==='vitrine'?mirroredVitrine():wardrobeSpec({width:806,height:process.argv.includes("MF 50")?2103:1003,depth:570,thickness:18,sections:process.argv[4]?2:1,sectionShelves:process.argv[4]?[1,1]:[0],
        back:true,front:{swing:'pair',offset:90,autoHinges:true,hinges}});
    const group_id='ebd98a20-11cb-4a2d-b06f-2ae52719f782',position={x:850,z:970,rotation:90,elevation_mm:0};
    const built=buildCarcass(spec,{idPrefix:group_id});
    const items=placeCarcass(built,position).map(p=>({...p,assistant_carcass:{spec,group_id,position}}));
    console.log(JSON.stringify({schema_version:2,room:{width:5000,depth:3800,height:2700},items}));
    """
    scene = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', js, *(pair or ('MF 35','MF 60')), 'vitrine' if vitrine else 'wardrobe', json.dumps(settings) if settings else '']))
    materials = {}
    for it in scene['items']:
        if not it.get('blank_front_frame') and it['blank_thickness_mm'] != 4:
            t = it['blank_thickness_mm']
            key = f'188922f2-7f38-47cc-a025-3a8b4618be{t:02}'
            it['body_variant_id'] = key
            materials[key] = dict(thickness=t, name=f'QA board {t}')
    return scene, materials


def test_frame_glass_profiles_and_station():
    data, materials = example()
    saved = Scene.model_validate(data).model_dump(mode='json')
    scene = normalized_project_scene(Scene.model_validate(saved).model_dump(mode='json'))
    doors = {p['blank_front_frame']: p for p in scene['items'] if p.get('blank_front_frame')}
    for sku, dims in [('MF 35', (393, 993)), ('MF 60', (334, 994))]:
        [pane] = item_panels(doors[sku], {})
        assert (pane['width'], pane['length']) == dims
        assert pane['glass'] and pane['thickness'] == 4 and not pane['edges']
        assert len(module_materials(doors[sku], None, None)) == 5
    quote = calculate(scene, include_module_breakdown=True)
    hardware = {r['article']: r for r in quote['groups']['hardware']['rows']}
    assert not quote['complete'] and 'Z1' not in hardware
    for sku, qty in [('MF 30', 1.8), ('MF 35', 1), ('MF 62', .9864), ('MF 61', .9864), ('MF 60', .7938)]:
        assert hardware[sku]['qty'] == pytest.approx(qty)
        assert hardware[sku]['amount'] > 0 and not hardware[sku]['reason']
    assert hardware['175H3100-ONS']['qty'] == 6
    assert hardware['71T950A-ONS']['qty'] == hardware['71B3550-ONS']['qty'] == 3
    row = dict(scene=scene, project_name='Frame QA', submitted_at=datetime.now(timezone.utc))
    doc = json.loads(render_document(row, materials, editable_b3d=True))
    assert not editable_input(doc)
    batch = json.loads(project(doc))['items']
    metal = [p for p in batch if p.get('modus_frame')]
    assert {p['modus_frame']['side'] for p in metal} == {'left', 'right'}
    assert len(metal) == 2 and not any(p.get('wardrobe_z1_front') for p in batch)
    for p in metal:
        sku = p['modus_frame']['code']
        assert p['source_sha256'] == FRAMES[sku]['sha']
        mounts = [r for r in batch if r.get('joined_panel_id') == p['blank_item_id']]
        assert len(mounts) == 6 and all(m['hinge_variant'] == FRAMES[sku]['article'] for m in mounts)
    doors['MF 35']['blank_front_frame'] = 'Z1'
    with pytest.raises(ValidationError):
        Scene.model_validate(scene)


@pytest.mark.parametrize('code', ['Z1', *FRAMES])
def test_glass_audit_and_cutlist_use_blank_not_preview(code):
    profile = FRAMES.get(code, {'dx': 27.5, 'dy': 27.5})
    item = dict(item_id='s:door-left', name='Glass', module_type='blank', blank_front_frame=code,
                width=600, height=18, blank_width_mm=400, blank_length_mm=1000, blank_thickness_mm=18)
    row, = audit_parts([item], {'sheets': []})
    pane, = item_panels(item, {})
    assert row['size'] == [pane['length'], pane['width'], pane['thickness']] == [
        round(1000 - profile['dy'], 3), round(400 - profile['dx'], 3), 4]
    assert row['edges'] == pane['edges'] == []
    assert row['material'] == 'Стекло'


def test_blum_compatibility_and_limits():
    assert len(FRAMES) == 17
    for name, profile in FRAMES.items():
        setting = dict(modusFrame=name, article=profile['article'], plate='175H3100')
        assert DoorHingeSetting.model_validate(setting).modusFrame == name
        assert hinge_count(name, 400, 1000) == 3
        with pytest.raises(ValueError):
            hinge_count(name, profile['maxW'] + 1, 1000)
        with pytest.raises(ValueError):
            hinge_count(name, 400, profile['maxH'] + 1)
        for bad in [dict(plate='173H7100'), dict(push=True), dict(modusFrame='MF 10'), dict(article='112595')]:
            with pytest.raises(ValidationError):
                DoorHingeSetting.model_validate({**setting, **bad})
    assert FRAMES['MZ 07']['article'] == '71B950A'
    assert hinge_count('MF 60', 400, 2200) == 5


def quote_pair(code, overrides=None, personal=None, *, handles=None, rates=None):
    data, _ = example((code, code))
    if handles:
        for item in data['items']:
            hinges = item['assistant_carcass']['spec']['front']['hinges']
            for key, option in handles.items():
                hinges[key]['modusHandle'] = option
    # Price just the two framed leaves. The corpus in example() has invented board ids.
    leaves = [p for p in data['items'] if p.get('blank_front_frame')]
    quote = calculate(dict(items=leaves, materialPriceOverrides=overrides or {}), markup=15, rates=rates,
                      market=EstimateMarket('BYN', 'BYN', personal or {}, None), include_module_breakdown=True)
    assert quote['complete'] and quote['missing'] == 0
    assert sum(Decimal(str(g['total'])) for g in quote['groups'].values()) == Decimal(str(quote['total']))
    assert quote['modules'][0]['total'] == quote['total']
    return {r['key']: r for g in quote['groups'].values() for r in g['rows']}


@pytest.mark.parametrize('code', FRAMES)
def test_price_each_modus_leaf_once_with_glass_fittings_and_machining(code):
    rows = quote_pair(code)
    assert all(r['amount'] > 0 and not r['reason'] for r in rows.values())
    assert all(r['source'] and r['reference'] for k,r in rows.items() if k.startswith('modus-'))
    assert rows['modus-assembly']['base'] == 50.00
    assert rows['modus-hinge']['base'] == 49.98
    assert rows['modus-hinge']['qty'] == rows[FRAMES[code]['article']+':pcs']['qty'] == 6
    # The 12 pilots in the cabinet sides are separate. No second charge for metal or glass.
    assert {k:r['qty'] for k,r in rows.items() if k.startswith('drill')} == {'drill:2:blind': 12}
    assert {k for k in rows if k.startswith('modus-') and not k.startswith(('modus-frame:', 'modus-part:'))} == (
        {'modus-hinge','modus-assembly'} | ({'modus-polish-4'} if code in ('MZ 10','MZ 12') else set()))
    perimeter = (1400 - FRAMES[code]['dx'] - FRAMES[code]['dy']) * 4 / 1000
    assert rows['glass-cut-4']['qty'] == pytest.approx(perimeter)
    parts = {r['article']:r['qty'] for k,r in rows.items() if k.startswith('modus-part:')}
    if code == 'MF 60':
        assert parts == {'MF 60 3.5x30': 12}
    else:
        if code.startswith('MF'):
            assert parts.pop('MF 30/31/32') == 8
            assert parts.pop('MF 30 M4x8') == 32
            assert rows['modus-part:MF 30 M4x8']['baseUnit'] == .0308
        else:
            assert parts.pop('СП01 MODUS' if code in ('MZ 01','MZ 02','MZ 07') else 'СП MODUS') == 8
        if code in ('MZ 10','MZ 12'):
            assert rows['modus-polish-4']['qty'] == pytest.approx(perimeter)
            assert rows['modus-polish-4']['baseUnit'] == 13
        else:
            assert parts.pop('MZ 07/17' if code in ('MZ 07','MZ 17') else 'MZ L black') == pytest.approx(perimeter)
        assert not parts
    for k,r in rows.items():
        if k.startswith('modus-frame:'):
            assert r['article'] == k.split(':')[1] and r['unit'] == 'м'
            assert r['baseUnit'] > 0 and r['price_edit']['key'] == 'hardware:m:'+r['article']
    for key, row in rows.items():
        if key.startswith('modus-frame:'):
            assert row['supplier']['url'].startswith('https://modusline.by/catalog/fasadnye-profili-modus/')
            assert row['source'].startswith('https://aks.by/') and '36017' in row['reference']
    if code in ('MZ 09','MF 33','MF 34','MF 35'):
        price = {'MZ 09':22.91, 'MF 33':25.84, 'MF 34':29.17, 'MF 35':20.78}[code]
        row = rows['modus-frame:'+code]
        assert row['baseUnit'] == price and 'сечению' in row['reference']
    assert rows['modus-hinge']['price_edit']['key']=='hardware:pcs:Обработка Modus под петлю'
    assert rows['modus-assembly']['price_edit']['key']=='hardware:pcs:Сборка рамки Modus'


def test_modus_project_and_personal_price_replace_reference_only_for_selected_sku():
    key = 'hardware:m:MF 35'
    account = {key:dict(unit='m', amount='49.5', currency='BYN')}
    project = {key:dict(unit='m', amount='43.9', currency='BYN')}
    for override, price in ((None,49.5), (project,43.9)):
        rows = quote_pair('MF 35', override, account)
        handle = rows['modus-frame:MF 35']
        assert handle['baseUnit'] == price and handle['qty'] == 2 and 'reference' not in handle
        assert rows['modus-frame:MF 30']['baseUnit'] == 20.67
        assert rows['modus-frame:MF 30']['reference']
        assert 'modus-frame:MF 31' not in rows


def test_handles_saved_cut_priced_and_exported_per_leaf():
    data, materials = example(('MZ 01','MZ 13-01'))
    options = [{'style':'MZR 02','row':1,'divs':[330]}, {'style':'MZ 13-01','center':320}]
    for item in data['items']:
        front = item['assistant_carcass']['spec']['front']
        for k, opt in zip(('door-left','door-right'), options):
            front['hinges'][k]['modusHandle'] = opt
    scene = normalized_project_scene(Scene.model_validate_json(json.dumps(data)).model_dump(mode='json'))
    doors = {p['blank_front_frame']: p for p in scene['items'] if p.get('blank_front_frame')}
    pieces = item_panels(doors['MZ 01'], {})
    assert [(p['width'],p['length']) for p in pieces] == [(370,310),(370,650)]
    assert len({p['id'] for p in pieces}) == 2
    from backend.v2.assembly_documents import drawing_panels
    drawing = drawing_panels(doors['MZ 01'], {})
    assert [p['drawing']['size']['y'] for p in drawing] == [310, 650]
    assert [p['drawing']['position']['y']-doors['MZ 01']['elevation_mm'] for p in drawing] == [170,660]
    assert [r['size'] for r in audit_parts([doors['MZ 01']], {'sheets': []})] == [[310,370,4],[650,370,4]]
    assert len(item_panels(doors['MZ 13-01'], {})) == 1
    estimate = calculate(scene, include_module_breakdown=True)
    hardware = {r['article']: r for r in estimate['groups']['hardware']['rows']}
    for sku, qty in [('MZS 01',.362), ('MZS 02',.282), ('MZS',2), ('MZR 02',1), ('MZ 13-01',1)]:
        assert hardware[sku]['qty'] == pytest.approx(qty)
    machining, = [r for r in estimate['groups']['work']['rows'] if r['key']=='modus-divider']
    assert machining['qty'] == 1 and machining['base'] == 13.33
    assert '8 отверстий, из них 6 с зенковкой' in machining['name']
    parts = [hardware[sku] for sku in ('MZS 01','MZS 02','MZS','MZR 02')]
    assert [r['base'] for r in parts] == [3.71, .88, 3.50, 6.74]
    assert sum(Decimal(str(r['base'])) for r in [*parts, machining]) == Decimal('28.16')
    assert all(r['reference'] and not r['reason'] for r in [*parts, machining])
    assert 'MZR 01' not in hardware
    assert hardware['MZ L black']['qty'] == pytest.approx(2*(370+960+362+395+995)/1000)
    assert not any('drilling-unverified:MZ' in r['key'] for r in estimate['groups']['work']['rows'])
    row = dict(scene=scene, project_name='Handle QA', submitted_at=datetime.now(timezone.utc))
    doc = json.loads(render_document(row, materials, editable_b3d=True))
    batch = json.loads(project(doc))['items']
    handles = {p['modus_frame']['side']:p['modus_frame']['handle'] for p in batch if p.get('modus_frame')}
    assert handles == dict(zip(('left','right'),options))


@pytest.mark.parametrize('code,bar,lip', [('MZ 01',19,19), ('MZ 02',19,8), ('MZ 04',50,15), ('MZ 13',45,8)])
def test_price_three_dividers_two_handles_and_no_duplicate_drilling(code, bar, lip):
    from backend.v2.hardware_purchasing import hardware_catalogue
    rows = quote_pair(code, handles={
        'door-left': dict(style='MZR 01', divs=[330,650], row=2),
        'door-right': dict(style='MZR 02', divs=[330], row=1),
    })
    by_article = {r['article']: r for r in rows.values()}
    for article, unit, count, price in [
        ('MZR 01','pcs',1,4.09), ('MZR 02','pcs',1,6.74), ('MZS','pcs',6,1.75),
        ('MZS 01','m',3*(400-2*bar)/1000,10.25), ('MZS 02','m',(3*(400-2*lip)-160)/1000,3.13),
        ('Обработка MZS','pcs',3,13.33),
    ]:
        row = rows['modus-divider'] if article=='Обработка MZS' else by_article[article]
        assert row['qty'] == pytest.approx(count)
        assert row['baseUnit'] == price and row['unitPrice'] == pytest.approx(price * 1.15)
        assert row['source'] and row['reference'] and 'Цена ориентировочная' in row['name']
        key = f'hardware:{unit}:{article}'
        assert row['price_edit']['key'] == key and row['price_edit']['allowed_units'] == [unit]
        entry = hardware_catalogue()[key]
        assert entry['unit'] == unit and entry['catalogue_price'] == price
        if article != 'Обработка MZS':
            assert row['supplier']['name']=='Модус Алюминий'
            assert row['supplier']['url']==entry['supplier']
            assert entry['supplier'].startswith('https://modusline.by/catalog/')
            assert row['source'].startswith('https://aks.by/')
        else:
            assert 'supplier' not in row and '16 мин' in row['reference']
    assert {k:r['qty'] for k,r in rows.items() if k.startswith('drill')} == {'drill:2:blind': 12}


def test_divider_project_account_and_workshop_rates_include_zero():
    handles = {'door-left':dict(style='MZR 01',divs=[330,650],row=1)}
    work = 'hardware:pcs:Обработка MZS'
    account = {work:dict(unit='pcs',amount='9',currency='BYN'),
               'hardware:m:MZS 01':dict(unit='m',amount='20',currency='BYN'),
               'hardware:pcs:MZS':dict(unit='pcs',amount='3',currency='BYN')}
    project = {work:dict(unit='pcs',amount='0',currency='BYN'),
               'hardware:pcs:MZR 01':dict(unit='pcs',amount='25',currency='BYN')}
    for override, cost in [(project,0), (None,18)]:
        rows = quote_pair('MZ 01', override, account, handles=handles)
        assert rows['modus-divider']['base'] == cost and 'reference' not in rows['modus-divider']
        assert rows['modus-frame:MZS 01']['baseUnit'] == 20
        assert rows['modus-frame:MZS 02']['reference']
        assert rows['MZS:pcs:reference']['base'] == 12
        handle = rows['MZR 01:pcs:reference']
        assert handle['baseUnit'] == (25 if override else 4.09)
        assert bool(handle.get('reference')) == (not override)
        assert handle['supplier']['url'].endswith('/ruchka-dlya-razdelitelnogo-profilya.html')
        assert rows['MZS:pcs:reference']['supplier']['url'].endswith('/kreplenie-dlya-razdelitelnogo-profilya.html')
    book, prices, drilling = ratebook()
    custom = dict(book, operations={**book['operations'], 'modus-divider':dict(price=0)})
    prices = {**prices, 'MZR 01':dict(price=30,pack=2)}
    rows = quote_pair('MZ 01', handles=handles, rates=(custom,prices,drilling))
    assert rows['modus-divider']['base'] == 0 and 'reference' not in rows['modus-divider']
    assert rows['MZR 01:pcs']['baseUnit'] == 15


def test_handles_reject_incompatible_settings_and_unsafe_offsets():
    for sku, option in [('MF 35',dict(style='MZR 01',divs=[330],row=1)),
                        ('MZ 01',dict(style='MZR 01',divs=[330],row=2)),
                        ('MZ 01',dict(style='MZR 02',divs=[330],row=1,path='other')),
                        ('MZ 13-01',dict(style='MZ 13-01',divs=[330]))]:
        with pytest.raises(ValidationError):
            DoorHingeSetting.model_validate(dict(article=FRAMES[sku]['article'],plate='175H3100',
                                                 modusFrame=sku, modusHandle=option))
    with pytest.raises(ValueError):
        hinge_count('MZ 13-01',440,2300,None,dict(style='MZ 13-01',center=450))
    with pytest.raises(ValueError):
        hinge_count('MZ 04',440,720,None,dict(style='MZR 02',row=1,divs=[300,339]))


def test_mirrored_vitrine_uses_each_finished_width_in_cut_list_estimate_and_station():
    data, materials = example(vitrine=True)
    saved = Scene.model_validate(data).model_dump(mode='json')
    scene = normalized_project_scene(Scene.model_validate(saved).model_dump(mode='json'))
    doors = {p['item_id'].split(':')[-1]: p for p in scene['items'] if p.get('blank_front_frame')}
    assert set(doors) == {'door-left', 'door-right'}
    for key, width in [('door-left', 372.5), ('door-right', 427.5)]:
        leaf = doors[key]
        assert leaf['width'] == width
        assert [(p['width'], p['length']) for p in item_panels(leaf, {})] == [(width-30,310), (width-30,650)]
    groups = calculate(scene)['groups']
    prices = {p['article']:p for p in groups['hardware']['rows']}
    for sku, qty in [('MZS 01', .724), ('MZS 02', .564), ('MZR 02', 2), ('MZS', 4)]:
        assert prices[sku]['qty'] == pytest.approx(qty)
        assert prices[sku]['base'] > 0 and not prices[sku]['reason']
    machining, = [r for r in groups['work']['rows'] if r['key']=='modus-divider']
    assert machining['qty'] == 2 and machining['base'] == 26.66
    row = dict(scene=scene, project_name='Pair QA', submitted_at=datetime.now(timezone.utc))
    doc = json.loads(render_document(row, materials, editable_b3d=True))
    assert not editable_input(doc)
    frames = [p['modus_frame'] for p in json.loads(project(doc))['items'] if p.get('modus_frame')]
    assert sorted(p['side'] for p in frames) == ['left', 'right']
    assert all(p['handle'] == {'style':'MZR 02','row':1,'divs':[330]} for p in frames)
    for item in data['items']:
        item['assistant_carcass']['spec']['front']['leafWidths']['door-left'] = 300
    with pytest.raises(ValidationError, match='MZ 01'):
        Scene.model_validate(data)


def test_supplier_origin_and_estimated_prices_are_separate_in_pdf():
    from io import BytesIO
    from pypdf import PdfReader
    from backend.v2.wardrobe_estimate_pdf import render
    scene, _ = example(('MZ 01','MZ 01'))
    for item in scene['items']:
        item['assistant_carcass']['spec']['front']['hinges']['door-left']['modusHandle'] = dict(
            style='MZR 02', divs=[330], row=1)
    quote = calculate(scene,market=EstimateMarket('BYN','BYN',{},None))
    doc = PdfReader(BytesIO(render('QA',scene,quote)))
    links = [ann.get_object().get('/A',{}).get('/URI','') for page in doc.pages for ann in page.get('/Annots',[])]
    assert any(url.endswith('/ruchka-dlya-razdelitelnogo-profilya-1.html') for url in links)
    assert any(url.endswith('/kreplenie-dlya-razdelitelnogo-profilya.html') for url in links)
    assert all('.ru/' not in url for url in links)
    assert 'Модус Алюминий' in ' '.join(page.extract_text() for page in doc.pages)


@pytest.mark.parametrize('mount,sku', [('overlay','71B3550'), ('half','71B3650'), ('inset','71B3750'), ('inner','71B3750')])
def test_modus_custom_glass_mzs_divider_plate_and_documents(mount,sku):
    options = dict(glass=['bronze','mirror','satin'], finish='A21',mount=mount)
    setup = dict(modusFrame='MZ 13',plate='175H3100',article=sku,modusOptions=options,
                 modusHandle=dict(style='MZS',divs=[245,560],even=True))
    if mount == 'inner':
        setup['central'] = True
    data,materials = example(settings={'door-left':setup,'door-right':setup})
    scene = normalized_project_scene(Scene.model_validate(data).model_dump(mode='json'))
    doors = [p for p in scene['items'] if p.get('blank_front_frame')]
    assert len(doors)==2
    for door in doors:
        parts=item_panels(door,{})
        assert [p['materialName'] for p in parts]==['Стекло бронза','Зеркало серебро','Стекло сатин']
        assert max(p['length'] for p in parts)-min(p['length'] for p in parts)<.00101
        assert 'A21' in str(module_materials(door,None,None))
    quote=calculate(scene,include_module_breakdown=True)
    rows={r['key']:r for group in quote['groups'].values() for r in group['rows']}
    assert rows['modus-hinge']['qty']==rows[sku+':pcs']['qty']==6
    assert rows['MZS:pcs:reference']['qty']==8
    assert not any('MZR' in key for key in rows)
    assert rows['modus-frame:MZS 01:A21']['qty']>0
    assert not any('присадка' in r['name'].lower() and r['reason'] for r in rows.values() if sku in r['name'])
    for kind,rate in [('Стекло сатин',39),('Стекло бронза',39),('Зеркало серебро',60)]:
        row=rows[kind+' для фасада MZ 13']
        assert row['baseUnit']==rate and (rate==60 or row['reference'])
    doc=json.loads(render_document(dict(scene=scene,project_name='Frame QA', submitted_at=datetime.now(timezone.utc)),materials,editable_b3d=True))
    assert not editable_input(doc)
    batch=json.loads(project(doc))['items']
    frames=[r['modus_frame'] for r in batch if r.get('modus_frame')]
    assert len(frames)==2 and all(r['options']==options and r['handle']['divs']!=[245,560] for r in frames)
    assert len([r for r in batch if r.get('hinge_variant')==sku and r.get('wardrobe_blum_part')=='hinge'])==6


def test_reject_inconsistent_modus_options():
    base=dict(modusFrame='MZ 01',plate='175H3100',article='71T950A',
              modusOptions=dict(glass=['graphite'],finish='A00',mount='overlay'))
    assert DoorHingeSetting(**base).article=='71T950A'
    for patch in [dict(article='71T950A-ONS'),dict(central=True),dict(modusFrame=None),
                  dict(modusHandle=dict(style='MZS',divs=[250],row=1)),
                  dict(modusHandle=dict(style='MZS',divs=[250])),
                  *(dict(modusOptions={**base['modusOptions'],**changes}) for changes in
                    [dict(glass=[]),dict(glass=['unknown']),dict(mount='half'),dict(finish='A99')])]:
        with pytest.raises(ValidationError):
            DoorHingeSetting(**{**base,**patch})


@pytest.mark.parametrize('code', ['MF 10','MF 11','MF 12','MF 20','MF 21','MF 22','MF 25','MF 50','MF 70'])
def test_special_frames_document_pricing_and_worker(code):
    from backend.v2.modus_frames import FACTORY
    profile = FACTORY[code]
    data,materials = example([code,code])
    scene = normalized_project_scene(Scene.model_validate(data).model_dump(mode='json'))
    doors = [i for i in scene['items'] if i.get('blank_front_frame')]
    assert len(doors)==2
    assert len([p for p in scene['items'] if ':mf-pad-' in p['item_id']])==(4 if profile['factory']=='MF 10' else 0)
    with pytest.raises(ValidationError):
        DoorHingeSetting.model_validate(dict(article=profile['article'],modusFrame=code,plate='175H3100'))
    with pytest.raises(ValidationError):
        DoorHingeSetting.model_validate(dict(article=profile['article']))
    quote=calculate(scene,include_module_breakdown=True)
    hardware={r['article']:r for r in quote['groups']['hardware']['rows']}
    assert hardware[profile['article']]['reason'] and not quote['complete']
    assert hardware[profile['rail']['sku']]['amount'] > 0
    assert not any(k.startswith(('71B','71T','175H')) for k in hardware)
    if code=='MF 70':
        [glass]=[r for r in quote['groups']['materials']['rows'] if 'закал' in r['name'].lower()]
        assert glass['reference'] and glass['amount']>0
    doc=json.loads(render_document(dict(scene=scene,project_name='Frame QA',submitted_at=datetime.now(timezone.utc)),materials,editable_b3d=True))
    assert not editable_input(doc)
    batch=json.loads(project(doc))['items']
    assert not any(p.get('wardrobe_blum_part') for p in batch)
    assert {p['modus_frame']['side'] for p in batch if p.get('modus_frame')}=={'left','right'}
    for d in doors:
        [glass]=item_panels(d,{})
        assert glass['length']==pytest.approx(d['height']-profile['dy'])
        assert glass['width']==pytest.approx(d['width']-profile['dx'])


def test_qr_frame_rebuilds_public_dimensions_only():
    from backend.v2.modus_frames import read_card
    source = [1, 'MF 10', 439.5, 719, 'left', 'A26', 'overlay', ['clear'], [11,708], '', [], 0, 0, 0]
    def parse(data, w=431.5):
        return read_card(json.dumps(data), w, 711, 4)
    parsed = parse(source)
    assert parsed == dict(code='MF 10', width=439.5, height=719, right=False, selected=0,
                          options=dict(mount='overlay',finish='A26',glass=['clear']),
                          axes=[11,708], handle=None)
    assert parse(source, w=427) is None
    assert parse({'name':'test'}) is None
    for i,bad in [(0,True), (1,'other'), (4,'name'), (5,[]), (7,['test']),
                  (8,[13,706]),(8,[11,11]),(9,'MZS'),(12,True),(13,1)]:
        row = source.copy()
        row[i] = bad
        assert parse(row) is None


@pytest.mark.parametrize('code', [f'MF {i}' for i in range(30, 36)])
def test_modus_cast_frames_retain_the_20kg_limit_even_with_five_blum_hinges(code):
    assert hinge_count(code, 440, 720, 20) == 5
    with pytest.raises(ValueError, match='20 кг'):
        hinge_count(code, 440, 720, 20.001)
