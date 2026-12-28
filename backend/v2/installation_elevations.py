"""Orthogonal site sheets. All coordinates come from the room and the project, in mm."""
from math import hypot
from .manual_assembly_views import Page, BLUE, INK, LINE, MUTED, ORANGE, PALE, TEAL, WHITE, PURPLE
from .workshop_pdf import number as fmt

WALLS = dict(a=('Задняя', 'A–D'), b=('Правая', 'A–B'), c=('Передняя', 'C–D'), d=('Левая', 'A–D'))
OBJECTS = dict(window='Окно', door='Дверь', socket='Розетка', switch='Выключатель', water='Вода',
               sewer='Канализация', gas='Газ', ventilation='Вентиляция', meter='Счётчик', radiator='Радиатор',
               column='Выступ', shaft='Вентшахта', gas_cooker='Плита', gas_boiler='Котёл', water_heater='Бойлер',
               sill='Подоконник', power_panel='Электрощиток', pipe='Труба', beam='Балка', baseboard='Плинтус',
               coving='Потолочный плинтус', stretch_ceiling='Потолок', curtain_rail='Карниз', curtain='Штора')
CUTS = dict(rect='Прямоугольник', circle='Круг', oval='Овал', corner='Угол', notch='Паз от края', slope='Скос',
            round='Скругление угла', polygon='Контур по точкам')


def bounds(solid):
    return tuple((min(a), max(a)) for a in zip(*solid.points))


def position(room, wall, box):
    (a,b), (lo,hi), (c,d) = box
    w, z = room['width']/2, room['depth']/2
    distance = {'a':z+c, 'b':w-b, 'c':z-d, 'd':w+a}
    x, width = (w+a,b-a) if wall in 'ac' else (z+c,d-c)
    return (x, lo, width, hi-lo, distance[wall]), distance


def wall_objects(room, wall):
    features = room.get('features') or []
    by_id = {f.get('id'): f for f in features}
    for i, f in enumerate(features, 1):
        parent = by_id.get(f.get('mount_id')) if f.get('mount_id') else None
        if (parent or f)['wall'] != wall:
            continue
        label = f.get('label') or OBJECTS.get(f['kind'], 'Холодильник')
        if f['kind'] == 'socket' and f.get('socket_count', 1)>1:
            label += ' × '+str(f['socket_count'])
        offset, width = f['offset'], f['width']
        extra = ''
        if parent:
            face = f.get('mount_face','front')
            offset += parent['offset']
            if face != 'front':
                offset = parent['offset'] + (parent['width'] if face=='end' else 0)
                width = 0
                extra = 'Боковая грань · от стены '+fmt(parent.get('wall_gap',0)+f['offset'])+' · ширина '+fmt(f['width'])
            else:
                extra = 'На выступе · от стены '+fmt(parent.get('wall_gap',0)+parent.get('projection',0))
        elif f.get('projection') or f.get('wall_gap'):
            extra = 'От стены '+fmt(f.get('wall_gap',0))+' · выступ '+fmt(f.get('projection',0))
        yield 'Т'+str(i), label, (offset, f['elevation'], width, f['height'], 0), ORANGE, extra


def end_contacts(segments):
    """Mark measured end contacts, never infer a tenon, fastener or trimming gap."""
    starts = {}
    for kind, mark, (a, lo, width, height, gap, depth) in segments:
        starts.setdefault((kind,round(a,2)),[]).append((mark,lo,height,gap,depth,width))
    for kind, mark, (a, lo, width, height, gap, depth) in segments:
        for right, low, h, near, d, length in starts.get((kind,round(a+width,2)),[]):
            if mark == right or max(abs(lo-low),abs(h-height),abs(near-gap),abs(d-depth))>.01:
                continue
            yield (mark, right, kind, (a+width,lo,0,height,gap),width,length)


