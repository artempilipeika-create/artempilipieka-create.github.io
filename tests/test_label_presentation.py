"""The two public links have distinct capabilities and survive old print runs."""
import hashlib
from io import BytesIO
from uuid import UUID

from pypdf import PdfReader

from backend.v2 import label_scene
from backend.v2.db import transaction
from tests.stage03.test_api import api, admin_user, settings, login
from tests.test_constructor_orders import create_client
from tests.test_workshop_labels import URL, HEADERS, sample, library


def test_catalogue_and_render_boundaries():
    a=label_scene.surface('ЛДСП EGGER H3170 ST12',18)
    assert a['image'].endswith('egger-h3170-st12.jpg') and a['source']=='sample'
    assert label_scene.surface('ЛДСП BYSPAN H3170 ST12',18).get('image') is None
    assert label_scene.surface('ЛДСП EGGER H3170 ST12\rH3170 ST9',18).get('image') is None
    assert label_scene.surface('ЛДСП EGGER H3170 ST9',18).get('image') is None
    assert label_scene.surface('Мрамор\rF243 ST76',38)['source']=='texture'
    assert label_scene.surface('Unknown c:\\secret\\notes',18)['source']=='missing'
    assert label_scene.surface('ЛМДФ EGGER 18мм Дуб Каселла натуральный 18 мм H1385 ST40\rH1385  ST40',18)['source']=='texture'


def test_customer_view_qr_owner_and_sheets(api,admin_user,settings,monkeypatch):
    monkeypatch.setenv('MF_B3D_OWNER_SHA256',hashlib.sha256(admin_user['email'].encode()).hexdigest())
    monkeypatch.setenv('MF_B3D_STATION_SHA256','d'*64)
    monkeypatch.delenv('MF_B3D_STORAGE',raising=False)
    res=api.post(URL,content=library(sample(separate=True)),headers=HEADERS)
    assert res.status_code==201
    rid=res.json()['release_id']
    private=URL+'/'+rid
    item=api.get(private).json()
    qr=item['parts'][1]['token']
    def fetch(path,key):
        return api.post(URL+'/'+path,json={'token':key})
    assert not item['review_key']
    assert fetch('model',qr).status_code==404
    assert len(api.get(private+'/model').json()['parts'])==3
    key=api.post(private+'/review',json={}).json()['review_key']
    assert len(key)==32 and key==api.post(private+'/review',json={}).json()['review_key']
    assert api.get(private+'/print').json()['state']=='inactive'
    assert fetch('review',key).status_code==200
    assert fetch('scan',qr).status_code==404
    assert api.post(private+'/publish',json={}).status_code==200
    for kind in ('assembly','xray'):
        response=api.get(private+'/sheets/'+kind)
        sheets=PdfReader(BytesIO(response.content))
        assert len(sheets.pages)>=3
        assert 'М8' in sheets.pages[-1].extract_text()
    with transaction(settings) as conn:
        conn.execute('UPDATE mf_label_releases SET view_extras=NULL WHERE release_id=%s',(UUID(rid),))
    api.cookies.clear()
    assert api.get(private+'/model').status_code==api.post(private+'/review',json={}).status_code==401
    assert api.get(private+'/sheets/xray').status_code==401
    assert api.delete(private+'/review').status_code==401
    customer=fetch('review',key)
    assert customer.status_code==200 and customer.headers['cache-control']=='no-store'
    assert not customer.json()['incomplete'] and len(customer.json()['parts'])==3
    for p in customer.json()['parts']:
        assert set(p)-{'drawer'}=={'dim','matrix','rings','front','surface','grain'}
        if 'drawer' in p:
            assert p['drawer'] is True
    for value in ('private','other-cabinet','holes','token','pos"',rid,qr,'"raw"','release_id'):
        assert value not in customer.text
    scene=fetch('model',qr).json()
    assert [p.get('selected',False) for p in scene['parts']]==[False,True,False]
    assert len(fetch('scan',qr).json()['parts'])==2
    assert fetch('scan',key).status_code==fetch('review',qr).status_code==422
    assert fetch('model','0'*22).status_code==404
    assert fetch('review','0'*32).status_code==404
    for kind in ('assembly','xray'):
        response=fetch('sheets/'+kind,qr)
        assert response.status_code==200
        pdf=PdfReader(BytesIO(response.content))
        assert len(pdf.pages)==(2 if kind=='assembly' else 1)
        if kind=='assembly':
            instructions=pdf.pages[1].extract_text()
            assert 'Ручная присадка' in instructions and 'Ø5' in instructions
            assert '121' in instructions and 'М8' not in instructions
            assert 'private' not in instructions and 'Присадка фасадов' not in instructions
        page=pdf.pages[0]
        assert int(page.mediabox.width)==1190
        text=page.extract_text()
        assert 'М7' in text and 'М8' not in text and 'private' not in text and '121' in text
        assert fetch('sheets/'+kind,key).status_code==422
    _,client=create_client(settings,admin_user['user_id'])
    login(api,client)
    assert api.post(private+'/review',json={}).status_code==403
    assert api.get(private+'/model').status_code==403
    assert api.delete(private+'/review').status_code==403
    login(api,admin_user['email'])
    assert api.delete(private+'/review').status_code==204
    assert fetch('review',key).status_code==404 and fetch('model',qr).status_code==200
    fresh=api.post(private+'/review',json={}).json()['review_key']
    assert fresh!=key and fetch('review',key).status_code==404
    assert api.delete(private).status_code==204
    assert fetch('review',fresh).status_code==404 and fetch('model',qr).status_code==404
    assert fetch('sheets/assembly',qr).status_code==404
    assert api.post(private+'/review',json={}).status_code==404
