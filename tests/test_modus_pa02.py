"""PA 02 has no generic panels, has its own bill and requires a capable station."""
from datetime import datetime, timezone
import json

import pytest
from pydantic import ValidationError

from backend.v2.b3d_station import editable_input, project
from backend.v2.constructor_document import render_document
from backend.v2.three_d_api import Scene, normalized_project_scene
from backend.v2.wardrobe_estimate import calculate


def rack(shape='u', mount='wall', finish='A26', rotation=0):
    row = [dict(clear=800, depth=500), dict(clear=800, depth=450)]
    rows = [row]
    if shape in ('u', 'left', 'right'):
        rows.append([dict(clear=1000, depth=400)])
        if shape == 'u':
            rows.append([dict(clear=1000, depth=600)])
    elif shape == 'parallel':
        rows.append(row)
    recipe = dict(shape=shape, mount=mount, finish=finish, rows=rows)
    d = 500 if shape == 'straight' else 1569
    return dict(item_id='rack', module_type='modus_pa02', name='PA 02',
                width=1694, height=2600, depth=d, rotation=rotation,
                x=0, z=0, body_height=2600, base_height=0, base='plinth',
                layout='doors', drawers=0, shelves=[], handles='handleless',
                countertopEnabled=False, worktop_thickness=0, modus_pa02=recipe)


@pytest.mark.parametrize('shape,mount,finish,rotation', [
    ('straight','ceiling','A26',0), ('u','wall','A00',90), ('left','adjust','A21',180),
    ('right','wall','A26',270), ('parallel','wall','A21',0)
])
def test_pa02_roundtrip(shape, mount, finish, rotation):
    it = rack(shape, mount, finish, rotation)
    w, d = (1569,1694) if rotation%180 else (1694,1569)
    scene = Scene(module_type='modus_pa02', width=it['width'], height=2600, depth=it['depth'],
                  room=dict(width=w, height=2600, depth=d, setup_complete=True), items=[it])
    saved = normalized_project_scene(scene.model_dump(mode='json'))
    data = json.loads(render_document(dict(project_name='QA', scene=saved, submitted_at=datetime.now(timezone.utc)),
                                      {}, editable_b3d=True))
    assert not editable_input(data)
    native = json.loads(project(data))
    assert native['minimum_importer'] == '9.9.98'
    assert len(native['items']) == 1
    entry = native['items'][0]
    assert entry['modus_pa02'] == it['modus_pa02']
    assert entry['source_file'] == 'PA 02 - Стойка 2503.fr3d'
    bill = json.dumps(calculate(saved), ensure_ascii=False, default=str)
    assert 'PA 02 '+finish in bill and 'KPP 01' in bill
    assert ('KPP 03' if mount=='adjust' else 'KPP 02') in bill
    assert ('UPA' in bill) == (mount=='wall')


@pytest.mark.parametrize('patch', [
    dict(depth=1570), dict(width=1695), dict(height=2300), dict(elevation_mm=10),
    dict(template_id='blank'), dict(modus_pa02=None), dict(module_type='wardrobe'),
    dict(z=3), dict(drawers=1), dict(countertopEnabled=True)
])
def test_bad_rack(patch):
    with pytest.raises(ValidationError):
        Scene(room=dict(width=1694,height=2600,depth=1569),items=[{**rack(),**patch}])


@pytest.mark.parametrize('patch', [
    dict(rows=[]), dict(rows=[[dict(clear=800,depth=601)]]), dict(finish='A25'),
    dict(shape='straight'), dict(mount='free'), dict(extra=1),
])
def test_bad_recipe(patch):
    it = rack()
    it['modus_pa02'].update(patch)
    with pytest.raises(ValidationError):
        Scene(room=dict(width=1694,height=2600,depth=1569),items=[it])


def test_mount_requires_contact():
    for item in [rack('straight','ceiling'),rack('left','wall')]:
        with pytest.raises(ValidationError):
            Scene(room=dict(width=3500,height=2750,depth=3000),items=[item])
    with pytest.raises(ValidationError):
        Scene(depth=1500)
