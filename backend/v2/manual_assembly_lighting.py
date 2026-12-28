"""Append low-voltage lighting sheets to the A4 book using the saved quote and routes."""
from collections import Counter
from math import ceil, dist, isfinite

from .assistant_model import LIGHTING
from .manual_assembly_views import BLUE, INK, LINE, MUTED, ORANGE, PALE, PURPLE, TEAL, WHITE, Page, width
from .workshop_pdf import number


CONTROLS = {'touch': 'Сенсорная кнопка', 'wave': 'Взмах руки', 'motion': 'Датчик движения',
            'door': 'Открытие двери', 'external': 'Внешнее управление'}
PLACES = {'roof': 'На крыше', 'upper': 'В антресоли', 'back': 'За шкафом',
          'niche': 'В нише', 'external': 'Вне шкафа'}


def point(values):
    if (isinstance(values, (list, tuple)) and len(values) == 3 and
            all(isinstance(v, (int, float)) and isfinite(v) for v in values)):
        return tuple(values)


def xyz(values):
    return ' / '.join(map(number, values)) if values else 'уточнить'


def cabinet_frame(items, spec):
    """Recover the preview origin from the two *body* sides, not the room or envelope.

    Mirrors placeCarcass/localPoint including rotation, asymmetric trims, rear
    rebates and the deferred foot lift. A partial or modified body is ambiguous.
    """
    sides = {i['item_id'].split(':')[-1]: i for i in items}
    left, right = sides.get('left'), sides.get('right')
    if not left or not right or not spec.get('width') or not spec.get('depth'):
        return {}
    pos = left['assistant_carcass'].get('position') or {}
    angle = pos.get('rotation')
    if angle not in (0, 90, 180, 270) or any(i.get('rotation', 0) != angle for i in (left, right)):
        return {}
    if pos.get('elevation_mm') is None:
        return {}
    feet = spec.get('feet') or {}
    lift = 10 if feet.get('article') == '118779' and feet.get('floorGap') is None else 0
    base = spec.get('elevation', pos['elevation_mm']) - pos['elevation_mm'] - lift

    def turn(item):
        x, z = item['x'], item['z']
        return {0: (x, z), 90: (z, -x), 180: (-x, -z), 270: (-z, x)}[angle]

    x1, z1 = turn(left)
    x2, z2 = turn(right)
    xmin, xmax = x1-left['width']/2, x2+right['width']/2
    zmax = z1+left['depth']/2
    if (abs(xmax-xmin-spec['width']) > .01 or abs(zmax-z2-right['depth']/2) > .01):
        return {}
    result = {}
    for item in items:
        if item.get('rotation', 0) != angle or item.get('elevation_mm') is None:
            continue
        x, z = turn(item)
        result[item['item_id']] = (x-(xmin+xmax)/2, item['elevation_mm']+base, z-zmax+spec['depth']/2)
    return result


def line_ends(panel, cut, center):
    """Same local lightPlacement as the constructor, before any room placement."""
    if (not center or panel.get('blank_axis') not in ('side', 'horizontal', 'back') or
            cut.get('edge') not in ('x0', 'x1') or cut.get('face') not in (0, 1)
            or cut.get('offset') is None or not cut.get('width')):
        return None
    x, y, z = center
    length = panel['blank_length_mm']
    a, b = cut.get('start') or 0, length-(cut.get('end') or 0)
    across = (1 if cut['edge'] == 'x0' else -1)*(cut['offset']+cut['width']/2-panel['blank_width_mm']/2)
    if panel['blank_axis'] == 'back':
        y += panel['blank_width_mm']/2-across
        z += (1 if cut['face'] else -1)*panel['depth']/2
        return (x+a-length/2, y, z), (x+b-length/2, y, z)
    z += across
    if panel['blank_axis'] == 'side':
        x += (-1 if cut['face'] else 1)*panel['width']/2
        return (x, y+a, z), (x, y+b, z)
    y += panel['height'] if cut['face'] else 0
    return (x+a-length/2, y, z), (x+b-length/2, y, z)


