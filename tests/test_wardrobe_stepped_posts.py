"""Validate actual supports, dimensions and heights of a rotated cabinet."""
import os
import subprocess
from copy import deepcopy

import pytest
from pydantic import ValidationError

from backend.v2.three_d_api import Scene, normalized_project_scene
from backend.v2.three_d_document import hardware_for


def test_independent_posts_and_t_shelves(tmp_path):
    result=tmp_path/'stepped-posts.json'
    subprocess.run(['node','--test','tests/webgl/wardrobe-stepped-posts.test.mjs'],
                   env=dict(os.environ,MF_POSTS_TEST_OUTPUT=str(result)),check=True)
    parsed=Scene.model_validate_json(result.read_bytes())
    independent=Scene.model_validate_json(result.with_suffix('.json.islands').read_bytes())
    by_key={p.item_id.split(':')[-1]: p for p in independent.items}
    centre=by_key['niche-0-0-1-divider']
    assert by_key['shelf-niche-0-0-cap-0-top'].blank_binding.right_id==centre.item_id
    assert by_key['shelf-niche-0-0-cap-2-bottom'].blank_binding.left_id==centre.item_id
    second=Scene.model_validate_json(result.with_suffix('.json.second').read_bytes())
    assert any(p.item_id.endswith(':shelf-niche-1-1-cap-0-bottom-1') for p in second.items)
    scene=normalized_project_scene(Scene.model_validate_json(parsed.model_dump_json()).model_dump(mode='json'))
    by_key={i['item_id'].split(':')[-1]: i for i in scene['items']}
    part=by_key['niche-0-0-1-divider']
    zone=part['assistant_carcass']['spec']['nicheSplits'][0]
    assert zone['postRanges'][1]=={'bottom':202,'top':1300,'below':1}
    cap=by_key['shelf-niche-0-0-cap-0-top']
    assert cap['width']==623 and cap['elevation_mm']==618
    assert cap['blank_binding']['right_id']==part['item_id']
    assert by_key['shelf-niche-0-0-cap-0-top-1']['width']==621
    assert sum(row['qty'] for row in hardware_for(part)[0])>=8
    for target in ('niche-0-0-1-divider','shelf-niche-0-0-cap-1-bottom',
                   'shelf-niche-0-0-cap-0-top-1','shelf-niche-0-0-2-1'):
        wrong=deepcopy(scene)
        next(i for i in wrong['items'] if i['item_id'].endswith(':'+target))['elevation_mm']+=1
        with pytest.raises(ValidationError):
            Scene.model_validate(wrong)
    for values in ([None,None],[{'top':1000},{'top':1050},None],
                   [{'top':600},{'bottom':650},None],[{'top':150,'above':10},{'top':500},None]):
        wrong=deepcopy(scene)
        for it in wrong['items']:
            it['assistant_carcass']['spec']['nicheSplits'][0]['postRanges']=values
        with pytest.raises(ValidationError):
            Scene.model_validate(wrong)
