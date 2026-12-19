"""Views, dimension lines and cross-sections of the selected panel only."""
from reportlab.lib.colors import HexColor, white

from . import label_card as card, label_sheets as sheet
from .album_r05 import text, block, rule, DEEP, ACCENT, FOG, LEFT, RIGHT, SPAN
from .label_card import exact, centre, arrow, LIGHT, WASH
from .label_sheets import BLUE, MINT, GREY
from .production_drawing_layout import paint_polygon
from .workshop_pdf import MUTED

INK = HexColor('#98430D')
FILL = HexColor('#FFE3C0')
TITLES = dict(groove='Паз в пласти', edge='Паз в торце', rebate='Четверть',
              bevel='Запил 45°', window='Сквозной вырез', outline='Фрезеровка контура')


def span(c, base, start, end, distance, level, vertical=False, font=10):
    """Dimension a span with the value outside the arrows for very small widths."""
    if distance <= 0:
        return
    c.saveState()
    c.translate(*base)
    if vertical:
        c.rotate(90)
    left, right = sorted((start,end))
    label = exact(distance)
    width = c.stringWidth(label,'SalesBold',font)
    c.setStrokeColor(LIGHT)
    c.setLineWidth(.5)
    for x in (left,right):
        c.line(x,0,x,level+(3 if level>0 else -3))
    c.setStrokeColor(BLUE)
    c.setLineWidth(.7)
    if right-left > width+13:
        c.line(left,level,right,level)
        arrow(c,left,level,1)
        arrow(c,right,level,-1)
    else:
        c.line(left-8,level,right+8,level)
        arrow(c,left,level,-1)
        arrow(c,right,level,1)
    centre(c,(left+right)/2,level+3,label,font,BLUE)
    c.restoreState()


def hatch(c, pts):
    """The hatched area is removed. Keep it legible in monochrome printing."""
    c.saveState()
    path = c.beginPath()
    path.moveTo(*pts[0])
    for q in pts[1:]:
        path.lineTo(*q)
    path.close()
    c.setFillColor(FILL)
    c.setStrokeColor(INK)
    c.setLineWidth(1)
    c.drawPath(path,stroke=1,fill=1)
    c.clipPath(path,stroke=0)
    x,y = map(min,zip(*pts))
    u,v = map(max,zip(*pts))
    c.setLineWidth(.48)
    h = v-y
    for i in range(0,int(u-x+h)+1,6):
        c.line(x-h+i,y,x+i,v)
    c.restoreState()


def rectangle(x,y,w,h):
    return [(x,y),(x+w,y),(x+w,y+h),(x,y+h)]


def annotate(c,panel,v,rect,op,small):
    """Plan seen from the actual entry surface. Reference the nearer edge."""
    x,y,width,height = rect
    w,h = v.size
    k = min((width-101)/w,(height-89)/h)
    sw,sh = w*k,h*k
    x += (width-sw)/2
    y += (height-sh)/2
    font = 9 if small else 11
    def xy(pt):
        u,d = v.project(pt)
        return x+k*u,y+k*d
    if v.axis==2:
        for i,ring in enumerate(panel['rings']):
            paint_polygon(c,[xy(pt) for pt in ring],white if i else WASH,stroke=DEEP,width=1)
    else:
        paint_polygon(c,rectangle(x,y,sw,sh),WASH,stroke=DEEP,width=1)
    a,b = [xy(pt) for pt in zip(*op['box'])]
    l,r = sorted((a[0],b[0]))
    bot,top = sorted((a[1],b[1]))
    hatch(c,rectangle(l,bot,r-l,top-bot))
    span(c,(x,y+sh),0,sw,w,16,font=font)
    span(c,(x+sw,y),0,sh,h,-23,True,font)
    zeros = []
    for axis,sign,total,lo,hi,base,vertical in (
            (v.u,v.du,sw,l-x,r-x,(x,y),False),
            (v.v,v.dv,sh,bot-y,top-y,(x,y),True)):
        start,stop = op['box'][axis]
        size = panel['dim'][axis]
        reverse = (start > size-stop) != (sign < 0)
        origin = total if reverse else 0
        zeros.append(origin)
        across = axis!=op['along']
        # A groove is located by its closest wall; its width is shown in section.
        # Along the run locate the closed end, even when the opposite end is open.
        if across:
            d = min(start,size-stop)
            if d > 0:
                span(c,base,origin,hi if reverse else lo,d,18 if vertical else -18,vertical,font)
        elif start>0 or stop<size:
            run = stop-start
            span(c,base,lo,hi,run,17 if vertical else -17,vertical,font)
            gap = min(start,size-stop)
            if not gap:
                gap = max(start,size-stop)
                reverse = not reverse
                origin = total if reverse else 0
                zeros[-1] = origin
            span(c,base,origin,hi if reverse else lo,gap,33 if vertical else -33,vertical,font)
    u,d = zeros
    c.setFillColor(ACCENT)
    c.circle(x+u,y+d,2.4,stroke=0,fill=1)
    centre(c,x+u+(10 if u else -10),y+d+(7 if d else -8),'0',9,ACCENT)


