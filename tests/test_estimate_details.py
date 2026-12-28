from decimal import Decimal
import pytest
from backend.v2.estimate_market import EstimateMarket
from backend.v2.material_prices import material_price_key, material_price_unit
from backend.v2.wardrobe_estimate import calculate
from tests.test_wardrobe_estimate import BOARD, panel


def rates():
    board = dict(variantIds=[BOARD],brand='SAMPLE',code='A',texture='B',thickness=18,price=100)
    edge = dict(brand='SAMPLE',code='A',texture='B',width=22,thickness=.8,price=3)
    ops = {key:dict(name=key,unit=u,price=p) for key,u,p in [
        ('edgeNormal','м',2), ('pack','м²',1), ('cut18','м',.75)]}
    return dict(sheets=[board],edges=[edge],operations=ops,sheetFormats={BOARD:[2800,2070]}),{}, {}


def test_parts_reconcile_to_all_rounded_lines_without_changing_original_document():
    scene = dict(items=[panel(),dict(panel(),item_id='second')],installationCents=37)
    original = calculate(scene,17.5,'2026-12-01',rates())
    preview = calculate(scene,17.5,'2026-12-01',rates(),audit=[])
    explanation = preview.pop('estimateDetails')
    assert original == preview
    layout, = explanation['sheets']
    assert layout['count']==1 and layout['kerf']==4.4 and layout['usableLength']==2780
    assert len(layout['blocks'])==2
    assert {p['id'] for p in explanation['parts']}=={'sample','second',''}
    totals = {}
    for part in explanation['parts']:
        for group,index,price,qty in part['lines']:
            totals[group,index]=totals.get((group,index),0)+price
    assert sum(totals.values())==round(preview['total']*100)
    for (g,i),total in totals.items():
        assert total==round(preview['groups'][g]['rows'][i]['amount']*100)


def test_missing_cutting_rate_uses_existing_private_price_precedence():
    key=material_price_key('service:m:cut18')
    assert material_price_unit(key,'m')=='m'
    with pytest.raises(ValueError):
        material_price_unit(key,'sheet')
    with pytest.raises(ValueError):
        material_price_key('service:m:cut-missing')
    book=rates()
    del book[0]['operations']['cut18']
    def price(value):
        return {key:dict(amount=Decimal(value),unit='m',currency='BYN')}
    def evaluate(account=None,project=None):
        market=EstimateMarket('BYN','BYN',account or {},lambda _: None)
        scene=dict(items=[panel()],materialPriceOverrides=project or {})
        result=calculate(scene,0,'2026-12-01',book,market=market,audit=[])
        return next(r for r in result['groups']['work']['rows'] if r['key']=='cut18')
    assert evaluate()['price_edit']['source']=='missing'
    assert evaluate(price(4))['baseUnit']==4
    assert evaluate(price(4),price(3))['baseUnit']==3
    assert evaluate(price(4),price(0))['amount']==0
    book[0]['operations']['cut18']=dict(name='cut18',price=.75,unit='м')
    assert evaluate(price(4))['baseUnit']==.75
