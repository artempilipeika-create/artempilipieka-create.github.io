"""Private, disposable MF 60 jobs. No production queue, customer DB or mail."""
from datetime import datetime, timezone
from hashlib import sha256
from pathlib import Path
from shutil import which
from uuid import UUID, uuid4
import base64
import binascii
import json
import os
import secrets
import subprocess
import threading
import time

from fastapi import HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field

from backend.v2.b3d_station import project
from backend.v2.constructor_document import _renderer_env, lighting_for_scene
from backend.v2.three_d_api import Scene
from backend.v2.modus_frames import FRAMES, members

ROOT='/api/v2/b3d/jobs'
WORKER='/api/v2/qa-b3d/worker'
TTL=72*3600
LEASE=900
MAX_FILE=32*1024*1024
STAGES=('checking','building','saving','reopening','uploading')
RENDER=threading.BoundedSemaphore(2)


def authorized(request):
    secret=os.getenv('MF_WARDROBE_WORKER','')
    return len(secret)>=40 and secrets.compare_digest(
        ('Bearer '+secret).encode(),request.headers.get('authorization','').encode())


class Build(BaseModel):
    model_config=ConfigDict(extra='forbid')
    name: str = Field(min_length=1,max_length=160)
    project_id: UUID | None = None
    scene: Scene


def require(condition,reason='Проверьте геометрию фасадов и повторите сборку.',code=422):
    if not condition:
        raise HTTPException(code,reason)


def validate(doc,expected):
    require(doc.get('editable_b3d') is True and not doc.get('skipped_non_bazis'))
    warnings=doc.pop('b3d_warnings',[])
    require(all(note.startswith('MF 60/61/62 · проверочная сборка.') for note in warnings),
            'Некоторые детали не готовы к выгрузке. Проверьте проект и материалы.')
    leaves=[]
    for it in doc['items']:
        require(it.get('joined_panel_id') not in expected and it.get('host_blank_id') not in expected,
                'Фасад MF 60 содержит крепёж. Остановили сборку до проверки.')
        if not (it.get('modus_frame') or it.get('frame_review')):
            continue
        key=it.get('blank_item_id')
        require(key in expected and key not in leaves)
        leaves.append(key)
        ref=expected[key]
        frame=it.get('modus_frame') or {}
        review=it.get('frame_review') or {}
        pane=review.get('glass_mm') or {}
        target=it.get('target') or {}
        w,h=ref['width'],ref['height']
        require(frame.get('code')=='MF 60' and frame.get('side') in ('left','right')
                and not frame.get('handle') and it['source_file']==FRAMES['MF 60']['file']
                and it['source_sha256']==FRAMES['MF 60']['sha']
                and review.get('status')=='engineering_review'
                and all(k in review and review[k] is None for k in ('hinges','drilling'))
                and 200<=w<=550 and 200<=h<=2500
                and target==dict(width=w,height=h,depth=22)
                and (pane.get('width'),pane.get('height'),pane.get('thickness'))==(w-66,h-6,4)
                and it['position']['y']==ref['elevation_mm'])
        actual=sorted((r['sku'],r['length']) for r in review['bars_mm'])
        require(actual==sorted((r['sku'],n) for r,n in members('MF 60',w,h)))
        it['production_note']='ПРОВЕРКА MF 60. Без петель и присадки рамки. '+(it.get('production_note') or '')
    require(set(leaves)==set(expected) and bool(leaves))
    # Neither a client-supplied native document nor a launch command enters this queue.
    doc['project_name']='Проверка MF 60 · '+doc['project_name'][:90]
    return project(doc)


