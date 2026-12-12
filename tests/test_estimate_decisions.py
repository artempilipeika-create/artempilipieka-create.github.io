from decimal import Decimal

import pytest
from pydantic import ValidationError

from backend.v2.kitchen_estimate import Breakdown
from backend.v2.material_prices import without_private_prices
from backend.v2.three_d_api import Scene
from backend.v2.wardrobe_estimate import Lines, calculate, customer_totals
from tests.test_wardrobe_estimate import BOARD, panel


def test_confirmed_line_total_balances_and_expires_on_quantity_geometry_price_or_currency_change():
    items = [panel(), dict(panel(), item_id='second')]

    def estimate(decisions=None, qty=None, rate=None):
        lines = Lines(Breakdown(items))
        for item in items:
            lines.owner(item)
            lines.add('work', 'drilling-unverified:hinge', 'Петли', qty, 'шт.', rate)
        return lines.finish(25, '2026-12-12', 500, decisions=decisions)

    first = estimate()['groups']['work']['rows'][0]['review']
    assert first['itemIds'] == ['sample', 'second'] and first['kind'] == 'drill'
    decisions = {first['id']: dict(currency='BYN', amountCents=1201, included=False)}
    quote = estimate(decisions)
    assert quote['complete'] and quote['base'] == 12.01 and quote['total'] == 20.01
    assert sum(Decimal(str(m['total'])) for m in quote['modules']) == Decimal('15.01')
    assert 'review' not in str(customer_totals(quote))
    assert not estimate(decisions, qty=3)['complete']
    assert estimate(decisions, qty=3, rate=1)['base'] == 6
    assert not estimate({first['id']: dict(decisions[first['id']], currency='EUR')})['complete']
    items[0]['blank_length_mm'] += 10
    assert not estimate(decisions)['complete']


def test_decision_validation_and_private_scene():
    key = 'a' * 64
    included = dict(currency='BYN', amountCents=0, included=True)
    scene = Scene(items=[panel()], estimateDecisions={key: included}).model_dump(mode='json')
    assert scene['estimateDecisions'][key] == included
    assert 'estimateDecisions' not in without_private_prices(scene)
    for wrong in [dict(included, included=False), dict(included, amountCents=1), dict(included, amountCents=False)]:
        with pytest.raises(ValidationError):
            Scene(items=[panel()], estimateDecisions={key: wrong})
    with pytest.raises(ValidationError):
        Scene(items=[panel()], estimateDecisions={'bogus': included})


def test_oversize_stock_is_never_cleared_by_confirming_cost():
    sheet = dict(variantIds=[BOARD], brand='sample', code='A', texture='B', thickness=18, price=100)
    book = dict(sheets=[sheet], edges=[], operations={}, sheetFormats={BOARD: [610, 1000]})
    q = calculate({'items': [panel()]}, rates=(book, {}, {}))
    issue = q['stockConflicts'][0]
    assert issue['itemId'] == 'sample' and issue['usableLength'] == 590
    row = next(r for r in q['groups']['work']['rows'] if r['key'].startswith('cut-missing:'))
    assert not row['review']['editable']
