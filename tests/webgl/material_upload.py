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
        assert page.evaluate('''async ()=>{const imgs=[...document.querySelectorAll("dialog img")];
            await Promise.all(imgs.map(i=>i.decode())); return imgs.length===2&&imgs.every(i=>i.naturalWidth>0)}''')
        page.locator('#close').click()
    page.set_viewport_size({'width':384,'height':843})
    page.locator('[data-key=sample]').click()
    assert page.evaluate('document.documentElement.scrollWidth')<=384
    assert not errors,errors[:5]
    print('PASS mobile and desktop filters, search, pagination, all six originals and comparison pictures')
    results=page.evaluate("""async dims=>{
      const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2');
      if(!gl)throw Error('Missing WebGL2');
      let n=0,failures=[];
      for(const [name,[width,height]] of Object.entries(dims)){
        const img=new Image();
        img.src='/account/planner/materials/'+name;
        const t=gl.createTexture();
        try {
          await img.decode();
          if(img.naturalWidth!==width||img.naturalHeight!==height)throw Error('Unexpected image dimensions '+img.naturalWidth+'x'+img.naturalHeight);
          gl.bindTexture(gl.TEXTURE_2D,t);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.SRGB8_ALPHA8,gl.RGBA,gl.UNSIGNED_BYTE,img);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
          gl.generateMipmap(gl.TEXTURE_2D);
          const e=gl.getError();if(e||gl.isContextLost())throw Error('GL '+e);
        }catch(e){failures.push([name,String(e)])}
        finally{gl.deleteTexture(t);img.removeAttribute('src')}
        if(++n%125===0)console.log('Uploaded',n,'textures, errors',failures.length);
      }
      gl.finish();
      return {n,failures};
    }""",dims)
    print('WEBGL',results['n'],'failures',len(results['failures']),results['failures'][:8])
    assert not errors and not results['failures'] and results['n']==len(dims)
    print('PASS all 872 images decode and upload to WebGL as sRGB textures with mipmaps')
    chrome.close()
