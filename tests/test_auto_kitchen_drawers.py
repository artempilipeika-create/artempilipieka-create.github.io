import pytest
from pydantic import ValidationError

from backend.v2.assistant_model import DrawerBank, kitchen_guide_depth, metal_drawer_kit
from backend.v2.three_d_api import KitchenParameters


def test_independent_kitchen_settings_and_box_pins_roundtrip():
    for hinge in ('71B3550', '112595'):
        for series in ('legrabox', 'aq', 'slimbox', 'slimbox-push'):
            p = KitchenParameters(lowerHinge=hinge, lowerDrawers=series, profile=25, surface=45, plinth=50)
            assert p.lowerHinge == hinge and p.lowerDrawers == series
    data = dict(kind='external', series='legrabox',
                faces=[dict(height=357, system='legrabox-c', manualBox=True, guideLength=400),
                       dict(height=357, system='legrabox-m')],
                hidden=dict(behind=1, autoPosition=True, autoBox=True, system='legrabox-inner-m', guideLength=350))
    assert DrawerBank.model_validate(data).model_dump(exclude_none=True) == data
    data['faces'][0]['guideLength'] = 420
    with pytest.raises(ValidationError):
        DrawerBank.model_validate(data)


@pytest.mark.parametrize('system,length,height', [
    ('legrabox-f',450,340), ('legrabox-inner-m',350,133), ('legrabox-inner-c',400,220),
    ('aq-203',400,330), ('aq-inner-88',350,143), ('slimbox',450,230), ('slimbox-inner',400,131)
])
def test_shorter_bazis_donor_stays_on_requested_kit(system, length, height):
    depth = kitchen_guide_depth(system, 600, height, length)
    assert depth < 600
    assert metal_drawer_kit(system, depth, height)['length'] == length
    with pytest.raises(ValueError):
        kitchen_guide_depth(system, depth-1, height, length)


def test_no_phantom_runner_or_oversize_donor():
    with pytest.raises(ValueError):
        kitchen_guide_depth('legrabox-f', 610, 340, 300)
    depth = kitchen_guide_depth('legrabox-f', 700, 340, None)
    assert metal_drawer_kit('legrabox-f', depth, 340)['length'] == 550
