from decimal import Decimal
import pytest
from pydantic import ValidationError

from backend.v2.three_d_api import FurnitureItem
from backend.v2.panel_grain import note, settings, verify_layout
from backend.v2.sheet_estimator import estimate, PlacementError
from backend.v2.wardrobe_estimate import CUT
from tests.test_blanks import board


def grid(i):
    return dict(id='abc00000',cols=2,rows=2,row=i//2,col=i%2)


def fronts(axis='length'):
    return [dict(detail_id=f'f{i}',length='700',width='400',qty=1,
                 **settings(dict(blank_grain=dict(axis=axis,grid=grid(i))),'length',False)) for i in range(4)]


def test_grain_is_optional_and_roundtrips_with_saved_panels():
    assert 'blank_grain' not in FurnitureItem.model_validate(board()).model_dump()
    data=board(blank_axis='front',width=400,height=720,depth=18,body_height=720,blank_edge_code='1111',blank_edge_thickness_mm=1,
               blank_grain=dict(axis='width',grid=grid(2)))
    value=FurnitureItem.model_validate(data)
    saved=value.model_dump(mode='json')
    assert saved['blank_grain']==data['blank_grain']
    assert FurnitureItem.model_validate(saved)==value
    assert 'ряд снизу 2/2' in note(saved)
    with pytest.raises(ValidationError):
        FurnitureItem.model_validate(board(blank_grain=data['blank_grain']))
    with pytest.raises(ValidationError):
        FurnitureItem.model_validate({**data,'blank_grain':dict(axis='length',grid=grid(4))})


@pytest.mark.parametrize('axis',['length','width'])
def test_rectangular_set_cut_as_one_then_split_with_saw_kerf(axis):
    items=fronts(axis)
    sheet={'length':2800,'width':2070}
    cuts={}
    plan=estimate(sheet,items,CUT,cut_by_detail=cuts,include_offcuts=True)
    layout={p['detail_id']:p for p in plan['sheets'][0]['placements']}
    assert layout.keys()=={p['detail_id'] for p in items}
    assert all(p['grain_group']=='abc00000' and p['rotated']==(axis=='width') for p in layout.values())
    assert Decimal(layout['f1']['x' if axis=='width' else 'y'])==Decimal('404.4')
    assert Decimal(layout['f2']['y' if axis=='width' else 'x'])==Decimal('704.4')
    assert Decimal(plan['grain_reserve_mm2'])==Decimal('804.4')*Decimal('1404.4')-4*700*400
    assert sum(cuts.values())==Decimal(plan['cut_metres'])
    assert plan==estimate(sheet,list(reversed(items)),CUT,include_offcuts=True)
    assert len(plan['cut_segments'])==5


def test_groups_cannot_be_split_across_sheets_or_silently_discarded():
    sheet={'length':1420,'width':850}
    with pytest.raises(PlacementError,match='EXCEEDS'):
        estimate(sheet,fronts(),CUT)
    with pytest.raises(PlacementError,match='INCOMPLETE'):
        estimate(sheet,fronts()[:3],CUT)
    parts=fronts()
    parts[2]['width']='401'
    with pytest.raises(PlacementError,match='GRID_CONFLICT'):
        estimate(sheet,parts,CUT)
    legacy=[{k:v for k,v in p.items() if k!='grain_grid'} for p in fronts()]
    plan=estimate(sheet,legacy,CUT)
    assert plan['estimated_sheet_count']==2 and 'grain_group_count' not in plan


def test_stale_grid_detected_before_cut_revision_even_after_quarter_turn():
    parts=[dict(x=0,z=(i%2)*404,rotation=90,elevation_mm=(i//2)*704,
                width=400,height=700,depth=18,blank_axis='front',
                blank_grain=dict(axis='length',grid=grid(i))) for i in range(4)]
    verify_layout(parts)
    parts[0]['z']=25
    with pytest.raises(ValueError,match='Фасады изменились'):
        verify_layout(parts)
