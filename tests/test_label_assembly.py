"""Synthetic BZ85 fittings, hardware ownership and old printed labels."""
from hashlib import sha256
from uuid import UUID

from backend.v2 import label_guide as guide, label_hardware as hw, label_model as model
from backend.v2 import workshop_labels as labels
from backend.v2.db import transaction
from tests.stage03.test_api import api, admin_user, settings
from tests.test_label_card import panel, side, pages
from tests.test_workshop_labels import HEADERS, URL, sample


def obj(kind,name,*children,**kwargs):
    return model.Node('Obj',dict(Type=kind,Name=name,**kwargs),list(children))


def drills(depth=10,d=5):
    return model.Node('Holes',{},[model.Node('Hole',dict(X=20,Y=35,DirZ=1,Depth=depth,Radius=d/2),[])])


def board(n,z,kind='Дно',holes=()):
    return dict(panel(n,kind,[250,100,18],[[1,0,0,0],[0,1,0,0],[0,0,1,z]],holes),material='ЛДСП')


def archive(*items):
    return model.Node('Root',{},[model.Node('Model',{},[obj(4005,'private',*items)])])


def test_fastener_requires_one_product_and_its_two_intersections():
    batch=drills(18,8)
    batch.children.extend(drills(34).children)
    tree=archive(obj(3001,'Конфермат 7х50 мм,Zn\rprivate-xxx',batch))
    a=board(1,0,holes=[(20,35,0,8,18,2,1)])
    b=board(2,18,holes=[(20,35,0,5,16,2,1)])
    parts=[a,b]
    info=hw.extract(tree,parts)[a['group']]
    assert hw.inventory(info)==[dict(type='confirmat',name='Конфирмат',sku='',size='7 × 50 мм',unit='шт.',qty=1)]
    shared=labels.public_view(parts,2,assembly=info)
    link,=shared['guide']['joints']
    assert link['parts']==[0,1] and link['mounts'][0]['ends']==[a['holes'],b['holes']]
    assert all(s not in str(shared) for s in ('private','refs','origin','token','FastID'))
    assert not guide.guide(parts,1,{},{})['joints']
    assert not hw.extract(archive(obj(3001,'Отверстие Ø8',drills(18,8))),parts)[a['group']]['items']


def test_hardware_counts_components_once_and_skips_hole_proxies():
    leg=obj(4001,'Опора кухонная h100\r86502',obj(3001,'Онова 100'),obj(3001,'3x3'),
            *[obj(3001,'Саморез 4*20\r29164',drills(3,3)) for _ in range(4)])
    slide=obj(4004,'Направляющая LEGRABOX, НД=450 мм, левая и правая\r750.4501S\xa0K R+L',
              obj(4001,'Сборка1'),obj(4001,'Сборка2'))
    plate=obj(4001,'Шина для навесов L=58 мм\r123728',obj(3001,'Основание'))
    pin=obj(4001,'Полкодержатель\r95388',obj(3001,'Полкодержатель'),obj(3001,'5x12'))
    p=board(1,0)
    data=hw.extract(archive(leg,slide,plate,plate,pin,obj(3001,'0,1x0,1')),[p])[p['group']]
    assert {v['sku']:(v['qty'],v['unit']) for v in hw.inventory(data)}=={
        '86502':(1,'шт.'),'29164':(4,'шт.'),'750.4501S':(1,'пара'),'123728':(2,'шт.'),'95388':(1,'шт.')}
    assert not data['unknown']
    for name in ('Шуруп 3,5х16\rC:\\private','Шкант 8×35\rprivate@example.org'):
        assert not hw.identify(dict(Type=3001,Name=name))['sku']
    q=dict(p,group='1/М8',no=2)
    result=hw.extract(archive(leg),[p,q])
    assert all(v['ambiguous'] and not v['items'] for v in result.values())


def test_marks_are_not_instructions_and_guides_never_go_to_print():
    from backend.v2.label_library import print_rows
    p=board(1,0,holes=[(5,25,0,.1,.1,2,1),(20,35,0,3,1,2,1),(70,10,0,5,13,2,1)])
    data=hw.extract(archive(obj(3001,'Шуруп 3.5х16\r81320',drills(1,3))),[p])[p['group']]
    row=labels.public_view([p],1,assembly=data)['parts'][0]
    assert len(p['holes'])==3 and len(row['holes'])==2
    assert row['technical']==1 and row['marks']==['Шуруп','']
    text=' '.join(' '.join(pages([p],1)).split())
    assert 'Ø5 глуб. 13' in text and 'Только разметка' in text
    assert not any(word in text for word in ('Ø0,1','Ø3','Глубина 1 мм'))
    p.update(raw='Наполнение',dim=[250,100,.1])
    assert not print_rows([p])
    card=labels.public_view([p],1)
    assert card['parts'][0]['guide'] and not card['parts'][0]['holes'] and not card['guide']['steps']


