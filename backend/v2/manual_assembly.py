"""Independent Martin Forest manual assembly PDF for a saved revision. No paid render."""
from dataclasses import replace
from io import BytesIO
from itertools import accumulate

from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader

from .localized_pdf import Canvas
from .manual_assembly_data import Module, size_text
from .manual_assembly_lighting import lighting_pages
from .manual_assembly_views import (
    BLUE, COLORS, INK, LINE, MUTED, ORANGE, PALE, PURPLE, TEAL, WHITE,
    Page, module_views, projection, transparent, width,
)
from .production_drawing_layout import project_iso
from .production_drawing_overview import illustration
from .wardrobe_lighting_kit import project_lighting_kits
from .workshop_pdf import number


PARTS = (16, 43, 26, 10, 7, 11, 6)
PART_HEAD = ('Поз.', 'Наименование', 'Д × Ш, мм', 'Тол.', 'Шт.', 'Кром.', 'Уз.')
HARDWARE = (7, 47, 16)
FONT = 2.75
LEAD = 3.1


def wrap(text, span, size=FONT, bold=False):
    """Wrap without discarding identifiers or long unbroken article numbers."""
    line = ''
    result = []
    for word in str(text).split():
        combined = (line+' '+word).lstrip()
        if line and width(combined, size, bold) > span:
            result.append(line)
            line = ''
        while width(word, size, bold) > span:
            length = min(len(word), int(span/size*2))
            while length > 1 and width(word[:length], size, bold) > span:
                length -= 1
            if length < 1:
                length = 1
            result.append(word[:length])
            word = word[length:]
        line = (line+' '+word).strip()
    if line or not result:
        result.append(line)
    return result


def rows_for(rows, spans):
    result = []
    for row in rows:
        cells = [wrap(text, span-1.6, FONT, i == 0) for i, (text, span) in enumerate(zip(row, spans))]
        result.append((1.1 + LEAD * max(map(len, cells)), cells))
    return result


def take(rows, space):
    used = 0
    count = 0
    for height, _ in rows:
        if height+used > space:
            break
        used += height
        count += 1
    selected = rows[:count]
    del rows[:count]
    return selected, used


def table(page, x, top, title, labels, spans, rows, color=INK):
    page.text(x, top+3, title, 3.65, True, color)
    y = top+6
    span = sum(spans)
    page.rect(x, y, span, 5, color)
    px = x
    for label, w in zip(labels, spans):
        page.text(px+w/2, y+2.5, label, 2.6, True, WHITE, 'center', w-1)
        px += w
    y += 5
    for i, (height, row) in enumerate(rows):
        if i % 2 == 0:
            page.rect(x, y, span, height, PALE)
        px = x
        for j, (lines, w) in enumerate(zip(row, spans)):
            if j:
                page.line(px, y, px, y+height, LINE, .085)
            align = 'left' if j == 1 else 'center'
            fill = PURPLE if not j and spans == PARTS else INK
            if j == 6:
                fill = COLORS.get(lines[0][:1], MUTED)
            for k, line in enumerate(lines):
                page.text(px+(.9 if j == 1 else w/2), y+height/2+(k-(len(lines)-1)/2)*LEAD,
                          line, FONT, not j, fill, align, w-1.2)
            px += w
        y += height
    page.line(x, y, x+span, y)


def header(page, tag, heading, subhead, caption, back=None):
    span = max(14, width(tag, 4.1, True)+4)
    page.rect(9, 6.4, span, 7.5, INK)
    page.text(9+span/2, 10.1, tag, 4.1, True, WHITE, 'center')
    page.text(12+span, 10.1, heading, 5.45, True, INK, 'left', page.w-span-66)
    page.text(page.w-9, 10.1, 'НА СОГЛАСОВАНИЕ', 3.15, True, ORANGE, 'right', 41)
    page.text(9, 17.8, subhead, 3.05, False, MUTED, limit=page.w-64)
    page.text(page.w-9, 17.8, caption, 2.95, True, MUTED, 'right', 44)
    page.line(9, 21.3, page.w-9, 21.3, INK, .42)
    if back:
        page.link(9, 6, page.w-18, 15, back)


def detail_rows(module):
    result = []
    for key, text, params in module.details:
        section = params and key in ('П', 'Ч', 'З')
        lines = wrap(text, 64 if section else 85, 2.8)
        result.append((max(12 if section else 5, 1.65+3.3*len(lines)), (key, lines, params)))
    return result


