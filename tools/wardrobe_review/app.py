"""Isolated QA deployment. The real planner with private disposable browser projects.

Never load serve, app, a live database, mail, order or identity providers here.
Only visual assets, the wardrobe calculation and local file generation are exposed.
"""
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4, UUID
import json
import os
import secrets
import sqlite3
import subprocess
import time

from fastapi import FastAPI, Request, HTTPException, Response
from fastapi.responses import RedirectResponse, PlainTextResponse

from tools.wardrobe_review import b3d
from backend.v2 import cabinet_ui, presentation_ui, constructor_cutlist, three_d_document
from backend.v2.three_d_api import Create, Update, Scene, SpecificationRender, _preview_png, _module_previews
from backend.v2.wardrobe_estimate import calculate, customer_totals, project_prices
from backend.v2.kitchen_worktop import WORKTOP_ID, catalogue_worktop
from backend.v2.catalogue_model import safe_item
from backend.v2.material_visuals import user_textures
from backend.v2.assistant_api import LightingEstimate
from backend.v2.wardrobe_lighting_kit import lighting_quote

if any(os.getenv(x) for x in ('DATABASE_URL','MF_DATABASE_URL','MF_TEST_DATABASE_URL')):
    raise RuntimeError('Preview cannot run with a database connection.')
LINK = os.environ['MF_REVIEW_LINK']
if len(LINK)<32:
    raise RuntimeError('Preview requires a private review URL.')
VERSION = os.getenv('RAILWAY_GIT_COMMIT_SHA') or os.getenv('QA_BUILD_SHA','wardrobe-mf60-qa')
ROOT = Path(__file__).resolve().parents[2]
CASES = {
    'board-open': ('Глухие · открытый цоколь', []),
    'board-covered': ('Глухие · закрытый цоколь', ['--covered']),
    'glass-open': ('MF 60 · открытый цоколь', ['--glass']),
    'glass-covered': ('MF 60 · закрытый цоколь', ['--glass','--covered']),
}
SEEDS = {key:Scene.model_validate_json(subprocess.check_output(
    ['node','tools/wardrobe_review/seed.mjs',*argv],cwd=ROOT)).model_dump_json(exclude_unset=True)
    for key,(_,argv) in CASES.items()}
DB = '/tmp/wardrobe-flutes-qa.sqlite'
TTL = 14*86400
COOKIE = 'mf_flutes_review'
app = FastAPI(docs_url=None,redoc_url=None,openapi_url=None)

def connect():
    db=sqlite3.connect(DB,timeout=10)
    db.row_factory=sqlite3.Row
    return db

with connect() as db:
    db.executescript('''
    CREATE TABLE IF NOT EXISTS visitors(sid TEXT PRIMARY KEY, uid TEXT, touched INTEGER);
    CREATE TABLE IF NOT EXISTS projects(owner TEXT, project_id TEXT PRIMARY KEY,
       name TEXT, scene TEXT, version INTEGER, updated_at TEXT, request_id TEXT);
    CREATE INDEX IF NOT EXISTS by_owner ON projects(owner,updated_at);
    ''')

def now():
    return datetime.now(timezone.utc).isoformat()

def new_project(db,sid,name,scene,receipt=''):
    if db.execute('SELECT count(*) FROM projects WHERE owner=?',(sid,)).fetchone()[0]>=30:
        raise HTTPException(422,'В тестовом профиле можно хранить до 30 проектов.')
    pid=str(uuid4())
    db.execute('INSERT INTO projects VALUES(?,?,?,?,1,?,?)',(sid,pid,name,scene,now(),receipt))
    return pid

def fail(status,detail):
    return HTTPException(status,dict(code=detail))

