"""Transparent A3 projections, all coordinates in the saved production frames."""
from collections import defaultdict
from math import ceil, sqrt

from reportlab.lib.colors import HexColor, white
from .production_drawing_layout import (band, fitted, fit_text, front_project, right_project,
                                         projection_bounds, project_xz, label, table, paginate)
from .production_drawing_geometry import Frame, convex_hull
from .workshop_pdf import H, W, MARK, INK, RULE, MUTED, number, dimension, paragraph

BLUE = HexColor('#145D8A')
OAK = HexColor('#985021')
MINT = HexColor('#CCE1D9')
TEAL = HexColor('#006F64')
HINT = 'Синий — проёмы в свету. Зелёный пунктир — фасады (Ш × В). Коричневый — ящики. Размеры в мм.'


def parts(view):
    visible = view.building + [s for s in view.fixtures if s.kind in ('foot', 'profile', 'equipment')]
    return visible or [s for s in view.fixtures if s.kind in ('outline', 'niche')]


def bounds(solids, project):
    return tuple(round(v, 3) for v in projection_bounds(solids, project))


def projected(view):
    front = front_project(view.frame)
    return [(s, bounds([s], front)) for s in parts(view)]


def openings(view):
    """Between the physical inner edges. Ignore fronts, backs and short rails."""
    vertical, horizontal = [], []
    for s, (x, y, u, v) in projected(view):
        if s.kind not in ('body', 'shelf', 'counter') or s.drawer is not None:
            continue
        if not 0 < min(u-x, v-y) <= 65:
            continue
        if v-y > u-x:
            vertical.append((x, u, y, v))
        elif u-x > v-y:
            horizontal.append((x, u, y, v))
    bays = set()
    for x, left, low, high in sorted(vertical):
        for right, end, lower, higher in sorted(vertical):
            a, b = max(low, lower), min(high, higher)
            if right <= left + 1 or b <= a:
                continue
            # A partial divider only splits the bays at its actual height.
            stops = {a, b}
            blockers = [(z, t) for l, r, z, t in vertical if l >= left and r <= right and t > a and z < b]
            for z, t in blockers:
                stops.update((max(a, z), min(b, t)))
            levels = sorted(stops)
            for bot, top in zip(levels, levels[1:]):
                if any(z < top and t > bot for z, t in blockers):
                    continue
                floor = bot
                shelves = sorted((z, t) for l, r, z, t in horizontal
                                 if l <= left + 1 and r >= right - 1 and z < top and t > bot)
                for z, t in shelves + [(top, top)]:
                    if z > floor + 1:
                        bays.add((left, floor, right, z))
                    floor = max(floor, t)
    return sorted(bays)


def stroke(c, x1, y1, x2, y2, text, vertical=False, size=9):
    if (y2-y1 if vertical else x2-x1) < max(14, len(text)*size*.68 + 4):
        return
    c.saveState()
    if vertical:
        c.translate(x1, y1)
        c.rotate(90)
        x1, y1, x2, y2 = 0, 0, y2-y1, 0
    c.setStrokeColor(BLUE)
    c.setLineWidth(.48)
    c.line(x1, y1, x2, y2)
    for x in (x1, x2):
        c.line(x-1.6, y1-1.8, x+1.6, y1+1.8)
    c.setFillColor(white)
    c.setFont('SalesBold', size)
    width = c.stringWidth(text, 'SalesBold', size)+4
    c.rect((x1+x2-width)/2, y1-size*.46, width, size, stroke=0, fill=1)
    c.setFillColor(BLUE)
    c.drawCentredString((x1+x2)/2, y1-size*.34, text)
    c.restoreState()


def outlines(c, solids, project, point):
    """Project both contours, including notches, without hiding the shelves."""
    c.saveState()
    for s in sorted(solids, key=lambda a: (a.kind == 'front', a.kind == 'drawer', a.kind != 'back')):
        door = s.kind in ('front', 'glass')
        box = s.kind == 'drawer' or (s.drawer is not None and not door)
        light = s.kind in ('back', 'outline')
        c.setStrokeColor(TEAL if door else OAK if box else MUTED if light else INK)
        c.setLineWidth(1.05 if door else .54 if light or box else .72)
        c.setDash([4, 2] if door else [2, 2] if light else [])
        planes = []
        for face in s.faces():
            pts = [point(project(p)) for p in face]
            area = abs(sum(x*b-y*a for (x,y),(a,b) in zip(pts, pts[1:]+pts[:1])))
            if area > .06:
                planes.append((area, pts))
        if not planes:
            continue
        area, pts = max(planes, key=lambda a: a[0])
        if len(pts) == 4 and len(s.rings[0]) > 4:
            pts = [point(p) for p in convex_hull(project(p)[:2] for p in s.points)]
        if len(pts) < 3:
            continue
        path = c.beginPath()
        path.moveTo(*pts[0])
        for p in pts[1:]:
            path.lineTo(*p)
        path.close()
        fill = not (door or box or light) and min(max(a)-min(a) for a in zip(*pts)) < 14
        c.setFillColor(MINT)
        c.drawPath(path, stroke=1, fill=int(fill))
    c.restoreState()


