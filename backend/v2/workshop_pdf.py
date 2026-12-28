"""Dimensioned panel drawings and full-size templates from production contours."""
from collections import defaultdict
from html import escape
from io import BytesIO
from math import atan2, ceil, cos, hypot, isfinite, pi, sin, tan

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A3, A4, landscape
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from .localized_pdf import Canvas, Paragraph
from .localization import current_language

W, H = landscape(A3)
INK = HexColor('#172e38')
MUTED = HexColor('#4d646e')
RULE = HexColor('#b9c9ce')
MARK = HexColor('#155b51')
BOARD = HexColor('#f2f5f4')
GROOVE = HexColor('#dcebef')
GROOVE_INK = HexColor('#22677b')
CUT = HexColor('#b64b31')
CUT_FILL = HexColor('#f8ece6')

TITLE = {'gola-relief':'Вырез под профиль GOLA', 'corner':'Ступенька углового узла',
         'native-opening':'Сквозной вырез по фрагменту БАЗИС'}
EDGE_LABELS = {'side':('ЗАД','ПЕРЕД','НИЗ','ВЕРХ'), 'horizontal':('ЗАД','ПЕРЕД','ЛЕВО','ПРАВО'),
               'front':('ЛЕВО','ПРАВО','НИЗ','ВЕРХ'), 'back':('ВЕРХ','НИЗ','ЛЕВО','ПРАВО')}


def number(value):
    result = f'{float(value):.2f}'.rstrip('0').rstrip('.')
    return result if current_language.get() == 'en' else result.replace('.', ',')


def paragraph(canvas, value, x, top, width, size=11, bold=False, color=INK):
    style = ParagraphStyle('workshop', fontName='SalesBold' if bold else 'Sales',
                           fontSize=size, leading=size*1.35, textColor=color)
    text = Paragraph(escape(str(value)), style)
    _, height = text.wrap(width, H)
    text.drawOn(canvas, x, top-height)
    return height


def dimension(canvas, x1, y1, x2, y2, text, *, extension=None, size=10):
    if extension:
        canvas.setStrokeColor(RULE)
        canvas.setLineWidth(.45)
        for (x,y),(u,v) in zip(((x1,y1),(x2,y2)),extension):
            canvas.line(x,y,u,v)
    canvas.setStrokeColor(MUTED)
    canvas.setFillColor(INK)
    canvas.setLineWidth(.55)
    canvas.line(x1, y1, x2, y2)
    for x,y in ((x1,y1),(x2,y2)):
        canvas.line(x-2.8,y-3.5,x+2.8,y+3.5)
    canvas.setFont('SalesBold', size)
    if abs(y1-y2)<.01:
        canvas.drawCentredString((x1+x2)/2,y1+4,text)
    else:
        canvas.saveState()
        canvas.translate(x1-5,(y1+y2)/2)
        canvas.rotate(90)
        canvas.drawCentredString(0,0,text)
        canvas.restoreState()


def smooth_arc(path, points, point):
    a,b,c = points[0:2],points[2:4],points[4:6]
    ux,uy = b[0]-a[0],b[1]-a[1]
    vx,vy = c[0]-a[0],c[1]-a[1]
    determinant = 2*(ux*vy-uy*vx)
    if abs(determinant)<1e-10:
        path.lineTo(*point(b))
        path.lineTo(*point(c))
        return
    u2,v2=ux*ux+uy*uy,vx*vx+vy*vy
    cx,cy=a[0]+(u2*vy-v2*uy)/determinant,a[1]+(ux*v2-vx*u2)/determinant
    theta,mid,end=(atan2(y-cy,x-cx) for x,y in (a,b,c))
    radius=hypot(a[0]-cx,a[1]-cy)
    sweep=(end-theta)%(2*pi)
    if (mid-theta)%(2*pi)>sweep:
        sweep-=2*pi
    count=max(1,ceil(abs(sweep)/(pi/4)))
    step=sweep/count
    for i in range(count):
        begin,finish=theta+step*i,theta+step*(i+1)
        tangent=4/3*tan(step/4)*radius
        x,y=cx+radius*cos(begin),cy+radius*sin(begin)
        u,v=cx+radius*cos(finish),cy+radius*sin(finish)
        p1=point((x-tangent*sin(begin),y+tangent*cos(begin)))
        p2=point((u+tangent*sin(finish),v-tangent*cos(finish)))
        path.curveTo(*p1,*p2,*point((u,v)))


