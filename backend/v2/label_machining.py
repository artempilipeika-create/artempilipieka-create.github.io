"""Dimensionable material removed from a BAZIS panel, in its finished local frame.

Only analytic profiles can become manual instructions. The drawing path by
itself is neither the centre line nor the boundary of the finished cut.
"""
from math import isfinite
import struct

from . import label_model as model

EPS = .001
CACHE = 'machining_v1'
UNREADABLE = (ValueError, KeyError, TypeError, IndexError, struct.error, OverflowError)


def rectangle(points):
    if len(points) != 4:
        return False
    return (len(set(map(tuple, points))) == 4 and
            len({p[0] for p in points}) == len({p[1] for p in points}) == 2 and
            all(p[0] == points[i-1][0] or p[1] == points[i-1][1]
                for i, p in enumerate(points)))


def needed(p):
    return bool(p.get('cuts') or len(p['rings']) != 1 or not rectangle(p['rings'][0]))


def limits(points):
    return [[min(axis), max(axis)] for axis in zip(*points)]


def sweep(v, origin, dim):
    """Sweep the actual cross-section along a single straight native path.

    Section X points to the left of the oriented path. Section Y is the
    absolute coordinate across the panel thickness, measured from face 1.
    """
    check = model.check
    check(v.get('Elem', -1) == -1 and not v.get('Thickness') and not v.get('Depth'))
    path = model.segments(v['Trajectory'])
    check(len(path) == 1 and len(path[0]) == 2)
    a, b = path[0]
    along = int(abs(b[1]-a[1]) > EPS)
    across = 1-along
    check(abs(a[across]-b[across]) < .00001 and abs(a[along]-b[along]) > EPS)
    normal = (1 if b[along] > a[along] else -1) * (1 if along == 0 else -1)
    edges = model.segments(v['Contour'])
    check(len(edges) in (3, 4) and all(len(seg) == 2 for seg in edges))
    rings = model._rings(edges)
    check(len(rings) == 1 and len(rings[0]) == len(edges))
    section = [model.rounded((a[across]-origin[across]+normal*x, z)) for x,z in rings[0]]
    box = [None]*3
    box[along] = sorted(model.rounded([a[along]-origin[along], b[along]-origin[along]]))
    box[across], box[2] = limits(section)
    for i, (lo, hi) in enumerate(box):
        check(isfinite(lo) and isfinite(hi) and lo >= -EPS and hi <= dim[i]+EPS and hi-lo > EPS)
        box[i] = [max(0,lo), min(dim[i],hi)]
    def opening(i):
        low, high = box[i][0] == 0, box[i][1] == dim[i]
        check(not (low and high))
        return 1 if low else -1 if high else 0
    side = opening(across)
    through = box[2] == [0, dim[2]]
    face = -1 if through else opening(2)
    check(side or face)
    if len(section) == 3:
        check(side and face and not through)
        # 45 degree mitre with an optional remaining land. A triangular
        # undercut or different angle must never be shown as a square rebate.
        x, y = box[across], box[2]
        check(abs((x[1]-x[0])-(y[1]-y[0])) < EPS)
        corner = [x[int(side < 0)], y[int(face < 0)]]
        check(corner in section and all(q[0] == corner[0] or q[1] == corner[1] for q in section))
        check(len({q[0] for q in section}) == len({q[1] for q in section}) == 2)
        kind = 'bevel'
    else:
        check(rectangle(section))
        kind = 'window' if through else 'edge' if not face else 'rebate' if side else 'groove'
    return dict(kind=kind, box=box, along=along, axis=2 if face else across, sign=face or side)


def profile(lines, arcs, origin, p):
    """Keep machining vertices, without adding dimension marks for arc samples."""
    def xy(q):
        return model.rounded([q[0]-origin[0], q[1]-origin[1]])
    rings = p['rings']
    if len(rings)<=9 and all(rectangle(r) for r in rings):
        result = []
        for r in rings[1:]:
            box = limits(r)
            model.check(all(0 < lo < hi < p['dim'][i] for i,(lo,hi) in enumerate(box)))
            result.append(dict(kind='window', axis=2, sign=-1, along=0,
                               box=box+[[0, p['dim'][2]]]))
        return result
    model.check(len(lines) <= 64 and len(arcs) <= 10)
    pts = sorted({tuple(xy(q)) for line in lines for q in (line[0], line[-1])})
    curves = [[xy(center),round(radius,3),xy(a),xy(b)] for center,radius,a,b in arcs]
    model.check(all(all(0 <= c[axis] <= p['dim'][axis] for axis in (0,1))
                    for c,_,_,_ in curves))
    model.check(all(len({pt[i] for pt in pts}) <= 10 for i in (0,1)))
    return [dict(kind='outline', axis=2, sign=-1, pts=pts, arcs=curves)]


def read(node, p):
    """No customer text, filenames or source profile names enter this cache."""
    missing = dict(kind='check')
    cuts = node.get('Cuts').children
    try:
        model.check(len(cuts) <= 32 and abs(node.values['Thick']-p['dim'][2]) < EPS)
        arcs = []
        lines = model.segments(node.values['Contour'], arcs=arcs)
        bounds = limits(pt for line in lines for pt in line)
        origin = [q[0] for q in bounds]
        model.check(model.rounded([hi-lo for lo,hi in bounds]) == p['dim'][:2])
        result = profile(lines, arcs, origin, p)
    except UNREADABLE:
        return [missing]
    for cut in cuts:
        try:
            result.append(sweep(cut.values, origin, p['dim']))
        except UNREADABLE:
            result.append(missing)
    return result or [missing]
