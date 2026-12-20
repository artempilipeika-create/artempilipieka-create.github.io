"""Read-only, bounded BZ85 panel extraction. Never execute scripts or resolve library paths."""
import math
import re
import struct
import zlib
from collections import Counter, defaultdict
from dataclasses import dataclass

MAX_INPUT = 96 * 1024**2
MAX_EXPANDED = 256 * 1024**2
MAX_PARTS = 2400
IDENTITY = ((1., 0., 0., 0.), (0., 1., 0., 0.), (0., 0., 1., 0.))
_KEEP = frozenset('Type Name ID ArtPos FastID X Y Z Rx Ry Rz Rw Mat Thick Sign Elem Contour Trajectory '
                  'DirX DirY DirZ Radius Depth DrillMode Value TexDir TexAngle Thickness TriData Color'.split())
_BRANCHES = frozenset('Model FurnList Objs Obj Trans Butts Butt Holes Hole Cuts Cut Params User Var'.split())


def check(test):
    if not test:
        raise ValueError('B3D_STRUCTURE')


@dataclass(slots=True)
class Node:
    key: str
    values: dict
    children: list

    def all(self, key):
        return [c for c in self.children if c.key == key]

    def get(self, key):
        return next((c for c in self.children if c.key == key), Node(key, {}, []))


class Reader:
    def __init__(self, data):
        check(16 < len(data) <= MAX_INPUT and data[:4] == b'BZ85')
        at = data.find(b'\x00\x01\x00\x00\xff\x01')
        check(at >= 4)
        inflate = zlib.decompressobj()
        decoded = inflate.decompress(memoryview(data)[at + 6:], MAX_EXPANDED + 1)
        check(inflate.eof and len(decoded) <= MAX_EXPANDED)
        self.buf = memoryview(decoded)
        self.offset = 0
        self.left = 4_000_000
        count = self.number('I')
        check(0 < count <= 100000)
        self.names = [self.take(self.number('I'), 1024).tobytes().decode('utf8') for _ in range(count)]

    def take(self, n, limit=MAX_EXPANDED):
        start = self.offset
        self.offset += n
        check(n <= limit and self.offset <= len(self.buf))
        return self.buf[start:self.offset]

    def number(self, kind):
        return struct.unpack('<'+kind, self.take(struct.calcsize('<'+kind)))[0]

    def node(self, parent='', depth=0, keep=True):
        check(depth <= 100 and self.left > 0)
        self.left -= 1
        idx, count, kind = struct.unpack('<IIB', self.take(9))
        check(count <= self.left and (idx == 4294967295 or idx < len(self.names)))
        key = '_' if idx == 4294967295 else self.names[idx]
        keep = keep and (depth == 0 or parent in ('FurnList','Butts','Holes','Cuts') or
                         key in _BRANCHES or key in _KEEP)
        if depth == 1 and key not in ('FurnList', 'Model'):
            keep = False
        value = None
        if kind in (1, 2):
            value = kind == 1
        elif kind in (3, 4, 5, 9):
            value = self.number({3:'B',4:'i',5:'d',9:'q'}[kind])
            if keep and kind == 5:
                check(math.isfinite(value) and abs(value) < 1e9)
        elif kind in (6, 7):
            block = self.take(self.number('I') * (2 if kind == 6 else 1))
            if keep:
                if kind == 6:
                    value = block[:1024].tobytes().decode('utf-16le', 'replace').replace('\x00','')
                elif key in ('Contour','Trajectory','TriData'):
                    value = block
        elif kind not in (0, 8):
            raise ValueError('B3D_FORMAT')
        values, children = {}, []
        for _ in range(count):
            name, number, child = self.node(key, depth + 1, keep)
            if child is not None:
                children.append(child)
            elif number is not None:
                values[name] = number
        if keep:
            return key, value, Node(key, values, children) if count else None
        return None, None, None

    def tree(self):
        tree = self.node()[2]
        check(tree and self.offset == len(self.buf) and tree.get('Model').children)
        return tree


