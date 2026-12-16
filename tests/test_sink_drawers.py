from collections import Counter

import pytest

from backend.v2.assistant_model import SinkDrawer
from backend.v2.constructor_cutlist import item_panels
from backend.v2.execution_drafts import require_complete_executions
from backend.v2.sink_drawers import from_spec
from backend.v2.three_d_document import hardware_for


def sink(mode, **changes):
    q = dict(model=mode, guide=0, finish='grey', bowl=195, pipesWidth=200, pipesDepth=230,
             gap=10, offset=0, left=0, right=0, measured=True)
    spec = dict(kitchenModel='base-sink', recipe='sink', width=600, height=720, depth=510, thickness=18,
                sinkDrawer=SinkDrawer(**{**q, **changes}).model_dump(), front=dict(topProfile=True))
    boards, _, origin = from_spec(spec)
    boards['basket-face-1'] = (715-origin, 597, 'front')
    return dict(items=[dict(item_id='unit:'+key, module_type='blank', name=key, blank_axis=axis,
                            blank_length_mm=w, blank_width_mm=h, blank_thickness_mm=18 if axis=='front' else 16,
                            assistant_carcass=dict(group_id='unit',spec=spec))
                       for key,(w,h,axis) in boards.items()])


@pytest.mark.parametrize('mode,holes,fronts', [('strip',34,4), ('c',40,4), ('m',28,4)])
@pytest.mark.parametrize('length', [450,500])
def test_one_pair_of_slides_and_donor_machining(mode,holes,fronts,length):
    scene = sink(mode,guide=length)
    require_complete_executions(scene)
    face = scene['items'][-1]
    _, kits, _ = from_spec(face['assistant_carcass']['spec'])
    assert sum(sum(kit['holes'].values()) for kit in kits) == holes
    rows, _ = hardware_for(face)
    articles = Counter()
    for row in rows:
        articles[row['article'].split()[0]] += row['qty'] * (2 if row['unit']=='set' else 1)
    assert articles[f'750.{length}1S'] == 2
    assert sum(n for k,n in articles.items() if k.startswith('ZF7')) == fronts
    if mode=='strip':
        board = item_panels(scene['items'][0], {})[0]
        assert f'307 × {length-148} мм' in board['productionNote']
        assert board['length']==529 and board['width']==length-10
    else:
        assert all('productionNote' not in item_panels(i,{})[0] for i in scene['items'])


def test_sink_checks_and_missing_parts():
    with pytest.raises(ValueError,match='сифон|Сифон'):
        sink('m',offset=25)
    with pytest.raises(ValueError,match='мало места'):
        sink('strip',pipesDepth=351)
    with pytest.raises(ValueError,match='замеры'):
        require_complete_executions(sink('c',measured=False))
    scene = sink('m',offset=10)
    assert [b['blank_length_mm'] for b in scene['items'][:-1]] == [153,150,133,130]
    scene['items'].pop(1)
    with pytest.raises(ValueError,match='комплектность'):
        require_complete_executions(scene)
