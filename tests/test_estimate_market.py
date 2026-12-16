from copy import deepcopy
from datetime import date
from decimal import Decimal
from io import BytesIO
from subprocess import SubprocessError

from pypdf import PdfReader

from backend.v2 import wardrobe_estimate_api
from backend.v2.estimate_market import EstimateMarket
from backend.v2.pricing_currency import ExchangeRates, RatesUnavailable
from backend.v2.wardrobe_estimate import Lines, calculate, customer_totals, panel_costs, ratebook
from tests.stage03.test_api import admin_user, api, settings
from tests.test_project_quotes import image_url
from tests.test_wardrobe_estimate import BOARD, panel


BOARD_KEY = f'sheet:{BOARD}:18'
EDGE_KEY = f'edge:{BOARD}:18:0.8'
PRICE_API = '/api/v2/account/material-prices'


def rates(*, euro='3.2', day=11):
    return ExchangeRates(date(2026, 12, day),
                         {code: Decimal(value) for code, value in {
                            'BYN':'1', 'EUR':euro, 'PLN':'.8', 'RUB':'.04', 'USD':'2.4'}.items()})


def test_native_material_prices_follow_project_precedence_and_exact_currency_units():
    board = dict(variantIds=[BOARD],brand='SAMPLE',code='A',texture='B',thickness=18,price=100)
    edge = dict(brand='SAMPLE',code='A',texture='B',width=22,thickness=.8,price=3)
    ops = {key:dict(name=key,unit=unit,price=amount) for key,unit,amount in [
        ('edgeNormal','м',2), ('pack','м²',1), ('cut18','м',.75)]}
    book = (dict(sheets=[board],edges=[edge],operations=ops,sheetFormats={BOARD:[2800,2070]}),{}, {})
    overrides = {BOARD_KEY:dict(amount='579.60',currency='EUR',unit='sheet')}
    account = {BOARD_KEY:dict(amount='200',currency='PLN',unit='m2'),
               EDGE_KEY:dict(amount='1',currency='USD',unit='m')}
    used = []

    def exchange(currencies):
        used.append(currencies)
        return rates()

    scene = {'items':[panel()], 'materialPriceOverrides':overrides, 'installationCents': 8000}
    market = EstimateMarket('PLN','PLN',account,exchange)
    quote = calculate(scene,20,'2026-12-11',book,market=market,include_module_breakdown=True)
    edge_row, board_row = quote['groups']['materials']['rows']
    assert used == [{'BYN','PLN','EUR','USD'}]
    assert board_row['baseUnit'] == 400
    assert board_row['base'] == 95.62
    assert board_row['price_edit'] == {'key':BOARD_KEY,'amount':'579.6','unit':'sheet','currency':'EUR',
                                       'source':'project','allowed_units':['m2','sheet']}
    assert (edge_row['base'], edge_row['price_edit']['source']) == (3.60, 'account')
    assert quote['groups']['installation']['total'] == 100
    assert Decimal(str(quote['total'])) == sum(Decimal(str(group['total'])) for group in quote['groups'].values())
    assert Decimal(str(quote['total'])) == Decimal(str(quote['modules'][0]['total'])) + 100
    assert 'rates' not in customer_totals(quote)['fx']
    assert quote['fx']['rates']['EUR'] == '3.2'
    assert calculate(scene,rates=book)['currency'] == 'BYN'
    assert calculate(scene,rates=book)['groups']['materials']['base'] == 27.5


def test_glass_shelves_and_z1_infill_have_separate_material_prices():
    shelf = {**panel(),'item_id':'shelf','height':6,'blank_thickness_mm':6,
             'blank_shelf':'6/48846','blank_edge_code':'0000','body_variant_id':None}
    facade = {**panel(),'item_id':'glass','blank_front_frame':'Z1','blank_axis':'front',
              'blank_thickness_mm':20.5,'body_variant_id':None}
    prices = {'glass:shelf:6':{'amount':'18','currency':'BYN','unit':'m2'},
              'glass:z1:4':{'amount':'100','currency':'BYN','unit':'m2'}}
    lines = Lines(market=EstimateMarket('BYN','BYN',prices,lambda _: None))
    panel_costs({'items':[shelf,facade]},ratebook()[0],lines)
    quote = lines.finish(0,'2026-12-11')
    shelf_row, facade_row = quote['groups']['materials']['rows']
    assert (shelf_row['price_edit']['key'], shelf_row['base']) == ('glass:shelf:6', 4.32)
    assert (facade_row['price_edit']['key'], facade_row['base']) == ('glass:z1:4', 21.33)
    assert all(row['price_edit']['allowed_units'] == ['m2'] for row in (shelf_row,facade_row))
    assert 'fx' not in quote


