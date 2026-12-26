"""One typed project from save/reopen to quotation and editable BAZIS queue."""
from datetime import datetime, timezone
import json
import subprocess

import pytest
from pydantic import ValidationError

from backend.v2.b3d_station import editable_input, project
from backend.v2.constructor_document import render_document
from backend.v2.three_d_api import Create, Scene, normalized_project_scene
from backend.v2.wardrobe_estimate import calculate


def opening(pattern='010', width=2400):
    data = dict(pattern=pattern, finish='A25', seal='BK', rollers='R3+', closer='off',
                leaves=[[dict(kind='wood', mm=None)] for _ in pattern])
    item = dict(item_id='qa-kit', module_type='modus_ms161', name='Test kit', width=width,
                height=2400, depth=80, x=0, z=0, rotation=0, layout='doors', drawers=0,
                body_height=2400, base_height=0, worktop_thickness=0, countertopEnabled=False,
                base='plinth', handles='handleless', modus_ms161=data)
    return dict(schema_version=2, items=[item], room=dict(width=5000, height=2700, depth=3800),
                width=width, height=2400, depth=80, module_type='modus_ms161')


def test_mixed_kit_and_queue():
    scene = opening('01010', 4000)
    kit = scene['items'][0]['modus_ms161']
    kit['leaves'][0] = [dict(kind='wood', mm=450), dict(kind='glass', mm=None), dict(kind='mirror', mm=None)]
    saved = Create.model_validate(dict(name='Test', scene=scene)).scene.model_dump(mode='json')
    scene = normalized_project_scene(Scene.model_validate(saved).model_dump(mode='json'))
    assert scene['items'][0]['modus_ms161'] == kit
    quote = calculate(scene, include_module_breakdown=True)
    assert quote['complete'] and quote['total'] > 0
    hardware = {r['article']: r for r in quote['groups']['hardware']['rows']}
    assert hardware['MS 161 A25']['qty'] == pytest.approx(23.6)
    assert hardware['MS 415']['qty'] == pytest.approx(1.5708)
    assert hardware['MS 10/4 BK']['qty'] > 0
    assert hardware['R3+']['qty'] == 5
    assert len(quote['groups']['materials']['rows']) == 3
    works = {r['key']:r for r in quote['groups']['work']['rows']}
    assert set(works) == {'cut18', 'glass-cut-4', 'ms-assembly-simple', 'ms-assembly-1-2'}
    assert works['ms-assembly-simple']['qty'] == 4 and works['ms-assembly-simple']['base'] == 62.76
    assert works['ms-assembly-1-2']['qty'] == 1 and works['ms-assembly-1-2']['base'] == 31.94
    assert hardware['Стопор MS']['qty'] == 5
    assert hardware['Ворс MS']['qty'] == 4.72 and hardware['Зажим MS']['qty'] == 4
    assert 'fs00249' not in hardware
    row = dict(scene=scene, project_name='Test', submitted_at=datetime.now(timezone.utc))
    doc = json.loads(render_document(row, {}, editable_b3d=True))
    editable_input(doc)
    data = json.loads(project(doc))
    assert data['editable_b3d'] and not data['skipped_non_bazis']
    assert len(data['items']) == 1
    assert data['items'][0]['modus_ms161'] == kit
    assert data['items'][0]['source_file'] == 'MS 161.fr3d'


@pytest.mark.parametrize('bad', [
    {'depth': 81}, {'bazis_file': 'unknown.fr3d'}, {'drawers': 1}, {'countertopEnabled': True},
    {'width': 5801}, {'module_type': 'wardrobe'}, {'modus_ms161': None},
])
def test_bad_kit_rejected(bad):
    scene = opening()
    scene['items'][0].update(bad)
    with pytest.raises(ValidationError):
        Scene.model_validate(scene)


def test_old_size_limits_and_strict_recipe():
    scene = opening('0110', 3200)
    Scene.model_validate(scene)
    with pytest.raises(ValidationError):
        Scene.model_validate(dict(width=3200, module_type='wardrobe'))
    data = scene['items'][0]['modus_ms161']
    data['pattern'] = '010'
    with pytest.raises(ValidationError):
        Scene.model_validate(scene)
    data.update(pattern='0110', source_file='x.fr3d')
    with pytest.raises(ValidationError):
        Scene.model_validate(scene)