def apply(t, v, point=True):
    return [sum(r[j]*v[j] for j in range(3)) + (r[3] if point else 0) for r in t]


def local(t, v, point=True):
    return [sum(t[j][i]*(v[j]-(t[j][3] if point else 0)) for j in range(3)) for i in range(3)]


def compose(parent, tr):
    if not tr:
        return parent
    x,y,z,w = (tr.get(k, 0) for k in ('Rx','Ry','Rz','Rw'))
    check(min(abs(x*x+y*y+z*z+w*w-1), x*x+y*y+z*z+w*w) < 0.001)
    rotation = [[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)],
                [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)],
                [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]]
    translation = apply(parent, [tr.get(k, 0) for k in 'XYZ'])
    return [[sum(row[j]*col[j] for j in range(3)) for col in zip(*rotation)] + [translation[i]]
            for i, row in enumerate(parent)]


def segments(buf, *, arcs=None):
    size = struct.unpack_from('<I', buf)[0]
    check(0 < size <= 2500)
    at = 4
    lines = []
    for _ in range(size):
        kind = buf[at]
        at += 1
        if kind == 16:
            x,y,u,v = struct.unpack_from('<4d', buf, at)
            at += 32
            line = [(x,y), (u,v)]
        elif kind == 18:
            x,y,u,v,a,b = struct.unpack_from('<6d', buf, at)
            at += 49
            start = math.atan2(v-y, u-x)
            arc = (math.atan2(b-y,a-x) - start + math.pi) % (2*math.pi) - math.pi
            radius = math.hypot(u-x,v-y)
            check(abs(radius-math.hypot(a-x,b-y)) < .05)
            line = [(x+radius*math.cos(start+arc*k/16), y+radius*math.sin(start+arc*k/16)) for k in range(17)]
            if arcs is not None:
                # Preserve native centres and radii for dimensioning. Never fit a
                # circle to the faceted polyline used for display.
                check(0 < abs(arc) < math.pi and .001 <= radius < 1e6)
                arcs.append(((x,y),radius,line[0],line[-1]))
        else:
            raise ValueError('B3D_CURVE')
        check(all(abs(x) < 1e6 and abs(y) < 1e6 for x,y in line))
        lines.append(line)
    check(at == len(buf) or (len(buf)-at == 4*size and not any(buf[at:])))
    return lines


def rounded(values):
    return [round(v, 3) for v in values]


def _rings(lines):
    unused = list(lines)
    rings = []
    while unused:
        chain = list(unused.pop(0))
        while math.dist(chain[0], chain[-1]) > .02:
            m = next(((i,end) for i,s in enumerate(unused) for end in (0,-1)
                      if math.dist(chain[-1],s[end]) < .02), None)
            check(m is not None)
            i,end = m
            line = unused.pop(i)
            chain.extend(line[-2::-1] if end else line[1:])
        if len(chain) >= 4:
            rings.append(chain[:-1])
    check(rings)
    def area(r):
        return abs(sum(x*b-y*a for (x,y),(a,b) in zip(r,r[1:]+r[:1])))
    return sorted(rings, key=area, reverse=True)


def inside(x, y, rings):
    hit = False
    for ring in rings:
        for i, (a,b) in enumerate(ring):
            c,d = ring[i-1]
            if (b>y) != (d>y) and x < a+(c-a)*(y-b)/(d-b):
                hit = not hit
    return hit


def title(raw):
    name = raw.lower()
    for expr, label in (
        ('фальш|бленд','Фальшпланка'), ('фасад','Фасад'), ('дно|днище','Дно'),
        (r'задн|з\.с','Задняя стенка'), ('передн','Передняя стенка'), ('полк','Полка'),
        ('бок|бочок','Боковина'), ('крыш','Крыша'), ('перегород','Перегородка'),
        ('стойк','Стойка'), ('планк','Планка'), ('цокол','Цоколь'), ('столеш','Столешница'),
        ('царг','Царга'), ('двер','Дверь'), ('панел','Панель'), ('ребро','Ребро жёсткости')):
        if re.search(expr,name):
            return label + (' левая' if 'лев' in name and label == 'Боковина' else
                            ' правая' if 'прав' in name and label == 'Боковина' else '')
    return 'Деталь'


