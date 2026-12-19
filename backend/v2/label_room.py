"""Installation plan measured from the envelope of one archived panel set."""
from itertools import combinations

from fastapi import Response

from . import label_hardware as hw, label_marks, label_route, label_sheets as s
from .label_install_joints import overlap
from .label_mounts import mm, ref
from .security import error

PHASES=[
    ('Пенал','Проверьте вертикаль и высоту. Сверьте положение соседних корпусов.'),
    ('Угол','Проверьте прямой угол и положение доборов до стягивания ряда.'),
    ('Нижний ряд','Выставьте опоры и общий уровень. Проверьте диагонали.'),
    ('Верхний ряд','Проверьте высоту и положение навесов. Выберите крепёж под материал стены.'),
    ('Столешница','Проверьте опирание и контуры до соединения стыков.'),
    ('Цоколь','Подгоните торцы после выравнивания опор.'),
    ('Карниз','Проверьте стыки, примыкания и зазор до потолка.'),
    ('Добор','Проверьте зазор и возможность открывания фасадов.'),
]


def build(parts,extra):
    groups=label_route.grouped(parts)
    solids=[p for p in parts if not label_marks.guide(p)]
    if not solids or len(groups)>300:
        error(413,'LABEL_DRAWING_SIZE')
    total=s.bounds(v for p in solids for v in s.points(p))
    base=[t[0] for t in total]
    def relative(vector):
        return [round(x-d,3) for x,d in zip(vector,base)]
    units=[]
    boxes={}
    for key,all_parts in groups.items():
        ps=[p for p in all_parts if not label_marks.guide(p)]
        if not ps:
            continue
        data=extra.get(hw.CACHE,{}).get(key,{})
        info=data.get('panels',{})
        box=s.bounds(q for p in ps for q in s.points(p))
        xyz=relative([a[0] for a in box])
        dims=[round(a,3) for a in s.extent(box)]
        def tagged(k):
            return any(meta.get(k) for meta in info.values())
        roles={s.role(p) for p in ps}
        rails=[dict(at=relative(v['railAt']),sku=v['sku']) for v in data.get('items',()) if v.get('railAt')]
        high=bool(rails) or any(t['type']=='hanger' for t in data.get('items',())) or xyz[1]>900
        phase=(4 if roles=={'Столешница'} else 5 if roles=={'Цоколь'} or all(info.get(str(p['no']),{}).get('plinth') for p in ps)
               else 6 if roles=={'Карниз'} or all(info.get(str(p['no']),{}).get('cornice') for p in ps)
               else 7 if all(info.get(str(p['no']),{}).get('filler') for p in ps)
               else 0 if tagged('tower') or dims[1]>=1700 and xyz[1]<300 else 3 if high else 1 if tagged('corner') else 2)
        pick=ps[0]['no']
        boxes[pick]=box
        notes=[]
        for p in ps:
            meta=info.get(str(p['no']),{})
            if phase<4 and (s.role(p) in ('Столешница','Цоколь','Карниз','Фальшпланка') or meta.get('cornice') or meta.get('filler')):
                bounds=s.bounds(s.points(p))
                level=bounds[1][0]-base[1]+(extra.get('room_base') or [0,0,0])[1]
                notes.append(s.role(p)+' '+ref(p)+' · низ '+mm(level)+' · '+s.dimensions(s.extent(bounds))+' мм')
        for d in data.get('details',()):
            notes.append(d['title'])
        units.append(dict(pick=pick,code=label_route.code(all_parts),phase=phase,stage=PHASES[phase][0],
                          tip=PHASES[phase][1],at=xyz,size=dims,rails=rails,notes=list(dict.fromkeys(notes)),joins=[]))
    units.sort(key=lambda q:(q['phase'],q['at'][0],q['at'][2],q['at'][1]))
    for a,b in combinations(units,2):
        u,v=boxes[a['pick']],boxes[b['pick']]
        spans=[overlap(x,y) for x,y in zip(u,v)]
        for k,gap in enumerate(spans):
            if gap>.1 or gap<-200 or not all(q>1 for j,q in enumerate(spans) if j!=k):
                continue
            desc=('Касание габаритов' if abs(gap)<=.1 else 'Зазор '+mm(-gap)+' мм')+' · '+['по ширине','по высоте','по глубине'][k]
            for first,second in ((a,b),(b,a)):
                first['joins'].append(second['code']+' · '+desc)
    return dict(units=units,size=[round(a,3) for a in s.extent(total)],
                base=extra.get('room_base'),note='База габаритов — левый, нижний и задний предел панелей. Порядок установки рекомендательный. Сверьте помещение по месту. Примыкание не подтверждает стяжку.')