@pytest.mark.parametrize('sku,bar,lower,split,cut,roller', [
    ('120', '210', '220', '410', 863, 'R3+ · асимметричный Ø6'),
    ('128', '238', '248', '428', 881, 'R3+ · асимметричный Ø6'),
    ('150', '210', '220', '410', 844, 'R3+ · симметричный Ø6'),
    ('162', '215N', '225N', '415N', 881.5, 'R3+ · узкий Ø6'),
    ('165N', '213', '223', '413', 870, 'R3+'),
])
def test_modus_profile_quote_save_and_reload(sku, bar, lower, split, cut, roller):
    scene = opening('01', 1800)
    kit = scene['items'][0]['modus_ms161']
    kind = 'board' if sku == '128' else 'wood'
    kit.update(profile=sku, crossbar=bar, finish='A00',
               leaves=[[dict(kind=kind, mm=None) for _ in range(2)] for _ in range(2)])
    saved = normalized_project_scene(Scene.model_validate(scene).model_dump(mode='json'))
    assert saved['items'][0]['modus_ms161'] == kit
    quote = calculate(saved, include_module_breakdown=True)
    assert quote['complete'] and quote['total'] > 0
    hardware = {r['article']: r for r in quote['groups']['hardware']['rows']}
    assert hardware['MS '+sku]['qty'] == pytest.approx(9.44)
    assert hardware[roller]['qty'] == 2
    for code in (bar, lower, split):
        assert hardware['MS '+code]['qty'] == pytest.approx(cut * 2 / 1000)
    assert [r['article'] for r in quote['groups']['materials']['rows']] == [
        '605 SM' if sku == '128' else '376 WML (10мм)']
    row = dict(scene=saved, project_name='Test', submitted_at=datetime.now(timezone.utc))
    doc = json.loads(render_document(row, {}, editable_b3d=True))
    assert not editable_input(doc)
    [part] = json.loads(project(doc))['items']
    assert part['source_file'] == f'MS {sku}.fr3d'
    assert part['modus_ms161'] == kit


@pytest.mark.parametrize('params', [
    dict(profile='120', crossbar='238'), dict(profile='128', finish='A00'),
    dict(profile='165N', closer='D1'), dict(profile='160', finish='A25'),
    dict(profile='999'), dict(profile='161', crossbar='213'),
])
def test_modus_reject_incompatible_profile(params):
    scene = opening('01', 1800)
    scene['items'][0]['modus_ms161'].update(**params)
    with pytest.raises(ValidationError):
        Scene.model_validate(scene)


@pytest.mark.parametrize('choice,selected,price,quantity,rollers', [
    ('auto', 'D1', 142.39, 2, 0), ('D1', 'D1', 142.39, 2, 0),
    ('D2', 'D2', 127.39, 2, 2), ('D3', 'D3', 127.39, 2, 2),
    ('D4', 'D4', 442.17, 1, 0), ('auto', 'D4', 442.17, 1, 0),
])
def test_soft_closer_not_charged_twice_or_assumed_free(choice, selected, price, quantity, rollers):
    from backend.v2.estimate_market import EstimateMarket
    scene = opening('010', 3420) if selected=='D4' else opening('01', 1800)
    kit = scene['items'][0]['modus_ms161']
    if selected == 'D4':
        kit['leaves'] = [[dict(kind='mirror', mm=None)]] * 3
    kit['closer'] = choice
    scene = Scene.model_validate(scene).model_dump(mode='json')
    quote = calculate(scene, market=EstimateMarket('BYN','BYN',{},None), include_module_breakdown=True)
    rates = {r['article']: r for r in quote['groups']['hardware']['rows']}
    assert quote['complete'] and quote['missing'] == 0 and quote['referenceCount']
    assert rates.keys() & {'D1','D2','D3','D4'} == {selected}
    row = rates[selected]
    assert row['qty'] == quantity and row['baseUnit'] == price and row['unit'] == 'компл.'
    assert row['price_edit']['key'] == 'hardware:set:'+selected
    assert row['source'].startswith('https://new-design.by/') and 'KIT 0197' in row['reference']
    assert row['supplier']['url'].startswith('https://modusline.by/') and row['supplier']['url'].endswith('.html')
    assert 'Стопор MS' not in rates and 'R4' not in rates
    assert rates.get('R3+', {}).get('qty', 0) == rollers
    assert rates['Ворс MS']['qty'] == {'D1':4.718,'D4':4.714}.get(selected,4.72)
    assert all(r['amount'] > 0 for g in quote['groups'].values() for r in g['rows'])
    override = {row['price_edit']['key']:dict(unit='set',amount='51.20',currency='BYN')}
    quote = calculate(dict(scene,materialPriceOverrides=override), market=EstimateMarket('BYN','BYN',{},None))
    changed, = [r for r in quote['groups']['hardware']['rows'] if r['article']==selected]
    assert changed['base'] == 51.2*quantity and 'reference' not in changed
    assert changed['supplier']==row['supplier'] and changed['price_edit']['source']=='project'