def wiring(items, spec, marks, kit):
    """Iterate real grooves in the same order as project_lighting_kits (including short cuts)."""
    frame = cabinet_frame(items, spec)
    rows = []
    for item in items:
        ident = item['item_id']
        key = ident.removeprefix(str(item['assistant_carcass']['group_id'])+':')
        settings = (spec.get('lighting') or {}).get(key, [])
        cuts = [op for op in item.get('blank_machining') or [] if op.get('lightSystem')]
        for index, cut in enumerate(cuts):
            line = kit['lines'][len(rows)]
            setting = settings[index] if len(settings) == len(cuts) else {}
            matched = (setting.get('system') == cut['lightSystem'] and setting.get('face') == cut.get('face'))
            ends = line_ends(item, cut, frame.get(ident))
            end = bool(setting.get('exitEnd'))
            circuit = setting.get('circuit')
            location = (('сверху' if end else 'снизу') if item['blank_axis'] == 'side' else
                        ('конец паза' if end else 'начало паза'))
            connected = matched and circuit and line['fitted']
            route = [point(p) for p in (setting.get('route') or [])] if connected else []
            start = ends[int(end)] if ends and connected else None
            rows.append(dict(line, mark=marks.get(ident, '?'), ends=ends, exit=start, route=route, cut=cut,
                             vertical=item.get('blank_axis') == 'side',
                             where=location if start else 'уточнить', number=len(rows)+1))
    boards = [(frame[i['item_id']], i['width'], i['height'], i['depth']) for i in items
              if i['item_id'] in frame and i.get('blank_axis') in ('horizontal', 'side')]
    return rows, boards


def load_groups(kit, settings):
    counts = Counter(g.get('circuit') for g in kit['groups'])
    seen = Counter()
    for i, group in enumerate(kit['groups'], 1):
        key = group.get('circuit')
        config = (settings.get('circuits') or {}).get(key) or {}
        mode = group.get('mode', settings.get('control', 'touch'))
        name = 'Группа '+key[1:] if key else 'Автогруппа '+str(i)
        seen[key] += 1
        multiple = bool(key and counts[key] > 1)
        if multiple:
            name += f'   /   блок {seen[key]} из {counts[key]}'
        yield dict(group, title=name, mode=mode, place=PLACES.get(config.get('place'), 'Место уточнить'),
                   power=point(config.get('power')), sensor=point(config.get('sensor')) if mode != 'external' else None,
                   multiple=multiple, replaced=bool(config.get('supply') and config['supply'] != group['supply']))
    short = [i for i, line in enumerate(kit['lines']) if not line['fitted']]
    if short:
        yield dict(title='Без подключения', lines=short, power=None, sensor=None, multiple=False, replaced=False)


def path_for(row, group):
    if row['exit'] and all(row['route']):
        path = [row['exit'], *row['route']]
        if group['power']:
            path.append(group['power'])
        return path
    return []


def row_text(row, group, wrap):
    model = LIGHTING[row['system']]
    name = f'Л{row["number"]}   /   {row["mark"]}'
    info = [name, *wrap(row['label'], 47, 2.85), model['label'].split(' с экраном')[0],
            f'Паз {number(row["length"])} · лента {number(row["fitted"])}']
    if row['fitted']:
        connector = '103033' if model.get('profile') else '92641'
        info.append(f'{number(row["watts"])} Вт · шнур {connector}')
    steps = ['Выход · '+row['where']+('   '+xyz(row['exit']) if row['exit'] else '')]
    if row['route']:
        # A turn and its three coordinates must stay on the same baseline.
        current = ''
        for j, p in enumerate(row['route'], 1):
            turn = f'{j}. {xyz(p)}'
            line = current+'  →  '+turn if current else turn
            if width(line, 2.85) > 105:
                steps.append(current)
                current = turn
            else:
                current = line
        steps.append(current)
    if not row['fitted']:
        steps = [f'Для сегмента ленты требуется {number(model["led_cut_step_mm"])} мм.',
                 'Уточнить длину паза и повторить расчёт.']
        last = ['Без ленты']
    else:
        steps.append('К БП · '+xyz(group['power']))
        path = path_for(row, group)
        if path and group['power']:
            length = ceil(sum(dist(a, b) for a, b in zip(path, path[1:])))
            last = [f'{length} мм']
            if length > 2000:
                last.append('Свыше 2 м')
            if group['multiple']:
                last.append('Уточнить БП')
        else:
            last = ['Уточнить']
    return 3.15+3.75*max(len(info), len(steps), len(last)), (row, info, steps, last)


