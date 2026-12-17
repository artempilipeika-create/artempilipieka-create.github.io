"""Orthographic workshop sheets from the saved model, at matched scales."""
from collections import defaultdict
from math import hypot

from reportlab.lib.colors import HexColor

from .production_drawing_geometry import Frame,convex_hull
from .production_drawing_layout import (Album,band,fitted,fit_text,front_project,label,measured_view,
    paginate,paint_polygon,project_solids,project_xz,projection_bounds,table)
from .workshop_pdf import H,W,INK,MARK,MUTED,RULE,dimension,number,paragraph


LEFT=34
SPAN=W-68
HALF=(SPAN-24)/2
RIGHT=LEFT+HALF+24
TOP=H-122
WALLS={0:'А',90:'Б',180:'В',270:'Г'}
TIERS={'lower':'#d7e6e2','upper':'#dfc9a8','tall':'#cbd1c4','shared':'#d7e1e1'}
TOP_COLS=(68,104,72,HALF-244)
TOP_HEADERS=('Поз.','Габарит','Толщ.','Материал')


def plan_solids(view):
    if view.building and all(s.kind=='front' for s in view.building):
        appliance=[s for s in view.fixtures if s.kind=='niche']
        if appliance:
            return appliance
    return view.building or [s for s in view.fixtures if s.kind=='outline']


def chains(c,stops,point,offset,vertical=False):
    for a,b in zip(stops,stops[1:]):
        if b-a<=.05:
            continue
        x,y=point(a)
        p,q=point(b)
        if hypot(p-x,q-y)<15:
            continue
        if vertical:
            dimension(c,x+offset,y,p+offset,q,number(b-a),extension=((x,y),(p,q)),size=8)
        else:
            dimension(c,x,y+offset,p,q+offset,number(b-a),extension=((x,y),(p,q)),size=8)


