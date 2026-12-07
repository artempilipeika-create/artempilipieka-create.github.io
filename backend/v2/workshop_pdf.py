"""Dimensioned panel drawings and full-size templates from production contours."""
from collections import defaultdict
from html import escape
from io import BytesIO
from math import atan2, ceil, cos, hypot, isfinite, pi, sin, tan

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A3, A4, landscape
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Paragraph

W, H = landscape(A3)
INK = HexColor('#18352d')
MUTED = HexColor('#51675f')
RULE = HexColor('#a1b5ac')
MARK = HexColor('#18796c')
BOARD = HexColor('#f0f4f2')
GROOVE = HexColor('#cde7e8')
CUT = HexColor('#9e4430')
CUT_FILL = HexColor('#f7e7e0')

TITLE = {'gola-relief':'Вырез под профиль GOLA', 'corner':'Ступенька углового узла'}
EDGE_LABELS = {'side':('ЗАД','ПЕРЕД','НИЗ','ВЕРХ'), 'horizontal':('ЗАД','ПЕРЕД','ЛЕВО','ПРАВО'),
               'front':('ЛЕВО','ПРАВО','НИЗ','ВЕРХ'), 'back':('ВЕРХ','НИЗ','ЛЕВО','ПРАВО')}


def number(value):
    return f'{float(value):.2f}'.rstrip('0').rstrip('.').replace('.', ',')


def paragraph(canvas, value, x, top, width, size=11, bold=False, color=INK):
    style = ParagraphStyle('workshop', fontName='SalesBold' if bold else 'Sales',
                           fontSize=size, leading=size*1.35, textColor=color)
    text = Paragraph(escape(str(value)), style)
    _, height = text.wrap(width, H)
    text.drawOn(canvas, x, top-height)
    return height


def dimension(canvas, x1, y1, x2, y2, text):
    canvas.setStrokeColor(RULE)
    canvas.setFillColor(MUTED)
    canvas.setLineWidth(.65)
    canvas.line(x1, y1, x2, y2)
    canvas.setFont('Sales', 10)
    if abs(y1-y2)<.01:
        for x in (x1,x2):
            canvas.line(x,y1-4,x,y1+4)
        canvas.drawCentredString((x1+x2)/2,y1+5,text)
    else:
        for y in (y1,y2):
            canvas.line(x1-4,y,x1+4,y)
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
    if cut['kind']=='gola':
        return 'Вырез GOLA '+cut['profile']
    return TITLE[cut['kind']]


def workpiece_view(canvas, job, x, y, w, h):
    shape,part=job['shape'],job['part']
    width,length=shape['width'],shape['length']
    if not all(isfinite(d) and d>0 for d in (width,length)):
        raise ValueError(f'Некорректный размер детали {part["mark"]}.')
    horizontal=shape.get('axis')=='horizontal'
    hand=shape.get('hand')
    face=workpiece_face(job)
    mirror=face==0
    total_w,total_h=(length,width) if horizontal else (width,length)
    scale=min((w-91)/total_w,(h-92)/total_h)
    px=x+61+(w-91-total_w*scale)/2
    py=y+55+(h-92-total_h*scale)/2
    def point(p):
        a,b=p
        if horizontal:
            a,b=(length-b if mirror else b),width-a
        elif mirror:
            a=width-a
        return px+a*scale,py+b*scale
    canvas.setStrokeColor(INK)
    canvas.setFillColor(BOARD)
    canvas.setLineWidth(.9)
    outline=shape.get('outline')
    if outline:
        canvas.drawPath(contour(canvas,outline,point),stroke=1,fill=1)
    else:
        canvas.rect(px,py,total_w*scale,total_h*scale,stroke=1,fill=1)
    for op in job['operations']:
        if 'outline' in op:
            a,b,c,d=op['bounds']
            q,r=point((a,b)),point((c,d))
            hatch(canvas,contour(canvas,op['outline'],point),(min(q[0],r[0]),min(q[1],r[1]),max(q[0],r[0]),max(q[1],r[1])),4)
            tx,ty=point(((a+c)/2,(b+d)/2))
        else:
            a,b,ow,oh=op['rect']
            q,r=point((a,b)),point((a+ow,b+oh))
            canvas.setFillColor(GROOVE)
            canvas.setStrokeColor(MARK)
            canvas.setDash([3,3] if op['face']!=face else [])
            canvas.rect(min(q[0],r[0]),min(q[1],r[1]),abs(q[0]-r[0]),abs(q[1]-r[1]),stroke=1,fill=int(op['face']==face))
            canvas.setDash([])
            tx,ty=point((a+ow/2,b+oh/2))
        canvas.setFillColor(INK)
        canvas.setFont('SalesBold',10)
        canvas.drawCentredString(tx,ty+7,str(op['number']))
    left,right,bottom,top=EDGE_LABELS.get(shape.get('axis'),('X0','X MAX','Y0','Y MAX'))
    if horizontal:
        left,right,bottom,top=bottom,top,right,left
    if mirror:
        left,right=right,left
    right_x,top_y=px+total_w*scale,py+total_h*scale
    dimension(canvas,px,py-16,right_x,py-16,number(total_w))
    dimension(canvas,px-17,py,px-17,top_y,number(total_h))
    canvas.setFont('SalesBold',9)
    canvas.setFillColor(MUTED)
    canvas.drawCentredString((px+right_x)/2,top_y+12,top)
    canvas.drawCentredString((px+right_x)/2,py-34,bottom)
    canvas.drawString(px,py-48,left)
    canvas.drawRightString(right_x,py-48,right)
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
                dimension(canvas,start[0],top_y+29,end[0],top_y+29,number(distance))
            else:
                dimension(canvas,right_x+20,start[1],right_x+20,end[1],number(distance))


