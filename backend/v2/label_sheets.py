"""A3 assembly and transparent orthographic sheets for the checked BLN/B3D snapshot."""
from collections import defaultdict
import math
import re

from fastapi import Response
from reportlab.lib.colors import HexColor, white, Color

from . import label_scene, label_marks, label_hardware
from .album_r05 import text, block, rule, DEEP, ACCENT, FOG, GOLD, LEFT, RIGHT, SPAN
from .label_model import apply
from .production_drawing_layout import Album, label, paint_polygon
from .production_drawing_geometry import convex_hull
from .sales_album import fonts
from .security import error
from .workshop_pdf import W, number, dimension, paragraph, MUTED

BLUE=HexColor('#1067A6')
SKY=HexColor('#E2EFFC')
MINT=HexColor('#EFF7F3')
ORANGE=HexColor('#FAEDDC')
GREY=HexColor('#B1C4BF')
R=602
RW=RIGHT-R


def bounds(points):
    return [(min(a),max(a)) for a in zip(*points)]


def extent(box):
    return [b-a for a,b in box]


def mid(box):
    return [(a+b)/2 for a,b in box]


def dimensions(values):
    return ' × '.join(map(number,values))


def mark(p):
    pos=str(p.get('pos',''))
    return pos if re.fullmatch(r'[МMЦСТЗ]?\d{1,6}(?:[ .-]\d{1,5})?',pos) else '—'


def role(p):
    if p.get('profile'):
        return 'Профиль'
    name=p['name'].lower()
    if label_marks.guide(p):
        return 'Условный контур'
    if 'царг' in name:
        return 'Царга передняя' if 'перед' in name else 'Царга задняя' if 'зад' in name else 'Царга'
    if re.search(r'з[/\.]с\b',name):
        return 'Задняя стенка'
    return p['kind']


def category(p):
    if p.get('profile'):
        return 'profile'
    if role(p)=='Условный контур':
        return 'guide'
    if p['kind'] in ('Фасад','Дверь'):
        return 'front'
    if p['drawer'] and (p['unit']!=p['group'].split('/')[0] or re.search('ящик|шуф|box',p['name'],re.I)):
        return 'drawer'
    return 'case'


def points(p):
    return [apply(p['matrix'],(a,b,z)) for z in (0,p['dim'][2]) for a,b in p['rings'][0]]


def frame(items):
    face=next((p for p in items if category(p)=='front'),None)
    if not face or len(items)<2:
        return lambda p:p
    c=mid(bounds(points(face)))
    center=mid(bounds([v for p in items for v in points(p)]))
    if abs(face['matrix'][0][2])>.9:
        return (lambda p:(-p[2],p[1],p[0])) if c[0]>=center[0] else (lambda p:(p[2],p[1],-p[0]))
    if c[2]<center[2]:
        return lambda p:(-p[0],p[1],-p[2])
    return lambda p:p


def module(items,extra,isolated):
    root=items[0]['group'].split('/')[0]
    transform=frame(items)
    def solid(p):
        pts=[transform(v) for v in points(p)]
        return dict(p=p,points=pts,box=bounds(pts),kind=category(p),role=p.get('role'))
    bodies=[solid(p) for p in items]
    fixtures=[]
    fittings=[]
    if isolated:
        fixtures=[solid(p) for p in extra.get('profiles',[]) if p['root']==root]
        fittings=[a[1:] for a in extra.get('fittings',[]) if a[0]==root]
        for a in extra.get('instances',[]):
            if a['root']!=root:
                continue
            mesh=extra['meshes'][a['mesh']]
            corners=bounds(transform(apply(a['matrix'],mesh[i:i+3])) for i in range(0,len(mesh),3))
            # Tessellation of a foot may end a few microns below its floor plane.
            corners=[tuple(round(v) if abs(v-round(v))<=.011 else v for v in pair) for pair in corners]
            vertices=[(x,y,z) for z in corners[2] for x,y in (
                (corners[0][0],corners[1][0]),(corners[0][1],corners[1][0]),
                (corners[0][1],corners[1][1]),(corners[0][0],corners[1][1]))]
            fixtures.append(dict(p={},points=vertices,box=corners,kind='hardware',role=a.get('role'),
                                 origin=transform([r[3] for r in a['matrix']])))
    visible=[s for s in bodies if s['kind']!='guide']+fixtures or bodies
    dims=bounds([p for s in visible for p in s['points']])
    module_name=items[0]['module']
    if module_name.startswith('Изделие') and len(items)==1:
        module_name='Поз. '+mark(items[0])
    faces=[s for s in bodies if s['kind']=='front']
    drawers=[s for s in bodies if s['kind']=='drawer']
    title=role(items[0]) if len(items)==1 else ('Тумба с ящиками' if drawers else 'Корпус с фасадами' if faces else 'Корпус')
    return dict(items=items,solids=visible,box=dims,title=module_name+'   /   '+title,
                code=module_name,fittings=fittings,faces=faces,drawers=drawers)


