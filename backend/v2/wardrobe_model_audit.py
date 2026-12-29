"""Compare the saved BZ85 assembly to the original project and the manual A4 parts list.

Only read model data. Do not execute embedded scripts or open fragment paths.
"""
from collections import Counter, defaultdict
from math import atan2, cos, dist, sin, tan
from statistics import median
import logging
import re

from . import label_model as model, label_machining


EPS = .05  # Coordinate tolerance, mm. Never round a pitch to a whole millimetre.
NAMES = {'confirmat': 'Конфирмат', 'cam': 'Эксцентрик', 'dowel': 'Шкант'}
LOGGER = logging.getLogger(__name__)

# The three original fragments in carcass-joints.mjs. A different fragment can use a
# different drilling map. Each entry describes (diameter, depth) on host and joined panel.
BORES = {
    'af876819d041ee19ab0217cc9d266210c70480206a1de1652847c12d7af65783': {
        'host': [(8, None)], 'joined': [(5, 34)]},
    '0f16c55b1530f9e49d3208b7e5b17d58076c491658bd01d5a3110850da36291c': {
        'host': [(5, 13)], 'joined': [(8, 34), (15, 13)]},
    '9b2679f72e617fd3eb989d95f65b5c2f5ac979380e2963d8cb272228597f6589': {
        'host': [(8, 13)], 'joined': [(8, 25)]},
}


def family(name):
    name = str(name).casefold()
    if any(w in name for w in ('конфирмат', 'конфермат', 'евровинт')):
        return 'confirmat'
    if 'шкант' in name:
        return 'dowel'
    if 'эксцентр' in name or 'минификс' in name:
        return 'cam'
    return ''


def wardrobe_groups(items):
    groups = {}
    for item in items:
        group = item.get('assistant_carcass') or {}
        spec = group.get('spec') or {}
        if (group.get('group_id') and spec.get('recipe') in ('divided', 'shelves')
                and not any(spec.get(k) for k in ('kitchenModel', 'dresser', 'desk'))):
            groups[group['group_id']] = bool(spec.get('coupeMS161'))
    return groups


def point(row):
    pos = row.get('position') or {}
    return [float(pos[k]) for k in 'xyz'] if all(k in pos for k in 'xyz') else None


def source_key(row):
    return str(row['index']) + '/' + row['source_sha256']