def contour(canvas, segments, point):
    path=canvas.beginPath()
    initial=segments[0].get('line') or segments[0]['arc']
    path.moveTo(*point(initial[:2]))
    for segment in segments:
        if 'arc' in segment:
            smooth_arc(path,segment['arc'],point)
        else:
            path.lineTo(*point(segment['line'][2:]))
    path.close()
    return path


def polygon(canvas, vertices):
    path=canvas.beginPath()
    path.moveTo(*vertices[0])
    for p in vertices[1:]:
        path.lineTo(*p)
    path.close()
    return path


def hatch(canvas, path, box, spacing=6):
    x,y,x2,y2=box
    canvas.saveState()
    canvas.setFillColor(CUT_FILL)
    canvas.drawPath(path,stroke=0,fill=1)
    canvas.clipPath(path,stroke=0,fill=0)
    canvas.setStrokeColor(CUT)
    canvas.setLineWidth(.37)
    d=y2-y
    for i in range(ceil((x2-x+d)/spacing)+1):
        a=x-d+i*spacing
        canvas.line(a,y,a+d,y2)
    canvas.restoreState()
    canvas.setLineWidth(.8)
    canvas.setStrokeColor(CUT)
    canvas.drawPath(path,stroke=1,fill=0)


def through_title(cut):
    if cut['kind']=='manual-opening':
        return cut['title']+(' · R'+number(cut['radius']) if cut.get('radius') else '')
    if cut['kind']=='gola':
        return 'Вырез GOLA '+cut['profile']
    if cut['kind']=='vent':
        return 'Воздуховод Ø'+number(cut['diameter'])+' мм'
    return TITLE[cut['kind']]