def workpiece_face(job):
    hand=job['shape'].get('hand')
    if hand:
        return int(hand!='left')
    faces={op['face'] for op in job['operations'] if 'face' in op}
    return next(iter(faces)) if len(faces)==1 else 1


def section(canvas, op, thickness, x, y, width, height):
    inset,bar=op.get('offset',0),op['width']
    depth=thickness-op.get('land',0) if op['kind']=='miter' else op['depth']
    span=max(inset+bar+12,35)
    scale=min((width-66)/span,(height-28)/thickness)
    upper=y+thickness*scale
    canvas.setStrokeColor(INK)
    canvas.setFillColor(BOARD)
    canvas.rect(x,y,span*scale,thickness*scale,stroke=1,fill=1)
    start,end=x+inset*scale,x+(inset+bar)*scale
    stop=upper-depth*scale
    canvas.setStrokeColor(MARK)
    canvas.setFillColor(GROOVE)
    if op['kind']=='miter':
        canvas.drawPath(polygon(canvas,[(start,upper),(end,upper),(start,stop)]),stroke=1,fill=1)
    else:
        canvas.rect(start,stop,end-start,depth*scale,stroke=1,fill=1)
    dimension(canvas,x-12,y,x-12,upper,number(thickness))
    if inset:
        dimension(canvas,x,upper+13,start,upper+13,number(inset))
    dimension(canvas,start,upper+13,end,upper+13,number(bar))
    dimension(canvas,end+18,stop,end+18,upper,number(depth))


def cut_detail(canvas, cut, x, y, width, height, *, scale=None, mirror=False):
    a,b,c,d=cut['bounds']
    scale=scale or min((width-116)/(c-a),(height-42)/(d-b),4.8)
    left=x+44+(width-116-(c-a)*scale)/2
    right=left+(c-a)*scale
    bottom=y+13
    top=bottom+(d-b)*scale
    def point(p):
        return (left+(c-p[0] if mirror else p[0]-a)*scale,bottom+(p[1]-b)*scale)
    hatch(canvas,contour(canvas,cut['outline'],point),(left,bottom,right,top),3.7)
    dimension(canvas,left,top+14,right,top+14,number(c-a))
    dimension(canvas,left-16,bottom,left-16,top,number(d-b))
    if cut['kind']=='gola':
        front=left if mirror else right
        canvas.setStrokeColor(MARK)
        canvas.setLineWidth(1)
        canvas.line(front,bottom-7,front,top+6)
        canvas.setFillColor(MUTED)
        canvas.setFont('SalesBold',8)
        canvas.saveState()
        canvas.translate(front+(-7 if mirror else 8),(bottom+top)/2)
        canvas.rotate(90 if mirror else -90)
        canvas.drawCentredString(0,0,'ПЕРЕДНИЙ ТОРЕЦ')
        canvas.restoreState()
    for fillet in cut.get('radii',[]):
        fx,fy=point(fillet['at'])
        label_x=right+19 if mirror else left-38
        label_y=fy+(8 if fy>(top+bottom)/2 else -8)
        canvas.setStrokeColor(RULE)
        canvas.line(fx,fy,label_x+(-3 if mirror else 16),label_y+2)
        canvas.setFillColor(INK)
        canvas.setFont('SalesBold',9)
        canvas.drawString(label_x,label_y,'R'+number(fillet['radius']))