def heading(c,x,y,width,left,right=''):
    text(c,x,y,left,13,True,DEEP,width-5)
    if right:
        text(c,x+width,y,right,8.5,True,ACCENT,width*.48,True)
    c.setLineWidth(.9)
    c.setStrokeColor(ACCENT)
    c.line(x,y-7,x+width,y-7)


def stripe(c,x,y,widths,values,fill=FOG,header=False,size=9,height=19):
    block(c,x,y-height,sum(widths),height,DEEP if header else fill)
    left=x
    for j,(w,v) in enumerate(zip(widths,values)):
        text(c,left+5,y-height*.68,v,size,header or j==0,
             white if header else ACCENT if j==0 else DEEP,w-9)
        left+=w
    return y-height


def short_label(c,x,y,s):
    label(c,s,x,y-3,size=8,rounding=True)


def outline(c,solids,rect,axis,selected=None,labels=False):
    """Project the same contours and axes as the canvas, without hidden-line dimensions."""
    x,y,w,h=rect
    horizontal,vertical=axis
    def xy(p):
        # The right view has its front at left. The plan has its front below.
        return (-p[horizontal] if horizontal==2 else p[horizontal],
                -p[vertical] if vertical==2 else p[vertical])
    box=bounds([xy(v) for s in solids for v in s['points']])
    width,height=extent(box)
    scale=min((w-68)/max(width,1),(h-68)/max(height,1))
    u,v=mid(box)
    def place(a,b):
        return (x+w/2+(a-u)*scale,y+h/2+(b-v)*scale)
    a,b=place(box[0][0],box[1][0])
    d,e=place(box[0][1],box[1][1])
    stack={'hardware':0,'profile':1,'case':2,'drawer':3,'front':4,'guide':5}
    sides=[]
    notes=[]
    for s in sorted(solids,key=lambda s:(stack[s['kind']],-math.prod(extent(s['box'])))):
        panel=s['p']
        active=selected is not None and panel.get('no')==selected
        kind=s['kind']
        hull=convex_hull([place(*xy(p)) for p in s['points']])
        if len(hull)<3:
            continue
        colour=BLUE if active else GOLD if kind=='drawer' else ACCENT if kind=='front' else DEEP
        c.saveState()
        if kind=='front':
            c.setDash(4,2)
        fill=SKY if active else ORANGE if kind=='drawer' else GREY if kind in ('profile','hardware') else MINT
        opacity=.55 if active else .08 if kind=='front' else .55 if kind=='drawer' else .36
        paint_polygon(c,hull,Color(fill.red,fill.green,fill.blue,alpha=opacity),stroke=colour,
                      width=1.6 if active else .75 if kind!='hardware' else .35)
        c.restoreState()
        if horizontal==0 and panel.get('kind','').startswith('Боковина'):
            sides.append(s['box'][0])
        if labels and (kind=='front' or active):
            xx,yy=mid(bounds(hull))
            sw,sh=extent(bounds(hull))
            if sh>15 and sw>47:
                notes.append((xx,yy,mark(panel)+('   /   '+dimensions(panel['dim'][:2]) if sw>128 else '')))
    for xx,yy,caption in notes:
        short_label(c,xx,yy,caption)
    dimension(c,a,b-16,d,b-16,number(width),extension=[(a,b),(d,b)],size=10)
    dimension(c,a-16,b,a-16,e,number(height),extension=[(a,b),(a,e)],size=10)
    if len(sides)==2:
        lo,hi=sorted(sides)
        if hi[0]-lo[1]>20:
            x1,x2=[place(n,v)[0] for n in (lo[1],hi[0])]
            dimension(c,x1,e+14,x2,e+14,number(hi[0]-lo[1]),extension=[(x1,e),(x2,e)],size=9)
    return lambda v:place(*xy(v))


