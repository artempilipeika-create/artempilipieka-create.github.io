"""One assembly kit and log per issued job, including replays from a phone without a session."""
from hashlib import sha256
from io import BytesIO
import json
from uuid import uuid4

import pytest
from fastapi import HTTPException
from pypdf import PdfReader

from backend.v2 import label_worklog as log, label_folio
from tests.stage03.test_api import api, admin_user, settings
from tests.test_workshop_labels import HEADERS, URL, sample


@pytest.fixture
def issue(api,admin_user,settings,monkeypatch):
    monkeypatch.setenv('MF_B3D_OWNER_SHA256',sha256(admin_user['email'].encode()).hexdigest())
    monkeypatch.setenv('MF_B3D_STATION_SHA256','d'*64)
    monkeypatch.delenv('MF_B3D_STORAGE',raising=False)

    def upload():
        uri=URL+'/'+api.post(URL,content=sample(separate=True,machining=True),headers=HEADERS).json()['release_id']
        return uri,[p['token'] for p in api.get(uri).json()['parts']]
    return upload


def test_download_and_cache_boundaries(api,issue):
    uri,keys=issue()
    worker=api.get('/b/offline.js')
    assert worker.status_code==200 and worker.headers['Service-Worker-Allowed']=='/b'
    assert 'mf-birki-shell' in worker.text
    for script in ('birki-log.mjs','birki-field.mjs'):
        assert api.get('/account/planner/'+script).status_code==200
    kit=api.get(uri+'/kit').json()
    qr=dict(token=keys[1])
    for path in ('/kit','/sheets/kit'):
        assert api.post(URL+path,json=qr).status_code==404
    assert [sha256(t.encode()).hexdigest() for t in keys]==kit['aliases']
    assert len(kit['units'])==2 and len(kit['aliases'])==3
    assert not any(t in json.dumps(kit) for t in keys+['private'])
    assert api.get(uri+'/sheets/kit').headers['X-MF-Version']==kit['revision']
    assert api.post(uri+'/datum',json=dict(offsets=[9,2,1])).status_code==200
    assert api.post(uri+'/publish',json={}).status_code==200
    api.cookies.clear()
    public=api.post(URL+'/kit',json=qr).json()
    assert public['job']==kit['job'] and public['revision']!=kit['revision']
    result=api.post(URL+'/sheets/kit',json=qr)
    assert result.headers['X-MF-Version']==public['revision']
    nav=json.loads(result.headers['X-MF-Pages'])
    pages=PdfReader(BytesIO(result.content)).pages
    assert nav['room']<nav['assembly']<nav['xray']<min(nav['steps'])
    assert len(set(nav['parts']))==3
    assert pages[0]['/Annots']
    assert all(abs(float(p.mediabox.width)*25.4/72-420)<.01 for p in pages)
    assert all('121' in pages[i-1].extract_text() for i in nav['parts'])
    assert 'private' not in ''.join(p.extract_text() for p in pages)
    assert api.get(uri+'/kit').status_code==401
    assert api.get(uri+'/sheets/kit').status_code==401


def test_shared_log_boundaries_and_conflict(api,issue):
    uri,keys=issue()
    second,other=issue()
    url=URL+'/worklog'
    job=api.get(uri+'/kit').json()['job']
    def write(*changes,token=keys[0]):
        return api.post(url,json=dict(token=token,job=job,changes=list(changes)))
    def event(target,value=1,**kw):
        return dict(op=str(uuid4()),target=target,value=value,**kw)
    def owner(*events):
        return api.post(uri+'/worklog',json=dict(job=job,changes=list(events)))
    assert write().status_code==404
    assert api.post(uri+'/publish',json={}).status_code==200
    assert api.post(second+'/publish',json={}).status_code==200
    assert write(token=other[1]).status_code==404
    guest=api.post(uri+'/review',json={}).json()['review_key']
    assert write(token=guest).status_code==422
    assert write(dict(text='a'*(160*1024))).status_code==413
    done=event('m:1')
    missing=event('p:2')
    uid=str(uuid4())
    note=dict(target='n:1:'+uid,op=uid,value=1,text='  Проверить паз.  '+'я'*550,pick=2)
    for wrong in (event('m:2'),event('p:42'),event('p:1',2),event('h:1:'+'a'*20),
                  note|dict(pick=3),note|dict(text=' '),note|dict(text='x'*601),event('p:2',text='x')):
        assert write(done,wrong).status_code==422
        assert not owner().json()['entries']
    changes=[done,missing,note]
    for token in keys:
        result=write(*changes,token=token).json()
        assert result['accepted']==[e['op'] for e in changes] and len(result['entries'])==3
    data={e['target']:e for e in owner().json()['entries']}
    assert data[note['target']]['text']==note['text'].strip() and 'p:1' not in data
    stale=event('m:1',0)
    close=event(note['target'],0,base=uid)
    result=owner(stale,close).json()
    assert result['conflicts']==[stale['op']] and result['accepted']==[close['op']]
    retry=write(done,note,event('p:2',0,base=missing['op'])).json()
    assert [e['target'] for e in retry['entries'] if e['value']]==['m:1']
    assert write(event('m:1',0,base=done['op'])).json()['accepted']
    assert api.delete(uri).status_code==204
    assert write().status_code==404 and write(missing).status_code==404
    for path in ('/kit','/sheets/kit'):
        assert api.post(URL+path,json={'token':keys[1]}).status_code==404
    api.cookies.clear()
    assert owner().status_code==401


def test_fittings_are_counted_per_module_and_item():
    item=dict(type='hinge',name='Петля',sku='123',size='35 мм',unit='шт.')
    hardware={'items':[item,item,dict(item,sku='456')]}
    first,second=label_folio.fittings(hardware)
    assert first['id']!=second['id'] and first['qty']==2
    key='h:2:'+first['id']
    edit=log.Edit(op=uuid4(),target=key,value=2)
    assert log.entry(edit,None,{key:2},{})==dict(value=2)
    with pytest.raises(HTTPException):
        log.entry(edit,None,{key:1},{})
    with pytest.raises(HTTPException):
        log.entry(edit,None,{'h:3:'+first['id']:2},{})