def workpiece_view(canvas, job, x, y, w, h, *, show_levels):
    shape,part=job['shape'],job['part']
    width,length=shape['width'],shape['length']
    if not all(isfinite(d) and d>0 for d in (width,length)):
        raise ValueError(f'Некорректный размер детали {part["mark"]}.')
    horizontal=shape.get('axis')=='horizontal'
    face=workpiece_face(job)
    mirror=face==0
    total_w,total_h=(length,width) if horizontal else (width,length)
    scale=min((w-79)/total_w,(h-94)/total_h)
    px=x+37+(w-79-total_w*scale)/2
    py=y+55+(h-94-total_h*scale)/2
    def point(p):
        a,b=p
        if horizontal:
            a,b=(length-b if mirror else b),width-a
        elif mirror:
            a=width-a
        return px+a*scale,py+b*scale
    canvas.setStrokeColor(INK)
    canvas.setFillColor(BOARD)
    canvas.setLineWidth(1)
    outline=shape.get('outline')
    if outline:
        # The blank space in this view is the actual finished notch.
        canvas.drawPath(contour(canvas,outline,point),stroke=1,fill=0)
    else:
        canvas.rect(px,py,total_w*scale,total_h*scale,stroke=1,fill=1)
    for op in job['operations']:
        if 'outline' in op:
            a,b,c,d=op['bounds']
            if op['kind'] in ('vent','native-opening','manual-opening'):
                canvas.setStrokeColor(CUT)
                canvas.setFillColor(HexColor('#ffffff'))
                canvas.drawPath(contour(canvas,op['outline'],point),stroke=1,fill=int(op['kind']=='manual-opening'))
            tx,ty=point(((a+c)/2,(b+d)/2))
            if op.get('profile'):
                tx,_=point((a,(b+d)/2))
                tx+=17 if mirror else -17
            else:
                ty-=15 if d>length/2 else -15
            tag=op.get('profile') or str(op['number'])
        else:
            a,b,ow,oh=op['rect']
            q,r=point((a,b)),point((a+ow,b+oh))
            canvas.setFillColor(GROOVE)
            canvas.setStrokeColor(GROOVE_INK)
            canvas.setDash([3,3] if op['face']!=face else [])
            canvas.rect(min(q[0],r[0]),min(q[1],r[1]),abs(q[0]-r[0]),abs(q[1]-r[1]),stroke=1,fill=int(op['face']==face))
            canvas.setDash([])
            tx,ty=point((a+ow/2,b+oh/2))
            if horizontal and len(job['operations'])==1 and op['kind']=='groove':
                shift=35 if ty < py+total_h*scale/2 else -35
                canvas.setStrokeColor(GROOVE_INK)
                canvas.setLineWidth(.55)
                canvas.line(tx,ty,tx,ty+shift)
                canvas.setFillColor(GROOVE_INK)
                canvas.setFont('SalesBold',10)
                canvas.drawCentredString(tx,ty+shift+(6 if shift>0 else -12),
                                         'Паз '+number(op['width'])+' × '+number(op['depth']))
                continue
            tag=str(op['number'])
            if horizontal:
                ty+=13 if ty < py+total_h*scale/2 else -13
            else:
                tx+=15 if tx < px+total_w*scale/2 else -15
        canvas.setFillColor(BOARD)
        canvas.setStrokeColor(RULE)
        canvas.setLineWidth(.45)
        canvas.rect(tx-9,ty-7,18,14,stroke=1,fill=1)
        canvas.setFillColor(MARK)
        canvas.setFont('SalesBold',9)
        canvas.drawCentredString(tx,ty-3,tag)
    left,right,bottom,top=EDGE_LABELS.get(shape.get('axis'),('X0','X MAX','Y0','Y MAX'))
    if horizontal:
        left,right,bottom,top=bottom,top,right,left
    if mirror:
        left,right=right,left
    front_back={'ПЕРЕД':'ПЕРЕДНИЙ ТОРЕЦ','ЗАД':'ЗАДНИЙ ТОРЕЦ'} if horizontal else {}
    right_x,top_y=px+total_w*scale,py+total_h*scale
    dimension(canvas,px,py-21,right_x,py-21,number(total_w),extension=((px,py),(right_x,py)))
    dimension(canvas,px-21,py,px-21,top_y,number(total_h),extension=((px,py),(px,top_y)))
    canvas.setFont('SalesBold',9)
    canvas.setFillColor(MUTED)
    canvas.drawCentredString((px+right_x)/2,top_y+12,front_back.get(top,top))
    canvas.drawCentredString((px+right_x)/2,py-39,front_back.get(bottom,bottom))
    canvas.setFillColor(MARK if left=='ПЕРЕД' else MUTED)
    canvas.drawString(px,py-40,left)
    canvas.setFillColor(MARK if right=='ПЕРЕД' else MUTED)
    canvas.drawRightString(right_x,py-40,right)
    levels=sorted({v for op in job['operations'] if op.get('profile') and 0<op['bounds'][1]<op['bounds'][3]<length
                   for v in (op['bounds'][1],op['bounds'][3])})
    if show_levels and levels:
        stations=[0,*levels,length]
        for a,b in zip(stations,stations[1:]):
            y1,y2=py+a*scale,py+b*scale
            if y2-y1>=10:
                dimension(canvas,right_x+23,y1,right_x+23,y2,number(b-a),
                          extension=((px,y1),(px,y2)),size=9)
    stopped=next((op for op in job['operations'] if 'rect' in op and (op.get('start') or op.get('end'))),None)
    if stopped:
        along_y=stopped['edge'].startswith('x')
        extent=length if along_y else width
        indices=[0,stopped.get('start',0),extent-stopped.get('end',0),extent]
        chain=[point((0,d) if along_y else (d,0)) for d in indices]
        for i,(start,end) in enumerate(zip(chain,chain[1:])):
            distance=indices[i+1]-indices[i]
            if distance<=0:
                continue
            if abs(start[1]-end[1])<.01:
                dimension(canvas,start[0],top_y+34,end[0],top_y+34,number(distance),
                          extension=((start[0],top_y),(end[0],top_y)),size=9)
            else:
                dimension(canvas,right_x+(41 if show_levels and levels else 23),start[1],
                          right_x+(41 if show_levels and levels else 23),end[1],number(distance),
                          extension=((right_x,start[1]),(right_x,end[1])),size=9)


def workpiece_face(job):
    hand=job['shape'].get('hand')
    if hand:
        return int(hand!='left')
    faces={op['face'] for op in job['operations'] if 'face' in op}
    return next(iter(faces)) if len(faces)==1 else 1