@app.middleware('http')
async def guard(req:Request,call_next):
    path=req.url.path
    if path==b3d.WORKER:
        if req.method!='POST' or not b3d.authorized(req):
            return Response(status_code=404)
        length=req.headers.get('content-length','')
        if not length.isdigit() or int(length)>46*1024**2:
            return Response(status_code=413)
        return await call_next(req)
    if path=='/health':
        return Response(json.dumps(dict(code=VERSION,deployment=os.getenv('RAILWAY_DEPLOYMENT_ID'))),
                        media_type='application/json',headers={'Cache-Control':'no-store'})
    if path=='/robots.txt':
        return PlainTextResponse("User-agent: *\nDisallow: /\n")
    token=req.cookies.get(COOKIE,'')
    person=None
    if token and len(token)<100:
        with connect() as db:
            person=db.execute('SELECT uid FROM visitors WHERE sid=? AND touched>?',
                              (token,int(time.time())-TTL)).fetchone()
    if path.startswith('/review/') and secrets.compare_digest(path[8:].encode(),LINK.encode()):
        with connect() as db:
            db.execute('DELETE FROM visitors WHERE touched<?',(int(time.time())-TTL,))
            db.execute('DELETE FROM projects WHERE owner NOT IN (SELECT sid FROM visitors)')
            if not person:
                token=secrets.token_urlsafe(32)
                db.execute('INSERT INTO visitors VALUES(?,?,?)',(token,str(uuid4()),int(time.time())))
            db.execute('UPDATE visitors SET touched=? WHERE sid=?',(int(time.time()),token))
            key=req.query_params.get('case','glass-covered')
            if key not in CASES:
                return PlainTextResponse('Нет такого варианта.',status_code=404)
            name=CASES[key][0]
            record=db.execute('SELECT project_id FROM projects WHERE owner=? AND name=? ORDER BY updated_at DESC LIMIT 1',(token,name)).fetchone()
            pid=record[0] if record else new_project(db,token,name,SEEDS[key])
        resp=RedirectResponse('/constructor?project='+pid,303)
        resp.set_cookie(COOKIE,token,max_age=TTL,secure=req.url.hostname not in ('127.0.0.1','localhost'),
                        httponly=True,samesite='lax',path='/')
    elif not person:
        return PlainTextResponse('Используйте ссылку на тестовый конструктор Martin Forest.',status_code=404)
    elif req.method not in ('GET','HEAD') and req.headers.get('sec-fetch-site','same-origin')!='same-origin':
        return Response(status_code=403)
    elif req.headers.get('content-length','0').isdigit() and int(req.headers.get('content-length','0'))>16000000:
        return Response(status_code=413)
    else:
        req.state.sid=token
        req.state.uid=person['uid']
        resp=await call_next(req)
    resp.headers['X-Robots-Tag']='noindex, nofollow'
    resp.headers['Referrer-Policy']='no-referrer'
    resp.headers['Cache-Control']='private, no-store' if path.startswith(('/api','/review','/constructor')) else 'private, max-age=3600'
    return resp

@app.get('/')
@app.get('/account/')
@app.get('/account')
def home():
    return RedirectResponse('/constructor')

@app.get('/api/v2/auth/me')
def profile(request:Request):
    return dict(user_id=request.state.uid,account_status='active',email_verified=True,
                language='ru',roles=['manager'],capabilities=dict(draft_create=True,constructor_edit=True,
                constructor_bazis_preview=True,constructor_bazis_export=True,constructor_excel_export=True,
                constructor_b3d=True,constructor_b3d_scene=True,constructor_mf60_review=True,commercial_cut=False))

@app.post('/api/v2/activity/{path:path}')
def activity(path:str):
    return Response(status_code=204)

@app.get('/api/v2/3d-assistant/status')
def assistant_status():
    return dict(available=False,remaining=0)

@app.post('/api/v2/3d-assistant/lighting-estimate')
def light(body:LightingEstimate):
    return lighting_quote([run.model_dump() for run in body.runs],body.settings.model_dump())

materials={}
for sheet in json.loads((ROOT/'backend/v2/estimate_data/materials.json').read_text(encoding='utf-8'))['sheets']:
    for variant in sheet.get('variantIds',[]):
        article=' '.join(str(sheet.get(field) or '') for field in ('code','texture')).strip()
        item=dict(variant_id=variant,kind='material',name=sheet['name'],
                  manufacturer=sheet.get('brand'),article=article,thickness=sheet['thickness'])
        record=user_textures()['variants'].get(variant)
        if record and record['name'].split()==item['name'].split() and record['thickness']==item['thickness']:
            item.update({k:record[k] for k in ('article','material_id','length','width')})
        materials[variant]=safe_item(item,None)
for key,name in [('df751abe-1905-48be-8f81-680d26665f09','ЛДСП EGGER W960 SM'),
                 ('12d85c71-c083-4e31-b860-e3cd972c5189','ЛДСП Серый')]:
    materials.setdefault(key,dict(variant_id=key,kind='material',name=name,thickness=16))
materials[str(WORKTOP_ID)]=catalogue_worktop()
labels={key:value['name'] for key,value in materials.items()}

@app.get('/api/v2/catalogue/materials')
def search(q:str='',thickness:float|None=None,limit:int=50):
    hits=[m for m in materials.values() if (not thickness or m['thickness']==thickness)
          and all(word in m['name'].lower() for word in q.lower().split())]
    return dict(items=hits[:min(100,max(1,limit))])

@app.get('/api/v2/catalogue/materials/{variant}')
def material(variant:str):
    if variant not in materials:raise fail(404,'Материал отсутствует в тестовом каталоге.')
    return materials[variant]

BASE='/api/v2/3d-projects'

def owned(db,sid,pid):
    row=db.execute('SELECT * FROM projects WHERE owner=? AND project_id=?',(sid,str(pid))).fetchone()
    if not row:raise fail(404,'Тестовый проект не найден.')
    return row

def expose(row):
    return dict(project_id=row['project_id'],name=row['name'],version=row['version'],
                updated_at=row['updated_at'],scene=json.loads(row['scene']))

@app.get(BASE)
def projects(request:Request):
    with connect() as db:
        return dict(items=[dict(r) for r in db.execute(
           'SELECT project_id,name,version,updated_at FROM projects WHERE owner=? ORDER BY updated_at DESC',
           (request.state.sid,))])

