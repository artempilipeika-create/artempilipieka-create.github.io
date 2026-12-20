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
    assert {r['key'] for r in quote['groups']['work']['rows']} == {'cut18', 'glass-cut-4'}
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


def test_soft_closer_not_charged_twice_or_assumed_free():
    scene = opening('01', 1800)
    scene['items'][0]['modus_ms161']['closer'] = 'auto'
    quote = calculate(Scene.model_validate(scene).model_dump(mode='json'))
    rates = {r['article']: r for r in quote['groups']['hardware']['rows']}
    assert rates['D1']['qty'] == 2 and 'R3+' not in rates
    assert quote['missing'] == 1 and not quote['complete']
    assert 'D1' in rates['D1']['reason']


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
        if code!='MS 161 A25':
            assert row['source'].startswith('https://furnitura-shop.by/') and 'аналогу' in row['reference']
