"""Production navigation, non-mirrored orientation and owner-only preflight."""
from copy import deepcopy
from hashlib import sha256
from io import BytesIO

from pypdf import PdfReader

from backend.v2 import label_compass as compass, label_hardware as hw, label_machining as ma
from backend.v2 import label_preflight as check, label_room as room, label_route, label_scene
from tests.stage03.test_api import api, admin_user, settings
from tests.test_label_card import side
from tests.test_label_assembly import board
from tests.test_workshop_labels import HEADERS, URL, sample


def test_grain_and_faces_stay_in_the_local_datum():
    a=side(1,18,[])
    door=board(2,352,'Фасад')
    a['edges']=[dict(th=.8,material='105',points=[[350,0],[350,1270]]),
                dict(th=2,material='106',points=[[0,1270],[350,1270]])]
    c=compass.directions([a,door],a,2)
    assert c['grain']=='L1 → L2'
    assert [q['side'] for q in c['edges']]==['зад','перед','низ','верх']
    assert [q['band'] for q in c['edges']]==['без кромки','105 0,8 мм','без кромки','106 2 мм']
    assert c['faces']==['право · внутренняя','лево · наружная']
    assert compass.directions([a,door],door,1)['faces']==['зад · внутренняя','перед · лицевая']
    assert not compass.directions([a],a,0)['aligned']
    for p in (a,door):
        x,y,z=p['matrix']
        p['matrix']=[z,y,[-v for v in x]]
    assert compass.directions([a,door],a,2)==c


def test_neighbor_hinge_and_plan_offsets_use_the_same_instance():
    a=board(1,100,'Фасад',[[10,28,0,35,13,2,1]])
    b=dict(board(2,120),group='2/М6',module='М6')
    data={'items':[dict(type='hinge',refs=[[1,0]]),dict(type='rail',sku='123728',railAt=[20,90,100])]}
    ps=[a,b]
    extra={hw.CACHE:{a['group']:data},'room_base':[50,90,10]}
    model=label_route.navigation(label_scene.whole(ps,extra,2),ps,extra,2)
    assert model['pins'][0]['pick']==1 and model['pins'][0]['point']==[10,28,0]
    assert [r['pick'] for r in model['parts']]==[1,2]
    plan=room.build(ps,extra)
    entry=next(q for q in plan['units'] if q['pick']==1)
    assert any('Шина 123728' in q and 'от пола 180' in q for q in room.describe(plan,entry))
    assert any('Зазор 2 мм' in q for q in entry['joins'])


def test_saved_joint_requires_same_geometry_and_hardware():
    ps=[board(1,30),board(2,48)]
    group=ps[0]['group']
    extra={hw.CACHE:{group:{'items':[],'ambiguous':False,'unknown':0}},ma.CACHE:{}}
    assert check.inspect(ps,{})['level']==2
    ex=deepcopy(extra)
    check.edit(ps,ex,1,2,'support',True)
    assert check.inspect(ps,ex)['level']==0
    moved=deepcopy(ps)
    for p in moved:
        p['matrix'][1][3]+=240
    def inherited(parts,extra):
        fresh=deepcopy(extra)
        check.apply(parts,fresh,ex['link_templates'])
        return fresh[hw.CACHE][group].get('manual',[])
    assert inherited(moved,extra)[0]['inherited']
    moved[0]['matrix'][1][3]+=1
    assert not inherited(moved,extra)
    moved=deepcopy(ps)
    moved[1]['holes'].append([7,9,0,3,7,2,1])
    assert not inherited(moved,extra)
    changed=deepcopy(extra)
    changed[hw.CACHE][group]['items']=[dict(type='hinge',sku='X',size='',refs=[])]
    assert not inherited(ps,changed)
    check.edit(ps,ex,2,1,'',False)
    assert not inherited(ps,extra)


