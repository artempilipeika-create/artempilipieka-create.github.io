"""Printable shop drawings for the saved version of a constructor project."""
from collections import OrderedDict
import logging
from html import escape
from io import BytesIO
from math import cos, isfinite, radians, sin
from subprocess import SubprocessError

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A3, landscape
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Paragraph

from .kitchen_estimate import project_geometry
from .kitchen_worktop import with_default_worktops
from .sales_album import client_title, fonts, material_name


def order_snapshot(conn, order_id, revision_id):
    return conn.execute('''SELECT project_name,project_version,scene FROM mf_assembly_order_snapshots
        WHERE order_id=%s AND revision_id=%s
        UNION ALL
        SELECT h.project_name,h.project_version,h.scene
        FROM mf_constructor_order_handoffs h WHERE h.order_id=%s AND h.revision_id=%s
          AND h.kind='constructor' AND h.scene IS NOT NULL
        LIMIT 1''',(order_id,revision_id,order_id,revision_id)).fetchone()


def response(name, scene, materials, **context):
    from fastapi import Response
    from .security import error
    try:
        pdf = render(name,scene,materials,**context)
    except ValueError as exc:
        error(422,str(exc))
    except (OSError, SubprocessError):
        logging.getLogger(__name__).exception('Assembly document build failed')
        error(503,'Не удалось подготовить сборочный альбом. Повторите скачивание.')
    return Response(pdf,media_type='application/pdf',headers={'Cache-Control':'private, no-store',
                    'Content-Disposition':'attachment; filename=Martin_Forest_Assembly_A3.pdf'})

W, H = landscape(A3)
INK = HexColor('#18352d')
MUTED = HexColor('#51675f')
RULE = HexColor('#a1b5ac')
MARK = HexColor('#18796c')
FACE_LABELS = {
    'side': ('Правая', 'Левая'), 'horizontal': ('Нижняя', 'Верхняя'),
    'front': ('Внутренняя', 'Лицевая'), 'back': ('Задняя', 'Передняя'),
}
CUT_LABELS = {'groove': 'Паз в пласти', 'rabbet': 'Четверть', 'miter': 'Запил 45°'}
EDGE_LABELS = {
    'side': ('Задний', 'Передний', 'Нижний', 'Верхний'),
    'horizontal': ('Задний', 'Передний', 'Левый', 'Правый'),
    'front': ('Левый', 'Правый', 'Нижний', 'Верхний'),
    'back': ('Верхний', 'Нижний', 'Левый', 'Правый'),
}
ENDPOINTS = ('x0', 'x1', 'y0', 'y1')


def number(value):
    return f'{float(value):.2f}'.rstrip('0').rstrip('.').replace('.', ',')


def blank_panel(item):
    glass = item.get('blank_shelf') and not item['blank_shelf'].startswith('board/')
    z1 = item.get('blank_front_frame') == 'Z1'
    if z1:
        width, length, thickness = item['width'] - 27.5, item['height'] - 27.5, 4
    else:
        width, length, thickness = (item[f'blank_{k}_mm'] for k in ('width', 'length', 'thickness'))
    return {
        'name': item['name'], 'id': item['item_id'], 'role': 'blank',
        'width': width, 'length': length, 'thickness': thickness,
        'variant': item.get('body_variant_id'), 'glass': glass or z1,
        'edge_code': item.get('blank_edge_code'),
        'drawing': {'axis': item.get('blank_axis'), 'operations': item.get('blank_machining') or [],
                    'size': {k: item[f] for k, f in zip('xyz',('width','height','depth'))},
                    'position': {'x': item['x'], 'y': (item.get('elevation_mm') or 0)+item['height']/2, 'z': item['z']}},
    }


def build_modules(scene, geometry):
    modules = OrderedDict()
    unavailable = []
    for item in scene.get('items', []):
        context = item.get('assistant_carcass') or {}
        group_id = context.get('group_id') or item['item_id']
        if group_id not in modules:
            module_name = context.get('name') or (item['name'].split(' · ')[0] if context else item['name'])
            modules[group_id] = {'mark': f'M{len(modules)+1}', 'name': module_name,
                 'size': tuple((context.get('spec') or {}).get(k) or item[k] for k in ('width', 'height', 'depth')),
                 'parts': [], 'items': []}
        module = modules[group_id]
        module['items'].append(item)
        if item['module_type'] == 'blank':
            panels = [blank_panel(item)]
        else:
            native = geometry['modules'].get(item['item_id'])
            panels = native['panels'] if native else geometry.get('legacyPanels', {}).get(item['item_id'])
        if not panels:
            unavailable.append(f'{module["mark"]} · {item["name"]}')
            continue
        module['parts'].extend(panels)
    if geometry.get('extraPanels'):
        modules[None] = {'mark': f'M{len(modules)+1}', 'name': 'Столешницы и дополнительные детали',
                         'size': None, 'items': [], 'parts': geometry['extraPanels']}
    for module in modules.values():
        module['parts'] = [{**part, 'mark': f'{module["mark"]}-{index:02d}'}
                           for index, part in enumerate(module['parts'], 1)]
    return list(modules.values()), unavailable


