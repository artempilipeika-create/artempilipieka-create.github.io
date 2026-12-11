from collections import Counter
from copy import deepcopy
from datetime import date
from decimal import Decimal
from hashlib import sha256
from io import BytesIO
from pathlib import Path

from pypdf import PdfReader

from backend.v2 import wardrobe_estimate_api
from backend.v2.pricing_currency import ExchangeRates
from tests.stage03.test_api import admin_user, api, publish, settings
from tests.test_project_quotes import image_url


ROOT = Path(__file__).resolve().parents[1]
SOURCES = (
    ('hood', 'Шкаф под вытяжку', '0f723ea56bc966f3c8abbd202818668a1a526638b4c5624bd874e9ca55f4149a',
     'ВМД2-600. Под вытяжку без дна.fr3d', (900, 958, 342), ('left', 'right'), 10),
    ('dryer-left', 'Шкаф с сушкой, одна дверь', '9e9eaefb134cd34b5ebb24b7dee066e514eff4816fc420fdff3f4a4e6ec5fb99',
     'ВМД1-600. отк L. (Сушка).Паз.fr3d', (600, 720, 320), ('left',), 6),
    ('dryer-pair', 'Шкаф с сушкой, две двери', '0320bb385eca1dc4e455db67dd5f3b87a97d1dba98effa29c3969c669a4be9f8',
     'ВМД2-600.(Сушка).Паз.fr3d', (600, 720, 320), ('left', 'right'), 7),
)


def upper_scene(board):
    items = []
    for (key, name, digest, filename, (width, height, depth), _, _), x in zip(SOURCES, (-950, 0, 800)):
        items.append(dict(item_id=key, name=name, bazis_id='bazis.' + digest[:12], bazis_file=filename,
                          bazis_sha256=digest, bazis_resize=key != 'hood', module_type='wall_cabinet',
                          width=width, height=height, depth=depth, body_height=height, base_height=0,
                          layout='doors', drawers=0, base='wall', handles='handles', x=x, z=-1400, rotation=0,
                          elevation_mm=1458, body_variant_id=board, front_variant_id=board))
    return {'room': {'width': 4000, 'depth': 3200, 'height': 2700, 'setup_complete': True, 'survey': 'none'},
            'items': items}


def successful(response, status=200):
    assert response.status_code == status, response.text
    return response.json()