def section(canvas, op, thickness, x, y, width, height):
    inset,bar=op.get('offset',0),op['width']
    depth=thickness-op.get('land',0) if op['kind']=='miter' else op['depth']
    span=max(inset+bar+14,31)
    scale=min((width-62)/span,(height-42)/thickness)
    upper=y+thickness*scale
    start,end=x+inset*scale,x+(inset+bar)*scale
    stop=upper-depth*scale
    right=x+span*scale
    canvas.setStrokeColor(GROOVE_INK)
    canvas.setLineWidth(.6)
    canvas.setFillColor(GROOVE)
    if op['kind']=='miter':
        canvas.drawPath(polygon(canvas,[(start,upper),(end,upper),(start,stop)]),stroke=1,fill=1)
        middle=[(end,upper),(start,stop)]
    else:
        canvas.rect(start,stop,end-start,depth*scale,stroke=1,fill=1)
        middle=[(end,upper),(end,stop),(start,stop)]
    if inset:
        middle.extend(((start,upper),(x,upper)))
    canvas.setStrokeColor(INK)
    canvas.setLineWidth(.9)
    canvas.setFillColor(BOARD)
    board=[(x,y),(right,y),(right,upper),*middle]
    canvas.drawPath(polygon(canvas,board),stroke=1,fill=1)
    dimension(canvas,x-16,y,x-16,upper,number(thickness),extension=((x,y),(x,upper)))
    if inset:
        dimension(canvas,x,upper+22,start,upper+22,number(inset),extension=((x,upper),(start,upper)))
    dimension(canvas,start,upper+43 if inset else upper+22,end,upper+43 if inset else upper+22,number(bar),
              extension=((start,upper),(end,upper)))
    dimension(canvas,right+19,stop,right+19,upper,number(depth),extension=((end,stop),(end,upper)))
    canvas.setFont('SalesBold',8)
    canvas.setFillColor(MUTED)
    canvas.drawString(x,y-13,op['edge_name'].upper()+' ТОРЕЦ')
    if inset:
        canvas.setFont('Sales',8)
        canvas.setFillColor(GROOVE_INK)
        canvas.drawRightString(right,upper+6,'ПЛАСТЬ ОБРАБОТКИ')


def cut_detail(canvas, cut, x, y, width, height, *, thickness, top_edge=False, scale=None, mirror=False,
               front_label=False):
    a,b,c,d=cut['bounds']
    scale=scale or min((width-116)/(c-a),(height-43)/(d-b),4.8)
    left=x+38+(width-112-(c-a)*scale)/2
    right=left+(c-a)*scale
    bottom=y+13
    top=bottom+(d-b)*scale

    def point(p):
        return (left+(c-p[0] if mirror else p[0]-a)*scale,bottom+(p[1]-b)*scale)

    outer=left if mirror else right
    inner=right if mirror else left
    if cut['kind']=='gola':
        stock_left,stock_right=(left,right+76) if mirror else (left-76,right)
        stock_bottom,stock_top=bottom-25,top+(0 if top_edge else 25)
        canvas.setFillColor(BOARD)
        canvas.rect(stock_left,stock_bottom,stock_right-stock_left,stock_top-stock_bottom,stroke=0,fill=1)
        canvas.setStrokeColor(INK)
        canvas.setLineWidth(.9)
        canvas.line(outer,stock_bottom,outer,bottom)
        if top_edge:
            canvas.line(inner,top,stock_right if mirror else stock_left,top)
        else:
            canvas.line(outer,top,outer,stock_top)
        canvas.setFillColor(MUTED)
        canvas.setFont('SalesBold',10)
        label_x=inner+(37 if mirror else -37)
        canvas.drawCentredString(label_x,(top+bottom)/2+4,'Плита')
        canvas.setFont('Sales',9)
        canvas.drawCentredString(label_x,(top+bottom)/2-12,number(thickness)+' мм')
        if front_label:
            canvas.setFont('SalesBold',9)
            canvas.setFillColor(MARK)
            if mirror:
                canvas.drawString(outer,stock_bottom-14,'ПЕРЕДНИЙ ТОРЕЦ')
            else:
                canvas.drawRightString(outer,stock_bottom-14,'ПЕРЕДНИЙ ТОРЕЦ')
    hatch(canvas,contour(canvas,cut['outline'],point),(left,bottom,right,top),3.7)
    if cut.get('bands'):
        canvas.saveState()
        for segment in cut['bands']:
            banded=bool(segment['thickness'])
            canvas.setStrokeColor(GROOVE_INK if banded else INK)
            canvas.setLineWidth(2.2 if banded else 1.4)
            canvas.setDash([] if banded else [3,2])
            points=[point(p) for p in segment['points']]
            canvas.lines([(*a,*b) for a,b in zip(points,points[1:])])
        canvas.restoreState()
    dimension(canvas,left,top+14,right,top+14,number(c-a),extension=((left,top),(right,top)))
    guide=left-19 if mirror or cut['kind']!='gola' else right+21
    datum=left if mirror or cut['kind']!='gola' else right
    dimension(canvas,guide,bottom,guide,top,number(d-b),extension=((datum,bottom),(datum,top)))
    for fillet in cut.get('radii',[]):
        fx,fy=point(fillet['at'])
        label_x=right+30 if mirror else left-44
        label_y=fy+(15 if fy>(top+bottom)/2 else 11)
        canvas.setStrokeColor(INK)
        canvas.setLineWidth(.55)
        canvas.line(fx,fy,label_x+(-3 if mirror else 16),label_y+2)
        canvas.setFillColor(INK)
        canvas.setFont('SalesBold',9)
        canvas.drawString(label_x,label_y,'R'+number(fillet['radius']))


