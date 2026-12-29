"""Synthetic native panels only. No private templates or user models."""
import hashlib
import struct
import zlib
from uuid import UUID, uuid4

import pytest

from backend.v2 import label_model, workshop_labels
from backend.v2.db import transaction
from tests.stage03.test_api import api, admin_user, settings
from tests.test_constructor_orders import create_client
from tests.stage03.test_api import login

URL = '/api/v2/birki'
HEADERS = {'Content-Type':'application/octet-stream','X-MF-Name':'private-order'}


def sample(*,separate=False,machining=False):
    def node(k,*children):
        return k, None, children
    def val(k,v):
        return k, v, []
    def obj(kind, name, *children):
        return node('Obj', val('Type',kind), val('Name',name), *children)
    xy = [(0,0),(371,0),(371,79),(0,79)]
    contour = struct.pack('<I',4)+b''.join(struct.pack('<B4d',16,*a,*b) for a,b in zip(xy,xy[1:]+xy[:1]))
    def panel(n):
        cuts=[]
        if machining and n<3:
            path=struct.pack('<IB4d',1,16,0,79,0,7)
            lo,hi=(0,5) if n==1 else (13,18)
            profile=[(16,lo),(20,lo),(20,hi),(16,hi)]
            section=struct.pack('<I',4)+b''.join(struct.pack('<B4d',16,*a,*b)
                                                 for a,b in zip(profile,profile[1:]+profile[:1]))
            cuts.append(node('Cuts',node('Cut',val('Name','private-operation'),
                                         val('Trajectory',path),val('Contour',section),val('Thickness',0))))
        return obj(4002,'М8_Дно' if separate and n==3 else 'М7_Задняя стенка',val('ID',n),val('ArtPos','121'),val('Thick',18),
                   *cuts,
                   val('Mat','ЛДСП BYSPAN 396 WML private-memo'),val('Contour',contour),
                   node('Butts',node('Butt',val('Elem',2),val('Thick',1))),
                   node('Holes',node('Hole',val('X',50),val('Y',20),val('DirZ',1),
                                      val('Radius',2.5),val('Depth',10))))
    units = [obj(1005,'Ящик',node('Trans',val('Y',y),val('Rw',1)),panel(k+1))
             for k,y in enumerate([20,190])]
    tree = node('Root',node('Model',node('Objs',obj(4005,'private-client',*units),
                                         obj(4005,'other-cabinet',panel(3)))))
    names = []
    def encode(item):
        k,v,children = item
        if k not in names:
            names.append(k)
        if isinstance(v,str):
            t,b = 6,struct.pack('<I',len(v))+v.encode('utf-16le')
        elif isinstance(v,bytes):
            t,b = 7,struct.pack('<I',len(v))+v
        elif v is None:
            t,b = 0,b''
        else:
            t,b = 5,struct.pack('<d',v)
        return struct.pack('<IIB',names.index(k),len(children),t)+b+b''.join(map(encode,children))
    body = encode(tree)
    header = struct.pack('<I',len(names))+b''.join(struct.pack('<I',len(n))+n.encode() for n in names)
    return b'BZ85\x01\x00\x01\x00\x00\xff\x01'+zlib.compress(header+body)


def test_native_geometry_and_read_limits(monkeypatch):
    parts = label_model.parse(sample())
    assert len(parts)==3 and parts[1]['matrix'][1][3]==190
    assert parts[0]['edges'][0]['points']==[[371,79],[0,79]]
    assert parts[0]['holes']==[(50,20,0,5,10,2,1)]
    assert parts[0]['dim']==[371,79,18]
    assert len(workshop_labels.public_view(parts,1)['parts'])==2
    monkeypatch.setattr(label_model,'MAX_EXPANDED',100)
    for data in (b'',b'BZ85',sample()[:-5],sample()):
        with pytest.raises(ValueError):
            label_model.parse(data)


