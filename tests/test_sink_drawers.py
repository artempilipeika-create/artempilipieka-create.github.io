from collections import Counter

import pytest

from backend.v2.assistant_model import SinkDrawer
from backend.v2.constructor_cutlist import item_panels
from backend.v2.execution_drafts import require_complete_executions
from backend.v2.hardware_purchasing import hardware_catalogue
from backend.v2.kitchen_estimate import Breakdown
from backend.v2.sales_hardware import ledger
from backend.v2.sink_drawers import BLACK_M500_SIDES, KITS, from_spec, sink_purchase_rows
from backend.v2.wardrobe_estimate import Lines, hardware_costs, ratebook
from backend.v2.three_d_document import hardware_for


def sink(mode, width=600, depth=510, **changes):
    q = dict(model=mode, guide=0, finish='grey', bowl=195, pipesWidth=200, pipesDepth=230,
             gap=10, offset=0, left=0, right=0, measured=True)
    spec = dict(kitchenModel='base-sink', recipe='sink', width=width, height=720, depth=depth, thickness=18,
                sinkDrawer=SinkDrawer(**{**q, **changes}).model_dump(), front=dict(topProfile=True))
    boards, _, origin = from_spec(spec)
    boards['basket-face-1'] = (715-origin, width-3, 'front')
    return dict(items=[dict(item_id='unit:'+key, module_type='blank', name=key, blank_axis=axis,
                            blank_length_mm=w, blank_width_mm=h, blank_thickness_mm=18 if axis=='front' else 16,
                            assistant_carcass=dict(group_id='unit',spec=spec))
                       for key,(w,h,axis) in boards.items()])


@pytest.mark.parametrize('mode,holes,fronts', [('strip',34,4), ('c',40,4), ('m',28,4)])
@pytest.mark.parametrize('length', [450,500])
def test_one_pair_of_slides_and_donor_machining(mode,holes,fronts,length):
    scene = sink(mode,guide=length)
    require_complete_executions(scene)
    face = scene['items'][-1]
    _, kits, _ = from_spec(face['assistant_carcass']['spec'])
    assert sum(sum(kit['holes'].values()) for kit in kits) == holes
    rows, _ = hardware_for(face)
    articles = Counter()
    for row in rows:
        articles[row['article'].split()[0]] += row['qty'] * (2 if row['unit']=='set' else 1)
    assert articles[f'750.{length}1S'] == 2
    assert sum(n for k,n in articles.items() if k.startswith('ZF7')) == fronts
    if mode=='strip':
        board = item_panels(scene['items'][0], {})[0]
        assert f'307 × {length-148} мм' in board['productionNote']
        assert board['length']==529 and board['width']==length-10
    else:
        assert all('productionNote' not in item_panels(i,{})[0] for i in scene['items'])


def test_sink_checks_and_missing_parts():
    with pytest.raises(ValueError,match='сифон|Сифон'):
        sink('m',offset=25)
    with pytest.raises(ValueError,match='мало места'):
        sink('strip',pipesDepth=351)
    with pytest.raises(ValueError,match='замеры'):
        require_complete_executions(sink('c',measured=False))
    scene = sink('m',offset=10)
    assert [b['blank_length_mm'] for b in scene['items'][:-1]] == [153,150,133,130]
    scene['items'].pop(1)
    with pytest.raises(ValueError,match='комплектность'):
        require_complete_executions(scene)


def sink_quote(scene, markup=0):
    lines = Lines(Breakdown(scene['items']))
    hardware_costs(scene, *ratebook(), lines)
    return lines.finish(markup, '2026-12-16')


def test_all_sink_kits_have_matching_estimate_ledger_and_purchase_prices():
    catalogue = {(r['article'], r['unit']): r for r in hardware_catalogue().values()}
    covered = set()
    for kit in KITS.values():
        if kit['kind'] == 'rail':
            continue
        scene = sink(kit['kind'], depth=560, guide=kit['length'], finish=kit['finish'])
        groups = sink_quote(scene)['groups']
        quoted = {r['article']: r for r in groups['hardware']['rows']}
        bought, _ = ledger(scene)
        assert not groups['hardware']['missing']
        assert {k: v['qty'] for k, v in quoted.items()} == {r['article']: r['qty'] for r in bought}
        for row in bought:
            sku = row['article']
            price = catalogue[sku, row['unit']]
            assert quoted[sku]['baseUnit'] == price['catalogue_price'] > 0
            if sku.endswith(('SW-M', 'CS-M', 'SEIW')):
                covered.add(sku)
                assert price['supplier'].startswith('https://antarion.by/catalog/blum/')
                assert price['checked'] == '2026-12-16'
        assert any(r['key']=='sink-u-cut' for r in groups['work']['rows']) == (kit['kind']=='strip')
    assert len(covered) == 25  # 24 exact articles plus one complete pair for two loose sides.


@pytest.mark.parametrize('width,guide,metres,cost', [
    (600, 0, 1.011, 11.73), (600, 450, .911, 10.57), (800, 500, 1.211, 14.05)])
def test_milling_only_along_the_three_open_cut_edges(width, guide, metres, cost):
    scene = sink('strip', width=width, guide=guide, finish='white')
    require_complete_executions(scene)
    result = sink_quote(scene, markup=20)
    cut, = (r for r in result['groups']['work']['rows'] if r['key']=='sink-u-cut')
    assert (cut['qty'], cut['unit'], cut['baseUnit'], cut['base']) == (metres, 'м', 11.6, cost)
    assert cut['unitPrice'] == 13.92 and not cut['reason']
    assert cut['source'].startswith('https://timbel.info/')


def test_black_m500_keeps_physical_sides_and_buys_two_pairs_with_covers():
    scene = sink('m', finish='black')
    face = scene['items'][-1]
    physical, _ = hardware_for(face)
    rows = sink_quote(scene)['groups']['hardware']['rows']
    assert hardware_for(face)[0] == physical
    for sku in BLACK_M500_SIDES:
        assert sum(r['qty'] for r in physical if r['article']==sku) == 2
        assert not any(r['article']==sku for r in hardware_catalogue().values())
    assert sum(r['qty'] for r in physical if r['article'].startswith('ZA7.')) == 8
    assert not any(r['article'].startswith('ZA7.') or r['article'] in BLACK_M500_SIDES for r in rows)
    pair, = (r for r in rows if r['article']=='770M5002S Z R+L V1 CS-M')
    assert (pair['qty'], pair['unit'], pair['baseUnit'], pair['base']) == (2, 'компл.', 139.15, 278.30)


@pytest.mark.parametrize('model,finish,qty', [('strip','black',2), ('c','black',4), ('m','white',4)])
def test_only_covers_outside_the_purchased_pairs_are_charged(model, finish, qty):
    rows = sink_quote(sink(model, finish=finish))['groups']['hardware']['rows']
    caps = sorted((r['baseUnit'], r['qty']) for r in rows if r['article'].startswith('ZA7.'))
    assert caps == [(0.67, qty), (1.22, qty)]


def test_unmatched_sides_are_never_priced_as_a_pair():
    left, right = BLACK_M500_SIDES
    for qty in (None, 0):
        rows = [dict(article=left, qty=1, unit='pcs'), dict(article=right, qty=qty, unit='pcs')]
        assert list(sink_purchase_rows(rows)) == rows
