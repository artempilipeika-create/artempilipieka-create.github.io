"""Exercise the 3D quote, cutting handoff and shelf-front persistence together."""
import pytest
from pydantic import ValidationError

from backend.v2 import constructor_stock as stock, project_cut_details as cut, wardrobe_estimate as we
from backend.v2.assistant_model import CarcassDesign
from backend.v2.sheet_estimator import estimate
from tests.test_assistant import SPEC
from tests.test_wardrobe_estimate import panel


def sheet(**fields):
    card = dict(name='ЛХДФ 3 мм Белый 2800×2070 мм', variant_id='active', family='HDF',
                length=2800, width=2070, thickness=3, bazis_id=5306)
    return {**card, **fields}


def rear(length=1098, width=2398, key='rear'):
    return {**panel(), 'item_id': key, 'name': 'Задняя стенка ХДФ 3 мм', 'blank_axis': 'back',
            'width': length, 'height': width, 'depth': 3, 'blank_edge_code': '0000',
            'blank_length_mm': length, 'blank_width_mm': width,
            'blank_thickness_mm': 3, 'body_variant_id': stock.WHITE_BACK}


def test_archived_white_hdf_exact_replacement_only():
    assert stock.back_replacement([sheet()]) == 'active'
    for card in [sheet(thickness=4), sheet(length=2440), sheet(name='ЛХДФ Дуб белый'), sheet(bazis_id=999)]:
        assert stock.back_replacement([card]) is None
    assert stock.back_replacement([sheet(),sheet(variant_id=stock.WHITE_BACK)]) is None
    assert stock.back_replacement([sheet(),sheet(variant_id='also-active')]) is None
    for card in [sheet(grain='length'),sheet(rotation=False),sheet(texture=True),
                 sheet(name='ЛХДФ Дуб белый'),sheet(family='MDF')]:
        assert stock.orientation(card) == ('length',False)


@pytest.mark.parametrize('size',[(1098,2398),(1072,2372),(2050,2780)])
def test_hdf_from_saved_scene_fits_quote_and_rotated_cut(size,monkeypatch):
    item=rear(*size)
    scene={'items':[item]}
    book,prices,drills=we.ratebook()
    book={**book,'backReplacement':'active'}
    monkeypatch.setattr(we,'rates_for_catalogue',lambda *_:(book,prices,drills))
    def released(conn,release,variant,kind):
        assert (variant,kind)==('active','material')
        return sheet()
    monkeypatch.setattr(cut,'released',released)
    assert not we.calculate(scene,rates=(book,prices,drills)).get('stockConflicts')
    details,_=cut.build(None,dict(scene=scene),'test-release')
    assert details[0]['grain']=='none' and details[0]['rotation']
    plan=estimate(sheet(),details,we.CUT)
    assert plan['sheets'][0]['placements'][0]['rotated']
    assert scene['items'][0]==rear(*size)


def test_stock_error_only_on_oversize_panel_even_in_same_batch():
    scene={'items':[rear(),rear(2050,2781,'long'),rear(2051,2398,'wide')]}
    errors=we.calculate(scene)['stockConflicts']
    assert {e['itemId'] for e in errors}=={'long','wide'}


def test_split_hdf_needs_a_real_post_and_accounts_for_both_sides():
    from backend.v2.three_d_document import _panel_hardware
    spec={**SPEC,'recipe':'divided','width':2200,'height':2400,'sections':2,'backDivider':0}
    assert CarcassDesign.model_validate(spec).model_dump()['backDivider']==0
    for changes in (dict(backDivider=1),dict(back=False),dict(backThickness=18),dict(backDivider=False)):
        with pytest.raises(ValidationError):
            CarcassDesign.model_validate({**spec,**changes})
    items=[{**rear(1099,2398,'join:'+k),'assistant_carcass':dict(group_id='join',spec=spec)}
           for k in ('back','back-right')]
    fasteners=[_panel_hardware(item)[0][0] for item in items]
    assert all(r['article']=='16181' and r['qty']==24 for r in fasteners)
    assert not we.calculate({'items':[rear(1099,2398,k) for k in ('left','right')]}).get('stockConflicts')


def test_edge_identity_respects_structure_gauge_and_overrides():
    from backend.v2.bazis_rates import edge_index, panel_edge
    board=dict(decor='621',structure='PO',thickness='18')
    def edge(key,code,t='1'):
        return dict(article=key,edge_id=key,decor_matches=[code],width='22',thickness=t)
    a,b,c=edge('A','621 PO'),edge('B','621 PE'),edge('C','621PO','1.8')
    book={'bazisEdges':edge_index([a,b,c]),'edgesByArticle':{'B':[b]}}
    assert panel_edge(book,board,'board',1)==a
    assert panel_edge(book,board,'board',1.8)==c
    assert panel_edge(book,board,'board',2) is None
    assert panel_edge(book,board,'board',1,'B')==b
    assert panel_edge(book,board,'board',1,'unknown') is None
    book['mappedEdges']={'board':[c,b]}
    assert panel_edge(book,board,'board',1)==b


def test_widths_persist_and_follow_support():
    front=dict(swing='four',autoHinges=True,offset=90,widthMode='manual',
               leafWidths={'door-section-0-left':220,'door-section-0-right':274,'door-section-1-left':290})
    design={**SPEC,'recipe':'divided','width':1100,'sections':2,'sectionShelves':[4,4],
            'dividerPositions':[473],'front':front}
    saved=CarcassDesign.model_validate(design)
    opened=CarcassDesign.model_validate_json(saved.model_dump_json())
    assert opened.width_seams(opened.front.row_keys())==[0,223,500,793,1100]
    with pytest.raises(ValidationError):
        CarcassDesign.model_validate({**design,'dividerPositions':[474]})
    for value in [False, '220', 220.1, 0, 601]:
        wrong={**front,'leafWidths':{**front['leafWidths'],'door-section-0-left':value}}
        with pytest.raises(ValidationError):
            CarcassDesign.model_validate({**design,'front':wrong})


def test_each_row_has_its_own_remainder_and_one_fixed_shelf():
    front=dict(swing='pair',offset=90,autoHinges=True,widthMode='manual',
               division=dict(scope='all',section=0,shelf=1,below='pair',above='pair'),
               leafWidths={'door-upper-left':500,'door-lower-left':590})
    design={**SPEC,'width':1100,'front':front,'sectionShelves':[4],
            'shelfChoices':[['board/95388','board/cam_dowel','board/95388','board/95388']]}
    saved=CarcassDesign.model_validate(design)
    assert saved.width_seams(['door-upper-left','door-upper-right'])==[0,503,1100]
    assert saved.width_seams(['door-lower-left','door-lower-right'])==[0,593,1100]
    for widths in [{'door-upper-left':500}, {'door-upper-left':490,'door-lower-left':590}]:
        with pytest.raises(ValidationError):
            CarcassDesign.model_validate({**design,'front':{**front,'leafWidths':widths}})