def test_labels_private_then_scoped_then_revoked(api,admin_user,settings,monkeypatch):
    monkeypatch.setenv('MF_B3D_OWNER_SHA256',hashlib.sha256(admin_user['email'].encode()).hexdigest())
    monkeypatch.setenv('MF_B3D_STATION_SHA256','d'*64)
    monkeypatch.delenv('MF_B3D_STORAGE',raising=False)
    assert api.get('/api/v2/auth/me').json()['capabilities']['workshop_labels']
    assert api.post(URL,content=b'no',headers=HEADERS).status_code==422
    assert api.post(URL,content=sample(),headers={**HEADERS,'Origin':'https://else.invalid'}).status_code==403
    assert api.post(URL,json={}).status_code==415
    def upload():
        r = api.post(URL,content=sample(),headers=HEADERS)
        assert r.status_code==201,r.text
        target = URL+'/'+r.json()['release_id']
        return target,api.get(target).json()['parts']
    a,parts = upload()
    def scan(i):
        return api.post(URL+'/scan',json={'token':parts[i]['token']})
    assert scan(0).status_code==404
    assert api.get(a+'/qr/1').status_code==404
    assert api.post(a+'/publish',json={}).status_code==200
    assert api.get(a+'/qr/1').content.startswith(b'\x89PNG')
    assert api.get(a+'/qr/4').status_code==404
    b,new = upload()
    assert len({p['token'] for p in parts+new})==6
    assert api.post(b+'/publish',json={}).status_code==200
    assert len(api.get(URL).json()['releases'])==2
    api.cookies.clear()
    assert api.get(a).status_code==api.get(URL).status_code==401
    assert api.post(URL,content=sample(),headers=HEADERS).status_code==401
    assert api.delete(a).status_code==401
    for i in [0,1]:
        res = scan(i)
        assert res.status_code==200 and res.headers['Cache-Control']=='no-store'
        public=res.json()['parts']
        assert len(public)==2 and public[i]['selected'] and public[i]['copy']==i+1
        assert public[i]['module']=='М7'
        assert 'private' not in res.text and 'other-cabinet' not in res.text
        assert all(not set(p).intersection({'raw','art','token','release_id','path','name','label'}) for p in public)
    assert api.post(URL+'/scan',json={'token':'0'*22}).status_code==404
    assert api.post(URL+'/scan',json={'token':'0'*520}).status_code==413
    _,client = create_client(settings,admin_user['user_id'])
    login(api,client)
    assert api.get(a).status_code==api.delete(b).status_code==403
    login(api,admin_user['email'])
    assert api.delete(a).status_code==204
    assert scan(0).status_code==404 and api.post(a+'/publish',json={}).status_code==404
    assert api.post(URL+'/scan',json={'token':new[1]['token']}).status_code==200