def material(raw):
    # No free-form model fields, paths, comments or notes in the anonymous document.
    label = re.search('ЛДСП|ДСП|ЛХДФ|ХДФ|МДФ|HDF|MDF|СТЕКЛО|ФАНЕРА|ДВП|ПВХ|PVC',raw.upper())
    brand = re.search(r'\b(BYSPAN|EGGER|KRONOSPAN|SWISSPAN|SENOSAN)\b',raw.upper())
    code = re.search(r'\b[A-Z]?\d{3,5}[\s_]*(?:ST\d{1,2}|SM|WML|PE|PO|BS|PR|SU|MX|HG)\b',raw.upper())
    return ' '.join(x[0].replace('_',' ') for x in (label,brand,code) if x)


def panel(n, t, parents, number):
    v = n.values
    name = str(v.get('Name',''))[:140]
    thick = float(v['Thick'])
    check(0 < thick <= 500)
    lines = segments(v['Contour'])
    rings = _rings(lines)
    x0,y0 = [min(p[i] for s in lines for p in s) for i in range(2)]
    w,h = [max(p[i] for s in lines for p in s)-m for i,m in enumerate((x0,y0))]
    check(.01 < min(w,h) and max(w,h) <= 50000)
    def xy(p):
        return rounded((p[0]-x0,p[1]-y0))
    origin = apply(t, (x0,y0,0))
    matrix = [[round(a,8) for a in row[:3]]+[round(origin[i],4)] for i,row in enumerate(t)]
    bands = []
    for band in n.get('Butts').children:
        e = band.values
        j = int(e.get('Elem',0))
        if 0 <= j < len(lines):
            bands.append(dict(points=list(map(xy,lines[j])),th=round(float(e.get('Thick',0)),3),
                              material=material(str(e.get('Mat',''))+' '+str(e.get('Sign','')))))
    raw = str(v.get('Mat',''))
    unit = str(parents[-1][0]) if parents else '0'
    props = {k.values.get('Name'):k.values.get('Value') for k in n.get('Params').get('User').all('Var')}
    label = str(props.get('Узел для бирки') or props.get('СБ') or '')
    pos = str(v.get('ArtPos') or '').strip()[:40]
    group = re.match(r'(?i)^\s*([МM]|СТ|Ц)[\s._-]*(\d{1,5})(?=[_ .·-]|$)',name)
    root = str(parents[0][0]) if parents else 'single-'+str(number)
    module = group[1].upper().replace('M','М')+group[2] if group else ''
    key = root + '/' + module
    cuts = []
    for c in n.get('Cuts').children:
        try:
            cuts.extend([list(map(xy,s)) for s in segments(c.values['Trajectory'])])
        except (ValueError,TypeError,KeyError,IndexError,struct.error):
            cuts.append([])
    assembly = ' · '.join(a[1] for a in parents)
    frame = None
    if 'MF.Рамка' in props:
        from .modus_frames import read_card
        frame = read_card(props['MF.Рамка'],w,h,thick)
    return dict(no=number, name=name, pos=pos, art=str(v.get('ID','')), raw=raw[:160], path=assembly[:600],
                label=label[:140], module=module, group=key, unit=unit,
                drawer=bool(re.search('короб под направ|шуф|ящик',assembly.lower())),
                kind=title(name), material=material(raw), matrix=matrix, dim=rounded((w,h,thick)),
                rings=[[xy(p) for p in ring] for ring in rings], edges=bands,
                holes=[], cuts=cuts, **({'frame':frame} if frame else {}))


