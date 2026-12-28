from contextlib import contextmanager
from copy import deepcopy
from io import BytesIO
from types import SimpleNamespace
from uuid import uuid4
import base64
import pytest
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from pypdf import PdfReader
from backend.v2 import kitchen_album, three_d_api as api
from backend.v2.album_elevation import elevation_sheets
from backend.v2.photo_prompt import PROMPT_LIMIT
from tests.test_kitchen_album import image


def kitchen(count=11):
    return {'albumSettings':{'order_number':'МФ-125'},'items':[
        dict(item_id=str(i),name=f'Нижний шкаф с ящиками {i+1}',module_type='base_cabinet',
             width=600,height=820,depth=510,x=i*600,z=0,rotation=0,worktop_thickness=38)
        for i in range(count)]}


def maximum_kitchen():
    # 100 assemblies, including 60 six-panel cabinets, use the whole 400-item scene.
    scene=kitchen(40)
    scene['room']={'width':7000,'depth':9000,'height':2700,'setup_complete':True}
    def position(i):
        return (i%10)*650-2925, (i//10)*800-3600
    for i,it in enumerate(scene['items']):
        it['x'],it['z']=position(i)
    for i in range(40,100):
        x,z=position(i)
        group_id=str(uuid4())
        name=f'Антресоль {i-39}'
        spec=dict(recipe='wall',width=600,height=400,depth=317,thickness=18,shelves=0,sections=1,back=True,
                  elevation=1600,shelfSetback=0,shelfGap=1,edgeThickness=1,edgePolicy='front',
                  kitchenModel='wall-loft',kitchenStandard=2,front={'swing':'left','offset':90},
                  joints={'top':'confirmat','bottom':'confirmat'})
        cabinet=dict(group_id=group_id,name=name,spec=spec,position=dict(x=x,z=z,elevation_mm=1600,rotation=0))
        for key,axis,length,width,thickness,dx,dz,bottom,edges,edge in (
            ('left','side',400,317,18,-291,0,1600,'1000',1),
            ('right','side',400,317,18,291,0,1600,'1000',1),
            ('bottom','horizontal',564,317,18,0,0,1600,'1000',1),
            ('top','horizontal',564,317,18,0,0,1982,'1000',1),
            ('back','back',596,396,3,0,-160,1602,'0000',1),
            ('door-left','front',397,597,18,0,167.5,1601.5,'1111',2),
        ):
            w,h,d={'side':(thickness,length,width),'horizontal':(length,thickness,width),
                   'back':(length,width,thickness),'front':(width,length,thickness)}[axis]
            scene['items'].append(dict(item_id=f'{group_id}:{key}',name=f'{name} · {key}',module_type='blank',
                width=w,height=h,depth=d,x=x+dx,z=z+dz,elevation_mm=bottom,base='wall',base_height=0,
                body_height=h,worktop_thickness=0,drawers=0,layout='doors',blank_axis=axis,blank_edge_code=edges,blank_edge_thickness_mm=edge,
                blank_length_mm=length,blank_width_mm=width,blank_thickness_mm=thickness,assistant_carcass=cabinet))
    return api.Scene.model_validate(scene).model_dump(mode='json',exclude_none=True)


@pytest.mark.parametrize('count',[11,12,13,16])
def test_full_module_list_fits_four_pages_without_losing_names_or_numbers(count):
    scene=kitchen(count);before=deepcopy(scene)
    pdf=PdfReader(BytesIO(kitchen_album.render('Кухня',scene,{},image())))
    assert len(pdf.pages)==4 and scene==before
    text=pdf.pages[3].extract_text()
    for i in range(count):assert f'{i+1}. Нижний шкаф с ящиками {i+1}' in text
    assert text.count('600 × 820 × 510 мм')==count
    assert 'Уточнит менеджер' in text and 'Для самостоятельной сборки' in text
    assert len(pdf.pages[0].images)==1 and len(pdf.pages[1].images)==0


def test_preflight_checks_saved_layout_and_pdf_retry_reuses_original_image(monkeypatch,tmp_path):
    pid=uuid4();row={'version':3,'name':'Кухня','scene':kitchen()};auth={'ok':True}
    class Connection:
        def execute(self,sql,params):
            if 'mf_personal_materials' in sql:
                # This owner has no private sheet overrides. Verify the PDF
                # preflight scopes its lookup to the same account and variants.
                assert 'owner_user_id' in sql and params[0]=='owner'
                assert 'variant_id=ANY' in sql and params[1]
                return SimpleNamespace(fetchall=lambda:[])
            if 'mf_3d_estimates' in sql:
                self.found = None
                return self
            assert 'owner_user_id' in sql
            self.found=row if params==(pid,'owner') else None;return self
        def fetchone(self):return self.found
    @contextmanager
    def transaction(_):yield Connection()
    def identity(*_):
        if not auth['ok']:raise HTTPException(401)
        return {'user_id':'owner','roles':{'client'},'account_status':'active'}
    monkeypatch.setattr(api,'transaction',transaction);monkeypatch.setattr(api,'identity',identity)
    monkeypatch.setattr(api,'require_design',lambda *a:None);monkeypatch.setattr(api.catalogue,'active',lambda *a:None)
    generate=api.sales_render.generate
    monkeypatch.setattr(api.sales_render,'generate',lambda *a,**kw:pytest.fail('No generation during preflight or PDF retry'))
    app=FastAPI();app.include_router(api.router(SimpleNamespace(storage_root=tmp_path)));client=TestClient(app)
    url=f'/api/v2/3d-projects/{pid}/sales-album/preflight'
    assert client.post(url,json={'version':3}).json()=={'ok':True}
    assert client.post(url,json={'version':2}).status_code==409
    assert client.post(url.replace(str(pid),str(uuid4())),json={'version':3}).status_code==404
    jpeg=image();encoded='data:image/jpeg;base64,'+base64.b64encode(jpeg).decode()
    for _ in range(2):
        response=client.post(f'/api/v2/3d-projects/{pid}/sales-album.pdf',json={
            'version':3,'layout':'client','hero_data_url':encoded,'photo':True})
        assert response.status_code==200,response.text
        pdf=PdfReader(BytesIO(response.content));assert len(pdf.pages)>=5
        assert 'Фурнитура в проекте' in pdf.pages[2].extract_text()
        assert pdf.pages[0].images[0].data==jpeg
    row['scene']=kitchen(35)
    assert client.post(url,json={'version':3}).json()=={'ok':True}
    response=client.post(f'/api/v2/3d-projects/{pid}/sales-album.pdf',json={
        'version':3,'layout':'client','hero_data_url':encoded,'photo':True})
    assert response.status_code==200,response.text
    pdf=PdfReader(BytesIO(response.content));assert len(pdf.pages)>4
    assert pdf.pages[0].images[0].data==jpeg
    assert sum(p.extract_text().count('600 × 820 × 510 мм') for p in pdf.pages if 'Состав кухни' in p.extract_text())==35
    response=client.post(url,json={'version':3,'elevation_geometry':[]})
    assert response.status_code==400
    assert 'Чертёж не соответствует' in response.json()['detail']['code']
    # A full scene can have more elevation views than fit on one page.
    row['scene']=maximum_kitchen()
    assert len(row['scene']['items'])==api.MAX_SCENE_ITEMS
    geometry=[{k:it[k] for k in ('item_id','width','height','depth')} | {'detail':'outline','shapes':[]} for it in row['scene']['items']]
    geometry[0]['shapes']=[dict(x=-290,y=40,w=580,h=620,role='appliance',label='ХОЛ.')]
    response=client.post(url,json={'version':3,'elevation_geometry':geometry})
    assert response.status_code==200,response.text
    assert response.json()=={'ok':True}
    calls=[]
    class Provider:
        def __init__(self,**kwargs): pass
        def __enter__(self): return self
        def __exit__(self,*args): pass
        def post(self,url,**kwargs):
            calls.append(kwargs)
            return SimpleNamespace(status_code=200,json=lambda:{'data':[{'b64_json':encoded.split(',')[1]}]})
    monkeypatch.setenv('MF_IMAGE_API_KEY','synthetic-test-key')
    monkeypatch.setattr(api.sales_render.httpx,'Client',Provider)
    monkeypatch.setattr(api.sales_render,'generate',generate)
    render_url=f'/api/v2/3d-projects/{pid}/sales-photo'
    render_payload={'version':3,'preview_data_url':encoded,'paid_confirmed':True,'render_style':'lived_in'}
    for _ in range(2):
        result=client.post(render_url,json={**render_payload,'request_id':str(uuid4())})
        assert result.status_code==200,result.text
        assert result.json()['state']=='ready',result.json()
    assert len(calls)==1 and len(calls[0]['data']['prompt'].encode('utf-8'))<=PROMPT_LIMIT
    assert client.get(render_url).json()==result.json()
    response=client.post(f'/api/v2/3d-projects/{pid}/sales-album.pdf',json={
        'version':3,'layout':'client','hero_data_url':result.json()['image_data_url'],'elevation_geometry':geometry})
    assert response.status_code==200,response.text
    pdf=PdfReader(BytesIO(response.content))
    assert pdf.pages[0].images[0].data==jpeg
    texts=[page.extract_text() for page in pdf.pages]
    sheets=elevation_sheets(row['scene']['items'])
    assert len(sheets)>1
    assert sum('Кухня. Вид спереди' in t for t in texts)==len(sheets)
    assert sum(t.count('600 × 820 × 510 мм') for t in texts if 'Состав кухни' in t)==40
    assert any('Антресоль 60' in t for t in texts)
    from tests.test_reeded_photo import saved_glass
    row['scene'] = saved_glass()
    row['scene']['albumSettings'] = {'hide_prices': True}
    response = client.post(url, json={'version':3, 'edition':'r05'})
    assert response.status_code == 200, response.text
    assert response.json()['reeded_glass'] == [{'name':'Стекло рифлёное бронза', 'count':1}]
    assert len(calls) == 1
    auth['ok']=False;assert client.post(url,json={'version':3}).status_code==401
