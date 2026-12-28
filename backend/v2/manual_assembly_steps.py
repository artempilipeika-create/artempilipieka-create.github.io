"""Additional A4 instructions based solely on the saved production solids."""
from collections import defaultdict
from math import hypot

from reportlab.lib.units import mm

from .manual_assembly_views import Page, BLUE, INK, LINE, MUTED, ORANGE, PALE, TEAL, WHITE, PURPLE
from .production_drawing_assembly import centered_explosion
from .production_drawing_layout import fitted, project_iso, project_solids, projection_bounds
from .workshop_pdf import number
from .customer_hardware import module_rows

# The sequence is guidance. Do not infer drill depths, fixtures or purchased quantities from solids.
TITLES = {
    'mount': ('Монтажная деталь у стены', 'Сверьте положение с развёрткой и точками замера. Основание, места и тип крепления уточнить до установки.'),
    'case': ('Корпус', 'Сопоставьте стойки, дно и крышу. Сверьте диагонали и посадку на опоры.'),
    'back': ('Задние стенки и рёбра', 'Сверьте пазы, четверти и стыки. Проверьте прямоугольность корпуса.'),
    'inside': ('Перегородки и полки', 'Проверьте высоты от низа стойки и сторону каждой выборки.'),
    'pad': ('Проставки и направляющие', 'Проверьте сторону петель и оси направляющих по картам крепежа.'),
    'drawer': ('Шуфляды', 'Сверьте детали каждого короба, установите дно и проверьте ход.'),
    'face': ('Фасады и петли', 'Сопоставьте навеску, межфасадные зазоры и направление открывания.'),
    'top': ('Антресоль и закладные', 'Сверьте высоты, опорные плоскости и доступ к соединениям.'),
    'finish': ('Планки и цоколи', 'Сверьте примыкания, места стыков и припуск на подрезку.'),
    'counter': ('Столешницы', 'Проверьте свесы, стыки, отверстия и примыкания к стенам.'),
}
HARDWARE = (
    ('face', ('петл', 'ответная планка', 'газлифт', 'ручка', 'толкател')),
    ('pad', ('направляющ', 'салазк')),
    ('drawer', ('шуфля', 'ящик', 'короба', 'legrabox', 'metabox', 'направляющ', 'салазк', 'tandem', 'movento')),
    ('inside', ('полкодерж', 'штанг', 'держатель полки')),
    ('finish', ('цокол', 'клипс')),
    ('case', ('шкант', 'стяжк', 'конфирмат', 'эксцентрик', 'опора', 'gola', 'крепление для кухонной')),
)


def stage(solid):
    if solid.part.get('installation'):
        return 'mount'
    key = str(solid.part.get('id') or '').split(':')[-1].lower()
    name = solid.part.get('name', '').lower()
    if 'spacer' in key or 'проставк' in name:
        return 'pad'
    if solid.drawer is not None or solid.kind == 'drawer' or key.startswith('drawer-'):
        return 'drawer'
    if key.startswith(('loft-', 'mezz-', 'mezzanine-', 'trim-cap-')) or 'закладн' in name:
        return 'top'
    if solid.kind == 'plinth' or key.startswith(('trim-', 'plinth', 'filler')):
        return 'finish'
    if solid.kind == 'counter':
        return 'counter'
    if solid.kind == 'front':
        return 'face'
    if solid.kind == 'back':
        return 'back'
    if solid.kind == 'shelf' or 'divider' in key or 'shelf-' in key or 'полка' in name:
        return 'inside'
    return 'case'


def families(module, available):
    result = defaultdict(list)
    for position, title, amount in module.hardware:
        key = next((k for k, words in HARDWARE if k in available and
                    any(w in title.lower() for w in words)), None)
        if key:
            result[key].append((position, title, amount))
    return result


def sheet(page, mark, title, name, reference, note):
    from .manual_assembly import header
    header(page, mark, title, name+'   /   '+reference, 'Ручная сборка · А4')
    page.line(9, 190, 288, 190, INK, .28)
    page.text(9, 195, note, 3.18, True, INK, limit=279)
    page.text(9, 201, ('Привязки приведены для сверки по замеру. Перед монтажом проверьте стены, коммуникации и точки крепления.' if mark=='МОНТАЖ' else
              'Схема для сверки. Стрелки показывают положение деталей в сборке. Сверлить только по подтверждённой карте присадки.'),
              2.85, False, ORANGE, limit=277)