def wall_records(room, wall, boxes, parts):
    from .manual_assembly_steps import stage
    segments=[]
    for module, box in boxes:
        rect, gaps = position(room, wall, box)
        # Show corner products on both adjoining walls. A freestanding unit is
        # listed at its nearest wall and always has its actual stand-off shown.
        if rect[4] > max(150, min(gaps.values()) + .01):
            continue
        yield module.mark, module.name, rect, TEAL, 'От стены '+fmt(rect[4])
        for solid in module.view.solids:
            part = solid.part
            item = parts.get(part.get('source_item_id'), {})
            if not (stage(solid) in ('top','finish','counter') or item.get('blank_install') or
                    item.get('blank_site_trim') or item.get('blank_cutouts')):
                continue
            if not solid.points:
                continue
            box2 = position(room, wall, bounds(solid))[0]
            key = part.get('mark') or module.mark
            title = part.get('name') or item.get('name') or 'Деталь'
            note = 'Начало '+fmt(box2[0])+' · конец '+fmt(box2[0]+box2[2])+' · от стены '+fmt(box2[4])
            trim = item.get('blank_site_trim')
            if trim:
                a, b = item['blank_length_mm'], item['blank_width_mm']
                note = ('По месту '+fmt(a)+' × '+fmt(b)+' · заготовка '+
                        fmt(a+trim.get('length_mm',0))+' × '+fmt(b+trim.get('width_mm',0)))
            yield key, title, box2, BLUE, note
            token = str(part.get('id') or '').rsplit(':',1)[-1].lower()
            role = ('Цоколь' if solid.kind=='plinth' or token.startswith(('plinth','toe-')) else
                    'Столешница' if solid.kind=='counter' else
                    'Закладная' if 'закладн' in title.lower() or token.startswith('trim-cap-') else
                    'Фальшпланка' if 'фальш' in title.lower() else '')
            axis = 2 if wall in 'ac' else 0
            start,end = bounds(solid)[axis]
            if role and key and box2[2]>end-start and not ((part.get('drawing') or {}).get('workshop') or {}).get('outline'):
                segments.append((role,key,(*box2,end-start)))
    for n,(left,right,kind,rect,l,r) in enumerate(end_contacts(segments),1):
        yield 'С'+str(n), 'Стык · '+kind+' · '+left+' / '+right, rect, ORANGE, (
            'Длины '+fmt(l)+' + '+fmt(r)+' · от стены '+fmt(rect[4])+' · проверить торцы')
    yield from wall_objects(room, wall)


def outline(p, pts, color, weight=.3):
    for a,b in zip(pts, pts[1:]):
        p.line(*a, *b, color, weight)


def elevation(p, wall, length, height, survey, records, focus, origin=None):
    # The survey always uses the floor-plan origin, even on reversed elevations.
    # The left/right wall distances below are measured by an observer in the room.
    reverse = not origin and wall in 'cd'
    scale = min(141/length, 111/height)
    left, top = 88-length*scale/2, 102-height*scale/2
    bottom, right = top+height*scale, left+length*scale
    x = lambda offset: right-offset*scale if reverse else left+offset*scale
    y = lambda elevation: bottom-elevation*scale
    p.rect(left, top, length*scale, height*scale, WHITE, LINE)
    p.dim(left, top-6, right, top-6, length)
    p.dim(left-6, top, left-6, bottom, height)
    for mark, _, (along, low, w, h, gap), color, _ in records:
        a,b = sorted((x(along),x(along+w)))
        high = y(low+h)
        if a<left-.1 or b>right+.1 or high<top-.1 or y(low)>bottom+.1:
            continue
        if color == TEAL:
            p.rect(a, high, b-a, h*scale, PALE, LINE)
    levels = sorted(survey.get('levels',[]), key=lambda v:v['offset_mm'])
    for k,base in [('floor_delta_mm',0),('ceiling_delta_mm',height)]:
        pts = [(x(r['offset_mm']), y(base+r[k])) for r in levels if 0<=base+r[k]<=height]
        outline(p,pts,MUTED)
    for i,(mark, title, (along, low, w, h, gap), color, note) in enumerate(focus):
        a,b = sorted((x(along),x(along+w)))
        high, foot = y(low+h), y(low)
        line = 39+i*14.6
        inside = a>=left-.1 and b<=right+.1 and high>=top-.1 and foot<=bottom+.1
        if inside:
            outline(p,[(a,foot),(a,high),(b,high),(b,foot),(a,foot)],color,.49)
            if color == ORANGE:
                cx,cy = (a+b)/2,(high+foot)/2
                p.line(cx-1.6,cy,cx+1.6,cy,color,.3)
                p.line(cx,cy-1.6,cx,cy+1.6,color,.3)
            p.line(b,(high+foot)/2,166,line,color,.18)
        p.rect(166,line-2.7,18,5.5,color)
        p.text(175,line,mark,3.05,True,WHITE,'center',16)
        p.text(187,line,title,3.24,True,color,limit=101)
        size = 'Высота '+fmt(h) if not w and title.startswith('Стык · ') else fmt(w)+' × '+fmt(h)
        p.text(187,line+4.6,'X '+fmt(along)+'   Y '+fmt(low)+'      '+size,3.12,True,INK,limit=100)
        p.text(187,line+8.8,note if inside else 'За габаритом помещения · проверьте замер',2.92,False,
               MUTED if inside else ORANGE,limit=100)
    if not focus:
        p.text(169,43,'У этой стены нет отмеченных изделий и коммуникаций.',3.1,False,MUTED,limit=118)
    p.text(x(0), bottom+5, '0', 3.2, True, BLUE,'center')
    datum = origin or ('От угла '+WALLS[wall][1]+(' справа налево' if reverse else ' слева направо'))
    p.text(10,169,datum+' · высоты от пола.',3,True,MUTED,limit=150)
    if n:=survey.get('niche'):
        g = n['gaps']
        p.text(10,175,'Ниша · ширина снизу вверх '+' / '.join(map(fmt,n['widths_mm']))+
               ' · высота слева направо '+' / '.join(map(fmt,n['heights_mm'])),3,False,INK,limit=150)
        p.text(10,181,'Зазоры · слева '+fmt(g['left'])+' · справа '+fmt(g['right'])+' · сверху '+fmt(g['top'])+
               ' · снизу '+fmt(g['bottom'])+' · сзади '+fmt(g['rear']),3,True,TEAL,limit=150)
    elif levels:
        p.text(10,175,'Станции · '+' / '.join(fmt(v['offset_mm']) for v in levels),3,False,MUTED,limit=150)
        p.text(10,181,'Пол / потолок · '+'     '.join(fmt(v['floor_delta_mm'])+' / '+fmt(v['ceiling_delta_mm']) for v in levels),
               3,True,TEAL,limit=150)