def section_reversed(v,op):
    cross = 3-op['axis']-op['along']
    lo,hi = op['box'][cross]
    sign = v.du if cross==v.u else v.dv
    return (lo > v.panel['dim'][cross]-hi) != (sign < 0)


def interruption(c,x,y,extent,vertical=True):
    """Mark omitted material rather than depicting a distant wall as adjacent."""
    c.saveState()
    c.translate(x,y)
    if not vertical:
        c.rotate(90)
    c.setLineWidth(.8)
    c.setStrokeColor(MUTED)
    for offset in (-1.6,1.6):
        pp=c.beginPath()
        pp.moveTo(offset,-1)
        pp.lineTo(offset,extent*.42)
        pp.lineTo(offset+2.6,extent*.46)
        pp.lineTo(offset-2.6,extent*.54)
        pp.lineTo(offset,extent*.58)
        pp.lineTo(offset,extent+1)
        c.drawPath(pp)
    c.restoreState()


def section(c,v,op,rect,small):
    """Enlarge a section normal to the cut. The working face is always up."""
    x,y,w,h = rect
    a = op['axis']
    across = 3-a-op['along']
    t = v.panel['dim'][a]
    box = op['box']
    lo,hi = box[across]
    offset = min(lo,v.panel['dim'][across]-hi)
    width = hi-lo
    depth = box[a][1]-box[a][0]
    edge = op['kind']=='edge'
    bevel = op['kind']=='bevel'
    # Break long stock diagrammatically. All numbers remain true model dimensions.
    stock = v.panel['dim'][across]
    flip = section_reversed(v,op)
    initial,final = offset,stock-offset-width
    if flip:
        initial,final = final,initial
    left = min(initial,max(width,depth)*1.5)
    right = min(final,max(width,depth)*1.5)
    bottom = min(t-depth,max(width,depth)*.65) if edge else t-depth
    scale = min((w-78)/(left+width+right),(h-86)/(depth+bottom))
    sw,sh = scale*(left+width+right),scale*(depth+bottom)
    u,b = x+(w-sw)/2,y+(h-sh)/2-6
    top = b+sh
    l,r = u+scale*left,u+scale*(left+width)
    z = top-scale*depth
    font = 9.5 if small else 12
    paint_polygon(c,rectangle(u,b,sw,sh),WASH,stroke=DEEP,width=1.1)
    hatch(c,[(l,top),(r,top),(r if flip else l,z)] if bevel else rectangle(l,z,r-l,top-z))
    if left < initial:
        interruption(c,(l+u)/2,b,sh)
    if right < final:
        interruption(c,(r+u+sw)/2,b,sh)
    if edge and bottom < t-depth:
        interruption(c,u+sw,(b+z)/2,sw,False)
    c.setLineWidth(.6)
    c.setStrokeColor(BLUE)
    c.setDash(4,2)
    if not bevel:
        c.line((l+r)/2,b-3,(l+r)/2,top+7)
    c.setDash()
    span(c,(0,top),l,r,width,15,font=font)
    span(c,(u+sw,0),z,top,depth,-20,True,font)
    if not edge and t>depth:
        span(c,(u,0),b,top,t,20,True,font)
    if offset>0:
        span(c,(0,b),u+sw if flip else u,r if flip else l,offset,-18,font=font)
    if edge:
        span(c,(0,b),u,u+sw,stock,-35,font=font)
    elif not bevel and offset and not small:
        span(c,(0,b),u+sw if flip else u,(l+r)/2,offset+width/2,-35,font=font)


def title_and_strip(c,rect,caption,note,small):
    x,y,w,h = rect
    text(c,x+3,y+h-14,caption,12.5 if small else 15,True,DEEP,w-5)
    block(c,x,y+h-44,w,23,FOG)
    text(c,x+9,y+h-36,note,10.5 if small else 12.5,True,INK,w-17)