def section_sample(page, x, y, op, color):
    """Enlarged cross-section. The table carries the exact sizes and datum."""
    page.rect(x, y-3.5, 16, 7, PALE, INK)
    if op['kind'] == 'miter':
        page.poly([(x, y-3.5), (x+5, y-3.5), (x, y+2)], '#ffe5ce', color)
        page.text(x+10.2, y, '45°', 2.6, True, color, 'center')
        return
    offset = 0 if not op.get('offset') else 3
    page.rect(x+offset, y-3.5, 4, 3.9, '#e1f3eb' if color == TEAL else '#ffe5ce', color)
    for i in range(1, 4):
        page.line(x+offset, y-3.5+i, x+offset+i, y-3.5, color)
    page.text(x+11.5, y, number(op['depth']), 2.5, True, color, 'center', 7)


def detail_panel(page, top, chunks):
    page.line(9, top, 201, top, INK, .34)
    page.text(9, top+3.4, 'Разметка и обработка', 3.5, True)
    page.text(201, top+3.4, 'У · уровень   О · ось   Y от низа боковины   X от переда   Ø × глубина, мм',
              2.7, False, BLUE, 'right')
    for i, rows in enumerate(chunks):
        x, y = 9+97*i, top+6.6
        for j, (height, (key, lines, params)) in enumerate(rows):
            color = COLORS[key]
            if j % 2 == 0:
                page.rect(x, y, 95, height, PALE)
            page.rect(x+.6, y+height/2-2, 4, 4, color)
            page.text(x+2.6, y+height/2, key, 2.7, True, WHITE, 'center')
            for k, line in enumerate(lines):
                page.text(x+6, y+height/2+(k-(len(lines)-1)/2)*3.3, line, 2.8, False,
                          ORANGE if key == '?' else INK)
            if params and key in ('П', 'Ч', 'З'):
                section_sample(page, x+76, y+height/2, params, color)
            y += height


def module_pages(c, module, title, reference, has_native, multiple, missing):
    parts = rows_for(module.spec, PARTS)
    hardware = rows_for(module.hardware, HARDWARE)
    details = detail_rows(module)
    size = module.view.data.get('size')
    size_label = 'Ш × В × Г  '+size_text(size)+' мм' if size else 'По размерам деталей'
    source = 'Проект + БАЗИС' if has_native else 'Проект'
    suffix = f'{title}   /   {reference}   /   {size_label}'
    page_no = 0
    while not page_no or parts or hardware or details:
        page = Page(c)
        page_no += 1
        key = 'mod-'+module.mark
        if page_no == 1:
            c.bookmarkPage(key)
            c.addOutlineEntry(module.mark+' · '+module.name, key)
        continuation = f' · продолжение {page_no}' if page_no > 1 else ''
        header(page, module.mark, module.name+continuation, suffix,
               source+'  /  А4  /  мм', 'overview' if multiple else None)
        first = page_no == 1
        before = len(parts)+len(hardware)+len(details)
        chunks = []
        detail_height = 0
        if details:
            total = sum(h for h, _ in details)
            table_need = max(sum(h for h, _ in parts), sum(h for h, _ in hardware))
            balanced = min(max(v, total-v) for v in accumulate(h for h, _ in details))
            limit = min(max(37, 135-table_need) if first else 225, balanced+.01)
            for _ in range(2):
                block, height = take(details, limit)
                chunks.append(block)
                detail_height = max(detail_height, height)
            detail_height = detail_height+9 if detail_height else 0
        tables = bool(parts or hardware)
        table_height = 0
        if tables:
            space = 278-(104 if first else 23)-detail_height-12
            left, a = take(parts, space)
            right, b = take(hardware, space)
            table_height = max(a, b)+12 if a or b else 0
        if before and before == len(parts)+len(hardware)+len(details) and not first:
            raise ValueError(f'Проверьте длину данных в спецификации {module.mark}.')
        table_top = 278-table_height
        detail_top = table_top-detail_height
        if first:
            module_views(page, module, 24, detail_top-26)
        else:
            detail_top = 24
            table_top = detail_top+detail_height
        if detail_height:
            detail_panel(page, detail_top, chunks)
        if table_height:
            page.line(9, table_top, 201, table_top, INK, .34)
            if left:
                table(page, 9, table_top, 'Спецификация деталей и профилей', PART_HEAD, PARTS, left)
            if right:
                table(page, 131, table_top, 'Крепёж и фурнитура', ('№', 'Наименование и артикул', 'Кол-во'),
                      HARDWARE, right, MUTED)
            elif first and not module.hardware:
                page.text(131, table_top+3, 'Крепёж и фурнитура', 3.55, True, MUTED)
                page.text(131, table_top+9, 'Данные не указаны. Уточнить.', 2.85, False, ORANGE)
        page.line(9, 280, 201, 280, INK, .35)
        page.text(9, 283.1, 'Кромка · L по длине, W по ширине, 1 в коде — оклеено.  П паз · Ч четверть · В вырез · З запил · ? уточнить.',
                  2.7, False, MUTED, limit=189)
        if missing:
            warning = 'Часть геометрии недоступна · '+', '.join(missing)+'. Сверить до сборки.'
        elif not has_native:
            warning = 'Нет карты присадки БАЗИС. По уровням деталей не сверлить. Уточнить оси, диаметр и глубину.'
        elif module.points and not any(k == '?' for k, _, _ in module.details):
            warning = 'Оси по карте БАЗИС. Позиции с префиксом П взяты из проекта. До сверления сверить привязку фурнитуры.'
        else:
            warning = 'Точки «?» даны в локальных координатах БАЗИС. До сверления уточнить привязку и сторону входа.'
        page.text(9, 288, warning, 2.8, True, ORANGE, limit=165)
        page.text(201, 288, f'Лист {c.getPageNumber()}'+(' · далее' if parts or hardware or details else ''),
                  2.75, True, MUTED, 'right')
        c.showPage()


