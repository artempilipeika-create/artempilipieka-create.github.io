"""A4 manual assembly. Preserve the project's individual part marks and coordinate systems."""
from collections import defaultdict
from dataclasses import dataclass
from math import isclose

from .assembly_documents import operations, panel_span
from .customer_hardware import module_rows, light_rows
from .workshop_pdf import number, through_title


def size_text(values):
    return ' × '.join(number(v) for v in values)


def edge_text(part):
    if part.get('edge_code'):
        return str(part['edge_code'])
    if 'edges' not in part:
        return '?'
    edges = part['edges']
    return ''.join({'length': 'L', 'width': 'W'}.get(edge.get('span'), '?') +
                    (number(edge['thick']) if edge.get('thick') is not None else '?')
                    for edge in edges) or '—'


@dataclass
class Piece:
    solid: object
    low: tuple
    high: tuple

    @property
    def mark(self):
        return self.solid.part.get('mark', '')

    @property
    def axis(self):
        drawing = self.solid.part.get('drawing') or {}
        return drawing.get('axis') or (drawing.get('workshop') or {}).get('axis')

    @property
    def dimensions(self):
        return tuple(round(b-a, 5) for a, b in zip(self.low, self.high))

    @property
    def level(self):
        if self.solid.drawer is not None and self.axis == 'horizontal':
            return 'Ящик'
        if self.solid.kind == 'shelf':
            return 'Полка'
        return None

    @property
    def hood(self):
        name = self.solid.part.get('name', '').lower()
        key = str(self.solid.part.get('id', '')).split(':')[-1]
        return key.startswith(('hood-', 'vent-')) or 'вытяж' in name

    @property
    def side(self):
        return self.axis == 'side' and self.solid.kind == 'body' and not self.hood

    @classmethod
    def from_solid(cls, solid, frame):
        dims = list(zip(*(frame.local(p) for p in solid.points)))
        return cls(solid, tuple(map(min, dims)), tuple(map(max, dims)))


def insert_at(piece, cut, pieces):
    """Match a perpendicular inserted panel only when its edge lies inside the measured slot."""
    if piece.axis not in ('side', 'horizontal') or cut['edge'][0] != 'x':
        return None
    thin, along = (0, 1) if piece.axis == 'side' else (1, 0)
    z = (piece.low[2] + cut.get('offset', 0) if cut['edge'] == 'x0' else
         piece.high[2] - cut.get('offset', 0) - cut['width'])
    positive = cut['face'] == (0 if piece.axis == 'side' else 1)
    surface = piece.high[thin] if positive else piece.low[thin]
    found = []
    for other in pieces:
        if other is piece or other.low[2] < z-.05 or other.high[2] > z+cut['width']+.05:
            continue
        overlap = surface-other.low[thin] if positive else other.high[thin]-surface
        if not 0 < overlap <= cut['depth']+.05:
            continue
        if (other.low[along] < piece.low[along]+cut.get('start', 0)-.05 or
                other.high[along] > piece.high[along]-cut.get('end', 0)+.05):
            continue
        found.append(other.mark)
    return found[0] if len(found) == 1 else None


def cuts_for(part, piece, pieces):
    drawing = part.get('drawing') or {}
    shop = drawing.get('workshop') or {}
    width, length = (shop['width'], shop['length']) if shop.get('width') and shop.get('length') else panel_span(part)
    for cut in operations(part):
        span = length if cut['edge'].startswith('x') else width
        start = cut.get('start', 0)
        end = span - cut.get('end', 0)
        edge = cut['edge_name'].lower() + ' торец'
        if cut['kind'] == 'miter':
            yield 'З', (f'Запил 45° · {edge} · {cut["face_name"]} пласть · '
                        f'остаток {number(cut.get("land", 0))} · L {number(span)}'), cut
            continue
        key, title = ('П', 'Паз') if cut['kind'] == 'groove' else ('Ч', 'Четверть')
        insert = insert_at(piece, cut, pieces) if piece else None
        run = 'сквозная' if start == 0 and end == span else 'остановленная'
        text = (f'{title} {size_text([cut["width"], cut["depth"]])} · {cut["face_name"]} пласть · '
                f'{edge} · отступ {number(cut.get("offset", 0))} · {run} выборка '
                f'{number(start)}–{number(end)} из {number(span)} · L {number(end-start)} · '
                f'вставка {insert or "уточнить"}')
        yield key, text, cut
    for op in shop.get('through') or ():
        try:
            title = through_title(op)
        except KeyError:
            title = 'Вырез'
        dims = ' · '.join(f'{key} {number(op[key])}' for key in ('x', 'y', 'w', 'h', 'r')
                          if isinstance(op.get(key), (int, float)))
        if op.get('bounds'):
            a, b, x, y = op['bounds']
            dims = f'{size_text((x-a, y-b))} · X {number(a)} · Y {number(b)}'
            if op.get('kind') == 'manual-opening':
                dims += ' · начало габарита · согласовать в цехе'
        if op.get('radii'):
            dims += ' · R '+', '.join(number(r['radius']) for r in op['radii'])
        yield 'В', ' · '.join(filter(None, (title, dims, 'см. чертёж детали А3'))), op
    if shop.get('outline') and not shop.get('through'):
        yield 'В', 'Фигурный контур · см. чертёж детали А3', {}
    if drawing.get('nativeOperations') and not drawing.get('operations'):
        yield '?', 'Уточнить обработку по исходной модели БАЗИС', {}


