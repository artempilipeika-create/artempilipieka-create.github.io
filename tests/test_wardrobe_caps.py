"""Reopen the same real cabinet rows tested in the planner."""
from copy import deepcopy
import json
import os
import subprocess

from pydantic import ValidationError
import pytest

from backend.v2.three_d_api import Scene, normalized_project_scene
from backend.v2.assembly_documents import build_modules


def test_common_caps(tmp_path):
    target = tmp_path / 'caps.json'
    subprocess.run(['node', '--test', 'tests/webgl/wardrobe-cap-link.test.mjs'],
                   env=dict(os.environ, MF_CAP_TEST_OUTPUT=str(target)), check=True)
    rows = json.loads(target.read_text(encoding='utf-8'))
    strips=json.loads((tmp_path / 'caps.json-strips').read_text(encoding='utf-8'))
    assert len(strips)==8
    for data in strips:
        parsed=Scene.model_validate(data)
        scene=normalized_project_scene(Scene.model_validate_json(parsed.model_dump_json()).model_dump(mode='json'))
        layout=[{'tier':'base','id':p['assistant_carcass']['group_id']} for p in scene['items'] if p['item_id'].endswith(':left')]
        modules,missing=build_modules(scene,{'moduleLayout':layout})
        assert not missing and len([m for m in modules if m['name']=='Общая фальшпланка'])==2
        for key in ('x','z','elevation_mm','blank_cap_run','missing','limit','sheet','trim'):
            wrong=deepcopy(scene)
            part=next(p for p in wrong['items'] if p.get('blank_cap_run') and ':trim-lower-' in p['item_id'])
            if key=='missing':
                wrong['items'].remove(part)
            elif key=='blank_cap_run':
                part[key].reverse()
            elif key=='limit':
                for p in wrong['items']:
                    p['assistant_carcass']['row']['trimRuns']['lower']['limit']=1500
            elif key in ('sheet','trim'):
                for p in wrong['items']:
                    sheet=p['assistant_carcass']['row']['sheets']['lower']
                    if key=='sheet':
                        sheet['length']=1990
                    else:
                        sheet['trim']=9
            else:
                part[key]+=1
            with pytest.raises(ValidationError):
                Scene.model_validate(wrong)
    assert len(rows) >= 5
    for row in rows:
        parsed = Scene.model_validate(row)
        scene = normalized_project_scene(Scene.model_validate_json(parsed.model_dump_json()).model_dump(mode='json'))
        layout = [{'tier': 'base', 'id': p['assistant_carcass']['group_id']} for p in scene['items'] if p['item_id'].endswith(':left')]
        modules, missing = build_modules(scene, {'moduleLayout': layout})
        common = next(m for m in modules if m['mark'] == 'З1')
        assert not missing and common['name'] == 'Общая закладная'
        assert len(common['parts']) == sum(bool(it.get('blank_cap_run')) for it in scene['items'])
        assert all(p['mark'].startswith('З1-') and p['length'] > 1000 for p in common['parts'])
        for key in ('x', 'z', 'elevation_mm', 'blank_cap_run', 'missing', 'capLimit'):
            wrong = deepcopy(scene)
            part = next(p for p in wrong['items'] if p.get('blank_cap_run'))
            if key == 'missing':
                wrong['items'].remove(part)
            elif key == 'blank_cap_run':
                part[key].reverse()
            elif key == 'capLimit':
                for p in wrong['items']:
                    p['assistant_carcass']['row'][key] = 1500
            else:
                part[key] += 1
            with pytest.raises(ValidationError):
                Scene.model_validate(wrong)