def contour_edges(room):
    contour=(room.get('measurements') or {}).get('contour') or {}
    pts=contour.get('points') or []
    pairs=list(zip(pts,pts[1:]+(pts[:1] if contour.get('closed') else [])))
    flip=bool(contour.get('closed') and sum(x*v-z*u for (x,z),(u,v) in pairs)<0)
    for i,(a,b) in enumerate(pairs,1):
        x,z=a
        u,v=b
        wall=('a' if z==v==0 else 'b' if x==u==room['width'] else
              'c' if z==v==room['depth'] else 'd' if x==u==0 else None)
        length=hypot(u-x,v-z)
        if length<.001:
            continue
        reverse=((u-x+v-z)*(1 if wall in 'ab' else -1)<0) if wall else flip
        yield i, *( (b,a) if reverse else (a,b) ), wall, length


def mounting_edges(room):
    """Same directed edges as contourWalls in the editor, including C and D."""
    if (room.get('measurements') or {}).get('contour'):
        yield from contour_edges(room)
        return
    w, d = room['width'],room['depth']
    contour = dict(points=[(0,0),(w,0),(w,d),(0,d)],closed=True)
    yield from contour_edges({**room,'measurements':{'contour':contour}})


def points_on_edge(room, edge):
    _, a, b, _, _ = edge
    for i,p in enumerate((room.get('measurements') or {}).get('mounts') or (),1):
        if tuple(a)==tuple(p['origin']) and tuple(b)==tuple(p['end']):
            yield 'К'+str(i), p


