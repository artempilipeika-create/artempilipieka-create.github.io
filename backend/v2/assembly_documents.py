"""Printable shop drawings for the saved version of a constructor project."""
from collections import defaultdict
from dataclasses import dataclass
import json
import logging
from io import BytesIO
from itertools import count
from math import cos, isfinite, radians, sin
from subprocess import SubprocessError

from reportlab.lib.colors import HexColor

from .localized_pdf import Canvas
from .kitchen_estimate import project_geometry
from .kitchen_worktop import with_default_worktops
from .sales_album import client_title, fonts, material_name
from .workshop_pdf import (H, INK, MARK, MUTED, RULE, W, detail_title, dimension, draw_sheet,
                           number, paragraph, part_size, render_templates, through_title, workpiece_face)


def order_snapshot(conn, order_id, revision_id):
    return conn.execute('''SELECT project_name,project_version,scene FROM mf_assembly_order_snapshots
        WHERE order_id=%s AND revision_id=%s
        UNION ALL
        SELECT h.project_name,h.project_version,h.scene
        FROM mf_constructor_order_handoffs h WHERE h.order_id=%s AND h.revision_id=%s
          AND h.kind='constructor' AND h.scene IS NOT NULL
        LIMIT 1''',(order_id,revision_id,order_id,revision_id)).fetchone()


def response(name, scene, materials, *, machining=False, **context):
    from fastapi import Response
    from .security import error
    try:
        pdf = render(name,scene,materials,machining=machining,**context)
    except ValueError as exc:
        error(422,str(exc))
    except (OSError, SubprocessError):
        logging.getLogger(__name__).exception('Assembly document build failed')
        error(503,'Не удалось подготовить сборочный альбом. Повторите скачивание.')
    filename='Martin_Forest_Cutouts_A3.pdf' if machining else 'Martin_Forest_Assembly_A3.pdf'
    return Response(pdf,media_type='application/pdf',headers={'Cache-Control':'private, no-store',
                    'Content-Disposition':f'attachment; filename={filename}'})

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


def blank_panel(item, workshop):
    glass = item.get('blank_shelf') and not item['blank_shelf'].startswith('board/')
    glass = glass or item.get('blank_front_material') in ('glass','mirror')
    z1 = bool(item.get('blank_front_frame'))
    if z1:
        from .modus_frames import glass_size
        width, length = glass_size(item)
        thickness = 4
    else:
        width, length, thickness = (item[f'blank_{k}_mm'] for k in ('width', 'length', 'thickness'))
    front=((item.get('assistant_carcass') or {}).get('spec') or {}).get('front') or {}
    offset=item['width']+3 if item['item_id'].endswith(':door-right') and front.get('swing')=='pair' else 0
    return {
        'name': item['name'], 'id': item['item_id'], 'role': 'blank',
        **({'site_trim':item['blank_site_trim']} if item.get('blank_site_trim') else {}),
        **({'installation':item['blank_install']} if item.get('blank_install') else {}),
        'width': width, 'length': length, 'thickness': thickness,
        'variant': item.get('body_variant_id'), 'glass': glass or z1,
        **({'backing_variant':item['blank_backing_variant_id']} if item.get('blank_backing_variant_id') else {}),
        'edge_code': item.get('blank_edge_code'),
        'drawing': {'axis': item.get('blank_axis'), 'operations': item.get('blank_machining') or [],
                    'textureOffsetX': offset,
                    'workshop': workshop,
                    'size': {k: item[f] for k, f in zip('xyz',('width','height','depth'))},
                    'position': {'x': item['x'], 'y': (item.get('elevation_mm') or 0)+item['height']/2, 'z': item['z']}},
    }