def front_view(page, boards, rows, group):
    page.text(9, 36, 'Вид спереди', 3.45, True)
    page.text(90, 36, 'X / Y', 2.85, True, MUTED, 'right')
    page.rect(9, 40, 81, 77, WHITE, LINE)
    if not boards:
        page.text(49.5, 76, 'Корпус не привязан', 3.1, True, ORANGE, 'center')
        page.text(49.5, 81, 'Уточнить выходы линий', 2.95, False, MUTED, 'center')
        return
    points = [(x+dx, y+dy) for (x, y, _), w, h, _ in boards for dx, dy in ((-w/2, 0), (w/2, h))]
    for row in rows:
        points.extend(p[:2] for p in path_for(row, group))
        points.extend(p[:2] for p in row['ends'] or ())
    points.extend(p[:2] for p in (group['power'], group['sensor']) if p)
    xs, ys = zip(*points)
    scale = min(72/max(max(xs)-min(xs), 1), 69/max(max(ys)-min(ys), 1))
    cx, cy = (max(xs)+min(xs))/2, (max(ys)+min(ys))/2

    def project(p):
        return 49.5+(p[0]-cx)*scale, 78.5-(p[1]-cy)*scale

    for p, w, h, _ in boards:
        x, y = project(p)
        page.rect(x-w*scale/2, y-h*scale, w*scale, h*scale, PALE, MUTED)
    for row in rows:
        if row['ends']:
            a, b = map(project, row['ends'])
            page.line(*a, *b, TEAL, .92)
        path = [project(p) for p in path_for(row, group)]
        for a, b in zip(path, path[1:]):
            page.line(*a, *b, ORANGE, .41)
        for pos in path[1:-1]:
            page.dot(*pos, .55, ORANGE)
        if path:
            page.dot(*path[0], .94, ORANGE, WHITE)
    if group['power']:
        x, y = project(group['power'])
        page.rect(x-1.6, y-1.6, 3.2, 3.2, BLUE, WHITE)
    if group['sensor']:
        page.dot(*project(group['sensor']), 1.33, PURPLE, WHITE)
    # Reserve white space for labels and only place them when the leader is short.
    placed = [project(p) for p in (group['power'], group['sensor']) if p]
    placed.extend(project(row['exit']) for row in rows if row['exit'])
    for row in rows:
        if not row['ends']:
            continue
        a, b = map(project, row['ends'])
        x, y = (a[0]+b[0])/2, (a[1]+b[1])/2
        for dx, dy in ((7, -5), (-7, -5), (7, 5), (-7, 5), (16, -5), (-16, -5), (16, 5), (-16, 5)):
            u, v = x+dx, y+dy
            if (not (15 <= u <= 84 and 43 < v < 114) or
                    any(abs(u-px) < 11 and abs(v-py) < 5 for px, py in placed)):
                continue
            page.line(x, y, u, v, TEAL, .17)
            page.rect(u-5, v-2.1, 10, 4.2, TEAL)
            page.text(u, v, 'Л'+str(row['number']), 2.8, True, WHITE, 'center', 9)
            placed.append((u, v))
            break
    page.line(10, 121.5, 15, 121.5, TEAL, .86)
    page.text(17, 121.5, 'Паз', 2.8, False, TEAL)
    page.dot(28, 121.5, .82, ORANGE)
    page.line(28.8, 121.5, 32, 121.5, ORANGE, .4)
    page.text(34, 121.5, 'Провод', 2.8, False, ORANGE)
    page.rect(50, 120.3, 2.4, 2.4, BLUE)
    page.text(54, 121.5, 'БП', 2.8, False, BLUE)
    page.dot(65.5, 121.5, 1, PURPLE)
    page.text(68.5, 121.5, 'Управление', 2.8, False, PURPLE)


def connection(page, group, rows):
    page.text(96, 36, 'Подключение', 3.45, True)
    if not group.get('supply'):
        page.text(96, 48, 'Нет целых сегментов ленты', 3.5, True, ORANGE)
        page.text(96, 55, 'Блоки и соединители для этих пазов не рассчитаны.', 3, False, MUTED)
        return
    power = f'БП {group["supply"]}   /   {number(group["rated"])} Вт'
    page.text(201, 36, f'Нагрузка {number(group["watts"])} Вт', 3.2, True, BLUE, 'right')
    sensor = CONTROLS.get(group['mode'], 'Уточнить управление')
    if group.get('control'):
        sensor += '   /   '+group['control']
    stages = [
        (BLUE, power, group['place']+'   ·   '+xyz(group['power'])),
        (PURPLE, sensor, 'По заданию заказчика' if group['mode'] == 'external'
         else 'Точка управления   ·   '+xyz(group['sensor'])),
    ]
    if len(group['lines']) > 1:
        stages.append((INK, 'Разветвитель 78715', f'Занято выходов   {len(group["lines"])} из 6'))
    else:
        stages.append((INK, 'Один выход', 'Разветвитель не требуется'))
    for i, (color, title, caption) in enumerate(stages):
        y = 40+21*i
        page.rect(96, y, 105, 16, PALE)
        page.rect(96, y, 1.35, 16, color)
        page.text(100, y+5, title, 3.55, True, color, limit=98)
        page.text(100, y+11, caption, 3.05, False, INK, limit=98)
        page.line(148.5, y+16, 148.5, y+21, MUTED, .34)
        page.poly([(147.5, y+19), (149.5, y+19), (148.5, y+20.8)], MUTED, MUTED)
    step = 105/len(group['lines'])
    active = {r['number'] for r in rows}
    for i, index in enumerate(group['lines']):
        x = 96+step*(i+.5)
        color = TEAL if index+1 in active else LINE
        page.line(148.5, 103, x, 103, MUTED, .33)
        page.line(x, 103, x, 108, MUTED, .33)
        w = min(27, step-2)
        page.rect(x-w/2, 108, w, 9, color)
        page.text(x, 112.5, f'Л{index+1}', 3.3, True, WHITE if color == TEAL else INK, 'center')
    page.text(96, 121.5, 'Л · номер линии в шкафу' + ('    Серые линии на другом листе' if len(active) < len(group['lines']) else ''),
              2.8, False, MUTED, limit=105)


