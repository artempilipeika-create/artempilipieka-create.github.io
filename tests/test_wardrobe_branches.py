"""One rotated scene from the browser planner, including nested load-bearing shelves."""
import os
import subprocess
from copy import deepcopy

import pytest
from pydantic import ValidationError

from backend.v2.three_d_api import Scene, normalized_project_scene
from backend.v2.three_d_document import hardware_for


def test_nested_posts(tmp_path):
    result=tmp_path/'branches.json'
    subprocess.run(['node','--test','tests/webgl/wardrobe-branches.test.mjs'],
                   env=dict(os.environ,MF_BRANCH_TEST_OUTPUT=str(result)),check=True)
    parsed=Scene.model_validate_json(result.read_bytes())
    own=Scene.model_validate_json(result.with_suffix('.json.own').read_bytes())
    item=next(i for i in own.items if i.item_id.endswith(':custom-a123456789'))
    assert item.blank_shelf=='board/confirmat'
    assert sum(row['qty'] for row in hardware_for(item.model_dump(mode='json'))[0])>=4
    scene=normalized_project_scene(Scene.model_validate_json(parsed.model_dump_json()).model_dump(mode='json'))
    by_key={i['item_id'].split(':')[-1]: i for i in scene['items']}
    part=by_key['niche-0-0-102-divider']
    assert part['height']==285
    assert hardware_for(part)[0]
    for key,field in [('niche-0-0-102-divider','z'),('shelf-niche-0-0-105-0','elevation_mm')]:
        wrong=deepcopy(scene)
        next(i for i in wrong['items'] if i['item_id'].endswith(':'+key))[field]+=3
        with pytest.raises(ValidationError):
            Scene.model_validate(wrong)
    wrong=deepcopy(scene)
    for it in wrong['items']:
        it['assistant_carcass']['spec']['nicheSplits'][0]['branches'][2]['parent']=2
    with pytest.raises(ValidationError):
        Scene.model_validate(wrong)