def plan(c,views,source):
    room=source.geometry['technical']['room']
    w,d=room['width'],room['depth']
    room_box=(-w/2,-d/2,w/2,d/2)
    keygroups=([v for v in views if v.tier in ('lower','tall')],
               [v for v in views if v.tier in ('upper','tall')])
    by_wall=defaultdict(list)
    for column,(title,group) in enumerate(zip(('Нижние шкафы и пеналы','Верхние шкафы и пеналы'),keygroups)):
        x=LEFT+column*(HALF+24)
        band(c,title,x,TOP,HALF)
        point,_=fitted(room_box,(x+47,198,HALF-75,453))
        corners=[(-w/2,d/2),(w/2,d/2),(w/2,-d/2),(-w/2,-d/2)]
        paint_polygon(c,[point(p) for p in corners],None,stroke=RULE)
        for view in group:
            solids=plan_solids(view)
            if not solids:
                continue
            tone=HexColor(TIERS[view.tier])
            # Use the measured carcass envelope for square runs; preserve actual
            # footprints for corners made out of several panels.
            if 'углов' in view.name.lower() or any(len(s.rings[0])>4 and s.kind=='body' for s in solids):
                for s in solids:
                    shape=convex_hull(p[:2] for p in map(project_xz,s.points))
                    if len(shape)>2:
                        paint_polygon(c,[point(p) for p in shape],tone,width=.45)
            else:
                shape=convex_hull(p[:2] for s in solids for p in map(project_xz,s.points))
                paint_polygon(c,[point(p) for p in shape],tone,width=.55)
            box=projection_bounds(solids,project_xz)
            u,v=point(((box[0]+box[2])/2,(box[1]+box[3])/2))
            label(c,view.mark,u,v)
        if column==0:
            for view in views:
                for s in view.solids:
                    if s.kind=='counter':
                        c.setDash([3,2])
                        paint_polygon(c,[point(project_xz(p)) for p in s.rings[1]],None,stroke=MARK)
                        c.setDash([])
                for s in view.fixtures:
                    if s.kind=='appliance_plan':
                        contour=convex_hull(project_xz(p)[:2] for p in s.points)
                        paint_polygon(c,[point(p) for p in contour],HexColor('#f2f6f4'),stroke=MARK)
        window=point((-w/2,d/2))
        a,b=point((w/2,d/2)),point((-w/2,-d/2))
        dimension(c,window[0],window[1]+35,a[0],a[1]+35,number(w),extension=(window,a),size=9)
        dimension(c,window[0]-34,b[1],window[0]-34,window[1],number(d),extension=(b,window),size=9)
        for angle in (0,90,180,270):
            siblings=[v for v in group if round(v.frame.angle)%360==angle]
            if not siblings:
                continue
            projection=(lambda p:p[0]) if angle in (0,180) else (lambda p:-p[2])
            span=w if angle in (0,180) else d
            stations={-span/2,span/2}
            for view in siblings:
                coordinates=[projection(p) for s in plan_solids(view) for p in s.points]
                if coordinates:
                    stations.update((round(min(coordinates),2),round(max(coordinates),2)))
                if view.mark not in by_wall[angle]:
                    by_wall[angle].append(view.mark)
            horizontal=angle in (0,180)
            positive=angle in (0,90)
            anchor=(d/2 if positive else -d/2) if horizontal else (w/2 if positive else -w/2)
            chain_point=(lambda v:point((v,anchor))) if horizontal else (lambda v:point((anchor,v)))
            chains(c,sorted(stations),chain_point,17 if positive else -17,vertical=not horizontal)
            if horizontal:
                a,b=point((0,anchor*.40))
            else:
                a,b=point((anchor*.40,0))
            label(c,{0:'А ↑',90:'Б →',180:'В ↓',270:'← Г'}[angle],a,b,size=9)
    band(c,'Привязки по стенам',LEFT,189,HALF)
    band(c,'Отметки от чистового пола',RIGHT,189,HALF)
    for row,(angle,marks) in enumerate(sorted(by_wall.items())):
        caption=fit_text('Стена '+WALLS[angle]+' · '+', '.join(marks),HALF-14,'Sales',10)
        paragraph(c,caption,LEFT+6,163-20*row,HALF-14,10,color=MARK)
    counters=[s for view in views for s in view.solids if s.kind=='counter']
    if counters:
        heights=sorted({round(max(p[1] for p in s.points),2) for s in counters})
        paragraph(c,'Верх столешницы · '+', '.join(map(number,heights))+' мм',RIGHT+6,164,HALF-12,9,True)
    ends=sorted({round(min(p[1] for s in solids for p in s.points),2) for v in views if v.tier=='upper'
                 for solids in [plan_solids(v)] if solids})
    if ends:
        paragraph(c,'Низ верхнего ряда · '+', '.join(map(number,ends))+' мм',RIGHT+6,148,HALF-12,9)
    if counters and ends:
        gap=min(ends)-max(heights)
        if gap>0:
            paragraph(c,'От столешницы до верхнего ряда · '+number(gap)+' мм',RIGHT+6,132,HALF-12,9)


