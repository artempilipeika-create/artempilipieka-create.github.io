from uuid import uuid4

from backend.v2.project_timeline import patch, apply
from tests.stage03.test_api import settings, api, admin_user
from tests.test_wardrobe_estimate import panel
from tests.test_project_quotes import image_url
from tests.test_project_sales_workspace import rates
from backend.v2 import wardrobe_estimate_api


def test_nested_edits_and_reordering():
    old = {'room': {}, 'items': [{'item_id':'a', 'field':1}, {'item_id':'b'}, {'item_id':'c'}]}
    new = {'flag': None, 'items': [{'item_id':'c'}, {'item_id':'a', 'x':2}, {'item_id':'z'}]}
    assert apply(old, patch(old,new)) == new
    assert apply(new, patch(new,old)) == old
    assert patch(old,old)['items'] == {}


def test_timeline_restore_and_isolation(api, admin_user):
    create = lambda: api.post('/api/v2/3d-projects',json=dict(name='Копия',scene={'items':[panel()]})).json()
    project, other = create(), create()
    root = '/api/v2/3d-projects/'
    url, foreign = [root+p['project_id'] for p in (project,other)]
    snapshots = [project['scene']]
    for v in range(1, 26):
        edits = dict(name='Редакция '+str(v+1),version=v,request_id=str(uuid4()),
                     scene={'items':[dict(panel(),x=v+1)],'installationCents':v})
        response = api.patch(url,json=edits)
        assert response.status_code == 200,response.text
        snapshots.append(response.json()['scene'])
        if v == 25:
            assert api.patch(url,json=edits).json()['version']==26
    log = api.get(url+'/timeline').json()['items']
    assert [r['project_version'] for r in log]==list(range(26,0,-1))
    assert len(api.get(url+'/timeline?before=4').json()['items'])==3
    for v in [1,2,23,24,25,26]:
        key = log[-v]['version_id']
        path = '/version-view?version_id='+key
        assert api.get(url+path).json()['scene']==snapshots[v-1]
        assert api.get(foreign+path).status_code==404
    path = '/versions/'+log[-23]['version_id']+'/restore'
    body = dict(version=26,request_id=str(uuid4()))
    assert api.post(foreign+path,json=body).status_code==404
    assert api.post(url+path,json=body).json()['scene']==snapshots[22]
    assert api.post(url+path,json=body).json()['version']==27
    assert api.get(url+'/timeline').json()['items'][0]['project_version']==27
    assert api.get(url+'/versions').json()['items'][0]['kind']=='before_restore'


def test_three_offers_and_frozen_pdf(api, admin_user, monkeypatch):
    monkeypatch.setattr(wardrobe_estimate_api, 'rates_for_catalogue', lambda conn: rates())
    p = api.post('/api/v2/3d-projects',json=dict(name='Три комплектации',scene={'items':[panel()]})).json()
    url = '/api/v2/3d-projects/'+p['project_id']
    sales = url+'/sales'
    for i,slot in enumerate('ABC'):
        body = dict(revision=i,project_version=1,tier=['Эконом','Стандарт','Премиум'][i],
                    views=[image_url('red'),image_url('blue')])
        response = api.put(sales+'/variants/'+slot,json=body)
        assert response.status_code==200,response.text
    result = api.get(sales+'/compare').json()
    assert len(result['pairs'])==3 and set(result['variants'])==set('ABC')
    offer = api.post(sales+'/quotes',json={'variant':'C'})
    assert offer.status_code==201,offer.text
    client = api.get('/api/v2'+offer.json()['url']).json()
    assert client['variant_label']=='В · Премиум' and 'manager' not in client
    assert api.get(offer.json()['pdf_url']).content.startswith(b'%PDF')
    assert api.patch(url,json=dict(version=1,name=p['name'],scene={'items':[dict(panel(),x=40)]})).status_code==200
    assert api.put(sales+'/variants/C',json=dict(revision=3,project_version=2)).status_code==409