def bounds(module, reference):
    pieces = module.pieces+module.fixtures
    if not pieces:
        return None
    axes = list(zip(*(reference.turn(p, True) for item in pieces for p in item.solid.points)))
    return tuple((min(a), max(a)) for a in axes)


def top_plans(page, modules, extents):
    for i, title in enumerate(('Нижние шкафы и пеналы', 'Верхние шкафы')):
        top = 26+77*i
        page.text(205, top+2, title, 3.75, True)
        page.text(288, top+2, 'СВЕРХУ', 2.7, True, MUTED, 'right')
        chosen = [m for m in modules if m.mark in extents and m.view.tier != 'shared' and
                  (m.view.tier == 'upper') == bool(i)]
        if not chosen:
            page.text(205, top+14, 'В этом ярусе нет модулей', 3.1, False, MUTED)
            continue
        xmin = min(extents[m.mark][0][0] for m in chosen)
        xmax = max(extents[m.mark][0][1] for m in chosen)
        zmin = min(extents[m.mark][2][0] for m in chosen)
        zmax = max(extents[m.mark][2][1] for m in chosen)
        w, d = xmax-xmin, zmax-zmin
        scale = min(73/max(w, 1), 54/max(d, 1))
        left, y = 214, top+14
        page.dim(left, y-4, left+w*scale, y-4, w)
        page.dim(left-4, y, left-4, y+d*scale, d)
        for m in chosen:
            (x0, x1), _, (z0, z1) = extents[m.mark]
            x, z = left+(x0-xmin)*scale, y+(z0-zmin)*scale
            sw, sd = (x1-x0)*scale, (z1-z0)*scale
            page.rect(x, z, sw, sd, '#d7e9f2' if not i else '#d3efec', INK)
            if min(sw, sd) > 4:
                page.text(x+sw/2, z+sd/2, m.mark, 3, True, INK, 'center', sw-.7)
                if min(sw, sd) > 12:
                    page.text(x+sw/2, z+sd/2+4, number(x1-x0), 2.7, False, BLUE, 'center', sw-1)
            page.link(x, z, sw, sd, 'mod-'+m.mark)
        page.line(205, top+73, 288, top+73)


def swatches(page, modules, finishes, labels):
    known = {}
    for module in modules:
        for p in module.pieces:
            variant = str(p.solid.part.get('variant') or '')
            name = labels(p.solid.part)
            if name not in known:
                known[name] = finishes(variant)
    for i, (label, finish) in enumerate(list(known.items())[:4]):
        x = 9+i*70
        color = '#%02x%02x%02x' % finish.color if finish and finish.color else PALE
        page.rect(x, 184, 8, 8, color, MUTED)
        page.text(x+10, 188, label, 2.95, True, INK, limit=58)
    page.text(9, 198, 'Основные материалы · оттенки приблизительные. Размеры по геометрии проекта, мм.', 3, False, MUTED)


