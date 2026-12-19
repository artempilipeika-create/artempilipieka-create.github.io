"""Per-occurrence QR assembly. Draw only the bore entries belonging to that part or its proven mounts."""
from collections import defaultdict, Counter
from dataclasses import dataclass
from math import dist

from reportlab.lib.colors import HexColor, white

from . import label_sheets as sheet, label_marks
from .album_r05 import text, block, rule, DEEP, ACCENT, FOG, GOLD, LEFT, RIGHT, SPAN
from .label_model import apply
from .production_drawing_layout import paint_polygon
from .workshop_pdf import number, MUTED, paragraph
from .label_sheets import BLUE, SKY, MINT, GREY, dimensions, mark

CODES = (('W1','W2'), ('L1','L2'), ('Пласть 1','Пласть 2'))
SIDES = (('слева','справа'), ('снизу','сверху'), ('сзади','спереди'))
EDGES = (('ЛЕВЫЙ КРАЙ','ПРАВЫЙ КРАЙ'), ('НИЗ','ВЕРХ'), ('ЗАД','ПЕРЕД'))
LIGHT = HexColor('#A2B6B6')
WASH = HexColor('#F4F8F7')


def ref(p):
    copy = f"  ({p['copy']}/{p['count']})" if p['count']>1 else ''
    return f"№{mark(p)}  {sheet.role(p)}{copy}"


def exact(value):
    return f'{round(value,4):.4f}'.rstrip('0').rstrip('.').replace('.',',')


def match_edges(a,b):
    # A shared bounding plane alone is not evidence of a screw or a dowel.
    return [i for i in range(3) if
            min(abs(a[i][1]-b[i][0]),abs(b[i][1]-a[i][0]))<.05 and
            all(min(a[j][1],b[j][1])-max(a[j][0],b[j][0])>.1 for j in range(3) if j!=i)]


def axes(p,transform):
    return [transform(tuple(row[i] for row in p['matrix'])) for i in range(3)]


def bore(p,h,transform):
    start=transform(apply(p['matrix'],h[:3]))
    direction=axes(p,transform)[int(h[5])]
    end=tuple(v+h[6]*u*h[4] for v,u in zip(start,direction))
    return start,end


