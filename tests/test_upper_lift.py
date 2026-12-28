import pytest
from pydantic import ValidationError

from backend.v2.assistant_model import SurroundUpper
from backend.v2.three_d_document import _upper_hardware
from backend.v2.upper_lift import lift_choice, validate_lift_settings


DOOR = dict(width=497, height=407)
UPPER = dict(height=410, divider=False, leaves=2, side='left', opening='lift',
             push=dict(article='70787', mount='auto', support='auto', heightMm=1050))
MASS = dict(density=730, glassG=0, profileG=0, handleG=0, extraG=110)


@pytest.mark.parametrize('side, label, expected', [
    ('left', 'слева', ('115812', 100, 1)), ('right', 'справа', ('115812', 100, 1)),
    ('both', 'с двух сторон', ('118034', 50, 2))])
def test_configured_lift_roundtrip_and_schedule(side, label, expected):
    top = SurroundUpper.model_validate(dict(UPPER, springSide=side, liftAngle=58, liftMass=MASS))
    validate_lift_settings(top, 1000)
    saved = SurroundUpper.model_validate_json(top.model_dump_json()).model_dump(mode='json', exclude_none=True)
    assert saved['liftAngle'] == 58
    assert lift_choice(saved, **DOOR) == expected
    rows, issue = _upper_hardware(DOOR, 'mezz-door-left', saved, '70787')
    assert not issue
    assert [(r['article'], r['qty']) for r in rows] == [('70787', 1), ('112706', 2), (expected[0], expected[-1])]
    assert label in rows[-1]['name']


def test_legacy_and_insufficient_force():
    saved = SurroundUpper.model_validate(UPPER).model_dump(mode='json', exclude_none=True)
    assert not set(saved) & {'springSide', 'liftAngle', 'liftMass'}
    assert lift_choice(dict(saved, leaves=1), **DOOR)[2] == 2
    top = SurroundUpper.model_validate(dict(UPPER, springSide='left', spring='118034', liftMass=MASS))
    with pytest.raises(ValueError, match='усилие'):
        validate_lift_settings(top, 1000)
    rows, issue = _upper_hardware(DOOR, 'mezz-door-left', top.model_dump(exclude_none=True), '70787')
    assert issue and all(r['article'] != '118034' for r in rows)


@pytest.mark.parametrize('data', [
    dict(liftAngle=91), dict(liftAngle=0), dict(liftAngle=65.5), dict(springSide='none'),
    dict(liftMass=MASS, massKg=2), dict(liftMass=dict(MASS, panelG=300)),
    dict(liftMass=dict(MASS, glassG=-1)), dict(liftMass=dict(MASS, density=0)),
    dict(opening='swing', springSide='both')])
def test_invalid_lift_settings(data):
    with pytest.raises(ValidationError):
        SurroundUpper.model_validate(dict(UPPER, **data))
