"""Synthetic machining geometry and migration of a previously printed QR."""
from hashlib import sha256
from io import BytesIO
import json
import struct
from uuid import UUID

import pytest
from pypdf import PdfReader

from backend.v2 import label_machining as mill, label_model as model, label_sheets as sheets
from backend.v2.db import transaction
from tests.stage03.test_api import api, admin_user, settings
from tests.test_label_card import panel
from tests.test_workshop_labels import HEADERS, URL, sample


def lines(points, loop=True):
    end = points[1:]+points[:1] if loop else points[1:]
    return struct.pack('<I', len(end)) + b''.join(struct.pack('<B4d',16,*a,*b) for a,b in zip(points,end))


def cut(a,b,poly):
    return {'Elem':-1, 'Trajectory':lines([a,b],False), 'Contour':lines(poly), 'Thickness':0}


def board():
    return panel(1,'Фасад',[600,700,18],model.IDENTITY)


def pages(part,ops):
    extra = {mill.CACHE:{'1':ops}} if ops else {}
    pdf = PdfReader(BytesIO(sheets.document('assembly',[part],extra,1).body))
    return [' '.join(p.extract_text().split()) for p in pdf.pages]


@pytest.mark.parametrize('a,b,extents',[
    ((0,700),(0,351),[[16,20],[351,700]]),
    ((600,351),(600,700),[[580,584],[351,700]]),
    ((40,0),(500,0),[[40,500],[16,20]]),
    ((500,700),(40,700),[[40,500],[680,684]])])
@pytest.mark.parametrize('lo,hi,sign',[(0,5,1),(13,18,-1)])
def test_oriented_paths_on_both_faces(a,b,extents,lo,hi,sign):
    p=board()
    op=mill.sweep(cut(a,b,[(16,lo),(20,lo),(20,hi),(16,hi)]),[0,0],p['dim'])
    assert op['box']==extents+[[lo,hi]]
    assert op['axis']==2 and op['sign']==sign and op['kind']=='groove'
    first,last=pages(p,[op])
    assert 'Ширина 4' in last and 'глубина 5' in last and 'до стенки 16' in last and 'до оси 18' in last
    assert ('Пласть 1' if sign==1 else 'Пласть 2') in last
    assert 'Координаты' not in last and 'private' not in last


def test_rebased_edge_slot_orientation_and_off_centre_width():
    p=board()
    op=mill.sweep(cut((-5,695.25),(595,695.25),[(-5.25,8),(5.25,8),(5.25,10),(-5.25,10)]),
                  [-5,.5],p['dim'])
    assert op==dict(kind='edge',axis=1,sign=-1,box=[[0,600],[689.5,700],[8,10]],along=0)
    note=pages(p,[op])[-1]
    for s in ('Торец L2','Ширина 2','глубина 10,5','длина 600','до оси 9'):
        assert s in note
    reverse=mill.sweep(cut((12,0),(12,700),[(-3,10),(12,10),(12,13),(-3,13)]),[0,0],p['dim'])
    assert reverse['axis']==0 and reverse['sign']==1 and reverse['box'][0]==[0,15]
    assert 'от пласти 1 10 мм' in pages(p,[reverse])[-1]


def test_rebate_mitre_and_two_through_windows():
    p=board()
    q=mill.sweep(cut((0,0),(600,0),[(0,0),(38,0),(38,8),(0,8)]),[0,0],p['dim'])
    z=mill.sweep(cut((600,700),(0,700),[(0,18),(15,18),(0,3)]),[0,0],p['dim'])
    assert (q['kind'],z['kind'])==('rebate','bevel')
    text=pages(p,[q,z])[-1]
    assert 'Четверть' in text and 'Запил 45°' in text and 'остаток 3 мм' in text
    p['rings'].extend([[[d,4],[d+21,4],[d+21,44],[d,44]] for d in (4,575)])
    ops=mill.profile([],[],[0,0],p)
    assert all(v['kind']=='window' for v in ops)
    assert pages(p,ops)[-1].count('насквозь 18 мм')==2


