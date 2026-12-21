"""Kitchen Modus records accompany a project, never a customer's external file."""
from decimal import Decimal

import pytest
from pydantic import ValidationError

from backend.v2.modus_kitchen import CATALOG, KitchenModus, estimate, linked, plan
from backend.v2.three_d_api import Scene
from backend.v2.wardrobe_estimate import Lines, calculate


def row(sku='TW 06', **overrides):
    p = CATALOG[sku]
    return {**dict(sku=sku, color=p['color'], span=p['sample']), **overrides}


def test_library_and_project_roundtrip():
    rows = [row(sku) for sku in CATALOG]
    assert len(rows) == 35
    assert 'kitchenModus' not in Scene().model_dump()
    typed = Scene(kitchenModus=rows)
    assert Scene.model_validate_json(typed.model_dump_json()) == typed
    assert len(typed.kitchenModus) == len(rows)
    with pytest.raises(ValidationError):
        Scene(kitchenModus=rows * 5)


@pytest.mark.parametrize('bad', [
    {'sku': 'KB 00'}, {'span': -1}, {'color': 'A99'}, {'count': 0},
    {'count': 2.5}, {'price': 0.1}, {'mode': 'inner', 'width': 600, 'span': 600},
    {'ends': ['plain', 'plain']}, {'light': True}, {'thickness': 16},
])
def test_untrusted_project_inputs(bad):
    with pytest.raises(ValidationError):
        KitchenModus(**{**row(), **bad})


def test_linked_tw06_tracks_panel_and_does_not_change_its_size():
    panel = dict(item_id='test', blank_axis='front', width=450, height=720, blank_thickness_mm=18)
    profile = row(mode='outer', host='test', count=2, span=600)
    result = plan(linked(profile, panel))
    assert ('hardware', 'TW 06 '+profile['color'], Decimal('0.8932'), 'пог. м') in result
    assert ('hardware', 'TW 06 · заглушка внешняя', 4, 'шт.') in result
    assert panel['width'] == 450 and profile['span'] == 600
    lines = Lines()
    estimate(dict(kitchenModus=[profile], items=[]), lines)
    assert lines.groups['hardware']['modus-kitchen:fit:TW 06']['qty'] is None
    with pytest.raises(ValueError):
        linked(profile, dict(panel, blank_front_frame='Z1'))


def test_led_and_corners_and_fixed_handles():
    parts = plan(row('KB 94', span=850, light=True, count=2))
    assert ('hardware', 'Лента LED 8 мм', Decimal('3.4'), 'пог. м') in parts
    for invalid in [row('KB 94', light=True, diffuser='black'), row('KB 94', thickness=18),
                    row('RT 600', pitch=500), row('RT 450', span=450), row('KB 82', gap=15)]:
        with pytest.raises(ValidationError):
            KitchenModus(**invalid)
    lower = row('KB 95', span=600, ends=['cornerInside', 'cornerOutside'])
    assert plan(lower)[-1][2] == Decimal('0.548')
    assert plan(row('RP 02 × 1100', count=2))[0][2] == 8
    assert plan(row('RT 1000', count=3))[-1][2:] == (3, 'шт.')


def test_estimate_requests_prices_instead_of_accepting_free_profiles():
    profile = row(mode='inner', width=600, span=240, count=2)
    result = calculate({'items': [], 'kitchenModus': [profile, profile]})
    assert not result['complete'] and result['missing']
    rows = result['groups']['hardware']['rows']
    assert len(rows) == 2
    assert all(r['amount'] is None and r['reason'] for r in rows)
    assert next(r for r in rows if r['unit'] == 'пог. м')['qty'] == pytest.approx(.944)
    assert next(r for r in rows if r['unit'] == 'шт.')['qty'] == 8