def merge_native(modules, native_parts):
    by_mark = {m['mark']: m for m in modules}
    assigned = set()
    extra = next((m for m in modules if not m['items']),None)
    for physical in native_parts:
        module = by_mark.get(physical['module'])
        if not module:
            module = {'mark':physical['module'],'name':physical['name'],'size':None,'items':[],'parts':[]}
            modules.append(module)
            by_mark[module['mark']]=module
        width,length,thickness = physical['size']
        possible = [p for p in module['parts'] if id(p) not in assigned and physical.get('item') and physical['item']==p['id']]
        if not possible:
            pools = [module['parts']]
            if extra and extra is not module and not module['items']:
                pools.append(extra['parts'])
            for pool in pools:
                possible = [p for p in pool if id(p) not in assigned and
                            p['name'].split(' · ')[-1].casefold()==physical['name'].casefold() and
                            abs(p['thickness']-thickness)<.05 and
                            all(abs(a-b)<5.1 for a,b in zip(sorted((p['width'],p['length'])),sorted((width,length))))]
                if possible:
                    break
        if len(possible)==1:
            part=possible[0]
            part['mark']=physical['mark']
            assigned.add(id(part))
        else:
            part={'id':None,'mark':physical['mark'],'name':physical['name'],'role':'native',
                  'length':length,'width':width,'thickness':thickness,'materialName': physical['material']}
            module['parts'].append(part)
            assigned.add(id(part))
    for module in modules:
        for part in module['parts']:
            if id(part) not in assigned:
                part['mark']='П'+part['mark']


def operations(part):
    drawing = part.get('drawing') or {}
    axis = drawing.get('axis')
    return [
        {**cut, **({'width':part['thickness']-cut.get('land',0)} if cut['kind']=='miter' else {}),
         'edge_name': EDGE_LABELS.get(axis, ENDPOINTS)[ENDPOINTS.index(cut['edge'])],
         'face_name': FACE_LABELS.get(axis, ('Пласть 1', 'Пласть 2'))[cut['face']]}
        for cut in drawing.get('operations') or []
        if cut.get('kind') in CUT_LABELS and cut.get('edge') in ENDPOINTS and cut.get('face') in (0, 1)
    ]


def operation_xy(cut, width, length):
    """Same X/Y convention as panelMachiningPlan and the native importer."""
    edge = cut['edge']
    start, end = cut.get('start', 0), cut.get('end', 0)
    inset, bar = cut.get('offset', 0), cut.get('width', 1)
    if edge == 'x0':
        return inset, start, bar, length-start-end
    if edge == 'x1':
        return width-inset-bar, start, bar, length-start-end
    if edge == 'y0':
        return start, inset, width-start-end, bar
    return start, length-inset-bar, width-start-end, bar


def panel_span(part):
    drawing = part.get('drawing') or {}
    axis = drawing.get('axis')
    size = drawing.get('size') or {}
    if axis in ('side', 'horizontal') and size.get('z'):
        return float(size['z']), float(size['y' if axis == 'side' else 'x'])
    return float(part['width']), float(part['length'])


def assembly_steps(module):
    if not module['items']:
        return ['Разложите детали по маркировке. Сверьте кромки, опоры и привязки в проекте.']
    if len(module['parts'])==1:
        return ['Сверьте маркировку, габариты, кромки и положение пласти по листу детали.']
    names = ' '.join(x['name'].lower() for x in module['parts'])
    steps = ['Разложите детали по кодам. Сверьте готовые размеры, стороны и кромки.']
    if any(v in names for v in ('стойк', 'боков', 'боковин')):
        steps.append('Соедините боковины или стойки с дном и верхом. Перед окончательной затяжкой выровняйте диагонали.')
    if any(v in names for v in ('задн', 'хдф')):
        steps.append('Установите заднюю стенку по посадке на чертеже. Проверьте прямоугольность корпуса.')
    if any(v in names for v in ('полк', 'перегород', 'ящик', 'шуфляд', 'linebox')):
        steps.append('Установите перегородки, полки и направляющие на высотах проекта. Проверьте ход ящиков.')
    if any(v in names for v in ('фасад', 'двер')):
        steps.append('Установите фасады и отрегулируйте зазоры. Проверьте открывание перед креплением модуля.')
    return steps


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
    if y1 == y2:
        canvas.line(x1, y1-4, x1, y1+4)
        canvas.line(x2, y1-4, x2, y1+4)
        canvas.drawCentredString((x1+x2)/2, y1+5, text)
    else:
        canvas.line(x1-4, y1, x1+4, y1)
        canvas.line(x2-4, y2, x2+4, y2)
        canvas.saveState()
        canvas.translate(x1-5, (y1+y2)/2)
        canvas.rotate(90)
        canvas.drawCentredString(0, 0, text)
        canvas.restoreState()


