from backend.v2.assistant_model import CarcassDesign
from backend.v2.three_d_document import _panel_hardware


def test_confirmat_dowel_on_one_drawer_cover_roundtrips_with_its_bill_of_materials():
    data = dict(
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