def describe(plan,q):
    xyz=['слева','снизу','сзади'] if plan['base'] is None else ['от левой стены','от пола','от задней стены']
    base=plan['base'] or [0,0,0]
    def at(t):
        return ' · '.join(a+' '+mm(value+d) for a,value,d in zip(xyz,t,base))+' мм'
    return [at(q['at']),q['tip']]+['Шина '+rail['sku']+' · '+at(rail['at']) for rail in q['rails']]+q['joins']+q['notes']


def paint(c,plan,rows):
    from .album_r05 import LEFT, RIGHT
    w=518
    for top,axis,name in [(693,2,'План сверху'),(390,1,'Вид спереди')]:
        s.heading(c,LEFT,top,w,name,'ВСЕ МОДУЛИ')
        width,height=plan['size'][0],plan['size'][axis]
        scale=min((w-55)/width,207/height)
        x=LEFT+(w-width*scale)/2
        y=top-144-height*scale/2
        numbers={q['pick']:n for n,q,_ in rows}
        badges=[]
        for m in sorted(plan['units'],key=lambda t:t['pick'] in numbers):
            u=x+m['at'][0]*scale
            v=y+(m['at'][axis] if axis==1 else height-m['at'][2]-m['size'][2])*scale
            a,b=m['size'][0]*scale,m['size'][axis]*scale
            active=m['pick'] in numbers
            c.setStrokeColor(s.BLUE if active else s.GREY)
            c.setLineWidth(1.7 if active else .7)
            c.rect(u,v,a,b,fill=0)
            if active:
                options=[(u+a*fx,v+b*fy) for fx,fy in ((.5,.5),(.25,.5),(.75,.5),(.5,.2),(.5,.8))]
                spot=next(((cx,cy) for cx,cy in options if not any(abs(cx-x)<24 and abs(cy-y)<17 for x,y,_ in badges)),None)
                if spot:
                    badges.append((*spot,numbers[m['pick']]))
            for rail in m['rails']:
                rx=x+scale*rail['at'][0]
                ry=y+scale*(rail['at'][axis] if axis==1 else height-rail['at'][axis])
                c.setFillColor(s.GOLD)
                c.circle(rx,ry,2.4,stroke=0,fill=1)
        for cx,cy,n in badges:
            s.block(c,cx-10,cy-7,20,14,s.SKY)
            s.text(c,cx-3*len(str(n)),cy-3,str(n),10,True,s.BLUE,19)
        s.text(c,LEFT,top-275,'По габаритам · '+mm(width)+' × '+mm(height)+' мм     /     Цифры — порядок установки',10,True,s.DEEP)
    right=LEFT+w+30
    s.heading(c,right,693,RIGHT-right,'Порядок установки','ПРИВЯЗКИ В ММ')
    y=667
    for n,q,lines in rows:
        s.block(c,right,y-8,RIGHT-right,22,s.SKY)
        s.text(c,right+6,y-1,str(n)+'. '+q['code']+' · '+q['stage']+'    /    '+s.dimensions(q['size'])+' мм',11,True,s.DEEP,RIGHT-right-12)
        y-=25
        for line in lines:
            s.text(c,right+6,y,line,9.5,False,s.DEEP,RIGHT-right-12)
            y-=14
        y-=20
    s.text(c,LEFT,71,'Охра · точка установки шины из модели, не сверление стены. Размеры Ш × В × Г по габаритам панелей.',10,True,s.GOLD)
    s.text(c,LEFT,52,plan['note'],9,False,s.MUTED,RIGHT-LEFT)


def document(plan):
    s.fonts()
    album=s.Album('Карта помещения','БАЗИС','Монтаж')
    album.edition=True
    add_map(album,plan)
    return Response(album.pdf(),media_type='application/pdf',headers={
        'Content-Disposition':'attachment; filename="MF-installation-plan-A3.pdf"','Cache-Control':'private, no-store'})


def add_map(album,plan):
    entries=[]
    for n,q in enumerate(plan['units'],1):
        lines=describe(plan,q)
        for i in range(0,len(lines),30):
            entries.append((n,q if not i else dict(q,stage=q['stage']+' · продолжение'),lines[i:i+30]))
    if len(entries)>600:
        error(413,'LABEL_DRAWING_SIZE')
    while entries:
        rows=[]
        space=567
        while entries and space>=45+14*len(entries[0][2]):
            rows.append(entries.pop(0))
            space-=45+14*len(rows[-1][2])
        album.add('Монтаж · '+s.dimensions(plan['size'])+' мм',
                  'Указаны расстояния от стен и пола по введённым отступам.' if plan['base'] is not None
                  else 'Размеры от габарита мебели. Отступы от стен и пола не заданы.',
                  paint,plan,rows)