def test_ms_workshop_rates_and_accessories_in_private_catalogue():
    from backend.v2.hardware_purchasing import hardware_catalogue
    from backend.v2.modus_estimate import MS_PURCHASES
    book = hardware_catalogue()
    for code, record in MS_PURCHASES.items():
        row = book['hardware:'+record['unit']+':'+code]
        assert row['catalogue_price'] == float(record['price']) > 0
        assert row['supplier'].startswith(('https://modusline.by/','https://furnitura-shop.by/','https://timbel.info/'))
        assert ('ориентир' in row['name']) == ('reference' in record)
    assert len({book['hardware:set:D'+str(n)]['supplier'] for n in range(1,5)}) == 4


def test_each_leaf_has_one_assembly_rate_even_with_mixed_insert_counts():
    from backend.v2.estimate_market import EstimateMarket
    scene = opening('0110', 3300)
    kit = scene['items'][0]['modus_ms161']
    kit['leaves'] = [[dict(kind='glass', mm=None)]*n for n in (1,2,3,4)]
    scene = Scene.model_validate(scene).model_dump(mode='json')
    quote = calculate(scene, market=EstimateMarket('BYN','BYN',{},None))
    assert quote['complete']
    work = {r['key']:r for r in quote['groups']['work']['rows'] if r['key'].startswith('ms-assembly')}
    assert {k:(v['qty'],v['base']) for k,v in work.items()} == {
        'ms-assembly-simple':(1,15.69), 'ms-assembly-1-2':(2,63.88), 'ms-assembly-3-plus':(1,48.39)}
    assert all(r['source'].startswith('https://timbel.info/') and 'reference' not in r for r in work.values())
    edit = work['ms-assembly-1-2']['price_edit']['key']
    personal = {edit:dict(unit='pcs',amount='20.50',currency='BYN')}
    quote = calculate(scene, market=EstimateMarket('BYN','BYN',personal,None))
    assert next(r for r in quote['groups']['work']['rows'] if r['key']=='ms-assembly-1-2')['base']==41


def test_unknown_ms_item_and_incompatible_closer_still_require_review():
    from backend.v2.modus_estimate import ms_rate
    assert ms_rate('D5', {})['price'] is None
    scene = opening('010', 2400)
    scene['items'][0]['modus_ms161']['closer'] = 'D4'
    quote = calculate(scene)
    assert not quote['complete']
    assert 'D4' in quote['groups']['work']['rows'][0]['reason']