def connections(view,target):
    """Match only within this module. Keep touching neighbours separate from fasteners."""
    tr=sheet.frame(view['items'])
    p=target['p']
    own=[bore(p,h,tr) for h in p['holes'] if not label_marks.centre(h)]
    if len(own)>256 or sum(len(s['p'].get('holes',())) for s in view['solids'])>30000:
        return [],[]
    box=target['box']
    others=[s for s in view['solids'] if s['kind'] in ('case','drawer','front') and s is not target]
    links=[]
    mounts=[]
    touching=[]
    fittings=[s for s in view['solids'] if s['kind']=='hardware']
    feet=[s for s in fittings if s['role']=='Опора' and abs(s['origin'][1]-box[1][0])<.05
          and all(box[i][0]<s['origin'][i]<box[i][1] for i in (0,2))]
    if feet and p['kind']=='Дно':
        links.append(('Опоры под дном', f"Мест установки по модели — {len(feet)}. Крепление со стороны пола."))
    for s in others:
        q=s['p']
        touch=match_edges(box,s['box'])
        if not touch:
            continue
        touching.append(s)
        # Match axes across a common plane, allowing different drill sizes.
        hits=set()
        for i in touch:
            plane=box[i][0] if abs(box[i][0]-s['box'][i][1])<.05 else box[i][1]
            def keys(segments):
                return [pt for a,b in segments if all(abs(a[k]-b[k])<.01 for k in range(3) if k!=i)
                        for pt in (a,b) if abs(pt[i]-plane)<.05]
            ours=keys(own)
            if not ours:
                continue
            for point in keys(bore(q,h,tr) for h in q['holes'] if not label_marks.centre(h)):
                if any(dist(point,base)<.05 for base in ours):
                    hits.add(tuple(round(v,3) for v in point))
        if hits:
            links.append((ref(q),f"Совпадающих осей отверстий на стыке — {len(hits)}."))
    # Select shelf pins by the underside of this exact copy. Spare adjustment
    # rows have no holder at the hole and must not be included in this drawing.
    if p['kind']=='Полка' and not p['holes'] and abs(axes(p,tr)[2][1])>.999:
        for s in others:
            q=s['p']
            if not (q['kind'].startswith('Боковина') or q['kind'] in ('Перегородка','Стойка')):
                continue
            xb=s['box'][0]
            if min(abs(xb[1]-box[0][0]),abs(xb[0]-box[0][1]))>5:
                continue
            matches=[]
            for h in q['holes']:
                if h[5]!=2 or label_marks.centre(h):
                    continue
                a,b=bore(q,h,tr)
                if (abs(a[1]-b[1])>.02 or abs(a[2]-b[2])>.02 or
                    not box[2][0]<=a[2]<=box[2][1] or not 0<=box[1][0]-a[1]<=12):
                    continue
                if any(d['role']=='Держатель' and dist(d['origin'],a)<.08
                       and d['box'][1][1]>=box[1][0]-.1
                       and min(d['box'][0][1],box[0][1])>max(d['box'][0][0],box[0][0])
                       for d in fittings):
                    matches.append(h)
            if matches:
                mounts.append((q,matches))
                links.append((ref(q),f'Отверстий под держатели на уровне этой полки — {len(matches)}.'))
    # A cup and a matching symmetric pair of holes in a side panel.
    if target['kind']=='front' and any(a[0]=='Петля' for a in view['fittings']):
        cups=[bore(p,h,tr)[0] for h in p['holes'] if h[5]==2 and abs(h[3]-35)<.01]
        pairs=[]
        for s in others:
            q=s['p']
            if not cups or not q['kind'].startswith(('Боковина','Стойка','Перегородка')):
                continue
            found=[]
            for cup in cups:
                row=[]
                for h in q['holes']:
                    if h[5]!=2 or not 1<=h[3]<=6:
                        continue
                    a,b=bore(q,h,tr)
                    if (abs(abs(a[1]-cup[1])-16)<.06 and abs(a[0]-cup[0])<40 and
                        0<cup[2]-a[2]<100 and abs(a[0]-b[0])>.1 and
                        (a[0]-cup[0])*(b[0]-a[0])>0):
                        row.append((h,a))
                if (len(row)==2 and abs(row[0][1][2]-row[1][1][2])<.05
                    and abs(abs(row[0][1][1]-row[1][1][1])-32)<.05 and row[0][0][3:]==row[1][0][3:]):
                    found.extend(h for h,a in row)
            if len(found)==2*len(cups) and len({tuple(h) for h in found})==len(found):
                pairs.append((q,found))
        if len(pairs)==1:
            q,found=pairs[0]
            mounts.append((q,found))
            links.append((ref(q),f'Совпадение по осям петель — {len(cups)}. Сверьте ответные планки.'))
    if target['kind']=='drawer' or p['drawer']:
        for s in others:
            q=s['p']
            if q['unit']==p['unit'] and q['drawer'] and q['unit']!=p['group'].split('/')[0] and s not in touching:
                links.append((ref(q),'В том же ящике. Проверьте соединение с коробом.'))
    # A touching door does not fasten to every surface it covers.
    if not links:
        for s in touching:
            if target['kind']=='front' or (s['kind']=='front' and target['kind']!='drawer'):
                continue
            links.append((ref(s['p']),'Соседняя деталь по контуру. Крепёж уточнить по модели.'))
    return links,mounts