def entry_face(hole, size):
    """Reject points outside the panel or whose direction does not enter the reported face."""
    if not all(k in hole for k in ('x', 'y', 'z', 'dx', 'dy', 'dz', 'diameter', 'depth')):
        return None
    if not all(-.01 <= hole[axis] <= span+.01 for axis, span in zip('xyz', size)):
        return None
    for axis, span in zip('xyz', size):
        component = hole['d'+axis]
        if abs(abs(component)-1) > .0001 or any(abs(hole['d'+a]) > .0001 for a in 'xyz' if a != axis):
            continue
        if abs(hole[axis]-(0 if component > 0 else span)) <= .01:
            return axis.upper() + ('0' if component > 0 else '1')
    return None


def side_point(panel, piece, hole):
    """Only plain side blanks use the importer's known X rear→front, Y bottom→top transform.

    A native fragment can be mirrored independently of its owner. A matching bounding
    box alone does not establish its local coordinate frame.
    """
    if not piece or not piece.side or piece.solid.part['role'] != 'blank':
        return None
    part = piece.solid.part
    if not panel.get('item') or panel['item'] != part['id']:
        return None
    if not all(isclose(a, b, abs_tol=.01) for a, b in zip(
            panel['size'], (piece.dimensions[2], piece.dimensions[1], piece.dimensions[0]))):
        return None
    shop = (part['drawing'].get('workshop') or {})
    if shop.get('outline') or shop.get('through') or operations(part):
        return None
    face = entry_face(hole, panel['size'])
    if face not in ('Z0', 'Z1'):
        return None
    x, y = panel['size'][0]-hole['x'], hole['y']
    if min(x, panel['size'][0]-x, y, panel['size'][1]-y) < hole['diameter']/2-.01:
        return None
    return (x, y, 'Правая' if face == 'Z0' else 'Левая', hole['diameter'], hole['depth'])


def point_rows(panel, piece, points):
    groups = defaultdict(list)
    for hole in panel['holes']:
        hit = side_point(panel, piece, hole)
        if hit:
            x, y, face, diameter, depth = hit
            points[panel['mark']].append(hit)
            groups[y, face, diameter, depth].append(x)
        else:
            face = entry_face(hole, panel['size'])
            local = ' / '.join(number(hole[k]) if k in hole else '?' for k in 'xyz')
            axis = ' / '.join(number(hole['d'+k]) if 'd'+k in hole else '?' for k in 'xyz')
            yield ('?', f'{panel["mark"]} · БАЗИС XYZ {local} · вход {face or "?"} · '
                   f'ось {axis} · Ø{number(hole["diameter"])} × {number(hole["depth"])} · '
                   'привязку уточнить', {})
    for (y, face, diameter, depth), offsets in sorted(groups.items()):
        yield ('О', f'{panel["mark"]} · {face} · Y {number(y)} · '
               f'X {", ".join(number(x) for x in sorted(offsets))} · '
               f'Ø{number(diameter)} × {number(depth)}', {})


class Module:
    def __init__(self, view, lights, panels, labels):
        self.view = view
        self.mark = view.mark
        self.name = view.data['name']
        self.pieces = [Piece.from_solid(s, view.frame) for s in view.solids]
        self.fixtures = [Piece.from_solid(s, view.frame) for s in view.fixtures if s.kind != 'niche']
        by_mark = {p.mark: p for p in self.pieces}
        sides = sorted((p for p in self.pieces if p.side), key=lambda p: p.low[0])
        self.side = max(sides, key=lambda p: p.dimensions[1]*p.dimensions[2], default=None)
        self.zero = self.side.low[1] if self.side else min((p.low[1] for p in self.pieces), default=0)
        self.levels = sorted((p for p in self.pieces if p.level), key=lambda p: p.low[1])
        self.spec = []
        self.details = []
        self.points = defaultdict(list)
        self.tags = {}
        self.missing = []
        self.materials = {}
        cuts = defaultdict(list)
        for part in view.data['parts']:
            mark = part['mark']
            piece = by_mark.get(mark)
            self.materials.setdefault(labels(part), []).append(mark)
            tags = []
            for key, text, params in cuts_for(part, piece, self.pieces):
                tags.append(key)
                cuts[key, text].append((mark, params))
            if not piece:
                self.missing.append(mark)
            self.tags[mark] = ''.join(dict.fromkeys(tags))
            self.spec.append((mark, part['name'], size_text((part['length'], part['width'])),
                              number(part['thickness']), str(part.get('qty', 1)), edge_text(part),
                              self.tags[mark] or ('—' if 'operations' in (part.get('drawing') or {}) else '?')))
            if mark in panels:
                self.details.extend(point_rows(panels[mark], piece, self.points))
        for (key, text), rows in cuts.items():
            self.details.append((key, ', '.join(mark for mark, _ in rows)+' · '+text, rows[0][1]))
        for p in self.fixtures:
            if p.solid.kind == 'profile':
                article = p.solid.part.get('article') or ''
                self.spec.append((str(article), p.mark, number(max(p.dimensions)), 'проф', '1', '—', '—'))
        rows = module_rows(view.data['items'])
        for item in view.data['items']:
            kit = lights.get(item['item_id'])
            if kit:
                rows.extend(light_rows(kit))
        self.hardware = [(str(i), row['name']+(' · '+str(row['article']) if row.get('article') else ''),
                          row['installed']) for i, row in enumerate(rows, 1)]
        if self.missing:
            self.details.append(('?', 'Геометрия не подтверждена · '+', '.join(self.missing), {}))
        self.drill_sides = [p for p in sides if p.mark in self.points]
        if not self.drill_sides and self.side:
            self.drill_sides = [self.side]
        for p in self.levels:
            kind = 'ось направляющей' if p.level == 'Ящик' else 'ось крепежа'
            self.details.append(('У', f'{p.mark} · {p.level} · низ {number(p.low[1]-self.zero)} '
                                 f'· {kind} уточнить', {}))