def test_coupe_from_wardrobe_questionnaire_is_one_cabinet_with_one_set_of_tracks():
    # Build exactly the same panel list as the web questionnaire, including repeated design metadata.
    script = """
        import {newWardrobe,wardrobeSpec} from './backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
        import {buildCarcass,placeCarcass,CARCASS_BACK_MATERIAL_ID} from './backend/v2/cabinet_assets/planner/carcass-model.mjs';
        const spec=wardrobeSpec({...newWardrobe(),width:1800,height:2200,depth:600,
            sections:2,sectionShelves:[2,0],coupeMS161:JSON.parse(process.argv[1])});
        const bodyMaterialId='71118e45-0ce3-534b-ad68-db1238304f18';
        const built=buildCarcass(spec,{idPrefix:'20000000-0000-4000-8000-000000000161',bodyMaterialId,backMaterialId:CARCASS_BACK_MATERIAL_ID});
        const position={x:20,z:0,elevation_mm:0,rotation:90};
        const items=placeCarcass(built,position).map(i=>({...i,assistant_carcass:{group_id:'20000000-0000-4000-8000-000000000161',name:'QA',spec,position}}));
        console.log(JSON.stringify(items));
    """
    recipe = opening()['items'][0]['modus_ms161']
    items = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', script, json.dumps(recipe)]))
    scene = Scene.model_validate(dict(schema_version=2, module_type='blank', width=18, height=2200, depth=600,
                                      room=dict(width=5000, height=2700, depth=3800), items=items)).model_dump(mode='json')
    saved = normalized_project_scene(scene)
    assert all(i['assistant_carcass']['spec']['coupeMS161'] == recipe for i in saved['items'])
    quote = calculate(saved, include_module_breakdown=True)
    hardware = {r['article']: r['qty'] for r in quote['groups']['hardware']['rows']}
    assert hardware['MS 161 A25'] == pytest.approx(6 * 2.124)
    assert hardware['MS 310 A25'] == pytest.approx(1.764)
    assert hardware['R3+'] == 3
    assert hardware['fs00249'] == 50 and hardware['Стопор MS'] == 3
    assert hardware['Зажим MS'] == 4 and hardware['Ворс MS'] == pytest.approx(2*2.124)
    assert next(r for r in quote['groups']['work']['rows'] if r['key']=='ms-assembly-simple')['qty']==3
    assert quote['complete'], [(r['name'],r['reason']) for g in quote['groups'].values() for r in g['rows'] if r['reason']]
    materials = {i['body_variant_id']: dict(variant_id=i['body_variant_id'], kind='material',
                 thickness=i['blank_thickness_mm'], name='QA', article='QA') for i in items if i.get('body_variant_id')}
    row = dict(scene=saved, project_name='QA', submitted_at=datetime.now(timezone.utc))
    doc = json.loads(render_document(row, materials, editable_b3d=True))
    assert not editable_input(doc)
    [doors] = [i for i in json.loads(project(doc))['items'] if i.get('modus_ms161')]
    assert doors['host_blank_id'] == '20000000-0000-4000-8000-000000000161:top'
    assert (doors['width'], doors['height'], doors['rotation'], doors['elevation_mm']) == (1764, 2164, 90, 18)


