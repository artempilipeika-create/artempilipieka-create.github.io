import pytest
from pydantic import ValidationError
from backend.v2.three_d_api import Scene
from backend.v2.wardrobe_estimate import calculate
from backend.v2.constructor_cutlist import positioned_panels

BODY='71118e45-0ce3-534b-ad68-db1238304f18'
FRONT='389a2abc-c6e2-5214-a41b-60054320d0ff'


def cabinet(key='79B9555-f8077e', width=361, depth=770, face=FRONT):
    return dict(item_id='angle',module_type='blum_case',name='Угловой шкаф Blum',
                width=width,height=900,body_height=900,depth=depth,base='wall',base_height=0,
                elevation_mm=1100,x=0,z=0,rotation=90,drawers=0,shelves=[],layout='doors',
                handles='handleless',countertopEnabled=False,worktop_thickness=0,
                body_variant_id=BODY,front_variant_id=face,
                blum_case=dict(key=key,span=340,height=900,depth=640,side='right',shelf=True))


def test_replacement_recalculates_panels_drilling_purchases_and_totals():
    totals=[]
    for obj,door in [(cabinet(),374.5),(cabinet('79B3451-9ae28b',366,640),372),
                     (cabinet('79A4108.T-346800',360,988,None),None),
                     (cabinet('71B4500C-0b2a13',360,678,None),None)]:
        scene=Scene(items=[obj]).model_dump(mode='json',exclude_none=True)
        parts=[p for p,_ in positioned_panels(scene)]
        assert len(parts)==7 and [p['mark'] for p in parts]==['M1-%02d'%i for i in range(1,8)]
        assert sum('Трапеция' in part['productionNote'] for part in parts)==3
        assert parts[-1]['thickness']==(18 if door else 6)
        if door:
            assert parts[-1]['width']==door and parts[-1]['variant']==FRONT
        else:
            assert parts[-1]['glass']
        bill=calculate(scene)
        hw={r['article']:r for r in bill['groups']['hardware']['rows'] if r.get('article')}
        article=obj['blum_case']['key'].split('-')[0]
        assert hw[article]['qty']==3 and hw['73116']['qty']==16
        if article=='79B9555':
            assert hw['20646']['qty']==6
        if article=='71B4500C':
            assert hw['70T4568C-500SANI']['qty']==3
        totals.append(bill['total'])
    assert len(set(totals))==4


def test_cannot_send_changed_carcass_with_old_drilling_or_replace_thin_door_by_stock():
    for obj in [cabinet(width=362),cabinet('unknown'),cabinet('71B4500C-0b2a13',360,678),
                {**cabinet(),'elevation_mm':2300}]:
        with pytest.raises(ValidationError):
            Scene(items=[obj])
def test_supplier_can_price_each_angled_part_independently():
    import json
    from pathlib import Path
    from backend.v2.hardware_purchasing import hardware_catalogue
    from backend.v2.estimate_market import EstimateMarket
    folder=Path(__file__).parents[1]/'backend/v2/cabinet_assets/planner'
    records=json.loads((folder/'blum-angled.json').read_text('utf8'))
    catalogue=hardware_catalogue()
    for kit in records.values():
        for field in ('article','plate','wedge'):
            if kit.get(field):
                assert catalogue['hardware:pcs:'+kit[field]]['article']==kit[field]
    scene=Scene(items=[cabinet()]).model_dump(mode='json',exclude_none=True)
    prices={'hardware:pcs:79B9555':dict(amount='12',unit='pcs',currency='BYN')}
    bill=calculate(scene,market=EstimateMarket('BYN','BYN',prices,None))
    hinge=next(q for q in bill['groups']['hardware']['rows'] if q.get('article')=='79B9555')
    assert hinge['qty']==3 and hinge['amount']==36 and not hinge.get('reason')