def annotate(c, view, point, size=9):
    last = set()
    for x, y, u, v in openings(view):
        a,b = point((x,y))
        r,t = point((u,v))
        if (x,u) not in last and t-b > 17:
            stroke(c,a,b+9,r,b+9,number(u-x),size=size)
            last.add((x,u))
        if r-a > 19:
            stroke(c,r-9,b,r-9,t,number(v-y),True,size)


def dimensions(c, point, box, size=9, dx=18, dy=18):
    x,y,u,v = box
    a,b = point((x,y))
    r,t = point((u,v))
    if r-a > 10:
        dimension(c,a,b-dy,r,b-dy,number(u-x),extension=((a,b),(r,b)),size=size)
    if t-b > 10:
        dimension(c,a-dx,b,a-dx,t,number(v-y),extension=((a,b),(a,t)),size=size)


def transparent(c, view, solids, project, rect, front=True, short=False):
    if not solids:
        return
    box = bounds(solids,project)
    point,_ = fitted(box,rect)
    outlines(c,solids,project,point)
    dimensions(c,point,box,8 if short else 10)
    if front:
        annotate(c,view,point,7 if short else 9.5)


def module_extent(view):
    """External dimensions on the cabinet's axes, including its fronts and feet."""
    solids=parts(view)
    if not solids:
        return None
    x,y,r,t=bounds(solids,front_project(view.frame))
    z,_,back,_=bounds(solids,right_project(view.frame))
    return (r-x,t-y,back-z)


def envelope(views):
    group = [s for v in views for s in parts(v)]
    if not group:
        return ''
    x,y,u,v = bounds(group,front_project(Frame()))
    z,_,e,_ = bounds(group,right_project(Frame()))
    return ' × '.join(number(a) for a in (u-x,v-y,e-z))


def plan(c, views, rect):
    tagged = [(v,parts(v)) for v in views if parts(v) and v.tier != 'shared']
    if not tagged:
        tagged = [(v,parts(v)) for v in views if parts(v)]
    if not tagged:
        return
    point,_ = fitted(bounds([s for v,g in tagged for s in g],project_xz),rect)
    allbounds = []
    for view,group in tagged:
        box = bounds(group,project_xz)
        allbounds.append(box)
        outlines(c,group,project_xz,point)
        x,y = point(((box[0]+box[2])/2,(box[1]+box[3])/2))
        label(c,view.mark,x,y,rounding=True)
    total = bounds([s for v,g in tagged for s in g],project_xz)
    dimensions(c,point,total,10,26,26)
    stops = sorted({v for b in allbounds for v in (b[0],b[2])})
    for a,b in zip(stops, stops[1:]):
        x,y = point((a,total[3]))
        r,_ = point((b,total[3]))
        stroke(c,x,y+14,r,y+14,number(b-a))


def groups(views):
    walls = defaultdict(list)
    for view in views:
        if view.tier != 'shared' and parts(view):
            walls[round(view.frame.angle%360,3)].append(view)
    # Parallel, independent runs (for example an island and a wall) need
    # separate elevations when their projections would hide one another.
    runs=[]
    for angle,wall in walls.items():
        front=front_project(Frame(angle=angle))
        side=right_project(Frame(angle=angle))
        occupied=[]
        for v in wall:
            group=parts(v)
            x,y,r,t=bounds(group,front)
            z,_,back,_=bounds(group,side)
            def overlaps(box):
                a,b,u,w,start,end=box
                return min(u,r)-max(a,x)>2 and min(t,w)-max(b,y)>2 and min(end,back)-max(start,z)<=2
            for run,boxes in occupied:
                if not any(map(overlaps,boxes)):
                    break
            else:
                run,boxes=[],[]
                occupied.append((run,boxes))
                runs.append(run)
            run.append(v)
            boxes.append((x,y,r,t,z,back))
    return runs or [[v] for v in views if parts(v)]


def facade_sizes(c, view, point):
    """Place a measured label inside each leaf with space clear of the dimension chains."""
    for solid,(x,y,u,v) in projected(view):
        if solid.kind!='front':
            continue
        a,b=point((x,y))
        r,t=point((u,v))
        value=number(u-x)+' × '+number(v-y)
        width=c.stringWidth(value,'SalesBold',8)+6
        if r-a < width+15 or t-b < (28 if solid.drawer is not None else 42):
            continue
        cx,cy=(a+r-8)/2,(b+t)/2
        c.saveState()
        c.setFillColor(white)
        c.rect(cx-width/2,cy-5,width,11,stroke=0,fill=1)
        c.setFillColor(OAK if solid.drawer is not None else TEAL)
        c.setFont('SalesBold',8)
        c.drawCentredString(cx,cy-2.8,value)
        c.restoreState()