def overview(c, title, reference, modules, finishes, labels):
    views = [m.view for m in modules]
    ref = next((v for v in views if v.tier == 'lower'), views[0]).frame
    extents = {m.mark: box for m in modules if (box := bounds(m, ref))}
    x, y, w, h = 9, 26, 190, 149
    picture, markers = illustration(views, (0, 0, w*mm, h*mm), material=finishes)
    project = lambda p: project_iso(ref.turn(p, True))
    pieces = [p for m in modules for p in m.pieces+m.fixtures]
    fit, _ = projection(pieces, project, (x+5, y+5, w-10, h-10))
    for n, label in enumerate(('Общий вид и план', 'Рентген и размеры')):
        page = Page(c, wide=True)
        key = 'xray' if n else 'overview'
        c.bookmarkPage(key)
        c.addOutlineEntry(label, key)
        header(page, 'О'+str(n+1), label, f'{title}   /   {reference}   /   Ручная сборка', 'А4  /  мм     Общий лист '+str(n+1)+' из 2')
        page.line(201, y, 201, 176)
        if n:
            transparent(page, pieces, project, fit)
            page.text(205, 28, 'Габариты и высоты от пола', 3.8, True)
            rows = []
            for m in modules:
                if m.mark not in extents:
                    rows.append((m.mark, 'Уточнить', '?', '?'))
                    continue
                a, b, d = extents[m.mark]
                rows.append((m.mark, size_text([a[1]-a[0], d[1]-d[0]]), number(b[0]), number(b[1])))
            spans = (15, 32, 18, 18)
            selected, _ = take(rows_for(rows, spans), 132)
            table(page, 205, 31, 'По крайним точкам модели', ('Модуль', 'Ш × Г', 'Низ', 'Верх'), spans, selected, BLUE)
            if len(selected) < len(rows):
                page.text(205, 177, 'Остальные модули см. на их сборочных листах.', 2.85, False, MUTED)
        else:
            if picture is not None:
                c.drawImage(ImageReader(picture), x*mm, (page.h-y-h)*mm, w*mm, h*mm)
            top_plans(page, modules, extents)
        missing = []
        for m in modules:
            if m.mark not in markers:
                missing.append(m.mark)
                continue
            px, py, ax, ay = markers[m.mark]
            cx, cy = x+w*px/picture.width, y+h*py/picture.height
            page.line(cx, cy, x+w*ax/picture.width, y+h*ay/picture.height, INK, .24)
            page.marker(cx, cy, m.mark, 'mod-'+m.mark)
        for i, mark in enumerate(missing):
            page.marker(16+(i % 12)*15, 176-(i//12)*6, mark, 'mod-'+mark)
        page.line(9, 181, 288, 181, INK, .38)
        if n:
            page.text(9, 188, 'Синие размеры · габариты, мм', 3.2, True, BLUE)
            page.text(89, 188, 'Полки и дно ящиков', 3.2, True, TEAL)
            page.text(154, 188, 'Узел вытяжки', 3.2, True, ORANGE)
            page.text(9, 198, 'Выберите номер, чтобы открыть модуль. Нажмите на шапку его листа для возврата к плану.', 3.1, False, MUTED)
        else:
            swatches(page, modules, finishes, labels)
        page.text(288, 198, 'Открыть план' if n else 'Открыть рентген', 3.1, True, BLUE, 'right')
        page.link(237, 193, 51, 10, 'overview' if n else 'xray')
        c.showPage()


def render(title, reference, source, views, labels, finishes, native_report=None, *, steps=False):
    stream = BytesIO()
    canvas = Canvas(stream, pageCompression=1)
    canvas.setTitle(f'Martin Forest | Ручная сборка · А4 | {title}')
    canvas.setAuthor('Martin Forest')
    lights = project_lighting_kits(source.scene['items'])
    panels = {p['mark']: p for p in (native_report or {}).get('panels', [])}
    # A single cabinet and its worktop form one sheet. Preserve the worktop's
    # own part prefix and leave the A3 module list untouched.
    base = [v for v in views if v.tier != 'shared']
    shared = [v for v in views if v.tier == 'shared']
    if len(base) == 1 and shared:
        primary = base[0]
        views = [replace(primary, data={**primary.data,
                         'parts': [p for v in [primary, *shared] for p in v.data['parts']],
                         'items': [p for v in [primary, *shared] for p in v.data['items']]},
                         solids=[s for v in views for s in v.solids],
                         fixtures=[s for v in views for s in v.fixtures])]
    modules = [Module(v, lights, panels, labels) for v in views]
    if len(modules) > 1:
        overview(canvas, title, reference, modules, finishes, labels)
    for module in modules:
        missing = [line for line in source.unavailable if line.startswith(module.mark+' · ')]
        module_pages(canvas, module, title, reference, bool(panels), len(modules) > 1, missing)
    lighting_pages(canvas, title, reference, source, modules, lights)
    if steps:
        from .manual_assembly_steps import build_pages, install_pages, machining_pages
        install_pages(canvas, title, reference, source, modules)
        for module in modules:
            build_pages(canvas, module, title, reference)
            machining_pages(canvas, module, title, reference, labels)
    canvas.save()
    return stream.getvalue()
