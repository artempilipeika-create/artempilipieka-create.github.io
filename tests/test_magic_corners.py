"""An AKS corner is one purchased kit per cabinet, independent of handedness."""
import json
from pathlib import Path

import pytest
from pydantic import ValidationError

from backend.v2.assistant_model import CarcassDesign
from backend.v2.customer_hardware import module_rows
from backend.v2.sales_hardware import ledger
from backend.v2.three_d_document import hardware_for

DATA = Path(__file__).parents[1] / 'backend/v2/estimate_data'


def corner(article, swing):
    door = 'door-' + swing
    return dict(kitchenModel='base-corner', kitchenStandard=6, recipe='base',
                workshop=dict(blind=600, sink=False, cornerFinish='edge', magicCorner=article,
                              cornerLayout='auto', blindMode='auto', edgeDepth=50, pull='79080'),
                width=1068, height=720, depth=530, thickness=18, shelves=0, sections=1, sectionShelves=[0],
                clearLayout=True, back=True, elevation=0, shelfSetback=66, shelfGap=1, edgeThickness=1,
                edgePolicy='front', joints=dict(top='confirmat', bottom='confirmat'), bottomFit='overlay',
                feet=dict(layout='width', article='86502', front=75, rear=50),
                kitchenWorktop=dict(depth=600, rearGap=50, fixedRear=True),
                front=dict(swing=swing, offset=90, autoHinges=True, hinges={door: dict(article='18845')},
                           handles={door: dict(article='79080', edge='left' if swing=='right' else 'right',
                                               **{'from': 'end'}, offset=50, inset=50)}))


@pytest.mark.parametrize('article,swing', [('114073','right'), ('112515','left')])
def test_magic_purchase_and_pilots(article, swing):
    spec = corner(article, swing)
    assert CarcassDesign.model_validate(spec).workshop.magicCorner == article
    parts = [dict(item_id='cabinet:'+key, module_type='blank', blank_axis=axis, width=1068, height=18,
                  depth=530, assistant_carcass=dict(group_id='cabinet', spec=spec))
             for key, axis in [('bottom','horizontal'), ('left','side'), ('right','side')]]
    rows = [r for p in parts for r in hardware_for(p)[0] if r['article']==article]
    assert [r['qty'] for r in rows] == [1]
    assert [r['qty'] for r in ledger({'items':parts})[0] if r['article']==article] == [1]
    assert len([r for r in module_rows(parts) if r['article']==article]) == 1
    assert json.loads((DATA/'hardware.json').read_text('utf8'))[article]['price'] > 0
    assert json.loads((DATA/'drilling.json').read_text('utf8'))[article] == [dict(diameter=3, kind='blind', count=4)]


@pytest.mark.parametrize('article,opening', [('18845',452), ('79B9550',453)])
def test_icon_left_keeps_cup_clear(article, opening):
    spec = corner('112515','right')
    spec['front']['hinges']['door-right']['article'] = article
    spec['width'] = 618 + opening
    assert CarcassDesign.model_validate(spec).workshop.magicCorner == '112515'
    spec['width'] -= 1
    with pytest.raises(ValidationError):
        CarcassDesign.model_validate(spec)


@pytest.mark.parametrize('change', [dict(depth=529),dict(width=1067),dict(height=685),
                                    dict(shelves=1,sectionShelves=[1]),dict(sink=True),dict(magicCorner='999999')])
def test_corner_rejects_bad_clearance_or_conflict(change):
    spec = corner('114073','right')
    (spec['workshop'] if set(change)&{'sink','magicCorner'} else spec).update(change)
    with pytest.raises(ValidationError):
        CarcassDesign.model_validate(spec)