def contour_view(room, edge, boxes, parts, surveys):
    from .manual_assembly_steps import stage
    _,(x,z),(u,v),wall,length=edge
    dx,dz=(u-x)/length,(v-z)/length
    data,rows={},[]
    if wall:
        # Wall offsets in the original survey are always from A-D, including C and D.
        start=x if wall in 'ac' else z
        def distance(t):
            return (t-start)*(1 if wall in 'ab' else -1)
        def local(a,w):
            return min(distance(a),distance(a+w))
        guide=surveys.get(wall,{})
        data['levels']=sorted(({**r,'offset_mm':distance(r['offset_mm'])} for r in guide.get('levels',[])
                              if 0<=distance(r['offset_mm'])<=length),key=lambda r:r['offset_mm'])
        niche=guide.get('niche')
        if niche:
            span=max(niche['widths_mm'])
            if 0<=local(niche['offset_mm'],span)<=length-span:
                data['niche']=niche
        for mark,title,(a,low,w,h,gap),color,note in wall_records(room,wall,boxes,parts):
            offset=local(a,w)
            if (w and (offset+w<=0 or offset>=length)) or (not w and not 0<=offset<=length):
                continue
            if note.startswith('Начало '):
                note='Начало '+fmt(offset)+' · конец '+fmt(offset+w)+' · от стены '+fmt(gap)
            rows.append((mark,title,(offset,low,w,h,gap),color,note))
    else:
        # Orthogonal projection onto this measured segment. Local X runs along
        # the wall and the normal points towards the interior of a closed room.
        def project(box):
            (x0,x1),(lo,hi),(z0,z1)=box
            corners=[(i+room['width']/2-x,j+room['depth']/2-z) for i in (x0,x1) for j in (z0,z1)]
            along=[dx*i+dz*j for i,j in corners]
            stand=[dx*j-dz*i for i,j in corners]
            if max(along)<=0 or min(along)>=length or max(stand)<0:
                return None
            return (min(along),lo,max(along)-min(along),hi-lo,min(stand))
        for module,box in boxes:
            rect=project(box)
            if rect is None:
                continue
            note='До плоскости '+fmt(rect[4]) if rect[4]>=0 else 'Проверьте пересечение плоскости стены'
            rows.append((module.mark,module.name,rect,TEAL,note))
            for solid in module.view.solids:
                part=solid.part
                item=parts.get(part.get('source_item_id'),{})
                if not solid.points or not (stage(solid) in ('top','finish','counter') or item.get('blank_cutouts') or item.get('blank_install')):
                    continue
                if p:=project(bounds(solid)):
                    rows.append((part['mark'],part['name'],p,BLUE,'До плоскости '+fmt(p[4])))
    return data,rows


def plan_lines(p,room,x,y,s):
    contour=(room.get('measurements') or {}).get('contour') or {}
    width,depth=room['width']*s,room['depth']*s
    points=[(x+u*s,y+v*s) for u,v in contour.get('points',[])]
    if points:
        outline(p,points+(points[:1] if contour.get('closed') else []),TEAL,.6)
    labels=[('A',x+width/2,y+3),('B',x+width-2.5,y+depth/2),('C',x+width/2,y+depth+4),('D',x+2.5,y+depth/2)]
    if points:
        labels=[(str(i),x+(a[0]+b[0])*s/2,y+(a[1]+b[1])*s/2) for i,a,b,_,_ in contour_edges(room)]
    for label,px,py in labels:
        p.rect(px-2.2,py-2.3,4.4,4.6,TEAL)
        p.text(px,py,label,3.1,True,WHITE,'center')
    for f in room.get('features',[]):
        if f.get('mount_id'):
            continue
        a,b=f['offset']*s,(f['offset']+f['width'])*s
        if f['wall'] in 'ac':
            py=y+(depth if f['wall']=='c' else 0)
            p.line(x+a,py,x+b,py,ORANGE,.78)
        else:
            px=x+(width if f['wall']=='b' else 0)
            p.line(px,y+a,px,y+b,ORANGE,.78)
    if (room.get('measurements') or {}).get('mounts'):
        for edge in mounting_edges(room):
            _,(a,b),(u,v),_,length=edge
            for _,m in points_on_edge(room,edge):
                t = m['offset_mm']/length
                p.dot(x+(a+(u-a)*t)*s,y+(b+(v-b)*t)*s,1,PURPLE)
        p.text(9,175,'Фиолетовый · места крепления по замеру.',2.94,True,PURPLE,limit=139)
    p.text(9,181,'Оранжевый · проёмы и коммуникации. Точные привязки на развёртках.',2.94,True,ORANGE,limit=139)