def test_hinge_plate_must_be_unique_and_same_height():
    face=panel(1,'Фасад',[600,720,18],[[1,0,0,0],[0,1,0,0],[0,0,1,350]],[(21,100,0,35,13,2,1)])
    left=side(2,18,[(313,y,0,3,3,2,1) for y in (84,116)])
    hinge=dict(hw.identify(dict(Type=4001,Name='Петля CLIP top\r71B3550')),refs=[[1,0]])
    plate=dict(hw.identify(dict(Type=4001,Name='Ответная планка\r173H7100')),refs=[[2,0],[2,1]])
    data=dict(items=[hinge,plate],ambiguous=False,unknown=0)
    mount,=guide.guide([face,left],2,data,{})['joints'][0]['mounts']
    assert mount['sku']=='71B3550 / 173H7100' and mount['ends']==[face['holes'],left['holes']]
    data['items'].append(dict(plate))
    assert not guide.guide([face,left],2,data,{})['joints']
    data['items'].pop()
    face['matrix'][1][3]=65
    assert not guide.guide([face,left],2,data,{})['joints']


def test_eccentric_set_explicit_rod_and_angle_are_distinct():
    items=[obj(3001,'Эксцентриковая стяжка 18мм'),obj(3001,'Шток эксцентрика'),
           obj(3001,'Эксцентрик'),obj(4001,'Уголок литой',obj(3001,'Шуруп 4x16'),obj(3001,'Шуруп 4x16'))]
    p=board(1,0)
    values=hw.inventory(hw.extract(archive(*items),[p])[p['group']])
    assert {v['type']:v['qty'] for v in values}==dict(eccentric=1,rod=1,cam=1,angle=1,screw=2)
    assert next(v for v in values if v['type']=='eccentric')['size']=='для плиты 18 мм'


def test_holder_origin_selects_only_one_hole_from_a_row_and_one_shelf_copy():
    p=side(1,18,[(66,h,0,5,8,2,1) for h in (170,200,230)])
    panels=[p]+[dict(panel(i+2,'Полка',[580,325,18],[[1,0,0,19],[0,0,1,h+2.5],[0,-1,0,346]],pos=10),
                     count=2,copy=i+1) for i,h in enumerate((200,230))]
    pin=dict(hw.identify(dict(Type=3001,Name='Полкодержатель\r95388')),refs=[[1,0],[1,1],[1,2]],origin=[18,200,66])
    data=dict(items=[pin],ambiguous=False,unknown=0)
    link,=guide.guide(panels,2,data,{})['joints']
    assert link['mounts'][0]['ends']==[[p['holes'][1]],[]]
    assert not guide.guide(panels,3,data,{})['joints']


def test_capture_back_before_closure_only_in_real_matching_groove():
    a,b=side(1,18,[]),side(2,618,[])
    back=panel(3,'Задняя стенка',[590,250,3],[[1,0,0,14],[0,1,0,10],[0,0,1,16.5]])
    face=board(4,350,'Фасад')
    cuts={'1':[dict(kind='groove',box=[[16,20],[0,300],[0,5]],along=1,axis=2,sign=1)]}
    result=guide.guide([a,b,back,face],3,{},cuts)
    assert result['joints'][0]['parts']==[0,2]
    titles=[s['title'] for s in result['steps']]
    assert titles.index('Вставить заднюю стенку в пазы')<titles.index('Замкнуть корпус')<titles.index('Проверить диагонали')<titles.index('Установить фасады')
    assert result['steps'][titles.index('Вставить заднюю стенку в пазы')]['parts']==[2]
    back['matrix'][2][3]=22
    assert not guide.guide([a,b,back],3,{},cuts)['joints']


def test_owner_and_printed_qr_recover_assembly_without_reissuing_or_exposing_customer_data(api,admin_user,settings,monkeypatch):
    monkeypatch.setenv('MF_B3D_OWNER_SHA256',sha256(admin_user['email'].encode()).hexdigest())
    monkeypatch.setenv('MF_B3D_STATION_SHA256','d'*64)
    monkeypatch.delenv('MF_B3D_STORAGE',raising=False)
    rid=api.post(URL,content=sample(separate=True),headers=HEADERS).json()['release_id']
    uri=URL+'/'+rid
    saved=api.get(uri).json()['parts']
    preview=api.get(uri+'/guide/2').json()
    assert preview['guide']['steps'] and api.get(uri+'/guide/0').status_code==404
    assert api.post(uri+'/publish',json={}).status_code==200
    key=api.post(uri+'/review',json={}).json()['review_key']
    with transaction(settings) as conn:
        old=conn.execute('UPDATE mf_label_releases SET view_extras=view_extras-%s::text WHERE release_id=%s RETURNING parts',
                         (hw.CACHE,UUID(rid))).fetchone()['parts']
    api.cookies.clear()
    assert api.get(uri+'/guide/2').status_code==401
    assert 'guide' not in api.post(URL+'/review',json={'token':key}).json()
    scan=api.post(URL+'/scan',json={'token':saved[1]['token']})
    assert scan.json()==preview and len(scan.json()['parts'])==2 and 'private' not in scan.text
    with transaction(settings) as conn:
        row=conn.execute('SELECT parts,view_extras FROM mf_label_releases WHERE release_id=%s',(UUID(rid),)).fetchone()
        assert old==row['parts'] and hw.CACHE in row['view_extras']