@dataclass
class View:
    panel: dict
    holes: list
    axis: int
    sign: int
    basis: tuple
    # Axis numbers and directions in the drawing. Right cross up points
    # towards the viewer, opposite to the direction the drill travels.
    u: int
    du: int
    v: int
    dv: int
    other: bool
    aligned: bool

    @property
    def size(self):
        return self.panel['dim'][self.u],self.panel['dim'][self.v]

    def project(self,h):
        w,d=self.size
        return (h[self.u] if self.du>0 else w-h[self.u],
                h[self.v] if self.dv>0 else d-h[self.v])

    def edge(self,idx,sign):
        vector=self.basis[idx]
        code=CODES[idx][int(sign>0)]
        if not self.aligned:
            return code
        i=max(range(3),key=lambda j:abs(vector[j]))
        return EDGES[i][int(sign*vector[i]>0)]+' · '+code

    def title(self):
        code=CODES[self.axis][int(self.sign<0)]
        if self.axis!=2:
            code='Торец '+code
        vector=self.basis[self.axis]
        j=max(range(3),key=lambda k:abs(vector[k]))
        side=' · вид '+SIDES[j][int(-self.sign*vector[j]>0)] if self.aligned else ''
        return code+side


def projection(p,axis,sign,holes,tr,other=False):
    base=axes(p,tr)
    aligned=all(max(map(abs,col))>.99999 for col in base)
    u,v=(axis+1)%3,(axis+2)%3
    if aligned:
        # Keep the cabinet upright, except for narrow end views.
        if abs(base[u][1])>.99 or (abs(base[v][1])<.01 and abs(base[v][0])>.99):
            u,v=v,u
        if axis!=2 and p['dim'][v]>3*p['dim'][u]:
            u,v=v,u
    dv=1
    if aligned:
        if abs(base[v][1])>.99:
            dv=1 if base[v][1]>0 else -1
        elif abs(base[u][0])>.99:
            du=1 if base[u][0]>0 else -1
            dv=-sign*du*(1 if u==(axis+1)%3 else -1)
    du=-sign*dv*(1 if u==(axis+1)%3 else -1)
    return View(p,holes,axis,sign,base,u,du,v,dv,other,aligned)

def operation(v,h):
    if label_marks.centre(h):
        return 'Только разметка'
    through=h[4]>=v.panel['dim'][v.axis]-.001
    return 'Ø'+exact(h[3])+(' сквозное' if through else ' глуб. '+exact(h[4]))


def operations(view,p,mounts):
    tr=sheet.frame(view['items'])
    drawings=[]
    for panel,entries in [(p,p['holes']),*mounts]:
        groups=defaultdict(list)
        for h in entries:
            groups[(int(h[5]),int(h[6]))].append(h)
        for (axis,sign),holes in sorted(groups.items(),key=lambda g:-g[0][0]):
            v=projection(panel,axis,sign,holes,tr,panel is not p)
            by_size=defaultdict(list)
            for h in holes:
                by_size[operation(v,h)].append(h)
            if len(holes)>12 or len(by_size)>2:
                groups_by_size=by_size.values()
            else:
                groups_by_size=[holes]
            for group in groups_by_size:
                points=sorted(group,key=lambda h:(v.project(h)[1],v.project(h)[0]))
                run=[]
                for h in points:
                    test=run+[h]
                    if any(len({round(a[i],4) for a in test})>10 for i in (v.u,v.v)) or len(run)>=32:
                        drawings.append(projection(panel,axis,sign,run,tr,panel is not p))
                        run=[]
                    run.append(h)
                if run:
                    drawings.append(projection(panel,axis,sign,run,tr,panel is not p))
    return drawings


def centre(c,x,y,caption,size=10,colour=DEEP):
    c.setFillColor(colour)
    c.setFont('SalesBold',size)
    c.drawCentredString(x,y,caption)


def arrow(c,x,y,v):
    c.setFillColor(BLUE)
    path=c.beginPath()
    path.moveTo(x,y)
    path.lineTo(x+v*5,y+1.65)
    path.lineTo(x+v*5,y-1.65)
    path.close()
    c.drawPath(path,stroke=0,fill=1)