def test_contour_arc_and_two_channels_in_one_sheet():
    p=board()
    raw=struct.pack('<I',5)+struct.pack('<B4d',16,0,0,585,0)+struct.pack('<B6dB',18,585,15,585,0,600,15,1)
    raw+=lines([(600,15),(600,700),(0,700),(0,0)],False)[4:]
    node=model.Node('Obj',dict(Contour=raw,Thick=18),[])
    p['rings']=model._rings(model.segments(raw))
    ops=mill.read(node,p)
    assert ops[0]['arcs'][0][:2]==[[585,15],15]
    assert len(ops[0]['pts'])==5
    for i in [30,200]:
        ops.append(mill.sweep(cut((i,0),(i,50),[(-4,0),(4,0),(4,10),(-4,10)]),[0,0],p['dim']))
    first,last=pages(p,ops)
    assert 'R15' in last and 'центр дуги' in last and last.count('Ширина 8')==2


def test_unsupported_incomplete_or_excessive_machining_never_invents_a_depth():
    p=board()
    p['cuts']=[[[0,700],[0,0]]]
    base=cut((0,700),(0,0),[(16,0),(20,0),(20,5),(16,5)])
    for invalid in [dict(Thickness=8),dict(Contour=b''),dict(Elem=1),dict(Trajectory=lines([(5,4),(12,17)],False)),
                    dict(Contour=lines([(5,3),(10,3),(10,4),(5,4)]))]:
        c=model.Node('Cut',base|invalid,[])
        node=model.Node('Obj',dict(Thick=18,Contour=lines(p['rings'][0])),[model.Node('Cuts',{},[c])])
        assert mill.read(node,p)==[dict(kind='check')]
    assert 'Не удалось однозначно' in pages(p,None)[-1]
    assert 'Слишком много групп' in pages(p,[dict(kind='check')]*9)[-1]


def test_old_qr_recovers_sections_from_its_own_archive_and_caches_once(api,admin_user,settings,monkeypatch):
    from backend.v2 import workshop_labels as labels
    monkeypatch.setenv('MF_B3D_OWNER_SHA256',sha256(admin_user['email'].encode()).hexdigest())
    monkeypatch.setenv('MF_B3D_STATION_SHA256','d'*64)
    monkeypatch.delenv('MF_B3D_STORAGE',raising=False)
    res=api.post(URL,content=sample(machining=True),headers=HEADERS)
    assert res.status_code==201
    rid=res.json()['release_id']
    release=URL+'/'+rid
    saved=api.get(release).json()['parts']
    assert api.post(release+'/publish',json={}).status_code==200
    with transaction(settings) as conn:
        old=conn.execute('UPDATE mf_label_releases SET view_extras=view_extras-%s::text WHERE release_id=%s RETURNING parts',
                         (mill.CACHE,UUID(rid))).fetchone()['parts']
    api.cookies.clear()
    def fetch(path,index):
        return api.post(URL+'/'+path,json=dict(token=saved[index]['token']))
    calls=[]
    read=labels.archived_model
    def archived(settings,row):
        calls.append(str(row['release_id']))
        if len(calls)==1:
            raise OSError('unavailable')
        return read(settings,row)
    monkeypatch.setattr(labels,'archived_model',archived)
    unavailable=fetch('scan',0).json()['parts'][0]
    assert unavailable['cuts']==[] and unavailable['machining']==[dict(kind='check')]
    for index in (0,1):
        response=fetch('scan',index)
        parts=response.json()['parts']
        assert 'private' not in response.text and 'machining' not in parts[1-index]
        selected=parts[index]
        assert selected['cuts'][0]==[[16,7],[20,7],[20,79],[16,79],[16,7]]
        assert selected['machining'][0]['sign']==(1 if index==0 else -1)
        pdf=PdfReader(BytesIO(fetch('sheets/assembly',index).content))
        assert len(pdf.pages)==3 and 'Ø5' in pdf.pages[1].extract_text()
        text=' '.join(pdf.pages[-1].extract_text().split())
        assert 'Пласть '+str(index+1) in text and 'длина 72 мм' in text and 'private' not in text
    assert calls==[rid,rid]
    with transaction(settings) as conn:
        row=conn.execute('SELECT parts,view_extras FROM mf_label_releases WHERE release_id=%s',(UUID(rid),)).fetchone()
        assert old==row['parts'] and 'private' not in json.dumps(row['view_extras'][mill.CACHE])
