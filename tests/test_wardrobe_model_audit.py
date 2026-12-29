"""Round-trip checks use isolated BZ85 streams, never workshop or customer files."""
import asyncio
import hashlib
import json
import struct
import zlib
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from backend.v2 import b3d_station, wardrobe_model_audit as audit


def node(key, *children):
    return key, None, children


def val(key, value):
    return key, value, []


def obj(kind, name, *children):
    return node('Obj', val('Type', kind), val('Name', name), *children)


def props(**tags):
    return node('Params', node('User', *(node('Var', val('Name', k), val('Value', v))
                                         for k, v in tags.items())))


def binary(tree):
    names = []

    def encode(item):
        key, value, children = item
        if key not in names:
            names.append(key)
        if isinstance(value, str):
            typ, data = 6, struct.pack('<I', len(value))+value.encode('utf-16le')
        elif isinstance(value, bytes):
            typ, data = 7, struct.pack('<I', len(value))+value
        elif value is None:
            typ, data = 0, b''
        else:
            typ, data = 5, struct.pack('<d', value)
        return struct.pack('<IIB', names.index(key), len(children), typ)+data+b''.join(map(encode, children))

    body = encode(tree)
    header = struct.pack('<I', len(names))+b''.join(struct.pack('<I', len(n))+n.encode() for n in names)
    return b'BZ85\x01\x00\x01\x00\x00\xff\x01'+zlib.compress(header+body)


def rectangle(x, y, w, h):
    pts = [(x,y), (x+w,y), (x+w,y+h), (x,y+h)]
    return struct.pack('<I', 4)+b''.join(struct.pack('<B4d', 16, *a, *b) for a,b in zip(pts, pts[1:]+pts[:1]))


def model(*, pitch=32, decor='Белый', duplicate=False, screw=True, pin=True, groove=4, inserts=0, size=302,
          drill=True, shift=0, stale=False, extra=False):
    boards = []
    for i, z in enumerate([0,18], 1):
        cuts = []
        if i==2 and groove:
            path=struct.pack('<IB4d',1,16,0,180,0,10)
            cuts.append(node('Cuts',node('Cut',val('Trajectory',path),val('Contour',rectangle(16,0,groove,5)))))
        panel = obj(4002, 'Панель', val('ID',i), val('Thick',18), val('Mat',decor+'\r605'),
                    val('Contour',rectangle(0,0,size,200)), node('Trans',val('Z',z)), *cuts,
                    props(**{'MF.Panel.ID':('old' if stale else 'w')+str(i), 'Позиция конструктора':f'M1-0{i}'}))
        boards.append(panel)
        if duplicate and i==1:
            boards.append(panel)
    def fastener(i, x, name):
        def bore(z, d, r, depth):
            return node('Hole',val('Z',z),val('DirZ',d),val('Radius',r),val('Depth',depth))
        holes = [bore(-18,1,4,18),bore(0,1,2.5,15)] if i==3 else [bore(0,-1,4,13),bore(0,1,4,15)]
        return obj(1005, name, node('Trans',val('X',x),val('Y',65),val('Z',18)),
                   props(**{'MF.191':str(i)+'/sha'}), obj(3001,name,node('Holes',*holes) if drill else node('Holes')))
    if screw:
        boards.append(fastener(3,60,'Конфермат'))
    if pin:
        boards.append(fastener(4,60+pitch,'Шкант'))
    if extra:
        boards.append(fastener(5,160,'Шкант'))
    if inserts:
        boards.append(obj(1005,'Купе',props(**{'MF.191':'5/kit'}),*(obj(4002, f'Створка {n} · вставка 1',
                          val('Thick',10),val('Mat','МДФ'),val('Contour',rectangle(0,0,180,440))) for n in range(1,inserts+1))))
    return binary(node('Root',node('Model',node('Objs',obj(1005,'Шкаф',node('Trans', val('X',shift)), *boards)))))


