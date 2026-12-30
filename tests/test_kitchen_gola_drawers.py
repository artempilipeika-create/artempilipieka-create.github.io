"""Three Gola fronts share one middle profile in new kitchen bases."""
from uuid import uuid4

import pytest
from pydantic import ValidationError

from backend.v2.assistant_model import CarcassDesign
from backend.v2.three_d_api import Scene
from backend.v2.three_d_document import hardware_for


def drawer_spec(heights=(329, 163, 163.5), standard=9, offset=0):
    return dict(recipe='base', width=600, height=720, depth=510, thickness=18, shelves=0, sections=1,
                back=True, elevation=0, shelfSetback=5, shelfGap=1, edgeThickness=1, edgePolicy='front',
                kitchenModel='base-drawer-unit', kitchenStandard=standard, workshop={'drawers': len(heights)},
                front={'swing': 'left', 'offset': 90, 'topProfile': True}, bottomFit='overlay',
                feet={'layout': 'width', 'article': '86502', 'front': 75, 'rear': 50},
                drawerBanks=[dict(kind='external', bottomOffset=offset, faces=[dict(height=h) for h in heights])])


@pytest.mark.parametrize('standard,heights,middle_count', [
    (9, (329, 163, 163.5), 1),
    (3, (329, 149, 150), 2),
    (3, (329, 329), 1),
])
def test_gola_save_and_hardware(standard, heights, middle_count):
    gid = str(uuid4())
    group = dict(group_id=gid, name='Base', spec=drawer_spec(heights, standard),
                 position=dict(x=0, z=0, elevation_mm=0, rotation=0))
    panel = dict(module_type='blank', name='Board', base='wall', base_height=0, drawers=0, blank_thickness_mm=18,
                 blank_edge_code='1111', handles='handleless', assistant_carcass=group)
    parts = [dict(panel, item_id=gid+':bottom', width=600, height=18, depth=510, elevation_mm=100,
                  blank_length_mm=600, blank_width_mm=510, blank_axis='horizontal')]
    low = 101.5
    for i, height in enumerate(heights):
        parts.append(dict(panel, item_id=f'{gid}:drawer-0-{i}-face', width=597, height=height, depth=18,
                          elevation_mm=low, blank_length_mm=height, blank_width_mm=597, blank_axis='front'))
        low += height + (3 if standard == 9 and i == 1 else 30)
    saved = Scene.model_validate_json(Scene(items=parts).model_dump_json())
    assert tuple(p.height for p in saved.items[1:]) == heights
    assert saved.items[0].assistant_carcass.spec.kitchenStandard == standard
    rows, _ = hardware_for(saved.items[0].model_dump(mode='json'))
    assert [r['qty'] for r in rows if r.get('article') == '118124'] == [.6]
    assert [r['qty'] for r in rows if r.get('article') == '118129'] == [.6] * middle_count
    assert sum(r['qty'] for r in rows if r.get('article') == '118236') == 2 * (1 + middle_count)


def test_gola_three_accepts_manual_heights_and_rejects_unrelated_layouts():
    spec = drawer_spec((309, 168.5, 168), offset=10)
    assert CarcassDesign.model_validate(spec).drawerBanks[0].bottomOffset == 10
    for invalid in [drawer_spec((329, 329)), drawer_spec((329, 163, 164)),
                    dict(spec, kitchenModel='base-swing'), dict(spec, front=None)]:
        with pytest.raises(ValidationError):
            CarcassDesign.model_validate(invalid)
