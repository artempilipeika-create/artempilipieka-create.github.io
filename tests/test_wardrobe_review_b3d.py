"""The isolated MF 60 test site. No calls to the working queue or BAZIS."""
import base64
from hashlib import sha256
import json
from pathlib import Path
import secrets
import sqlite3
import subprocess
from uuid import uuid4

import pytest
from fastapi import FastAPI, HTTPException, Request
from fastapi.testclient import TestClient

from tools.wardrobe_review import b3d
from backend.v2.three_d_api import Scene


def sample(key):
    source=Path('tools/wardrobe_review/seed.mjs')
    flags=['--glass'] if key!='board' else []
    if key=='covered':
        flags.append('--covered')
    doc=json.loads(subprocess.check_output(['node',str(source),*flags]))
    if key in ('clear','fluted-bronze','fluted-graphite'):
        for item in doc['items']:
            for setting in item['assistant_carcass']['spec']['front']['hinges'].values():
                setting['modusOptions']['glass']=[key]
    return doc


def library(scene):
    return {i['body_variant_id']:dict(name='QA ЛДСП',variant_id=i['body_variant_id'],thickness=i['blank_thickness_mm'])
            for i in scene['items'] if i.get('body_variant_id')}


@pytest.mark.parametrize('kind',['open','covered','clear','fluted-bronze','fluted-graphite'])
def test_frames(kind):
    scene=sample(kind)
    body=b3d.Build(scene=Scene.model_validate(scene),name='Шкаф')
    raw,count=b3d.render(body,library(scene))
    doc=json.loads(raw)
    frames=[i for i in doc['items'] if i.get('modus_frame')]
    assert count==len(frames)==2
    for frame in frames:
        r=frame['frame_review']
        assert r['hinges'] is r['drilling'] is None
        assert r['glass_mm']['height']==(1982.5 if kind=='covered' else 1891)
        assert not any(i.get('joined_panel_id')==frame['blank_item_id'] for i in doc['items'])
        assert frame['source_sha256']==b3d.FRAMES['MF 60']['sha']
    frames[0]['frame_review']['drilling']=[]
    with pytest.raises(HTTPException):
        b3d.validate(doc,{i['item_id']:i for i in scene['items'] if i.get('blank_front_frame')})


def test_scoped_delivery(tmp_path,monkeypatch):
    s=sample('open')
    key=secrets.token_urlsafe(34)
    monkeypatch.setenv('MF_WARDROBE_WORKER',key)
    dbpath=tmp_path/'mf-qa.sqlite'
    def connect():
        db=sqlite3.connect(dbpath)
        db.row_factory=sqlite3.Row
        return db
    with connect() as db:
        db.executescript("CREATE TABLE visitors(sid TEXT); INSERT INTO visitors VALUES('a'),('b');")
    app=FastAPI()
    @app.middleware('http')
    async def session(request:Request,next_request):
        request.state.sid=request.headers.get('visitor','a')
        return await next_request(request)
    def owned(*args):
        raise HTTPException(404)
    b3d.install(app,connect,owned,library(s))
    web=TestClient(app)
    jobs=b3d.ROOT
    def send(**params):
        return web.post(b3d.WORKER,json=dict(mode='waiting',**params),headers={'Authorization':'Bearer '+key})
    assert web.post(b3d.WORKER,json={}).status_code==404
    assert web.get(jobs).json()['station']=='off'
    assert send().json()=={'job':None}
    assert web.get(jobs).json()['station']=='waiting'
    build={'name':'Проба','scene':s}
    assert web.post(jobs,json={**build,'project_id':str(uuid4())}).status_code==404
    assert web.post(jobs,json={**build,'scene':sample('board')}).status_code==422
    assert web.post(jobs,json={**build,'items':[]}).status_code==422
    ident=web.post(jobs,json=build).json()['id']
    assert web.post(jobs,json=build).json()['id']==ident
    assert web.get(jobs,headers={'visitor':'b'}).json()['jobs']==[]
    item=send().json()['job']
    assert item['id']==ident and send().json()['job'] is None
    raw=base64.b64decode(item['doc'])
    assert item['digest']==sha256(raw).hexdigest()
    ack={k:item[k] for k in ('id','digest','lease')}
    assert send(**{**ack,'lease':'bad'},state='ready').status_code==409
    assert send(**ack,state='building').is_success
    assert web.get(jobs).json()['jobs'][0]['state']=='building'
    mock=b'BZ85'+bytes(4096)
    result=dict(state='ready',reopened=True,unmachined=True,file=base64.b64encode(mock).decode(),
                hash=sha256(mock).hexdigest(),stats=dict(panels=16,hardware=98,holes=76,frames=2,loaded=len(json.loads(raw)['items'])))
    for field in ('reopened','unmachined','hash'):
        assert send(**ack,**{**result,field:False}).status_code==422
    assert send(**ack,**result).is_success
    link=f'{jobs}/{ident}/file'
    assert web.get(link).content==mock
    assert web.get(link,headers={'visitor':'b'}).status_code==404
    assert send(**ack,**result).status_code==409
    with connect() as db:
        db.execute('UPDATE qa_models SET created=0')
    assert web.get(link).status_code==404
    assert web.get(jobs).json()['jobs']==[]