def measure(c,x,y,size,points,vertical,reverse,pitch,font):
    """Nested dimensions from a single physical datum. No chained rounding."""
    c.saveState()
    c.translate(x,y)
    if vertical:
        c.rotate(90)
    side=1 if vertical else -1
    base=size if reverse else 0
    values=sorted(points,key=lambda k:abs(k-base))
    c.setStrokeColor(LIGHT)
    c.setLineWidth(.48)
    c.line(base,0,base,side*(len(values)*pitch+9))
    for j,key in enumerate(values):
        at=points[key][0]
        cross=points[key][1]
        z=side*((j+1)*pitch+5)
        c.setStrokeColor(LIGHT)
        c.setLineWidth(.43)
        c.setDash(2.6,2)
        c.line(at,-side*cross,at,0)
        c.setDash()
        c.line(at,0,at,z+side*2)
        c.setStrokeColor(BLUE)
        c.setLineWidth(.56)
        a,b=sorted((at,base))
        label=exact(key)
        glyph=c.stringWidth(label,'SalesBold',font)
        if b-a>glyph+14:
            c.line(a,z,b,z)
            arrow(c,a,z,1)
            arrow(c,b,z,-1)
            centre(c,(a+b)/2,z+2.6,label,font,BLUE)
        else:
            c.line(a-(glyph+13 if reverse else 7),z,b+(7 if reverse else glyph+13),z)
            arrow(c,a,z,-1)
            arrow(c,b,z,1)
            centre(c,a-glyph/2-9 if reverse else b+glyph/2+9,z+2.6,label,font,BLUE)
    c.restoreState()


def diagram(c,v,rect):
    x,y,width,height=rect
    w,h=v.size
    short=height<380
    font=9.5 if short else 11
    pitch=font+5
    specs=defaultdict(list)
    for hole in v.holes:
        specs[operation(v,hole)].append(v.project(hole))
    coords=[(round(a,4),round(b,4)) for pts in specs.values() for a,b in pts]
    reverse=min(q[0] for q in coords)>w/2
    if v.panel['kind'].startswith('Боковина') and v.aligned and abs(v.basis[v.u][2])>.999:
        # Use the same physical datum on opposing walls, regardless of which
        # face is towards the operator. Reference a front-only row from front.
        use_front=all((x if v.du*v.basis[v.u][2]>0 else w-x)>w/2 for x,y in coords)
        reverse=(v.du*v.basis[v.u][2]>0)==use_front
    xs={round(w-a if reverse else a,4) for a,b in coords}
    ys={b for a,b in coords}
    # A distant reference that all features share remains a single dimension.
    avail_w=width-92-len(ys)*pitch
    avail_h=height-137-len(xs)*pitch
    if avail_h<70:
        pitch=11
        font=8.5
        avail_h=height-123-len(xs)*pitch
    zoom=min(avail_w/w,avail_h/h)
    if zoom<=0:
        raise ValueError('invalid drawing area')
    sw,sh=zoom*w,zoom*h
    u=x+len(ys)*pitch+50+(avail_w-sw)/2
    b=y+len(xs)*pitch+21+(avail_h-sh)/2
    base_text=v.edge(v.u,v.du if reverse else -v.du)
    low_text=v.edge(v.v,-v.dv)
    top=y+height
    tag=('Ответная деталь' if v.other else 'Деталь с бирки')+'   /   '+ref(v.panel)
    text(c,x+3,top-12,tag,11,True,ACCENT,width-4)
    text(c,x+3,top-33,v.title(),14,True,DEEP,width-4)
    block(c,x,top-65,width,23,FOG)
    left=x+10
    for i,(name,pts) in enumerate(specs.items()):
        mark_only=name=='Только разметка'
        colour=GOLD if mark_only else (BLUE,ACCENT)[i]
        c.setFillColor(colour)
        if mark_only:
            centre(c,left+3,top-57,'+',14,colour)
        else:
            c.circle(left+3,top-53,3.8,stroke=0,fill=1)
        unit='' if mark_only or 'сквоз' in name else ' мм'
        text(c,left+13,top-57,f'{name}{unit}   ·   {len(pts)} шт.',10.6,True,colour,width/len(specs)-25)
        left+=width/len(specs)
    text(c,x+3,top-81,'Отсчёт от угла 0     '+base_text+'     /     '+low_text,9.5,True,MUTED,width-4)
    # Front/back and mirror conversions affect both the panel contour and bores.
    if v.axis==2:
        for i,ring in enumerate(v.panel['rings']):
            outline=[v.project((a,d,0)) for a,d in ring]
            paint_polygon(c,[(u+a*zoom,b+d*zoom) for a,d in outline],WASH if not i else white,
                          stroke=DEEP,width=1)
    else:
        paint_polygon(c,[(u,b),(u+sw,b),(u+sw,b+sh),(u,b+sh)],WASH,stroke=DEEP,width=1)
    sheet.dimension(c,u,b+sh+14,u+sw,b+sh+14,exact(w),extension=[(u,b+sh),(u+sw,b+sh)],size=10)
    sheet.dimension(c,u+sw+23,b,u+sw+23,b+sh,exact(h),extension=[(u+sw,b),(u+sw,b+sh)],size=10)
    dx={k:((w-k if reverse else k)*zoom,min(py for px,py in coords
               if abs((w-px if reverse else px)-k)<.0001)*zoom) for k in xs}
    dy={k:(k*zoom,min(px for px,py in coords if abs(py-k)<.0001)*zoom) for k in ys}
    measure(c,u,b,sw,dx,False,reverse,pitch,font)
    measure(c,u,b,sh,dy,True,False,pitch,font)
    for hole in v.holes:
        mark_only=label_marks.centre(hole)
        col=GOLD if mark_only else (BLUE,ACCENT)[list(specs).index(operation(v,hole))]
        a,d=v.project(hole)
        px,py=u+a*zoom,b+d*zoom
        r=3 if mark_only else max(1.7,hole[3]*zoom/2)
        c.setFillColor(white)
        c.setStrokeColor(col)
        c.setLineWidth(1.25)
        if not mark_only:
            c.circle(px,py,r,stroke=1,fill=1)
        c.setLineWidth(1.5 if mark_only else .7)
        c.line(px-r-1.6,py,px+r+1.6,py)
        c.line(px,py-r-1.6,px,py+r+1.6)
    bx=u+sw if reverse else u
    c.setFillColor(ACCENT)
    c.circle(bx,b,2.4,stroke=0,fill=1)
    centre(c,bx+(9 if reverse else -9),b-10,'0',9,ACCENT)