def explosion(c,src,rect,selected):
    if not src:
        return
    x,y,w,h=rect
    total=bounds([p for s in src for p in s['points']])
    center=mid(total)
    step=max(36,min(130,max(extent(total))*.14))
    def iso(p):
        a,b,d=p
        return (a-.6*d,b-.18*a-.32*d,a*.6+b*.45+d)
    objects=[]
    for s in src:
        at=mid(s['box'])
        axis=min(range(3),key=extent(s['box']).__getitem__)
        move=[0,0,0]
        if s['kind']=='front':
            move[2]=step*1.65
            if selected is not None:
                # Lay out the door set alongside the case. Its surface should
                # not hide the leaders pointing to the receiving side panels.
                move[0]=-extent(total)[0]-step
                move[1]=move[0]*.18+move[2]*.32
        elif s['kind'] not in ('hardware','profile'):
            move[axis]=step*(1 if at[axis]>center[axis] else -1)
        elif s['kind']=='profile':
            move[2]=step*1.65
        pts=[iso([v+d for v,d in zip(p,move)]) for p in s['points']]
        objects.append((s,pts))
    span=bounds([p for _,pts in objects for p in pts])
    sx,sy,_=extent(span)
    mx,my,_=mid(span)
    scale=min((w-80)/max(1,sx),(h-18)/max(1,sy))
    def point(p):
        return (x+w/2+(p[0]-mx)*scale,y+h/2+(p[1]-my)*scale)
    lanes=[[],[]]
    faces=[]
    tagged=set()
    for s,pts in objects:
        panel=s['p']
        active=selected is not None and panel.get('no')==selected
        colour=panel.get('colour') or (label_scene.coating(panel)['colour'] if 'raw' in panel else '#a5b7b2')
        rgb=HexColor(colour)
        n=len(pts)//2
        a,b=pts[:n],pts[n:]
        for j,q in enumerate([a,b]+[[a[i],a[(i+1)%n],b[(i+1)%n],b[i]] for i in range(n)]):
            tone=Color(*(.22+.78*v if j<2 else .13+.68*v for v in (rgb.red,rgb.green,rgb.blue)))
            faces.append(((active,sum(t[2] for t in q)/len(q)),[point(t) for t in q],
                          HexColor('#3897DB') if active else tone,BLUE if active else DEEP))
        pos=mark(panel)
        if pos=='—' or pos in tagged:
            continue
        tagged.add(pos)
        xx,yy=point(mid(bounds(pts)))
        lanes[int(xx>x+w/2)].append((yy,xx,pos))
    for _,q,fill,ink in sorted(faces,key=lambda v:v[0]):
        paint_polygon(c,q,fill,stroke=ink,width=.4)
    for i,marks in enumerate(lanes):
        mx=x+18 if i==0 else x+w-18
        gap=min(16,(h-12)/max(1,len(marks)-1))
        floor=y+6
        for j,(yy,xx,pos) in enumerate(sorted(marks)):
            cy=max(floor,min(yy,y+h-6-(len(marks)-1-j)*gap))
            c.setStrokeColor(MUTED)
            c.setLineWidth(.5)
            c.line(mx,cy,xx,yy)
            c.setFillColor(DEEP)
            c.circle(xx,yy,1.3,stroke=0,fill=1)
            short_label(c,mx,cy,pos)
            floor=cy+gap


def spec_rows(items,extra,private):
    quantities=defaultdict(int)
    grain=extra.get('grain',[])
    for p in items:
        w,h,t=p['dim']
        swapped=p['no']<=len(grain) and grain[p['no']-1]==2
        if swapped:
            w,h=h,w
        code=label_scene.coating(p)['label']
        guide=category(p)=='guide'
        name=p['name'] if private and not guide else role(p)
        sides=set()
        for e in p['edges']:
            if e['th']<=0:continue
            for j,(axis,origin) in enumerate(((1,0),(0,p['dim'][0]),(1,p['dim'][1]),(0,0))):
                if all(abs(q[axis]-origin)<.06 for q in e['points']):
                    sides.add((j+int(swapped))%4)
        quantities[(mark(p),name,'Не пилить' if guide else code,w,h,t,tuple(sorted(sides)))]+=1
    return sorted([(k,count) for k,count in quantities.items()],key=lambda row:int(row[0][0]) if row[0][0].isdigit() else 999999)


def legend(c,x,y):
    for i,(name,ink) in enumerate((('Габариты',DEEP),('Фасады',ACCENT),('Выбор по QR',BLUE),('Ящики',GOLD))):
        x1=x+i*126
        c.saveState()
        if i==1:c.setDash(3,2)
        c.setStrokeColor(ink)
        c.setLineWidth(1)
        c.line(x1,y+3,x1+18,y+3)
        c.restoreState()
        text(c,x1+22,y,name,9,False,ink)