def test_unprintable_library_and_floor_height_are_not_misclassified():
    ps=[dict(board(i,z),token=str(i)) for i,z in [(1,30),(2,48)]]
    ps[0]['library']={'eligible':0}
    ps[0]['dim'][1]=2180
    ps[0]['rings'][0][2][1]=ps[0]['rings'][0][3][1]=2180
    ps[1]['pos']=ps[0]['pos']
    group=ps[0]['group']
    data={'items':[],'ambiguous':False,'unknown':0}
    extra={hw.CACHE:{group:data},ma.CACHE:{}}
    check.edit(ps,extra,1,2,'support',False)
    report=check.inspect(ps,extra)
    assert report['level']==2 and 'привязки QR' in str(report)
    data['items'].append(dict(type='hanger',sku='42',railAt=[5,2010,33]))
    assert room.build(ps,extra)['units'][0]['stage']=='Пенал'


def test_slips_navigation_and_manual_review(api,admin_user,settings,monkeypatch):
    monkeypatch.setenv('MF_B3D_OWNER_SHA256',sha256(admin_user['email'].encode()).hexdigest())
    monkeypatch.setenv('MF_B3D_STATION_SHA256','d'*64)
    monkeypatch.delenv('MF_B3D_STORAGE',raising=False)
    def upload():
        return URL+'/'+api.post(URL,content=sample(separate=True),headers=HEADERS).json()['release_id']
    uri=upload()
    token=api.get(uri).json()['parts'][0]['token']
    key=api.post(uri+'/review',json={}).json()['review_key']
    assert api.get(uri+'/slips').status_code==404
    assert api.post(uri+'/publish',json={}).status_code==200
    pages=PdfReader(BytesIO(api.get(uri+'/slips').content)).pages
    assert len(pages)==2
    assert abs(float(pages[0].mediabox.width)*25.4/72-100)<.01
    assert abs(float(pages[0].mediabox.height)*25.4/72-70)<.01
    assert len(PdfReader(BytesIO(api.get(uri+'/slips?panel=2').content)).pages)==1
    assert 'private' not in pages[0].extract_text()
    assert len(api.get(uri+'/check').json()['modules'])==2
    val=dict(a=1,b=2,method='support',reuse=True)
    for change in (dict(b=3),dict(b=1),dict(method='free text')):
        assert api.post(uri+'/joint',json=val|change).status_code==422
    assert api.post(uri+'/joint',json=val).json()['modules'][0]['manual'][0]['reuse']
    assert api.post(uri+'/datum',json={'offsets':[0,0,-1]}).status_code==422
    assert api.post(uri+'/datum',json={'offsets':[10,2,7]}).status_code==200
    second=upload()
    saved=api.get(second+'/check').json()
    assert saved['modules'][0]['manual'][0]['inherited'] and saved['base'] is None
    assert api.post(second+'/joint',json=val|dict(method='',reuse=False)).status_code==200
    assert not api.get(upload()+'/check').json()['modules'][0]['manual']
    api.cookies.clear()
    for path in ('/slips','/room','/check'):
        assert api.get(uri+path).status_code==401
    assert api.post(uri+'/joint',json=val).status_code==401
    def fetch(path,qr=token):
        return api.post(URL+'/'+path,json={'token':qr})
    guest=fetch('review?nav=true',key).json()
    assert 'pick' not in guest['parts'][0] and 'modules' not in guest and 'pins' not in guest
    assert fetch('room').json()['base']==[10,2,7]
    assert fetch('scan?pick=4').status_code==fetch('model?pick=0').status_code==404
    data=fetch('scan?pick=2').json()
    assert data['parts'][1]['selected'] and data['parts'][1]['compass']
    assert data['guide']['joints'][0]['mounts'][-1]['type']=='manual'
    for k in ('assembly?pick=2','unit?pick=3','room'):
        doc=fetch('sheets/'+k)
        assert doc.content.startswith(b'%PDF')
        assert all('private' not in p.extract_text() for p in PdfReader(BytesIO(doc.content)).pages)
    nav=fetch('model?nav=true&unit=true&module=true&pick=3').json()
    assert nav['modules'][1]['current'] and len(nav['parts'])==1
    assert 'token' not in str(nav) and 'private' not in str(nav)
    other=fetch('model?nav=true').json()
    assert [row.get('neighbor',False) for row in other['parts']]==[False,False,True]