def reference(coupe=False):
    rows = [dict(id='w'+str(i),mark=f'M1-0{i}',module='M1',name='Панель',dim=[302,200,18],
                 material='Белый',article='605',position=[151,0,z],axis='front',rotation=0,
                 machining=[] if i==1 else [dict(kind='groove',edge='x0',start=10,end=20,offset=16,width=4,depth=5,face=0)],
                 special=False,openings=[]) for i,z in enumerate([9,27],1)]
    fittings = [dict(key=str(i)+'/sha',module='M1',name=k,kind=k,host='w1',joined='w2',
                     position=[x,65,18],inserts=[]) for i,k,x in [(3,'confirmat',60),(4,'dowel',92)]]
    if coupe:
        fittings.append(dict(key='5/kit',module='M1',kind='other',name='Купе',inserts=[1,1],position=None))
    return dict(panels=rows,fittings=fittings,modules=[dict(mark='M1',hardware={'confirmat':1,'dowel':1})],
                warnings=[],mixed=False)


@pytest.mark.parametrize('coupe', [True,False])
def test_saved_model_audit_checks_both_panel_contacts_and_actual_bores(coupe):
    ref = reference(coupe)
    result = audit.inspect(model(inserts=2 if coupe else 0, shift=1500),ref)
    assert result['status']=='matched', result
    assert result['stats']['pairs']==1 and result['stats']['holes']==4
    assert result['stats']['cuts']==1 and result['stats']['inserts']==(2 if coupe else 0)
    for change, message in [(dict(pitch=31.8),'32 мм'),(dict(decor='Дуб'),'декор'),
                            (dict(duplicate=True),'повторяется'),(dict(pin=False),'Шкант'),
                            (dict(groove=6),'паз'),(dict(groove=0),'паз'),(dict(size=300),'302'),
                            (dict(drill=False),'отверстия'),(dict(extra=True),'Дополнительные'),
                            (dict(stale=True),'нет в модели')]:
        report = audit.inspect(model(**change,inserts=2 if coupe else 0),ref)
        assert report['status']=='differences' and message in str(report['issues']), (change,report)
    if coupe:
        assert 'вставок' in str(audit.inspect(model(inserts=1),ref)['issues'])


def test_rounded_polygon_matches_tangency_points_not_untrimmed_vertices():
    # Coordinates from the importer's 7 mm radius trial on an oblique triangle.
    op = dict(kind='polygon', fromX=False, fromY=False, x=245, y=211, w=140, h=115,
              vertices=[[0,0],[140,8],[66,115]], r=7)
    a, b, c = (251.433752,222.210325), (305.479728,316.381344), (317.308204,316.878679)
    d, e, f = (377.905207,229.258686), (372.547274,218.288416), (257.904294,211.737388)
    def arc(o, p, q):
        return struct.pack('<B6dB',18,*o,*p,*q,0)
    def line(p, q):
        return struct.pack('<B4d',16,*p,*q)
    contour = struct.pack('<I',6) + b''.join((
        line(a,b), arc((311.550922,312.897007),b,c), line(c,d),
        arc((372.147926,225.277015),d,e), line(e,f), arc((257.504945,218.725988),f,a)))
    part = dict(dim=[495,602,18], contour=audit.model.segments(contour))
    row = dict(dim=part['dim'], special=False, openings=[op])
    assert audit.check_outline(row, part)
    for change in (dict(r=6.9), dict(x=246), dict(vertices=[[0,0],[140,8],[68,115]])):
        assert not audit.check_outline(dict(row, openings=[dict(op, **change)]), part)
    op.update(fromX=True, fromY=True)
    flipped = [[(495-x,602-y) for x,y in reversed(segment)] for segment in part['contour']]
    assert audit.check_outline(row, dict(part, contour=flipped))


def test_no_cross_panel_pair_or_false_pass_with_missing_input():
    ref = reference()
    ref['fittings'][1]['host']='another'
    assert not list(audit.paired(ref['fittings']))
    assert audit.inspect(b'BZ85-bad',ref)['status']=='unavailable'
    assert audit.inspect(model(),None)['status']=='unavailable'