def warning(c,view,selected):
    note='Размеры по модели в мм. Уровни отсчитаны от нижней точки модуля. Сверьте установочные зазоры.'
    if any(category(p)=='guide' for p in view['items']):
        note='Условный контур наполнения 0,1 мм исключить из распила. Сверьте габариты ящиков и крепления.'
    if not selected and 'inventory' in view:
        detail=' '.join(label_hardware.limits(view['inventory']))
        if detail:
            note=('Исключить условные контуры из распила. ' if any(category(p)=='guide' for p in view['items']) else '')+detail
    if selected:
        p=next(p for p in view['items'] if p['no']==selected)
        note='Поз. '+mark(p)+'   /   '+str(p['copy'])+' из '+str(p['count'])+'     ·     '+note
    block(c,LEFT,139,SPAN,30,ORANGE)
    text(c,LEFT+10,149,note,10,True,GOLD,SPAN-20)


def assembly(c,view,items,attachments,selected,continuation):
    solids=view['solids']
    heading(c,LEFT,700,R-LEFT-22,'Сборка по позициям','РАЗНЕСЁННЫЙ ВИД')
    cases=[s for s in solids if s['kind']=='case']
    boxes=[s for s in solids if s['kind'] in ('front','drawer') or
           s['kind']=='profile' and mark(s['p'])!='—']
    if boxes and cases:
        for i,(group,title) in enumerate(((cases,'Корпус'),(boxes,'Ящики и фасады' if view['drawers'] else 'Фасады и профили'))):
            text(c,LEFT+i*273,674,title,10,True,MUTED)
            explosion(c,group,(LEFT+i*273,435,270,231),selected)
    else:
        explosion(c,cases or boxes or solids,(LEFT,435,540,245),selected)
    for i,(title,axis) in enumerate((('Вид спереди',(0,1)),('Вид справа',(2,1)))):
        x=LEFT+i*280
        heading(c,x,409,261,title)
        outline(c,solids,(x,202,261,188),axis,selected)
    legend(c,LEFT,184)
    heading(c,R,700,RW,'Спецификация','РАЗМЕРЫ ПО КОНТУРУ')
    widths=[46,150,119,57,57,43,48,RW-520]
    y=stripe(c,R,687,widths,['Поз.','Деталь','Материал','Д','Ш','Т','Торцы','Шт.'],header=True)
    for i,((pos,name,code,w,h,t,sides),qty) in enumerate(items):
        y=stripe(c,R,y,widths,[pos,name,code,number(w),number(h),number(t),'',qty],MINT if i%2==0 else white, size=8.7,height=18)
        cx=R+480
        c.setStrokeColor(GREY)
        c.setLineWidth(.55)
        c.rect(cx,y+4,29,10,fill=0)
        c.setStrokeColor(ACCENT)
        c.setLineWidth(1.7)
        for side in sides:
            c.line(*[(cx,y+4,cx+29,y+4),(cx+29,y+4,cx+29,y+14),(cx,y+14,cx+29,y+14),(cx,y+4,cx,y+14)][side])
    text(c,R,y-17,'Д и Ш даны по направлению текстуры. Зелёная линия на схеме торцов обозначает кромку.',9,False,MUTED,RW)
    heading(c,R,378,RW,'Фурнитура и крепление','ОБЪЕКТЫ В МОДЕЛИ')
    hw=[238,147,98,RW-483]
    y=stripe(c,R,365,hw,['Элемент','Артикул','Размер','Кол-во'],header=True)
    if not attachments:
        text(c,R,327,'На этом листе нет отдельных позиций фурнитуры.',10,False,MUTED,RW)
    for i,row in enumerate(attachments):
        y=stripe(c,R,y,hw,[row['name'],row['sku'] or '—',row['size'] or '—',str(row['qty'])+' '+row['unit']],
                 MINT if i%2==0 else white,height=17,size=8.5)
    warning(c,view,selected)
    numbers=', '.join(dict.fromkeys(mark(s['p']) for s in cases if mark(s['p'])!='—'))
    fronts=', '.join(dict.fromkeys(mark(s['p']) for s in view['faces'] if mark(s['p'])!='—'))
    sequence=[('Подготовить фурнитуру','Сверьте присадку, установите штоки, ответные планки и направляющие, если они есть.'),
              ('Собрать корпус','Если стенка в пазах, вставьте до замыкания корпуса. Проверьте диагонали. Позиции '+numbers+'.' if numbers else 'Сверьте положение деталей.'),
              ('Установить ящики и фасады' if view['drawers'] else 'Проверить сборку',
               'Фасады по позициям '+fronts+'. Выставьте зазоры.' if fronts else 'Сверьте уровни, стыки и привязки к соседним модулям.')]
    for j,(title,desc) in enumerate(sequence):
        x=LEFT+SPAN*j/3
        text(c,x,114,f'0{j+1}',12,True,ACCENT)
        text(c,x+30,114,title,11,True,DEEP)
        paragraph(c,desc,x+30,104,SPAN/3-44,9,False,MUTED)


