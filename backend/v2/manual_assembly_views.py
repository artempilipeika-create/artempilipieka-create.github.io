"""Vector views and callouts for the manual assembly sheet. Layout coordinates in mm, Y down."""
from math import hypot

from reportlab.lib.colors import HexColor
from reportlab.lib.units import mm

from .assembly_documents import EDGE_LABELS, operation_xy, operations, panel_span
from .localized_pdf import stringWidth
from .production_drawing_geometry import convex_hull
from .production_drawing_layout import project_iso
from .workshop_pdf import number


INK = '#103348'
MUTED = '#446078'
BLUE = '#105c98'
TEAL = '#006d65'
ORANGE = '#b7450c'
PURPLE = '#673491'
LINE = '#aec4d2'
PALE = '#eef5f8'
WHITE = '#ffffff'
COLORS = {'П': TEAL, 'Ч': ORANGE, 'О': BLUE, 'У': TEAL, '?': ORANGE, 'В': MUTED, 'З': ORANGE}


def width(value, size, bold=False):
    return stringWidth(str(value), 'SalesBold' if bold else 'Sales', size)


class Page:
    def __init__(self, canvas, wide=False):
        self.c = canvas
        self.w, self.h = (297, 210) if wide else (210, 297)
        canvas.setPageSize((self.w*mm, self.h*mm))

    def text(self, x, y, value, size=3, bold=False, color=INK, align='left', limit=None, angle=0):
        c = self.c
        c.saveState()
        c.translate(x*mm, (self.h-y)*mm)
        if angle:
            c.rotate(angle)
        if limit:
            size *= min(1, limit/max(width(value, size, bold), .01))
        c.setFont('SalesBold' if bold else 'Sales', size*mm)
        c.setFillColor(HexColor(color))
        draw = {'center': c.drawCentredString, 'left': c.drawString, 'right': c.drawRightString}[align]
        draw(0, -size*.32*mm, str(value))
        c.restoreState()

    def rect(self, x, y, w, h, fill, border=None):
        c = self.c
        c.setFillColor(HexColor(fill))
        if border:
            c.setStrokeColor(HexColor(border))
            c.setLineWidth(.16*mm)
        c.rect(x*mm, (self.h-y-h)*mm, w*mm, h*mm, fill=1, stroke=int(bool(border)))

    def link(self, x, y, w, h, key):
        self.c.linkRect('', key, (x*mm, (self.h-y-h)*mm, (x+w)*mm, (self.h-y)*mm),
                        relative=0, thickness=0)

    def line(self, x, y, x1, y1, color=LINE, weight=.16):
        self.c.setStrokeColor(HexColor(color))
        self.c.setLineWidth(weight*mm)
        self.c.line(x*mm, (self.h-y)*mm, x1*mm, (self.h-y1)*mm)

    def poly(self, points, fill, border, alpha=1, weight=.14):
        if len(points) < 3:
            return
        c = self.c
        p = c.beginPath()
        p.moveTo(points[0][0]*mm, (self.h-points[0][1])*mm)
        for x, y in points[1:]:
            p.lineTo(x*mm, (self.h-y)*mm)
        p.close()
        c.saveState()
        c.setLineWidth(weight*mm)
        c.setStrokeColor(HexColor(border))
        c.setFillColor(HexColor(fill))
        if alpha != 1:
            c.setFillAlpha(alpha)
        c.drawPath(p, fill=1, stroke=1)
        c.restoreState()

    def dot(self, x, y, r, color, fill=WHITE):
        self.c.setStrokeColor(HexColor(color))
        self.c.setFillColor(HexColor(fill))
        self.c.setLineWidth(.29*mm)
        self.c.circle(x*mm, (self.h-y)*mm, r*mm, stroke=1, fill=1)

    def arrows(self, x, y, x1, y1, color=BLUE):
        self.line(x, y, x1, y1, color)
        d = hypot(x1-x, y1-y)
        if d < .1:
            return
        a, b = (x1-x)/d, (y1-y)/d
        for u, v, k in ((x, y, 1), (x1, y1, -1)):
            t = k*min(d*.27, 1.65)
            self.poly([(u, v), (u+a*t-b*.36, v+b*t+a*.36), (u+a*t+b*.36, v+b*t-a*.36)], color, color)

    def dim(self, x, y, x1, y1, value):
        self.arrows(x, y, x1, y1)
        vertical = x == x1
        self.text((x+x1)/2-(2 if vertical else 0), (y+y1)/2-(0 if vertical else 2),
                  number(value), 3.1, True, BLUE, 'center', max(7, hypot(x1-x, y1-y)), 90 if vertical else 0)

    def marker(self, x, y, label, key, color=INK):
        span = width(label, 3.1, True)+3
        self.rect(x-span/2, y-2.5, span, 5, color, WHITE)
        self.text(x, y, label, 3.1, True, WHITE, 'center')
        self.link(x-span/2, y-2.5, span, 5, key)