def project_reference(scene, native):
    """Snapshot the manual sheet's individual positions before the job goes to the station."""
    from .assembly_documents import prepare
    from .customer_hardware import module_rows

    ids = wardrobe_groups(scene['items'])
    if not ids:
        return None
    sheet = prepare(scene, production=True)
    by_id = {i['item_id']: i for i in scene['items']}
    native_by_id = {r['blank_item_id']: r for r in native['items'] if r.get('blank_item_id')}
    panels, fittings, modules, warnings = [], [], [], []
    for module in sheet.modules:
        if not module['items']:
            continue
        gid = (module['items'][0].get('assistant_carcass') or {}).get('group_id')
        if gid not in ids:
            continue
        mark = module['mark']
        members = {i['item_id'] for i in module['items']}
        hardware = Counter()
        for row in module_rows(module['items'], quantities=True):
            kind = family(row['name'])
            if kind and row.get('unit') == 'pcs' and row.get('qty') is not None:
                hardware[kind] += int(float(row['qty']))
        modules.append(dict(mark=mark, coupe=ids[gid], hardware=dict(hardware)))
        for part in module['parts']:
            key = part['source_item_id']
            item, target = by_id[key], native_by_id.get(key, {})
            blank = target.get('blank') or {}
            dim = [part[k] for k in ('width', 'length', 'thickness')]
            label = part['mark'] + ' · ' + part['name']
            mat = (target.get('material_assignments') or {}).get('body') or {}
            if not blank:
                warnings.append(label + ' · нет отдельной плиты в выгрузке. Сверьте комплект вручную.')
            elif dim != [blank.get(k) for k in ('width', 'length', 'thickness')]:
                warnings.append(label + ' · габариты в выгрузке и на А4 различаются.')
            if mat.get('variant_id') and mat['variant_id'] != part.get('variant'):
                warnings.append(label + ' · вариант материала в выгрузке отличается от А4.')
            panels.append(dict(id=key, mark=part['mark'], module=mark, name=part['name'], dim=dim,
                               material=mat.get('name'), article=mat.get('article'), position=point(target),
                               axis=item.get('blank_axis'), rotation=target.get('rotation', 0),
                               machining=item.get('blank_machining') or [], openings=item.get('blank_cutouts') or [],
                               special=any(blank.get(k) for k in ('ceiling_step', 'plinth_notch', 'hanger', 'edge_grip',
                                                                 'spacer_cuts', 'vent', 'hanger_windows',
                                                                 'gola_cuts', 'gola_shelf_cuts', 'corner_step'))))
        for row in native['items']:
            if row.get('blank_item_id') or row.get('blank'):
                continue
            host, joined = row.get('host_blank_id'), row.get('joined_panel_id') or row.get('shelf_blank_id')
            if ((row.get('cabinet_block') or {}).get('id') != gid and host not in members and joined not in members):
                continue
            if not row.get('source_sha256'):
                warnings.append(mark + ' · не найден исходный фрагмент фурнитуры.')
                continue
            kit = row.get('modus_ms161')
            fittings.append(dict(key=source_key(row), module=mark, kind=row.get('joint_part') or 'other',
                                 name=str(row.get('name') or 'Фурнитура')[:120], host=host, joined=joined,
                                 position=point(row), inserts=[len(a) for a in kit['leaves']] if kit else []))
    if len(modules) != len(ids) or not panels:
        raise ValueError('Не найдены модули в сборочном листе.')
    for module in modules:
        if module['coupe'] and not any(r['module'] == module['mark'] and r['inserts'] for r in fittings):
            warnings.append(module['mark'] + ' · в выгрузке купе нет комплекта створок.')
    warnings.extend('А4 · ' + str(name) for name in sheet.unavailable)
    covered = {p['id'] for p in panels}
    return dict(panels=panels, fittings=fittings, modules=modules, warnings=warnings,
                mixed=any(item['item_id'] not in covered for item in scene['items']))


def snapshot(scene, native):
    try:
        return project_reference(scene, native)
    except Exception:
        # A drawing failure should never silently approve or prevent an editable download.
        LOGGER.warning('Wardrobe A4 reference unavailable')
        return {'unavailable': True}


def props(node):
    return {v.values.get('Name'): v.values.get('Value') for v in node.get('Params').get('User').all('Var')}


def read_machining(node, part, origin):
    ops = []
    for cut in node.get('Cuts').children:
        try:
            ops.append(label_machining.sweep(cut.values, origin, part['dim']))
        except label_machining.UNREADABLE:
            ops.append({'kind': 'check'})
    return ops


def read_model(data):
    tree = model.Reader(data).tree()
    panels, fittings, holes, owners = [], [], [], {}
    for obj, transform, parents, serial, number, batch in model.objects(tree):
        attrs = props(obj)
        owner = owners.get(parents[-1][0]) if parents else None
        name = str(obj.values.get('Name') or '')
        if number:
            kit = owner['key'] if owner else None
            owner = None
            part = model.panel(obj, transform, parents, number)
            lines = model.segments(obj.values['Contour'])
            origin = [min(p[axis] for line in lines for p in line) for axis in (0, 1)]
            contour = [[subtract(p, origin) for p in line] for line in lines]
            part.update(id=attrs.get('MF.Panel.ID'), mark=attrs.get('Позиция конструктора'),
                        ops=read_machining(obj, part, origin), contour=contour, kit=kit)
            panels.append(part)
        elif attrs.get('MF.191') or (not owner and family(name)):
            owner = dict(key=attrs.get('MF.191'), kind=family(name), name=name[:100],
                         origin=model.apply(transform, (0, 0, 0)), refs=[], children=0)
            fittings.append(owner)
        if owner is not None:
            owner['children'] += 1
        owners[serial] = owner
        holes.extend((h, owner) for h in batch)
        model.check(len(holes) <= 30000 and len(fittings) <= 12000)
    model.check(panels and len(panels)*len(holes) <= 12_000_000)
    segments = [h for h, _ in holes]
    for part in panels:
        found, loose = set(), set()
        for index, hole in model.intersections(part, segments):
            found.add(hole)
            source = holes[index][1]
            if source is not None:
                source['refs'].append((part['no'], model.apply(part['matrix'], hole[:3]), hole[3], hole[4]))
            else:
                loose.add(hole)
        part['holes'] = found
        part['unassigned'] = len(loose)
    return panels, fittings