def elevation_pair(c,group,shared,angle):
    frame=Frame(angle=angle)
    projection=front_project(frame)
    panels=[s for v in group for s in (v.building or plan_solids(v))]
    hardware=[s for v in group for s in v.fixtures if s.kind in ('equipment','profile','foot')]
    shared_panels=[s for v in shared for s in v.solids
                   if s.kind=='counter' and s.part.get('drawing',{}).get('frame',{}).get('rotation')==angle]
    exterior=panels+hardware+shared_panels
    interior=[s for s in panels if s.kind!='front']+[s for s in hardware if s.part.get('purpose')!='niche']+shared_panels
    if not exterior:
        return
    thin=(172,592)
    low,_,high,top=projection_bounds(exterior,projection)
    bounds=(low,0,high,top)
    for x,caption,parts in ((LEFT,'Фасады',exterior),(RIGHT,'Внутреннее устройство',interior)):
        band(c,caption,x,TOP,HALF)
        point,_=fitted(bounds,(x+57,thin[0],HALF-72,thin[1]-thin[0]))
        project_solids(c,parts,projection,point)
        if x==RIGHT:
            for v in group:
                for opening in (s for s in v.fixtures if s.kind=='niche'):
                    u,y,_=projection(opening.center)
                    if v.tier!='tall':
                        label(c,opening.part['name'],*point((u,y)),size=7)
        levels={0,top}
        stations={low,high}
        for view in group:
            solids=plan_solids(view)
            if not solids:
                continue
            lo,base,hi,ceiling=projection_bounds(solids,projection)
            u,v=point(((lo+hi)/2,ceiling-(ceiling-base)*.21))
            label(c,view.mark,u,v)
            stations.update((round(lo,2),round(hi,2)))
            levels.update((round(base,2),round(ceiling,2)))
        chains(c,sorted(stations),lambda p:point((p,0)),-16)
        chains(c,sorted(levels),lambda p:point((low,p)),-22,vertical=True)
        a,b=point((low,0)),point((high,0))
        dimension(c,a[0],a[1]-35,b[0],b[1]-35,number(high-low),extension=(a,b),size=9)
    band(c,'Размеры и монтажные привязки',LEFT,114,SPAN)
    cols=(SPAN/3,)*3
    for i,stage in enumerate(('lower','tall','upper')):
        values=[f'{v.mark} · {v.name}' for v in group if v.tier==stage]
        if values:
            text=', '.join(values)
            paragraph(c,text[:260]+('…' if len(text)>260 else ''),LEFT+i*cols[0],81,cols[0]-14,9)


def detailed_elevations(c,group):
    span=SPAN/3
    top=H-122
    solids_by_view=[v.building+[f for f in v.fixtures if f.kind in ('foot','profile','equipment','niche')]
                    or plan_solids(v) for v in group]
    for index,(view,solids) in enumerate(zip(group,solids_by_view)):
        if not solids:
            continue
        x=LEFT+index*span
        band(c,f'{view.mark} · {view.name}',x,top,span-20)
        projection=front_project(view.frame)
        interior=[s for s in solids if s.kind not in ('front','niche') and s.part.get('purpose')!='niche'] or solids
        bounds=projection_bounds(solids,projection)
        point=measured_view(c,interior,projection,(x+43,221,span-87,383),bounds=bounds)
        levels=sorted({round(min(p[1] for p in s.points),2) for s in solids if s.kind=='shelf'})
        for height in levels:
            a=point((bounds[2],height-view.frame.center[1]))
            c.setStrokeColor(MARK)
            c.setLineWidth(.55)
            c.line(a[0],a[1],a[0]+24,a[1])
            paragraph(c,number(height),a[0]+27,a[1]+4,60,8,True,MARK)
        if levels:
            paragraph(c,'Отметки низа полок от пола · '+', '.join(map(number,levels))+' мм',x,170,span-20,10)
        y=137
        for opening in (s for s in solids if s.kind=='niche'):
            lo,base,hi,ceiling=projection_bounds([opening],projection)
            width,height=number(hi-lo),number(ceiling-base)
            label(c,width+' × '+height,*point(((lo+hi)/2,(base+ceiling)/2)),size=8)
            lower,upper=(number(k+view.frame.center[1]) for k in (base,ceiling))
            y-=paragraph(c,f'{opening.part["name"]} · {width} × {height} мм · от пола {lower}–{upper} мм',x,y,span-20,9)+7