def drawing_panels(item, geometry):
    item_id = item['item_id']
    if item['module_type'] == 'blank':
        panel = blank_panel(item, geometry.get('blankDrawings', {}).get(item_id))
        if item.get('blank_front_frame'):
            from .modus_frames import glass_parts
            pieces = list(glass_parts(item))
            if len(pieces) == 1:
                panel['name'] = pieces[0][1]
            if len(pieces) > 1:
                result = []
                height = (item['height']-sum(h for _, _, _, h in pieces)-10*(len(pieces)-1))/2
                drawing = panel['drawing']
                for key, name, w, h in pieces:
                    center = (item.get('elevation_mm') or 0)+height+h/2
                    view = dict(drawing, size=dict(x=w, y=h, z=4),
                                position=dict(drawing['position'], y=center))
                    result.append(dict(panel, id=key, name=name, width=w, length=h, drawing=view))
                    height += h+10
                return result
        return [panel]
    native = geometry['modules'].get(item_id)
    return native['panels'] if native else geometry.get('legacyPanels', {}).get(item_id)


def build_modules(scene, geometry, *, legacy_module_order=False, item_panels=drawing_panels,
                  module_numbers=None):
    modules = {}
    missing = defaultdict(list)
    tiers = {entry['id']: entry['tier'] for entry in geometry['moduleLayout']}
    items = sorted(scene.get('items', []), key=lambda item: bool(item.get('kitchen_trim')))
    shared = {}
    plinth_count = 0
    cap_marks = {}
    trim_count = 0

    def shared_module(mark):
        name = 'Общий цоколь' if mark.startswith('Ц') else 'Общая закладная' if mark.startswith('З') else 'Общая столешница'
        if mark.startswith('Ф'):
            name='Общая фальшпланка'
        return shared.setdefault(mark, {'name': name, 'tier': 'shared', 'mark': mark,
                                         'size': None, 'items': [], 'parts': []})

    for item in items:
        cap_ids = tuple(item.get('blank_cap_run') or ())
        if len(cap_ids) > 1 or len(set(item.get('blank_plinth_run') or ())) > 1:
            if cap_ids and item['item_id'].endswith((':trim-cap-strip-top','-0-strip',':trim-lower-board',':trim-lower-decor')):
                trim_count+=1
                module=shared_module(f'Ф{trim_count}')
            elif cap_ids:
                module = shared_module(cap_marks.setdefault(cap_ids, f'З{len(cap_marks)+1}'))
            else:
                plinth_count += 1
                module = shared_module(f'Ц{plinth_count}')
            module['items'].append(item)
            module['parts'].extend({**part, 'source_item_id': item['item_id']}
                                   for part in item_panels(item, geometry) or ())
            continue
        context = item.get('assistant_carcass') or {}
        spec = context.get('spec') or {}
        trim = item.get('kitchen_trim') or {}
        group_id = context.get('group_id') or trim.get('cabinet_id') or item['item_id']
        if group_id not in modules:
            module_name = context.get('name') or (item['name'].split(' · ')[0] if context else item['name'])
            modules[group_id] = {'name': module_name, 'tier': tiers[group_id],
                 'size': tuple(spec.get(k) or item[k] for k in ('width', 'height', 'depth')),
                 'parts': [], 'items': []}
        module = modules[group_id]
        module['items'].append(item)
        if item['item_id']==f'{group_id}:top' and (spec.get('dresser') or {}).get('topOverhang') is not None:
            width, height, depth = module['size']
            module['size'] = width, height, max(depth,item['depth'])
        panels = item_panels(item, geometry)
        if not panels:
            missing[group_id].append(item['name'])
            continue
        module['parts'].extend({**part,'source_item_id':item['item_id']} for part in panels)
    other = []
    for part in geometry.get('extraPanels') or ():
        if mark := part.get('display_mark'):
            shared_module(mark)['parts'].append(part)
        else:
            other.append(part)
    if other:
        modules[None] = {'name': 'Дополнительные детали', 'tier': 'shared',
                         'size': None, 'items': [], 'parts': other}
    order = list(modules) if legacy_module_order else [k for k in tiers if k in modules] + ([None] if None in modules else [])
    unavailable = []
    next_number = max(module_numbers.values(), default=0)+1 if module_numbers is not None else 1
    for group_id in order:
        number = module_numbers.get(group_id) if module_numbers is not None else None
        if number is None:
            number = next_number
            next_number += 1
        module = modules[group_id]
        module['mark'] = f'M{number}'
        unavailable.extend(f'{module["mark"]} · {name}' for name in missing[group_id])
    # Keep the display order, but number the boards in numeric module order,
    # including manually assigned nonconsecutive cabinet numbers.
    positions = count(1)
    accessories = sorted(shared.values(), key=lambda m: (m['mark'].startswith('Ф'), m['mark'].startswith('З'), m['mark'].startswith('СТ'), int(m['mark'].lstrip('ЦСТЗФ'))))
    for module in sorted(modules.values(), key=lambda m: int(m['mark'][1:])) + accessories:
        module['parts'] = [{**part, 'mark': f'{module["mark"]}-{next(positions):02d}'}
                           for part in module['parts']]
    return [modules[group_id] for group_id in order] + accessories, unavailable


