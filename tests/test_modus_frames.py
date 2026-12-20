"""Use the browser's generator with synthetic boards, then use the real queue serializer."""
from datetime import datetime, timezone
import json
import subprocess

import pytest
from pydantic import ValidationError

from backend.v2.assistant_model import DoorHingeSetting
from backend.v2.b3d_station import editable_input, project
from backend.v2.constructor_cutlist import item_panels
from backend.v2.constructor_document import render_document
from backend.v2.kitchen_estimate import audit_parts
from backend.v2.modus_frames import FRAMES, hinge_count
from backend.v2.three_d_api import Scene, normalized_project_scene
from backend.v2.three_d_document import module_materials
from backend.v2.wardrobe_estimate import calculate


def example():
    js = """
    import {wardrobeSpec} from './backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
    import {buildCarcass,placeCarcass} from './backend/v2/cabinet_assets/planner/carcass-model.mjs';
    import {frameSetting} from './backend/v2/cabinet_assets/planner/modus-frame.mjs';
    const hinges={'door-left':frameSetting('MF 35'),'door-right':frameSetting('MF 60')};
    const spec=wardrobeSpec({width:806,height:1003,depth:570,thickness:18,sections:1,sectionShelves:[0],
        back:true,front:{swing:'pair',offset:90,autoHinges:true,hinges}});
    const group_id='ebd98a20-11cb-4a2d-b06f-2ae52719f782',position={x:850,z:970,rotation:90,elevation_mm:0};
    const built=buildCarcass(spec,{idPrefix:group_id});
    const items=placeCarcass(built,position).map(p=>({...p,assistant_carcass:{spec,group_id,position}}));
    console.log(JSON.stringify({schema_version:2,room:{width:5000,depth:3800,height:2700},items}));
    """
    scene = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', js]))
    materials = {}
    for it in scene['items']:
        if not it.get('blank_front_frame'):
            t = it['blank_thickness_mm']
            key = f'188922f2-7f38-47cc-a025-3a8b4618be{t:02}'
            it['body_variant_id'] = key
            materials[key] = dict(thickness=t, name=f'QA board {t}')
    return scene, materials


def test_frame_glass_profiles_and_station():
    data, materials = example()
    saved = Scene.model_validate(data).model_dump(mode='json')
    scene = normalized_project_scene(Scene.model_validate(saved).model_dump(mode='json'))
    doors = {p['blank_front_frame']: p for p in scene['items'] if p.get('blank_front_frame')}
    for sku, dims in [('MF 35', (393, 993)), ('MF 60', (334, 994))]:
        [pane] = item_panels(doors[sku], {})
        assert (pane['width'], pane['length']) == dims
        assert pane['glass'] and pane['thickness'] == 4 and not pane['edges']
        assert len(module_materials(doors[sku], None, None)) == 5
    quote = calculate(scene, include_module_breakdown=True)
    hardware = {r['article']: r for r in quote['groups']['hardware']['rows']}
    assert not quote['complete'] and 'Z1' not in hardware
    for sku, qty in [('MF 30', 1.8), ('MF 35', 1), ('MF 62', .9864), ('MF 61', .9864), ('MF 60', .7938)]:
        assert hardware[sku]['qty'] == pytest.approx(qty)
        assert hardware[sku]['reason']
    assert hardware['175H3100-ONS']['qty'] == 6
    assert hardware['71T950A-ONS']['qty'] == hardware['71B3550-ONS']['qty'] == 3
    row = dict(scene=scene, project_name='Frame QA', submitted_at=datetime.now(timezone.utc))
    doc = json.loads(render_document(row, materials, editable_b3d=True))
    assert not editable_input(doc)
    batch = json.loads(project(doc))['items']
    metal = [p for p in batch if p.get('modus_frame')]
    assert {p['modus_frame']['side'] for p in metal} == {'left', 'right'}
    assert len(metal) == 2 and not any(p.get('wardrobe_z1_front') for p in batch)
    for p in metal:
        sku = p['modus_frame']['code']
        assert p['source_sha256'] == FRAMES[sku]['sha']
        mounts = [r for r in batch if r.get('joined_panel_id') == p['blank_item_id']]
        assert len(mounts) == 6 and all(m['hinge_variant'] == FRAMES[sku]['article'] for m in mounts)
    doors['MF 35']['blank_front_frame'] = 'Z1'
    with pytest.raises(ValidationError):
        Scene.model_validate(scene)


@pytest.mark.parametrize('code', ['Z1', *FRAMES])
def test_glass_audit_and_cutlist_use_blank_not_preview(code):
    profile = FRAMES.get(code, {'dx': 27.5, 'dy': 27.5})
    item = dict(item_id='s:door-left', name='Glass', module_type='blank', blank_front_frame=code,
                width=600, height=18, blank_width_mm=400, blank_length_mm=1000, blank_thickness_mm=18)
    row, = audit_parts([item], {'sheets': []})
    pane, = item_panels(item, {})
    assert row['size'] == [pane['length'], pane['width'], pane['thickness']] == [
        round(1000 - profile['dy'], 3), round(400 - profile['dx'], 3), 4]
    assert row['edges'] == pane['edges'] == []
    assert row['material'] == 'Стекло'


def test_blum_compatibility_and_limits():
    assert len(FRAMES) == 17
    for name, profile in FRAMES.items():
        setting = dict(modusFrame=name, article=profile['article'], plate='175H3100')
        assert DoorHingeSetting.model_validate(setting).modusFrame == name
        assert hinge_count(name, 400, 1000) == 3
        with pytest.raises(ValueError):
            hinge_count(name, profile['maxW'] + 1, 1000)
        with pytest.raises(ValueError):
            hinge_count(name, 400, profile['maxH'] + 1)
        for bad in [dict(plate='173H7100'), dict(push=True), dict(modusFrame='MF 10'), dict(article='112595')]:
            with pytest.raises(ValidationError):
                DoorHingeSetting.model_validate({**setting, **bad})
    assert FRAMES['MZ 07']['article'] == '71B950A'
    assert hinge_count('MF 60', 400, 2200) == 5