def enlarged_cup(c,view,p,x,width):
    """Show one actual cup pattern enlarged, using its own two fixing holes."""
    cups=[h for h in p['holes'] if h[5]==2 and abs(h[3]-35)<.01]
    if not cups:
        return
    v=projection(p,2,cups[0][6],cups,sheet.frame(view['items']))
    w,h=v.size
    cup=min(cups,key=lambda r:v.project(r)[1])
    cx,cy=v.project(cup)
    right=cx>w/2
    distance=w-cx if right else cx
    if not 17.5<=distance<=40 or not v.aligned:
        return
    pins=[b for b in p['holes'] if b[5:]==cup[5:] and b[3]<10
          and abs(v.project(b)[0]-cx)<15 and abs(v.project(b)[1]-cy)<39]
    pins.sort(key=lambda r:v.project(r)[1])
    if len(pins)!=2 or pins[0][3:5]!=pins[1][3:5]:
        return
    px,py=v.project(pins[0])
    tx,ty=v.project(pins[1])
    if abs(px-tx)>.01 or not (py+18<cy<ty-18):
        return
    sheet.heading(c,x,317,width,'Нижняя петля','УВЕЛИЧЕННЫЙ ФРАГМЕНТ')
    scale=2.1
    edge=x+171 if right else x+62
    direction=-1 if right else 1
    center=214
    lip=edge+direction*scale*distance
    screw=edge+direction*scale*(w-px if right else px)
    baseline=center+(py-cy)*scale
    block(c,min(edge,edge+direction*125),center-80,125,160,WASH)
    c.setStrokeColor(DEEP)
    c.setLineWidth(1.7)
    c.line(edge,center-80,edge,center+80)
    for hole in (cup,*pins):
        xx,yy=v.project(hole)
        xx=edge+direction*scale*(w-xx if right else xx)
        yy=center+(yy-cy)*scale
        radius=scale*hole[3]/2
        c.setStrokeColor(GOLD if hole is cup else BLUE)
        c.setLineWidth(1.15)
        if not label_marks.centre(hole):
            c.circle(xx,yy,radius,fill=0,stroke=1)
        c.line(xx-radius-3,yy,xx+radius+3,yy)
        c.line(xx,yy-radius-3,xx,yy+radius+3)
    side=edge+direction*126
    sheet.dimension(c,side,baseline,side,center+(ty-cy)*scale,exact(ty-py),
                    extension=[(screw,baseline),(screw,center+(ty-cy)*scale)],size=10)
    for xx,yy,ay,value in ((lip,center,113,distance),(screw,center+(ty-cy)*scale,292,w-px if right else px)):
        sheet.dimension(c,xx,ay,edge,ay,exact(value),extension=[(xx,yy),(edge,center+(80 if ay>center else -80))],size=10)
    text(c,x+213,264,'От петлевого края',12,True,DEEP,width-213)
    text(c,x+213,240,'До центра чашки   '+exact(distance)+' мм',10.6,True,GOLD,width-213)
    text(c,x+213,220,'До оси креплений   '+exact(w-px if right else px)+' мм',10.6,True,BLUE,width-213)
    text(c,x+213,193,'Между креплениями   '+exact(ty-py)+' мм',11,True,DEEP,width-213)
    paragraph(c,'Положение каждой петли по высоте показано на листе разметки.',x+213,166,width-221,10,False,MUTED)


