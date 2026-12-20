"""Local-only coverage for the catalogue and its contact sheet. No real network requests."""
import json, os, sys
from pathlib import Path
from io import BytesIO

from PIL import Image
from fastapi import FastAPI
from fastapi.testclient import TestClient
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
from backend.v2.material_visuals import user_textures, manifest, bazis_swatches, exact_user_texture
from backend.v2.catalogue_model import safe_item
from backend.v2.cabinet_ui import router

origin='https://www.martinforest.by'
assets='/account/planner/materials/'
service=FastAPI()
service.include_router(router())
client=TestClient(service)
dims={}
rows=[]
def record(group,a,art,title,v):
    if a not in dims:
        r=client.get(assets+a)
        assert r.status_code==200,a
        with Image.open(BytesIO(r.content)) as im:dims[a]=im.size
    how=2 if v.get('map_to_surface')==False or v.get('visual_status')=='USER_PREVIEW' else 0 if v.get('texture_url') else 1
    rows.append([group,a,' '.join(art.split()),' '.join(title.split()),how,*dims[a],v.get('render_color',''),v.get('thickness',0)])
for k,v in user_textures()['variants'].items():
    raw={field:v[field] for field in ('article','name','material_id','thickness','length','width')}
    card=safe_item(dict(raw,kind='material',variant_id=k),'local')
    assert card['visual']==exact_user_texture(dict(v,variant_id=k)),v['article']
    record(0,v['asset'],v['article'],v['name'],v)
for key,v in manifest()['decors'].items():
    record(1,v['asset'],key,key,v)
for key,v in bazis_swatches().items():
    record(2,key,key,key,v)
assert len(dims)==872 and len(rows)==1900
print('PASS 1483 unmodified owner cards, 120 reference decors, 297 BAZIS swatches')
report=Path(__file__).with_name('material_map_report_template.html').read_text().replace('__ROWS__',json.dumps(rows,ensure_ascii=False).replace('<',r'\u003c'))
# Reuse local fixture images instead of storing captured browser screenshots in Git.
from base64 import b64encode
for asset in ('user-4c23ade7622e25eaee979f79.jpg','user-a0c04deee8ec916c3fd38525.jpg','user-4bee8fc831ca27665cfabb04.jpg'):
    report=report.replace('__PICTURE__','data:image/jpeg;base64,'+b64encode(client.get(assets+asset).content).decode(),1)
errors=[]
def local(route):
    req=route.request
    if req.url==origin+'/file':
        route.fulfill(status=200,content_type='text/html;charset=utf-8',body=report)
    elif req.url.startswith(origin+assets) and req.url.split('/')[-1] in dims:
        r=client.get(req.url[len(origin):])
        route.fulfill(status=r.status_code,content_type=r.headers['content-type'],body=r.content)
    else:
        errors.append(req.url[:100])
        route.abort()
with sync_playwright() as pw:
    chrome=pw.chromium.launch(executable_path=os.getenv('MF_QA_CHROME') or None,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=chrome.new_page(viewport={'width':1270,'height':930})
    page.route('**/*',local)
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('console',lambda msg:print(msg.text[:240]) if msg.type in ('error','log') else None)
    page.goto(origin+'/file')
    def count(n):assert page.evaluate('found.length')==n
    for w in [1240,384]:
        page.set_viewport_size({'width':w,'height':910})
        assert page.evaluate('document.documentElement.scrollWidth')<=w
        assert page.evaluate('''async ()=>{const imgs=[...document.querySelectorAll(".shots img")];
            await Promise.all(imgs.map(i=>i.decode())); return imgs.length===3&&imgs.every(i=>i.naturalWidth>0)}''')
        for i in [3,2,1]:
            page.locator(f'label[for=v{i}]').click()
            assert page.locator('.shots .view:visible').count()==1
            btn=page.locator('.shots button').nth(i-1)
            btn.click()
            assert page.locator('#zoom').is_visible()
            assert page.locator('#photo').get_attribute('alt')==btn.locator('img').get_attribute('alt')
            page.locator('#unzoom').click()
    print('PASS 3 independent view selectors, zoom and close at widths 1240 and 384')
    page.set_viewport_size({'width':1240,'height':910})
    for k,n in [('all',1483),('small',9),('sample',44),('map',1439),('all',1483)]:
        page.locator('[data-key='+k+']').click()
        count(n)
    page.locator('#src').select_option('all');count(1900)
    page.locator('#mode').select_option('small');count(46)
    page.locator('#mode').select_option('sample');count(46)
    page.locator('#mode').select_option('map');count(1854)
    page.locator('#clear').click()
    page.locator('#q').fill('H3157 ST12')
    count(1)
    page.locator('#q').fill('Дуб Вотан')
    assert page.evaluate('found.length')>0
    page.locator('#clear').click()
    page.locator('#next').click()
    assert page.evaluate('start')==24
    page.locator('#prev').click()
    assert page.evaluate('start')==0
    page.locator('[data-key=small]').click()
    assert page.locator('.compare').count()==3
    for btn in page.locator('.compare').all():
        btn.click()
        assert page.evaluate('''async ()=>{const imgs=[...document.querySelectorAll("#compare img")];
            await Promise.all(imgs.map(i=>i.decode())); return imgs.length===2&&imgs.every(i=>i.naturalWidth>0)}''')
        page.locator('#close').click()
    page.set_viewport_size({'width':384,'height':843})
    page.locator('[data-key=sample]').click()
    assert page.evaluate('document.documentElement.scrollWidth')<=384
    assert not errors,errors[:5]
    print('PASS mobile and desktop filters, search, pagination, all six originals and comparison pictures')
    chrome.close()
