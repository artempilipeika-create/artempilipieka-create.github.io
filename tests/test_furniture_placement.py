"""Production geometry and save contracts for the furniture placement editor."""
from datetime import datetime, timezone
import json
import os
import subprocess

from pydantic import ValidationError
import pytest

from backend.v2.b3d_station import project
from backend.v2.constructor_cutlist import item_panels
from backend.v2.constructor_document import render_document
from backend.v2.three_d_api import Scene, normalized_project_scene
from backend.v2.wardrobe_estimate import calculate


@pytest.fixture(scope="module")
def layouts(tmp_path_factory):
    dest = tmp_path_factory.mktemp('furniture')
    subprocess.run(['node', '--test', 'tests/webgl/furniture-placement.test.mjs'],
                   env=dict(os.environ, MF_TEST_OUTPUT=str(dest)), check=True)
    return {f.stem: f.read_text(encoding="utf-8") for f in dest.glob('*.json')}


def test_placement_group_preserves_separate_cabinets_and_panels(layouts):
    scene = Scene.model_validate_json(layouts['movement-group'])
    data = normalized_project_scene(scene.model_dump(mode='json'))
    saved = Scene.model_validate(data)
    left = [p for p in saved.items if p.item_id.endswith(':left')]
    a, b, c = [p.assistant_carcass for p in left]
    assert a.placementGroup and a.placementGroup == b.placementGroup
    assert a.group_id != b.group_id
    assert c.placementGroup is None
    assert len([p for p in saved.items if p.item_id.endswith(':right')]) == 3


def test_socket_cut_and_depth_remain_in_questionnaire_after_reload(layouts):
    a = Scene.model_validate_json(layouts['socket-back'])
    data = normalized_project_scene(a.model_dump(mode='json'))
    saved = Scene.model_validate(data)
    rear, = [p for p in saved.items if p.blank_cutouts]
    assert rear.blank_axis == 'back'
    assert rear.assistant_carcass.spec.cutouts['back'] == rear.blank_cutouts
    shallower = Scene.model_validate_json(layouts['socket-depth'])
    assert all(not p.blank_cutouts for p in shallower.items)
    assert shallower.items[0].assistant_carcass.spec.depth == rear.assistant_carcass.spec.depth - 45


def test_common_upper_is_a_separate_saved_module(layouts):
    model = Scene.model_validate_json(layouts['common-upper'])
    scene = normalized_project_scene(Scene.model_validate_json(model.model_dump_json()).model_dump(mode='json'))
    items = scene['items']
    first, = [i for i in items if i['item_id'].endswith(':left') and i['elevation_mm']==2000]
    parent = first['assistant_carcass']
    assert parent['spec']['width']==2000
    assert parent['spec']['height']==460
    assert parent['spec']['sectionShelves']==[1, 1]
    assert len({p['assistant_carcass']['group_id'] for p in items})==4
    assert len([p for p in items if p['blank_axis']=='front' and p['elevation_mm']>=2000])==4


def test_boundary_edit_preserves_two_real_sides_and_original_groups(layouts):
    model = Scene.model_validate_json(layouts['resized'])
    scene = normalized_project_scene(Scene.model_validate_json(model.model_dump_json()).model_dump(mode='json'))
    items = scene['items']
    left = [item for item in items if item['item_id'].endswith(':left')]
    assert [item['assistant_carcass']['spec']['width'] for item in left] == [940, 1060, 1000]
    assert len({item['assistant_carcass']['group_id'] for item in items}) == 3
    assert len([item for item in items if item['item_id'].endswith(':right')]) == 3


def test_shared_post_is_a_single_editable_carcass_after_reopening(layouts):
    model = Scene.model_validate_json(layouts['shared-post'])
    scene = normalized_project_scene(Scene.model_validate_json(model.model_dump_json()).model_dump(mode='json'))
    items = scene['items']
    divider, = [item for item in items if item['item_id'].endswith(':divider-0')]
    assert divider['blank_thickness_mm'] == 18
    assert divider['assistant_carcass']['spec']['dividerPositions'] == [973]
    assert len({item['assistant_carcass']['group_id'] for item in items}) == 2
    assert len([item for item in items if item['blank_axis'] == 'front']) == 6


@pytest.mark.parametrize('case', ['joined', 'mixed'])
def test_furniture_run_documents_and_roundtrip(layouts, case):
    model = Scene.model_validate_json(layouts[case])
    scene = normalized_project_scene(Scene.model_validate_json(model.model_dump_json()).model_dump(mode='json'))
    parts = scene['items']
    panels = [item_panels(i, {})[0] for i in parts if i.get('module_type')=='blank']
    assert [i['length'] for i in panels if i['name']=='Общий цоколь']==[2000]
    assert len([p for p in panels if 'R5' in p.get('productionNote','')])==3
    quote = calculate(scene,include_module_breakdown=True)
    assert any('R5' in r['name'] and r['qty']>0 for r in quote['groups']['work']['rows'])
    mats = {str(i['body_variant_id']):dict(name='QA board',thickness=i['blank_thickness_mm'])
            for i in parts if i.get('body_variant_id') and i.get('blank_thickness_mm')}
    row = dict(scene=scene,project_name='Furniture QA',submitted_at=datetime.now(timezone.utc))
    doc = json.loads(render_document(row,mats,editable_b3d=True))
    payload = json.loads(project(doc))
    notches = [i['blank']['plinth_notch'] for i in payload['items'] if (i.get('blank') or {}).get('plinth_notch')]
    assert notches==[dict(depth=51,height=100,radius=5)]*3


def test_reject_tampering_and_excess_length(layouts):
    for key,value in [('height',99),('depth',50),('radius',3)]:
        raw = json.loads(layouts['mixed'])
        next(p for p in raw['items'] if p.get('blank_plinth_notch'))['blank_plinth_notch'][key]=value
        with pytest.raises(ValidationError):
            Scene.model_validate(raw)
    raw = json.loads(layouts['joined'])
    for p in raw['items']:
        p['assistant_carcass']['row']['plinthLimit']=3000
    with pytest.raises(ValidationError):
        Scene.model_validate(raw)
    for case in ('section','mixed-start','start'):
        Scene.model_validate_json(layouts[case])
