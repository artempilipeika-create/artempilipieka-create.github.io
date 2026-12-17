import json
from uuid import uuid4

from backend.v2.bazis_catalogue import PROFILE
from tests.stage03.test_api import admin_user, api, payload, post, publish, settings
from tests.stage03.support import master
from tests.test_wardrobe_estimate import panel


def test_bazis_publish_keeps_old_ids_and_prices_the_exact_decor(api, admin_user):
    namespace='test.bazis.'+uuid4().hex
    _, parent=publish(api,master(),namespace)
    original=api.get('/api/v2/catalogue/materials',params={'q':'621 PO','release':parent}).json()['items'][0]
    archived=api.get('/api/v2/catalogue/materials',params={'q':'621 PE','release':parent}).json()['items'][0]
    source={'currency':'BYN','source_date':'2026-12-07','cards':[
        {'bazis_id':1,'family':'board','article':'621 PO (18)','decor':'621 PO',
         'name':'ЛДСП BYSPAN 18 мм 621 PO','manufacturer':'BYSPAN','group':['ЛДСП','BYSPAN','18 мм'],
         'length':original['length'],'width':original['width'],'thickness':original['thickness'],
         'unit':'m2','amount':'16','classes':['M1']},
        {'bazis_id':2,'family':'edge','article':'129252','decor_matches':['621 PO'],
         'name':'Кромка ПВХ 621 PO','manufacturer':'CROMLEX','group':['ПВХ','CROMLEX'],
         'width':'22','thickness':'1','unit':'km','amount':'939.89','classes':['M2']},
        {'bazis_id':3,'family':'edge','article':'629252','decor_matches':['621 PE'],
         'name':'Кромка ПВХ 621 PE','manufacturer':'CROMLEX','group':['ПВХ','CROMLEX'],
         'width':'22','thickness':'1','unit':'m','amount':'0.5','classes':['M2']},
        {'bazis_id':4,'family':'countertop','article':'111/1 (38)','decor':'111/1',
         'name':'Столешница Кедр 38 мм 111/1','manufacturer':'КЕДР','group':['Столешницы','КЕДР','38 мм'],
         'length':'3050','width':'600','thickness':'38','unit':'m','amount':'113.11','classes':['M1']},
    ]}
    result=post(api,'/catalogue/imports',payload(json.dumps(source).encode(),'bazis-test.json',
                source_namespace=namespace,profile=PROFILE),status=201)
    assert result['report']['base_release']==parent
    assert result['report']['priced_by_family']=={'board':1,'countertop':1,'edge':2}
    assert original['variant_id'] not in result['report']['inactive']
    release=post(api,f"/catalogue/imports/{result['import_id']}/publish",{
        'reason':'Synthetic catalogue test','expected_active_release':parent,
    })['release_id']
    now=api.get('/api/v2/catalogue/materials',params={'q':'621PO'}).json()['items'][0]
    assert now['variant_id']==original['variant_id']
    assert now['name']=='ЛДСП BYSPAN 18 мм 621 PO'
    assert now['group']==['ЛДСП','BYSPAN','18 мм']
    assert 'bazis_price' not in now
    assert now['auto_edges']['1']['article']=='129252'
    assert set(now['auto_edges']['1'])=={'article','name','edge_id','width','thickness'}
    assert api.get(f"/api/v2/catalogue/materials/{now['variant_id']}").json()['auto_edges']==now['auto_edges']
    assert api.get('/api/v2/catalogue/materials',params={'q':'621 PE'}).json()['total']==0
    old=api.get(f"/api/v2/catalogue/materials/{archived['variant_id']}").json()
    assert old['catalogue_release']==parent
    quote=post(api,'/3d-estimates/preview',{'items':[
        {**panel(),'body_variant_id':now['variant_id'],'blank_edge_thickness_mm':1},
    ]})
    rows=quote['groups']['materials']['rows']
    assert any(row['article']=='621 PO (18)' and row['baseUnit']==16 for row in rows)
    assert any(row['article']=='129252' and row['baseUnit']==0.93989 for row in rows)
    assert not any(row['article']=='629252' for row in rows)
    worktops=api.get('/api/v2/catalogue/materials',params={'q':'Кедр','family':'countertop'}).json()
    assert worktops['catalogue_release']==release and worktops['items'][0]['length']=='3050'
    post(api,f'/catalogue/releases/{parent}/activate',{'reason':'Synthetic rollback check'})
    assert api.get('/api/v2/catalogue/releases').json()['active_release']==parent