def draw_sheet(canvas, jobs, selected, materials, material_name):
    first=jobs[0]
    representative={}
    for job in jobs:
        representative.setdefault(job['shape'].get('hand'),job)
    views=[representative[hand] for hand in ('left','right',None) if hand in representative][:2]
    span=657/len(views)
    paragraph(canvas,'Вид детали',40,H-120,620,12,True)
    for i,job in enumerate(views):
        x=40+i*span
        hand=job['shape'].get('hand')
        label={'left':'Левая · внутренняя пласть','right':'Правая · внутренняя пласть'}.get(hand)
        if not label and job['shape'].get('axis')=='horizontal':
            label='Верхняя пласть' if workpiece_face(job) else 'Нижняя пласть'
        label=label or 'Положение выборки на детали'
        paragraph(canvas,label,x,H-148,span-12,10,True,MARK)
        codes=', '.join(member['part']['mark'] for member in jobs if member['shape'].get('hand')==hand)
        paragraph(canvas,codes,x,H-167,span-12,9,color=MUTED)
        workpiece_view(canvas,job,x,174,span-15,H-363)
    right=715
    area=W-right-40
    canvas.setStrokeColor(RULE)
    canvas.line(690,171,690,H-121)
    paragraph(canvas,'Узлы обработки',right,H-120,area,12,True)
    if not first['operations']:
        paragraph(canvas,'Готовый фигурный контур детали по сохранённой геометрии.',right,H-153,area,11)
    for i,op in enumerate(selected):
        top=H-151-i*248
        part=first['part']
        shape=first['shape']
        if 'outline' in op:
            _,low,_,high=op['bounds']
            detail=through_title(op)
            lines=[f'Сквозь толщину {number(part["thickness"])} мм']
            if op['kind']=='gola':
                lines.append(f'От низа детали · нижняя грань {number(low)} мм · верхняя {number(high)} мм')
            elif op['kind']=='gola-relief':
                lines.append(f'От левого края детали {number(low)} и {number(high)} мм')
            paragraph(canvas,f'{op["number"]}. {detail}',right,top,area,12,True)
            cut_detail(canvas,op,right,top-165,area,133,mirror=shape.get('hand')=='left')
        else:
            paragraph(canvas,f'{op["number"]}. {op["label"]} · {op["face_name"]}',right,top,area,12,True)
            section(canvas,op,part['thickness'],right+27,top-150,area-30,102)
            length=shape['length'] if op['edge'].startswith('x') else shape['width']
            start,end=op.get('start',0),op.get('end',0)
            direction={'x0':(2,3),'x1':(2,3),'y0':(0,1),'y1':(0,1)}[op['edge']]
            ends=EDGE_LABELS.get(shape.get('axis'),('X0','X max','Y0','Y max'))
            lines=[f'{op["edge_name"]} торец · длина выборки {number(length-start-end)} мм',
                   f'{ends[direction[0]]} {number(start)} мм   /   {ends[direction[1]]} {number(end)} мм']
            if op.get('offset'):
                lines.append(f'До ближней кромки паза {number(op["offset"])} мм')
            if op['kind']=='miter':
                lines.append(f'Остаток на торце {number(op.get("land",0))} мм')
            else:
                lines.append(f'Остаточная толщина {number(part["thickness"]-op["depth"])} мм')
        for j,line in enumerate(lines):
            paragraph(canvas,line,right,top-171-j*15,area,10,color=MUTED)
    part=first['part']
    mat=part.get('materialName') or material_name(materials,str(part.get('variant') or ''))
    size=' × '.join(number(part[k]) for k in ('length','width','thickness'))
    canvas.setFillColor(BOARD)
    canvas.rect(40,70,W-80,76,stroke=0,fill=1)
    paragraph(canvas,'Позиции   '+', '.join(job['part']['mark'] for job in jobs),53,136,W-106,11,True)
    paragraph(canvas,str(len(jobs))+' шт.   ·   '+size+' мм   ·   '+mat,53,113,W-106,10)
    paragraph(canvas,'Штриховка — сквозной вырез. Пунктир — выборка на обратной пласти. Размеры в миллиметрах.',
              53,91,W-106,9,color=MUTED)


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
        paragraph(c,'MARTIN FOREST',36,h-32,w-72,12,True,MARK)
        paragraph(c,through_title(cut)+' · шаблон 1:1',36,h-59,w-72,21,True)
        title=name if len(name)<=72 else name[:69].rstrip()+'…'
        paragraph(c,side+' · '+title,36,h-96,w-72,11)
        paragraph(c,'Позиции   '+', '.join(member['part']['mark'] for member,_ in members),36,h-120,w-72,10,True)
        c.setStrokeColor(RULE)
        c.line(36,h-157,w-36,h-157)
        _,low,_,high=cut['bounds']
        cut_detail(c,cut,36,202+(405-(high-low)*mm)/2,w-72,405,scale=mm,mirror=workpiece_face(job)==0)
        location=f'Нижняя грань {number(low)} мм от низа детали. Верхняя {number(high)} мм.'
        if abs(high-job['shape']['length'])<.01:
            location=f'Верхняя грань совпадает с верхним торцом детали. Нижняя {number(low)} мм от низа.'
        paragraph(c,location+' Сквозь толщину '+number(job['part']['thickness'])+' мм.',36,194,w-72,11,True)
        paragraph(c,'Печатайте с параметром «Фактический размер» или 100 %. Измерьте контрольный отрезок линейкой.',
                  36,151,w-72,10)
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
        paragraph(c,'Контур готового выреза · '+reference,36,43,w-104,9,color=MUTED)
        c.setFont('Sales',9)
        c.drawRightString(w-36,31,f'{i} / {len(pages)}')
        c.showPage()
    c.save()
    return out.getvalue()