def test_coupe_bank_is_saved_as_draft_but_blocked_for_production_until_fixed():
    from backend.v2.constructor_document import check_coupe_access
    from backend.v2.estimate_drilling import drill_key
    from backend.v2.three_d_document import hardware_for
    from backend.v2.wardrobe_estimate import ratebook

    script = """
        import {newWardrobe,wardrobeSpec} from './backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
        import {planReadyLayout} from './backend/v2/cabinet_assets/planner/wardrobe-ready-layouts.mjs';
        import {buildCarcass,placeCarcass,CARCASS_BACK_MATERIAL_ID} from './backend/v2/cabinet_assets/planner/carcass-model.mjs';
        const group_id='20000000-0000-4000-8000-000000000161';
        const bodyMaterialId='71118e45-0ce3-534b-ad68-db1238304f18';
        const coupeMS161=JSON.parse(process.argv[1]);
        const {fields}=planReadyLayout({...newWardrobe(),width:1800,height:2200,depth:600,coupeMS161},{id:'couple'});
        Object.assign(fields.drawerBanks[1],JSON.parse(process.argv[2]));
        const spec=wardrobeSpec(fields),position={x:20,z:0,elevation_mm:0,rotation:90};
        const built=buildCarcass(spec,{idPrefix:group_id,bodyMaterialId,frontMaterialId:bodyMaterialId,backMaterialId:CARCASS_BACK_MATERIAL_ID});
        const items=placeCarcass(built,position).map(i=>({...i,assistant_carcass:{group_id,name:'QA',spec,position}}));
        console.log(JSON.stringify(items));
    """
    recipe = opening()['items'][0]['modus_ms161']
    recipe['travel'] = [[None, None], [0, None], [None, None]]

    def saved(pads):
        items = json.loads(subprocess.check_output(
            ['node', '--input-type=module', '-e', script, json.dumps(recipe), json.dumps(pads)]))
        value = Scene.model_validate(dict(schema_version=2, module_type='blank', width=18, height=2200, depth=600,
                                          room=dict(width=5000, height=2700, depth=3800), items=items))
        return normalized_project_scene(value.model_dump(mode='json'))

    draft = saved({})
    with pytest.raises(ValueError, match='Секция 2.*упор'):
        check_coupe_access(draft)
    fitted = saved(dict(coupeReturn=dict(left='auto',right=67)))
    check_coupe_access(fitted)
    parts = {i['item_id'].split(':')[-1]: i for i in fitted['items']}
    spec = parts['top']['assistant_carcass']['spec']
    bank = spec['drawerBanks'][1]
    assert bank['coupeReturn'] == {'left':'auto','right':67}
    assert (bank['coupeLeft'],bank['coupeRight']) == (50,67)
    assert parts['drawer-1-0-face']['width'] == 456
    _, _, drilling = ratebook()
    for side, width in [('left',50),('right',67)]:
        key='drawer-1-spacer-'+side
        assert key+'-heel' not in parts
        assert parts[key+'-nose']['width'] == width
        assert parts[key+'-nose']['blank_axis'] == 'front'
        assert not hardware_for(parts[key+'-nose'])[0]
        rows, _ = hardware_for(parts[key])
        for prefix, qty in [('Эксцентрик',2),('Шкант',2),('Конфирмат',6)]:
            assert sum(r['qty'] for r in rows if r['name'].startswith(prefix)) == qty
        for row in rows:
            assert row.get('article')!='12867'
            assert drill_key(parts[key],row,drilling) in drilling
    materials = {i['body_variant_id']: dict(variant_id=i['body_variant_id'],kind='material',
                 thickness=i['blank_thickness_mm'],name='QA',article='QA') for i in fitted['items'] if i.get('body_variant_id')}
    document = json.loads(render_document(dict(scene=fitted,project_name='QA',submitted_at=datetime.now(timezone.utc)),
                                          materials,editable_b3d=True))
    assert not editable_input(document)
    joints=[i for i in json.loads(project(document))['items'] if '-spacer-' in (i.get('joined_panel_id') or '')]
    assert len(joints)==20
    assert sum(abs(j['joint_roll_deg'])==90 for j in joints)==8
    from backend.v2.assistant_model import CarcassDesign
    bank['coupeRight']=66
    with pytest.raises(ValueError,match='ширину'):
        CarcassDesign.model_validate(spec)
    bank['coupeRight']=67
    del bank['coupeReturn']
    with pytest.raises(ValueError,match='ширину'):
        CarcassDesign.model_validate(spec)
    mixed = saved(dict(coupeLeft=18, coupeRight=50))
    check_coupe_access(mixed)
    by_key = {i['item_id'].split(':')[-1]: i for i in mixed['items']}
    assert by_key['drawer-1-0-face']['width'] == 505
    assert by_key['top']['assistant_carcass']['spec']['coupeMS161']['travel'] == recipe['travel']
    _, prices, drilling = ratebook()
    assert '12867' in prices
    for side, qty in [('left', 6), ('right', 12)]:
        counted = 0
        for key, item in by_key.items():
            if not key.startswith('drawer-1-spacer-'+side):
                continue
            rows, _ = hardware_for(item)
            assert not any('Конфирмат' in row['name'] for row in rows)
            for row in rows:
                if row['article'] != '12867':
                    continue
                assert row['unit'] == 'pcs'
                profile = drilling[drill_key(item, row, drilling)]
                assert sorted((h['kind'], h['diameter'], h['count']) for h in profile) == [
                    ('blind', 5, 1), ('through', 5, 1)]
                counted += row['qty']
        assert counted == qty
    for item in mixed['items']:
        item['assistant_carcass']['spec']['coupeMS161']['travel'] = [[0, 0]] * 3
    with pytest.raises(ValueError, match='не освобождают проход'):
        check_coupe_access(mixed)


def test_belarusian_ms_supplier_and_local_price_have_distinct_links():
    from backend.v2.estimate_market import EstimateMarket
    scene = opening('01', 1800)
    scene['materialPriceOverrides'] = {'hardware:m:MS 161 A25':dict(unit='m', amount='22', currency='BYN')}
    rows = calculate(scene, market=EstimateMarket('BYN','BYN',{},None))['groups']['hardware']['rows']
    assert all(r['supplier']['url'].startswith('https://modusline.by/catalog/') for r in rows)
    by_code = {r['article']: r for r in rows}
    assert by_code['MS 161 A25']['baseUnit']==22 and 'reference' not in by_code['MS 161 A25']
    assert by_code['MS 161 A25']['supplier']['url'].endswith('/profil-vertikalnyj-3.html')
    assert by_code['MS 310 A25']['baseUnit']==39.50 and by_code['MS 320 A25']['baseUnit']==17.50
    assert by_code['R3+']['baseUnit']==15
    for code, row in by_code.items():
        if code=='Зажим MS':
            assert row['source'].startswith('https://aks.by/') and '124677' in row['reference']
        elif code!='MS 161 A25':
            assert row['source'].startswith('https://furnitura-shop.by/') and 'аналогу' in row['reference']