def mill(c,p,tr,op,rect):
    x,y,w,h = rect
    small = h < 360 or w < 650
    kind = op['kind']
    if kind=='check':
        title_and_strip(c,rect,'Нужно сверить обработку в БАЗИС',
                        'Не удалось однозначно определить сечение или контур.',small)
        text(c,x+3,y+h-71,'Откройте исходную модель. По одной траектории нельзя определить глубину.',
             11,True,DEEP,w-5)
        return
    v = card.projection(p,op['axis'],op['sign'],[],tr)
    if kind=='outline':
        contour(c,v,op,rect,small)
        return
    axis,along = op['axis'],op['along']
    across = 3-axis-along
    box = op['box']
    dim = p['dim']
    lo,hi = box[across]
    side = 1 if lo>dim[across]-hi else -1
    gap = min(lo,dim[across]-hi)
    start,stop = box[along]
    length = stop-start
    width = hi-lo
    depth = box[axis][1]-box[axis][0]
    label = TITLES[kind]+'     /     '+v.title()
    gap_edge = v.edge(across,side)
    size = f'Ширина {exact(width)}     ·     глубина {exact(depth)}     ·     длина {exact(length)} мм'
    if kind=='window':
        size = f'Окно {exact(length)} × {exact(width)} мм     ·     насквозь {exact(depth)} мм'
    if kind=='bevel':
        size = f'Скос {exact(width)} × {exact(depth)} мм     ·     длина {exact(length)}     ·     остаток {exact(dim[axis]-depth)} мм'
    title_and_strip(c,rect,label,size,small)
    caption = f'{gap_edge}     ·     до стенки {exact(gap)}     ·     до оси {exact(gap+width/2)} мм'
    if kind in ('bevel','rebate'):
        caption = f'{gap_edge}     ·     от края {exact(width)} мм'
    if kind=='edge':
        caption += f'     ·     от пласти {2 if side<0 else 1} '+exact(dim[across]-hi if side<0 else lo)+' мм'
    ends = (f'{v.edge(along,-1)}   {exact(start)} мм      /      '
            f'{v.edge(along,1)}   {exact(dim[along]-stop)} мм')
    if not start and stop==dim[along]:
        ends = f'По всей длине     /     {v.edge(along,-1)}     —     {v.edge(along,1)}'
    else:
        ends = 'Отступы от краёв     '+ends
    body = (x,y+44,w,h-108)
    plan_w = w*.59
    hr = body[3]
    text(c,x+3,y+h-59,'ВИД СО СТОРОНЫ ОБРАБОТКИ',9,True,ACCENT,w*.52)
    side_note = 'справа' if section_reversed(v,op) else 'слева'
    text(c,x+plan_w+10,y+h-59,f'СЕЧЕНИЕ   /   {gap_edge} {side_note}',9,True,ACCENT,w-plan_w-13)
    if kind=='edge' and not small:
        # A long view down the edge alone is hard to orient on a door.
        front = card.projection(p,2,-1,[],tr)
        fw,fh = front.size
        scale = min((plan_w-114)/fw,(hr*.54-35)/fh)
        sx,sy = x+(plan_w-fw*scale)/2,body[1]+hr*.43
        paint_polygon(c,rectangle(sx,sy,fw*scale,fh*scale),WASH,stroke=DEEP,width=1)
        a,b = [front.project(q) for q in zip(*box)]
        hatch(c,rectangle(sx+min(a[0],b[0])*scale,sy+min(a[1],b[1])*scale,
                          abs(a[0]-b[0])*scale,abs(a[1]-b[1])*scale))
        centre(c,x+plan_w/2,sy-19,front.title()+'     /     '+front.edge(axis,-op['sign']),11,INK)
        hr *= .37
    annotate(c,p,v,(x,body[1],plan_w,hr),op,small)
    c.setStrokeColor(GREY)
    c.setLineWidth(.6)
    c.line(x+plan_w,y+43,x+plan_w,y+h-49)
    section(c,v,op,(x+plan_w+1,body[1],w-plan_w-1,body[3]),small)
    rule(c,x,y+41,x+w)
    text(c,x+3,y+24,caption,10 if small else 12,True,BLUE,w-6)
    text(c,x+3,y+7,ends,9.5 if small else 11,True,DEEP,w-6)