def arrow(page, start, end):
    x, y = start
    u, v = end
    length = hypot(u-x, v-y)
    if length < 2:
        return
    a, b = (u-x)/length, (v-y)/length
    t = min(2.5, length*.6)
    page.line(x, y, u, v, ORANGE, .46)
    page.poly([(u, v), (u-t*a+.84*b, v-t*b-.84*a), (u-t*a-.84*b, v-t*b+.84*a)], ORANGE, ORANGE)


def illustration(page, view, fixed, moving, shifts):
    project = lambda p: project_iso(view.frame.local(p))
    targets = [shifts[id(s)] for s in moving]
    placed = [*fixed, *targets, *moving]
    point, _ = fitted(projection_bounds(placed, project), (28*mm, 31*mm, 112*mm, 137*mm))
    def xy(solid):
        x, y = point(project(solid.center))
        return x/mm, page.h-y/mm
    project_solids(page.c, fixed, project, point, uniform='#DFE8ED')
    project_solids(page.c, targets, project, point, uniform='#79BFAD')
    lanes = ([], [])
    for src, dst in zip(targets, moving):
        x, y = xy(src)
        arrow(page, (x, y), xy(dst))
        lanes[int(x>84)].append((y, x, dst.part['mark']))
    for lane, entries in enumerate(lanes):
        px = 149 if lane else 18
        last = 38
        for i, (y, x, tag) in enumerate(sorted(entries)):
            cy = max(last, min(y, 179-8*(len(entries)-i-1)))
            page.line(px, cy, x, y, PURPLE, .17)
            page.dot(x,y,.49,PURPLE,PURPLE)
            page.rect(px-9.5, cy-2.7, 19, 5.4, WHITE, PURPLE)
            page.text(px, cy, tag, 2.9, True, PURPLE, 'center', 18)
            last = cy+8


def step_fasteners(module, selected):
    """Only show a per-step quantity for a uniquely matched source panel.

    A native module may generate several dozen solids under a single item_id.
    Its BOM must never be multiplied by the number of panels or drawer groups.
    """
    parts = module.view.data['parts']
    owners = defaultdict(list)
    for p in parts:
        if p.get('source_item_id'):
            owners[p['source_item_id']].append(p['mark'])
    matched = {s.part['id'] for s in selected if s.part.get('id')
               and s.part.get('source_item_id') == s.part['id']
               and owners[s.part['id']] == [s.part['mark']]}
    if not matched:
        return []
    rows = module_rows(module.view.data['items'], source_ids=matched)
    assigned = []
    for row in rows:
        name = row['name'] + (' · '+row['article'] if row.get('article') else '')
        pos = [p for p, label, _ in module.hardware if label == name]
        assigned.append((pos[0] if len(pos)==1 else '—', name, row['installed']))
    return assigned


def fastener_continuation(canvas, module, label, title, reference, rows, *, explicit=False):
    for start in range(6, len(rows), 17):
        page = Page(canvas, wide=True)
        sheet(page, module.mark, label+' · крепёж', title+' · '+module.name, reference,
              'Номер по ведомости модуля. Количество назначено в проекте на весь шаг.' if explicit else
              'Номер фурнитуры приведён по ведомости модуля. Количество относится к деталям предыдущего разнесённого вида.')
        page.link(9,6,279,15,'mod-'+module.mark)
        for x, name in [(10,'№'), (33,'Фурнитура и крепёж по деталям шага'), (246,'Количество')]:
            page.text(x, 29, name, 3.65, True, TEAL)
        for i, (pos, desc, qty) in enumerate(rows[start:start+17]):
            y = 39+i*8.7
            if not i%2:
                page.rect(9, y-5.3, 279, 8.6, PALE)
            page.text(10,y,pos,3.2,True,MUTED,limit=20)
            page.text(33,y,desc,3.3,True,INK,limit=210)
            page.text(246,y,qty,3.3,True,INK,limit=40)
        canvas.showPage()


def ordered_steps(solids):
    by_key = defaultdict(list)
    for solid in solids:
        by_key[stage(solid)].append(solid)
    order = []
    for key in TITLES:
        if key == 'drawer' and by_key.get(key):
            boxes = defaultdict(list)
            for solid in by_key[key]:
                boxes[solid.drawer].append(solid)
            for n, parts in enumerate(boxes.values(), 1):
                order.append((key, parts, ' · группа '+str(n) if len(boxes)>1 else ''))
        elif by_key.get(key):
            order.append((key, by_key[key], ''))
    return order


