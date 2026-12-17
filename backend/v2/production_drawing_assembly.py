"""Exploded assembly pages, dimensioned views and position lists."""
from reportlab.lib.colors import HexColor

from .constructor_cutlist import panel_edges
from .customer_hardware import module_rows
from .production_drawing_layout import (Album,band,fitted,fit_text,front_project,label,measured_view,paginate,
    project_iso,project_solids,projection_bounds,right_project,table,table_rows)
from .production_drawing_overview import draw_overview, illustration
from .workshop_pdf import H,W,INK,MARK,MUTED,RULE,number,paragraph


LEFT=34
RIGHT=616
SPAN=W-68
TOP=H-122
PART_WIDTHS=(55,168,114,48,42,38,47,W-RIGHT-34-512)
HARDWARE_WIDTHS=(W-RIGHT-153,119)
PART_HEADERS=('Поз.','Деталь','Материал','Длина','Шир.','Толщ.','Торцы','Шт.')
STEP=HexColor('#9a561a')
HIDDEN={'outline','niche','appliance_plan'}
DETAIL_SIZE=8.2
OVERVIEW=(LEFT,187,681,482)
REVERSE_VIEW=(LEFT,77,SPAN,568)


def overview_steps(views):
    yield 'Разметьте помещение','Сверьте размеры стен и отметки от чистового пола по листам 2D.'
    floor_title = 'Соберите нижний ряд'
    if any(v.tier=='tall' for v in views):
        floor_title = 'Соберите нижний ряд и пеналы' if any(v.tier=='lower' for v in views) else 'Выставьте шкафы в ряд'
    for layers,title,value in (
        (('lower','tall'),floor_title,'Выставьте корпуса по привязкам. Проверьте уровни и стыки соседних секций.'),
        (('upper',),'Закрепите верхний ряд','Привяжите низ шкафов к отметкам от чистового пола на развёртках.'),
        (('shared',),'Установите общие детали','Совместите панели по плану. Сверьте положение стыков и передних торцов.')):
        codes=', '.join(v.mark for v in views if v.tier in layers)
        if codes:
            yield title,codes+'. '+value
    yield 'Установите фасады и наполнение','Отрегулируйте зазоры, проверьте полный ход дверей, ящиков и техники.'


def index(c,views,top):
    band(c,'Указатель модулей',LEFT,top,SPAN)
    span=SPAN/4
    lines=(len(views)+3)//4
    for i,view in enumerate(views):
        column,row=divmod(i,lines)
        x=LEFT+column*span
        y=top-36-row*19
        paragraph(c,view.mark,x,y,40,9,True,MARK)
        paragraph(c,fit_text(view.name,span-48,'Sales',9),x+39,y,span-46,9)


def overview(c,views,picture):
    band(c,'Общий вид с номерами модулей',LEFT,TOP,OVERVIEW[2])
    draw_overview(c,OVERVIEW,*picture)
    x=742
    band(c,'Очередность сборки',x,TOP,W-x-34)
    y=TOP-40
    for i,(title,step) in enumerate(overview_steps(views),1):
        paragraph(c,f'{i:02d}',x,y,30,13,True,STEP)
        y-=paragraph(c,title,x+33,y,W-x-67,13,True)+4
        y-=paragraph(c,step,x+33,y,W-x-69,10)+14
    index(c,views[:24],171)


def edge_symbol(part):
    pattern=part.get('edge_code')
    if isinstance(pattern,str) and len(pattern)==4 and set(pattern)<=set('01'):
        mask=[p=='1' for p in pattern]
        review=False
    else:
        raw=part.get('edges',())
        sides,review=panel_edges({**part,'edges':raw})
        mask=[bool(e) for e in sides['length']+sides['width']]
        review=review or any(e.get('side') not in (0,1) for e in raw)
    def paint(c,x,y,width,height):
        if review:
            paragraph(c,'сверка',x+3,y+height-2,width-5,7,color=MUTED)
            return
        left=x+(width-19)/2
        bottom=y+(height-9)/2
        right,top=left+19,bottom+9
        c.setStrokeColor(MUTED)
        c.setLineWidth(.36)
        c.rect(left,bottom,19,9,stroke=1,fill=0)
        c.setStrokeColor(MARK)
        c.setLineWidth(1.5)
        for selected,edge in zip(mask,((left,top,right,top),(left,bottom,right,bottom),
                                      (left,bottom,left,top),(right,bottom,right,top))):
            if selected:
                c.line(*edge)
    return paint


def position_rows(view,labels):
    name=view.data['name']+' · '
    return [(p['mark'],p['name'].removeprefix(name),labels(p),number(p['length']),number(p['width']),
             number(p['thickness']),edge_symbol(p),p.get('qty',1)) for p in view.data['parts']]