def mounting_pages(canvas,title,reference,room,boxes,parts,surveys):
    """Match projections for review. A wall mark is never a hole in a panel."""
    from .manual_assembly_steps import sheet
    board_marks = {s.part['mark'] for m,_ in boxes for s in m.view.solids
                   if s.part.get('mark') and (
                       parts.get(s.part.get('source_item_id'),{}).get('blank_install') or
                       'закладн' in (s.part.get('name') or '').lower() or
                       str(s.part.get('id','')).split(':')[-1].startswith('trim-cap-'))}
    for edge in mounting_edges(room):
        points = list(points_on_edge(room,edge))
        if not points:
            continue
        i,a,b,wall,length = edge
        _, records = contour_view(room,edge,boxes,parts,surveys)
        span = room['height']
        scale = min(136/length,112/span)
        left,bottom = 85-length*scale/2,104+span*scale/2
        top,right = bottom-span*scale,left+length*scale
        def xy(x,y):
            return left+x*scale,bottom-y*scale
        context = [(mark,caption,rect,color) for mark,caption,rect,color,_ in records
                   if mark in board_marks or color==TEAL or mark.startswith('Т') and color==ORANGE]
        section = 'С'+str(i)+(' · стена '+wall.upper() if wall else '')
        datum = 'От ('+' / '.join(map(fmt,a))+') к ('+' / '.join(map(fmt,b))+')'
        for start in range(0,len(points),9):
            page = Page(canvas,wide=True)
            heading = 'Места крепления · '+section
            if not start:
                dest='wall-mounts-'+str(i)
                canvas.bookmarkPage(dest)
                canvas.addOutlineEntry(heading,dest)
            sheet(page,'МОНТАЖ',heading+(' · продолжение' if start else ''),title,reference,
                  'Координаты из замера в мм. Совпадение на проекции не подтверждает соединение. Тип крепежа и глубину уточнить. Не сверлить по схеме.')
            page.text(10,28,'Вид из помещения · '+datum,3.35,True,INK,limit=148)
            page.text(168,28,'X от начала участка · Y от пола',3.65,True,INK)
            page.rect(left,top,right-left,bottom-top,WHITE,INK)
            page.dim(left,top-5,right,top-5,length)
            page.dim(left-5,top,left-5,bottom,span)
            for tag,_,(x,y,w,h,_),color in sorted(context,key=lambda row:row[-1]!=TEAL):
                l,r,low,hi=max(x,0),min(x+w,length),max(y,0),min(y+h,span)
                if r<=l or hi<=low:
                    continue
                page.rect(*xy(l,hi),(r-l)*scale,(hi-low)*scale,
                          {TEAL:PALE,BLUE:'#afe1dc',ORANGE:'#ffe2cb'}[color],LINE if color==TEAL else color)
            page.text(left,bottom+5,'0',3.25,True,BLUE,'center')
            page.text(10,172,'Бирюзовый · планка или закладная. Оранжевый · проём или коммуникация.',2.93,True,MUTED,limit=146)
            page.text(10,179,'Фиолетовый · точки на стене. Отступы по детали от её левой и нижней границ на виде.',2.96,False,INK,limit=146)
            batch = sorted(points[start:start+9],key=lambda row:-row[1]['elevation_mm'])
            for n,(mark,m) in enumerate(batch):
                x,y = m['offset_mm'],m['elevation_mm']
                px,py = xy(x,y)
                line = 39+n*16.1
                hits,alerts=[],[]
                for tag,_,(sx,sy,w,h,gap),color in context:
                    if sx<=x<=sx+w and sy<=y<=sy+h:
                        if tag in board_marks:
                            hits.append((tag,fmt(x-sx),fmt(y-sy),fmt(gap)))
                        elif color==ORANGE:
                            alerts.append(tag)
                page.line(px,py,154,py,PURPLE,.15)
                page.line(154,py,168,line+1,PURPLE,.15)
                page.dot(px,py,1.35,PURPLE)
                page.line(px-2,py,px+2,py,PURPLE,.25)
                page.line(px,py-2,px,py+2,PURPLE,.25)
                if not n%2:
                    page.rect(168,line-3.1,120,15.9,PALE)
                page.dot(172,line+1,4,PURPLE)
                page.text(172,line+1,mark,3.1,True,PURPLE,'center',7)
                page.text(179,line,m.get('label') or 'Назначение уточнить',3.26,True,INK,limit=108)
                page.text(179,line+4.8,'X '+fmt(x)+'    Y '+fmt(y)+'    До верха '+fmt(span-y),3.12,True,BLUE,limit=108)
                msg = 'Сверить основание и скрытые коммуникации'
                if alerts:
                    msg = 'Проверить пересечение на виде · '+', '.join(alerts)
                elif len(hits)==1:
                    tag,sx,sy,gap=hits[0]
                    msg = f'{tag} · слева {sx} / снизу {sy} · до стены {gap}'
                elif hits:
                    msg = 'Сверить наложение деталей · '+', '.join(h[0] for h in hits)
                page.text(179,line+9.4,msg,3,True,ORANGE if alerts or len(hits)>1 else TEAL,limit=107)
            canvas.showPage()