@app.get(BASE+'/{pid}')
def read(pid:UUID,request:Request):
    with connect() as db:return expose(owned(db,request.state.sid,pid))

@app.post(BASE,status_code=201)
def create(body:Create,request:Request):
    sid=request.state.sid
    with connect() as db:
        if body.request_id:
            found=db.execute('SELECT * FROM projects WHERE owner=? AND request_id=?',(sid,str(body.request_id))).fetchone()
            if found:return expose(found)
        pid=new_project(db,sid,body.name,body.scene.model_dump_json(exclude_unset=True),str(body.request_id or ''))
        return expose(owned(db,sid,pid))

@app.patch(BASE+'/{pid}')
def update(pid:UUID,body:Update,request:Request):
    sid=request.state.sid
    with connect() as db:
        row=owned(db,sid,pid)
        if body.request_id and str(body.request_id)==row['request_id']:return expose(row)
        changed=db.execute('UPDATE projects SET name=?,scene=?,version=version+1,updated_at=?,request_id=? '
             'WHERE owner=? AND project_id=? AND version=?',(body.name,body.scene.model_dump_json(exclude_unset=True),
             now(),str(body.request_id or ''),sid,str(pid),body.version))
        if not changed.rowcount:raise fail(409,'Проект изменился. Откройте его заново.')
        return expose(owned(db,sid,pid))

@app.post(BASE+'/{pid}/duplicate')
def duplicate(pid:UUID,request:Request):
    sid=request.state.sid
    with connect() as db:
        row=owned(db,sid,pid)
        new=new_project(db,sid,('Копия · '+row['name'])[:200],row['scene'])
        return expose(owned(db,sid,new))

@app.delete(BASE+'/{pid}')
def delete(pid:UUID,request:Request):
    with connect() as db:
        db.execute('DELETE FROM projects WHERE owner=? AND project_id=?',(request.state.sid,str(pid)))
    return Response(status_code=204)

@app.post('/api/v2/3d-estimates/preview')
@app.post('/api/v2/3d-estimates/client-preview')
def estimate(body:Scene,request:Request):
    quote=calculate(body.model_dump(mode='json'))
    prices=project_prices(customer_totals(quote))
    if request.url.path.endswith('client-preview'):
        return dict(total=prices['with_hardware'],complete=prices['complete'])
    return {**quote,'project_prices':prices,'account_currency':'BYN'}

@app.get(BASE+'/{pid}/detalization.xlsx')
def excel(pid:UUID,version:int,request:Request):
    row=read(pid,request)
    if row['version']!=version:raise fail(409,'Повторите скачивание после сохранения.')
    data=constructor_cutlist.render(row['name'],row['scene'],labels)
    return Response(data,media_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                    headers={'Content-Disposition':'attachment; filename=Martin_Forest.xlsx'})

@app.get(BASE+'/{pid}/specification.pdf')
@app.post(BASE+'/{pid}/specification.pdf')
def pdf(pid:UUID,request:Request,body:SpecificationRender|None=None):
    row=read(pid,request)
    preview=_preview_png(body.preview_data_url) if body else None
    modules=_module_previews(row['scene'],body.module_preview_data_urls) if body else {}
    doc=three_d_document.render(row['name'],row['scene'],labels,preview,modules)
    return Response(doc,media_type='application/pdf',headers={'Content-Disposition':'attachment; filename=Martin_Forest.pdf'})

@app.get(BASE+'/{pid}/purchase.pdf')
def purchase_pdf(pid:UUID,version:int,request:Request):
    from backend.v2.album_r05 import purchase
    row=read(pid,request)
    if row['version']!=version:raise fail(409,'Повторите скачивание после сохранения.')
    doc=purchase(row['name'],row['scene'],labels,{},None,'Martin Forest',version)
    return Response(doc,media_type='application/pdf',headers={'Content-Disposition':'attachment; filename=Martin_Forest_purchase.pdf'})

@app.get(BASE+'/{pid}/qa-bazis.json')
def export_sample(pid:UUID,request:Request):
    from backend.v2.constructor_document import render_document
    row=read(pid,request)
    ids={it.get('body_variant_id') for it in row['scene']['items']}
    library={k:v for k,v in materials.items() if k in ids}
    batch=render_document(dict(project_name=row['name'],scene=row['scene'],submitted_at=datetime.now(timezone.utc)),
                          library,editable_b3d=True)
    return Response(batch,media_type='application/json',headers={'Content-Disposition':'attachment; filename=QA.mf-bazis.json'})

b3d.install(app,connect,owned,materials)
app.include_router(cabinet_ui.router())
app.include_router(presentation_ui.router())

if __name__=='__main__':
    import uvicorn
    uvicorn.run(app,host='0.0.0.0' if os.getenv('RAILWAY_ENVIRONMENT_ID') else '127.0.0.1',port=int(os.getenv('PORT','8000')),access_log=False,proxy_headers=False)