def test_three_upper_sources_survive_currency_switch_and_frozen_proposal(api, settings, admin_user, monkeypatch):
    fx = {'day': 11, 'eur': '3.2'}

    def exchange(_conn, _currencies):
        return ExchangeRates(date(2026, 12, fx['day']), {
            'BYN': Decimal('1'), 'PLN': Decimal('0.8'), 'EUR': Decimal(fx['eur']),
            'USD': Decimal('3'), 'RUB': Decimal('0.04'),
        })

    monkeypatch.setattr(wardrobe_estimate_api, 'rates_for', exchange)
    _, release_id = publish(api)
    catalogue = successful(api.get('/api/v2/catalogue/materials', params={'release': release_id}))
    board = next(row['variant_id'] for row in catalogue['items'] if row['article'] == '621 PO')
    scene = upper_scene(board)
    projects = '/api/v2/3d-projects'
    name = 'Проверка верхних шкафов и КП'
    project = successful(api.post(projects, json={'name': name, 'scene': scene}), 201)
    path = projects + '/' + project['project_id']
    saved = successful(api.get(path))
    assert [(item['bazis_id'], item['bazis_file'], item['bazis_sha256'], item['bazis_resize'])
            for item in saved['scene']['items']] == [
        (item['bazis_id'], item['bazis_file'], item['bazis_sha256'], item['bazis_resize']) for item in scene['items']
    ]

    successful(api.patch('/api/v2/auth/currency', json={'currency': 'PLN'}))
    price = {'key': f'sheet:{board}:18', 'amount': '120', 'currency': 'PLN', 'unit': 'm2'}
    successful(api.put('/api/v2/account/material-prices', json=price))
    preview = '/api/v2/3d-estimates/preview'
    pln = successful(api.post(preview, json=saved['scene']))
    assert pln['currency'] == 'PLN'

    euro = {**saved['scene'], 'estimateCurrency': 'EUR'}
    revised = successful(api.patch(path, json={'name': name, 'version': saved['version'], 'scene': euro}))
    reopened = successful(api.get(path))['scene']
    assert reopened['estimateCurrency'] == 'EUR' and reopened['items'] == saved['scene']['items']
    eur = successful(api.post(preview, json=reopened))
    assert eur['currency'] == 'EUR' and eur['fx']['date'] == '2026-12-11'

    def board_row(quote):
        return next(row for row in quote['groups']['materials']['rows']
                    if row.get('price_edit', {}).get('key') == price['key'])

    quotes = {'PLN': pln, 'EUR': eur}
    for currency in ('BYN', 'USD', 'RUB'):
        quotes[currency] = successful(api.post(preview, json={**reopened, 'estimateCurrency': currency}))
    expected_units = {'BYN': 96, 'USD': 32, 'EUR': 30, 'PLN': 120, 'RUB': 2400}
    for currency, expected in expected_units.items():
        converted = quotes[currency]
        assert converted['currency'] == currency
        board_price = board_row(converted)
        assert board_price['baseUnit'] == expected
        own_price = board_price['price_edit']
        assert (own_price['amount'], own_price['currency'], own_price['source']) == ('120', 'PLN', 'account')

    sales = path + '/sales'
    views = [image_url('#e7dec2'), image_url('#8fac9e')]
    successful(api.put(sales + '/variants/A', json={
        'revision': 0, 'project_version': revised['version'], 'views': views,
    }))
    quote = successful(api.post(sales + '/quotes', json={'variant': 'A'}), 201)
    public = '/api/v2' + quote['url']
    frozen = successful(api.get(public))
    assert frozen['status'] == 'preliminary' and frozen['missing'] > 0
    assert (frozen['currency'], frozen['fx']['date'], frozen['total']) == ('EUR', '2026-12-11', eur['total'])
    assert {'manager', 'base', 'scene'}.isdisjoint(frozen)
    assert 'rates' not in frozen['fx']
    assert {module['name']: module['dimensions'] for module in frozen['modules']} == {
        name: list(dimensions) for _, name, _, _, dimensions, _, _ in SOURCES
    }
    proposal = api.get(quote['pdf_url'])
    assert proposal.status_code == 200 and 'EUR' in PdfReader(BytesIO(proposal.content)).pages[0].extract_text()

    readiness = successful(api.get(sales + '/readiness', params={'quote_id': quote['id']}))
    assert 'native_url' in readiness, readiness['issues']
    native_reply = api.get(readiness['native_url'])
    native = successful(native_reply)
    assert sha256(native_reply.content).hexdigest() == readiness['native_sha256']
    assert not native['skipped_non_bazis'] and len(native['items']) == 3
    released_parts = native['production_release']['parts']
    assert Counter(row['module_id'] for row in released_parts) == {
        key: panels for key, _, _, _, _, _, panels in SOURCES
    }
    by_sha = {item['source_sha256']: item for item in native['items']}
    for key, _, digest, file, dimensions, sides, panels in SOURCES:
        item = by_sha[digest]
        assert item['source_file'] == file
        directory = 'wall-hood-native' if key == 'hood' else 'cabinet_assets/planner/modern-cabinet-sources'
        assert sha256((ROOT / 'backend/v2' / directory / file).read_bytes()).hexdigest() == digest
        assert [item['target'][axis] for axis in ('width', 'height', 'depth')] == list(dimensions)
        parts = item['construction']['parts']
        assert len(parts) == panels
        assert tuple(door['side'] for door in item['construction']['doors']) == sides
        if key == 'hood':
            assert len(next(part for part in parts if part['thickness'] == 10)['native_polygon']['holes']) == 2
        else:
            assert any(row['article'] == '113272' and row['quantity'] == 1
                       for row in item['construction']['hardware']['items'])

    modified = deepcopy(reopened)
    modified['items'].pop()
    fx.update(day=12, eur='4.8')
    successful(api.put('/api/v2/account/material-prices', json={**price, 'amount': '150'}))
    successful(api.patch(path, json={'name': name, 'version': revised['version'], 'scene': modified}))
    after = successful(api.post(preview, json=modified))
    assert after['fx']['date'] == '2026-12-12' and after['total'] != eur['total']
    assert api.get(readiness['native_url']).content == native_reply.content
    api.cookies.clear()
    assert successful(api.get(public)) == frozen
    assert api.get(quote['pdf_url']).content == proposal.content
    assert 'EUR' in api.get(quote['url']).text