def routes(page, chunk):
    page.rect(9, 127, 192, 8, INK)
    page.text(11, 131, 'Линия и деталь', 3.05, True, WHITE)
    page.text(62, 131, 'Выход и точки маршрута   /   X, Y, Z в мм', 3.05, True, WHITE)
    page.text(186, 131, 'Длина', 3.05, True, WHITE, 'center')
    y = 135
    for i, (height, (row, info, steps, last)) in enumerate(chunk):
        if not i % 2:
            page.rect(9, y, 192, height, PALE)
        for x in (60, 171):
            page.line(x, y, x, y+height, LINE)
        for j, text in enumerate(info):
            page.text(11, y+3.75+j*3.75, text, 2.85 if j else 3.1, not j,
                      INK if j else TEAL, limit=47)
        for j, text in enumerate(steps):
            page.text(62, y+3.75+j*3.75, text, 2.85, False, INK if 'уточнить' not in text else ORANGE,
                      limit=106)
        for j, text in enumerate(last):
            color = ORANGE if j or 'мм' not in text else BLUE
            page.text(186, y+4+j*4.5, text, 3.1 if not j else 2.8, not j, color, 'center', 28)
        y += height
    page.line(9, y, 201, y, MUTED, .25)
    return y


def depth_view(page, top, boards, rows, group):
    """Use spare paper for the depth projection when different exits overlap in front view."""
    available = 265-top
    if not boards or available < max(45, 13+len(rows)*12) or not any(r['exit'] for r in rows):
        return
    page.text(9, top+5.5, 'Вид сверху', 3.45, True)
    page.text(90, top+5.5, 'X / Z   ·   перед снизу', 2.85, False, MUTED, 'right')
    page.text(96, top+5.5, 'Привязка пазов к деталям', 3.45, True)
    y0, height = top+10, available-10
    page.rect(9, y0, 81, height, WHITE, LINE)
    points = [(x+dx, z+dz) for (x, _, z), w, _, d in boards for dx, dz in ((-w/2, -d/2), (w/2, d/2))]
    for row in rows:
        points.extend((x, z) for x, _, z in path_for(row, group))
        points.extend((x, z) for x, _, z in row['ends'] or ())
    points.extend((p[0], p[2]) for p in (group['power'], group['sensor']) if p)
    xs, zs = zip(*points)
    scale = min(72/max(max(xs)-min(xs), 1), (height-8)/max(max(zs)-min(zs), 1))
    cx, cz = (max(xs)+min(xs))/2, (max(zs)+min(zs))/2

    def project(p):
        return 49.5+(p[0]-cx)*scale, y0+height/2+(p[2]-cz)*scale

    for p, w, _, d in boards:
        x, y = project(p)
        page.rect(x-w*scale/2, y-d*scale/2, w*scale, d*scale, WHITE, MUTED)
    for i, row in enumerate(rows):
        if row['ends']:
            a, b = map(project, row['ends'])
            page.line(*a, *b, TEAL, .92)
        path = [project(p) for p in path_for(row, group)]
        for a, b in zip(path, path[1:]):
            page.line(*a, *b, ORANGE, .41)
        if path:
            page.dot(*path[0], .94, ORANGE, WHITE)
        y = y0+i*12
        if not i % 2:
            page.rect(96, y, 105, 12, PALE)
        cut = row['cut']
        face = ('Правая', 'Левая') if row['vertical'] else ('Нижняя', 'Верхняя')
        face_name = face[cut['face']] if cut.get('face') in (0, 1) else 'Неизвестная'
        edge = {'x0': 'от заднего торца', 'x1': 'от переднего торца'}.get(cut.get('edge'), 'торец уточнить')
        offset = number(cut['offset'])+' мм' if cut.get('offset') is not None else 'отступ уточнить'
        page.text(98, y+3.3, f'Л{row["number"]}   /   {row["mark"]}   ·   {face_name} пласть',
                  3.05, True, TEAL, limit=101)
        article = LIGHTING[row['system']]['led_article']
        page.text(98, y+8.3, f'{offset} {edge} до края паза   ·   лента {article}',
                  2.85, False, INK, limit=101)
    if group['power']:
        x, y = project(group['power'])
        page.rect(x-1.6, y-1.6, 3.2, 3.2, BLUE, WHITE)
    if group['sensor']:
        page.dot(*project(group['sensor']), 1.33, PURPLE, WHITE)


