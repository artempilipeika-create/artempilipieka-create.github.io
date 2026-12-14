import json
from decimal import Decimal
from uuid import uuid4

import pytest
from pydantic import ValidationError

from backend.v2 import bazis_rates, commercial_pricing, sheet_price_list
from backend.v2.calculation_engine import calculate
from tests.stage04.test_engine import fixture, op


def sample(monkeypatch):
    release = uuid4()
    data = dict(release=str(release), namespace='test', currency='BYN', source_date='2026-02-01',
                length=2800, width=2070, groups=[dict(cards=[7, 9], sheet='101.31', m2='17.48')])
    monkeypatch.setenv('MF_SHEET_PRICE_LIST', json.dumps(data))
    board = dict(bazis_id=7, source_namespace='test', family='board', kind='material', name='Board',
                 length='2800', width='2070', thickness='18', variant_id='material-18', decor='621 PO',
                 bazis_price=dict(unit='m2', amount='15', source='Prior', date='2026-01-01'))
    return release, data, board


def test_rates_cover_each_unit_without_mutating_the_catalogue(monkeypatch):
    release, _, card = sample(monkeypatch)
    rates = sheet_price_list.for_release(release)
    assert bazis_rates.estimate_board(card, rates)['price'] == '17.48'
    assert bazis_rates.estimate_board(card, rates)['date'] == '2026-02-01'
    assert bazis_rates.estimate_board(card)['price'] == '15'
    assert sheet_price_list.for_release(uuid4()) == {}
    for changed in [dict(bazis_id=8, decor='621 PE'), dict(family='countertop'),
                    dict(kind='edge'), dict(width='1220'), dict(source_namespace='second')]:
        assert bazis_rates.rate({**card, **changed}, sheet_prices=rates)['amount'] == '15'
    price = bazis_rates.rate(card, sheet_prices=rates)
    assert commercial_pricing.material_prices(card, price) == {
        'per_sheet': Decimal('101.31'), 'per_m2': Decimal('17.48')}
    inputs, _ = fixture()
    inputs['prices']['material-18'] = price
    assert op(calculate(inputs), 'clean_sheets')[0]['gross'] == '101.31'
    inputs['revision']['commercial_cut'] = True
    line = op(calculate(inputs), 'clean_sheets')[0]
    assert line['unit_price'] == '17.48' and line['gross'] == '4.20'


def test_first_price_and_explicit_sale_book_priority(monkeypatch):
    release, _, board = sample(monkeypatch)
    del board['bazis_price']
    first = {'item_id': board['variant_id'], 'snapshot': board}
    manual = dict(item_id=board['variant_id'], amount='99', unit='sheet')

    class Connection:
        def execute(self, query, args):
            if 'mf_catalogue_items' in query:
                assert args == (release, True)
                return [first]
            assert 'mf_sale_price_entries' in query
            return self

        def fetchall(self):
            return [manual]

    fn = commercial_pricing.published_prices
    assert fn(Connection(), {'price_book_id': None}, release, None)[1]['material-18']['amount'] == '17.48'
    monkeypatch.setattr(commercial_pricing.profiles, 'get', lambda *args: dict(release_id=release, book_id=1))
    monkeypatch.setattr(commercial_pricing.profiles, 'effective', lambda *args: True)
    assert fn(Connection(), {'price_book_id': 1}, release, None)[1]['material-18'] == manual


@pytest.mark.parametrize('bad', [
    dict(m2='17.47'), dict(cards=[7, 7]), dict(sheet='0'), dict(m2='-1'), dict(m2='17.481')])
def test_inconsistent_rows_are_rejected(monkeypatch, bad):
    release, data, _ = sample(monkeypatch)
    data['groups'][0].update(bad)
    monkeypatch.setenv('MF_SHEET_PRICE_LIST', json.dumps(data))
    with pytest.raises(ValidationError):
        sheet_price_list.for_release(release)
