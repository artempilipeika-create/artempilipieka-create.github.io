from uuid import uuid4

import pytest
from pydantic import ValidationError

from backend.v2.constructor_cutlist import item_panels, groups_for
from backend.v2.three_d_api import FurnitureItem
from backend.v2.wardrobe_estimate import calculate
from tests.test_wardrobe_estimate import panel, BOARD


def choice():
    return dict(edge_id=str(uuid4()), name='Test matte', article='F01 PO', width=22, thickness=.8)


def test_tapes_saved_as_public_identities_and_bound_to_marked_sides():
    stock = choice()
    source = dict(panel(), x=0, z=0, elevation_mm=0, blank_edge_materials=[stock, None, None, None])
    row = FurnitureItem.model_validate(source)
    saved = FurnitureItem.model_validate_json(row.model_dump_json()).model_dump(mode='json')
    assert saved['blank_edge_materials'] == source['blank_edge_materials']
    [details] = item_panels(saved, {})
    assert details['edges'][0]['edge_id'] == stock['edge_id']
    assert 'edge_id' not in details['edges'][1]
    [rows] = groups_for({'items':[saved]}, {BOARD: 'Test'}).values()
    assert 'X1 · F01 PO' in rows[0][-1]
    for invalid in [dict(stock, width=17), dict(stock, thickness=1), dict(stock, price=1), dict(stock, name='A\nB')]:
        with pytest.raises(ValidationError):
            FurnitureItem.model_validate(dict(source, blank_edge_materials=[invalid, None, None, None]))
    with pytest.raises(ValidationError):
        FurnitureItem.model_validate(dict(source, blank_edge_code='0100'))


def test_manual_tape_billed_by_exact_edge_id_and_actual_length_without_repricing_auto():
    stock = choice()
    sheet=dict(variantIds=[BOARD],brand='SAMPLE',code='A',texture='B',thickness=18,price=100)
    edge=dict(brand='SAMPLE',code='A',texture='B',width=22,thickness=.8,price=3)
    ops={k:dict(name=k,unit=u,price=v) for k,u,v in [('edgeNormal','м',2),('pack','м²',1),('cut18','м',.75)]}
    manual=dict(stock,bazis_price=dict(unit='m', amount='5.00'))
    book=dict(sheets=[sheet],edges=[edge],operations=ops,sheetFormats={BOARD:[2800,2070]},
              edgesByArticle={stock['article']:[dict(manual,edge_id=str(uuid4()),bazis_price=dict(unit='m',amount='9.00')),manual]})
    item = dict(panel(),blank_edge_materials=[stock,None,None,None])
    def quote():
        return calculate({'items':[item]},17.5,'2026-11-25',(book,{},{}))
    q=quote()
    assert q['complete']
    assert q['groups']['materials']['base']==28.8
    row=next(r for r in q['groups']['materials']['rows'] if r.get('article')==stock['article'])
    assert row['qty']==.6 and row['unitPrice']==5.875  # Existing 17.5% markup.
    manual['width'] = 23
    assert not quote()['complete']
    manual['width'] = stock['width']
    book['edgesByArticle'][stock['article']].pop()
    assert not quote()['complete']