def front_row(c, views, rect):
    """Use one true front plane for each parallel run of kitchen modules."""
    if not views:
        return
    frame = Frame(angle=views[0].frame.angle)
    project = front_project(frame)
    data = [(v,parts(v)) for v in views]
    box = bounds([s for _,g in data for s in g],project)
    point,_ = fitted(box,rect)
    for view,solids in data:
        outlines(c,solids,project,point)
        x,y,u,v = bounds(solids,project)
        translate = lambda p: point(project(view.frame.world((*p,0))))
        facade_sizes(c,view,translate)
        annotate(c,view,translate,8.5)
        a,b = point((x,y))
        r,t = point((u,v))
        if r-a >= 24:
            label(c,view.mark,(a+r)/2,t-14,size=8.5)
        station = point((x,box[3]))[1] + (30 if view.tier == 'upper' else 12)
        stroke(c,a,station,r,station,number(u-x),size=9.5)
    dimensions(c,point,box,10,23,21)
    # Vertical levels at the installation line are measured from finished floor.
    right=point((box[2],box[1]))[0]
    heights={height for _,g in data for height in bounds(g,project)[1::2]}
    previous=-1e9
    for level in sorted(heights):
        y=point((box[2],level))[1]
        if y-previous<12:
            continue
        c.setStrokeColor(MARK)
        c.setLineWidth(.5)
        c.line(right+2,y,right+11,y)
        c.line(right+2,y,right+6,y+3)
        c.setFont('SalesBold',8)
        c.setFillColor(MARK)
        c.drawString(right+13,y-3,('+' if level>0 else '')+number(level))
        previous=y


def filling_note(views):
    notes=[]
    for view in views:
        levels=sorted({round(view.frame.center[1]+y,3) for solid,(x,y,u,v) in projected(view)
                       if solid.kind=='shelf' and solid.drawer is None})
        info=[]
        if levels:
            info.append('низ полок от пола '+' / '.join(map(number,levels)))
        specs=((item.get('assistant_carcass') or {}).get('spec') or {} for item in view.data.get('items',[]))
        spec=next((s for s in specs if s.get('rods') or ((s.get('surround') or {}).get('upper') or {}).get('rods')),None)
        if spec:
            from .wardrobe_estimate import rod_lengths
            try:
                rods=[number(cut) for _,cut,_ in rod_lengths(spec)]
                if rods:
                    info.append('длина штанг '+' / '.join(rods))
            except (KeyError,IndexError,TypeError,StopIteration,RuntimeError,ValueError):
                info.append('размеры штанг уточнить')
        if info:
            notes.append(view.mark+'   '+'  ·  '.join(info))
    return '      '.join(notes) or 'Отметки высоты справа даны от чистового пола.'


def front_grid(c, runs, rect):
    x,y,w,h = rect
    cols = min(len(runs),max(1,ceil(sqrt(len(runs)*w/h/1.6))))
    if len(runs)==3:
        cols=3
    rows = ceil(len(runs)/max(1,cols))
    for j,run in enumerate(runs):
        cw,ch = w/cols,h/rows
        front_row(c,run,(x+cw*(j%cols)+37,y+h-ch*(j//cols+1)+36,max(1,cw-95),max(1,ch-88)))


def per_module(c, view):
    solids = parts(view)
    if not solids:
        return
    panels = [('Вид спереди',front_project(view.frame)),('Вид справа',right_project(view.frame)),
              ('Вид сверху',lambda p:project_xz(view.frame.local(p)))]
    for i,(title,project) in enumerate(panels):
        x = (34,498,813)[i]
        w = (438,290,344)[i]
        band(c,title,x,H-124,w)
        rect=(x+42,111 if i!=2 else 458,w-56,555 if i!=2 else 212)
        transparent(c,view,solids,project,rect,i==0)
    band(c,'Установочные размеры',813,397,344)
    rows=module_sizes(view)
    table(c,813,365,(118,116,110),('Элемент','Ш × В','Низ от пола'),rows[:10])
    if len(rows)>10:
        paragraph(c,'Остальные размеры на следующем листе.',813,66,344,10,color=MARK)


def module_sizes(view):
    y0=view.frame.center[1]
    result=[('Проём '+str(i),number(u-x)+' × '+number(v-y),number(y+y0))
            for i,(x,y,u,v) in enumerate(openings(view),1)]
    for s,(x,y,u,v) in projected(view):
        if s.kind in ('front','shelf','counter') or (s.kind=='body' and v-y<=55 and u-x>65):
            result.append((s.part.get('mark') or '—',number(u-x)+' × '+number(v-y),number(y+y0)))
    return result


def add_views(album, views):
    for v in views:
        if not parts(v):
            continue
        title=v.mark+'   /   '+v.name
        album.add(title,HINT,per_module,v)
        for block in paginate(module_sizes(v)[10:], (285,370,467), 565):
            album.add(title+'   /   Размеры по высоте','Отметки от чистового пола. Проёмы в свету, по порядку снизу вверх в каждой секции.',
                      table,34,H-130,(285,370,467),('Элемент','Ширина × высота','Низ от пола'),block)