def build_pages(canvas, module, title, reference):
    from .assembly_distribution import saved_for, distribution_pages
    view = module.view
    solids = [s for s in view.solids if s.part.get('mark')]
    if not solids:
        return
    shifts = {id(s): p for s, p in zip(solids, centered_explosion(solids, view))}
    order = ordered_steps(solids)
    hardware = families(module, {key for key,_,_ in order})
    allocation = saved_for(module,order)
    if allocation:
        distribution_pages(canvas,module,title,reference,allocation)
    fixed = []
    for step, (key, chosen, suffix) in enumerate(order, 1):
        caption, note = TITLES[key]
        for start in range(0, len(chosen), 9):
            page = Page(canvas, wide=True)
            selected = chosen[start:start+9]
            label = f'Шаг {step} из {len(order)} · '+caption+suffix
            if start:
                label += ' · продолжение'
            sheet(page, module.mark, label, title+' · '+module.name, reference, note)
            page.link(9,6,279,15,'mod-'+module.mark)
            if not start:
                target='step-'+module.mark+'-'+str(step)
                canvas.bookmarkPage(target)
                canvas.addOutlineEntry(module.mark+' · '+label,target)
            page.text(9, 29, 'Разнесённый вид', 3.9, True)
            page.text(158, 29, 'Цветом выделен текущий шаг', 2.9, True, TEAL, 'right')
            illustration(page, view, [*fixed,*chosen[:start]], selected, shifts)
            page.line(162, 26, 162, 185)
            page.text(167, 29, 'Позиции по сборочному листу', 3.9, True)
            for i, s in enumerate(selected):
                y = 36+i*9.7
                p = s.part
                if i%2 == 0:
                    page.rect(167, y-2, 121, 9.5, PALE)
                page.text(169, y+.6, p['mark'], 3, True, TEAL, limit=20)
                page.text(190, y+.6, p['name'], 3.15, True, INK, limit=95)
                dims = ' × '.join(number(p[k]) for k in ('length','width','thickness'))
                if trim:=p.get('site_trim'):
                    stock=number(p['length']+trim['length_mm'])+' × '+number(p['width']+trim['width_mm'])
                    dims='После подрезки '+dims+' · заготовка '+stock
                page.text(190, y+4.5, dims+' мм', 2.9, False, MUTED, limit=95)
            linked = step_fasteners(module, selected)
            explicit = bool(allocation and not allocation.get('stale') and step in allocation['by_step'])
            if explicit:
                linked = [] if start else allocation['by_step'][step]
            options = linked if explicit else linked or hardware.get(key, [])
            if not explicit and not linked and key=='drawer' and 'pad' in hardware:
                options = hardware['pad'] + options
            page.line(167, 126, 288, 126)
            page.text(167, 132, 'Крепёж по назначению в проекте' if explicit else
                      'Крепёж и фурнитура по деталям шага' if linked else
                      'Проверить по ведомости модуля', 3.55, True, TEAL)
            if options:
                for i, (pos, name, amount) in enumerate(options[:6]):
                    from .manual_assembly import wrap
                    y = 139+i*6.8
                    page.text(167, y, pos, 3, True, MUTED, limit=10)
                    lines=wrap(name,85,2.85,True)
                    page.text(178, y-(1.5 if len(lines)>1 else 0), lines[0], 2.85, True, INK, limit=85)
                    if len(lines)>1:
                        page.text(178,y+1.5,' '.join(lines[1:]),2.85,True,INK,limit=85)
                    page.text(288, y, str(amount), 3, True, INK, 'right', 23)
                legend = ('Остальные позиции шага на следующем листе.' if len(linked)>6 else
                          'Количество на весь шаг. Сверьте остаток по таблице распределения.' if explicit else
                          'Количество по деталям листа. Общий крепёж см. в ведомости модуля.' if linked else
                          'Количество на весь модуль. Полная ведомость на листе сборки.')
                page.text(167, 181, legend, 2.75, False, MUTED, limit=121)
            elif explicit:
                hint = ('См. первый лист этого шага.' if start else 'На шаг ничего не назначено. Сверьте остаток по таблице распределения.')
                page.text(167,141,hint,3,False,MUTED,limit=120)
            else:
                page.text(167, 141, 'Крепёж уточнить по спецификации и карте присадки.', 3, False, MUTED, limit=120)
            if allocation and allocation.get('stale'):
                page.text(167,185.6,'Распределение устарело. Сверьте ведомость заново.',2.85,True,ORANGE,limit=121)
            canvas.showPage()
            fastener_continuation(canvas, module, label, title, reference, linked, explicit=explicit)
        fixed.extend(chosen)


