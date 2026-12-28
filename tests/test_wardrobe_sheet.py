from backend.v2.assistant_model import CarcassDesign
from backend.v2.three_d_document import _panel_hardware


def _covered_drawer():
    return dict(
        recipe='divided', width=1200, height=2200, depth=577, thickness=18, shelves=1,
        sections=2, sectionShelves=[1, 0], back=True, elevation=0, shelfSetback=5,
        dividerSetback=1, shelfGap=1, edgeThickness=1, edgePolicy='front',
        clearLayout=True, drawerFixing='confirmat', shelfLevels=[[dict(mode='gap', mm=580)], []],
        assembly=dict(dividerTop='confirmat', dividerBottom='confirmat', fixed='cam_dowel'),
        joints=dict(top='confirmat', bottom='confirmat'),
        dividerJoints=[dict(top='confirmat', bottom='confirmat')],
        shelfChoices=[['board/confirmat_dowel'], []],
        partFits={'shelf-0-0': dict(shelfFixing='confirmat_dowel')},
        drawerBanks=[dict(kind='internal', layout='equal', gap=30, swingPads={}, railLength=400,
                          faces=[dict(height=None)], coverFixing='confirmat_dowel', bottomOffset=0, height=580), None],
    )


def test_confirmat_dowel_on_one_drawer_cover_roundtrips_with_its_bill_of_materials():
    data = _covered_drawer()
    spec = CarcassDesign.model_validate_json(CarcassDesign.model_validate(data).model_dump_json())
    assert spec.partFits['shelf-0-0'].shelfFixing == 'confirmat_dowel'
    assert spec.drawerFixing == 'confirmat'
    rows, _ = _panel_hardware(dict(
        item_id='test:shelf-0-0', module_type='blank', blank_axis='horizontal',
        assistant_carcass=dict(group_id='test', spec=spec.model_dump(mode='json')),
        blank_binding=dict(left_id='test:left', right_id='test:divider-0'),
        blank_shelf=spec.shelfChoices[0][0],
    ))
    assert {row['name']: row['qty'] for row in rows} == {
        'Конфирмат 7×50': 4,
        'Шкант деревянный 8×35': 4,
    }


def test_wide_drawer_keeps_the_return_geometry_out_of_the_active_bill():
    from backend.v2.assistant_model import DrawerReturn
    import pytest
    from pydantic import ValidationError

    bank = dict(kind='internal', layout='equal', gap=30, swingPads={}, railLength=400,
                faces=[dict(height=None)], coverFixing='confirmat_dowel', bottomOffset=0, height=580)
    data = dict(slot=0, origin=1, row=0, width=570,
                before=dict(sections=2, sectionShelves=[1, 1], drawerBanks=[None, bank],
                            dividerPositions=[573], shelfChoices=[['board/95388'], ['board/confirmat_dowel']],
                            partFits={'shelf-1-0': dict(shelfFixing='confirmat_dowel')}),
                joined=dict(sections=1, sectionShelves=[1], drawerBanks=[bank]),
                links={'shelf-0-0': 'shelf-1-0', 'drawer-0-0-face': 'drawer-1-0-face'},
                released=['shelf-0-0'], panels={'shelf-0-0': dict(blank_edge_code='1111', blank_grain={'axis':'length'})})
    row = DrawerReturn.model_validate_json(DrawerReturn.model_validate(data).model_dump_json())
    assert row.before.dividerPositions == [573]
    assert row.before.partFits['shelf-1-0'].shelfFixing == 'confirmat_dowel'
    assert row.panels['shelf-0-0'].blank_edge_code == '1111'
    with pytest.raises(ValidationError):
        DrawerReturn.model_validate(dict(data, row=1))
    with pytest.raises(ValidationError):
        DrawerReturn.model_validate(dict(data, before={**data['before'], 'drawerReturns':[data]}))


def test_selected_drawer_pads_require_explicit_sides_and_matching_widths():
    import pytest
    from pydantic import ValidationError

    data = _covered_drawer()
    bank = data['drawerBanks'][0]
    bank.update(swingPads=dict(right='return', rightWidth=90, extraRight=True),
                swingReturn=dict(right=90), spacerRightMm=90, hingeInsetMm=65)
    spec = CarcassDesign.model_validate(data)
    assert spec.drawerBanks[0].spacerLeftMm is None
    assert spec.drawerBanks[0].spacerRightMm == 90
    bank['swingPads']['rightWidth'] = 85
    with pytest.raises(ValidationError):
        CarcassDesign.model_validate(data)
    bank['swingPads'].update(rightWidth=90, extraRight=False)
    with pytest.raises(ValidationError):
        CarcassDesign.model_validate(data)


def test_drawer_cover_can_roundtrip_while_absent_from_the_active_carcass():
    from copy import deepcopy
    import pytest
    from pydantic import ValidationError

    data = _covered_drawer()
    bank = data['drawerBanks'][0]
    saved = dict(mode='cover', row=0, gap=300, before=deepcopy(bank),
                 own='board/confirmat_dowel', upper='board/95388', joined='board/confirmat_dowel',
                 partFits=dict(depth=510, anchor='front', shelfFixing='confirmat_dowel'),
                 panel=dict(name='Полка блока', production_note='Сохранить глубину', blank_edge_code='1111'),
                 bounded=[dict(host='left', position=0, line=dict(system='aq-4x8', anchor='front',
                                face=0, offset=50, niche='shelf-0-0', start=12, end=6))])
    saved['before']['height'] = 300
    bank['coverTrail'] = [saved]
    spec = CarcassDesign.model_validate_json(CarcassDesign.model_validate(data).model_dump_json())
    assert spec.sectionShelves == [1, 0]
    assert len(spec.drawerBanks[0].faces) == 1
    link = spec.drawerBanks[0].coverTrail[0]
    assert link.before.height == 300 and link.before.coverFixing == 'confirmat_dowel'
    assert link.partFits.depth == 510 and link.panel.blank_edge_code == '1111'
    assert link.panel.production_note == 'Сохранить глубину'
    assert link.bounded[0].line.offset == 50
    for invalid in [dict(row=1), dict(before={**saved['before'], 'coverTrail':[saved]}),
                    dict(mode='merge'), dict(gap=-1), dict(upper='glass/95388')]:
        bank['coverTrail'] = [{**saved, **invalid}]
        with pytest.raises(ValidationError):
            CarcassDesign.model_validate(data)