def test_delete_project_removes_only_selected_upload(api,admin_user,settings,monkeypatch):
    monkeypatch.setenv('MF_B3D_OWNER_SHA256',hashlib.sha256(admin_user['email'].encode()).hexdigest())
    monkeypatch.setenv('MF_B3D_STATION_SHA256','d'*64)
    monkeypatch.delenv('MF_B3D_STORAGE',raising=False)
    def upload():
        rid=api.post(URL,content=sample(separate=True),headers=HEADERS).json()['release_id']
        path=URL+'/'+rid
        token=api.get(path).json()['parts'][0]['token']
        assert api.post(path+'/publish',json={}).status_code==200
        return path,token
    a,token=upload()
    b,other=upload()
    rid=UUID(a.split('/')[-1])
    archive=settings.storage_root/'objects'/rid.hex[:2]/rid.hex
    assert archive.is_file()
    review=api.post(a+'/review',json={}).json()['review_key']
    job=api.get(a+'/kit').json()['job']
    event=dict(op=str(uuid4()),target='m:1',value=1)
    assert api.post(a+'/worklog',json=dict(job=job,changes=[event])).status_code==200
    assert api.delete(a+'/project',headers={'Origin':'https://else.invalid'}).status_code==403
    api.cookies.clear()
    assert api.delete(a+'/project').status_code==401
    _,client=create_client(settings,admin_user['user_id'])
    login(api,client)
    assert api.delete(a+'/project').status_code==403
    login(api,admin_user['email'])
    assert api.delete(a+'/project').status_code==204
    assert api.delete(a+'/project').status_code==404
    assert not archive.exists()
    for suffix in ('','/kit','/model','/guide/1','/qr/1'):
        assert api.get(a+suffix).status_code==404
    assert api.post(URL+'/scan',json={'token':token}).status_code==404
    assert api.post(URL+'/review',json={'token':review}).status_code==404
    with transaction(settings) as conn:
        assert not conn.execute('SELECT 1 FROM mf_label_worklog WHERE release_id=%s',(rid,)).fetchone()
        assert not conn.execute('SELECT 1 FROM mf_label_links WHERE release_id=%s',(rid,)).fetchone()
    assert [r['release_id'] for r in api.get(URL).json()['releases']]==[b.split('/')[-1]]
    assert api.post(URL+'/scan',json={'token':other}).status_code==200
    assert api.delete(b).status_code==204
    assert api.get(b).json()['revoked_at']
    assert api.delete(b+'/project').status_code==204
    assert api.get(URL).json()['releases']==[]


def test_delete_draft_storage_error_can_retry(api,admin_user,settings,monkeypatch):
    monkeypatch.setenv('MF_B3D_OWNER_SHA256',hashlib.sha256(admin_user['email'].encode()).hexdigest())
    monkeypatch.setenv('MF_B3D_STATION_SHA256','d'*64)
    monkeypatch.setattr(workshop_labels,'archive',lambda *args:'s3')
    rid=api.post(URL,content=sample(),headers=HEADERS).json()['release_id']
    target=URL+'/'+rid
    calls=[]
    class Bucket:
        def delete_object(self,**kwargs):
            calls.append(kwargs)
            if len(calls)==1:
                raise OSError('storage unavailable')
    monkeypatch.setattr(workshop_labels.b3d_archive,'storage',lambda:(Bucket(),'test'))
    assert api.delete(target+'/project').status_code==503
    assert api.get(target).status_code==200
    assert api.delete(target+'/project').status_code==204
    assert calls==[dict(Bucket='test',Key='workshop/v1/'+UUID(rid).hex+'.b3d')]*2


def library(*models):
    """Tiny synthetic OLE file, regular (not mini) streams, no client data."""
    from backend.v2.label_library import MAGIC
    header=bytearray(512)
    header[:8]=MAGIC
    struct.pack_into('<5H',header,24,62,3,65534,9,6)
    end,empty=0xfffffffe,0xffffffff
    struct.pack_into('<9I',header,40,0,1,1,0,4096,end,0,end,0)
    struct.pack_into('<109I',header,76,0,*([empty]*108))
    fat=[0xfffffffd,end]
    directory=bytearray(512)
    def entry(i,name,kind,child,sibling,start,size):
        enc=(name+'\0').encode('utf-16le')
        directory[i*128:i*128+len(enc)]=enc
        struct.pack_into('<HBBIII',directory,i*128+64,len(enc),kind,1,empty,sibling,child)
        struct.pack_into('<IQ',directory,i*128+116,start,size)
    entry(0,'Root Entry',5,1,empty,end,0)
    blocks=[]
    for i,model in enumerate(models,1):
        first=len(fat)
        entry(i,f'File{i}.b3d',2,empty,i+1 if i<len(models) else empty,first,4096)
        assert len(model)<=4096
        blocks.append(model.ljust(4096,b'\0'))
        fat.extend([*range(first+1,first+8),end])
    return bytes(header)+struct.pack('<128I',*fat,*([empty]*(128-len(fat))))+bytes(directory)+b''.join(blocks)


