"""Fitting locks persist without new purchasing rows or invented drilling."""
import pytest
from pydantic import ValidationError

from backend.v2.assistant_model import CarcassDesign, WardrobeFitting
from backend.v2.three_d_document import hardware_for
from backend.v2.wardrobe_lighting_kit import WARDROBE_FITTINGS, project_lighting_kits

SPEC = dict(recipe='shelves', width=1400, height=2200, depth=580, thickness=18, shelves=1, sections=1,
            sectionShelves=[1], back=True, elevation=0, shelfSetback=1, shelfGap=0,
            edgeThickness=1, edgePolicy='front', clearLayout=True)


def test_locks_keep_fame_holders_and_correct_lengths():
    items = [dict(id='first', variant='113675-top', section=0, level=0, offset=0, frontInset=300, lockDepth=True),
             dict(id='second', variant='113674-side', section=0, level=1, offset=90, lockHeight=True)]
    source = CarcassDesign(**SPEC, fittings=items)
    spec = CarcassDesign.model_validate_json(source.model_dump_json()).model_dump()
    assert spec['fittings'] == items
    rows, _ = hardware_for(dict(module_type='blank', item_id='qa:top', assistant_carcass=dict(group_id='qa', spec=spec)))
    expected = {'113675': 1, '113734': 2, '113738': 1, '113674': 1, '113741': 2}
    assert {row['article']: row['qty'] for row in rows if row.get('article') in expected} == expected
    for invalid in [dict(items[0], lockHeight=True), dict(items[1], lockDepth=True)]:
        with pytest.raises(ValidationError):
            CarcassDesign(**SPEC, fittings=[invalid])


def test_fame_side_axis_round_trip_preserves_half_mm_anchor_and_legacy_positions():
    rail = dict(id='rail', variant='113673-side', section=0, level=0, offset=136.5, lockHeight=True)
    legacy = dict(rail, id='legacy', level=1, offset=194)
    source = CarcassDesign(**SPEC, fittings=[rail, legacy])
    saved = CarcassDesign.model_validate_json(source.model_dump_json()).model_dump()['fittings']
    assert saved == [rail, legacy]
    assert saved[0]['offset'] + 13.5 == 150
    assert isinstance(saved[1]['offset'], int)
    for bad in [dict(rail, offset=n) for n in (136.25, -0.5, 3000.5, '136.5', True)] + [
        dict(rail, variant='113675-top'), dict(rail, variant='115597'), dict(rail, frontInset=281.5)
    ]:
        with pytest.raises(ValidationError):
            WardrobeFitting(**bad)


def test_rod_circuit_requires_declared_light_and_is_not_counted_per_panel(monkeypatch):
    fitting = dict(id='rail', variant='113675-top', section=0, level=0, offset=0, circuit='g3')
    with pytest.raises(ValidationError):
        CarcassDesign(**SPEC, fittings=[fitting])
    product = WARDROBE_FITTINGS['113675-top']
    monkeypatch.setitem(product, 'lightSystem', 'lira-1708')
    monkeypatch.setitem(product, 'lightAllowance', 10)
    kit = dict(control='touch', circuits=dict(g3=dict(control='external')))
    spec = CarcassDesign(**SPEC, fittings=[fitting], lightKit=kit).model_dump()
    panels = [dict(module_type='blank', item_id='qa:'+key, assistant_carcass=dict(group_id='qa', spec=spec))
              for key in ['left', 'top', 'bottom']]
    [quote] = project_lighting_kits(panels).values()
    assert len(quote['lines']) == 1
    assert [g['circuit'] for g in quote['groups']] == ['g3']
    assert quote['groups'][0]['mode'] == 'external'
    assert '113675' in quote['lines'][0]['label']
