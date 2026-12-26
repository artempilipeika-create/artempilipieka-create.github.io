"""Round-trip fitted wardrobes through the browser builder and production models."""
import json
from pathlib import Path
import subprocess

import pytest
from pydantic import ValidationError

from backend.v2.assistant_model import CarcassDesign
from backend.v2.catalogue_model import safe_item
from backend.v2.constructor_cutlist import item_panels
from backend.v2.three_d_api import Scene
from backend.v2.three_d_document import hardware_for
from tests.test_assistant import generated_scene


def fitted(fields):
    script = """import {newWardrobe, wardrobeSpec} from './backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
        console.log(JSON.stringify(wardrobeSpec({...newWardrobe(), ...JSON.parse(process.argv[1])})));"""
    spec = json.loads(subprocess.check_output(
        ['node', '--input-type=module', '-e', script, json.dumps(fields)],
        cwd=Path(__file__).resolve().parents[1]))
    scene = Scene.model_validate(generated_scene(spec, room_height=max(2700, fields['overallHeight'])))
    saved = Scene.model_validate_json(scene.model_dump_json()).model_dump(mode='json')
    return {i['item_id'].split(':')[-1]: i for i in saved['items']}


@pytest.mark.parametrize('kind,through,tail', [('filler', False, 0), ('filler', True, 50), ('end', True, 18)])
def test_installed_width_plinth_and_edging(kind, through, tail):
    side = dict(kind='filler', width=50, start='plinth', heightMode='assembly', bottom=0, split='auto')
    left = side if kind == 'filler' else {**side, 'kind':'end', 'width':None, 'depth':100, 'projection':20}
    feet = dict(article='86502', front=70, rear=60)
    if through:
        feet['left'] = 'side'
    parts = fitted(dict(width=1000, overallWidth=1000, overallHeight=2400, sections=2,
                        sectionShelves=[1, 1], feet=feet, front=dict(swing='pair', offset=90),
                        surround=dict(left=left, right=side, cap=dict(height=80))))
    spec = parts['bottom']['assistant_carcass']['spec']
    assert spec['width'] == (900 if kind == 'filler' else 932)
    assert spec['height'] == 2220 and spec['overallHeight'] == 2400
    assert spec['overallWidth'] == 1000
    assert parts['trim-right-face']['elevation_mm'] == 100
    with pytest.raises(ValidationError, match='общей шириной'):
        CarcassDesign.model_validate({**spec, 'overallWidth': 1001})
    with pytest.raises(ValidationError, match='не стыкуется'):
        invalid = {**spec['surround'], 'cap':dict(height=80, length=spec['width']-20)}
        CarcassDesign.model_validate({**spec, 'surround':invalid})
    lengths = {'plinth': 1000 - tail - (18 if through else 0)}
    if through:
        lengths['plinth-left'] = tail
    for name, length in lengths.items():
        panel, = item_panels(parts[name], {})
        assert (panel['length'], panel['width'], panel['thickness']) == (length, 97, 18)
        assert sorted(e['span'] for e in panel['edges']) == ['length', 'length', 'width', 'width']


@pytest.mark.parametrize('left,right', [(False, False), (True, False), (False, True), (True, True)])
def test_visible_uprights_and_reduced_cap_length_reach_cutlist(left, right):
    parts = fitted(dict(width=800, overallWidth=800, overallHeight=2300, sections=1,
                        assembly=dict(visibleLeft=left, visibleRight=right),
                        sectionShelves=[2], surround=dict(cap=dict(height=80))))
    for key, visible in [('left', left), ('right', right)]:
        panel, = item_panels(parts[key], {})
        assert panel['length'] == (2300 if visible else 2220)
    cap, = item_panels(parts['trim-cap-face'], {})
    assert cap['length'] == 800 - 18 * (left + right)
    assert parts['top']['elevation_mm'] + parts['top']['height'] == 2220