def contour(c,v,op,rect,small):
    """Dimension real vertices and show native fillet radii, never sampled points."""
    x,y,w,h = rect
    size = v.size
    pts = [v.project(pt) for pt in op['pts']]
    arcs = [(v.project(mid),r,v.project(a),v.project(b)) for mid,r,a,b in op['arcs']]
    caption = TITLES['outline']+'     /     '+v.title()
    head = 'Насквозь '+exact(v.panel['dim'][2])+' мм     ·     от угла 0 до точек контура'
    if arcs:
        head += '     ·     '+', '.join('R'+exact(r) for r in sorted(set(a[1] for a in arcs)))
    title_and_strip(c,rect,caption,head,small)
    # Choose the datum nearest the cut. For a side with several radii the same
    # origin is retained for every dimension on the view.
    reverse = []
    values = []
    for i,limit in enumerate(size):
        inner = {round(pt[i],4) for pt in pts if .001<pt[i]<limit-.001}
        high = bool(inner and min(inner) > limit/2)
        reverse.append(high)
        values.append(sorted(round(limit-a if high else a,4) for a in inner))
    caption = 'Угол 0     '+v.edge(v.u,v.du if reverse[0] else -v.du)+'     /     '+v.edge(v.v,v.dv if reverse[1] else -v.dv)
    text(c,x+3,y+7,caption,10,True,BLUE,w-6)
    area = w*.64 if arcs else w
    pitch = min(16,(h-138)/max(1,len(values[0])))
    if pitch < 10 or len(arcs)*35 > h-67:
        text(c,x+3,y+h-68,'Для подробной разметки контура откройте модель в БАЗИС.',11,True,INK,w-5)
        return
    dx = len(values[1])*pitch
    dy = len(values[0])*pitch
    width,height = size
    k = min((area-95-dx)/width,(h-140-dy)/height)
    sw,sh = width*k,height*k
    u = x+dx+(area-dx-sw)/2
    b = y+dy+(h-dy-sh)/2-12
    rings = [[v.project(q) for q in ring] for ring in v.panel['rings']]
    for i,ring in enumerate(rings):
        paint_polygon(c,[(u+a*k,b+d*k) for a,d in ring],white if i else WASH,stroke=DEEP,width=1)
    span(c,(u,b+sh),0,sw,width,16,font=10)
    span(c,(u+sw,b),0,sh,height,-23,True,10)
    for i,coords in enumerate(values):
        points = {}
        for val in coords:
            at = round(size[i]-val if reverse[i] else val,4)
            points[val] = (at*k,min(q[1-i] for q in pts if abs(q[i]-at)<.0001)*k)
        if points:
            card.measure(c,u,b,size[i]*k,points,i==1,reverse[i],pitch,min(pitch-3,10))
    c.setFillColor(ACCENT)
    c.circle(u+sw*reverse[0],b+sh*reverse[1],2.5,stroke=0,fill=1)
    centre(c,u+(sw+8 if reverse[0] else -8),b+(sh+6 if reverse[1] else -10),'0',9,ACCENT)
    if not arcs:
        return
    # Locate each radius using its native centre and, when space permits,
    # add a separate enlargement of the tangential transition.
    area_x = x+area+10
    area_w = w-area-13
    c.setStrokeColor(GREY)
    c.line(area_x-6,y+23,area_x-6,y+h-55)
    for i,(mid,r,a,d) in enumerate(arcs):
        panel_h = (h-73)/len(arcs)
        oy = y+h-59-i*panel_h
        ax,ay = (abs(co-size[j]*reverse[j]) for j,co in enumerate(mid))
        text(c,area_x,oy,f'R{exact(r)}     ·     центр дуги от угла 0',11,True,INK,area_w)
        label = f'По горизонтали {exact(ax)}     ·     по вертикали {exact(ay)} мм'
        if area_w < 255:
            label = f'Гор. {exact(ax)}     ·     верт. {exact(ay)} мм'
        text(c,area_x,oy-16,label,10,True,BLUE,area_w)
        if panel_h<90:
            c.setStrokeColor(INK)
            c.setLineWidth(.85)
            cx,cy = u+mid[0]*k,b+mid[1]*k
            c.line(cx-2.5,cy,cx+2.5,cy)
            c.line(cx,cy-2.5,cx,cy+2.5)
            for pt in (a,d):
                c.line(cx,cy,u+pt[0]*k,b+pt[1]*k)
            continue
        radius = min((panel_h-41)/2.4,(area_w-30)/2.4)
        cx = area_x+area_w/2
        cy = oy-27-radius*1.17
        def zoom(q):
            return cx+(q[0]-mid[0])*radius/r, cy+(q[1]-mid[1])*radius/r
        c.saveState()
        path = c.beginPath()
        path.rect(cx-radius*1.16,cy-radius*1.16,radius*2.32,radius*2.32)
        c.clipPath(path,stroke=0)
        for j,ring in enumerate(rings):
            paint_polygon(c,[zoom(q) for q in ring],white if j else WASH,stroke=DEEP,width=1.5)
        c.setFillColor(INK)
        c.setStrokeColor(INK)
        c.circle(cx,cy,2.1,fill=1,stroke=0)
        c.setDash(3,2)
        c.setLineWidth(.9)
        for pt in (a,d):
            c.line(cx,cy,*zoom(pt))
            c.circle(*zoom(pt),1.85,fill=1,stroke=0)
        c.restoreState()


