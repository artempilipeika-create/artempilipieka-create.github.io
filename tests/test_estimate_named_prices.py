"""Private rates for measured lines that do not have a catalogue SKU."""
from decimal import Decimal
import pytest
from pydantic import ValidationError

from backend.v2.estimate_market import EstimateMarket
from backend.v2.material_prices import MaterialPriceEdit, without_private_prices
from backend.v2.three_d_api import Scene
from backend.v2.wardrobe_estimate import Lines, calculate
from tests.stage03.test_api import api, admin_user, settings, login
from tests.test_constructor_orders import create_client
from tests.test_modus_pa02 import rack
from tests.test_modus_partitions import opening
from tests.test_wardrobe_estimate import panel

PRICE='/api/v2/account/material-prices'
PREVIEW='/api/v2/3d-estimates/preview'


def price(amount,unit='pcs'):
    return dict(currency='BYN',amount=str(amount),unit=unit)


def market(own=None):
    return EstimateMarket('BYN','BYN',own or {},None)


def lines(group='hardware', key='pa02:Тест', name='Профиль 2100 мм', qty=3,
          unit='шт.', own=None, project=None, confirmed=None, rate=None):
    book=Lines(market=market(own))
    book.add(group,key,name,qty,unit,rate)
    quote=book.finish(10,'2026-12-28',overrides=project,decisions=confirmed)
    return quote, quote['groups'][group]['rows'][0]


@pytest.mark.parametrize('group,unit,code',[
    ('hardware','шт.','pcs'),('hardware','пар','pair'),('materials','компл.','set'),
    ('work','м','m'),('materials','м²','m2'),('hardware','хлыст','stock')])
def test_same_variant_follows_quantity_and_preserves_distinct_units(group,unit,code):
    def row(**values):
        return lines(group=group,unit=unit,**values)
    first,missing=row()
    assert first['missing']==1 and not first['complete']
    key=missing['price_edit']['key']
    assert key.startswith(f'line:{group}:{code}:') and not missing['article']
    own={key:price('1.125',code)}
    quote,priced=row(qty=4,own=own)
    assert quote['complete'] and quote['total']==4.95 and priced['price_edit']['source']=='account'
    assert row(own=own,project={key:price(22,code)})[1]['base']==66
    assert row(own=own,project={key:price(0,code)})[1]['base']==0
    assert row(own=own,rate=Decimal('5'))[1]['base']==15
    assert not row(own=own,name='Профиль 2110 мм')[0]['complete']
    assert not row(own=own,key='partition:Тест')[0]['complete']
    assert not row(own=own,qty=None)[0]['complete']
    approval={missing['review']['id']:dict(currency='BYN',included=False,amountCents=1900)}
    assert row(own=own,confirmed=approval)[1]['base']==19
    assert 'price_edit' not in row(own=own,confirmed=approval)[1]
    Scene(items=[panel()],materialPriceOverrides=own)
    assert 'materialPriceOverrides' not in without_private_prices(dict(materialPriceOverrides=own))
    with pytest.raises(ValidationError):
        Scene(items=[panel()],materialPriceOverrides={key:price(1,'sheet')})
    with pytest.raises(ValidationError):
        MaterialPriceEdit(key=key+'!',name='Проба',**price(1,code))


def test_undetermined_quantities_or_machining_never_gain_unit_prices():
    for label in ['Ручка мебельная (модель требует выбора)','Направляющие шариковые L-? h=45']:
        q,r=lines(name=label)
        assert not q['complete'] and 'price_edit' not in r and r['review']['editable']
    for key in ['cut-missing:x','drilling-unverified:hinge','edge-plan:x','special-hinge:y']:
        q,r=lines(group='work',key=key)
        assert not q['complete'] and r['amount'] is None and 'price_edit' not in r
    book=Lines(market=market())
    book.add('hardware','part','Крепёж',2,'шт.')
    key=book.groups['hardware']['part']['priceable']['key']
    book.add('hardware','part','Крепёж',None,'шт.')
    q=book.finish(0,'2026-12-28',overrides={key:price(2)})
    assert not q['complete'] and 'price_edit' not in q['groups']['hardware']['rows'][0]


@pytest.mark.parametrize('item',[rack(),opening('TS2')])
def test_real_modus_bill_can_be_priced_in_full_without_invented_articles(item):
    scene={'items':[item]}
    q=calculate(scene,market=market())
    assert q['missing']>0
    rows=q['groups']['hardware']['rows']
    assert all(not r['article'] and r['price_edit']['source']=='missing' for r in rows)
    costs={r['price_edit']['key']:price('2.25',r['price_edit']['unit']) for r in rows}
    full=calculate(dict(scene,materialPriceOverrides=costs),market=market())
    assert full['complete'] and full['total']>0
    assert full['total']==pytest.approx(sum(r['amount'] for r in full['groups']['hardware']['rows']))
    del costs[rows[-1]['price_edit']['key']]
    assert calculate(scene,market=market(costs))['missing']==1


def test_private_rates_are_scoped_by_user_and_project(api,settings,admin_user):
    item=rack()
    scene=dict(module_type='modus_pa02',width=item['width'],height=2600,depth=item['depth'],
               room=dict(width=item['width'],depth=item['depth'],height=2600,setup_complete=True),items=[item])
    def sample(data):
        preview=api.post(PREVIEW,json=data)
        assert preview.status_code==200,preview.text
        return next(r for r in preview.json()['groups']['hardware']['rows'] if r['name']=='KPP 01')
    edit=sample(scene)['price_edit']
    key=edit['key']
    payload=dict(key=key,name=edit['label'],article='',**price('11.30'))
    assert api.put(PRICE,json=dict(payload,unit='m')).status_code==422
    assert api.put(PRICE,json=dict(payload,name='')).status_code==422
    saved=api.put(PRICE,json=payload)
    assert saved.status_code==200,saved.text
    def own():
        return api.get(PRICE,params=dict(section='hardware',q='KPP 01',no_base=True)).json()['items']
    assert any(r['key']==key for r in own())
    assert sample(scene)['baseUnit']==11.30
    local=dict(scene,materialPriceOverrides={key:price('9.5')})
    assert sample(local)['baseUnit']==9.5
    created=api.post('/api/v2/3d-projects',json=dict(name='Пример без артикула',scene=local))
    assert created.status_code==201,created.text
    saved_scene=api.get('/api/v2/3d-projects/'+created.json()['project_id']).json()['scene']
    assert sample(saved_scene)['baseUnit']==9.5
    assert sample(scene)['baseUnit']==11.30
    assert api.put(PRICE,json=dict(payload,amount=None)).status_code==200
    assert sample(scene)['amount'] is None
    assert sample(saved_scene)['baseUnit']==9.5
    assert api.put(PRICE,json=payload).status_code==200
    _,email=create_client(settings,admin_user['user_id'])
    login(api,email)
    assert not any(r['key']==key for r in own())
