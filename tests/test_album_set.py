from decimal import Decimal
from io import BytesIO

from PIL import Image
from pypdf import PdfReader

from backend.v2 import album_r05, album_xray, kitchen_album, production_drawing_pack
from backend.v2.production_drawing_geometry import Frame, ModuleView, prism
from tests.test_assembly_workshop import workshop_scene


def test_clear_openings_in_rotated_cabinet():
    frame=Frame((1200,100,-820),90)
    view=ModuleView({'name':'Шкаф','mark':'M1'},'tall',frame)
    for x,y,w,h in [(9,1000,18,2000),(791,1000,18,2000),(400,9,764,18),
                    (400,1991,764,18),(400,725,764,18)]:
        view.solids.append(prism({},'body',(x,y,0),(w,h,500),frame,(0,1,2)))
    assert album_xray.module_extent(view)==(800,2000,500)
    assert album_xray.openings(view)==[(18,18,782,716),(18,734,782,1982)]


def test_order_rounds_only_verified_packs(monkeypatch):
    monkeypatch.setattr(album_r05,'stock_book',lambda:{'54':{'pack':20,'unit':'шт'}})
    data={'article':'54','qty':58,'unit':'шт.','name':'Крепёж','unitPrice':.108,'amount':6.26}
    row=album_r05.stock_line(data)
    assert row['buy']=='3 × 20 шт.' and row['total']==Decimal('6.48')
    assert album_r05.stock_line({**data,'unit':'м'})['total'] is None
    assert album_r05.stock_line({**data,'amount':None})['total'] is None
    assert data['qty']==58


def test_project_produces_four_independent_a3_documents():
    scene=workshop_scene()
    scene['albumSettings']={'order_number':'MF-742'}
    stream=BytesIO()
    Image.new('RGB',(800,600),'#eef3ee').save(stream,'JPEG')
    name='Три секции'
    materials={'demo-board':'Белая плита'}
    info=kitchen_album.price_summary(None)
    quote=dict(currency='BYN',date='2026-12-17',complete=True,groups={
        'hardware':dict(rows=[dict(name='Уголок',article='ABC',unit='шт.',qty=2,unitPrice=1.5,amount=3)]),
        'materials':dict(rows=[dict(name='ЛДСП',unit='м²',qty=3,unitPrice=12,amount=36)])})
    customer=album_r05.client(name,scene,materials,{},stream.getvalue(),False,None,None,info,'Мастерская',5)
    reader=PdfReader(BytesIO(customer))
    assert len(reader.pages)==info['pages']==5
    assert len(reader.outline)==5
    assert 'MF-742' in reader.pages[0].extract_text()
    assert 'M1' in reader.pages[1].extract_text()
    assert 'Прозрачные' in reader.pages[2].extract_text()
    assert 'Стоимость проекта' in reader.pages[4].extract_text()
    purchase=PdfReader(BytesIO(album_r05.purchase(name,scene,materials,{},quote,'Мастерская',5)))
    assert 'order_0' in purchase.get_fields()
    assert '39,00' in purchase.pages[-1].extract_text()
    for book,term in [('assembly','Монтаж и приёмка'),('xray','Прозрачные виды')]:
        contents=production_drawing_pack.render(name,scene,materials,book=book,version=5)
        document=PdfReader(BytesIO(contents))
        if book=='assembly':
            assert 'Очередность сборки' in document.pages[0].extract_text()
            assert len(document.pages[0]['/Annots'])>=3
        assert len(document.pages)==len(document.outline)
        assert any(term in page.extract_text() for page in document.pages)
        assert all(abs(float(p.mediabox.width)-1190.55)<.1 for p in document.pages)



def test_saved_project_album_routes_enforce_version_and_access(monkeypatch, tmp_path):
    import base64
    from contextlib import nullcontext
    from types import SimpleNamespace
    from uuid import uuid4

    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from backend.v2 import three_d_api as api
    from tests.test_kitchen_album import image

    pid=uuid4()
    scene=workshop_scene()
    scene['items']=scene['items'][:1]
    row={'version':6,'name':'Кухня','scene':scene}
    account={'user_id':'owner','roles':{'client'},'account_status':'active'}
    class Database:
        def execute(self,sql,params):
            result=row if 'owner_user_id' in sql and params==(pid,'owner') else None
            return SimpleNamespace(fetchone=lambda:result)
    monkeypatch.setattr(api,'transaction',lambda _:nullcontext(Database()))
    monkeypatch.setattr(api,'identity',lambda *_:account)
    monkeypatch.setattr(api,'require_design',lambda *_:None)
    monkeypatch.setattr(api,'activity_note',lambda *_:None)
    monkeypatch.setattr(api.catalogue,'active',lambda *_:None)
    monkeypatch.setattr(api.catalogue,'material_snapshots',lambda *a,**kw:{})
    monkeypatch.setattr(api,'can_export_assembly',lambda _,user:user.get('drawings',False))
    monkeypatch.setattr(api.wardrobe_estimate_api,'issued_album_price',lambda *a:None)
    app=FastAPI()
    app.include_router(api.router(SimpleNamespace(storage_root=tmp_path)))
    client=TestClient(app)
    prefix=f'/api/v2/3d-projects/{pid}/'
    for book in ['assembly-book','xray-2d']:
        assert client.get(prefix+book+'.pdf?version=6').status_code==403
    assert client.get(prefix+'purchase.pdf?version=5').status_code==409
    assert client.get(prefix.replace(str(pid),str(uuid4()))+'purchase.pdf?version=6').status_code==404
    post={'version':6,'edition':'r05'}
    assert client.post(prefix+'sales-album/preflight',json=post).status_code==200
    post.update(layout='client',hero_data_url='data:image/jpeg;base64,'+base64.b64encode(image()).decode(),photo=False)
    response=client.post(prefix+'sales-album.pdf',json=post)
    assert response.status_code==200 and len(PdfReader(BytesIO(response.content)).pages)==5
    for book in ['purchase','assembly-book','xray-2d']:
        account['drawings']=book!='purchase'
        url=prefix+book+'.pdf'
        assert client.get(url+'?version=5').status_code==409
        response=client.get(url+'?version=6')
        assert response.status_code==200 and response.headers['content-type']=='application/pdf'
        assert response.content.startswith(b'%PDF')

    from zipfile import ZipFile
    archive=client.get(prefix+'drawing-package.zip?version=6')
    assert archive.status_code==200
    with ZipFile(BytesIO(archive.content)) as bundle:
        assert len(bundle.namelist())==3
        for filename,term in zip(bundle.namelist(),['Прозрачные виды','Монтаж и приёмка','Карта обработок']):
            doc=PdfReader(BytesIO(bundle.read(filename)))
            assert any(term in page.extract_text() for page in doc.pages)