def top_detail(c,parts,section,focus,rows):
    band(c,'Полный контур',LEFT,TOP,HALF)
    bounds=projection_bounds(parts,project_xz)
    point,_=fitted(bounds,(LEFT+50,190,HALF-83,425))
    for index,s in enumerate(parts):
        paint_polygon(c,[point(project_xz(p)) for p in s.rings[1]],
                      HexColor(('#d3b88f','#e3d3b7')[index%2]))
        x,y=point(project_xz(s.center))
        label(c,s.part['mark'],x,y)
    a,b=point(bounds[:2]),point(bounds[2:])
    dimension(c,a[0],b[1]+18,b[0],b[1]+18,number(bounds[2]-bounds[0]),
              extension=((a[0],b[1]),b),size=9)
    dimension(c,a[0]-20,a[1],a[0]-20,b[1],number(bounds[3]-bounds[1]),
              extension=(a,(a[0],b[1])),size=9)
    band(c,'Стык в плане · увеличено' if focus else 'План детали · увеличено',RIGHT,TOP,HALF)
    crop=projection_bounds(parts,project_xz)
    if focus:
        p,q=focus
        radius=max(hypot(q[0]-p[0],q[1]-p[1])*.67,42)
        x,y=(p[0]+q[0])/2,(p[1]+q[1])/2
        crop=(x-radius,y-radius,x+radius,y+radius)
    view=(RIGHT+42,386,HALF-77,261)
    paint,_=fitted(crop,view)
    c.saveState()
    clip=c.beginPath()
    clip.rect(*view)
    c.clipPath(clip,stroke=0,fill=0)
    for index,s in enumerate(parts):
        paint_polygon(c,[paint(project_xz(p)) for p in s.rings[1]],HexColor(('#d3b88f','#e3d3b7')[index%2]))
    c.restoreState()
    if focus:
        paragraph(c,'Длина стыка по контуру · '+number(hypot(focus[1][0]-focus[0][0],focus[1][1]-focus[0][1]))+' мм',
                  RIGHT,380,HALF,10,True,MARK)
    band(c,'Сечение по толщине',RIGHT,361,HALF)
    thick=section.part['thickness']
    thickness=min(36,max(12,thick))
    c.setFillColor(HexColor('#d3b88f'))
    c.rect(RIGHT+23,288,HALF-87,thickness,stroke=1,fill=1)
    dimension(c,RIGHT+HALF-46,288,RIGHT+HALF-46,288+thickness,number(thick),size=8)
    bottom=min(p[1] for p in section.points)
    paragraph(c,'Верх '+number(bottom+thick),RIGHT+23,336,170,9,color=MARK)
    paragraph(c,section.part['mark']+' · низ '+number(bottom),RIGHT+23,282,200,9,color=MARK)
    table(c,RIGHT,255,TOP_COLS,TOP_HEADERS,rows)
    paragraph(c,'Привязки и контур монтажа считываются по сохранённой модели. Для установки техники сверяйте шаблон выбранного прибора.',
              LEFT,112,HALF-8,10,color=MUTED)


def hinge_sheet(c,rows):
    band(c,'Оси петель по производственной расстановке',LEFT,TOP,SPAN)
    table(c,LEFT,TOP-42,(65,87,111,248,112,229,SPAN-852),
          ('Модуль','Поз.','Ш × В','Наименование','Артикул','Высоты осей от пола','От низа фасада до оси'),rows)


