from decimal import Decimal

from backend.v2.assistant_model import metal_drawer_kit
from backend.v2.kitchen_estimate import Breakdown
from backend.v2.sales_hardware import module_hardware
from backend.v2.wardrobe_estimate import Lines, hardware_costs, ratebook


def drawer(series, length=550, *, group='A', slot=0, width=600, behind=1):
    system = 'legrabox-' + series
    depth = length + 20
    kit = metal_drawer_kit(system, depth, 320)
    assert kit['length'] == length
    bank = dict(kind='external', faces=[{}, {}])
    if series.startswith('inner-'):
        slot = 2
        bank['hidden'] = dict(system=system, behind=behind)
    spec = dict(kitchenModel='base-drawer-unit', thickness=18, width=width, drawerBanks=[bank])
    floor = kit['boards']['bottom']
    return dict(item_id=f'{group}:drawer-0-{slot}-bottom', name='Дно', module_type='blank',
                blank_axis='horizontal', blank_thickness_mm=16, width=width-36-floor['deduction'],
                height=16, depth=floor['d'], assistant_carcass=dict(group_id=group, spec=spec),
                drawer_kit=dict(system=system, depth=depth, height=320))


def estimate(*items, rates=None, markup=0):
    lines = Lines(Breakdown(items))
    hardware_costs({'items':items}, *(rates or ratebook()), lines)
    result = lines.finish(markup, '2026-12-15')
    return result, {r['article']: r for r in result['groups']['hardware']['rows']}


def test_all_32_legrabox_kits_buy_one_pair_of_guides_sides_and_rear_holders():
    articles = set()
    for series in ('m', 'c', 'f', 'inner-m', 'inner-c'):
        lengths = (400, 450, 500, 550) if series=='f' else (300, 350, 400, 450, 500, 550, 650)
        for length in lengths:
            quote, rows = estimate(drawer(series, length))
            assert not quote['groups']['hardware']['missing']
            for article, part in rows.items():
                if article == '20646':
                    continue  # AKS screws in the workshop's M 300
                articles.add(article)
                assert part['baseUnit'] > 0 and part['source'].startswith('https://antarion.by/catalog/blum/')
                assert part['checked'] == '2026-12-15'
            for prefix in ('753.' if length==650 else '750.', '770'+series[-1].upper(), 'ZB7'):
                parts = [r for sku, r in rows.items() if sku.startswith(prefix)]
                assert sum(r['qty'] * (2 if r['unit']=='компл.' else 1) for r in parts) == 2
            assert any(a.startswith('ZV7') for a in rows) == series.startswith('inner-')
            assert any(a.startswith('ZR7') for a in rows) == (series=='inner-c')
            assert any(a.startswith('ZF7') for a in rows) == (not series.startswith('inner-'))
            assert any(a.startswith('ZA7') for a in rows) == (length==500 and not series.startswith('inner-'))
    assert len(articles) == 40


def test_two_fronts_and_one_hidden_drawer_reconcile_to_the_kopeck():
    items = [drawer('c'), drawer('m', slot=1), drawer('inner-m')]
    quote, rows = estimate(*items, markup=17)
    # Furniture purchase is unchanged. C, M and inner M add 22, 16 and 12 bores.
    assert quote['complete'] and quote['groups']['hardware']['base'] == 1092.01
    assert quote['groups']['work']['base'] == 22.00 and quote['base'] == 1114.01
    assert rows['750.5501S K R+L MP ZN']['qty'] == 3
    assert rows['770M5502S Z R+L V1 OG-M']['qty'] == 2
    assert rows['ZF7M70E2 FROB V500 ZN']['qty'] == 2
    drawers = quote['modules'][0]['drawers']
    assert [d['base'] for d in drawers] == [368.38, 291.42, 454.21]
    assert [Decimal(str(d['base'])) - holes*Decimal('0.44') for d,holes in zip(drawers,[22,16,12])] == [
        Decimal('358.70'), Decimal('284.38'), Decimal('448.93')]
    assert 'Скрытая за верхним фасадом' in drawers[2]['name']
    assert sum(Decimal(str(d['total'])) for d in drawers) == Decimal('1303.39')


def test_f500_retail_sides_and_caps_replace_only_the_purchased_set():
    item = drawer('f', 500)
    quote, rows = estimate(item)
    assert quote['groups']['hardware']['base'] == 467.68
    assert quote['groups']['work']['base'] == 11.44 and quote['base'] == 479.12
    assert '770F5002S Z R+L V1 OG-M' not in rows
    for side in ('LI', 'RE'):
        assert rows[f'770F5002S Z {side} OG']['base'] == 152.78
    assert rows['ZA7.5700.BTABD V1000OG-M']['qty'] == rows['ZA7.0700.BLABD V1000OG-M']['qty'] == 2
    native, _ = module_hardware(item)
    assert any(' '.join(r['article'].split()) == '770F5002S Z R+L V1 OG-M' for r in native)


def test_stock_is_shared_across_cabinets_with_kerf_and_attributed_to_each_hidden_drawer():
    panel = 'ZV7.1043C01VORD-ST 12OG-M'
    rail = 'ZR7.1080U RELING 20OG-M'
    for width, panels, rails in [(600,1,1), (664,1,2), (681,1,2), (682,2,2)]:
        quote, rows = estimate(drawer('inner-c', width=width), drawer('inner-c', group='B', width=width, behind=0))
        assert rows[panel]['qty'] == panels and rows[rail]['qty'] == rails
        assert len(quote['modules']) == 2
        assert sum(Decimal(str(m['drawers'][0]['base'])) for m in quote['modules']) == Decimal(str(quote['base']))
        assert 'за нижним фасадом' in quote['modules'][1]['drawers'][0]['name']
    _, rows = estimate(drawer('inner-m', width=1250))
    assert rows[panel]['amount'] is None and rows[panel]['reason']


def test_an_absent_rate_cannot_be_substituted_by_a_similar_article():
    book, prices, drilling = ratebook()
    missing = '770M5002S Z LI V20OG-M'
    rates = book, {k:v for k,v in prices.items() if k != missing}, drilling
    quote, rows = estimate(drawer('inner-m',500), rates=rates)
    assert not quote['complete'] and rows[missing]['amount'] is None
    assert missing in rows[missing]['reason'] and rows['770M5002S Z RE V20OG-M']['amount'] == 44.24