def first(c,view,chosen,links,mounts,milling=False):
    p=chosen['p']
    selected=p['no']
    solids=view['solids']
    items=[s for s in solids if s is chosen or s['kind'] not in ('hardware','profile','guide')]
    # Hide unrelated doors in the exploded view when looking at internal parts.
    if chosen['kind']!='front':
        items=[s for s in items if s['kind']!='front' or (chosen['kind']=='drawer' and match_edges(chosen['box'],s['box']))]
    items.sort(key=lambda s:s is not chosen)
    sheet.heading(c,LEFT,697,625,'Сборка по позициям','РАЗНЕСЁННЫЙ ВИД')
    sheet.explosion(c,items,(LEFT,210,625,450),selected)
    block(c,LEFT,172,625,28,SKY)
    text(c,LEFT+11,181,'Синим выделена деталь с бирки     /     '+ref(p),12,True,BLUE,600)
    from .label_compass import strip
    strip(c,view,p)
    x=688
    width=RIGHT-x
    sheet.heading(c,x,697,width,'В собранном виде','СПЕРЕДИ')
    visible=[s for s in solids if s['kind']!='guide' or s is chosen]
    sheet.outline(c,visible,(x,434,width,241),(0,1),selected)
    sheet.heading(c,x,415,width,'К чему присоединяется','ПО МОДЕЛИ')
    y=382
    if chosen['kind']=='guide':
        text(c,x,y,'Контур наполнения из БАЗИС. Не изготавливать.',12,True,GOLD,width)
    elif not links:
        text(c,x,y,'Прямые соединения не определены.',12,True,GOLD,width)
        paragraph(c,'Сверьте узел по модели БАЗИС. По одному расположению детали нельзя установить вид крепежа.',x,y-12,width,11,False,MUTED)
    for i,(name,detail) in enumerate(links[:6]):
        block(c,x,y-22,width,41,MINT if i%2==0 else FOG)
        text(c,x+9,y+3,name,11.1,True,DEEP,width-15)
        text(c,x+9,y-13,detail,9.5,False,MUTED,width-15)
        y-=44
    if len(links)>6:
        text(c,x,112,'Другие примыкания показаны на разнесённом виде.',9,True,MUTED,width)
    if chosen['kind']=='front' and len(links)==1 and mounts:
        enlarged_cup(c,view,p,x,width)
    if chosen['kind']=='case' and p['kind']=='Полка' and mounts and len(links)<=3:
        shelf=chosen['box'][1][0]-view['box'][1][0]
        text(c,x,219,'Низ полки над нижней точкой модуля',11,True,DEEP,width)
        text(c,x,186,exact(shelf)+' мм',21,True,BLUE,width)
        text(c,x,155,'Это высота полки. Оси держателей показаны на следующем листе.',10,False,MUTED,width)
    note='На следующем листе показана разметка выбранного экземпляра.'
    if chosen['kind']=='guide':
        note='Условный контур наполнения. Не передавайте в распил или сверление.'
    elif mounts and not p['holes']:
        note='Установите держатели по следующему листу и уложите на них полку. В самой полке отверстия не предусмотрены.'
    elif not p['holes']:
        note='В детали не распознаны отверстия. На втором листе показано её положение в модуле.'
    elif mounts:
        note='Для петель сверьте сторону открывания. Разметка фасада и отверстия под ответные планки показаны далее.'
    if milling:
        note=('На следующих листах показаны присадка и фрезеровка. Сверьте сторону обработки на каждом виде.'
              if p['holes'] or mounts else 'На следующем листе показана обработка детали. Отверстия на самой детали не распознаны.')
    if p.get('technical') and chosen['kind']!='guide':
        note=f"Служебных точек исключено — {p['technical']}. По ним не сверлить. "+note
    block(c,LEFT,57,SPAN,37,MINT)
    text(c,LEFT+10,71,note,11,True,DEEP,SPAN-18)