def xray(c,view,levels,selected,continuation):
    solids=view['solids']
    for title,axis,x,y,w,h in (
        ('Вид спереди',(0,1),LEFT,209,396,476),('Вид справа',(2,1),448,209,262,476),
        ('Вид сверху',(0,2),732,448,RIGHT-732,237)):
        heading(c,x,700,w,title,'ФАСАД СНИЗУ' if axis==(0,2) else '')
        outline(c,solids,(x,y,w,h),axis,selected,labels=axis==(0,1))
    heading(c,732,431,RIGHT-732,'Размеры и уровни','ММ')
    widths=[53,144,75,77,RIGHT-732-349]
    y=stripe(c,732,417,widths,['Поз.','Элемент','Низ','Верх','Высота'],header=True)
    for i,s in enumerate(levels):
        low,high=s['box'][1]
        z=view['box'][1][0]
        row=[mark(s['p']),role(s['p']),number(low-z),number(high-z),number(high-low)]
        y=stripe(c,732,y,widths,row,MINT if i%2==0 else white,height=18)
    legend(c,LEFT,186)
    warning(c,view,selected)
    for j,(title,v) in enumerate(zip(['Ширина','Высота','Глубина'],extent(view['box']))):
        x=LEFT+j*SPAN/3
        text(c,x,103,title,10,True,MUTED)
        text(c,x,74,number(v)+' мм',17,True,DEEP)


