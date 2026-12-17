"""Cross-check saved wardrobe blanks, workshop operation counts and approved analogues."""
from copy import deepcopy

import pytest
from pydantic import ValidationError

from backend.v2 import wardrobe_estimate as estimate
from backend.v2.assistant_model import SpecialFront
from backend.v2.constructor_cutlist import item_panels
from backend.v2.estimate_drilling import drill_key
from backend.v2.execution_drafts import require_complete_executions
from backend.v2.three_d_api import Scene
from backend.v2.three_d_document import hardware_for
from tests.test_assistant import SPEC, generated_scene


def test_confirmed_wardrobe_drills_are_per_purchased_unit_and_scoped_to_blanks():
    # Keep FAME rail separate from its two purchased holders. Ignore metal bores.
    expected = [
        ([22631,59737], [(3,3)]),
        ([57974,112486,112490,113740,113741,113742], [(3,2)]),
        ([83332], [(25,1),(35,2)]), ([111049], [(35,2)]),
        ([112643,112644,112649,112650], [(3,4),(35,1)]),
        ([113403,113405,113408], [(3,2),(5,2),(35,1)]),
        ([113673,113674,113675,113748,113749,113750], []),
        ([113731,113732,113734], [(3,2),(-5,1)]),
        ([113736,113737,113738], [(-5,1)]),
        ([113901,114784,*range(113941,113954)], [(3,4)]),
        (range(115589,115599), [(3,8)]), (range(123793,123802), [(3,12)]),
    ]
    drilling = estimate.data_file('drilling')
    checked = set()
    for codes, pattern in expected:
        for code in codes:
            sku = str(code)
            row = dict(name='Узел',article=sku,qty=2)
            assert drill_key(dict(module_type='blank'), row, drilling)==sku
            assert [(h['diameter']*(-1 if h['kind']=='through' else 1),h['count']) for h in drilling[sku]]==pattern
            assert drill_key(dict(module_type='native'), row, drilling) is None
            checked.add(code)
    assert len(checked)==63


@pytest.mark.parametrize('sku,price',[
    ('115593',312.52),('115594',312.52),('123799',315.01),('123800',315.01),('123801',315.01),('112490',.56)])
def test_budget_reference_does_not_replace_original_or_change_native_models(sku, price):
    unit='pcs' if sku=='112490' else 'set'
    item=dict(module_type='blank', assistant_carcass={'group_id':'g','spec':SPEC})
    rate=estimate.wardrobe_reference(item,sku,unit)
    assert rate['price']==price and rate['reference'] and rate['source'].startswith('https://aks.by/')
    assert not estimate.wardrobe_reference(dict(item,module_type='native'),sku,unit)


def saved(spec):
    scene=Scene.model_validate(generated_scene(spec))
    return Scene.model_validate_json(scene.model_dump_json()).model_dump(mode='json')


@pytest.mark.parametrize('kind,material,depth,sku',[
    ('glass','glass',6,'71B4500C'), ('mirror','mirror',6,'71B4500C'),
    ('thin','mdf',12,'71B453T'), ('fold','chipboard',18,'79T8500')])
def test_production_doors_survive_real_assistant_and_scene_roundtrip(kind,material,depth,sku):
    special=dict(kind=kind,material=material,thickness=depth,production=True)
    if kind=='fold':
        special['returnWidth']=300
    setting=dict(article='71B3550',manual=True,special=special)
    spec=dict(SPEC,width=500,height=1400,shelves=2,sectionShelves=[2],
              front=dict(swing='left',offset=90,autoHinges=True,hinges={'door-left':setting}))
    scene=saved(spec)
    require_complete_executions(scene)
    leaf=next(i for i in scene['items'] if i['item_id'].endswith(':door-left'))
    assert leaf['depth']==depth
    rows,_=hardware_for(leaf)
    prices={r['article']:r['qty'] for r in rows}
    assert prices[sku]==prices['175H3100']==(4 if kind=='fold' else 3)
    if kind=='fold':
        other=next(i for i in scene['items'] if i['item_id'].endswith(':fold-return-door-left'))
        assert other['depth']==300 and prices['173L6100']==4
        other['x']+=10
        with pytest.raises(ValueError,match='привязку'):
            require_complete_executions(scene)
    else:
        raw,=item_panels(leaf, {})
        assert raw['edges']==[] and raw['glass']==(kind!='thin')
        assert leaf['blank_front_material']==material
        bad=deepcopy(leaf)
        bad['blank_edge_code']='1111'
        with pytest.raises(ValidationError):
            Scene.model_validate({'items':[bad]})
    with pytest.raises(ValidationError):
        SpecialFront.model_validate(dict(special,thickness=15))


@pytest.mark.parametrize('opening,count',[('swing',3),('swing',4),('lift',3),('lift',4)])
def test_upper_door_bom_and_drilling(opening,count):
    upper=dict(height=400,divider=False,side='left',opening=opening,leaves=count,
               push=dict(article='72255',mount='auto',support='auto',heightMm=1050))
    scene=saved(dict(SPEC,width=440*count+1,height=1450,shelves=1,sectionShelves=[1],surround=dict(upper=upper)))
    require_complete_executions(scene)
    doors=[i for i in scene['items'] if ':mezz-door-' in i['item_id']]
    assert len(doors)==count
    for door in doors:
        parts,_=hardware_for(door)
        assert door['blank_edge_thickness_mm']==1
        qty={r['article']:r['qty'] for r in parts}
        inner=opening=='swing' and 'door-1-' in door['item_id'] or opening=='swing' and 'door-2-' in door['item_id']
        assert qty['112708' if inner else '112706']==2 and qty['72255']==1
        if opening=='lift':
            assert sum(q for a,q in qty.items() if a not in ['112706','72255'])==1