def placement(c,view,chosen,complex_layout=False):
    p=chosen['p']
    for i,(name,axis) in enumerate((('Спереди',(0,1)),('Справа',(2,1)))):
        x=LEFT+i*570
        sheet.heading(c,x,692,540,name,'ВЫБРАННАЯ ДЕТАЛЬ')
        sheet.outline(c,view['solids'],(x,210,535,453),axis,p['no'])
    block(c,LEFT,146,SPAN,44,SKY)
    a=chosen['box']
    b=view['box']
    caption='Положение от границ модуля     ·     слева '+exact(a[0][0]-b[0][0])+' мм     ·     снизу '+exact(a[1][0]-b[1][0])+' мм     ·     от переднего края '+exact(b[2][1]-a[2][1])+' мм'
    text(c,LEFT+12,163,caption,12,True,BLUE,SPAN-22)
    warning=('Условный контур. Не передавайте в раскрой или присадку.' if chosen['kind']=='guide' else
             'Слишком много групп отверстий или выборок для двух листов. Разметку нужно открыть в БАЗИС.' if complex_layout else
             'Отверстия на этой детали не распознаны. Не переносите присадку с других позиций.')
    text(c,LEFT,110,warning,12,True,GOLD,SPAN)
    text(c,LEFT,85,'Перед установкой сверьте крепёж, пазы и способ соединения в БАЗИС.',11,False,MUTED,SPAN)