def intersections(part, holes):
    """Project native hole segments only where they actually cross a solid panel."""
    w,h,z = part['dim']
    mat = part['matrix']
    center = apply(mat,(w/2,h/2,z/2))
    reach = max(w,h,z) + 1
    for index,(origin, direction, radius, depth, bound, scope) in enumerate(holes):
        if bound is not None and bound != part['no']:
            continue
        if scope is not None and not part['group'].startswith(str(scope)+'/'):
            continue
        if max(abs(x-y) for x,y in zip(center,origin)) > reach+depth:
            continue
        p = local(mat, origin)
        d = local(mat, direction, False)
        axis = max(range(3),key=lambda j:abs(d[j]))
        if abs(abs(d[axis])-1) > 0.0001:
            continue
        if any(q < -.02 or q > limit+.02 for i,(q,limit) in enumerate(zip(p,(w,h,z))) if i != axis):
            continue
        entry = (0 if d[axis]>0 else (w,h,z)[axis])
        a = (entry-p[axis])/d[axis]
        if a < -.05 or a >= depth-.02:
            continue
        point = [p[i]+d[i]*a for i in range(3)]
        if not inside(point[0]+d[0]*.05,point[1]+d[1]*.05,part['rings']):
            continue
        length = min(depth-a, (w,h,z)[axis])
        yield index,tuple(rounded([*point,2*radius,length,axis,1 if d[axis]>0 else -1]))


def objects(tree):
    """Same numbering for native hardware, archive upgrades and first import."""
    hardware = {f.values.get('FastID'):f.get('Holes').children for f in tree.get('FurnList').children}
    visited = panels = 0
    def visit(n, t, parents):
        nonlocal visited, panels
        t = compose(t,n.get('Trans').values)
        if n.key == 'Obj':
            visited += 1
            v = n.values
            bound = None
            if 'Contour' in v and 'Thick' in v and v.get('Type') == 4002:
                panels += 1
                check(panels <= MAX_PARTS)
                bound = panels
            holes = []
            for q in hardware.get(v.get('FastID'),[]) + n.get('Holes').children:
                hole = q.values
                depth,r = hole.get('Depth',0),hole.get('Radius',0)
                if 0 < depth <= 5000 and 0 < r <= 500:
                    start = apply(t,[hole.get(k,0) for k in 'XYZ'])
                    direction = apply(t,[hole.get('Dir'+k,0) for k in 'XYZ'],False)
                    holes.append((start,direction,r,depth,bound,parents[0][0] if parents else None))
            yield n,t,parents,visited,bound,holes
            parents = parents+[(visited,str(v.get('Name',''))[:100])]
        for c in n.children:
            if c.key not in ('Butts','Trans','Params','Holes','Cuts','User'):
                yield from visit(c,t,parents)
    yield from visit(tree.get('Model'), IDENTITY, [])


def parse(data, *, visual=None):
    tree = Reader(data).tree()
    parts, holes = [], []
    for n,t,parents,_,bound,batch in objects(tree):
        if bound:
            parts.append(panel(n,t,parents,bound))
        holes.extend(batch)
        check(len(holes) <= 30000)
    check(parts and len(parts)*len(holes) <= 12_000_000)
    groups = defaultdict(list)
    for p in parts:
        p['holes'].extend(dict.fromkeys(b for _,b in intersections(p,holes)))
        groups[p['group']].append(p)
    totals = Counter((p['group'],p['pos']) for p in parts)
    seen = Counter()
    for p in sorted(parts,key=lambda p:(p['matrix'][1][3],p['no'])):
        key = (p['group'],p['pos'])
        seen[key] += 1
        p.update(copy=seen[key], count=totals[key])
    for i, group in enumerate(groups.values(),1):
        for p in group:
            p['module'] = p['module'] or 'Изделие '+str(i)
    if visual is not None:
        from .label_scene import extras
        visual.update(extras(tree, parts))
    return parts
