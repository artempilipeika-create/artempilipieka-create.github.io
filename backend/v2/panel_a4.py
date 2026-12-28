"""Print one saved panel. Geometry and point coordinates stay in their own frames."""
from io import BytesIO
from math import isclose

from reportlab.lib.pagesizes import A4, landscape

from .assembly_documents import (EDGE_LABELS, draw_drilling_panel, drill_heading, machining_jobs,
                                 panel_span, prepare)
from .localized_pdf import Canvas
from .manual_assembly_data import entry_face
from .sales_album import fonts, material_name
from .workshop_pdf import (CUT, H, INK, MARK, MUTED, W, draw_sheet, number, paragraph,
                           part_size, workpiece_view)


def edge_label(part, item):
    code = part.get('edge_code') or ''
    labels = EDGE_LABELS.get((part.get('drawing') or {}).get('axis'))
    if len(code) != 4 or set(code)-set('01') or not labels:
        return 'Кромление по спецификации, уточнить в цехе'
    if '1' not in code:
        return 'Без кромки · 0000'
    width = number(item.get('blank_edge_thickness_mm') or 1) if item.get('module_type') == 'blank' else 'по спецификации'
    edges = [labels[i].lower() for i, flag in zip((1, 0, 2, 3), code) if flag == '1']
    return 'ПВХ '+width+(' мм' if width[0].isdigit() else '')+' · '+code+' · '+', '.join(edges)


def native_for(part, report, shape):
    # No association by title or dimensions alone. Never draw reference marks as drill axes.
    candidates = [p for p in (report or {}).get('panels', [])
                  if p.get('mark') == part['mark'] and p.get('item') and p['item'] == part['id']]
    if len(candidates) != 1:
        return None
    physical = candidates[0]
    if len(physical['size']) != 3 or not all(isclose(a, b, abs_tol=.01) for a, b in zip(
            physical['size'], (shape['width'], shape['length'], part['thickness']))):
        return None
    return physical


def job_for(module, part):
    jobs = machining_jobs([{'parts': [part]}])
    if jobs:
        return jobs[0]
    width, length = panel_span(part)
    axis = (part.get('drawing') or {}).get('axis')
    return {'module': module, 'part': part, 'shape': dict(width=width, length=length, axis=axis),
            'operations': []}


def render(name, scene, materials, version, *, item_id='', mark='', native_report=None,
           legacy_module_order=False):
    if not item_id and not mark:
        raise ValueError('Выберите деталь или введите позицию из сборочного чертежа.')
    source = prepare(scene, legacy_module_order=legacy_module_order)
    matches = [(m, p) for m in source.modules for p in m['parts']
               if (not item_id or p.get('source_item_id') == item_id)
               and (not mark or p['mark'] == mark.strip().upper().replace('М', 'M'))]
    if not matches or (mark and len(matches) != 1):
        raise ValueError('Позиция не найдена в этой редакции. Сверьте номер на сборочном чертеже.')
    fonts()
    buf = BytesIO()
    canvas = Canvas(buf, pagesize=landscape(A4))
    canvas.setTitle('Martin Forest · Деталь А4 · '+name)
    items = {it['item_id']: it for it in scene['items']}

    def start(part, topic):
        canvas.scale(landscape(A4)[0]/W, landscape(A4)[1]/H)
        canvas.setFillColor(MARK)
        canvas.rect(32, H-42, W-64, 3, stroke=0, fill=1)
        paragraph(canvas, part['mark']+'   '+part['name'][:75], 32, H-53, W-278, 19, True)
        paragraph(canvas, topic, W-235, H-54, 206, 16, True, MARK)
        paragraph(canvas, 'Martin Forest   /   '+name[:58]+'   /   Версия '+str(version),
                  32, 39, 622, 12, True, MUTED)
        paragraph(canvas, 'А4   /   Размеры в мм   /   Без масштаба   /   Лист '+str(canvas.getPageNumber()),
                  W-385, 39, 355, 12, True, MUTED)

    for module, part in matches:
        item = items.get(part.get('source_item_id'), {})
        job = job_for(module, part)
        shape = job['shape']
        physical = native_for(part, native_report, shape)
        raw = physical.get('holes') or [] if physical else []
        holes = [hole for hole in raw if entry_face(hole, physical['size'])
                 and hole['diameter'] > 0 and hole['depth'] > 0]
        if not holes:
            warning = 'Нет подтверждённой карты присадки. По этому виду не сверлить.'
        elif len(holes) < len(raw):
            warning = 'Неполная карта. Сверить с БАЗИС до сверления.'
        else:
            warning = 'Карта присадки на отдельном листе в локальных осях БАЗИС.'
        start(part, 'Вид на пласть')
        workpiece_view(canvas, job, 32, 89, 675, H-205, show_levels=True)
        material = part.get('materialName') or material_name(materials, str(part.get('variant') or ''))
        texts = [('Готовый размер', part_size(job)), ('Материал', material or 'Уточнить по спецификации'),
                 ('Торцы', edge_label(part, item)),
                 ('Обработка', 'Операций по чертежу · '+str(len(job['operations']))+
                  ('. Сечения на следующих листах.' if job['operations'] else '. Сверить с моделью.'))]
        y = H-117
        for caption, value in texts:
            paragraph(canvas, caption, 745, y, W-780, 13, True, MARK)
            y -= 23
            y -= paragraph(canvas, str(value)[:130], 745, y, W-780, 15, True)+19
        paragraph(canvas, warning, 745, y, W-780, 14, True, CUT)
        canvas.showPage()
        for i in range(0, len(job['operations']), 2):
            start(part, 'Узлы обработки')
            draw_sheet(canvas, [job], job['operations'][i:i+2], materials, material_name)
            canvas.showPage()
        for i in range(0, len(holes), 9):
            start(part, 'Присадка БАЗИС')
            selected = holes[i:i+9]
            draw_drilling_panel(canvas, physical, selected, i)
            paragraph(canvas, 'XYZ от нуля панели БАЗИС · Ø × глубина', 655, H-115, 498, 16, True, MARK)
            y = H-165
            for index, hole in enumerate(selected, i+1):
                paragraph(canvas, f"{index}.   Ø{number(hole['diameter'])} × {number(hole['depth'])} мм · "
                          +drill_heading(hole), 655, y, 498, 14, True)
                values = '    '.join(k.upper()+' '+number(hole[k]) for k in 'xyz')
                paragraph(canvas, values, 655, y-24, 498, 13, False, MUTED)
                y -= 60
            paragraph(canvas, 'Проверьте начало координат и ориентацию детали в модели БАЗИС.',
                      32, 81, W-64, 13, True, CUT)
            canvas.showPage()
    canvas.save()
    return buf.getvalue()


def response(name, scene, materials, version, **context):
    from fastapi import Response
    from .security import error
    try:
        data = render(name, scene, materials, version, **context)
    except ValueError as exc:
        error(422, str(exc))
    return Response(data, media_type='application/pdf', headers={
        'Content-Disposition': 'attachment; filename=Martin_Forest_Panel_A4.pdf',
        'Cache-Control': 'private, no-store'})