def manual(c,drawings,selected,continuation,milling=False):
    count=len(drawings)
    cols=1 if count==1 else 2
    rows=(count+cols-1)//cols
    width=(SPAN-(cols-1)*26)/cols
    height=(594-(rows-1)*15)/rows
    for i,op in enumerate(drawings):
        x=LEFT+(i%cols)*(width+26)
        y=705-(i//cols)*(height+15)-height
        diagram(c,op,(x,y,SPAN if count==3 and i==2 else width,height))
    if cols==2:
        c.setStrokeColor(GREY)
        c.setLineWidth(.55)
        c.line(LEFT+SPAN/2,705,LEFT+SPAN/2,705-height if count==3 else 111)
    if rows>1:
        rule(c,LEFT,705-height-8,RIGHT)
    block(c,LEFT,55,SPAN,45,MINT)
    notice='Все размеры даны до центров от угла 0 в миллиметрах. Не складывайте размеры. Печатный лист не является шаблоном 1:1.'
    if any(v.other for v in drawings) and selected['kind']=='Полка':
        notice='Отмечены только места опор этого экземпляра. На полке сверлений нет. Размеры от угла 0 до центров, масштаб условный.'
    text(c,LEFT+10,81,notice,10.6,True,DEEP,SPAN-22)
    check='Перед работой сверьте кромки, сторону входа и глубину в БАЗИС.'
    if continuation:
        check='Часть отверстий показана на третьем листе. До сверления сверьте оба листа, кромки и сторону входа в БАЗИС.'
    if any(label_marks.centre(h) for v in drawings for h in v.holes):
        check=('Продолжение на следующем листе. ' if continuation else '')+'Крест без окружности — только разметка центра. Диаметр и глубина сверления не заданы.'
    if milling:
        check='Фрезеровка на следующем листе. '+check
    text(c,LEFT+10,64,check,9.8,False,MUTED,SPAN-22)


def unavailable(c,view,chosen):
    placement(c,view,chosen,complex_layout=True)


def add_card(album,view,selected,cuts=None):
    from . import label_machining, label_milling
    chosen=next((s for s in view['solids'] if s['p'].get('no')==selected),None)
    if chosen is None:
        # 0.1 mm guides are suppressed in general views but may have a label.
        guide=next(p for p in view['items'] if p['no']==selected)
        tr=sheet.frame(view['items'])
        pts=[tr(v) for v in sheet.points(guide)]
        chosen=dict(p=guide,points=pts,box=sheet.bounds(pts),kind='guide',role=None)
        view=dict(view,solids=[*view['solids'],chosen])
    p=chosen['p']
    identity=f"{p['module']}   /   {ref(p)}"
    dim=dimensions(p['dim'])+' мм'
    guide=chosen['kind']=='guide'
    links,mounts=([],[]) if guide else connections(view,chosen)
    native=[]
    proven=defaultdict(list)
    for pair in view.get('guide',{}).get('joints',[]):
        side=next(i for i,j in enumerate(pair['parts']) if view['items'][j]['no']!=selected)
        other=view['items'][pair['parts'][side]]
        counts=Counter()
        for item in pair['mounts']:
            desc=' '.join(t for t in (item['name'],item['size'],'арт. '+item['sku'] if item['sku'] else '') if t)
            counts[desc]+=1
            if (item['type']=='pin' and p['kind']=='Полка' and not p['holes']
                    or item['type']=='hinge' and chosen['kind']=='front'):
                proven[other['no']].extend(item['ends'][side])
        native.append((ref(other),'   ·   '.join(name if name.endswith(' · технолог') else f'{name} — {n}' for name,n in counts.items())))
    if native:
        links=native+[(a,b) for a,b in links if a not in {name for name,_ in native} and 'Соседняя' not in b]
    if proven:
        mounts=[(q,proven[q['no']]) for q in view['items'] if proven.get(q['no'])]
    drawings=[] if guide else operations(view,p,mounts)
    if not cuts and not guide and label_machining.needed(p):
        cuts=[dict(kind='check')]
    album.add(identity,dim+'    ·    Разнесённый вид и место установки',first,view,chosen,links,mounts,bool(cuts) and not guide)
    if guide:
        album.add(identity,dim+'    ·    Условный контур. Не сверлить.',placement,view,chosen)
        return
    if cuts:
        label_milling.pages(album,view,p,identity,dim,drawings,cuts)
        return
    if not drawings:
        album.add(identity,dim+'    ·    Установка в модуле',placement,view,chosen)
        return
    if len(drawings)>8 or sum(len(v.holes)*sum(map(len,v.panel['rings'])) for v in drawings)>1200000:
        # Never pass off a truncated drilling schedule as a complete one.
        album.add(identity,dim+'    ·    Сложная присадка',unavailable,view,chosen)
        return
    limit=2 if len(drawings)<=4 else (len(drawings)+1)//2
    for index in range(0,len(drawings),limit):
        batch=drawings[index:index+limit]
        title='Ручная присадка' if p['holes'] else 'Установка на держатели'
        caption=title+'    ·    Размеры до центров отверстий в мм    ·    Вид со стороны сверления'
        if len(drawings)>limit:
            caption+=f'    ·    Часть {1+index//limit} из 2'
        album.add(identity,caption,manual,batch,p,index+limit<len(drawings))
