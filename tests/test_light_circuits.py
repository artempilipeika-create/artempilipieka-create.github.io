from backend.v2.assistant_api import LightingEstimate
from backend.v2.wardrobe_lighting_kit import lighting_quote,project_lighting_kits

def test_independent_lighting():
    line=dict(label='Полка',system='aq-4x8',length=500)
    runs=[dict(line,circuit=c) for c in ('g1','g1','g2')]
    settings=dict(circuits=dict(g1=dict(control='wave',power=[80,2000,300],supply='82531'),g2=dict(control='external')))
    request=LightingEstimate.model_validate(dict(runs=runs,settings=settings))
    result=lighting_quote(**request.model_dump())
    assert len(result['groups'])==2 and result['groups'][0]['rated']==60
    assert result['groups'][1]['control'] is None
    assert len(lighting_quote([line]*3)['groups'])==1
    meta=dict(group_id='x',spec=dict(lightKit=settings,lighting=dict(top=runs)))
    items=[dict(item_id='x:top',assistant_carcass=meta,blank_length_mm=500,
                blank_machining=[dict(lightSystem=line['system'])]*3)]
    assert project_lighting_kits(items)['x:top']['groups']==result['groups']