def merge_native(modules, native_parts, *, match_positions=False):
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
        possible = [part for part in module['parts']
                    if id(part) not in assigned and part['mark']==physical['mark']] if match_positions else []
        if not possible:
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
    axis = drawing.get('axis') or (drawing.get('workshop') or {}).get('axis')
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


def draw_drilling_panel(canvas, part, drawings, start):
    width,length=part['size'][:2]
    if not all(isfinite(d) and d > 0 for d in (width, length)):
        raise ValueError(f'Некорректный размер детали {part["mark"]}.')
    scale = min(540 / width, 560 / length)
    x, y = 84+(540-width*scale)/2, 123+(560-length*scale)/2
    canvas.setStrokeColor(INK)
    canvas.setLineWidth(1)
    canvas.setDash([3,3])
    canvas.rect(x, y, width*scale, length*scale)
    canvas.setDash([])
    canvas.setStrokeColor(MARK)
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


def machining_jobs(modules):
    jobs=[]
    for module in modules:
        for part in module['parts']:
            drawing=part.get('drawing') or {}
            shape=drawing.get('workshop') or {}
            cuts=operations(part)
            through=shape.get('through') or []
            if not (cuts or through or shape.get('outline')):
                continue
            width,length=(shape['width'],shape['length']) if shape else panel_span(part)
            shape={**shape,'width':width,'length':length,'axis':shape.get('axis') or drawing.get('axis')}
            ops=[dict(cut) for cut in through]
            ops.sort(key=lambda op:op.get('profile')!='L')
            for cut in cuts:
                a,b,w,h=operation_xy(cut,width,length)
                if min(a,b,w,h)<-.01 or a+w>width+.01 or b+h>length+.01:
                    raise ValueError(f'Выборка выходит за деталь {part["mark"]}.')
                ops.append({**cut,'rect':(a,b,w,h),'label':CUT_LABELS[cut['kind']]})
            for i,op in enumerate(ops,1):
                op['number']=i
            jobs.append({'module':module,'part':part,'shape':shape,'operations':ops})
    return jobs


def machining_groups(jobs):
    result=defaultdict(list)
    for job in jobs:
        part=job['part']
        shape={k:v for k,v in job['shape'].items() if k!='hand'}
        ops=job['operations']
        if job['shape'].get('hand'):
            face=workpiece_face(job)
            # Use the same inner/outer side for both hands while keeping all cut dimensions.
            ops=[{**op,'face':int(op['face']==face),'face_name':None} if 'face' in op else op for op in ops]
        key=json.dumps([shape,part.get('variant'),part.get('backing_variant'),part.get('materialName'),part['thickness'],
                        ops],sort_keys=True,ensure_ascii=False)
        result[key].append(job)
    return [batch[i:i+9] for batch in result.values() for i in range(0,len(batch),9)]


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


@dataclass
class DrawingSource:
    scene: dict
    geometry: dict
    modules: list
    unavailable: list


def prepare(scene, native_report=None, *, production=False, legacy_module_order=False,
            module_numbers=None):
    from .execution_drafts import require_complete_executions

    require_complete_executions(scene)
    scene = with_default_worktops(scene)
    if not scene.get('items'):
        raise ValueError('Добавьте мебель в проект.')
    geometry = project_geometry(scene, include_legacy=True, include_drawings=True, include_production_views=production)
    if geometry['issues']:
        raise ValueError(geometry['issues'][0])
    modules, unavailable = build_modules(scene, geometry, legacy_module_order=legacy_module_order,
                                         module_numbers=module_numbers)
    native_parts = (native_report or {}).get('panels',[])
    if native_parts:
        merge_native(modules,native_parts,match_positions=module_numbers is not None)
    if not any(module['parts'] for module in modules):
        raise ValueError('Детали для сборочного альбома ещё не подготовлены.')
    return DrawingSource(scene,geometry,modules,unavailable)