def pages(canvas, title, reference, source, boxes):
    from .manual_assembly_steps import sheet
    room=source.scene['room']
    surveys = {r['wall']:r for r in (room.get('measurements') or {}).get('walls',[])}
    parts = {p['item_id']:p for p in source.scene.get('items',[])}
    edges=list(contour_edges(room))
    for edge in edges:
        i,(x,z),(a,b),wall,length=edge
        guide,records=contour_view(room,edge,boxes,parts,surveys)
        datum='От точки ('+fmt(x)+' / '+fmt(z)+') к ('+fmt(a)+' / '+fmt(b)+')'
        for start in range(0,max(1,len(records)),10):
            page=Page(canvas,wide=True)
            section='Стена контура '+str(i)+(' · '+wall.upper() if wall else '')
            sheet(page,'МОНТАЖ',section+(' · продолжение' if start else ''),title,reference,
                  'X вдоль стены от начала участка. Ширина на развёртке дана в проекции. Сверьте основание и крепления на месте.')
            page.text(10,27,'Развёртка участка · длина '+fmt(length)+' мм',3.65,True)
            page.text(166,27,'Позиция  /  привязка X, Y  /  ширина × высота',3.5,True)
            elevation(page,wall,length,room['height'],guide,records,records[start:start+10],datum)
            canvas.showPage()
    for wall,(name,origin) in ([] if edges else WALLS.items()):
        records = list(wall_records(room,wall,boxes,parts))
        for start in range(0,max(1,len(records)),10):
            page = Page(canvas,wide=True)
            sheet(page,'МОНТАЖ','Развёртка стены '+wall.upper()+' · '+name+(' · продолжение' if start else ''),
                  title,reference,'Х от угла '+origin+' до начала элемента. Y от пола до низа. Привязки в мм. Оси крепления сверить с картой и основанием на объекте.')
            page.text(10,27,'Вид из помещения · габариты изделий',3.65,True)
            page.text(166,27,'Позиция  /  привязка X, Y  /  ширина × высота',3.5,True)
            elevation(page,wall,room['width' if wall in 'ac' else 'depth'],room['height'],
                      surveys.get(wall,{}),records,records[start:start+10])
            canvas.showPage()
    if (room.get('measurements') or {}).get('mounts'):
        mounting_pages(canvas,title,reference,room,boxes,parts,surveys)
    cuts=[]
    seen=set()
    for module,_ in boxes:
        for solid in module.view.solids:
            part=solid.part
            key=part.get('source_item_id')
            if not key or key in seen:
                continue
            seen.add(key)
            item=parts.get(key,{})
            for i,op in enumerate(item.get('blank_cutouts') or [],1):
                cuts.append((part.get('mark') or module.mark,item.get('name') or part.get('name') or 'Деталь',i,op))
    for start in range(0,len(cuts),16):
        page=Page(canvas,wide=True)
        sheet(page,'МОНТАЖ','Вырезы по деталям'+(' · продолжение' if start else ''),title,reference,
              'X и Y заданы от выбранных кромок до габарита выреза. Ориентацию сверить по чертежу отдельной детали.')
        for x,t in [(9,'Поз.'),(33,'Деталь'),(114,'Вырез'),(165,'X по ширине'),(202,'Y по длине'),(239,'Размер · мм')]:
            page.text(x,29,t,3.25,True,INK)
        for index,(mark,name,n,op) in enumerate(cuts[start:start+16]):
            y=39+index*9.2
            if index%2==0:
                page.rect(9,y-4.3,279,8.6,PALE)
            page.text(10,y,mark,3.15,True,TEAL,limit=21)
            page.text(33,y,name,3.12,True,INK,limit=78)
            page.text(114,y,str(n)+' · '+CUTS.get(op['kind'],'Вырез'),3.1,False,INK,limit=49)
            for x,axis in [(165,'x'),(202,'y')]:
                edge='от конца' if op.get('from'+axis.upper()) else 'от начала'
                page.text(x,y,fmt(op[axis])+' '+edge,3.05,False,MUTED,limit=35)
            size=fmt(op['w'])+' × '+fmt(op['h'])+('   R'+fmt(op['r']) if op.get('r') else '')
            page.text(239,y,size,3.08,True,INK,limit=48)
        canvas.showPage()