@pytest.mark.parametrize('side', ['left', 'right'])
def test_visible_post_next_to_filler_covers_cap_in_saved_scene_and_cutlist(side):
    filler = dict(kind='filler', width=100, start='floor', heightMode='assembly', bottom=0, split='auto')
    parts = fitted(dict(width=800, overallWidth=800, overallHeight=2200, depth=577, sections=1,
                        feet=dict(article='86502', front=70, rear=60), sectionShelves=[0],
                        assembly={'visible' + side.title(): True},
                        surround={side: filler, 'cap': dict(height=80)}))
    for key, length in [(side, 2100), ('trim-' + side + '-return', 2200),
                        ('trim-cap-face', 682), ('trim-cap-base', 682), ('trim-cap-upright', 682)]:
        panel, = item_panels(parts[key], {})
        assert panel['length'] == length
    assert parts[side]['elevation_mm'] + parts[side]['height'] == 2200
    assert parts[side]['blank_ceiling_step'] == dict(height=80, projection=18)
    assert parts[side]['depth'] == 577
    panel, = item_panels(parts[side], {})
    assert panel['width'] == 595 and '18 × 80 мм' in panel['productionNote']
    assert parts['top']['elevation_mm'] + parts['top']['height'] == 2120


def test_flush_cap_uses_the_physical_modus_front_without_rounding_up_to_envelope():
    hinge = dict(modusFrame='MZ 01', article='71T950A-ONS', plate='175H3100')
    parts = fitted(dict(width=700, overallWidth=700, overallHeight=1400, depth=577, sections=1,
                        assembly=dict(visibleLeft=True), sectionShelves=[0],
                        front=dict(swing='pair', offset=90, hinges={'door-left': hinge, 'door-right': hinge}),
                        surround=dict(cap=dict(height=80))))
    left, door, cap = parts['left'], parts['door-left'], parts['trim-cap-face']
    assert left['blank_width_mm'] == 599.2
    assert left['blank_ceiling_step'] == dict(height=80, projection=22.2)
    assert cap['z'] + cap['depth']/2 == pytest.approx(door['z'] + door['depth']/2)


def test_different_sheet_lengths_round_trip_and_keep_the_short_side_in_one_piece():
    sheets = {side: dict(length=size, width=2070, grain='length', rotation=False)
              for side, size in (('left', 2800), ('right', 3050))}
    parts = fitted(dict(width=900, overallWidth=900, overallHeight=2820, sections=1,
                        sectionShelves=[0], assembly=dict(visibleLeft=True, visibleRight=True),
                        surround=dict(cap=dict(height=80, fit='visible', sheets=sheets))))
    assert parts['left']['height'] == 2740
    assert parts['right']['height'] == 2820
    assert parts['trim-cap-face']['width'] == 882
    assert parts['left']['assistant_carcass']['spec']['surround']['cap']['sheets'] == sheets
    assert parts['top']['elevation_mm'] + 18 == 2740


def test_catalogue_keeps_the_rotation_ban_on_an_unpatterned_sheet():
    item = dict(kind='material', name='Плита', grain='none', rotation=False, length=2070, width=2800, thickness=18)
    card = safe_item(item, 'qa')
    assert card['rotation'] is False
    assert (card['length'], card['width'], card['grain']) == (2070, 2800, 'none')


def test_spacer_layers_are_billed_separately_and_saved_with_the_guide_selection():
    bank = dict(kind='internal', layout='equal', gap=30, faces=[{'height':None}]*3,
                railFamily='concealed', opening='soft')
    hinge = {'door-right':dict(article='112650', manual=True)}
    fields = dict(width=600, overallWidth=600, overallHeight=1800, height=1800, depth=600,
                  sections=1, sectionShelves=[1], clearLayout=True, shelfLevels=[[dict(mode='floor', mm=680)]],
                  front=dict(swing='right', offset=90, hinges=hinge), drawerBanks=[bank])
    # A newly installed bank has an upright and a full-edged vertical strip.
    current = fitted(fields)
    nose = current['drawer-0-spacer-right-nose']
    assert (nose['width'], nose['height'], nose['blank_edge_code']) == (50, 662, '1111')
    assert current['drawer-0-spacer-right']['depth'] == 450
    assert current['drawer-0-0-face']['width'] == 511
    # Reopening a pre-return questionnaire must retain both 18 mm layers.
    parts = fitted(dict(fields, defaultSwingReturn=False))
    spec = parts['bottom']['assistant_carcass']['spec']
    saved = spec['drawerBanks'][0]
    assert saved['spacerRightMm'] == 36 and saved['railFamily'] == 'concealed'
    assert spec['front']['hinges']['door-right']['article'] == '112650'
    pads = [i for name, i in parts.items() if '-spacer-' in name]
    assert len(pads) == 2
    for pad in pads:
        panel, = item_panels(pad, {})
        assert panel['thickness'] == 18
        rows, _ = hardware_for(pad)
        assert sum(r['qty'] for r in rows if r['article'] == '12867') == 6
