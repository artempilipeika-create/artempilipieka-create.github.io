"""Installation sheets use occurrences in the checked BZ85 archive, never the owner's live project."""
from hashlib import sha256
from io import BytesIO

import pytest
from pypdf import PdfReader

from backend.v2 import label_guide as guide, label_hardware as hw, label_install_joints as joins
from backend.v2 import label_install_native as native, label_mount_pdf as pdf
from tests.stage03.test_api import api, admin_user, settings
from tests.test_label_card import panel, side
from tests.test_label_assembly import board
from tests.test_workshop_labels import HEADERS, URL, sample


@pytest.mark.parametrize('name',('Blum LEGRABOX','IQ LineBox','AQ LineBox','Slimbox','Slim Evolution','Slide Box'))
def test_two_drawers_are_independent_despite_identical_position_and_different_setbacks(name):
    parts=[side(1,18,[(313,39,0,3,1,2,1),(306,609,0,2,10,2,1)])]
    data=dict(items=[],panels={},ambiguous=False,unknown=0)
    for i,desc in enumerate(('Шуфляда','Внутренний ящик')):
        k=i+2
        info=native.context([(1,'Ящик под технику'),(k,desc+' '+name)])
        data['panels'][str(k)]=info
        parts.append(dict(board(k,100+i),drawer=True,unit=str(k),copy=k-1,count=2,pos='18'))
        data['items'].append(dict(type='slide',sku='123',name='Направляющая',size='',unit='шт.',refs=[[1,i]],fit=info))
    a,b=guide.guide(parts,3,data,{})['cards']
    assert name in a['title'] and 'Внутренняя' in a['title'] and a['related'] and not b['related']
    assert a['views'][0]['dots']==[[44,609,2,10]] and b['views'][0]['dots']==[[37,39,3,1]]
    assert 'Только разметка' in str(b) and 'Ø3' not in str(b)
    assert 'private' not in str(a) and 'fit' not in str(a)
    assert 'drawer' not in native.context([(1,'Ящик под технику')])


def test_sink_drawer_split_and_single_contour_are_different():
    panels=[board(n,30*n) for n in (1,2)]
    meta=native.context([(1,'тумба'),(2,'П-образный ящик под мойку IQ LineBox')])
    data=dict(items=[],panels={'1':meta,'2':meta},ambiguous=False,unknown=0)
    assert 'Две секции' in str(guide.guide(panels,2,data,{})['cards'])
    assert 'сифона' in str(guide.guide(panels[:1],1,data,{})['cards'])


@pytest.mark.parametrize('variant',['Накладная','Вкладная','Полунакладная','Фальшпетля','Угловая','Витрина'])
def test_fitting_types_and_actual_gap(variant):
    p=board(1,90,'Фасад',[(20,50,0,35,12,2,1)])
    q=board(2,90,'Фасад')
    q['matrix'][0][3]=253.5
    v=dict(Type=3001,Name='Петля '+variant+' private\r'+('71T950A' if variant=='Витрина' else '901'))
    item=dict(hw.identify(v),refs=[[1,0]])
    from backend.v2.label_model import IDENTITY
    native.specialise(item,[],v,IDENTITY)
    c=guide.guide([p,q],1,dict(items=[item],ambiguous=False,unknown=0),{})['cards'][0]
    assert c['title'].startswith(variant)
    assert 'Зазор справа до №2 — 3,5 мм.' in c['views'][0]['notes']
    assert 'по высоте' in str(c) and 'по ширине' in str(c) and 'по глубине' in str(c)


def test_frame_filters_virtual_cup_and_attaches_only_matching_plate():
    p=panel(1,'Деталь',[280,680,4],[[1,0,0,10],[0,1,0,10],[0,0,1,15]])
    meta={'1':dict(frame=100)}
    rails=[[(x,x+19),(0,700),(0,20)] for x in (0,281)]+[[(0,300),(y,y+19),(0,20)] for y in (0,681)]
    hinge=dict(type='hinge',refs=[],fit=dict(at=[16,90,0]),profileHoles=[
        [[12,76,0],[0,0,1],6,10],[[12,104,0],[0,0,1],6,10],[[22,90,0],[0,0,1],35,12]])
    plate=dict(type='plate',sku='175H3100',refs=[[2,0]],fit=dict(at=[16,90,0]))
    joins.frames([p],dict(panels=meta,items=[hinge,plate]),rails,{1:[(10,290),(10,690),(15,19)]})
    assert hinge['frameNo']==1 and hinge['refs']==[[2,0]]
    assert [h[2] for h in hinge['profileHoles']]==[6,6]
    assert meta['1']['frameBox']==[(0,300),(0,700),(0,20)]


def test_catalogue_uses_exact_codes_and_no_embedded_links():
    types=set()
    for sku,(kind,series,_) in native.catalogue().items():
        obj=hw.identify(dict(Type=3001,Name='private https://invalid.local\r'+sku))
        assert obj['type']==kind and obj['sku']==sku and series in obj['name']
        if sku in native.MANUALS:
            assert native.doc(kind,sku).startswith('https://')
        types.add(kind)
    assert {'magic','cargo','rack','basket'}<=types
    assert native.doc('rack','38402') and not native.doc('rack','100000000')
    a=side(1,18,[(313,86,0,5,9,2,1),(306,680,0,2,10,2,1)])
    device=hw.identify(dict(Type=3001,Name='Сушка\r38402'))
    c,=guide.guide([a],1,dict(items=[dict(device,refs=[[1,0]])],ambiguous=False,unknown=0),{})['cards']
    assert c['views'][0]['dots']==[[37,86,5,9]] and c['link']==native.MANUALS['38402']


