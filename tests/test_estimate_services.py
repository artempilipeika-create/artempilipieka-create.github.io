from io import BytesIO

import pytest
from pydantic import ValidationError
from pypdf import PdfReader

from backend.v2 import project_quote_view, project_sales, wardrobe_estimate_pdf
from backend.v2.estimate_market import EstimateMarket
from backend.v2.material_prices import MaterialPriceEdit, without_private_prices
from backend.v2.three_d_api import Scene
from backend.v2.wardrobe_estimate import Lines, calculate, customer_totals, project_prices
from tests.test_estimate_details import rates
from tests.test_estimate_market import rates as exchange
from tests.test_wardrobe_estimate import BOARD, panel


def test_separate_services_neither_discounted_nor_marked_up_and_stock_comparison_private():
    day = '2026-12-11'
    base = dict(items=[panel()])
    plain = calculate(base,20,day,rates())
    billed = dict(base,assemblyCents=12010,deliveryCents=2099,installationCents=4512)
    result = calculate(billed,20,day,rates(),audit=[])
    detail = result.pop('estimateDetails')
    layout, = detail['sheets']
    assert len(layout['positions']) == layout['count'] == layout['lowerBound'] == 1
    assert layout['members'] == [['sample']]
    key = f'sheet:{BOARD}:18'
    assert key == layout['key']
    project = dict(billed,estimateOffcuts={key:[dict(length=680,width=480.5)]},
                   estimateSheetCounts={key:dict(planHash=layout['planHash'],count=1)})
    scene = Scene(**project)
    restored = Scene.model_validate_json(scene.model_dump_json()).model_dump(mode='json')
    assert restored['estimateOffcuts'] == project['estimateOffcuts']
    assert restored['estimateSheetCounts'] == project['estimateSheetCounts']
    assert 'estimateOffcuts' not in without_private_prices(restored)
    assert 'estimateSheetCounts' not in without_private_prices(restored)
    assert 'estimateSheetCounts' not in Scene(**base).model_dump(mode='json')
    assert calculate(project,20,day,rates()) == result
    assert plain == calculate(dict(base,assemblyCents=0,deliveryCents=0),20,day,rates())
    assert result['base'] == plain['base']
    assert round(result['total'] - plain['total'],2)==186.21
    assert project_prices(customer_totals(result)) == project_prices(customer_totals(plain))
    for quote in (plain,result):
        project_sales.apply_discount(quote, 12.5)
    assert result['margin'] == plain['margin'] and result['discount_amount']==plain['discount_amount']
    assert round(result['total'] - plain['total'],2)==186.21
    assert project_sales.financial_summary(result)['delivery']==20.99
    pdf = wardrobe_estimate_pdf.render('Тест',billed,result)
    text = PdfReader(BytesIO(pdf)).pages[0].extract_text()
    for title in ('Монтаж','Сборка','Доставка'):
        assert title in text
    assert wardrobe_estimate_pdf.issued_price(pdf,None,None,False)==customer_totals(result)
    assert project_quote_view.differences(
        {'client':dict(modules=[],number=1,total=0)},
        {'client':dict(modules=[],number=2,total=100,delivery=21)})['delivery_delta']==21


def test_currency_conversion_and_strict_validation():
    market=EstimateMarket('EUR','EUR',{},lambda _:exchange())
    result=Lines(market=market).finish(25,'2026-12-11',assembly_cents=3200,delivery_cents=640)
    assert result['total']==12 and result['groups']['delivery']['total']==2
    assert result['base']==0 and result['fx']
    key = f'sheet:{BOARD}:18'
    for invalid in [dict(deliveryCents=-1),dict(assemblyCents=1.5),dict(deliveryCents=True),
                    dict(estimateOffcuts={'other':[dict(length=500,width=200)]}),
                    dict(estimateOffcuts={key:[dict(length=500,width=200,price=99)]}),
                    dict(estimateOffcuts={key:[dict(length=500,width=0)]}),
                    dict(estimateSheetCounts={key:dict(planHash='a'*64,count=0)})]:
        with pytest.raises(ValidationError):
            Scene(items=[panel()],**invalid)


def test_unit_tariff_for_known_holes_only():
    code='service:pcs:drill:5:blind'
    value=dict(amount=1.5,unit='pcs',currency='BYN')
    assert MaterialPriceEdit(key=code,**value).unit == 'pcs'
    assert MaterialPriceEdit(key='service:pcs:manualOpening',**value).unit == 'pcs'
    with pytest.raises(ValidationError):
        MaterialPriceEdit(key='service:pcs:drilling-unverified:hinge',**value)
    Scene(items=[panel()],materialPriceOverrides={code:value})
    for wrong in [{code:dict(value,unit='m')},{'service:pcs:drilling-unverified:hinge':value}]:
        with pytest.raises(ValidationError):
            Scene(items=[panel()],materialPriceOverrides=wrong)
    lines=Lines(market=EstimateMarket('BYN','BYN',{},lambda _:None))
    lines.add('work','drill:5:blind','Присадка',8,'шт.')
    lines.add('work','drilling-unverified:hinge','Петли',None,'шт.')
    q=lines.finish(20,'2026-12-11',overrides={code:{**value,'amount':1}})
    assert q['total']==9.6 and q['missing']==1
    first,second=q['groups']['work']['rows']
    assert first['price_edit']['source']=='project'
    assert 'price_edit' not in second


def test_service_rows_in_client_quote_and_manual_pvc_private_rate():
    import base64
    from backend.v2 import project_quote_page, project_quote_pdf
    from tests.test_project_quotes import image_url
    from tests.test_panel_tapes import choice
    stock=choice()
    scene=dict(items=[dict(panel(),blank_edge_materials=[stock,None,None,None])],
               assemblyCents=12010,deliveryCents=2099,installationCents=4512)
    book=rates()
    book[0]['edgesByArticle']={stock['article']:[stock]}
    def price(overrides):
        return calculate(dict(scene,materialPriceOverrides=overrides),20,'2026-12-11',book,
                         market=EstimateMarket('BYN','BYN',{},lambda _:None))
    missing=price({})
    manual=next(row for row in missing['groups']['materials']['rows'] if row.get('article')==stock['article'])
    key=manual['price_edit']['key']
    assert key.endswith('id-'+stock['edge_id']) and manual['amount'] is None
    rate=MaterialPriceEdit(key=key,unit='m',amount=5,currency='BYN').model_dump()
    quote=price({key:rate})
    assert quote['complete'] and quote['groups']['materials']['base']==28.8
    client,_=project_quote_view.projection('Тест','Пример',1,'A',True,'',{'items':[]},quote,{}, {})
    assert client['assembly']==120.1 and client['delivery']==20.99 and client['installation']==45.12
    page=project_quote_page.public_page(client,'/private',nonce='test',accepted=False,has_render=False)
    images=[base64.b64decode(image_url(c).split(',')[1]) for c in ('green','yellow')]
    text=PdfReader(BytesIO(project_quote_pdf.render(client,images))).pages[0].extract_text()
    for label in ('Сборка','Доставка','Монтаж'):
        assert label in text and label in page
    assert 'price_edit' not in page and 'estimateOffcuts' not in page
