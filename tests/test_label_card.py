"""Only bore the selected occurrence. The owner's full albums keep their separate path."""
from collections import Counter
from io import BytesIO

from pypdf import PdfReader

from backend.v2 import label_card as card, label_sheets as sheets


def panel(n, kind, dim, transform, bores=(), pos=None):
    a,b,_=dim
    return dict(no=n,name='private',kind=kind,dim=dim,matrix=transform,holes=list(bores),
                pos=str(pos or n),module='М5',group='1/М5',unit='1',count=1,copy=1,
                raw='private test material',rings=[[[0,0],[a,0],[a,b],[0,b]]],drawer=False,
                cuts=[],edges=[])


def side(n,x,bores):
    return panel(n,'Боковина левая' if n==1 else 'Боковина правая',[350,1270,18],
                 [[0,0,-1,x],[0,1,0,0],[1,0,0,0]],bores)


def scenes(panels,selected):
    view=sheets.module(panels,{},False)
    return view,next(s for s in view['solids'] if s['p']['no']==selected)


def pages(panels,n):
    doc=sheets.document('assembly',panels,{},n)
    return [p.extract_text() for p in PdfReader(BytesIO(doc.body)).pages]


def test_two_occurrences_share_position_but_not_shelf_drilling():
    heights=[200.25,430.5]
    panels=[side(i,x,[(d,h+t,z,5,8,2,sign) for d in (66,300) for h in heights for t in (-30,0,30)])
            for i,x,z,sign in [(1,18,0,1),(2,618,18,-1)]]
    for i,y in enumerate(heights):
        p=panel(i+3,'Полка',[582,325,18],[[1,0,0,18],[0,0,1,y+2.5],[0,-1,0,346]],pos=10)
        p.update(count=2,copy=i+1)
        panels.append(p)
    for i,h in enumerate(heights):
        view,chosen=scenes(panels,i+3)
        assert not card.connections(view,chosen)[1]
        for x in (18,600):
            for d in (66,300):
                for y in heights:
                    view['solids'].append(dict(kind='hardware',role='Держатель',p={},origin=[x,y,d],
                        box=[(x-8,x+8),(y-3,y+3),(d-4,d+4)]))
        links,mounts=card.connections(view,chosen)
        assert len(links)==len(mounts)==2
        drawings=card.operations(view,chosen['p'],mounts)
        assert len(drawings)==2
        assert all(v.other and len(v.holes)==2 and all(r[1]==h for r in v.holes) for v in drawings)
        assert drawings[0].du==-drawings[1].du
        assert all(v.v==1 and v.dv==1 for v in drawings)


def test_front_cups_and_only_the_corresponding_pairs():
    bores=[(313,y,0,5,1,2,1) for y in [84,116,444,476,900]]
    left=side(1,18,bores)
    front=panel(2,'Фасад',[600,700,18],[[1,0,0,0],[0,1,0,0],[0,0,1,350]],
                [(21,h,0,35,13,2,1) for h in (100,460)])
    view,chosen=scenes([left,front],2)
    assert not card.connections(view,chosen)[1]
    view['fittings']=[('Петля','1',0,2)]
    links,mounts=card.connections(view,chosen)
    assert len(links)==1 and mounts==[(left,bores[:4])]
    a,b=card.operations(view,front,mounts)
    assert a.project(front['holes'][0])==(579,100)
    assert b.project(bores[0])==(37,84)
    front['holes'][0]=(21,170,0,35,13,2,1)
    assert not card.connections(view,chosen)[1]


def test_mixed_sides_and_end_view_no_other_panels_or_coordinate_list():
    p=side(1,18,[(322,42,18,8,18,2,-1),(304,70.25,0,5,1,2,1),(74,0,9,5,34,1,1)])
    other=side(2,618,[(11,111,18,13,11,2,-1)])
    view,chosen=scenes([p,other],1)
    operations=card.operations(view,p,[])
    assert Counter(h for op in operations for h in op.holes)==Counter(p['holes'])
    first,*rest=pages([p,other],1)
    assert len(rest)==2 and '№1' in first
    content=' '.join(rest)
    for fragment in ('Ø8 сквозное','Торец L1','Ø5 глуб. 34','70,25','до центров','Пласть 2'):
        assert fragment in content
    for private in ('private','Ø13','Присадка фасадов','Опоры и дно','Координаты'):
        assert private not in content


def test_no_bores_or_too_many_never_outputs_partial_instructions():
    p=side(1,18,[])
    first,second=pages([p],1)
    assert 'не распознаны' in second
    p['holes']=[(30,2*i,0,3,7,2,1) for i in range(1,96)]
    first,second=pages([p],1)
    assert 'Слишком много групп' in second and 'Ø3' not in second