def test_sided_cargo_and_grouped_aks_skus(monkeypatch):
    for code,kind in [('112\xa0521','cargo'),('112 512','cargo'),('122\u202f345','rack'),
                      ('113495','cargo'),('114070','cargo'),('115609','cargo')]:
        item=hw.identify(dict(Type=4001,Name='Комплект\r'+code))
        assert item['type']==kind and item['sku']==''.join(code.split())
    assert native.doc('cargo','113495')==native.MANUALS['113495-left']
    monkeypatch.delitem(native.MANUALS,'113495-right')
    assert not native.doc('cargo','113495')
    assert hw.article(['Направляющая','750.4501S\xa0012'])=='750.4501S'


def test_back_step_direction_and_additional_fasteners_not_invented():
    a,b=side(1,18,[]),side(2,618,[])
    back=panel(3,'Задняя стенка',[590,250,3],[[1,0,0,14],[0,1,0,10],[0,0,1,16.5]])
    cuts={'1':[dict(kind='groove',box=[[16,20],[0,300],[0,5]],along=1,axis=2,sign=1)]}
    result=guide.guide([a,b,back],3,{},cuts)
    c=result['cards'][0]
    assert 'пласть 2' in str(c) and 'Шаг 3.' in str(c) and 'не подтверждён' in str(c)
    assert 'Ширина 4 · глубина 5' in str(c) and 'от W1 — 16' in str(c)
    back['matrix'][2][3]=22
    assert 'Посадка в паз не подтверждена' in str(guide.guide([a,b,back],3,{},cuts)['cards'])


@pytest.mark.parametrize('shift,count',[(0,2),(1,0)])
def test_two_worktops_need_collinear_opposed_channels_not_only_matching_diameter(shift,count):
    ps=[]
    groups={}
    cuts={}
    for n,start,sign in ((1,0,1),(2,200+shift,-1)):
        p=panel(n,'Столешница',[100,500,38],[[sign,0,0,start],[0,0,1,860],[0,-sign,0,500 if n==1 else 0]],
                [(50,t,0,35,20,2,1) for t in (100,400)])
        p['group']=str(n)+'/СТ'+str(n)
        ps.append(p)
        groups[p['group']]=dict(panels={str(n):dict(euro=True)},ambiguous=False,unknown=0,
                                items=[dict(type='socket',sku='13267',refs=[[n,i]]) for i in range(2)])
        cuts[str(n)]=[dict(kind='groove',box=[[55,100],[y-4,y+4],[0,20]],along=0,axis=2,sign=1) for y in (100,400)]
    joins.prepare(groups,ps,cuts,[])
    assert sum(v['qty'] for g in groups.values() for v in hw.inventory(g))==count
    if count:
        for i in (1,2):
            album=pdf.document('assembly',ps,{hw.CACHE:groups},i,0)
            pages=PdfReader(BytesIO(album.body)).pages
            assert len(pages)==2 and '13267' in pages[0].extract_text() and 'private' not in pages[0].extract_text()
    else:
        assert not any('details' in g for g in groups.values())


def test_double_filler_and_touching_plinths():
    a,b=board(1,0),board(2,18)
    group=a['group']
    for k in ('filler','plinth','cornice'):
        data=dict(panels={str(n):{k:True} for n in (1,2)},items=[])
        joins.prepare({group:data},[a,b],{},[])
        assert data['details'][0]['kind']==k
        if k=='filler':
            assert 'Двойная планка' in str(data['details'])
    assert not joins.touch([(0,2)]*3,[(2,3)]*3)


def test_independent_detail_pdf_scope_for_printed_label_and_owner(api,admin_user,settings,monkeypatch):
    monkeypatch.setenv('MF_B3D_OWNER_SHA256',sha256(admin_user['email'].encode()).hexdigest())
    monkeypatch.setenv('MF_B3D_STATION_SHA256','d'*64)
    monkeypatch.delenv('MF_B3D_STORAGE',raising=False)
    rid=api.post(URL,content=sample(separate=True),headers=HEADERS).json()['release_id']
    uri=URL+'/'+rid
    saved=api.get(uri).json()['parts']
    assert api.post(uri+'/publish',json={}).status_code==200
    owner=uri+'/sheets/assembly?panel=1&detail=0'
    assert api.get(owner).content.startswith(b'%PDF')
    api.cookies.clear()
    assert api.get(owner).status_code==401
    url=URL+'/sheets/assembly?detail='
    data={'token':saved[0]['token']}
    assert api.post(url+'0',json=data).content.startswith(b'%PDF')
    assert api.post(url+'-1',json=data).status_code==404
    assert api.post(url+'10',json=data).status_code==404
    assert api.post(url+'0&panel=1',json={'token':saved[-1]['token']}).status_code==404