def draw_panel(canvas, part, cuts, drawings, native=False, start=0):
    width, length = panel_span(part)
    if not all(isfinite(d) and d > 0 for d in (width, length)):
        raise ValueError(f'Некорректный размер детали {part["mark"]}.')
    scale = min(540 / width, 560 / length)
    x, y = 84+(540-width*scale)/2, 123+(560-length*scale)/2
    canvas.setStrokeColor(INK)
    canvas.setLineWidth(1)
    if native:
        canvas.setDash([3,3])
    canvas.rect(x, y, width*scale, length*scale)
    canvas.setDash([])
    canvas.setStrokeColor(MARK)
    canvas.setFillColor(HexColor('#d2ede6'))
    for i,cut in enumerate(cuts,start+1):
        a,b,w,h = operation_xy(cut, width, length)
        if min(a,b,w,h) < -0.01 or a+w > width + .01 or b+h > length + .01:
            raise ValueError(f'Выборка выходит за деталь {part["mark"]}.')
        canvas.setDash([5,3] if cut['face']==0 else [])
        canvas.rect(x+a*scale, y+b*scale, max(w*scale,1), max(h*scale,1), stroke=1, fill=int(cut['face']==1))
        canvas.setFillColor(MARK)
        canvas.setFont('SalesBold', 9)
        canvas.drawCentredString(x+(a+w/2)*scale,y+(b+h/2)*scale+5,str(i))
        canvas.setFillColor(HexColor('#d2ede6'))
    canvas.setDash([])
    canvas.setFillColor(MARK)
    for i,drill in enumerate(drawings,start+1):
        cx,cy=x+drill['x']*scale,y+drill['y']*scale
        canvas.setFont('Sales',8)
        if abs(drill['dz'])>.999:
            canvas.setDash([2,2] if drill['dz']>0 else [])
            canvas.circle(cx,cy,max(drill['diameter']*scale/2,1.8),stroke=1,fill=0)
        else:
            canvas.setDash([])
            canvas.circle(cx,cy,1.9,stroke=1,fill=1)
            canvas.line(cx,cy,cx+8*drill['dx'],cy+8*drill['dy'])
        canvas.drawString(cx+3,cy+3,str(i))
    canvas.setDash([])
    dimension(canvas,x,y-19,x+width*scale,y-19,number(width)+' мм')
    dimension(canvas,x-22,y,x-22,y+length*scale,number(length)+' мм')
    paragraph(canvas,'X0 / Y0',x-11,y-34,94,8,True)


def shapes(module):
    shapes = []
    for part in module['parts']:
        drawing = part.get('drawing') or {}
        p, size = drawing.get('position'), drawing.get('size')
        if not isinstance(p,dict) or not isinstance(size,dict) or not all(k in p and k in size for k in 'xyz'):
            continue
        if module['items'] and module['items'][0]['module_type']=='blank':
            angle = radians(module['items'][0].get('rotation') or 0)
            p = {**p,'x':p['x']*cos(angle)-p['z']*sin(angle),'z':p['x']*sin(angle)+p['z']*cos(angle)}
        shapes.append((p,size,part['mark'],part['role']))
    return shapes