def detail_title(jobs):
    first=jobs[0]
    operations=first['operations']
    modules=' / '.join(dict.fromkeys(job['module']['mark'] for job in jobs))
    profiles=sorted({op['profile'] for op in operations if op.get('profile')},reverse=True)
    if profiles:
        detail='Боковины под GOLA '+' и '.join(profiles)
        if any('rect' in op for op in operations):
            detail+=' · задний паз' if any(op['kind']=='groove' for op in operations) else ' · выборки'
    else:
        detail=first['part']['name'].rsplit(' · ',1)[-1]
    return f'{modules}. {detail}'


def part_size(job):
    shape=job['shape']
    return ' × '.join(number(d) for d in (shape['length'],shape['width'],job['part']['thickness']))+' мм'


def draw_sheet(canvas, jobs, selected, materials, material_name):
    first=jobs[0]
    representative={}
    for job in jobs:
        representative.setdefault(job['shape'].get('hand'),job)
    views=[representative[hand] for hand in ('left','right',None) if hand in representative][:2]
    right=731 if len(views)>1 else 600
    span=(right-64)/len(views)
    for i,job in enumerate(views):
        x=32+i*span
        hand=job['shape'].get('hand')
        label={'left':'Левая · внутренняя пласть','right':'Правая · внутренняя пласть'}.get(hand)
        if not label and job['shape'].get('axis')=='horizontal':
            label='Верхняя пласть' if workpiece_face(job) else 'Нижняя пласть'
        label=label or 'Вид на пласть'
        paragraph(canvas,label,x,H-117,span-19,12,True,MARK)
        canvas.setStrokeColor(MARK)
        canvas.setLineWidth(.55)
        canvas.line(x,H-137,x+span-19,H-137)
        positions=', '.join(member['part']['mark'] for member in jobs if member['shape'].get('hand')==hand)
        paragraph(canvas,'Поз. '+positions,x,H-147,span-19,10,True)
        workpiece_view(canvas,job,x,157,span-10,H-332,show_levels=i==0)
    area=W-right-32
    topic='Увеличенные контуры вырезов' if any('outline' in op for op in selected) else 'Сечения и остановки'
    paragraph(canvas,topic,right,H-117,area,12,True,MARK)
    canvas.setStrokeColor(MARK)
    canvas.line(right,H-137,W-32,H-137)
    if not first['operations']:
        paragraph(canvas,'Готовый контур детали по сохранённой геометрии.',right,H-164,area,11)
    row=536/max(2,len(selected))
    for i,op in enumerate(selected):
        top=H-147-i*row
        part=first['part']
        shape=first['shape']
        if 'outline' in op:
            _,low,_,high=op['bounds']
            top_edge=abs(high-shape['length'])<.01
            if op['kind']=='gola':
                detail=op['profile']+' · '+('верхний угол' if top_edge else 'вырез в переднем торце')
                lines=[f'Нижняя грань {number(low)} мм от низа.',
                       f'Верхняя грань {number(high)} мм от низа.']
            elif op['kind']=='manual-opening':
                detail=f'{op["number"]}. {through_title(op)}'
                x,y,x1,y1=op['bounds']
                a,_,b,_=EDGE_LABELS[shape['axis']]
                if op['form'] in ('circle','oval'):
                    x,y=(x+x1)/2,(y+y1)/2
                    detail+=' · центр'
                lines=[f'X от кромки «{a}» {number(x)} мм.',f'Y от кромки «{b}» {number(y)} мм.',
                       'Согласовать присадку, кромку и обработку до запуска.']
                if op.get('bands'):
                    lines=[f'X от «{a}» {number(x)} мм, Y от «{b}» {number(y)} мм.',
                           'Согласовать кромку и присадку в цехе.']
                    if op['form'] not in ('circle','oval'):
                        ends='справа / слева' if workpiece_face(first)==0 else 'слева / справа'
                        lines.append(f'X0 / X1 {ends}, Y0 / Y1 снизу / сверху.')
                    grouped=defaultdict(list)
                    for segment in op['bands']:
                        key=segment['id']
                        grouped[segment['thickness']].append({'loop':'контур','slope':'скос'}.get(key,key))
                    rules=[]
                    for mm,ids in sorted(grouped.items()):
                        rule=f'ПВХ {number(mm)} мм' if mm else 'Без кромки'
                        rules.append(rule+' — '+', '.join(ids))
                    lines.append(' · '.join(rules))
            elif op['kind']=='vent':
                detail=through_title(op)
                a,_,b,_=EDGE_LABELS[shape['axis']]
                lines=[f'Центр по ширине от кромки «{a}» {number(op["u"])} мм.',
                       f'По длине от кромки «{b}» {number(op["v"])} мм.']
            elif op['kind']=='gola-relief':
                detail=through_title(op)
                lines=[f'От края детали {number(low)} и {number(high)} мм.']
            else:
                detail=f'{op["number"]}. {through_title(op)}'
                lines=[]
            lines.append(f'Вырезать насквозь {number(part["thickness"])} мм.')
            split=min(246,area*.55)
            paragraph(canvas,detail,right,top-3,area,12,True,MARK)
            cut_detail(canvas,op,right+2,top-row+24,split,min(row-59,174),thickness=part['thickness'],
                       top_edge=top_edge,mirror=workpiece_face(first)==0)
            y=top-36 if op.get('bands') else top-48
            for line in lines:
                size=8.5 if op.get('bands') and len(selected)==3 else 10
                y-=paragraph(canvas,line,right+split+10,y,area-split-10,size,color=INK)+3
            continue
        face='внутренняя пласть' if first['shape'].get('hand') and op['face']==workpiece_face(first) else op['face_name']
        paragraph(canvas,f'{op["number"]}. {op["label"]} · {face}',right,top-3,area,12,True,MARK)
        section(canvas,op,part['thickness'],right+26,top-row+53,area-40,min(row-88,145))
        along_y=op['edge'].startswith('x')
        length=shape['length'] if along_y else shape['width']
        start,end=op.get('start',0),op.get('end',0)
        ends=EDGE_LABELS.get(shape.get('axis'),('X0','X max','Y0','Y max'))[2 if along_y else 0:4 if along_y else 2]
        lines=[f'Длина выборки {number(length-start-end)} мм.  {ends[0]} {number(start)} мм / {ends[1]} {number(end)} мм.']
        if op.get('offset'):
            lines.append(f'До ближней кромки паза {number(op["offset"])} мм.')
        if op['kind']=='miter':
            lines.append(f'Остаток на торце {number(op.get("land",0))} мм.')
        else:
            lines.append(f'Остаточная толщина {number(part["thickness"]-op["depth"])} мм.')
        if len(selected)==1:
            y=top-row+25
            for index,line in enumerate(lines):
                y-=paragraph(canvas,line,right,y,area,11,bold=index==0)+5
        else:
            paragraph(canvas,' '.join(lines),right,top-row+31,area,9)
    part=first['part']
    mat=part.get('materialName') or material_name(materials,str(part.get('variant') or ''))
    table_left=32
    columns=(190,280,185,120,W-64-775)
    headings=('Позиции','Деталь','Габарит','Количество','Материал')
    names=', '.join(dict.fromkeys(job['part']['name'].rsplit(' · ',1)[-1] for job in jobs))
    part_name='Левые и правые боковины' if {'left','right'}<=representative.keys() else names
    if len(part_name)>108:
        part_name=part_name[:105].rstrip()+'…'
    data=(', '.join(job['part']['mark'] for job in jobs),part_name,part_size(first),
          str(len(jobs))+' шт.',mat)
    canvas.setFillColor(MARK)
    canvas.rect(table_left,106,W-64,23,stroke=0,fill=1)
    canvas.setFillColor(BOARD)
    canvas.rect(table_left,65,W-64,41,stroke=0,fill=1)
    for column, heading, value in zip(columns,headings,data):
        paragraph(canvas,heading,table_left+7,124,column-14,10,True,HexColor('#ffffff'))
        paragraph(canvas,value,table_left+7,101,column-14,9)
        table_left+=column


