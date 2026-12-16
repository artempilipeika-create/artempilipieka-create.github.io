"""Kitchen-option purchasing and machining checks against the workshop fragments."""
from decimal import Decimal

import pytest

from backend.v2 import kitchen_estimate as kitchen, wardrobe_estimate as estimate
from backend.v2.assistant_model import METAL_DRAWER_KITS, DECOR_FEET, PLINTH_FEET
from backend.v2.estimate_market import EstimateMarket
from backend.v2.hardware_purchasing import hardware_catalogue
from backend.v2.sales_hardware import purchasing_rows
from backend.v2.three_d_document import hardware_for
from tests.test_kitchen_full_estimate import kitchen_part, panels, top_book, worktop


def test_all_kitchen_drawer_sets_have_one_price_and_one_pilot_per_screw():
    _, prices, drilling = estimate.ratebook()
    unavailable = set()
    tested = 0
    for system, definition in METAL_DRAWER_KITS.items():
        if not system.startswith(('aq-', 'slimbox')):
            continue
        for size in definition['sizes']:
            for kit in size['kits']:
                install = dict(system=system, depth=kit['range'][0]+1, height=size['range'][0]+1)
                item = dict(kitchen_part('drawer-0-0-bottom','base-drawer-unit'), drawer_kit=install)
                original = hardware_for(item)[0]
                rows, _ = purchasing_rows(item, original)
                sets = [r for r in rows if r['unit']=='set']
                assert len(sets)==1 and sets[0]['qty']==1
                if system.startswith('aq-') and not definition['inside']:
                    assert any('Направляющая,' in r['name'] for r in original)
                    without_parent = [r for r in original if r['unit']!='set']
                    assert purchasing_rows(item, without_parent)[0] == without_parent
                pilots = 0
                for row in rows:
                    sku = row['article']
                    assert sku and 'Направляющая,' not in row['name']
                    if sku not in prices:
                        unavailable.add(sku)
                    holes = drilling.get(sku)
                    if holes is None:
                        holes = kitchen.fitting_rule(item,row,drilling)
                    assert holes is not None, (system,sku)
                    for hole in holes:
                        assert (hole['diameter'],hole['kind'])==(3,'blind')
                        pilots += hole['count']*row['qty']
                assert pilots==sum(r['quantity'] for r in kit['hardware'] if r['name'].startswith('Шуруп'))
                if system.startswith('aq-inner-'):
                    assert any(r['article']=='36936' and r['qty']==4 for r in rows)
                tested += 1
    assert tested==88
    assert unavailable==kitchen.AKS_PRICE_REQUESTS-{'85881','72255'}


def test_plinth_decorative_and_centre_feet_charge_only_board_pilots():
    _, _, drilling = estimate.ratebook()
    for code, foot in {**PLINTH_FEET, **DECOR_FEET}.items():
        item = kitchen_part('bottom','base-swing',feet=dict(article=code,layout='width'))
        rows = hardware_for(item)[0]
        qty = sum(r['qty'] for r in rows if r['article'] in ('20646','29164','36936'))
        assert qty == 4*(foot['screws'] if code in PLINTH_FEET else 3 if foot['name']=='STATE' else 4)
        assert kitchen.fitting_rule(item,dict(article=code),drilling)==[]
        if code in DECOR_FEET:
            item['assistant_carcass']['spec']['width']=900
            centre=kitchen.DECOR_CENTRES[str(foot['height'])]
            wide=hardware_for(item)[0]
            assert any(r['article']==centre['article'] and r['qty']==1 for r in wide)
            if centre.get('socket'):
                assert any(r['article']=='79693' for r in wide)
            else:
                assert sum(r['qty'] for r in wide if r['article']=='29164')==centre['screws']