def lighting_pages(canvas, title, reference, source, modules, kits):
    # Reuse the typography and line breaking of the A4 book without changing its existing pages.
    from .manual_assembly import header, take, wrap
    if not kits:
        return
    scene = source.scene['items']
    owners = {i['item_id']: m for m in modules for i in m.view.data['items']}
    sheet = 0
    for host, kit in kits.items():
        module = owners.get(host)
        meta = next(i['assistant_carcass'] for i in scene if i['item_id'] == host)
        spec = meta.get('spec') or {}
        items = [i for i in scene if (i.get('assistant_carcass') or {}).get('group_id') == meta['group_id']]
        marks = {p['id']: p['mark'] for p in module.view.data['parts'] if 'id' in p} if module else {}
        rows, boards = wiring(items, spec, marks, kit)
        cabinet = module.mark+' · '+module.name if module else meta.get('name') or 'Уточнить модуль'
        for group in load_groups(kit, spec.get('lightKit') or {}):
            detail = [row_text(rows[i], group, wrap) for i in sorted(group['lines'])]
            chunks = []
            while detail:
                chunk, _ = take(detail, 132)
                if not chunk:
                    raise ValueError('Проверить длину маршрута подсветки.')
                chunks.append(chunk)
            for i, chunk in enumerate(chunks, 1):
                sheet += 1
                page = Page(canvas)
                destination = f'lighting-{sheet}'
                canvas.bookmarkPage(destination)
                suffix = f'   /   {i} из {len(chunks)}' if len(chunks) > 1 else ''
                canvas.addOutlineEntry(cabinet+' · Подсветка · '+group['title']+suffix, destination)
                header(page, 'Э'+str(sheet), 'Схема подключения подсветки', f'{title}   /   {reference}',
                       '12 В   /   А4   /   мм', 'mod-'+module.mark if module else None)
                page.text(9, 27.5, cabinet, 4.05, True, INK, limit=102)
                page.text(201, 27.5, group['title']+suffix, 3.95, True, TEAL, 'right', 89)
                active = [entry[0] for _, entry in chunk]
                front_view(page, boards, active, group)
                connection(page, group, active)
                bottom = routes(page, chunk)
                depth_view(page, bottom, boards, active, group)
                page.line(9, 269, 201, 269, INK, .35)
                if group['multiple'] and group['replaced']:
                    warning = 'Автоподбор заменил выбранный БП. Точки общие для группы. Размещение и управление каждого блока уточнить.'
                elif group['multiple']:
                    warning = 'На группу приходится несколько БП. Точки общие для группы. Размещение и управление каждого блока уточнить.'
                elif group['replaced']:
                    warning = 'Выбранный блок не подошёл. Показан блок из автоматического расчёта. Согласовать замену.'
                elif not group.get('supply'):
                    warning = 'Линии без ленты не входят в расчёт нагрузки.'
                else:
                    warning = 'Сверить проходы, длину шнуров и врезки по месту. Отверстия на схеме не назначены.'
                page.text(9, 273.8, warning, 2.95, True, ORANGE, limit=192)
                page.text(9, 279, 'Координаты модели шкафа. Y — высота. Длина от выхода до БП по точкам, без запаса и ответвлений.', 2.85, False, INK)
                page.text(9, 284, 'Схема мебельной подсветки 12 В. Сетевая проводка не показана. Проверить нагрузку по паспортам.', 2.85, False, MUTED)
                if module:
                    page.text(9, 289, 'Нажмите на шапку для возврата к сборочному листу '+module.mark, 2.75, False, BLUE)
                page.text(201, 289, f'Лист {canvas.getPageNumber()}', 2.85, True, MUTED, 'right')
                canvas.showPage()