def render(name,reference,source,views,owners,labels,*,edition=False):
    album=Album('2D ЧЕРТЕЖИ',name,reference)
    album.edition=edition
    if edition:
        album.kind='2D   /   ПРОЗРАЧНЫЕ ВИДЫ'
    album.add('План и схема расположения модулей','Расположение нижних и верхних шкафов. Позиции общие для комплекта.',
              plan,views,source)
    if edition:
        from .album_xray import front_grid, groups, add_views, HINT
        album.add('Прозрачные виды модулей',HINT,front_grid,groups(views),(34,80,SPAN,650))
        add_views(album,views)
    walls=defaultdict(list)
    for view in views:
        if view.tier!='shared':
            walls[round(view.frame.angle%360,3)].append(view)
    shared=[v for v in views if v.tier=='shared']
    room=source.geometry['technical']['room']
    for angle,group in sorted(walls.items()):
        side=WALLS.get(angle)
        title=f'Развёртка {side} · стена {number(room["width" if angle in (0,180) else "depth"])}' if side else 'Развёртка · поворот '+number(angle)+'°'
        album.add(title,'Фасады слева, внутреннее устройство справа. Обе проекции в одном масштабе.',
                  elevation_pair,group,shared,angle)
    for layer,title in (('tall','Пеналы · внутреннее устройство и ниши техники'),
                        ('upper','Верхний ряд · внутреннее устройство')):
        if layer=='upper':
            tops=[s for v in shared for s in v.solids if s.kind=='counter']
            if tops:
                contacts=[]
                for s in tops:
                    frame=s.part['drawing']['frame']
                    f=Frame(tuple(frame['position'][axis] for axis in 'xyz'),frame['rotation'])
                    contacts.extend((s,tuple(project_xz(f.world((x,0,z)))[:2] for x,z in joint))
                                    for joint in s.part['drawing'].get('joints',()))
                sections={s.part['thickness']:s for s in tops}
                rows=[(s.part['mark'],number(s.part['length'])+' × '+number(s.part['width']),
                       number(s.part['thickness']),labels(s.part)) for s in tops]
                chunks=list(paginate(rows,TOP_COLS,168))
                for i,(section,contact) in enumerate(contacts or [(s,None) for s in sections.values()]):
                    title_top='Столешница · план и стык' if contact else 'Столешница · план и толщина'
                    album.add(title_top+(f' {i+1}' if i else ''),'Размеры и отметки по контурам сохранённой столешницы.',
                              top_detail,tops,section,contact,chunks[0])
                for chunk in chunks[1:]:
                    album.add('Столешницы · ведомость','Габариты деталей по позициям.',top_table,chunk)
        group=[v for v in views if v.tier==layer]
        for start in range(0,len(group),3):
            album.add(title,'Фронтальные виды со снятыми дверями. Отметки полок от чистового пола.',
                      detailed_elevations,group[start:start+3])
    grouped=defaultdict(list)
    for hinge in source.geometry['technical']['hinges']:
        grouped[hinge['item'],hinge['article'],hinge['side'],hinge['name']].append(hinge['y'])
    by_id={s.part['source_item_id']:s for v in views for s in v.solids if s.part.get('source_item_id') and s.kind=='front'}
    rows=[]
    for (item,article,side,name),axes in grouped.items():
        if item not in by_id:
            continue
        s=by_id[item]
        low=min(p[1] for p in s.points)
        dims=owners[item].frame
        bounds=projection_bounds([s],front_project(dims))
        rows.append((owners[item].mark,s.part['mark'],number(bounds[2]-bounds[0])+' × '+number(bounds[3]-bounds[1]),
                     f'{name or "Петля"} · {"лев." if side=="left" else "прав."} · {len(axes)} шт.',
                     article,', '.join(map(number,sorted(axes))),
                     ', '.join(number(y-low) for y in sorted(axes))))
    for page in paginate(rows,(65,87,111,248,112,229,SPAN-852),535):
        album.add('Петли · привязка по фасадам','Отметки осей от чистового пола и от нижнего торца фасада.',
                  hinge_sheet,page)
    if source.geometry['technical']['drawingNotes']:
        remarks=[(owners[note['item']].mark,note['message']) for note in source.geometry['technical']['drawingNotes']]
        for page in paginate(remarks,(80,SPAN-80),536):
            album.add('Петли · проверка привязок','Требуется уточнить расстановку перед сверлением.',hinge_notes,page)
    return album.pdf()


def top_table(c,rows):
    table(c,LEFT,TOP,TOP_COLS,TOP_HEADERS,rows)


def hinge_notes(c,rows):
    table(c,LEFT,TOP,(80,SPAN-80),('Модуль','Проверка модели'),rows)
