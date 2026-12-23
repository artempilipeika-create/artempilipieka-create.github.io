"""Standalone telescopic systems are never treated as generic carcasses."""
from datetime import datetime, timezone
import json

import pytest
from pydantic import ValidationError

from backend.v2.b3d_station import editable_input, project
from backend.v2.constructor_document import render_document
from backend.v2.three_d_api import Scene, normalized_project_scene
from backend.v2.wardrobe_estimate import calculate


def opening(system):
    n = 4 if system == 'TS3' else 3
    spec = dict(use='room', system=system, park='right', finish='A26', gap=10,
                pull='RTS 03', center=1100, leaves=[['glass'] for _ in range(n)])
    return dict(item_id='doors', module_type='modus_partition', name='Modus',
                width=900*n-16*(n-1), height=2400, depth=146 if system == 'TSL' else 48+55*(n-1),
                x=0, z=0, rotation=0, body_height=2400, base_height=0, base='plinth',
                layout='doors', drawers=0, shelves=[], handles='handleless',
                countertopEnabled=False, worktop_thickness=0, modus_partition=spec)


@pytest.mark.parametrize('system', ['TS2', 'TS3', 'TSL'])
def test_partition_roundtrip(system):
    it = opening(system)
    scene = Scene(module_type='modus_partition', width=it['width'], height=2400, depth=it['depth'],
                  room=dict(width=5200, height=2700, depth=4800, setup_complete=True), items=[it])
    saved = normalized_project_scene(scene.model_dump(mode='json'))
    data = json.loads(render_document(dict(project_name='QA', scene=saved, submitted_at=datetime.now(timezone.utc)),
                                      {}, editable_b3d=True))
    assert not editable_input(data)
    native = json.loads(project(data))
    assert native['minimum_importer'] == '9.9.96'
    assert len(native['items']) == 1
    assert native['items'][0]['modus_partition'] == it['modus_partition']
    assert native['items'][0]['source_file'] == ('TSL 101.fr3d' if system == 'TSL' else 'TS 101N.fr3d')
    bill = json.dumps(calculate(saved), ensure_ascii=False, default=str)
    assert 'RTS 03' in bill and '4×40' in bill and 'Уточнить стоимость комплектации' in bill


@pytest.mark.parametrize('values', [
    {'depth': 80}, {'module_type': 'chest'}, {'width': 3670}, {'height': 2250},
    {'elevation_mm': 20}, {'template_id': 'blank'}, {'modus_partition': None}
])
def test_bad_partition(values):
    with pytest.raises(ValidationError):
        Scene(items=[{**opening('TSL'), **values}])


def test_pull_and_overlapping_panes():
    for changes in [dict(pull='RTS 01'), dict(gap=14), dict(finish='A21'), dict(leaves=[['glass']]),
                    dict(leaves=[['wood'], ['glass'], ['glass']]),
                    dict(pull='RTS 04', center=1184, leaves=[['glass', 'glass'], ['glass'], ['glass']])]:
        item = opening('TSL')
        item['modus_partition'].update(changes)
        with pytest.raises(ValidationError):
            Scene(items=[item])
