"""Kitchen quotations use installed parts and leave unverified configurations visible."""
from decimal import Decimal

import pytest

from backend.v2 import kitchen_estimate as kitchen
from backend.v2 import wardrobe_estimate as estimate
from backend.v2.estimate_market import EstimateMarket
from backend.v2.hardware_purchasing import hardware_catalogue
from backend.v2.kitchen_worktop import WORKTOP_ID
from backend.v2.three_d_document import hardware_for
from tests.test_kitchen_estimate import cabinet
from tests.test_wardrobe_estimate import BOARD, panel


def worktop(width=600, length=600, **changes):
    item = dict(panel(), item_id='top', name='Столешница', estimate_role='counter',
                blank_length_mm=length, blank_width_mm=width, blank_thickness_mm=38,
                blank_edge_code='1111', blank_edge_thickness_mm=1, body_variant_id=WORKTOP_ID)
    return {**item, **changes}


def top_book():
    book = estimate.ratebook()[0]
    board = dict(variantIds=[WORKTOP_ID], family='countertop', thickness=38, price=100, price_unit='m',
                 brand='EGGER', code='F243 ST76', texture='ST76', name='Столешница',
                 bazis=dict(article='F243 ST76', thickness='38'))
    edge = dict(width='42', thickness='1', name='ПВХ', article='В цвет столешницы',
                bazis_price=dict(amount='0.5', unit='m', currency='BYN'))
    return {**book, 'sheets':[board], 'sheetFormats':{WORKTOP_ID:[4100, 600]},
            'bazisEdges':{}, 'worktopEdge':edge}


def panels(book, *items):
    lines = estimate.Lines()
    estimate.panel_costs(dict(items=items), book, lines)
    return lines


def test_worktop_factory_width_tape_and_saw_charge():
    book = top_book()
    lines = panels(book, worktop())
    assert not lines.stock_conflicts
    edge, sheet = lines.groups['materials'].values()
    assert (edge['qty'], edge['rate'], edge['article']) == (Decimal('2.4'), Decimal('.50'), 'В цвет столешницы')
    assert sheet['qty'] == Decimal('.6')
    cut = lines.groups['work']['cutPostforming38']
    # A full-width top needs just one crosscut. There is no longitudinal cut.
    assert cut['qty'] == Decimal('.6') and estimate.cents(cut['qty'] * cut['rate']) == Decimal('1.02')
    assert estimate.CUT['trim_top_mm'] == estimate.CUT['trim_bottom_mm'] == 10
    assert panels(book, worktop(width=603)).stock_conflicts[0]['usableWidth'] == 600
    assert panels(book, worktop(length=4083)).stock_conflicts[0]['usableLength'] == 4080
    regular = panels(book, worktop(estimate_role='side'))
    assert regular.stock_conflicts[0]['usableWidth'] == 580
    assert next(iter(regular.groups['materials'].values()))['rate'] is None
    book['bazisEdges'] = {'F243 ST76':[{**book['worktopEdge'], 'edge_id':'exact', 'article':'exact'}]}
    assert next(iter(panels(book, worktop()).groups['materials'].values()))['article'] == 'exact'


@pytest.mark.parametrize('kind', ['sink', 'hob'])
def test_fixtures_are_included_once_and_u_milling_is_separate(kind):
    fixture = dict(kind=kind, width=500, depth=480, front_offset=60, offset_x=0,
                   finish='steel', faucet='arch', faucet_finish='chrome')
    item = dict(cabinet(width=600), item_id='base', worktop_thickness=38, worktop_fixture=fixture)
    ops = kitchen.project_geometry(dict(items=[item]))['operations']
    cut, = [op for op in ops if op['key'].endswith('worktop-cutout')]
    assert (cut['item'], cut['key'], cut['qty']) == ('base', kind+'-worktop-cutout', 1)
    rates = estimate.ratebook()[0]['operations']
    lines = estimate.Lines()
    lines.work(rates, cut['key'], 1)
    lines.work(rates, 'sink-u-cut', Decimal('1.011'))
    result = lines.finish(0, '2026-12-16', installation_cents=5000)
    included, milling = result['groups']['work']['rows']
    assert 'входит в монтаж' in included['name'] and included['amount'] == 0
    assert result['complete'] and milling['amount'] == 11.73 and result['total'] == 61.73


def kitchen_part(key, model='base-sink', **extra):
    spec = dict(kitchenModel=model, kitchenStandard=5, width=600, height=720, depth=510,
                thickness=18, sections=1, **extra)
    return dict(panel(), item_id='s:'+key, assistant_carcass=dict(group_id='s', spec=spec))


