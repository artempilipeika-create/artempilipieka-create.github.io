"""One typed project from save/reopen to quotation and editable BAZIS queue."""
from datetime import datetime, timezone
import json

import pytest
from pydantic import ValidationError

from backend.v2.b3d_station import editable_input, project
from backend.v2.constructor_document import render_document
from backend.v2.three_d_api import Create, Scene, normalized_project_scene
from backend.v2.wardrobe_estimate import calculate


def opening(pattern='010', width=2400):
    data = dict(pattern=pattern, finish='A25', seal='BK', rollers='R3+', closer='off',
                leaves=[[dict(kind='wood', mm=None)] for _ in pattern])
    item = dict(item_id='qa-kit', module_type='modus_ms161', name='Test kit', width=width,
                height=2400, depth=80, x=0, z=0, rotation=0, layout='doors', drawers=0,
                body_height=2400, base_height=0, worktop_thickness=0, countertopEnabled=False,
                base='plinth', handles='handleless', modus_ms161=data)
    return dict(schema_version=2, items=[item], room=dict(width=5000, height=2700, depth=3800),
                width=width, height=2400, depth=80, module_type='modus_ms161')


def test_mixed_kit_and_queue():
    scene = opening('01010', 4000)
    kit = scene['items'][0]['modus_ms161']
    kit['leaves'][0] = [dict(kind='wood', mm=450), dict(kind='glass', mm=None), dict(kind='mirror', mm=None)]
    saved = Create.model_validate(dict(name='Test', scene=scene)).scene.model_dump(mode='json')
    scene = normalized_project_scene(Scene.model_validate(saved).model_dump(mode='json'))
    assert scene['items'][0]['modus_ms161'] == kit
    quote = calculate(scene, include_module_breakdown=True)
    assert quote['complete'] and quote['total'] > 0
    hardware = {r['article']: r for r in quote['groups']['hardware']['rows']}
    assert hardware['MS 161 A25']['qty'] == pytest.approx(23.6)
    assert hardware['MS 415']['qty'] == pytest.approx(1.5708)
    assert hardware['MS 10/4 BK']['qty'] > 0
    assert hardware['R3+']['qty'] == 5
    assert len(quote['groups']['materials']['rows']) == 3
    assert {r['key'] for r in quote['groups']['work']['rows']} == {'cut18', 'glass-cut-4'}
    row = dict(scene=scene, project_name='Test', submitted_at=datetime.now(timezone.utc))
    doc = json.loads(render_document(row, {}, editable_b3d=True))
    editable_input(doc)
    data = json.loads(project(doc))
    assert data['editable_b3d'] and not data['skipped_non_bazis']
    assert len(data['items']) == 1
    assert data['items'][0]['modus_ms161'] == kit
    assert data['items'][0]['source_file'] == 'MS 161.fr3d'


@pytest.mark.parametrize('bad', [
    {'depth': 81}, {'bazis_file': 'unknown.fr3d'}, {'drawers': 1}, {'countertopEnabled': True},
    {'width': 5801}, {'module_type': 'wardrobe'}, {'modus_ms161': None},
])
def test_bad_kit_rejected(bad):
    scene = opening()
    scene['items'][0].update(bad)
    with pytest.raises(ValidationError):
        Scene.model_validate(scene)


def test_old_size_limits_and_strict_recipe():
    scene = opening('0110', 3200)
    Scene.model_validate(scene)
    with pytest.raises(ValidationError):
        Scene.model_validate(dict(width=3200, module_type='wardrobe'))
    data = scene['items'][0]['modus_ms161']
    data['pattern'] = '010'
    with pytest.raises(ValidationError):
        Scene.model_validate(scene)
    data.update(pattern='0110', source_file='x.fr3d')
    with pytest.raises(ValidationError):
        Scene.model_validate(scene)


def test_soft_closer_not_charged_twice_or_assumed_free():
    scene = opening('01', 1800)
    scene['items'][0]['modus_ms161']['closer'] = 'auto'
    quote = calculate(Scene.model_validate(scene).model_dump(mode='json'))
    rates = {r['article']: r for r in quote['groups']['hardware']['rows']}
    assert rates['D1']['qty'] == 2 and 'R3+' not in rates
    assert quote['missing'] == 1 and not quote['complete']
    assert 'D1' in rates['D1']['reason']
