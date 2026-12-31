"""Kitchen workshop and light preferences must survive a save and reload."""
import pytest
from pydantic import ValidationError

from backend.v2.constructor_presets import Preset
from backend.v2.three_d_api import KitchenParameters, DisplaySettings, projection


def test_independent_edging_and_legacy_kitchen():
    data = dict(
        lowerEdging=dict(mode='standard', adhesive='pur', groups={'side': dict(edges='1111', thickness=2)}),
        upperEdging=dict(mode='economy', adhesive='eva', groups={'side': dict(edges='1011', thickness=.8)}),
        back='sides', upperBack='overlay', backOffset=18,
    )
    stored = Preset(product='kitchen', part='case', name='QA', settings={**data, 'builds': {}})
    restored = KitchenParameters.model_validate({k:v for k,v in stored.settings.items() if k != 'builds'})
    assert restored.model_dump(exclude_unset=True) == data
    legacy = KitchenParameters(edging={'mode': 'premium', 'adhesive': 'eva'})
    assert 'lowerEdging' not in legacy.model_dump()
    assert 'upperEdging' not in legacy.model_dump()
    with pytest.raises(ValidationError):
        KitchenParameters(upperEdging=dict(mode='standard', adhesive='eva', groups={'side': dict(edges='111', thickness=2)}))


def test_presentation_settings_and_summary():
    assert 'forestLight' not in DisplaySettings().model_dump()
    light = dict(mode='dusk', shadow=42, exposure=99, power=40, kelvin=3500)
    assert DisplaySettings(forestLight=light).model_dump()['forestLight'] == light
    with pytest.raises(ValidationError):
        DisplaySettings(forestLight={**light, 'power': 142})
    row = dict(name='QA', project_id='1', module_type='chest', version=1,
               created_at='2026-01-01', updated_at='2026-12-30', has_items=True)
    assert 'sales_card' not in projection(row)
    manager = projection({**row, 'sales_card': {'responsible': 'QA'}, 'product_kind': 'kitchen'})
    assert manager['sales_card']['responsible'] == 'QA'
    assert manager['created_at'] == row['created_at']
    assert manager['updated_at'] == row['updated_at']
