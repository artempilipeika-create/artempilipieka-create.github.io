"""Independent lift fronts use the same validated AKS hardware as an attached mezzanine."""
import pytest
from pydantic import ValidationError

from backend.v2.assistant_model import CarcassDesign, SurroundUpper
from backend.v2.three_d_document import _panel_hardware


def independent():
    return dict(recipe='divided', width=2000, height=460, depth=579, thickness=18,
                shelves=1, sections=2, sectionShelves=[1, 1], back=True, elevation=2000,
                shelfSetback=52, shelfGap=1, edgeThickness=1, edgePolicy='front',
                dividerSetback=1, dividerPositions=[973], clearLayout=True,
                liftFront=dict(height=460, leaves=2, side='left', divider=False, opening='lift',
                               push=dict(article='70787', mount='auto', support='auto', heightMm=1050)))


def test_lift_front_is_a_separate_cabinet_with_its_own_hardware():
    spec = CarcassDesign.model_validate(independent()).model_dump(mode='json', exclude_none=True)
    door = dict(item_id='unit:mezz-door-left', width=997, height=457, blank_axis='front',
                assistant_carcass=dict(group_id='unit', spec=spec))
    rows, warning = _panel_hardware(door)
    assert warning is None
    assert {row['article']: row['qty'] for row in rows} == {'70787': 1, '112706': 2, '115812': 2}


@pytest.mark.parametrize('change', [dict(shelfSetback=5), dict(height=455), dict(elevation=0)])
def test_bad_upper_geometry_does_not_change_the_original_settings(change):
    with pytest.raises(ValidationError):
        CarcassDesign.model_validate(dict(independent(), **change))


def test_custom_shelf_levels_respect_bottom_roof_and_other_shelves():
    upper = dict(independent()['liftFront'], shelfCounts=[2], shelfHeights={'0': [140, 280]})
    assert SurroundUpper.model_validate(upper).shelfHeights == {'0': [140, 280]}
    for levels in ([20, 230], [140, 191], [160, 370], [220]):
        with pytest.raises(ValidationError):
            SurroundUpper.model_validate(dict(upper, shelfHeights={'0': levels}))
