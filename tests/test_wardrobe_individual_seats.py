"""One synthetic cabinet with HDF grooves, through cuts and a hand-entered tool."""
import os
import subprocess
from copy import deepcopy
from math import pi

import pytest
from pydantic import ValidationError

from backend.v2.assistant_model import PanelOpening
from backend.v2.three_d_api import Scene, normalized_project_scene


def test_seats_and_shapes_round_trip(tmp_path):
    result=tmp_path/'seats.json'
    subprocess.run(['node','--test','tests/webgl/wardrobe-individual-seats.test.mjs'],
                   env=dict(os.environ,MF_SEATS_TEST_OUTPUT=str(result)),check=True)
    parsed=Scene.model_validate_json(result.read_bytes())
    scene=normalized_project_scene(Scene.model_validate_json(parsed.model_dump_json()).model_dump(mode='json'))
    by_key={i['item_id'].split(':')[-1]: i for i in scene['items']}
    info=by_key['left']['assistant_carcass']['spec']
    assert info['backMount']['edges']['top']=={'depth':6.5,'width':8,'offset':6}
    assert by_key['back']['height']==1974.5
    assert by_key['right']['blank_machining'][0]['depth']==5.5
    polygon,notch=[PanelOpening.model_validate(op) for op in by_key['left']['blank_cutouts']]
    assert polygon.segment_lengths()['P3']==pytest.approx((60**2+30**2)**.5)
    assert notch.cutterDiameter==16
    assert notch.segment_lengths()=={'X1':64,'Y0':52,'Y1':52,'X1Y0':pi*4,'X1Y1':pi*4}
    curved=PanelOpening.model_validate(by_key['right']['blank_cutouts'][0])
    assert curved.segment_lengths()['round']==pytest.approx(40*pi)
    with pytest.raises(ValidationError):
        PanelOpening.model_validate(dict(notch.model_dump(),cutterDiameter=17))
    with pytest.raises(ValidationError):
        PanelOpening.model_validate(dict(polygon.model_dump(),vertices=[[0,0],[120,80],[0,80],[120,0]]))
    invalid=deepcopy(scene)
    for it in invalid['items']:
        it['assistant_carcass']['spec']['backMount']['edges']['left']['offset']=12
    with pytest.raises(ValidationError):
        Scene.model_validate(invalid)
    mismatch=deepcopy(scene)
    next(i for i in mismatch['items'] if i['item_id'].endswith(':top'))['blank_machining'][0]['depth']=7
    with pytest.raises(ValidationError,match='Выборка под ХДФ'):
        Scene.model_validate(mismatch)