def centered_explosion(solids,view):
    if not solids:
        return []
    positions=[view.frame.local(p) for s in solids for p in s.points]
    dimensions=[(min(a),max(a)) for a in zip(*positions)]
    center=tuple((a+b)/2 for a,b in dimensions)
    step=max(55,min(150,(dimensions[0][1]-dimensions[0][0])*.19))
    boxes={key:[view.frame.local(p) for s in solids if s.drawer==key for p in s.points]
           for key in {s.drawer for s in solids if s.drawer is not None}}
    centers={key:tuple((min(a)+max(a))/2 for a in zip(*points)) for key,points in boxes.items()}
    result=[]
    for solid in solids:
        src=[view.frame.local(p) for p in solid.points]
        size=[max(a)-min(a) for a in zip(*src)]
        at=view.frame.local(solid.center)
        shift=[0,0,0]
        thin=min(range(3),key=size.__getitem__)
        if solid.drawer is not None:
            drawer_center=centers[solid.drawer]
            shift[1]=(drawer_center[1]-center[1])*.52
            if solid.kind=='front':
                shift[2]=step*1.35
            else:
                shift[thin]+=step*.62*(1 if at[thin]>=drawer_center[thin] else -1)
        elif solid.kind in ('front','profile'):
            shift[2]=step*(1.35 if solid.kind=='front' else .5)
        elif solid.kind=='back':
            shift[2]=-step*1.15
        elif solid.kind=='foot':
            shift[1]=-step*.58
        else:
            shift[thin]=step*(1 if at[thin]>=center[thin] else -1)
        result.append(solid.shift(view.frame.turn(shift)))
    return result


def exploded(c,solids,view,viewport,*,shift=True):
    if not solids:
        return
    project=lambda p:project_iso(view.frame.local(p))
    placed=centered_explosion(solids,view) if shift else solids
    x,y,width,height=viewport
    point,_=fitted(projection_bounds(placed,project),(x+50,y+11,width-100,height-22))
    project_solids(c,placed,project,point)
    buckets=([],[])
    for solid in placed:
        if 'mark' not in solid.part:
            continue
        xx,yy=point(project(solid.center))
        buckets[int(xx>x+width/2)].append((yy,xx,solid.part['mark']))
    for side,values in enumerate(buckets):
        lane=x+width-21 if side else x+21
        if not values:
            continue
        values.sort()
        gap=min(14,(height-16)/max(1,len(values)-1))
        floor=y+7
        for i,(yy,xx,mark) in enumerate(values):
            at=max(floor,min(yy,y+height-8-(len(values)-1-i)*gap))
            c.setStrokeColor(MUTED)
            c.setLineWidth(.5)
            c.line(lane,at+3,xx,yy)
            c.setFillColor(INK)
            c.circle(xx,yy,.9,stroke=0,fill=1)
            label(c,mark,lane,at,size=7,rounding=True)
            floor=at+gap


def module_steps(view):
    groups={}
    for p in view.building:
        stage='drawer' if p.drawer is not None else p.kind
        groups.setdefault(stage,[]).append(p.part['mark'])
    body=groups.get('body',[])+groups.get('shelf',[])
    if body:
        yield 'Соберите корпус по позициям '+', '.join(body)+'. Сверьте габариты и диагонали.'
    if groups.get('back'):
        yield 'Установите заднюю стенку '+', '.join(groups['back'])+' по контуру и крепежу модели.'
    profiles=list(dict.fromkeys(s.part['mark'] for s in view.fixtures if s.kind=='profile'))
    if profiles:
        yield 'Закрепите '+', '.join(profiles)+' в посадочных вырезах. Контуры вырезов даны в PDF обработки.'
    if groups.get('drawer'):
        yield 'Соберите ящики '+', '.join(groups['drawer'])+'. Проверьте уровень направляющих и полный ход.'
    if groups.get('front'):
        yield 'Установите фасады '+', '.join(groups['front'])+' и отрегулируйте зазоры.'
    if groups.get('counter'):
        yield 'Выставьте столешницу '+', '.join(groups['counter'])+' по контуру. Сверьте стыки и свесы с листом 2D.'
    if not groups:
        yield 'Сверьте позиции и габариты в таблице деталей.'