def pages(album,view,p,identity,dim,drawings,cuts):
    """Keep the original three-sheet limit, even with holes on multiple faces."""
    tr = sheet.frame(view['items'])
    if len(drawings)+len(cuts)>8 or sum(len(d.holes)*sum(map(len,d.panel['rings'])) for d in drawings)>1200000:
        album.add(identity,dim+'    ·    Сложная обработка',card.placement,view,
                  next(s for s in view['solids'] if s['p'] is p),True)
        return
    # Keep drilling on its own sheet wherever possible. In dense cases mix
    # only complete drawings and put an explicit continuation on sheet 2.
    if drawings and max(len(cuts),len(drawings))<=4:
        batches = [drawings,cuts]
    else:
        all_ops = drawings+cuts
        limit = (len(all_ops)+1)//2 if len(all_ops)>4 else 4
        batches = [all_ops[i:i+limit] for i in range(0,len(all_ops),limit)]
    for i,batch in enumerate(batches):
        has_bores = any(isinstance(v,card.View) for v in batch)
        has_cuts = any(isinstance(v,dict) for v in batch)
        title = ('Присадка и фрезеровка' if has_bores else 'Пазы и фрезеровка') if has_cuts else 'Ручная присадка'
        desc = dim+'    ·    '+title+'    ·    Размеры в мм'
        more = i<len(batches)-1
        if has_cuts:
            album.add(identity,desc,cut_page,p,tr,batch,more)
        else:
            album.add(identity,desc,card.manual,batch,p,False,True)


def cut_page(c,p,tr,batch,more):
    only_cuts = all(isinstance(item,dict) for item in batch)
    if len(batch)==2 and only_cuts:
        areas = [(LEFT,420,SPAN,285),(LEFT,111,SPAN,285)]
        rule(c,LEFT,408,RIGHT)
    elif len(batch)==1:
        areas = [(LEFT,111,SPAN,594)]
    else:
        width = (SPAN-25)/2
        if len(batch)==3:
            # Give a contour the whole row so closely spaced radii stay legible.
            wide = next((i for i,v in enumerate(batch) if isinstance(v,dict) and v['kind']=='outline'),2)
            batch = [v for i,v in enumerate(batch) if i!=wide]+[batch[wide]]
        height = 285 if len(batch)>2 else 594
        areas = [(LEFT+(i%2)*(width+25),705-height-(i//2)*309,
                  SPAN if len(batch)==3 and i==2 else width,height) for i in range(len(batch))]
        c.setLineWidth(.55)
        c.setStrokeColor(GREY)
        c.line(LEFT+SPAN/2,705,LEFT+SPAN/2,416 if len(batch)==3 else 111)
        if len(batch)>2:
            rule(c,LEFT,408,RIGHT)
    for item,area in zip(batch,areas):
        if isinstance(item,card.View):
            card.diagram(c,item,area)
        else:
            mill(c,p,tr,item,area)
    block(c,LEFT,55,SPAN,45,MINT)
    note = 'Штриховка показывает снимаемый материал. Отступ до стенки и расстояние до оси даны от одного края.'
    if not only_cuts:
        note = 'Сверление размечено до центров от угла 0. Штриховка показывает снимаемый материал.'
    if only_cuts and all(op['kind']=='outline' for op in batch):
        note = 'Отмечены размеры контура от угла 0. При разметке радиусов используйте указанные центры дуг.'
    if any(isinstance(op,dict) and op['kind']=='check' for op in batch):
        note = 'Часть операций требует сверки в БАЗИС. Не выполняйте неподтверждённую обработку по этой карте.'
    if more:
        note += ' Продолжение на следующем листе.'
    text(c,LEFT+10,82,note,11,True,DEEP,SPAN-22)
    check='Размеры от готовых краёв детали. Сечения увеличены. Сверьте сторону и глубину в БАЗИС. Масштаб условный.'
    from . import label_marks
    if any(label_marks.centre(h) for v in batch if isinstance(v,card.View) for h in v.holes):
        check='Крест без окружности — только разметка центра. Для этих точек диаметр и глубина сверления не заданы.'
    text(c,LEFT+10,64,check,
         10,False,MUTED,SPAN-22)