def render_templates(name, jobs, reference):
    groups=defaultdict(list)
    for job in jobs:
        for cut in job['operations']:
            if cut['kind']!='gola':
                continue
            a,b,c,d=cut['bounds']
            # Preserve placement and mirroring as well as local contour when grouping.
            if c-a>140 or d-b>143:
                raise ValueError('Вырез GOLA выходит за печатную область листа A4.')
            key=(job['shape'].get('hand'),workpiece_face(job),job['part']['thickness'],job['shape']['length'],cut['profile'],
                 tuple(cut['bounds']),tuple(tuple(s.get('line') or s['arc']) for s in cut['outline']))
            groups[key].append((job,cut))
    pages=[members[i:i+15] for members in groups.values() for i in range(0,len(members),15)]
    if not pages:
        raise ValueError('В проекте нет подтверждённых вырезов GOLA для шаблона A4.')
    out=BytesIO()
    c=Canvas(out,pagesize=A4,pageCompression=1)
    c.setTitle('Martin Forest | Шаблоны GOLA | '+name)
    c.setAuthor('Martin Forest')
    c.setViewerPreference('PrintScaling','None')
    w,h=A4
    for i,members in enumerate(pages,1):
        job,cut=members[0]
        hand=job['shape'].get('hand')
        side={'left':'Левая боковина','right':'Правая боковина'}.get(hand,'Стойка')
        title=name if len(name)<=72 else name[:69].rstrip()+'…'
        paragraph(c,'MARTIN FOREST / '+title,30,h-23,w-60,10,True,MARK)
        a,low,b,high=cut['bounds']
        top_edge=abs(high-job['shape']['length'])<.01
        profile=('Верхний GOLA L' if top_edge else 'GOLA L в переднем торце') if cut['profile']=='L' else 'Промежуточный GOLA C'
        paragraph(c,profile+' · шаблон 1:1',30,h-50,w-60,20,True)
        paragraph(c,side+' · Контур готового выреза · размеры в мм',30,h-81,w-60,10,color=MUTED)
        paragraph(c,'Поз. '+', '.join(member['part']['mark'] for member,_ in members),30,h-103,w-60,10,True)
        c.setStrokeColor(MARK)
        c.setLineWidth(.6)
        c.line(30,h-139,w-30,h-139)
        mirror=workpiece_face(job)==0
        cut_detail(c,cut,34 if mirror else 70,346+(214-(high-low)*mm)/2,max(235,(b-a)*mm+112),340,
                   thickness=job['part']['thickness'],top_edge=top_edge,scale=mm,mirror=mirror,front_label=True)
        location=(f'Нижняя грань {number(low)} мм от низа. Высота {number(high-low)} мм. '
                  f'Верхняя грань {number(high)} мм от низа.')
        if top_edge:
            location=f'Верхняя грань по верхнему торцу. От верха до нижней грани {number(high-low)} мм.'
        paragraph(c,location+' Вырезать насквозь '+number(job['part']['thickness'])+' мм.',30,282,w-60,11,True)
        paragraph(c,'Штриховка показывает удаляемый материал. Совместите линию переднего торца на шаблоне с передним торцом детали.',
                  30,229,w-60,10)
        paragraph(c,'Печатайте с параметром «Фактический размер» или 100 %. Измерьте контрольный отрезок линейкой.',
                  30,164,w-60,10,True)
        x1,x2,y=(w-100*mm)/2,(w+100*mm)/2,86
        c.setStrokeColor(INK)
        c.setLineWidth(.8)
        c.line(x1,y,x2,y)
        for tick in range(11):
            x=x1+tick*10*mm
            mark=6 if tick in (0,10) else 3
            c.line(x,y-mark,x,y+mark)
        c.setFillColor(INK)
        c.setFont('SalesBold',10)
        c.drawCentredString(w/2,y+13,'КОНТРОЛЬ 100 мм')
        paragraph(c,'Контур готового выреза · '+reference,30,40,w-114,8,color=MUTED)
        c.setFont('Sales',9)
        c.drawRightString(w-30,30,f'A4 / {i} из {len(pages)}')
        c.showPage()
    c.save()
    return out.getvalue()