@pytest.mark.parametrize('model,sink,gola,qty', [
    ('base-sink', True, False, 4), ('base-sink', True, True, 0),
    ('base-corner', True, False, 6), ('base-corner', False, False, 0),
])
def test_sink_brackets_and_partner_screws(model, sink, gola, qty):
    it = kitchen_part('rail-front', model, workshop=dict(sink=sink), front=dict(topProfile=gola))
    book, prices, drilling = estimate.ratebook()
    rows = [r for r in hardware_for(it)[0] if r['article'] in ('MF-BAZIS-32', '81320')]
    assert [r['qty'] for r in rows] == ([qty, qty*2] if qty else [])
    assert prices['MF-BAZIS-32']['price'] == .50
    assert prices['81320']['pack'] == 50
    assert sum(r['qty'] * h['count'] for r in rows for h in kitchen.fitting_rule(it, r, drilling)) == qty*2
    assert kitchen.fitting_rule(it, dict(name='Другой крепёж', article='81320'), drilling) is None


def test_pilots_and_full_patterns_are_counted_per_kit_only():
    it = kitchen_part('bottom', feet=dict(article='86502', layout='width', front=80, rear=50))
    book, _, drilling = estimate.ratebook()
    rows = [r for r in hardware_for(it)[0] if r['article'] in ('86502','29164')]
    assert [r['qty'] for r in rows] == [4, 16]
    lines = estimate.Lines()
    for row in rows:
        estimate.drill_costs(book['operations'], lines, kitchen.fitting_rule(it, row, drilling), row['qty'])
    assert lines.groups['work']['drill:3:blind']['qty'] == 16
    assert kitchen.fitting_rule(kitchen_part('top'), dict(article='29164'), drilling) is None
    for article, count in [('114062', 8), ('122848', 16), ('114066', 8), ('115611', 4)]:
        it = kitchen_part('bottom', 'base-basket', kitchenBasket=dict(article=article, variant=article))
        assert kitchen.fitting_rule(it, dict(article=article), drilling) == [dict(kind='blind', diameter=3, count=count)]
    assert kitchen.fitting_rule(kitchen_part('tall-cargo-face', 'tall-cargo'), dict(article='114070'), drilling)[0]['count'] == 16
    for dia in (2, 6, 10):
        assert book['operations'][f'drill:{dia}:blind']['price'] == .44
    frame = estimate.Lines()
    estimate.drill_costs(book['operations'], frame, drilling['z1:71T950A-ONS'], 3, frame=True)
    holes, = frame.groups['work'].values()
    assert (holes['key'], holes['qty'], holes['rate']) == ('drill:z1:6:blind', 6, Decimal('.44'))
    for code in ('115816', '115817', '115812', '115813', '115818', '118034'):
        assert hardware_catalogue()['hardware:pcs:'+code]['catalogue_price'] == 3.26
        assert kitchen.fitting_rule(kitchen_part('door-left','wall-loft'), dict(article=code), drilling)[0]['count'] == 5


def test_corner_reference_is_only_for_the_specified_shield_and_finish():
    item = dict(kitchen_part('corner-blind', 'base-corner'), blank_edge_thickness_mm=2)
    board = dict(variantIds=[BOARD], family='board', name='Белый', thickness=18, price=16, brand='BYSPAN',
                 code='605 PO', texture='PO', bazis=dict(article='605 PO', thickness='18'))
    book = {**estimate.ratebook()[0], 'sheets':[board], 'bazisEdges':{}}
    def edge(it):
        return next(iter(panels(book, it).groups['materials'].values()))
    assert edge(item)['rate'] == Decimal('3.17213')
    assert '22 × 2' in edge(item)['name'] and 'ориентир' in edge(item)['name']
    assert edge(dict(item, item_id='s:door-left'))['rate'] is None
    board['texture'] = 'PE'
    assert edge(item)['rate'] is None


def test_vitrine_net_glass_and_frame_keep_separate_private_prices():
    shelf = dict(panel(), item_id='shelf', blank_shelf='4/48846', blank_thickness_mm=4)
    door = dict(panel(), item_id='door', blank_front_frame='Z1', blank_thickness_mm=20.5)
    market = EstimateMarket('BYN', 'BYN', {}, None)
    scene = dict(items=[shelf, door])
    def price(overrides=None):
        lines = estimate.Lines(market=market)
        estimate.panel_costs(scene, estimate.ratebook()[0], lines)
        return lines.finish(0, '2026-12-16', overrides=overrides)
    quote = price()
    materials = {r['key']:r for r in quote['groups']['materials']['rows']}
    assert materials['glass:shelf:4']['base'] == 9.36
    assert materials['glass:z1:4']['base'] == 8.32
    # The 600 × 400 frame takes a 572.5 × 372.5 infill; the shelf is full size.
    cut, = quote['groups']['work']['rows']
    assert (cut['key'], cut['qty'], cut['base']) == ('glass-cut-4', 3.89, 2.49)
    profile = next(r for r in quote['groups']['hardware']['rows'] if r['key']=='frame-z1')
    assert profile['base'] == 30.02 and profile['price_edit']['key'] == 'hardware:m:Z1'
    assert hardware_catalogue()['hardware:m:Z1']['catalogue_price'] == 15.01
    priced = price({'glass:shelf:4':dict(amount='50', currency='BYN', unit='m2')})
    assert [r['base'] for r in priced['groups']['materials']['rows']] == [12, 8.32]