def test_library_position_and_copy_guards():
    from backend.v2.label_library import print_rows, position
    assert position(' 0012 ')=='12' and position('1.2')!='12'
    parts=label_model.parse(sample())
    for p in parts:
        p['token']='A'*22
    assert not print_rows(parts)
    parts[2]['name']='М8_Дно'
    assert [r['copy'] for r in print_rows(parts)]==[1,2,1]
    parts[2]['pos']=''
    assert len(print_rows(parts))==2


def test_bln_station_scope_reprint_and_revocation(api,admin_user,settings,monkeypatch):
    secret='k'*48
    monkeypatch.setenv('MF_B3D_OWNER_SHA256',hashlib.sha256(admin_user['email'].encode()).hexdigest())
    monkeypatch.setenv('MF_B3D_STATION_SHA256',hashlib.sha256(secret.encode()).hexdigest())
    monkeypatch.delenv('MF_B3D_STORAGE',raising=False)
    model=sample(separate=True)
    lib=library(model)
    assert api.post(URL,content=lib[:520],headers=HEADERS).status_code==422
    multiple=library(sample(),model)
    assert api.post(URL,content=multiple,headers=HEADERS).status_code==409
    assert api.post(URL,content=multiple,headers={**HEADERS,'X-MF-Model':'3'}).status_code==422
    def create(content):
        r=api.post(URL,content=content,headers={**HEADERS,'X-MF-Model':'2'} if content==multiple else HEADERS)
        assert r.status_code==201,r.text
        return URL+'/'+r.json()['release_id']
    first=create(multiple)
    parts=api.get(first).json()['parts']
    assert parts[0]['library']['eligible']==3 and parts[0]['library']['model']==2
    assert api.post(first+'/print',json={}).status_code==404
    def station(installed=''):
        return api.post(URL+'/station',headers={'Authorization':'Bearer '+secret},json={'installed':installed})
    assert station().status_code==403  # browser sessions cannot retrieve the print manifest
    api.cookies.clear()
    assert station().json()=={'version':''}
    login(api,admin_user['email'])
    assert api.post(first+'/publish',json={}).status_code==200
    assert api.get(first+'/print').json()['state']=='waiting'
    api.cookies.clear()
    assert api.post(URL+'/station',json={}).status_code==403
    manifest=station().json()
    assert [r['token'] for r in manifest['rows']]==[p['token'] for p in parts]
    assert all(not set(r)&{'path','art','matrix','holes'} for r in manifest['rows'])
    assert station(manifest['version']).json()=={'version':manifest['version']}
    public=api.post(URL+'/scan',json={'token':parts[1]['token']})
    assert public.status_code==200 and 'private-order' not in public.text and 'library' not in public.text
    login(api,admin_user['email'])
    assert api.get(first+'/print').json()['state']=='installed'
    second=create(lib)
    assert api.post(second+'/publish',json={}).status_code==200
    assert api.get(first+'/print').json()['state']=='inactive'
    assert api.post(first+'/print',json={}).status_code==200
    assert api.get(second+'/print').json()['state']=='inactive'
    assert api.delete(first).status_code==204
    api.cookies.clear()
    assert station(manifest['version']).json()=={'version':''}
    assert api.post(URL+'/scan',json={'token':parts[1]['token']}).status_code==404
    login(api,admin_user['email'])
    assert api.delete(first+'/project').status_code==204
    assert api.get(second+'/print').json()['state']=='inactive'
    assert api.post(second+'/print',json={}).status_code==200
    inactive=create(lib)
    assert api.post(inactive+'/publish',json={}).status_code==200
    third=create(lib)
    assert api.post(third+'/publish',json={}).status_code==200
    assert api.delete(inactive+'/project').status_code==204
    assert api.get(third+'/print').json()['state']=='waiting'
    assert api.delete(third+'/project').status_code==204
    assert api.get(second+'/print').json()['state']=='inactive'
    api.cookies.clear()
    assert station().json()=={'version':''}