def plan(c,views,links,details,front=False):
    rows=[]
    for view in views:
        solids=[]
        for p in view['items']:
            if category(p)=='guide':
                continue
            pts=points(p)
            solids.append(dict(points=pts,box=bounds(pts),kind=category(p),p=p))
        if solids:
            box=bounds([p for s in solids for p in s['points']])
            rows.append((view,solids,box))
    runs=[]
    for row in sorted(rows,key=lambda a:a[2][0][0]):
        lo=row[2][0][0]
        if not runs or lo-max(t[2][0][1] for t in runs[-1])>400:
            runs.append([])
        runs[-1].append(row)
    separate=len(runs)==2
    if separate:
        runs.sort(key=lambda seq:sum(len(t[1]) for t in seq),reverse=True)
    else:
        runs=[rows] if rows else []
    for i,run in enumerate(runs):
        x=LEFT if not i else LEFT+738
        width=(716 if not i else SPAN-738) if separate else SPAN
        heading(c,x,700,width,('Основной ряд' if not i else 'Отдельная группа') if separate else 'Расположение модулей',
                'ВИД СПЕРЕДИ' if front else 'ВИД СВЕРХУ')
        project=outline(c,[s for _,items,_ in run for s in items],(x,354,width,331),(0,1) if front else (0,2))
        occupied=[]
        for view,_,box in run:
            u,v=project(mid(box))
            u=max(x+25,min(x+width-25,u))
            for step in (0,21,-21,42,-42,63,-63,84,-84):
                if 373<=v+step<=670 and all(abs(v+step-b)>18 or abs(u-a)>47 for a,b in occupied):
                    occupied.append((u,v+step))
                    block(c,u-21,v+step-8,42,16,DEEP)
                    text(c,u-17,v+step-3,view['code'],8,True,white,35)
                    c.linkRect('', 'sheet-'+str(links[id(view)]),(u-21,v+step-8,u+21,v+step+8),relative=0,thickness=0)
                    break
    heading(c,LEFT,334,SPAN,'Указатель сборочных листов','НАЖМИТЕ НА СТРОКУ')
    widths=[246,217,72]
    for i,view in enumerate(views):
        x=LEFT+(i//11)*565
        y=310-(i%11)*22
        page=links[id(view)]
        stripe(c,x,y,widths,[view['title'],dimensions(extent(view['box']))+' мм',f'Лист {page:02d}'],MINT if i%2==0 else white,height=22,size=10)
        c.linkRect('', 'sheet-'+str(page),(x,y-22,x+535,y),relative=0,thickness=0)
    if len(views)<=11:
        entries=[(v['code'],title,page) for v in views for title,page in details.get(id(v),[])]
        for i,(code,title,page) in enumerate(entries[:11]):
            x=LEFT+565
            y=310-22*i
            stripe(c,x,y,[75,387,73],[code,title,f'Лист {page:02d}'],FOG if i%2==0 else white,height=22,size=10)
            c.linkRect('', 'sheet-'+str(page),(x,y-22,x+535,y),relative=0,thickness=0)


def drilling(c,panels):
    for j,(p,numbers,offset) in enumerate(panels):
        x=LEFT+566*j
        w,h,t=p['dim']
        heading(c,x,698,540,'Фасад   /   поз. '+mark(p),dimensions([w,h,t])+' ММ')
        text(c,x,670,'Экземпляры   '+', '.join(map(str,numbers)),10,True,MUTED,529)
        scale=min(469/w,258/h)
        u,v=x+271-w*scale/2,506-h*scale/2
        for i,ring in enumerate(p['rings']):
            paint_polygon(c,[(u+a*scale,v+b*scale) for a,b in ring],MINT if not i else white,
                          stroke=DEEP,width=1)
        dimension(c,u,v-16,u+w*scale,v-16,number(w),extension=[(u,v),(u+w*scale,v)])
        dimension(c,u-16,v,u-16,v+h*scale,number(h),extension=[(u,v),(u,v+h*scale)])
        holes=p['holes'][offset:offset+10]
        for a,b,z,d,depth,axis,sign in holes:
            px,py=u+a*scale,v+b*scale
            c.setStrokeColor(BLUE if axis==2 else GOLD)
            c.setLineWidth(1)
            if not label_marks.centre((a,b,z,d,depth)):
                c.circle(px,py,max(1.7,d*scale/2),fill=0,stroke=1)
            c.line(px-3,py,px+3,py)
            c.line(px,py-3,px,py+3)
        widths=[44,117,84,84,63,64,84]
        top=stripe(c,x,344,widths,['№','Вход','X','Y','Z','Ø','Глубина'],header=True)
        for k,(a,b,z,d,depth,axis,sign) in enumerate(holes):
            entry=('Торец X','Торец Y','Пласть')[int(axis)]+(' 1' if sign>0 else ' 2')
            tool=['—','Метка'] if label_marks.centre(holes[k]) else [number(d),number(depth)]
            top=stripe(c,x,top,widths,[k+1+offset,entry,*map(number,(a,b,z)),*tool],white if k%2 else FOG)
    block(c,LEFT,70,SPAN,43,MINT)
    text(c,LEFT+10,94,'Координаты от нижнего левого угла контура. Z от первой пласти. Синий маркер обозначает пласть, коричневый — торец.',10,True,DEEP,SPAN-18)
    text(c,LEFT+10,78,'Крест без окружности — только разметка центра. Для этих точек диаметр и глубина сверления не заданы.',9,False,MUTED,SPAN-18)


def supports(c,bottom,feet):
    (x0,x1),(y0,y1),(z0,z1)=bottom['box']
    w,d=x1-x0,z1-z0
    heading(c,LEFT,700,SPAN,'Вид сверху на дно   /   поз. '+mark(bottom['p']),'ПЕРЕДНИЙ КРАЙ СНИЗУ')
    k=min((SPAN-114)/w,310/d)
    a,b=W/2-w*k/2,504-d*k/2
    block(c,a,b,w*k,d*k,MINT)
    c.setLineWidth(1)
    c.setStrokeColor(DEEP)
    c.rect(a,b,w*k,d*k)
    dimension(c,a,b-19,a+w*k,b-19,number(w),extension=[(a,b),(a+w*k,b)])
    dimension(c,a-18,b,a-18,b+d*k,number(d),extension=[(a,b),(a,b+d*k)])
    grid=defaultdict(list)
    for i,foot in enumerate(feet):
        x,y,z=foot['origin']
        u=a+(x-x0)*k
        v=b+(z1-z)*k
        c.setStrokeColor(ACCENT)
        c.setLineWidth(1.1)
        c.circle(u,v,6,stroke=1,fill=0)
        c.line(u-9,v,u+9,v)
        c.line(u,v-9,u,v+9)
        if w*k>160 and d*k>90:
            text(c,u+13 if x<(x1+x0)/2 else u-13,v+11 if z>(z0+z1)/2 else v-17,
                 number(x-x0)+' / '+number(z-z0),9,True,BLUE,105,x>(x1+x0)/2)
        grid[round(z-z0,3)].append(number(x-x0))
    heading(c,LEFT,291,SPAN,'Оси опор от края дна','ММ')
    widths=[204,SPAN-335,131]
    top=stripe(c,LEFT,276,widths,['От заднего края','От левого края','Опор в ряду'],header=True)
    for j,(depth,coords) in enumerate(sorted(grid.items())):
        top=stripe(c,LEFT,top,widths,[number(depth),'    /    '.join(sorted(coords,key=lambda n:float(n.replace(',','.')))),len(coords)],FOG if j%2==0 else white,height=21)
    text(c,LEFT,69,'Показаны точки установки опор из модели. Расположение монтажных отверстий смотрите на карте присадки дна.',10,False,MUTED,SPAN)


def drawer_page(c,drawers):
    for j,(group,indices) in enumerate(drawers):
        x=LEFT+569*j
        heading(c,x,700,530,'Ящик   /   '+', '.join(map(str,indices)),'СНИЗУ ВВЕРХ')
        explosion(c,group,(x,403,530,269),None)
        widths=[65,176,160,129]
        y=stripe(c,x,381,widths,['Поз.','Элемент','Размеры, мм','Материал'],header=True)
        for i,s in enumerate(group):
            p=s['p']
            name=role(p)
            if s['kind']=='profile':
                name='Ручка-профиль'
            y=stripe(c,x,y,widths,[mark(p),name,dimensions(p['dim']),label_scene.coating(p)['label'] if 'raw' in p else 'Профиль'],FOG if i%2==0 else white,height=22)
    for j,(title,desc) in enumerate([
            ('Дно и задняя стенка','Сверьте позиции и ориентацию кромки, установите детали короба.'),
            ('Фасад','Проверьте отверстия под крепления, положение профиля и зазоры.'),
            ('Установка','Поставьте ящики на направляющие и проверьте ход каждого ящика.')]):
        x=LEFT+j*SPAN/3
        text(c,x,165,f'0{j+1}     '+title,12,True,DEEP)
        paragraph(c,desc,x,150,SPAN/3-32,10,False,MUTED)
    text(c,LEFT,72,'Комплектующие и присадку сверяйте по своему исполнению фурнитуры. На схеме показаны детали из модели.',10,True,ACCENT,SPAN)


def supplement(album,view):
    code=view['code']+'   /   '
    holes=defaultdict(list)
    for face in view['faces']:
        p=face['p']
        if p['holes']:
            key=(mark(p),str(p['rings']),tuple(p['dim']),str(p['holes']))
            holes[key].append(p)
    rows=[(group[0],[p['copy'] for p in group],i)
          for group in holes.values() for i in range(0,len(group[0]['holes']),10)]
    if len(rows)>90:
        error(413,'LABEL_DRAWING_SIZE')
    for i in range(0,len(rows),2):
        album.add(code+'Присадка фасадов','Привязка по позиции и экземпляру. Размеры в локальных координатах панели.',
                  drilling,rows[i:i+2])
    bases=[s for s in view['solids'] if s['kind']=='case' and role(s['p'])=='Дно']
    feet=[s for s in view['solids'] if s.get('role')=='Опора']
    if len(bases)==1 and feet and len(feet)<=15:
        bottom=bases[0]
        if (len({round(f['origin'][2],3) for f in feet})<=7 and
            all(bottom['box'][i][0]<=f['origin'][i]<=bottom['box'][i][1] for f in feet for i in (0,2))):
            album.add(code+'Опоры и дно','Координаты от левого и заднего краёв дна. Габариты по контуру.',
                      supports,bottom,feet)
    if view['drawers'] and view['faces']:
        sets=defaultdict(list)
        for i,face in enumerate(sorted(view['faces'],key=lambda f:f['box'][1][0]),1):
            box=face['box']
            def belongs(s):
                x,y,_=mid(s['box'])
                return box[0][0]<=x<=box[0][1] and box[1][0]<=y<=box[1][1]
            group=[s for s in view['drawers'] if belongs(s)]
            if not any(role(s['p'])=='Дно' for s in group):
                continue
            group.append(face)
            group.extend(s for s in view['solids'] if s.get('role')=='Ручка-профиль' and
                         abs(mid(s['box'])[0]-mid(box)[0])<3 and abs(s['box'][1][0]-box[1][1])<35)
            if len(group)<=8:
                sets[tuple((mark(s['p']),tuple(s['p']['dim'])) for s in group)].append((i,group))
        drawings=[(seq[0][1],[entry[0] for entry in seq]) for seq in sets.values()]
        for i in range(0,len(drawings),2):
            album.add(code+'Как собрать ящики','Ящики пронумерованы снизу вверх. Позиции соответствуют спецификации модуля.',
                      drawer_page,drawings[i:i+2])


def document(kind,parts,extra,selected=None,*,unit=False,append_to=None):
    if kind not in ('assembly','xray'):
        error(404,'LABEL_UNAVAILABLE')
    grouped=defaultdict(list)
    roots=defaultdict(set)
    target=parts[selected-1]['group'] if selected else None
    for p in parts:
        roots[p['group'].split('/')[0]].add(p['group'])
        if target is None or target==p['group']:
            grouped[p['group']].append(label_marks.prepare(p))
    if len(grouped)>150 or sum(len(p['rings'][0]) for items in grouped.values() for p in items)>120000:
        error(413,'LABEL_DRAWING_SIZE')
    fonts()
    is_xray=kind=='xray'
    album=append_to or Album('Прозрачные 2D-чертежи' if is_xray else 'Сборка и монтаж','БАЗИС','Размеры в мм')
    start=len(album.sheets)
    album.edition=True
    groups=sorted(grouped.items(),key=lambda g:int(g[1][0]['module'][1:]) if re.fullmatch('М[0-9]+',g[1][0]['module']) else 100000)
    views=[module(items,extra,len(roots[root.split('/')[0]])==1) for root,items in groups]
    if selected and unit:
        selected=None
    if selected and not is_xray:
        from .label_card import add_card
        from .label_guide import guide
        from .label_machining import CACHE
        views[0]['guide']=guide([p for p in parts if p['group']==target],selected,
                                extra.get(label_hardware.CACHE,{}).get(target,{}),extra.get(CACHE,{}))
        grain=extra.get('grain',[])
        views[0]['label_grain']=grain[selected-1] if selected<=len(grain) else 0
        add_card(album,views[0],selected,extra.get(CACHE,{}).get(str(selected)))
        return Response(album.pdf(),media_type='application/pdf',headers={
            'Content-Disposition':'inline; filename="MF-assembly-A3.pdf"','Cache-Control':'private, no-store'})
    links={}
    details={}
    if len(views)>1:
        for j in range(0,len(views),22):
            album.add('План и расположение модулей','По сохранённым координатам БАЗИС. Габариты указаны в порядке ширина × высота × глубина.',
                      plan,views[j:j+22],links,details)
            if is_xray:
                album.add('Развёртка по фасадам','Уровни на чертежах отсчитываются от нижней точки каждого модуля.',
                          plan,views[j:j+22],links,details,True)
    for view in views:
        links[id(view)]=len(album.sheets)+1
        spec=spec_rows(view['items'],extra,not selected and not unit and append_to is None)
        view['inventory']=extra.get(label_hardware.CACHE,{}).get(view['items'][0]['group'],{})
        hw=label_hardware.inventory(view['inventory'])
        levels=sorted((s for s in view['solids'] if s['kind'] not in ('hardware','profile')),
                      key=lambda x:x['box'][1][0])
        count=max(1,math.ceil(len(levels)/12)) if is_xray else max(1,math.ceil(len(spec)/14),math.ceil(len(hw)/9))
        if count*sum(len(s['points']) for s in view['solids'])>240000 or len(album.sheets)-start+count>240:
            error(413,'LABEL_DRAWING_SIZE')
        for i in range(count):
            subtitle=dimensions(extent(view['box']))+' мм   ·   Ширина × высота × глубина'
            if not extra.get('grain'):
                subtitle+='   ·   Без архивных профилей. Проверьте направление текстуры в БАЗИС.'
            if count>1:
                subtitle+=f'   ·   Лист {i+1} из {count}'
            if is_xray:
                album.add(view['title'],subtitle,xray,view,levels[i*12:i*12+12],selected,i)
            else:
                album.add(view['title'],subtitle,assembly,view,spec[i*14:i*14+14],hw[i*9:i*9+9],selected,i)
    if not is_xray:
        for view in views:
            before=len(album.sheets)
            supplement(album,view)
            details[id(view)]=[(album.sheets[j][0].split('   /   ')[-1],j+1) for j in range(before,len(album.sheets))]
            if len(album.sheets)-start>240:
                error(413,'LABEL_DRAWING_SIZE')
    if append_to is not None:
        return {view['items'][0]['group']:(links[id(view)],view) for view in views}
    return Response(album.pdf(),media_type='application/pdf',headers={
        'Content-Disposition':'inline; filename="MF-'+kind+'-A3.pdf"','Cache-Control':'private, no-store'})
