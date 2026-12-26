"""Regression checks for per-product defaults and fitting counts."""
import pytest
from pydantic import ValidationError

from backend.v2.constructor_presets import Preset
from backend.v2.three_d_document import hardware_for
from tests.stage03.test_api import settings, api, admin_user, login
from tests.test_constructor_orders import create_client

ROOT = '/api/v2/constructor-presets'
LIST = ROOT + '?product=wardrobe&part=joints'
PREF = dict(product='wardrobe', part='joints', name='  Видимый бок  ', preferred=True,
            settings=dict(joints=dict(top='confirmat_dowel', bottom='confirmat'),
                          assembly=dict(visibleLeft=True, front=55, rear=65, count=3)))
CASE = dict(product='wardrobe',part='case',name='Крыша сверху',preferred=True,
            settings=dict(thickness=18, topFit='overlay', bottomFit='inset', back=True))


def test_constructor_presets_are_private_versioned_and_independent(settings, api, admin_user):
    _, user = create_client(settings, admin_user['user_id'])
    _, other = create_client(settings, admin_user['user_id'])
    _, denied = create_client(settings, admin_user['user_id'], constructor=False)
    login(api, user)
    first = api.post(ROOT, json=PREF)
    assert first.status_code == 201, first.text
    target = ROOT + '/' + first.json()['id'] + '?version='
    assert api.post(ROOT, json=CASE).status_code == 201
    assert api.post(ROOT, json={**PREF, 'name':'Мастерская'}).status_code == 201
    items = api.get(LIST).json()['items']
    assert [(i['preferred'],i['name'],i['version']) for i in items] == [
        (True,'Мастерская',1),(False,'Видимый бок',2)]
    assert api.put(target+'1',json=PREF).status_code == 409
    assert api.delete(target+'1').status_code == 409
    login(api, other)
    assert api.get(LIST).json() == {'items':[]}
    assert not api.get('/api/v2/3d-projects').json().get('constructorDefaults')
    assert api.put(target+'2',json=PREF).status_code in (404,409)
    assert api.delete(target+'2').status_code in (404,409)
    login(api, denied)
    assert api.get(LIST).status_code == 403
    assert api.post(ROOT,json=PREF).status_code == 403
    login(api, user)
    preferred = api.get('/api/v2/3d-projects').json()['constructorDefaults']
    assert api.get('/api/v2/3d-projects?summary=true').json()['constructorDefaults'] == preferred
    assert preferred == [{k:item[k] for k in ('product','part','settings')} for item in (CASE,PREF)]
    assert api.put(target+'2',json={**PREF,'name':'Слева'}).json()['version'] == 3
    assert api.get(LIST).json()['items'][0]['name']=='Слева'
    assert api.delete(target+'3').status_code == 200
    assert len(api.get('/api/v2/3d-projects').json()['constructorDefaults']) == 1


@pytest.mark.parametrize('bad', [
    {**PREF,'owner_user_id':'another'}, {**PREF,'name':'  '}, {**PREF,'product':'unknown'},
    {**PREF,'settings':{**PREF['settings'],'assembly':{'front':2}}},
    {**PREF,'settings':{**PREF['settings'],'assembly':{'count':12}}},
    {**PREF,'settings':{**PREF['settings'],'joints':{'top':'bad','bottom':'none'}}},
    {**CASE,'settings':{**CASE['settings'],'width':800}},
    {**CASE,'settings':{**CASE['settings'],'project_id':'1'}},
    {**CASE,'part':'hardware','settings':{'hinges':{'overlay':'bad'}}},
    {**CASE,'part':'hardware','settings':{'systems':{'external':'bad'}}},
])
def test_presets_do_not_store_scene_or_incompatible_hardware(bad):
    with pytest.raises(ValidationError):
        Preset.model_validate(bad)


def test_mixed_sides_count_matching_sets_and_rail_pairs():
    spec = {**PREF['settings'], 'kitchenModel':'base-swing', 'thickness':18}
    panel = dict(assistant_carcass=dict(group_id='g',spec=spec), item_id='g:bottom',module_type='blank',
                 blank_axis='horizontal', blank_binding=dict(left_id='g:left',right_id='g:right'),
                 height=18,depth=510,width=564)
    def amounts(key):
        rows,_ = hardware_for({**panel,'item_id':'g:'+key})
        return {r['name'].split()[0]:r['qty'] for r in rows}
    assert amounts('bottom') == {'Шкант':3,'Конфирмат':3,'Эксцентриковая':3}
    assert amounts('rail-front') == {'Шкант':2,'Конфирмат':1,'Эксцентриковая':1}


def test_modus_library_and_per_product_defaults(settings, api, admin_user):
    _, user = create_client(settings, admin_user['user_id'])
    _, other = create_client(settings, admin_user['user_id'])
    login(api, user)
    hinge = dict(modusFrame='MZ 01', article='71T950A-ONS', plate='175H3100',
                 modusHandle=dict(style='MZR 01', row=2, divs=[250, 510]),
                 modusOptions=dict(finish='A25', mount='overlay', glass=['clear', 'bronze', 'clear']))
    sample = dict(width=400, height=720, hinge=hinge)
    payload = dict(name='Витрина', part='modus', product='kitchen', preferred=True, settings=sample)
    result = api.post(ROOT, json=payload)
    assert result.status_code == 201, result.text
    target = ROOT + '/' + result.json()['id']
    assert api.post(ROOT, json={**payload, 'product':'wardrobe'}).status_code == 201
    assert api.post(ROOT, json=CASE).status_code == 201
    url = ROOT + '?product=kitchen&part=modus'
    assert api.get(url).json()['items'][0]['settings'] == sample
    defaults = api.get('/api/v2/3d-projects').json()['constructorDefaults']
    assert {(p['product'], p['part']) for p in defaults} == {
        ('kitchen', 'modus'), ('wardrobe', 'modus'), ('wardrobe', 'case')}
    assert api.put(target+'?version=1', json={**payload, 'name':'Моя витрина'}).status_code == 200
    assert api.delete(target+'?version=1').status_code == 409
    login(api, other)
    assert api.get(url).json() == {'items':[]}
    assert api.delete(target+'?version=2').status_code in (404,409)
    login(api, user)
    for bad in (dict(product='coupe'), dict(settings={**sample, 'project_id':'X'}),
                dict(settings={**sample, 'height':500}),
                dict(settings={**sample, 'hinge':{**hinge, 'article':'71T950A'}})):
        with pytest.raises(ValidationError):
            Preset.model_validate({**payload, **bad})
    assert api.delete(target+'?version=2').status_code == 200
    assert api.get(url).json()['items'] == []