def render(name, scene, materials, *, version=None, order=None, native_report=None, templates=False,
           machining=False, prepared=None, allow_empty=False, legacy_module_order=False,
           include_native_drilling=False):
    fonts()
    source = prepared or prepare(scene,native_report,legacy_module_order=legacy_module_order)
    modules, unavailable = source.modules,source.unavailable
    native_parts = (native_report or {}).get('panels',[])
    name = client_title(name)
    reference = order or (f'Версия {version}' if version is not None else 'Проект')
    jobs = machining_jobs(modules)
    if templates:
        return render_templates(name,jobs,reference)
    groups=machining_groups(jobs)
    if machining and not groups and not allow_empty:
        raise ValueError('В проекте нет деталей с вырезами, пазами или другими выборками.')
    cover=int(not machining)
    index_size=12
    index_pages=max(int(machining),(len(groups)+index_size-1)//index_size)
    next_page=1+cover+index_pages
    sheets = []
    machining_index=[]
    for group in groups:
        ops=group[0]['operations']
        spans=[ops[i:i+3] for i in range(0,len(ops),3)] or [[]]
        sheets.extend(('part',None,(group,span),i) for i,span in enumerate(spans))
        machining_index.append((group,next_page,next_page+len(spans)-1))
        next_page+=len(spans)
    if not machining:
        for module in modules:
            for index in range(0, len(module['parts']), 13):
                sheets.append(('assembly', module, module['parts'][index:index+13], index))
    if not machining or include_native_drilling:
        for part in native_parts:
            for index in range(0,len(part['holes']),10):
                sheets.append(('drill',None,(part,part['holes'][index:index+10]),index))

    out = BytesIO()
    c = Canvas(out, pagesize=(W, H), pageCompression=1)
    c.setTitle('Martin Forest | '+('Карта обработок' if machining else 'Сборочный альбом')+' | '+name)
    c.setAuthor('Martin Forest')
    page_count = len(sheets)+cover+index_pages

    def page(page_number, title, caption=None):
        if caption:
            paragraph(c,'MARTIN FOREST',32,H-21,208,11,True,MARK)
            c.setFillColor(INK)
            c.setFont('SalesBold',10)
            c.drawRightString(W-32,H-29,name[:100])
            paragraph(c,title if len(title)<=110 else title[:107].rstrip()+'…',32,H-46,W-64,21,True)
            paragraph(c,caption,32,H-79,W-64,10,color=MUTED)
            c.setStrokeColor(MARK)
            c.setLineWidth(.55)
            c.line(32,H-103,W-32,H-103)
            c.setStrokeColor(INK)
            c.line(32,43,W-32,43)
            paragraph(c,f'{reference}  |  Размеры в мм  |  Работать по размерам',32,36,W-200,8,color=MUTED)
            c.setFillColor(MUTED)
            c.setFont('Sales',8)
            c.drawRightString(W-32,26,f'A3 / Лист {page_number} из {page_count}')
            return
        paragraph(c,'MARTIN FOREST',40,H-29,240,14,True)
        paragraph(c,title,40,H-66,W-80,22,True)
        c.setStrokeColor(RULE)
        c.line(40,55,W-40,55)
        stamp = f'{name}   ·   {reference}'
        paragraph(c,stamp,40,44,W-174,9,color=MUTED)
        c.setFont('Sales',10)
        c.drawRightString(W-40,33,f'{page_number} / {page_count}')

    if cover:
        page(1,'Сборка и обработка деталей')
        y = H-117
        y -= paragraph(c, 'Маркировка M1, M2 совпадает с порядком модулей проекта. Размеры указаны в миллиметрах.',40,y,W-80,12) + 10
        status = 'Листы присадки появятся в альбоме заказа после импорта модели в БАЗИС.'
        if native_parts:
            status = ('Источник карт присадки — импортированная модель БАЗИС. '
                      f'Проверено панелей {len(native_parts)}, отверстий {sum(len(p["holes"]) for p in native_parts)}. '
                      'Начальная буква «П» отмечает позиции схемы проекта.')
        elif any(item.get('blank_lamination')=='glued_18_18' for item in scene.get('items', ())):
            status = 'Для деталей со склейкой ЛДСП 18 + 18 мм используйте деталировку Excel.'
        y -= paragraph(c,status,40,y,W-80,11,color=MUTED)+20
        if machining_index:
            y -= paragraph(c,'Карта обработок начинается с листа 2. Размеры на листах A3 указаны в миллиметрах.',
                           40,y,W-80,11,True)+18
        columns = (W-100)/3
        for index,module in enumerate(modules[:60]):
            col, row = divmod(index,20)
            caption = f'{module["mark"]}   {module["name"]}   ·   {len(module["parts"])} дет.'
            paragraph(c,caption,40+col*columns,y-25*row,columns-14,10,index<1)
        if len(modules)>60:
            paragraph(c,'Остальные модули обозначены на своих листах.',40,115,W-80,10,color=MUTED)
        if unavailable:
            paragraph(c,'Проверьте исходные детали для модулей '+', '.join(dict.fromkeys(x.split(' · ')[0] for x in unavailable))+
                      '. Их деталировка отсутствует в проекте.',40,93,W-80,10,True)
        c.showPage()

    for index in range(index_pages):
        offset=index*index_size
        page(1+cover+index,'Карта обработок и правила разметки',
             'Контуры вырезов, сечения и размеры для обработки деталей')
        y=H-119
        if not machining_index:
            paragraph(c,'Назначенные фигурные обработки · 0',40,y,W-80,13,True)
            c.showPage()
            continue
        c.setFillColor(MARK)
        c.rect(32,y-17,W-64,23,stroke=0,fill=1)
        for label,x,w in [('Лист',40,64),('Позиции',116,231),('Деталь',364,291),('Обработка',675,W-715)]:
            paragraph(c,label,x,y,w,10,True,HexColor('#ffffff'))
        y-=24
        for group,begin,end in machining_index[offset:offset+index_size]:
            titles=dict.fromkeys(through_title(op) if 'outline' in op else op['label'] for op in group[0]['operations'])
            hands={job['shape'].get('hand') for job in group}
            panel_name='Левая и правая боковины' if {'left','right'}<=hands else group[0]['part']['name']
            rows=[(str(begin) if begin==end else f'{begin}–{end}',40,64),
                  (', '.join(job['part']['mark'] for job in group),116,231),
                  (panel_name,364,291),(', '.join(titles) or 'Фигурный контур',675,W-715)]
            height=max(paragraph(c,label,x,y,w,10) for label,x,w in rows)
            y-=max(height+8,26)
            c.setStrokeColor(RULE)
            c.line(32,y+4,W-32,y+4)
        if y>240:
            y-=32
            y-=paragraph(c,'Порядок разметки',40,y,310,13,True)+10
            for step in ('Найдите позицию детали на листе и на бирке.',
                         'Определите пласть и торец по подписям. Переносите размеры от указанного торца.',
                         'Штриховка в увеличенном узле показывает удаляемый материал. Пунктир показывает выборку на обратной пласти.'):
                y-=paragraph(c,step,40,y,W-80,11)+6
        c.showPage()

    for index,(kind,module,contents,start) in enumerate(sheets,1+cover+index_pages):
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
                if part.get('backing_variant'):
                    material += ' + '+material_name(materials,str(part['backing_variant']))+' · 18 + 18 мм'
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
            group,selected=contents
            caption=f'{len(group)} шт.  ·  Габарит {part_size(group[0])}'
            if any(job['shape'].get('hand') for job in group):
                caption+='  ·  Вид на внутренние пласти'
            page(index,detail_title(group)+(' · продолжение' if start else ''),caption)
            draw_sheet(c,group,selected,materials,material_name)
        else:
            part,holes=contents
            page(index,f'{part["mark"]}   {part["name"]} · присадка БАЗИС')
            thickness=part['size'][2]
            draw_drilling_panel(c,part,holes,start)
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
