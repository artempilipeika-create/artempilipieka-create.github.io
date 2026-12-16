"""Kitchen-option purchasing and machining checks against the workshop fragments."""
from decimal import Decimal

import pytest

from backend.v2 import kitchen_estimate as kitchen, wardrobe_estimate as estimate
from backend.v2.assistant_model import METAL_DRAWER_KITS, DECOR_FEET, PLINTH_FEET
from backend.v2.estimate_market import EstimateMarket
from backend.v2.hardware_purchasing import hardware_catalogue
from backend.v2.sales_hardware import purchasing_rows
from backend.v2.three_d_document import hardware_for
from tests.stage03.test_api import admin_user, api, settings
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
    assert row['amount']==49.36 and row['reason'] is None and 'reference' not in row
    assert 'ориентировочн' not in row['name']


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
    ('glass','71B4500C',8,{}), ('mirror','71B4500C',8,{}),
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


def test_all_reference_rates_keep_original_article_and_personal_price_priority():
    refs=kitchen.reference_prices()
    assert len(refs)==19 and kitchen.AKS_PRICE_REQUESTS<=refs.keys()
    assert not kitchen.HETTICH_PRICE_REQUESTS & refs.keys()
    assert not refs.keys() & estimate.ratebook()[1].keys()
    for sku,ref in refs.items():
        assert sku!=ref['article'] and ref['source'].startswith('https://aks.by/')
        assert kitchen.reference_price(sku,'m')=={}
        record=kitchen.reference_price(sku,ref['unit'])
        assert record['price']>0 and ref['article'] in record['reference']
    item=kitchen_part('bottom','base-swing',feet=dict(article='85881',layout='width'))
    for mode in ('reference','account','catalogue'):
        own={'hardware:pcs:85881':dict(amount='12.66',currency='BYN',unit='pcs')} if mode=='account' else {}
        lines=estimate.Lines(market=EstimateMarket('BYN','BYN',own,None))
        book,prices,drills=estimate.ratebook()
        if mode=='catalogue':
            prices={**prices,'85881':dict(price=13,pack=1)}
        estimate.hardware_costs(dict(items=[item]),book,prices,drills,lines)
        result=lines.finish(0,'2026-12-17')
        row=next(r for r in result['groups']['hardware']['rows'] if r['article']=='85881')
        assert row['amount']=={'reference':49.44,'account':50.64,'catalogue':52}[mode]
        assert row['price_edit']['key']=='hardware:pcs:85881'
        assert (mode=='reference')==('ориентировочная' in row['name'])==('114003' in row['name'])
        assert result.get('referenceCount',0)==int(mode=='reference')


@pytest.mark.parametrize('kind,price',[('glass',44),('mirror',60)])
def test_cristallo_area_perimeter_and_no_cup(kind,price):
    special=dict(kind=kind,material=kind,thickness=6)
    item=kitchen_part('door-left','base-swing',front={'hinges':{'door-left':dict(special=special)}})
    item.update(blank_width_mm=597, blank_length_mm=719)
    lines=panels(top_book(),item)
    q=lines.finish(0,'2026-12-17')
    glass,=q['groups']['materials']['rows']
    assert glass['qty']==.429243 and glass['baseUnit']==price and glass['reference']
    assert q['referenceCount']==3
    assert {r['key']:(r['qty'],r['amount']) for r in q['groups']['work']['rows']}=={
        'cristallo-cut':(2.632,1.68),'cristallo-polish':(2.632,34.22)}
    assert kitchen.fitting_rule(item,dict(article='71B4500C'),{})==[]


def test_expando_only_raw_mdf_with_finishing_requested_and_no_default_edges():
    book=top_book()
    book['sheets'].append(dict(variantIds=['raw'],family='facade',name='МДФ',code='МДФ 12ММ',thickness=12,price=24))
    book['sheetFormats']['raw']=[2800,2070]
    special=dict(kind='thin',material='mdf',thickness=12)
    item=kitchen_part('door-left','base-swing',front={'hinges':{'door-left':dict(special=special)}})
    lines=panels(book,item)
    material,=lines.groups['materials'].values()
    assert material['rate']==24 and material['key']=='sheet:raw:12'
    assert lines.groups['work']['cut18']['qty']>0
    quote=lines.finish(0,'2026-12-17')
    assert quote['missing']==1
    finish,=[row for row in quote['groups']['work']['rows'] if row.get('review')]
    assert finish['key'].startswith('thin-finish:') and finish['review']['editable']