def test_private_result_computed_from_verified_download_and_cleaned_up(tmp_path,monkeypatch):
    settings=SimpleNamespace(storage_root=tmp_path)
    monkeypatch.setattr(b3d_station,'configuration',lambda:('a'*64,'b'*64))
    data=model(pitch=35)
    digest=hashlib.sha256(data).hexdigest()
    with b3d_station.locked(settings) as root:
        key='c'*32
        job=dict(id=key,state='ready',hash=digest,expires=4_000_000_000,audit={'status':'pending'})
        b3d_station.save(root,job)
        (root/(key+'.b3d')).write_bytes(data)
        b3d_station.write(root/(key+'.review'),reference())
    b3d_station.finish_review(settings,key,digest)
    report=b3d_station.public(b3d_station.find(root,key))['audit']
    assert report['status']=='differences' and '32 мм' in str(report['issues'])
    assert not (root/(key+'.review')).exists() and (root/(key+'.b3d')).read_bytes()==data


def test_standalone_inspection_binary_is_bounded_and_not_a_queue_submission():
    blob=model()
    class Body:
        def __init__(self,data):
            self.data=data
        async def stream(self):
            yield self.data[:12]
            yield self.data[12:]
    metadata=json.dumps({'project':'abc'}).encode()
    header=struct.pack('>I',len(metadata))+metadata
    assert asyncio.run(b3d_station.compare_body(Body(header+blob)))==({'project':'abc'},blob)
    for content in [header+b'other',b'\xff'*4,header[:6]]:
        with pytest.raises(HTTPException):
            asyncio.run(b3d_station.compare_body(Body(content)))


def test_private_job_and_manual_check_use_the_same_model_without_sharing(tmp_path, monkeypatch):
    import base64
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    api = b3d_station
    monkeypatch.setattr(api, 'configuration', lambda: ('a'*64, 'b'*64))
    monkeypatch.setattr(api, 'browser', lambda *args: ('owner', ''))
    monkeypatch.setattr(api, 'machine', lambda request: None)
    document = {'format': 'martin-forest-bazis-native-v1', 'editable_b3d': True,
                'items': [{'source_file': 'test.fr3d', 'source_sha256': 'c'*64}]}
    monkeypatch.setattr(api, 'prepared_job', lambda *args: (dict(document), reference()))
    settings = SimpleNamespace(storage_root=tmp_path)
    app = FastAPI()
    app.include_router(api.router(settings))
    base = '/api/v2/b3d'
    data = model(pitch=35)+bytes(2049)
    with TestClient(app) as client:
        project = json.dumps(document).encode()
        check = client.post(base+'/inspect', content=len(project).to_bytes(4, 'big')+project+data)
        assert check.status_code == 200 and check.json()['status'] == 'differences'
        assert client.get(base+'/jobs').json()['jobs'] == []
        queued = client.post(base+'/jobs', json=document).json()
        key = queued['id']
        with api.locked(settings) as root:
            job = api.find(root, key)
            assert job['audit'] == {'status': 'pending'}
            assert 'inspection_scene' not in api.read(root/(key+'.input'))
        params = dict.fromkeys(api.COUNTERS, 1)
        params.update(digest=job['digest'], bytes=len(data), offset=0,
                      hash=api.digest(data), data=base64.b64encode(data).decode())
        response = client.post(f'{base}/worker/{key}/part', json=params)
        assert response.json()['state'] == 'ready'
        result = client.get(base+'/jobs').json()['jobs'][0]['audit']
        assert result == check.json() and '35,00 мм' in str(result['issues'])
        assert not (root/(key+'.review')).exists()
        assert client.get(f'{base}/jobs/{key}/file').content == data
        monkeypatch.setattr(api, 'browser', lambda *args: (None, 'another'))
        assert client.get(base+'/jobs').json()['jobs'] == []
        assert client.get(f'{base}/jobs/{key}/file').status_code == 404
