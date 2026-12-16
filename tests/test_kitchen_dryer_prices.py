from decimal import Decimal
import json

from backend.v2.assistant_model import WALL_DRYERS, LOWER_DRYERS, ASSETS
from backend.v2.wardrobe_estimate import ratebook, Lines, hardware_costs


def estimate(spec, keys):
    scene={'items':[
        dict(module_type='blank',item_id='qa:'+key,blank_axis='front' if key.endswith('-face') else 'horizontal',
             name=key,width=600,height=350,depth=18,blank_thickness_mm=18,
             assistant_carcass=dict(group_id='qa',spec=spec)) for key in keys]}
    lines=Lines()
    hardware_costs(scene,*ratebook(),lines)
    return lines.groups


def test_aks_kits_are_priced_per_article_only():
    sources=json.loads((ASSETS/'drying-rack-sources.json').read_text(encoding='utf-8'))
    assert set(sources)==set(WALL_DRYERS)|set(LOWER_DRYERS)
    for article,source in sources.items():
        product=ratebook()[1].get(article)
        if source.get('missing'):
            assert article not in LOWER_DRYERS and product is None
        else:
            assert product['price']>0 and product['pack']==1
            assert product['source']==source['source']
            assert (ASSETS/source['photo']).is_file()
    for article in ('38402','131231'):
        spec=dict(kitchenModel='wall-dryer',kitchenDryer={'article':article},width=850,depth=317,thickness=18)
        rows=estimate(spec,['top'])['hardware']
        row, = [v for v in rows.values() if v['article']==article]
        assert row['qty']==1
        if article=='38402':
            assert row['rate']==Decimal('59.27')
        else:
            assert row['rate']==Decimal('45.61') and '122342' in row['reference']
            assert 'АКС' in row['reference'] and row['reason'] is None
            assert row['article']=='131231' and 'OFFER_ID=147601' in row['source']


def test_two_lower_kits_include_guides_and_drilling_once_each():
    spec=dict(kitchenModel='base-drawer-unit',workshop={'drawers':2},depth=510,width=600,thickness=18,
              drawerBanks=[dict(kind='external',faces=[dict(dryer='90619'),dict(dryer='105172')])])
    groups=estimate(spec,['drawer-0-0-face','drawer-0-1-face'])
    rows=groups['hardware']
    assert set(rows)=={'90619:set','105172:set'}
    assert sum(r['rate']*r['qty'] for r in rows.values())==Decimal('610.28')
    assert groups['work']['drill:3:blind']['qty']==16