def near(a, b):
    return a is not None and b is not None and len(a) == len(b) and all(abs(x-y) <= EPS for x, y in zip(a, b))


def machining_box(op, dim):
    w, length, t = dim
    x = op['edge'][0] == 'x'
    along, across = (length, w) if x else (w, length)
    miter = op['kind'] == 'miter'
    depth = t-op['land'] if miter else op['depth']
    lo = op.get('offset') or 0
    hi = lo + (depth if miter else op['width'])
    interval = [lo, hi] if op['edge'][1] == '0' else [across-hi, across-lo]
    path = [op.get('start') or 0, along-(op.get('end') or 0)]
    face = [t-depth, t] if op['face'] else [0, depth]
    return (interval + path if x else path + interval) + face


def cut_match(op, dim, actual):
    if actual['kind'] == 'check' or (op['kind'] == 'miter') != (actual['kind'] == 'bevel'):
        return False
    return near(machining_box(op, dim), [n for interval in actual.get('box', []) for n in interval])


def bounds(op, dim):
    x = dim[0]-op['x']-op['w'] if op['fromX'] else op['x']
    y = dim[1]-op['y']-op['h'] if op['fromY'] else op['y']
    return [x, y, x+op['w'], y+op['h']]


def centre(part):
    return model.apply(part['matrix'], [v/2 for v in part['dim']])


def subtract(a, b):
    return [x-y for x, y in zip(a, b)]


def offset(point, shift):
    return [x+y for x, y in zip(point, shift)]


def text(value):
    return ' '.join((value or '').split()).casefold()


def dimensions(values):
    return ' × '.join(f'{v:g}' for v in values) + ' мм'


def decor_match(row, raw):
    # Both the catalogue name and the separate BAZIS article are significant.
    expected, article = text(row['material']), text(row['article'])
    if article:
        name = re.split(r'[\r\n]', row['material'] or '')[0]
        return text(raw) == text(name+' '+str(row['article']))
    return text(raw) == expected


def by_edge(line, dim):
    return any(all(abs(p[i]-limit) <= EPS for p in line) for i in (0, 1) for limit in (0, dim[i]))


