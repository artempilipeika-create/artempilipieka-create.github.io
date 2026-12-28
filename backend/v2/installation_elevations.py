"""Orthogonal site sheets. All coordinates come from the room and the project, in mm."""
from .manual_assembly_views import Page, BLUE, INK, LINE, MUTED, ORANGE, PALE, TEAL, WHITE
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


def wall_records(room, wall, boxes, parts):
    from .manual_assembly_steps import stage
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
    yield from wall_objects(room, wall)


def outline(p, pts, color, weight=.3):
    for a,b in zip(pts, pts[1:]):
        p.line(*a, *b, color, weight)


def elevation(p, wall, length, height, survey, records, focus):
    # The survey always uses the floor-plan origin, even on reversed elevations.
    # The left/right wall distances below are measured by an observer in the room.
    reverse = wall in 'cd'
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
        p.text(187,line+4.6,'X '+fmt(along)+'   Y '+fmt(low)+'      '+fmt(w)+' × '+fmt(h),3.12,True,INK,limit=100)
        p.text(187,line+8.8,note if inside else 'За габаритом помещения · проверьте замер',2.92,False,
               MUTED if inside else ORANGE,limit=100)
    if not focus:
        p.text(169,43,'У этой стены нет отмеченных изделий и коммуникаций.',3.1,False,MUTED,limit=118)
    p.text(x(0), bottom+5, '0', 3.2, True, BLUE,'center')
    p.text(10,169,'По горизонтали от угла '+WALLS[wall][1]+(' справа налево' if reverse else ' слева направо')+
           ' · высоты от пола.',3,True,MUTED,limit=150)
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


def plan_lines(p,room,x,y,s):
    contour=(room.get('measurements') or {}).get('contour') or {}
    width,depth=room['width']*s,room['depth']*s
    points=[(x+u*s,y+v*s) for u,v in contour.get('points',[])]
    if points:
        outline(p,points+(points[:1] if contour.get('closed') else []),TEAL,.6)
    for label,px,py in [('A',x+width/2,y+3),('B',x+width-2.5,y+depth/2),
                        ('C',x+width/2,y+depth+4),('D',x+2.5,y+depth/2)]:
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
    p.text(9,181,'Оранжевый · проёмы и коммуникации. Точные привязки на развёртках.',2.94,True,ORANGE,limit=139)


def pages(canvas, title, reference, source, boxes):
    from .manual_assembly_steps import sheet
    room=source.scene['room']
    surveys = {r['wall']:r for r in (room.get('measurements') or {}).get('walls',[])}
    parts = {p['item_id']:p for p in source.scene.get('items',[])}
    for wall,(name,origin) in WALLS.items():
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
