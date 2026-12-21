import pytest
from pydantic import ValidationError

from backend.v2.assistant_model import FacadeHandle, InsetEdgeGrip, KitchenHandlePreset, MODUS_PULLS, SurroundUpper
from backend.v2.three_d_document import _facade_handle_row, _upper_hardware, module_contents


def test_modus_cut_length_and_installation_units():
    item = {'height': 820, 'width': 597}
    for sku, part in MODUS_PULLS.items():
        h = {'article': sku, 'edge': 'left'}
        row = _facade_handle_row(h, item)
        assert row['article'] == sku
        if part['family'] == 'insetTW':
            InsetEdgeGrip.model_validate(h).check_size(597, 820)
            note = module_contents(dict(item, blank_edge_pull=h))
            assert f"ручки Modus {sku} — 820 мм" in note
            assert f"ось {part['grooveCenterFromFace']:g} мм от лицевой пласти" in note
            assert (row['qty'], row['unit']) == (0.82, 'm')
            assert _facade_handle_row(dict(h, edge='bottom'), item)['qty'] == 0.597
        else:
            assert (row['qty'], row['unit']) == (1, 'pcs')
            assert 'цеховая проба' in row['name']


def test_floor_datum_includes_feet_and_body_elevation():
    for sku in ('RT 600 A26', '11723', 'RP 01 × 200 A25'):
        h = FacadeHandle.model_validate({'article': sku, 'edge': 'right', 'from': 'center', 'offset': 0,
                                         'inset': 50, 'floorHeight': 1080})
        h.check_size(450, 1800, 125)
        with pytest.raises(ValueError):
            h.check_size(450, 1800, 1100)
        _, _, low, high = h.bounds(0, 5, 450, 1800, 120)
        assert (low + high) / 2 + 120 == 1080


def test_only_native_presets_and_correct_grooves_are_allowed():
    with pytest.raises(ValidationError):
        KitchenHandlePreset.model_validate({'article': 'FAKE', 'edge': 'free', 'from': 'center', 'offset': 0, 'inset': 50})
    with pytest.raises(ValidationError):
        InsetEdgeGrip.model_validate({'article': 'TW 06 A26', 'edge': 'bottom', 'grooveWidth': 8, 'grooveDepth': 15})
    with pytest.raises(ValidationError):
        InsetEdgeGrip.model_validate({'article': 'RT 600 A26', 'edge': 'left'})


def test_mezzanine_accepts_one_opening_method():
    handle = {'article': 'RT 200 A26', 'edge': 'bottom', 'from': 'center', 'offset': 0, 'inset': 50}
    settings = {'opening': 'swing', 'side': 'left', 'leaves': 2, 'height': 500, 'divider': False, 'handle': handle}
    SurroundUpper.model_validate(settings)
    rows, warning = _upper_hardware({'height': 497, 'width': 397}, 'mezz-door-left', settings, None)
    assert not warning
    assert {row['article'] for row in rows} == {'RT 200 A26', '112595'}
    with pytest.raises(ValidationError):
        SurroundUpper.model_validate(dict(settings, opening='lift'))
