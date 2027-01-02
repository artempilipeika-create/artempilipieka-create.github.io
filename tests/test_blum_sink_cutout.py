import pytest

from backend.v2.constructor_cutlist import item_panels
from backend.v2.execution_drafts import require_complete_executions
from backend.v2.sink_drawers import TANDEM, from_spec
from backend.v2.three_d_document import hardware_for


def project(kit, width=600):
    q = dict(model=kit['kind'], guide=kit['length'], finish=kit['finish'], bowl=180, pipesWidth=170,
             pipesDepth=230, gap=10, offset=0, left=0, right=0, measured=True)
    spec = dict(kitchenModel='base-sink', recipe='sink', width=width, height=760, depth=510, thickness=18,
                sinkDrawer=q, front=dict(topProfile=True))
    boards, _, origin = from_spec(spec)
    boards['basket-face-1'] = (755-origin, width-3, 'front')
    return dict(items=[dict(item_id='unit:'+key, module_type='blank', name=key, blank_axis=axis,
                blank_length_mm=w, blank_width_mm=h, blank_thickness_mm=18 if axis=='front' else kit['stock'],
                assistant_carcass=dict(group_id='unit',spec=spec)) for key,(w,h,axis) in boards.items()])


@pytest.mark.parametrize('code', TANDEM)
def test_u_cut_matches_bazis_and_correct_handed_parts(code):
    kit = TANDEM[code]
    for width in (600,900):
        if width==900 and kit['gap']:
            with pytest.raises(ValueError,match='синхронизац'):
                project(kit, width)
            continue
        scene = project(kit, width)
        require_complete_executions(scene)
        board = item_panels(scene['items'][0], {})[0]
        depth = kit['length']-8-kit['stock']
        assert board['length']==width-111 and board['width']==depth
        assert f'{289 if width==600 else 439} × {depth-140} мм' in board['productionNote']
        assert '140 мм' in board['productionNote']
        left,right,bridge = scene['items'][1:4]
        assert bridge['blank_length_mm'] == (301 if width==600 else 451)
        assert left['blank_length_mm'] + right['blank_length_mm'] + bridge['blank_length_mm'] == width-36-87
        rows,_ = hardware_for(scene['items'][-1])
        assert sum(r['qty'] for r in rows if r['article'].startswith(kit['article']))==1
        assert sum(r['qty'] for r in rows if r['article'].startswith('ZSF.39A2'))==4
        assert not any(r['article'].split()[0] in ('Z30C000S','Z30D000S') for r in rows if r['article'])
        scene['items'][0]['blank_length_mm']-=1
        with pytest.raises(ValueError):
            require_complete_executions(scene)