def render(body,materials):
    scene=body.scene.model_dump(mode='json',exclude_unset=True)
    items=scene['items']
    require(0<len(items)<=400 and not scene.get('wallPanels') and not scene.get('plinths'),
            'Для этой сборки оставьте только распашные шкафы MF 60 с их цоколями.')
    frames={}
    ids=set()
    for item in items:
        spec=(item.get('assistant_carcass') or {}).get('spec')
        require(item.get('module_type')=='blank' and spec and spec.get('front')
                and not any(spec.get(k) for k in ('kitchenModel','coupeMS161','desk','dresser'))
                and item.get('blank_front_frame') in (None,'MF 60'),
                'Тестовая сборка доступна только для распашных шкафов с рамками MF 60.')
        if item.get('blank_front_frame')=='MF 60':
            frames[item['item_id']]=item
        for key in ('body_variant_id','front_variant_id','back_variant_id','plinthMaterialId'):
            if item.get(key):
                ids.add(item[key])
    require(frames,'Выберите стеклянный фасад MODUS MF 60/61/62 в распашном шкафу.')
    require(ids<=materials.keys(),'Материал отсутствует на стенде. Сначала выберите доступный материал.')
    payload=dict(name=body.name,scene=scene,materials={k:materials[k] for k in ids},
                 exportedAt=datetime.now(timezone.utc).isoformat(),lightingQuotes=lighting_for_scene(scene))
    require(RENDER.acquire(timeout=1),'Подготовка занята. Повторите через несколько секунд.',429)
    try:
        result=subprocess.run([which('node') or 'node',str(Path(__file__).with_name('native.mjs'))],
                              input=json.dumps(payload,ensure_ascii=False,allow_nan=False).encode(),
                              env=_renderer_env(),capture_output=True,timeout=25)
        require(result.returncode==0 and 0<len(result.stdout)<=12000000,
                'Не удалось подготовить шкаф. Проверьте размеры, комплектующие и материалы.')
        native=json.loads(result.stdout)
        included={i.get('blank_item_id') for i in native['items']}
        require(all(i['item_id'] in included for i in items),
                'Часть деталей не попала в сборку. Проверьте проект.')
        return validate(native,frames),len(frames)
    except (ValueError,TypeError,KeyError,subprocess.TimeoutExpired,OSError) as exc:
        raise HTTPException(422,'Проверьте размеры и допустимость выбранной комплектации.') from exc
    finally:
        RENDER.release()


def public(row):
    info={k:row[k] for k in ('id','state','created','name','frames','message','hash','bytes')}
    return dict(info,expires=row['created']+TTL,stats=json.loads(row['stats'] or '{}'))


def maintain(db,now):
    db.execute('DELETE FROM qa_models WHERE created<=? OR owner NOT IN (SELECT sid FROM visitors)',(now-TTL,))
    db.execute("""UPDATE qa_models SET state='failed',message='Прервана связь с БАЗИС. Повторите сборку.',
                  lease=NULL,doc=NULL WHERE lease IS NOT NULL AND pulse<?""",(now-LEASE,))


def mode(db,now):
    station=db.execute('SELECT * FROM qa_station WHERE id=1').fetchone()
    return station['mode'] if station and now-station['pulse']<75 else 'off'


def parse_result(row,data):
    raw=base64.b64decode(data.get('file',''),validate=True)
    size=len(raw)
    require(2048<size<=MAX_FILE and raw.startswith(b'BZ85') and data.get('hash')==sha256(raw).hexdigest())
    stats=data.get('stats',{})
    require(all(type(stats.get(k)) is int and stats[k]>=0 for k in ('panels','hardware','holes','loaded','frames')))
    require(data.get('reopened') is True and data.get('unmachined') is True and
            stats['frames']==row['frames'] and stats['loaded']==len(json.loads(row['doc'])['items']) and
            stats['panels']>=row['frames'])
    return raw,{k:stats[k] for k in ('panels','hardware','holes','frames','loaded')}


def dispatch(db,data,now):
    db.execute('BEGIN IMMEDIATE')
    maintain(db,now)
    state=data.get('mode')
    require(state in ('off','busy','waiting'))
    db.execute('INSERT OR REPLACE INTO qa_station VALUES(1,?,?)',(state,now))
    if data.get('id'):
        job=db.execute('SELECT * FROM qa_models WHERE id=?',(data['id'],)).fetchone()
        require(job and job['digest']==data.get('digest') and job['lease'] and job['lease']==data.get('lease'),
                'Задание недоступно.',409)
        stage=data.get('state')
        require(stage in (*STAGES,'ready','failed'))
        if stage=='ready':
            raw,stats=parse_result(job,data)
            db.execute("""UPDATE qa_models SET state='ready',pulse=?,model=?,hash=?,bytes=?,stats=?,
                          doc=NULL,lease=NULL WHERE id=?""",
                       (now,raw,data['hash'],len(raw),json.dumps(stats),job['id']))
        elif stage=='failed':
            message={'source':'Не совпала версия фрагмента БАЗИС. Проверьте библиотеку.',
                     'incomplete':'Перенесены не все детали. Сборка не выдана.',
                     'geometry':'Не подтверждены размеры стекла или отсутствие присадки. Файл не выдан.'
                     }.get(data.get('reason'),'БАЗИС не завершил сборку. Проверьте станцию и повторите.')
            db.execute("UPDATE qa_models SET state='failed',message=?,lease=NULL,doc=NULL WHERE id=?",
                       (message,job['id']))
        else:
            db.execute('UPDATE qa_models SET state=?,pulse=? WHERE id=?',(stage,now,job['id']))
        return dict(ok=True)
    if state=='waiting' and not db.execute('SELECT 1 FROM qa_models WHERE lease IS NOT NULL').fetchone():
        row=db.execute("SELECT id,doc,digest,frames FROM qa_models WHERE state='queued' ORDER BY created,rowid LIMIT 1").fetchone()
        if row:
            lease=secrets.token_hex(24)
            db.execute("UPDATE qa_models SET lease=?,state='checking',pulse=? WHERE id=?",(lease,now,row['id']))
            return dict(job=dict(id=row['id'],digest=row['digest'],frames=row['frames'],lease=lease,
                                 doc=base64.b64encode(row['doc']).decode()))
    return dict(job=None)