def polygon_matches(op, dim, block):
    # A fillet removes the vertex, so the finished contour can be smaller than
    # the original bounding box. Compare tangents and arc midpoints in panel space.
    x0, y0, x1, y1 = bounds(op, dim)
    points = [(x1-u if op['fromX'] else x0+u, y1-v if op['fromY'] else y0+v)
              for u,v in op['vertices']]
    winding = sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(points, points[1:]+points[:1]))
    corners, remaining = [], list(block)

    def consume(a, b, mid=None):
        for i, line in enumerate(remaining):
            if (mid is None) != (len(line)==2):
                continue
            if mid is not None and not near(mid, line[len(line)//2]):
                continue
            if (near(a, line[0]) and near(b, line[-1])) or (near(b, line[0]) and near(a, line[-1])):
                remaining.pop(i)
                return True
        return False

    r = op.get('r') or 0
    for i, p in enumerate(points):
        a, b = points[i-1], points[(i+1) % len(points)]
        u, v = [d/dist(a,p) for d in subtract(p,a)]
        s, t = [d/dist(p,b) for d in subtract(b,p)]
        turn = atan2(u*t-v*s, u*s+v*t)
        if not r or turn*winding <= 0:
            corners.append((p, p))
            continue
        length = r*tan(abs(turn)/2)
        start = (p[0]-u*length, p[1]-v*length)
        end = (p[0]+s*length, p[1]+t*length)
        signed = r if turn>0 else -r
        cx, cy = start[0]-v*signed, start[1]+u*signed
        angle = atan2(start[1]-cy, start[0]-cx)+turn/2
        if not consume(start, end, (cx+r*cos(angle), cy+r*sin(angle))):
            return False
        corners.append((start, end))
    for i, (start, _) in enumerate(corners):
        prev = corners[i-1][1]
        if dist(prev, start)>1e-8 and not consume(prev, start):
            return False
    return not remaining


def check_outline(row, part):
    # A recess replaces the perimeter between its endpoints. A hole adds a closed ring.
    if row['special']:
        return None
    inner = [line for line in part['contour'] if not by_edge(line, part['dim'])]
    for op in row['openings']:
        x, y, a, b = bounds(op, row['dim'])
        block = [line for line in inner if all(x-EPS <= u <= a+EPS and y-EPS <= v <= b+EPS for u, v in line)]
        if not block:
            return False
        for line in block:
            inner.remove(line)
        if op['kind'] == 'polygon':
            if not polygon_matches(op, row['dim'], block):
                return False
            continue
        u, v = zip(*(p for line in block for p in line))
        if not near([min(u), min(v), max(u), max(v)], [x, y, a, b]):
            return False
        kind = op['kind']
        r = op['w']/2 if kind == 'circle' else op['w'] if kind == 'round' else op.get('r') or 0
        arcs = [line for line in block if len(line)>2]
        need = {'circle': 2, 'round': 1, 'corner': 1, 'notch': 2, 'rect': 4}.get(kind)
        if bool(arcs) != bool(r) or (r and need and len(arcs) != need):
            return False
        for line in arcs:
            p, q, z = line[0], line[len(line)//2], line[-1]
            area2 = abs((q[0]-p[0])*(z[1]-p[1])-(q[1]-p[1])*(z[0]-p[0]))
            if not area2 or abs(dist(p,q)*dist(q,z)*dist(z,p)/(2*area2)-r) > EPS:
                return False
        if kind == 'oval' and len(block) != 48 or kind == 'slope' and len(block) != 1:
            return False
    return not inner


def pitch(first, second):
    return len([v for v in subtract(first, second) if abs(v)>EPS]) == 1 and abs(dist(first,second)-32) <= EPS


def paired(rows):
    # No nearest-neighbour matching across panels, sides or modules.
    joints = defaultdict(list)
    for row in rows:
        if row['kind'] in NAMES and row.get('position'):
            joints[row['module'], row['host'], row['joined']].append(row)
    for group in joints.values():
        pins = [r for r in group if r['kind']=='dowel']
        for screw in (r for r in group if r['kind']=='confirmat'):
            match = next((p for p in pins if pitch(p['position'], screw['position'])), None)
            if match:
                pins.remove(match)
                yield screw, match


def inspect_parts(reference, panels, hardware):
    problems, pending = [], list(reference['warnings'])
    stats = dict(expected=len(reference['panels']), panels=0, materials=0, cuts=0, expected_cuts=0,
                 holes=0, hardware=0, expected_hardware=len(reference['fittings']), pairs=0, expected_pairs=0,
                 inserts=0, expected_inserts=0)
    expected = {p['id']: p for p in reference['panels']}
    marks = {p['mark']:p['id'] for p in reference['panels']}
    actual, by_source = {}, defaultdict(list)
    for part in panels:
        key = part['id'] or marks.get(part['mark'])
        if key in expected:
            by_source[key].append(part)
    translations = []
    for key, row in expected.items():
        stats['expected_cuts'] += len(row['machining']) + len(row['openings'])
        matches = by_source[key]
        title = row['mark']+' · '+row['name']
        if not matches:
            problems.append(title+' · нет в модели или утрачена метка.')
            continue
        if len(matches) != 1:
            problems.append(title+f' · повторяется в модели {len(matches)} раз.')
            continue
        p = actual[key] = matches[0]
        if p['mark'] != row['mark']:
            problems.append(title+' · позиция БАЗИС отличается от листа А4.')
        if not near(p['dim'], row['dim']):
            problems.append(title+' · А4 '+dimensions(row['dim'])+', БАЗИС '+dimensions(p['dim'])+'.')
        else:
            stats['panels'] += 1
        if not row['material'] or not p['raw']:
            pending.append(title+' · уточните декор.')
        elif not decor_match(row, p['raw']):
            problems.append(title+' · декор проекта «'+row['material']+'», БАЗИС «'+p['raw'].splitlines()[0]+'».')
        else:
            stats['materials'] += 1
        left = list(p['ops'])
        for op in row['machining']:
            found = next((v for v in left if cut_match(op, row['dim'], v)), None)
            if found:
                left.remove(found)
                stats['cuts'] += 1
            else:
                problems.append(title+' · не подтверждена обработка у кромки '+op['edge'].upper()+' ('+
                                {'groove':'паз','rabbet':'четверть','miter':'запил'}.get(op['kind'],'выборка')+
                                '). Сверьте пласть, ширину, глубину и отступы.')
        if left:
            (pending if row['special'] else problems).append(title+f' · дополнительные выборки в БАЗИС · {len(left)}.')
        outline = check_outline(row, p)
        if outline is False:
            problems.append(title+' · сквозные вырезы или контур не совпадают с проектом.')
        elif outline is None:
            pending.append(title+' · специальный контур. Сверьте по чертежу.')
        else:
            stats['cuts'] += len(row['openings'])
        stats['holes'] += len(p['holes'])
        if p.get('unassigned'):
            pending.append(title+f" · отверстия без привязки к фурнитуре · {p['unassigned']}.")
        if row['position'] and not row['special']:
            x, y, z = row['position']
            h = {'side':row['dim'][1], 'horizontal':row['dim'][2], 'front':row['dim'][1], 'back':row['dim'][0]}[row['axis']]
            translations.append((title, subtract(centre(p), [x,y+h/2,z])))
    # BAZIS aligns the assembly to the XZ origin, keeping the installation height.
    if translations:
        shift = [median(v[i] for _,v in translations) if i!=1 else 0 for i in range(3)]
        for label, movement in translations:
            if not near(movement,shift):
                problems.append(label+' · изменено положение детали относительно корпуса.')
    else:
        shift = None
        pending.append('Нет привязки координат корпуса.')
    found, used, counts, inserts = {}, set(), Counter(), []
    tagged = defaultdict(list)
    for i, fit in enumerate(hardware):
        if fit['key']:
            tagged[fit['key']].append(i)
    for row in reference['fittings']:
        key, kind = row['key'], row['kind']
        title = row['module']+' · '+row['name']
        if row['inserts']:
            inserts.extend((key, leaf, number) for leaf,n in enumerate(row['inserts'],1) for number in range(1,n+1))
        choices = tagged.get(key, [])
        at = offset(row['position'],shift) if shift is not None and row['position'] else None
        if not choices and kind in NAMES and at:
            choices = [i for i,f in enumerate(hardware) if i not in used and not f['key'] and
                       kind == f['kind'] and near(f['origin'],at)]
        if len(choices) != 1 or choices[0] in used:
            note = title+(' · дублируется крепление.' if choices else ' · нет подтверждения в модели.')
            (problems if choices or kind in NAMES or tagged else pending).append(note)
            continue
        index = choices[0]
        used.add(index)
        fit = hardware[index]
        if kind in NAMES:
            if fit['kind'] and fit['kind'] != kind:
                problems.append(title+' · установлен другой вид крепежа.')
                continue
            if at and not near(fit['origin'],at):
                problems.append(title+' · точка крепления смещена.')
            # Keep each bore tied to its source object and to both receiving panels.
            for k in ('host','joined'):
                board = actual.get(row[k])
                if not board:
                    pending.append(title+' · не найдена сопряжённая деталь.')
                    continue
                required = expected[row[k]]['mark']
                refs = [(pt,diameter,depth) for no,pt,diameter,depth in fit['refs'] if no==board['no']]
                if not refs:
                    problems.append(required+' · '+NAMES[kind]+' · нет отверстия в сопряжённой детали.')
                elif kind in ('dowel','confirmat'):
                    diameter = 8 if kind=='dowel' or k=='host' else 5
                    if not any(abs(d-diameter)<=EPS and depth>0 and (k=='host' and kind=='confirmat' or
                               near(pt,fit['origin'])) for pt,d,depth in refs):
                        problems.append(required+' · '+NAMES[kind]+f' · проверьте ось и диаметр Ø{diameter} мм.')
                profile = BORES.get(key.partition('/')[2])
                if profile and refs:
                    target = [(d, depth if depth else board['dim'][2]) for d, depth in profile[k]]
                    if len(refs) != len(target) or not all(any(near((d, h), t) for _, d, h in refs) for t in target):
                        detail = ', '.join(f'Ø{d:g} × {depth:g}' for d,depth in target)
                        problems.append(required+' · '+NAMES[kind]+' · по фрагменту требуется '+detail+' мм.')
            counts[row['module'],kind] += 1
        found[key] = fit
        stats['hardware'] += 1
    for module in reference['modules']:
        mark = module['mark']
        for kind,n in module['hardware'].items():
            value = counts[mark,kind]
            if n!=value:
                problems.append(mark+' · '+NAMES[kind]+f' · на А4 {n}, в БАЗИС {value}.')
    for screw, pin in paired(reference['fittings']):
        stats['expected_pairs'] += 1
        a, b = found.get(screw['key']), found.get(pin['key'])
        board = actual.get(screw['joined'])
        if a and b and board and pitch(a['origin'],b['origin']) and any(
                no == board['no'] and no2 == no and pitch(p,q) and near(a['origin'],p) and near(b['origin'],q)
                for no,p,_,_ in a['refs'] for no2,q,_,_ in b['refs']):
            stats['pairs'] += 1
        else:
            part = expected.get(screw['joined'],{})
            detail = (f"измерено {dist(a['origin'],b['origin']):.2f} мм".replace('.', ',')
                      if a and b and not pitch(a['origin'],b['origin']) else 'проверьте оба отверстия')
            problems.append(part.get('mark',screw['module'])+' · конфирмат и шкант · требуется 32 мм между осями, '+detail+'.')
    actual_inserts = Counter()
    assigned = {p['no'] for p in actual.values()}
    for part in panels:
        match = re.search(r'Створка (\d+) · вставка (\d+)',part['name'])
        if match:
            actual_inserts[(part.get('kit'), *map(int,match.groups()))] += 1
        elif not reference['mixed'] and (part['id'] or part['mark']) and part['no'] not in assigned:
            problems.append('Дополнительная позиция БАЗИС · '+str(part['mark'] or part['name'])[:120]+'.')
        elif not reference['mixed'] and not part['id'] and not part['mark']:
            pending.append('Панель без идентификатора · '+part['name']+'.')
    stats.update(expected_inserts=len(inserts), inserts=sum((Counter(inserts) & actual_inserts).values()))
    if actual_inserts != Counter(inserts):
        problems.append('Купе · комплект вставок створок отличается от проекта.')
        for key, leaf, n in Counter(inserts) - actual_inserts:
            module = next(r['module'] for r in reference['fittings'] if r['key']==key)
            problems.append(f'{module} · створка {leaf} · не подтверждена вставка {n}.')
    if not reference['mixed']:
        extra = sum(1 for i,f in enumerate(hardware) if i not in used and (f['key'] or f['kind'] in NAMES))
        if extra:
            problems.append(f'Дополнительные или смещённые элементы крепежа и фурнитуры · {extra}.')
    return dict(status='differences' if problems else 'review' if pending else 'matched', stats=stats,
                modules=len(reference['modules']), issues=list(dict.fromkeys(problems))[:60],
                notes=list(dict.fromkeys(pending))[:30])


def inspect(data, reference):
    if reference and reference.get('panels'):
        try:
            return inspect_parts(reference, *read_model(data))
        except Exception:
            LOGGER.warning('Wardrobe B3D comparison unavailable')
    return {'status': 'unavailable', 'notes': ['Не удалось сопоставить файл и сборочный лист А4. Сверьте модель вручную.']}