def module_diagram(c,module,x,top,width,height):
    boxes = shapes(module)
    if not boxes:
        return
    c.setFillColor(MUTED)
    c.setFont('Sales',10)
    c.drawString(x,top,'Положение деталей по проекту')
    top -= 30
    left = min(p['x']-s['x']/2 for p,s,_,_ in boxes)
    right = max(p['x']+s['x']/2 for p,s,_,_ in boxes)
    bottom = min(p['y']-s['y']/2 for p,s,_,_ in boxes)
    highest = max(p['y']+s['y']/2 for p,s,_,_ in boxes)
    depth = min(p['z']-s['z']/2 for p,s,_,_ in boxes)
    far = max(p['z']+s['z']/2 for p,s,_,_ in boxes)
    scale = min((width-30)/(right-left+.32*(far-depth)),(height-44)/(highest-bottom+.17*(far-depth)))
    def point(a,b,d):
        return x+15+(a-left+.32*(d-depth))*scale,top-(highest-b+.17*(d-depth))*scale
    used = []
    for p,s,mark,role in sorted(boxes,key=lambda box:box[0]['z']):
        a,b,d = (p[k]-s[k]/2 for k in 'xyz')
        aa,bb,dd = (p[k]+s[k]/2 for k in 'xyz')
        c.setStrokeColor(INK)
        c.setLineWidth(.58)
        c.setFillColor(HexColor('#edf4f1'))
        for plane in (((a,bb,d),(aa,bb,d),(aa,bb,dd),(a,bb,dd)),
                      ((aa,b,d),(aa,b,dd),(aa,bb,dd),(aa,bb,d)),
                      ((a,b,dd),(aa,b,dd),(aa,bb,dd),(a,bb,dd))):
            face=c.beginPath()
            face.moveTo(*point(*plane[0]))
            for corner in plane[1:]:
                face.lineTo(*point(*corner))
            face.close()
            c.drawPath(face,stroke=1,fill=int(role!='front'))
        cx,cy=point(p['x'],p['y'],dd)
        if all(abs(cx-u)>52 or abs(cy-v)>17 for u,v in used):
            used.append((cx,cy))
            c.setFillColor(MARK)
            c.setFont('SalesBold',8)
            c.drawCentredString(cx,cy+4,mark)


def drill_heading(hole):
    if abs(hole['dz'])>.999:
        return 'Пласть Z'+('0' if hole['dz']>0 else ' max')
    for axis in ('x','y'):
        if abs(hole['d'+axis])>.999:
            return 'Боковое сверление · '+('+' if hole['d'+axis]>0 else '−')+axis.upper()
    return 'Наклонное · ось '+ ' / '.join(str(hole['d'+axis]) for axis in 'xyz')