def install(app,connect,owned,materials):
    with connect() as db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS qa_station(id INTEGER PRIMARY KEY,mode TEXT,pulse INTEGER);
        CREATE TABLE IF NOT EXISTS qa_models(
         id TEXT PRIMARY KEY,owner TEXT NOT NULL,name TEXT NOT NULL,created INTEGER NOT NULL,
         fingerprint TEXT,digest TEXT,doc BLOB,frames INTEGER,state TEXT,lease TEXT,pulse INTEGER,
         message TEXT,model BLOB,hash TEXT,bytes INTEGER,stats TEXT);
        CREATE INDEX IF NOT EXISTS qa_owners ON qa_models(owner,fingerprint);
        """)
    @app.get(ROOT)
    def jobs(request:Request):
        now=int(time.time())
        with connect() as db:
            maintain(db,now)
            rows=db.execute('SELECT id,state,created,name,frames,message,hash,bytes,stats FROM qa_models '
                            'WHERE owner=? ORDER BY created DESC,rowid DESC',(request.state.sid,))
            return dict(station=mode(db,now),jobs=[public(r) for r in rows])

    @app.post(ROOT)
    def build(body:Build,request:Request):
        sid=request.state.sid
        if body.project_id:
            with connect() as db:
                owned(db,sid,body.project_id)
        raw,frames=render(body,materials)
        doc=json.loads(raw)
        doc.pop('exported_at',None)
        key=sha256(json.dumps(doc,sort_keys=True).encode()).hexdigest()
        now=int(time.time())
        with connect() as db:
            db.execute('BEGIN IMMEDIATE')
            maintain(db,now)
            row=db.execute("SELECT * FROM qa_models WHERE owner=? AND fingerprint=? AND state!='failed' "
                           "ORDER BY created DESC LIMIT 1",(sid,key)).fetchone()
            if row:
                return public(row)
            active=db.execute("SELECT COUNT(*) FROM qa_models WHERE state NOT IN ('ready','failed')").fetchone()[0]
            count=db.execute("SELECT COUNT(*) FROM qa_models WHERE owner=?",(sid,)).fetchone()[0]
            require(active<8 and count<35,'Тестовая очередь заполнена. Повторите позже.',429)
            require(db.execute("SELECT coalesce(sum(bytes),0) FROM qa_models").fetchone()[0]<320*1024**2,
                    'На стенде недостаточно места.',507)
            ident=uuid4().hex
            db.execute('INSERT INTO qa_models(id,owner,name,created,fingerprint,digest,doc,frames,state) '
                       "VALUES(?,?,?,?,?,?,?,?,'queued')",(ident,sid,body.name,now,key,sha256(raw).hexdigest(),raw,frames))
            return dict(id=ident,queued_offline=mode(db,now)=='off')

    @app.get(ROOT+'/{ident}/file')
    def file(ident:str,request:Request):
        with connect() as db:
            row=db.execute("SELECT model,hash FROM qa_models WHERE owner=? AND id=? AND state='ready' AND created>?",
                           (request.state.sid,ident,int(time.time())-TTL)).fetchone()
        require(row and row['hash']==sha256(row['model']).hexdigest(),'Модель недоступна.',404)
        return Response(row['model'],media_type='application/octet-stream',
                        headers={'Content-Disposition':f'attachment; filename=MF60-{ident[:8]}-QA.b3d'})

    @app.post(WORKER)
    def worker(request:Request,body:dict):
        require(authorized(request),'Недоступно.',404)
        with connect() as db:
            try:
                return dispatch(db,body,int(time.time()))
            except (TypeError,ValueError,binascii.Error) as exc:
                raise HTTPException(422,'Некорректный файл.') from exc