def test_foreign_pricing_persists_with_own_prices_and_frozen_documents(api, settings, admin_user, monkeypatch):
    exchange = {'value':rates()}
    requested_rates = []

    def exchange_rates(_conn, currencies):
        requested_rates.append(currencies)
        return exchange['value']

    monkeypatch.setattr(wardrobe_estimate_api,'rates_for',exchange_rates)
    profile = api.patch('/api/v2/auth/currency',json={'currency':'PLN'})
    assert profile.status_code == 200, profile.text
    private = {'key':BOARD_KEY,'amount':'120','unit':'m2','currency':'PLN','name':'ЛДСП'}
    priced = api.put(PRICE_API,json=private)
    assert priced.status_code == 200, priced.text
    own_price_list = api.get(PRICE_API,params={'q':'Стекло'}).json()['items']
    glass = {row['key']: row for row in own_price_list if row['key'].startswith('glass:')}
    assert set(glass) == {'glass:cristallo:6','glass:z1:4','glass:shelf:4','glass:shelf:6','glass:shelf:8'}
    assert all(row['amount'] is None and row['units'] == ['m2'] for row in glass.values())
    assert api.put(PRICE_API,json={**private,'key':'glass:shelf:6','unit':'sheet'}).status_code == 422
    glass_price = api.put(PRICE_API,json={**private,'key':'glass:shelf:6','amount':'50'})
    assert glass_price.status_code == 200 and glass_price.json()['amount'] == '50'
    scene = {'items':[panel()]}
    preview_url = '/api/v2/3d-estimates/preview'
    shelf = {**panel(),'height':6,'blank_thickness_mm':6,'blank_shelf':'6/48846',
             'blank_edge_code':'0000','body_variant_id':None}
    glass_quote = api.post(preview_url,json={'items':[shelf]})
    assert glass_quote.status_code == 200, glass_quote.text
    glass_row, = glass_quote.json()['groups']['materials']['rows']
    assert (glass_row['price_edit']['key'],glass_row['base']) == ('glass:shelf:6',12)
    first = api.post(preview_url,json=scene).json()
    assert first['currency'] == 'PLN'
    expected_row = next(row for row in first['groups']['materials']['rows']
                        if row.get('price_edit', {}).get('key') == BOARD_KEY)
    assert expected_row['baseUnit'] == 120
    assert expected_row['price_edit']['source'] == 'account'
    euro = {**scene,'estimateCurrency':'EUR'}
    converted = api.post(preview_url,json=euro).json()
    converted_row = next(row for row in converted['groups']['materials']['rows']
                         if row.get('price_edit', {}).get('key') == BOARD_KEY)
    assert converted['currency'] == 'EUR' and converted_row['baseUnit'] == 30
    assert converted_row['price_edit']['amount'] == '120'
    assert converted_row['price_edit']['currency'] == 'PLN'

    created = api.post('/api/v2/3d-projects',json={'name':'Проба валюты','scene':euro})
    assert created.status_code == 201, created.text
    path = '/api/v2/3d-projects/' + created.json()['project_id']
    assert api.get(path+'/prices?version=1').json()['currency'] == 'EUR'
    issued = api.post(path+'/estimates',json={'version':1,'fingerprint':converted['fingerprint']})
    assert issued.status_code == 201, issued.text
    offer_pdf = api.get(path+'/estimates/'+issued.json()['estimate_id']+'.pdf').content
    assert 'EUR' in PdfReader(BytesIO(offer_pdf)).pages[0].extract_text()

    sales = path+'/sales'
    views = [image_url('#e7dec2'),image_url('#8fac9e')]
    saved = api.put(sales+'/variants/A',json={'revision':0,'project_version':1,'views':views})
    assert saved.status_code == 200, saved.text
    saved = api.put(sales+'/variants/B',json={'revision':1,'project_version':1,'views':views})
    assert saved.status_code == 200, saved.text
    requested_rates.clear()
    comparison = api.get(sales+'/compare').json()
    assert len(requested_rates) == 1
    assert comparison['currency'] == 'EUR' and comparison['fx']['date'] == '2026-12-11'
    assert 'rates' not in comparison['fx']
    assert set(comparison['variants']) == {'A','B'} and comparison['total_delta'] == 0
    released = api.post(sales+'/quotes',json={'variant':'A'})
    assert released.status_code == 201, released.text
    published = released.json()
    public = api.get('/api/v2'+published['url']).json()
    assert public['currency'] == 'EUR' and public['fx']['date'] == '2026-12-11'
    assert 'rates' not in public['fx'] and 'base' not in public and 'manager' not in public
    assert 'EUR' in api.get(published['url']).text
    pdf = api.get(published['pdf_url']).content
    assert 'EUR' in PdfReader(BytesIO(pdf)).pages[0].extract_text()

    exchange['value'] = rates(euro='4.8',day=12)
    assert api.put(PRICE_API,json={**private,'amount':'150'}).status_code == 200
    assert api.post(preview_url,json=euro).json()['fingerprint'] != converted['fingerprint']
    assert api.get('/api/v2'+published['url']).json() == public
    assert api.get(published['pdf_url']).content == pdf
    assert api.get(path+'/estimates/'+issued.json()['estimate_id']+'.pdf').content == offer_pdf
    assert api.get(path+'/prices?version=1').json()['fx']['date'] == '2026-12-11'

    new_scene = deepcopy(euro)
    new_scene['estimateCurrency'] = 'PLN'
    update = api.patch(path,json={'name':'Проба валюты','version':1,'scene':new_scene})
    assert update.status_code == 200, update.text
    two = api.post(sales+'/quotes',json={'variant':'A'}).json()
    assert two['diff']['total_delta'] is None
    assert (two['diff']['currency_before'],two['diff']['currency_after']) == ('EUR','PLN')

    def unavailable(*_):
        raise RatesUnavailable()

    monkeypatch.setattr(wardrobe_estimate_api,'rates_for',unavailable)
    missing_rates = api.post(preview_url,json=euro)
    assert missing_rates.status_code == 503
    assert missing_rates.json()['detail']['code'] == 'EXCHANGE_RATES_UNAVAILABLE'

    def failed_geometry(*_, **__):
        raise SubprocessError()

    monkeypatch.setattr(wardrobe_estimate_api,'calculate_for_user',failed_geometry)
    album = api.post(path+'/sales-album/preflight',json={'version':2})
    assert album.status_code == 503