def test_all_supported_ms_catalogue_combinations_have_local_rates_and_order_cards():
    from urllib.parse import urlparse
    from backend.v2.modus_estimate import ms_rate
    script = """
        import {msProfiles,msSeries} from './backend/v2/cabinet_assets/planner/modus-profiles.mjs';
        import {msPlan,tracks} from './backend/v2/cabinet_assets/planner/modus-ms161.mjs';
        import {areas} from './backend/v2/cabinet_assets/planner/modus-pins.mjs';
        const rows=new Map();
        for(const profile of Object.keys(msProfiles)){
          const {tones,rails,wide}=msSeries({profile});
          for(const crossbar of rails) for(const finish of tones) for(const rollers of ['R3+','R4'])
          for(const seal of ['BK','CL']) for(const pattern of Object.values(tracks).flat()){
            const kinds=wide?['board','board']:['wood','mirror','glass'];
            const leaves=Array.from(pattern,()=>kinds.map(kind=>({kind,mm:null})));
            const p=msPlan(800*pattern.length,2400,{profile,crossbar,finish,rollers,seal,pattern,leaves,closer:'off'});
            for(const l of p.lines)rows.set(l.code+':'+finish,[l.code,finish,l.unit]);
          }
        }
        console.log(JSON.stringify({areas,rows:[...rows.values()]}));
    """
    data = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', script]))
    assert len(data['rows']) > 200
    for code, finish, unit in data['rows']:
        record = ms_rate(code, data['areas'], finish)
        assert float(record['price']) > 0, (code, finish)
        if unit != 'м²':
            assert urlparse(record['source']).hostname == 'furnitura-shop.by'
            assert urlparse(record['supplier']['url']).hostname == 'modusline.by'
            assert record['supplier']['url'].endswith('.html'), code


def test_ms163_silver_d2_and_r4_two_door_opening():
    scene = opening('01', 1760)
    scene['height'] = scene['items'][0]['height'] = scene['items'][0]['body_height'] = 2782
    scene['room']['height'] = 2900
    scene['items'][0]['modus_ms161'].update(profile='163',crossbar='215',finish='A00',closer='D2',rollers='R4')
    quote = calculate(Scene.model_validate(scene).model_dump(mode='json'))
    assert quote['complete'] and quote['missing']==0
    rows = {r['article']:r for r in quote['groups']['hardware']['rows']}
    assert rows['D2']['qty']==2 and rows['R4']['qty']==2 and 'Стопор MS' not in rows
    assert rows['MS 310 A00']['baseUnit']==29.5 and rows['Ворс MS']['qty']==5.484
    assert rows['Зажим MS']['qty']==4 and rows['MS 163']['qty']==10.968
    assert next(r for r in quote['groups']['work']['rows'] if r['key']=='ms-assembly-simple')['base']==31.38


def test_ms_body_operations_preserve_workshop_prices_and_scope():
    from backend.v2.wardrobe_estimate import Lines
    bill = Lines()
    bill.owner(dict(item_id='qa-top', module_type='blank',
                    assistant_carcass={'group_id':'cab', 'spec':{'coupeMS161':{'pattern':'01'}}}))
    rates = {'drill:8:blind':dict(price=0.56), 'drill:5:end':dict(price=0)}
    for key in ('cutHdf','drill:5:blind','drill:8:blind','drill:5:end','drill:99:through'):
        bill.work(rates, key, 2)
    bill.owner(None)
    bill.work({},'cutHdf',1)
    quote = bill.finish(0, '2026-12-21')
    rows = {r['key']:r for r in quote['groups']['work']['rows']}
    assert rows['ms-body:cutHdf']['base']==1.60 and rows['ms-body:cutHdf']['source'].endswith('#page=1')
    assert rows['ms-body:drill:5:blind']['base']==.88
    assert rows['drill:8:blind']['base']==1.12 and rows['drill:5:end']['base']==0
    assert quote['missing']==2 and rows['cutHdf']['reason'] and rows['drill:99:through']['reason']