def render(name, scene, materials, *, version=None, order=None, native_report=None):
    fonts()
    scene = with_default_worktops(scene)
    if not scene.get('items'):
        raise ValueError('Добавьте мебель в проект.')
    geometry = project_geometry(scene, include_legacy=True, include_drawings=True)
    if geometry['issues']:
        raise ValueError(geometry['issues'][0])
    modules, unavailable = build_modules(scene, geometry)
    native_parts = (native_report or {}).get('panels',[])
    if native_parts:
        merge_native(modules,native_parts)
    if not any(module['parts'] for module in modules):
        raise ValueError('Детали для сборочного альбома ещё не подготовлены.')
    name = client_title(name)
    sheets = []
    for module in modules:
        if not module['parts']:
            continue
        for index in range(0, len(module['parts']), 13):
            sheets.append(('assembly', module, module['parts'][index:index+13], index))
        for part in module['parts']:
            cuts = operations(part)
            for index in range(0, len(cuts), 11):
                sheets.append(('part', module, (part, cuts[index:index+11]), index))
    for part in native_parts:
        for index in range(0,len(part['holes']),10):
            sheets.append(('drill',None,(part,part['holes'][index:index+10]),index))

    out = BytesIO()
    c = Canvas(out, pagesize=(W, H), pageCompression=1)
    c.setTitle('Martin Forest | Сборочный альбом | '+name)
    c.setAuthor('Martin Forest')
    page_count = len(sheets)+1

    def page(page_number, title):
        paragraph(c,'MARTIN FOREST',40,H-29,240,14,True)
        paragraph(c,title,40,H-66,W-80,22,True)
        c.setStrokeColor(RULE)
        c.line(40,55,W-40,55)
        reference = order or (f'Версия {version}' if version is not None else 'Проект')
        stamp = f'{name}   ·   {reference}'
        paragraph(c,stamp,40,44,W-174,9,color=MUTED)
        c.setFont('Sales',10)
        c.drawRightString(W-40,33,f'{page_number} / {page_count}')

    page(1,'Сборка и обработка деталей')
    y = H-117
    y -= paragraph(c, 'Маркировка M1, M2 совпадает с порядком модулей проекта. Размеры указаны в миллиметрах.',40,y,W-80,12) + 10
    status = ('Источник карт присадки — импортированная модель БАЗИС. '
              f'Проверено панелей {len(native_parts)}, отверстий {sum(len(p["holes"]) for p in native_parts)}. '
              'Начальная буква «П» отмечает позиции схемы проекта.'
              if native_parts else 'Листы присадки появятся в альбоме заказа после импорта модели в БАЗИС.')
    y -= paragraph(c,status,40,y,W-80,11,color=MUTED)+20
    columns = (W-100)/3
    for index,module in enumerate(modules[:60]):
        col, row = divmod(index,20)
        if col >= 3:
            break
        caption = f'{module["mark"]}   {module["name"]}   ·   {len(module["parts"])} дет.'
        paragraph(c,caption,40+col*columns,y-25*row,columns-14,10,index<1)
    if len(modules)>60:
        paragraph(c,'Остальные модули обозначены на своих листах.',40,115,W-80,10,color=MUTED)
    if unavailable:
        paragraph(c,'Проверьте исходные детали для модулей '+', '.join(dict.fromkeys(x.split(' · ')[0] for x in unavailable))+
                  '. Их деталировка отсутствует в проекте.',40,93,W-80,10,True)
    c.showPage()

    for index,(kind,module,contents,start) in enumerate(sheets,2):
        if kind == 'assembly':
            title = f'{module["mark"]}   {module["name"]}'+(' · продолжение' if start else '')
            page(index,title)
            if module['size']:
                paragraph(c,'Габариты модуля '+ ' × '.join(number(d) for d in module['size'])+' мм',40,H-107,760,11)
            y=H-140
            for label,x,w in [('Код',40,62),('Деталь',110,219),('Размер, мм',339,111),('Материал',460,198)]:
                paragraph(c,label,x,y,w,11,True)
            y -= 25
            for part in contents:
                size = ' × '.join(number(part[d]) for d in ('length','width','thickness'))
                dims = paragraph(c,size,339,y,111,9)
                pn = paragraph(c,part['name'],110,y,219,9)
                material = part.get('materialName') or ('Стекло' if part.get('glass') else material_name(materials,str(part.get('variant') or '')))
                if part.get('edge_code'):
                    material += ' · ПВХ '+str(part['edge_code'])
                pm = paragraph(c,material,460,y,198,9)
                paragraph(c,part['mark'],40,y,62,9,True)
                y -= max(dims,pn,pm,15)+6
            module_diagram(c,module,690,H-130,W-730,470)
            if not start:
                y = min(y-15,210)
                for n,step in enumerate(assembly_steps(module),1):
                    if y<70:
                        break
                    y -= paragraph(c,f'{n}. {step}',40,y,W-80,10)+6
        elif kind == 'part':
            part,cuts=contents
            page(index,f'{part["mark"]}   {part["name"]}'+(' · продолжение' if start else ''))
            draw_panel(c,part,cuts,[],start=start)
            y=H-115
            for pos,op in enumerate(cuts,start+1):
                heading=f'{pos}. {CUT_LABELS[op["kind"]]} · {op["face_name"]}'
                values = [('ширина',op.get('width')),('глубина',op.get('depth')),('отступ',op.get('offset',0)),
                          ('от начала',op.get('start',0)),('от конца',op.get('end',0))]
                if op['kind']=='miter':
                    values=[('остаток',op.get('land',0)),*values[-2:]]
                summary=op['edge_name']+' торец · '+', '.join(f'{label} {number(value)}' for label,value in values if value is not None)+' мм'
                y -= paragraph(c,heading,682,y,W-722,12,True)+3
                y -= paragraph(c,summary,682,y,W-722,10)+13
            paragraph(c,'Пунктир показывает обработку на пласти 1. X и Y отсчитываются от отмеченного угла.',682,99,W-722,10,color=MUTED)
        else:
            part,holes=contents
            page(index,f'{part["mark"]}   {part["name"]} · присадка БАЗИС')
            width,length,thickness=part['size']
            draw_panel(c,{**part,'width':width,'length':length},[],holes,native=True,start=start)
            y=H-115
            y-=paragraph(c,part['material']+' · толщина '+number(thickness)+' мм',682,y,W-722,11)+16
            for pos,hole in enumerate(holes,start+1):
                y-=paragraph(c,f'{pos}. Ø{number(hole["diameter"])} × {number(hole["depth"])} мм · {drill_heading(hole)}',
                             682,y,W-722,11,True)+3
                y-=paragraph(c,'Координаты входа · '+ '  /  '.join(f'{axis.upper()} {number(hole[axis])}' for axis in 'xyz')+' мм',
                             682,y,W-722,10)+10
            paragraph(c,'Прямоугольник показывает габарит в локальных осях БАЗИСа. Z отсчитывается от нижней плоскости детали.',
                      682,99,W-722,10,color=MUTED)
        c.showPage()
    c.save()
    return out.getvalue()
