"""Independent board contract: new shapes must not relax existing cabinet validation."""
import pytest
from pydantic import ValidationError
from backend.v2.three_d_api import FurnitureItem, Scene


def board(**patch):
    values = dict(
        item_id="blank-1", module_type="blank", name="Заготовка ЛДСП",
        width=720, height=18, depth=400, x=0, z=0, rotation=0,
        base="wall", base_height=0, body_height=18, worktop_thickness=0,
        layout="doors", drawers=0, handles="handleless",
        blank_length_mm=720, blank_width_mm=400, blank_thickness_mm=18,
        blank_axis="horizontal", blank_edge_code="1010"
    )
    values.update(patch)
    return values


def test_board_roundtrip_in_scene():
    scene = Scene(items=[FurnitureItem.model_validate(board(blank_edge_thickness_mm=2))],
                  module_type="blank", width=720, height=18, depth=400)
    saved = scene.model_dump(mode="json")
    opened = Scene.model_validate(saved)
    item = opened.items[0]
    assert (item.blank_length_mm, item.blank_width_mm, item.blank_thickness_mm) == (720, 400, 18)
    assert item.blank_edge_code == "1010"
    assert item.module_type == "blank"
    assert item.blank_edge_thickness_mm == 2


def test_board_rotation_and_elevation():
    item = FurnitureItem.model_validate(board(width=18, height=720, depth=400,
         body_height=720, blank_axis="side", elevation_mm=600))
    assert item.elevation_mm == 600
    assert item.height == 720


@pytest.mark.parametrize("patch", [
    {"blank_edge_thickness_mm": 0},
    {"blank_edge_thickness_mm": float("nan")},
    {"blank_edge_code": "1200"},
    {"blank_edge_code": "11"},
    {"blank_length_mm": 99},
    {"width": 719},
    {"blank_axis": "unknown"},
    {"base": "plinth"},
    {"worktop_thickness": 38},
    {"drawers": 2}
])
def test_bad_board_is_rejected(patch):
    with pytest.raises(ValidationError):
        FurnitureItem.model_validate(board(**patch))


def test_old_cabinets_retain_original_minimum_dimensions():
    values = board(module_type="base_cabinet", width=149, height=820, depth=560,
                   base="plinth", base_height=100, body_height=720,
                   blank_length_mm=None, blank_width_mm=None, blank_thickness_mm=None,
                   blank_axis=None, blank_edge_code=None)
    with pytest.raises(ValidationError):
        FurnitureItem.model_validate(values)


@pytest.mark.parametrize('axis,dimensions', [
    ('horizontal', (500.5, 18, 360.5)), ('side', (18, 500.5, 360.5)),
    ('back', (500.5, 360.5, 18)), ('front', (360.5, 500.5, 18)),
])
def test_half_millimetre_panel_roundtrip(axis, dimensions):
    w, h, d = dimensions
    data = board(width=w, height=h, body_height=h, depth=d, blank_axis=axis,
                 blank_length_mm=500.5, blank_width_mm=360.5, blank_edge_code='1111',
                 blank_edge_thickness_mm=1 if axis=='front' else .8)
    panel = FurnitureItem.model_validate(data)
    assert FurnitureItem.model_validate_json(panel.model_dump_json()) == panel
    assert panel.blank_edge_thickness_mm == data['blank_edge_thickness_mm']
    payload = dict(module_type='blank', width=w, height=h, depth=d, items=[data])
    saved = Scene.model_validate(payload).model_dump_json()
    loaded = Scene.model_validate_json(saved)
    assert (loaded.width, loaded.height, loaded.depth) == dimensions
    assert loaded.items[0] == panel


@pytest.mark.parametrize('value', [500.25, 500.3, 500.5, 500.8])
def test_half_sizes_only_for_matching_first_panel(value):
    with pytest.raises(ValidationError):
        Scene(width=value)
    with pytest.raises(ValidationError):
        Scene(module_type='blank', width=value, items=[board()])


@pytest.mark.parametrize('length', [500.25, 500.3, 500.8])
def test_free_panel_rejects_non_grid_dimensions(length):
    with pytest.raises(ValidationError):
        FurnitureItem.model_validate(board(blank_length_mm=length, width=length))


def test_balanced_remainders_match_browser_rounding():
    from backend.v2.assistant_model import divided_panel_lengths
    assert divided_panel_lengths(659, 3) == [219.5, 220, 219.5]
    assert divided_panel_lengths(356.5, 2) == [178.5, 178]
    for count in range(1, 25):
        for units in range(2 * count):
            total = 100 * count + units / 2
            parts = divided_panel_lengths(total, count)
            assert all((part * 2).is_integer() for part in parts)
            assert sum(parts) == total and max(parts) - min(parts) <= .5
