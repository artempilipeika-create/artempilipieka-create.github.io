from decimal import Decimal
import pytest

from backend.v2.assistant_model import DOOR_HINGES, DoorHingeSetting
from backend.v2.estimate_market import EstimateMarket
from backend.v2.execution_drafts import require_complete_executions
from backend.v2.hardware_purchasing import hardware_catalogue
from backend.v2.material_prices import without_private_prices
from backend.v2.sales_hardware import purchasing_rows
from backend.v2.three_d_document import _blum_hardware
from backend.v2.wardrobe_estimate import Lines, ratebook, hardware_costs
from tests.stage03.test_api import admin_user, api, settings


def test_manager_hardware_api(api, settings, admin_user):
    url='/api/v2/account/material-prices'
    args={'section':'hardware','q':'131231','no_base':'true'}
    rows=api.get(url,params=args).json()['items']
    item=next(r for r in rows if r['article']=='131231')
    assert item['unit']=='set' and item['catalogue_price'] is None
    own=dict(key=item['key'],article=item['article'],amount='123.45',currency='BYN',unit='set',name=item['name'])
    assert api.put(url,json={**own,'unit':'pcs'}).status_code==422
    assert api.put(url,json=own).status_code==200
    assert api.get(url,params=args).json()['items'][0]['amount']=='123.45'
    assert not api.get(url,params={**args,'missing':'true'}).json()['items']
    assert api.put(url,json={**own,'amount':None}).status_code==200
    assert api.get(url,params=args).json()['items'][0]['amount'] is None


def test_account_and_project_hardware_are_independent():
    key='hardware:pcs:71T950A-ONS'
    item=hardware_catalogue()[key]
    assert item['catalogue_price']==16.34
    assert hardware_catalogue()['hardware:set:12.0040']['catalogue_price']==94.5253
    account={key:dict(amount='12',unit='pcs',currency='BYN')}
    private={key:dict(amount='9',unit='pcs',currency='BYN')}
    for own, overrides, expected in (({}, {}, '16.34'),(account, {}, '12'),(account, private,'9')):
        market=EstimateMarket('BYN','BYN',own,None)
        lines=Lines(market=market)
        lines.add('hardware','sku','hinge',2,'шт.',item['catalogue_price'],article=item['article'])
        market.apply(lines.groups,overrides,installation=False)
        assert lines.groups['hardware']['sku']['rate']==Decimal(expected)
    assert 'materialPriceOverrides' not in without_private_prices({'materialPriceOverrides':private})


@pytest.mark.parametrize('sku,plate,fasteners', [('71B7550','175H3100',8),('75B1550','175H3100',8),('71T6550','175H3100',8),
    ('71T0550','173L6100',8),('71B3550','173H7100',8),('71T950A-ONS','175H3100-ONS',4),('79B9550','173L6130',8)])
def test_physical_parts_and_finishes(sku,plate,fasteners):
    fit=DOOR_HINGES[sku]
    rows,_=purchasing_rows({'module_type':'blank'},_blum_hardware(fit,None,2))
    assert {row['article']:row['qty'] for row in rows}=={sku:2,plate:2,'20646':fasteners}
    assert all(ratebook()[1][row['article']]['price']>0 for row in rows)


def test_z1_ons_cost_not_filtered_by_brand():
    spec=dict(kitchenModel='wall-vitrine',thickness=18,front=dict(hinges={'door-left':dict(article='71T950A-ONS',plate='175H3100')}))
    item=dict(module_type='blank',item_id='qa:door-left',blank_axis='front',blank_front_frame='Z1',
              name='Z1',width=440,height=716,depth=20.5,blank_thickness_mm=20.5,assistant_carcass=dict(group_id='qa',spec=spec))
    lines=Lines()
    hardware_costs({'items':[item]},*ratebook(),lines)
    rows={r['article']:r for r in lines.groups['hardware'].values()}
    assert rows['71T950A-ONS']['rate']==Decimal('16.34') and rows['175H3100-ONS']['rate']>0


def test_draft_does_not_make_an_ordinary_cup():
    setting=dict(article='71B3550',manual=True,special=dict(kind='glass',thickness=6,material='glass'))
    DoorHingeSetting.model_validate(setting)
    rows=_blum_hardware(DOOR_HINGES['71B3550'],None,2,setting)
    assert [r['article'] for r in rows]==['71B4500C','70T4568C-V25SMNI','175H3100']
    scene={'items':[{'assistant_carcass':dict(group_id='a',spec=dict(front=dict(hinges={'door-left':setting})))}]}
    with pytest.raises(ValueError,match='CRISTALLO'):
        require_complete_executions(scene)

def test_purchasing_manifold_and_no_fictitious_kits():
    book=hardware_catalogue()
    assert book['hardware:pcs:12.0080']['catalogue_price']>0
    assert 'hardware:set:12.0080' not in book
    assert 'hardware:set:113495-left' not in book
    assert book['hardware:set:113495']['catalogue_price']==67.63
    assert 'hardware:set:770F5002S Z R+L V1 OG-M' not in book


@pytest.mark.parametrize('choice,expected',[('170','71T6550'),('71B7550','71B7550')])
def test_bifold_preview_purchases_only_the_selected_main_hinge(choice,expected):
    setting = dict(article='71B3550',manual=True,special=dict(kind='fold',main=choice,thickness=18,material='chipboard'))
    DoorHingeSetting.model_validate(setting)
    rows,_=purchasing_rows({'module_type':'blank'},_blum_hardware(DOOR_HINGES['71B3550'],None,2,setting))
    assert {r['article']:r['qty'] for r in rows}=={'79T8500':2,'173L6100':2,expected:2,'175H3100':2,'20646':16}
    assert all(ratebook()[1][row['article']]['price']>0 for row in rows)


def test_supplier_offer_never_uses_another_colour_or_package():
    from scripts.audit_hardware_prices import offer
    page='productCode=12345 {"offerCode":"12345","price":"25.9080","currency":"BYN"}'
    assert offer(page,'https://aks.by/','12345')==Decimal('25.91')
    assert offer(page,'https://aks.by/','12346') is None
    assert offer(page.replace('BYN','USD'),'https://aks.by/','12345') is None
    assert offer(page,'https://wrong.invalid/','12345') is None


def test_accessories_and_preliminary_special_front():
    rows=_blum_hardware(DOOR_HINGES['71B7550'],None,3,dict(cover=True,limiter=True))
    assert [(r['article'],r['qty']) for r in rows]==[('71B7550',3),('175H3100',3),('70T7504',3),('70T7553.09',3)]
    for kind,sku in [('mirror','70T4568C-500SANI'),('thin','71B453T'),('fold','79T8500')]:
        setup=dict(article='71B3550',manual=True,special=dict(kind=kind,thickness=12,material='mdf'))
        rows=_blum_hardware(DOOR_HINGES['71B3550'],None,2,setup)
        assert any(row['article']==sku for row in rows)
        assert not any(row['article']=='71B3550' for row in rows)