def machining_pages(canvas, module, title, reference, label):
    """Include actual shop views for contour cuts and stopped operations."""
    from .assembly_documents import machining_jobs
    from .workshop_pdf import W, H, draw_sheet
    for part in module.view.data['parts']:
        try:
            jobs = machining_jobs([{'parts': [part]}])
        except ValueError as exc:
            page = Page(canvas, wide=True)
            sheet(page, module.mark, 'Проверить обработку · '+part['mark'], title, reference,
                  'Чертёж этой детали не построен. Уточните размеры в анкете.')
            page.text(10,44,str(exc),4,True,ORANGE,limit=274)
            canvas.showPage()
            continue
        for job in jobs:
            ops = job['operations']
            if not (job['shape'].get('outline') or len(ops)>1 or
                    any('outline' in op or op.get('start') or op.get('end') for op in ops)):
                continue
            for start in range(0, max(1,len(ops)), 2):
                page = Page(canvas, wide=True)
                sheet(page, module.mark, 'Узлы обработки · '+part['mark']+(' · продолжение' if start else ''),
                      title+' · '+module.name, reference,
                      'Размеры в мм. Уточните пласть, ориентацию детали, радиусы и кромление в цехе. Для разметки используйте размеры.')
                canvas.saveState()
                # Keep the workshop diagram proportional and clear of the A4 footer.
                canvas.translate(8.91*mm, 6.3*mm)
                canvas.scale(.94*297*mm/W, .94*210*mm/H)
                draw_sheet(canvas, [job], ops[start:start+2], {}, lambda *_: label(part))
                canvas.restoreState()
                canvas.showPage()


def install_pages(canvas, title, reference, source, modules):
    boxes = []
    for m in modules:
        points = [p for s in m.view.solids for p in s.points]
        if points:
            box = tuple((min(a), max(a)) for a in zip(*points))
            boxes.append((m, box))
    room = source.scene.get('room') or {}
    measured = room.get('measurements') or {}
    detailed = bool(room.get('height') and (measured or room.get('features') or room.get('setup_complete')))
    if not boxes or (len(boxes)<2 and not detailed):
        return
    w, d = room.get('width'), room.get('depth')
    if not w or not d:
        return
    for start in range(0, len(boxes), 9):
        page = Page(canvas, wide=True)
        batch = boxes[start:start+9]
        sheet(page, 'МОНТАЖ', 'Положение изделий' + (' · продолжение' if start else ''), title, reference,
              'Отсчёт от левой и задней границ комнаты до крайних точек изделия. Замеры и отклонения стен сверить по развёрткам.')
        scale = min(141/w, 123/d)
        x, z = 84-w*scale/2, 106-d*scale/2
        page.rect(x, z, w*scale, d*scale, WHITE, MUTED)
        page.dim(x, z-6, x+w*scale, z-6, number(w))
        page.dim(x-6, z, x-6, z+d*scale, number(d))
        page.text(9, 28, 'Габаритный план сверху · мм', 3.5, True)
        page.text(163, 28, 'Привязки и высоты от пола · мм', 3.6, True)
        for m, ((a, b), _, (u, v)) in boxes:
            page.rect(x+(w/2+a)*scale, z+(d/2+u)*scale, (b-a)*scale, (v-u)*scale, PALE, LINE)
        for i, (m, ((a, b), (lo, hi), (u, v))) in enumerate(batch):
            y = 38+16*i
            col = (TEAL, BLUE, ORANGE)[i%3]
            left, top = x+(w/2+a)*scale, z+(d/2+u)*scale
            right, bottom = x+(w/2+b)*scale, z+(d/2+v)*scale
            for p, q in [((left,top),(right,top)),((right,top),(right,bottom)),((right,bottom),(left,bottom)),((left,bottom),(left,top))]:
                page.line(*p, *q, col, .46)
            # Stacked boxes share a footprint. Their numbered leaders use separate lanes.
            px, py = 152, y+3
            page.line((left+right)/2,(top+bottom)/2,px,py,col,.19)
            page.rect(px-8, py-2.8, 16, 5.6, col)
            page.text(px, py, m.mark, 3.1, True, WHITE, 'center', 15)
            page.text(163, y, m.mark+' · '+m.name, 3.35, True, col, limit=125)
            page.text(163, y+5, f'Слева {number(w/2+a)}   ·   Сзади {number(d/2+u)}   ·   Низ {number(lo)}   ·   Верх {number(hi)}',
                      2.95, False, INK, limit=125)
            tags = [s.part['mark'] for s in m.view.solids if stage(s) in ('top', 'finish') and s.part.get('mark')]
            if tags:
                page.text(163, y+9.4, 'Планки и цоколи · '+', '.join(tags), 2.8, True, MUTED, limit=124)
        if detailed:
            from .installation_elevations import plan_lines
            plan_lines(page, room, x, z, scale)
        canvas.showPage()
    if detailed:
        from .installation_elevations import pages
        pages(canvas, title, reference, source, boxes)
