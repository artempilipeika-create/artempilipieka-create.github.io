"""Per-screen hardware must agree between the saved project, costing and BAZIS."""
import json
from pathlib import Path
import subprocess

import pytest
from pydantic import ValidationError

from backend.v2.assembly_documents import prepare
from backend.v2.three_d_api import Scene
from backend.v2.wardrobe_estimate import calculate


def test_screen_mount_catalog_is_served():
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from backend.v2.cabinet_ui import router

    app = FastAPI()
    app.include_router(router())
    client = TestClient(app)
    response = client.get('/account/planner/hood-fixings.mjs')
    assert response.status_code == 200 and '38440' in response.text


def test_removable_screens():
    code = """
    import {setup} from './tests/webgl/hood-sample.mjs';
    import {routeDraft} from './backend/v2/cabinet_assets/planner/hood-project.mjs';
    import {exportScene} from './tests/webgl/kitchen-appliance-sample.mjs';
    const out=[];
    for(const [target,options,custom] of [
        ['', {mezz:false,hood:{levels:2,construction:'through'}},{'vent-face1':'cam','vent-face2':'magnet6'}],
        ['slot',{y:2250},{'vent-screen':'cam','vent-face0':'magnet2'}],
        ['slot',{y:2600},{}]]){
      const {a,owner}=setup({...options,hood:{shieldMount:'magnet4',...options.hood}});
      const {items}=routeDraft(a,owner,{target,shields:{[owner]:custom}});
      for(const p of items)p.body_variant_id=p.blank_thickness_mm===3?'fb7b270e-66ad-5411-affc-5717b1adf0d6':'df751abe-1905-48be-8f81-680d26665f10';
      const scene={room:a.room,items,schema_version:2};
      out.push([scene,await exportScene(scene)]);
    }
    process.stdout.write(JSON.stringify(out));
    """
    pairs = json.loads(subprocess.check_output(
        ['node', '--input-type=module', '-e', code], cwd=Path(__file__).resolve().parents[1]
    ))
    for raw, export in pairs:
        scene = Scene.model_validate(raw).model_dump(mode='json', exclude_none=True)
        Scene.model_validate(scene)
        assert not export['skipped_non_bazis'] and not export.get('b3d_warnings')
        assert export['minimum_importer'] == '9.9.95'
        hardware = {r['article']: r['qty'] for r in calculate(scene)['groups']['hardware']['rows']}
        for kind, article in [('magnet','38440'), ('confirmat','73116'), ('cam','108917')]:
            assert hardware[article] == sum(p.get('joint_part') == kind for p in export['items']) > 0
        assert hardware['88567'] == hardware['108917']
        cuts = {i['blank_item_id']: i['blank']['cut'] for i in export['items'] if i.get('blank')}
        shields = [p for p in scene['items'] if 'Съёмный щит' in p['name']]
        assert shields
        for p in shields:
            cut = cuts[p['item_id']]
            assert sorted([cut['length'],cut['width']]) == sorted([p['blank_width_mm'],p['blank_length_mm']])
        album = prepare(scene)
        assert sum(len(m['parts']) for m in album.modules) >= len(shields)
        hood = next(i['assistant_carcass']['spec']['kitchenHood'] for i in scene['items']
                    if i.get('assistant_carcass', {}).get('spec', {}).get('kitchenHood'))
        hood['shieldOverrides'] = {'hood-face':'magnet4'}
        with pytest.raises(ValidationError):
            Scene.model_validate(scene)