def draw_module(c,view,chosen,hardware,first,edition=False):
    if chosen or first:
        band(c,'Разнесённая сборка',LEFT,TOP,RIGHT-LEFT-22)
    c.setStrokeColor(RULE)
    c.setLineWidth(.6)
    c.line(RIGHT-16,52,RIGHT-16,TOP)
    marks={row[0] for row in chosen}
    body=[s for s in view.building if s.part['mark'] in marks]
    shared=[s for s in view.solids if s not in view.building and s.part['mark'] in marks]
    drawers=[s for s in body if s.drawer is not None]
    core=[s for s in body if s.drawer is None]
    y=TOP
    if chosen:
        band(c,'Детали по позициям',RIGHT,y,W-RIGHT-34)
        y=table(c,RIGHT,y-33,PART_WIDTHS,PART_HEADERS,chosen,size=DETAIL_SIZE)
        y-=paragraph(c,'Габариты готовых деталей. На значке выделены оклеенные стороны.',
                     RIGHT,y-6,W-RIGHT-34,8,color=MUTED)+16
    if hardware:
        band(c,'Крепёж и фурнитура этого узла',RIGHT,y,W-RIGHT-34)
        table(c,RIGHT,y-33,HARDWARE_WIDTHS,('Наименование и артикул','Количество'),hardware)
    if body:
        height=245 if not shared else 211
        width=RIGHT-LEFT-25
        if first:
            core=core+[s for s in view.fixtures if s.kind in ('foot','profile')]
        if drawers and core:
            half=(width-12)/2
            paragraph(c,'Корпус',LEFT,TOP-32,half,9,True,MARK)
            paragraph(c,'Ящики и фасады',LEFT+half+12,TOP-32,half,9,True,MARK)
            exploded(c,core,view,(LEFT,395+(34 if shared else 0),half,height))
            exploded(c,drawers,view,(LEFT+half+12,395+(34 if shared else 0),half,height))
        else:
            exploded(c,core or drawers,view,(LEFT,395+(34 if shared else 0),width,height))
    elif chosen and not shared:
        paragraph(c,'Проверьте исходную геометрию отмеченных деталей в модели БАЗИСа.',LEFT,TOP-46,528,11)
    if shared:
        exploded(c,shared,view,(LEFT+10,383,RIGHT-LEFT-46,47),shift=False)
    solids=view.building+[s for s in view.fixtures if s.kind not in HIDDEN]
    if not solids:
        solids=[s for s in view.fixtures if s.kind=='outline']
    if solids and first:
        width=(RIGHT-LEFT-47)/2
        for idx,(heading,project) in enumerate((('Вид спереди',front_project(view.frame)),
                                              ('Вид справа',right_project(view.frame)))):
            x=LEFT+idx*(width+16)
            band(c,heading,x,373,width)
            if edition:
                from .album_xray import transparent
                transparent(c,view,solids,project,(x+34,184,width-53,144),idx==0,True)
            else:
                measured_view(c,solids,project,(x+34,184,width-53,144))
        band(c,'Порядок сборки',LEFT,149,RIGHT-LEFT-25)
        top=117
        for index,step in enumerate(module_steps(view),1):
            paragraph(c,str(index),LEFT,top,15,9,True,STEP)
            top-=paragraph(c,step,LEFT+20,top,RIGHT-LEFT-46,8.5)+3


def render(name,reference,views,labels,material=None,*,source=None):
    album=Album('СБОРКА',name,reference)
    album.edition=source is not None
    if album.edition:
        from .album_r05 import locations, assembly_checks
        album.kind='Сборка и монтаж'
        album.add('План и расположение модулей','Размеры в мм. Нажмите на модуль или этап сборки для перехода к чертежу.',locations,views,album)
        assembly_checks(album,views,source)
    picture=illustration(views,OVERVIEW,material=material)
    album.add('Очередность сборки' if album.edition else 'Сборочный чертёж кухни','Номера на общем виде совпадают с указателем и листами сборки.',
              overview,views,picture)
    for extra in range(24,len(views),36):
        album.add('Указатель модулей · продолжение','Позиции в порядке сборочных листов.',index,views[extra:extra+36],TOP)
    for view in views:
        parts=position_rows(view,labels)
        rows=[(r['name']+(' · арт. '+r['article'] if r['article'] else ''),r['installed'])
              for r in module_rows(view.data['items'])]
        blocks=list(paginate(parts,PART_WIDTHS,475,size=DETAIL_SIZE)) or [[]]
        for i,block in enumerate(blocks):
            part_height=sum(height for height,_ in table_rows(block,PART_WIDTHS,size=DETAIL_SIZE))
            room=TOP-185-part_height if block else TOP-110
            hardware=next(paginate(rows,HARDWARE_WIDTHS,room),[])
            rows=rows[len(hardware):]
            title=f'{view.mark} · {view.name}'+(' · продолжение' if i else '')
            album.add(title,'Позиции и размеры по модели. Условные цвета показывают границы деталей.',
                      draw_module,view,block,hardware,i==0,album.edition)
        for hardware in paginate(rows,HARDWARE_WIDTHS,TOP-110):
            album.add(f'{view.mark} · {view.name} · фурнитура','Крепёж и фурнитура по спецификации модуля.',
                      draw_module,view,[],hardware,False)
    remaining=[view.mark for view in views if view.mark not in picture[1] and view.solids]
    if remaining:
        reverse=illustration(views,REVERSE_VIEW,material=material,alternate=True,marks=remaining)
        if reverse[1]:
            album.add('Общий вид с другой стороны','Дополнительные привязки модулей в сборе.',
                      lambda c:draw_overview(c,REVERSE_VIEW,*reverse))
    if album.edition:
        from .album_r05 import assembly_end
        assembly_end(album,views)
    return album.pdf()