def test_worktop_prioritises_same_brand_decor_texture_and_prices_from_project():
    from uuid import uuid4
    book=top_book()
    same,other=str(uuid4()),str(uuid4())
    for sku,code,width in [(other,'F243 ST10',800),(same,'F243 ST76',900)]:
        book['sheets'].append(dict(book['sheets'][0],variantIds=[sku],code=code))
        book['sheetFormats'][sku]=[3050,width]
    query=dict(variant=estimate.WORKTOP_ID,width=800,length=3030,thickness=38,
               materialPriceOverrides={'sheet:'+same+':38':dict(amount='42.52',currency='BYN',unit='m')})
    market=EstimateMarket('BYN','BYN',{},None)
    a,b=estimate.design_worktops(book,query,market)['choices']
    assert a['sameDecor'] and a['price']==42.52 and a['id']==same
    assert not b['sameDecor'] and b['price']==100
    assert estimate.design_worktops(book,dict(query,length=3031),market)['choices']==[]


def test_worktop_query_resolves_actual_price_without_exposing_other_items(api,admin_user,monkeypatch):
    from backend.v2 import wardrobe_estimate_api
    from uuid import uuid4
    book=top_book()
    sku=str(uuid4())
    book['sheets'].append(dict(book['sheets'][0],variantIds=[sku]))
    book['sheetFormats'][sku]=[4100,800]
    monkeypatch.setattr(wardrobe_estimate_api,'rates_for_catalogue',lambda conn:(book,{},{}))
    url='/api/v2/3d-estimates/worktop-options'
    query=dict(variant=estimate.WORKTOP_ID,width=800,length=600,thickness=38,estimateCurrency='BYN')
    response=api.post(url,json=query)
    assert response.status_code==200, response.text
    choice,=response.json()['choices']
    assert choice['price']==100 and choice['sameDecor'] and choice['id']==sku
    assert api.post(url,json={**query,'width':0}).status_code==422


def test_audit_parts_skip_preview_sizes_and_match_z1_real_glass():
    part=kitchen_part('door-left','wall-vitrine')
    part.update(blank_front_frame='Z1',blank_length_mm=1297,blank_width_mm=487)
    row,=kitchen.audit_parts([part],top_book())
    assert row['size']==[1269.5,459.5,4] and row['edges']==[] and row['material']=='Стекло'
    assert row['id']==part['item_id']


def test_all_32_legrabox_kits_charge_one_board_pattern_and_no_inner_face_holes():
    cases=0
    for system,definition in METAL_DRAWER_KITS.items():
        if not system.startswith('legrabox-'):
            continue
        for size in definition['sizes']:
            for kit in size['kits']:
                install=dict(system=system,depth=kit['range'][0]+1,height=size['range'][0]+1)
                item=dict(kitchen_part('drawer-0-0-bottom','base-drawer-unit'),drawer_kit=install)
                rule=kitchen.legrabox_drilling(item)
                expected={3 if system=='legrabox-m' and kit['length']==300 else 2:12 if system.endswith('-m') else 16}
                if not definition.get('inside'):
                    expected[10]={'m':4,'c':6,'f':10}[system[-1]]
                assert {r['diameter']:r['count'] for r in rule}==expected
                assert not kitchen.legrabox_drilling(dict(item,item_id='s:drawer-0-0-rear'))
                assert not kitchen.legrabox_drilling(dict(item,bazis_file='source.fr3d'))
                cases+=1
    assert cases==32


def test_native_three_legrabox_450_patterns_match_m3_and_price_once():
    parts=[]
    for i,(system,depth,height) in enumerate([('f',486,255),('c',486,190),('inner-m',483,110)]):
        part=kitchen_part(f'drawer-0-{i}-bottom','base-drawer-unit')
        parts.append(dict(part,drawer_kit=dict(system='legrabox-'+system,depth=depth,height=height)))
    lines=estimate.Lines()
    estimate.hardware_costs(dict(items=parts),*estimate.ratebook(),lines)
    work=lines.finish(0,'2026-12-17')['groups']['work']['rows']
    assert {r['key']:r['qty'] for r in work}=={'drill:2:blind':44,'drill:10:blind':16}