def projection(pieces, project, box):
    x, y, w, h = box
    u, v = zip(*(project(point)[:2] for p in pieces for point in p.solid.points))
    a, b = max(u)-min(u), max(v)-min(v)
    scale = min(w/max(a, .01), h/max(b, .01))
    left = x+(w-scale*a)/2 - min(u)*scale
    bottom = y+(h+scale*b)/2 + min(v)*scale
    return (lambda u, v: (left+u*scale, bottom-v*scale)), scale


def transparent(page, pieces, project, fit):
    for p in sorted(pieces, key=lambda a: project(a.solid.center)[2]):
        fill, stroke = '#c6deea', '#456679'
        if p.level:
            fill, stroke = '#6acad0', TEAL
        elif p.hood:
            fill, stroke = '#fab26f', ORANGE
        elif p.solid.kind in ('foot', 'profile'):
            fill = '#8ea3b1'
        elif p.solid.kind == 'front':
            fill = '#ebf5f8'
        # Draw the actual contour loops and the ends of the extrusions.
        a, b = [[fit(*project(point)[:2]) for point in ring] for ring in p.solid.rings]
        hull = convex_hull(a+b)
        if len(hull) < 3:
            continue
        page.poly(hull, fill, stroke, .57 if p.hood or p.level else .21)
        for ring in (a, b):
            if len(convex_hull(ring)) > 2:
                page.poly(ring, fill, stroke, .12, .09)
        if len(a) < 12:
            for start, end in zip(a, b):
                page.line(*start, *end, stroke, .09)


def short_mark(module, piece):
    return str(piece.mark).removeprefix(module.mark+'-')