def test_missing_skus_accept_exact_prices_without_assuming_a_price_for_another_finish():
    book=hardware_catalogue()
    for code in kitchen.AKS_PRICE_REQUESTS | kitchen.HETTICH_PRICE_REQUESTS:
        unit='set' if code.startswith('117') else 'pcs'
        assert book['hardware:'+unit+':'+code]['catalogue_price'] is None
    hinge=book['hardware:pcs:117003']
    assert hinge['catalogue_price']==5.72 and 'OFFER_ID=147718' in hinge['supplier']
    item=kitchen_part('bottom','base-swing',feet=dict(article='85881',layout='width'))
    market=EstimateMarket('BYN','BYN',{},None)
    lines=estimate.Lines(market=market)
    estimate.hardware_costs(dict(items=[item]),*estimate.ratebook(),lines)
    result=lines.finish(0,'2026-12-17',overrides={'hardware:pcs:85881':dict(amount='12.34',unit='pcs',currency='BYN')})
    row=next(r for r in result['groups']['hardware']['rows'] if r['article']=='85881')
    assert row['amount']==49.36 and row['reason'] is None


def test_inset_and_blind_patterns_and_joint_charges():
    book, _, drilling = estimate.ratebook()
    for codes, counts in [
        (['112649','112650','65559','117003'],{3:4,35:1}),
        (['113405','113408'],{3:2,5:2,35:1}),
        (['71B3750','71B3750-ONS','71T3750','70T3750.TL'],{2:2,35:1}),
    ]:
        for code in codes:
            for model in ('base-corner','wall-corner'):
                rule=kitchen.fitting_rule(kitchen_part('door-left',model),dict(article=code),drilling)
                assert {h['diameter']:h['count'] for h in rule}==counts
    lines=estimate.Lines()
    for key in ('operation:countertop-euro','operation:countertop-standard','drill:26:blind','drill:3:through'):
        lines.work(book['operations'],key,2)
    assert [r['amount'] for r in lines.finish(0,'2026-12-17')['groups']['work']['rows']]==[92.24,0,4.26,.88]


def test_wide_worktop_offers_only_cuttable_formats_and_keeps_source_choice():
    book=top_book()
    for code,l,w,t in [('wide',3050,800,38),('short',617,900,38),('thin',4100,900,28),('small',4100,700,38)]:
        book['sheets'].append(dict(variantIds=[code],family='countertop',thickness=t,price=100,code=code))
        book['sheetFormats'][code]=[l,w]
    top=worktop(width=800,worktop_members=['a:bottom'])
    lines=panels(book,top)
    conflict,=lines.stock_conflicts
    info=conflict['worktop']
    assert info['members']==['a:bottom'] and info['variant']==top['body_variant_id']
    assert '200 мм' in info['message'] and [opt['id'] for opt in info['choices']]==['wide']
    row=lines.groups['work'][conflict['key']]
    assert not lines.review('work',row,'BYN',{})['review']['editable']


@pytest.mark.parametrize('kind,sku,thickness,holes', [
    ('glass','71B4500C',6,{}), ('mirror','71B4500C',6,{}),
    ('thin','71B453T',12,{10:2}), ('fold','79T8500',18,{2:2,35:1}),
])
def test_special_door_replaces_preview_panel_and_requires_an_approval(kind,sku,thickness,holes):
    special=dict(kind=kind,thickness=thickness,material='mdf' if kind=='thin' else 'chipboard')
    item=kitchen_part('door-left','base-swing',front={'hinges':{'door-left':dict(special=special)}})
    lines=panels(top_book(),item)
    row,=lines.groups['materials'].values()
    assert row['key'].startswith('special-front:') and not lines.groups['work']
    review=lines.review('materials',row,'BYN',{})['review']
    assert review['editable'] and not review['confirmed']
    approved={review['id']:dict(currency='BYN',amountCents=2105,included=False)}
    assert lines.review('materials',row,'BYN',approved)['rate']==Decimal('21.05')
    rule=kitchen.fitting_rule(item,dict(article=sku),{})
    assert {h['diameter']:h['count'] for h in rule}==holes
    special['thickness']+=1
    changed=panels(top_book(),item)
    new,=changed.groups['materials'].values()
    assert changed.review('materials',new,'BYN',approved)['reason']