def callouts(page, module, targets, project, fit, box):
    x, y, w, h = box
    left, right = [], []
    for p in targets:
        tx, ty = fit(*project(p.solid.center)[:2])
        (left if tx < x+w/2 else right).append((tx, ty, p))
    pitch = min(7.8, max(5.5, h/max(1, (len(targets)+1)//2)))
    radius = min(3.3, pitch/2-.35)
    capacity = max(1, int(h/pitch+.0001))
    # Keep the leaders vertically ordered. If a sheet is unusually dense the
    # complete marks remain in the table rather than printing overlapping labels.
    for a, b in ((left, right), (right, left)):
        while len(a) > capacity and len(b) < capacity:
            p = min(a, key=lambda row: abs(row[0]-x-w/2))
            a.remove(p)
            b.append(p)
    for cx, rows in ((x+4, left), (x+w-4, right)):
        rows.sort(key=lambda row: row[1])
        last = y-pitch/2
        for n, (tx, ty, p) in enumerate(rows[:capacity]):
            cy = max(last+pitch, min(ty, y+h-pitch/2-pitch*(min(capacity, len(rows))-n-1)))
            last = cy
            color = ORANGE if p.hood else PURPLE
            page.line(cx, cy, tx, ty, color, .19)
            page.dot(tx, ty, .35, color, color)
            label = short_mark(module, p)
            if len(label) <= 3:
                page.dot(cx, cy, radius, color)
                page.text(cx, cy, label, 3.15, True, color, 'center', radius*1.72)
            else:
                offset = 0 if cx < tx else -11
                page.rect(cx+offset, cy-2.2, 11, 4.4, WHITE, color)
                page.text(cx+offset+5.5, cy, label, 2.7, True, color, 'center', 10)
            tag = module.tags.get(p.mark)
            if tag:
                dx = cx + (4 if cx < tx else -8)
                page.rect(dx, cy-2, 4, 4, COLORS.get(tag[0], MUTED))
                page.text(dx+2, cy, tag, 2.75, True, WHITE, 'center', 3.6)


def front_openings(page, module, fit):
    shelves = [p for p in module.levels if p.level == 'Полка']
    if not shelves:
        return
    boards = [p for p in module.pieces if p.axis == 'horizontal' and p.solid.drawer is None]
    seen = set()
    for shelf in shelves:
        center = (shelf.low[0]+shelf.high[0])/2
        span = sorted([p for p in boards if p.low[0] < center < p.high[0]], key=lambda p: p.low[1])
        if shelf not in span:
            continue
        at = span.index(shelf)
        for p in span[max(0, at-1):at]+span[at+1:at+2]:
            lo, hi = sorted((p, shelf), key=lambda s: s.low[1])
            bottom, top = lo.high[1], hi.low[1]
            if top <= bottom or (center, bottom, top) in seen:
                continue
            seen.add((center, bottom, top))
            x, y = fit(center, bottom)
            _, y1 = fit(center, top)
            if y-y1 > 6:
                page.dim(x+1.9, y, x+1.9, y1, top-bottom)


def hood_offsets(page, module, fit):
    posts = [p for p in module.pieces if p.side]
    inner = [p for p in module.pieces if p.hood and p.axis == 'side']
    if len(posts) < 2:
        return
    left, right = min(p.high[0] for p in posts), max(p.low[0] for p in posts)
    for level in sorted({(p.low[1], p.high[1]) for p in inner}):
        pair = [p for p in inner if (p.low[1], p.high[1]) == level]
        a, b = min(p.low[0] for p in pair), max(p.high[0] for p in pair)
        for start, end in ((left, a), (b, right)):
            u, v = fit(start, sum(level)/2)
            u1, _ = fit(end, sum(level)/2)
            if u1-u > 8:
                page.dim(u, v, u1, v, end-start)


def side_view(page, module, side, box, pieces, index):
    x, y, w, h = box
    heading = 'Сбоку' + (' · '+side.mark if side else '')
    page.text(x+w/2, y+2, heading, 3.45, True, INK, 'center', w-2)
    project = lambda p: tuple(module.view.frame.local(p)[i] for i in (2, 1, 0))
    points = module.points.get(side.mark, []) if side else []
    base = side.low[1] if side else module.zero
    heights = sorted({point[1] for point in points})
    if not points:
        heights = sorted({round(p.low[1]-base, 5) for p in module.levels if p.low[1] >= base})
    reserve = min(w*.35, 18+5*len(heights))
    fit, scale = projection(pieces, project, (x+reserve, y+14, w-reserve-9, h-25))
    transparent(page, pieces, project, fit)
    x0 = side.low[2] if side else min(p.low[2] for p in pieces)
    x1 = side.high[2] if side else max(p.high[2] for p in pieces)
    top = side.high[1] if side else max(p.high[1] for p in pieces)
    left, y0 = fit(x0, base)
    right, yt = fit(x1, top)
    page.dim(left, yt-4.5, right, yt-4.5, x1-x0)
    page.line(left, yt-5.3, left, yt, BLUE)
    page.line(right, yt-5.3, right, yt, BLUE)
    if y0-yt > 6:
        page.dim(x+w-2, y0, x+w-2, yt, top-base)
        page.line(right, yt, x+w-1, yt, BLUE)
        page.line(right, y0, x+w-1, y0, BLUE)
    page.line(x+3, y0, right, y0, BLUE, .23)
    page.text(x+2, y0+2.4, '0', 3.1, True, BLUE)
    page.text(left-2, y+h-6.4, 'ЗАД', 2.7, True, MUTED, 'right')
    page.text(min(right+2, x+w-13), y+h-6.4, 'ФАСАД', 2.7, True, MUTED)
    page.text(x+w/2, y+h-1.6, ('От низа боковины' if side else 'От низа детали') +
              (' · оси БАЗИС' if points else ' · уровни деталей'), 2.8, True, BLUE, 'center', w-2)
    if len(heights) <= max(6, int(reserve/3.6)):
        for i, height in enumerate(heights):
            xx = left-4-(reserve-10)*(i+1)/len(heights)
            yy = y0-scale*height
            page.arrows(xx, y0, xx, yy, BLUE)
            page.line(xx, yy, right, yy, BLUE)
            label = number(height)
            page.rect(xx-3.7, yy-4.2, width(label, 3.05, True)+1.4, 3.9, WHITE)
            page.text(xx-3, yy-2.3, label, 3.05, True, BLUE)
    for offset, level, *_ in points:
        px, py = right-offset*scale, y0-level*scale
        page.dot(px, py, .86, BLUE)
        page.line(px-1.55, py, px+1.55, py, BLUE)
        page.line(px, py-1.55, px, py+1.55, BLUE)


def board_view(page, piece, top, height):
    part = piece.solid.part
    shop = part['drawing'].get('workshop') or {}
    w, h = panel_span(part)
    if shop.get('width') and shop.get('length'):
        w, h = shop['width'], shop['length']
    if min(w, h) <= 0:
        page.text(105, top+height/2, 'Размеры заготовки уточнить', 3.8, True, ORANGE, 'center')
        return
    scale = min(149/w, (height-39)/h)
    x, y = 105-w*scale/2, top+height/2+2-h*scale/2
    end = y+h*scale
    trim=part.get('site_trim')
    heading='После подрезки · ' if trim else 'Заготовка · '
    page.text(105, top+3, heading+piece.mark+' · проекция на пласть', 3.8, True, INK, 'center')
    page.rect(x, y, w*scale, h*scale, PALE, INK)
    page.dim(x, y-5, x+w*scale, y-5, w)
    page.dim(x-6, y, x-6, end, h)
    if piece.axis in EDGE_LABELS:
        left, right, bottom, upper = EDGE_LABELS[piece.axis]
        page.text(105, y-11, upper+' торец', 3, True, MUTED, 'center')
        page.text(105, end+5, bottom+' торец', 3, True, MUTED, 'center')
        page.text(x-13, (y+end)/2, left+' торец', 3, True, MUTED, 'center', angle=90)
        page.text(x+w*scale+6, (y+end)/2, right+' торец', 3, True, MUTED, 'center', angle=90)
    page.dot(x, end, .65, BLUE)
    page.text(x-2, end+3, 'X0 / Y0', 2.85, True, BLUE, 'right')
    for op in shop.get('through') or []:
        if op.get('kind') == 'manual-opening':
            points = [(x+seg['line'][0]*scale, end-seg['line'][1]*scale) for seg in op['outline']]
            page.poly(points, WHITE, ORANGE, weight=.35)
    for op in operations(part):
        x0, y0, dx, dy = operation_xy(op, w, h)
        key = {'groove': 'П', 'rabbet': 'Ч', 'miter': 'З'}[op['kind']]
        color = COLORS[key]
        page.rect(x+x0*scale, end-(y0+dy)*scale, dx*scale, dy*scale,
                  '#9ddcd5' if key == 'П' else '#f7be94', color)
        ax, ay = x+(x0+dx/2)*scale, end-(y0+dy/2)*scale
        tx, ty = ax+(9 if ax < 105 else -9), ay+(9 if ay < (y+end)/2 else -9)
        page.line(ax, ay, tx, ty, color, .3)
        page.rect(tx-2.5, ty-2.5, 5, 5, color)
        page.text(tx, ty, key, 3.1, True, WHITE, 'center')
    note='Габарит заготовки. Контуры и сквозные отверстия сверить по чертежу детали А3.'
    if trim:
        stock=number(part['length']+trim['length_mm'])+' × '+number(part['width']+trim['width_mm'])
        note='Заготовка '+stock+' мм. Подрезать по месту. Сверить сторону подрезки и кромление.'
    page.text(105, top+height-2, note,2.9, False, ORANGE if trim else MUTED, 'center',188)


def module_views(page, module, top, height):
    pieces = module.pieces + module.fixtures
    if not pieces:
        page.text(105, top+height/2, 'Геометрия не подтверждена · уточнить по исходной модели', 4, True, ORANGE, 'center')
        return
    width_left = 74
    half = height/2
    if len(module.pieces) == 1 and not module.points:
        board_view(page, module.pieces[0], top, height)
        return
    front_targets = [p for p in module.pieces if p.solid.kind != 'front']
    front_ids = {id(p) for p in front_targets[:len(module.pieces)//2]}
    for i, title in enumerate(('В сборе', 'Спереди · без фасадов')):
        y = top+i*half
        page.text(9+width_left/2, y+2, title, 3.45, True, INK, 'center')
        visible = [p for p in pieces if not i or p.solid.kind != 'front'] or pieces
        def project(p):
            x, y, z = module.view.frame.local(p)
            return (x, y, z) if i else project_iso((x, y, z))
        fit, scale = projection(visible, project, (21, y+6+i*7, width_left-24, half-8-i*7))
        transparent(page, visible, project, fit)
        if i:
            left, right = min(p.low[0] for p in visible), max(p.high[0] for p in visible)
            top_edge = max(p.high[1] for p in visible)
            a, b = fit(left, top_edge)
            page.dim(a, b-3.8, a+(right-left)*scale, b-3.8, right-left)
            if any(p.hood for p in visible):
                hood_offsets(page, module, fit)
            else:
                front_openings(page, module, fit)
        chosen = [p for p in module.pieces if (id(p) in front_ids) == bool(i)]
        callouts(page, module, chosen, project, fit, (9, y+5, width_left, half-6))
    page.line(85, top, 85, top+height, LINE)
    sides = module.drill_sides or [None]
    # Two distinct drilling patterns stay separate on the same sheet.
    for n, side in enumerate(sides[:2]):
        count = min(len(sides), 2)
        side_view(page, module, side, (87, top+n*height/count, 114, height/count-1), pieces, n)
