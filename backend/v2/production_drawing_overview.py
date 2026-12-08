"""Orthographic cover illustration with per-pixel visibility and vector callouts."""
from array import array
from collections import defaultdict
from dataclasses import replace
from math import ceil, sqrt
import re

from PIL import Image, ImageColor
from reportlab.lib.colors import white
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase.pdfmetrics import stringWidth

from .production_cover_materials import panel_face_uv
from .production_drawing_geometry import prism
from .production_drawing_layout import TONES, fitted, project_iso, projection_bounds
from .workshop_pdf import MARK


BACKGROUND = (248, 250, 249)
TINTS = {**TONES, 'front':'#e2e8e4', 'body':'#becbcb', 'counter':'#dec7a4',
         'steel':'#9baeb4', 'dark':'#435760', 'appliance_glass':'#344950',
         'sink':'#819ba3', 'profile':'#546972'}
HORIZONTAL = (0, 2, 1)
FRONT = (0, 1, 2)


def fixture_solids(solid, frame):
    """Keep the saved equipment envelopes and draw their visible elements."""
    name = solid.part.get('name')
    if solid.kind not in ('equipment', 'appliance_plan'):
        yield solid
        return
    points = [frame.local(p) for p in solid.points]
    w, h, d = (max(axis)-min(axis) for axis in zip(*points))
    x, y, z = frame.local(solid.center)
    if name == 'Вытяжка' and h > 45:
        # The planner's chimney hood uses a 45 mm canopy and a 220 mm duct.
        yield prism({}, 'steel', (x, y-h/2+22.5, z), (w, 45, d), frame, HORIZONTAL)
        yield prism({}, 'steel', (x, y+22.5, z-d/2+110), (220, h-45, 220), frame, HORIZONTAL)
    elif name in ('Духовка', 'ДШ', 'СВЧ'):
        yield replace(solid,kind='dark')
        yield prism({}, 'appliance_glass', (x, y-h*.08, z+d/2+2), (w*.82, h*.61, 4), frame, FRONT)
        yield prism({}, 'steel', (x, y+h*.24, z+d/2+7), (w*.72, 12, 14), frame, FRONT)
    elif solid.kind == 'appliance_plan':
        is_sink = name == 'Мойка'
        sink = 'dark' if solid.part.get('finish')=='black' else 'steel'
        yield replace(solid,kind=sink if is_sink else 'appliance_glass')
        if is_sink and min(w, d) > 160:
            yield prism({}, 'appliance_glass' if sink=='dark' else 'sink',
                        (x, y+h/2+1, z+24), (w-40, 2, d-105), frame, HORIZONTAL)
            faucet = 'dark' if solid.part.get('faucet_finish')=='black' else 'steel'
            faucet_z = z-d/2+36
            yield prism({}, faucet, (x, y+82, faucet_z), (24, 164, 24), frame, HORIZONTAL)
            yield prism({}, faucet, (x, y+165, faucet_z+47), (24, 23, 116), frame, HORIZONTAL)
    else:
        yield solid


def pieces_for(views):
    for view in views:
        for solid in view.solids:
            yield solid, view.mark, 2 if solid.kind in ('front', 'counter') else 1
        for fixture in view.fixtures:
            if fixture.kind == 'niche' or fixture.kind == 'outline' and view.solids:
                continue
            rank = (2 if fixture.part.get('purpose') == 'niche' else int(fixture.kind == 'outline'))
            for solid in fixture_solids(fixture, view.frame):
                yield solid, view.mark, rank


def face_planes(points):
    """Interpolate depth and any UV coordinates over the same projected face."""
    x,y,*origin = points[0]
    vectors = [(u-x,v-y,*values) for u,v,*values in points[1:]]
    a,b,*right = max(vectors,key=lambda p:p[0]*p[0]+p[1]*p[1])
    e,f,*top = max(vectors,key=lambda p:abs(a*p[1]-b*p[0]))
    area = a*f-b*e
    if abs(area) <= .02:
        return ()
    planes = []
    for z,d,g in zip(origin,right,top):
        dx,dy = ((d-z)*f-b*(g-z))/area,(a*(g-z)-(d-z)*e)/area
        planes.append((dx,dy,z-dx*x-dy*y))
    return planes


def shade_factor(dx, dy):
    light = (.14*dx-.60*dy+.78)/sqrt(1+dx*dx+dy*dy)
    return .80+.22*max(0, light)


class SurfaceBuffer:
    def __init__(self, width, height):
        self.width = width
        self.height = height
        self.depth = array('f', [-float('inf')])*(width*height)
        self.pixel = array('I', [0])*(width*height)
        self.faces = [(0, None, 0, BACKGROUND, None)]

    def face(self, points, piece, mark, rank, kind, finish=None):
        planes = face_planes(points)
        if not planes:
            return
        (dx,dy,base),*uv = planes
        factor = shade_factor(dx,dy)
        color = finish.color if finish and finish.color else ImageColor.getrgb(TINTS.get(kind,TINTS['body']))
        rgb = tuple(min(255,round(v*factor)) for v in color)
        sampling = None
        if uv and finish.levels:
            sampling = (finish.sampler(*uv),bytes(min(255,round(v*factor)) for v in range(256)))
        idx = len(self.faces)
        self.faces.append((piece,mark,rank,rgb,sampling))
        y_first = max(0, ceil(min(p[1] for p in points)-.5))
        y_end = min(self.height, ceil(max(p[1] for p in points)-.5))
        crossings = [[] for _ in range(max(0, y_end-y_first))]
        for a,b in zip(points, points[1:]+points[:1]):
            if a[1] == b[1]:
                continue
            slope = (b[0]-a[0])/(b[1]-a[1])
            lo,hi = sorted((a[1],b[1]))
            for row in range(max(y_first,ceil(lo-.5)),min(y_end,ceil(hi-.5))):
                crossings[row-y_first].append(a[0]+slope*(row+.5-a[1]))
        for row,values in enumerate(crossings,y_first):
            xs = sorted(values)
            z_row = base+dy*(row+.5)
            stride = row*self.width
            for lo,hi in zip(xs[::2],xs[1::2]):
                start = max(0,ceil(lo-.5))
                stop = min(self.width,ceil(hi-.5))
                z = z_row+dx*(start+.5)
                for offset in range(stride+start,stride+stop):
                    if z > self.depth[offset]:
                        self.depth[offset] = z
                        self.pixel[offset] = idx
                    z += dx

    def samples(self):
        samples = defaultdict(lambda:defaultdict(list))
        for y in range(2,self.height,4):
            for x in range(2,self.width,4):
                _,mark,rank,_,_ = self.faces[self.pixel[y*self.width+x]]
                if rank:
                    samples[mark][rank].append((x+.5,y+.5))
        return samples

    def image(self):
        colors = [f[3] for f in self.faces]
        outlines = [tuple(round(c*.79) for c in rgb) for rgb in colors]
        pieces = [f[0] for f in self.faces]
        samplers = [f[4] for f in self.faces]
        tile = []
        width = self.width
        count = len(self.pixel)
        for pos, index in enumerate(self.pixel):
            # One fine line along a visible join, without painting hidden edges.
            if index and (pos%width<width-1 and pieces[self.pixel[pos+1]]!=pieces[index]
                          or pos+width<count and pieces[self.pixel[pos+width]]!=pieces[index]):
                tile.append(outlines[index])
            elif samplers[index]:
                sample,table = samplers[index]
                y,x = divmod(pos,width)
                r,g,b = sample(x+.5,y+.5)
                tile.append((table[r],table[g],table[b]))
            else:
                tile.append(colors[index])
        image = Image.new('RGB',(width,self.height))
        image.putdata(tile)
        return image


def place_markers(samples, width, height, marks):
    occupied = []
    placed = {}
    for mark in marks:
        groups = samples.get(mark)
        if not groups:
            continue
        points = groups[max(groups)]
        mx = sum(p[0] for p in points)/len(points)
        my = sum(p[1] for p in points)/len(points)
        ax,ay = min(points,key=lambda p:(p[0]-mx)**2+(p[1]-my)**2)
        radius = stringWidth(mark, 'SalesBold', 9)+13
        # Pixels have a 2:1 scale to the PDF. Prefer a tag on the visible part.
        offsets = ((0,0),(0,-31),(34,0),(-34,0),(0,31),(0,-62),(64,0),(-64,0),(0,62))
        for dx,dy in offsets:
            x = max(radius,min(width-radius,ax+dx))
            y = max(16,min(height-16,ay+dy))
            bounds = (x-radius,y-16,x+radius,y+16)
            if any(bounds[0]<b[2] and bounds[2]>b[0] and bounds[1]<b[3] and bounds[3]>b[1] for b in occupied):
                continue
            placed[mark] = (x,y,ax,ay)
            occupied.append(bounds)
            break
    return placed


def grain_axis(solid, bounds):
    drawing = solid.part.get('drawing',{})
    if solid.part.get('role')=='blank':
        axis = drawing.get('axis')
        drawer_face = re.search(r':drawer-\d+-\d+-face$',solid.part['id'])
        return 1 if axis=='side' or axis=='front' and not drawer_face else 0
    if drawing.get('nativePolygon'):
        return 0
    w,h,d = (hi-lo for lo,hi in bounds)
    return 1 if solid.kind in ('front','back') or w<min(h,d) else 0


def illustration(views, viewport, *, material=None, alternate=False, marks=None):
    _,_,w,h = viewport
    width,height = round(w*2),round(h*2)
    pieces = list(pieces_for(views))
    if not pieces:
        return None, {}
    reference = next((v for v in views if v.tier == 'lower'),views[0]).frame
    def project(p):
        x,y,z = reference.turn(p,True)
        return project_iso((-x,y,-z) if alternate else (x,y,z))
    bounds = projection_bounds([piece[0] for piece in pieces],project)
    fit,scale = fitted(bounds,(28,28,width-56,height-56))
    surface = SurfaceBuffer(width,height)
    for piece,(solid,mark,rank) in enumerate(pieces,1):
        drawing = solid.part.get('drawing',{})
        variant = drawing.get('visualVariant') or solid.part.get('variant') or ''
        finish = material(str(variant)) if material else None
        textured = finish and finish.levels
        if textured:
            bounds = [(min(axis),max(axis)) for axis in zip(*(solid.frame.local(p) for p in solid.points))]
            (x,_),(y,_),(z,_) = bounds
            origin = (x-drawing.get('textureOffsetX',0),y,z)
            grain = grain_axis(solid,bounds)
        for face in solid.faces():
            pixels = []
            for corner in face:
                x,y,z = project(corner)
                u,v = fit((x,y))
                pixels.append((u,height-v,z*scale))
            if textured:
                coordinates = panel_face_uv(finish,[solid.frame.local(p) for p in face],origin,grain,
                                            worktop=solid.kind=='counter')
                pixels = [point+uv for point,uv in zip(pixels,coordinates)]
            surface.face(pixels,piece,mark,rank,solid.kind,finish)
    ordered = [v.mark for v in views] if marks is None else marks
    return surface.image(),place_markers(surface.samples(),width,height,ordered)


def draw_overview(c, viewport, image, markers):
    if image is None:
        return
    x,y,w,h = viewport
    c.drawImage(ImageReader(image),x,y,w,h)
    sx,sy = w/image.width,h/image.height
    for mark,(px,py,ax,ay) in markers.items():
        cx,cy = x+px*sx,y+h-py*sy
        anchor_x,anchor_y = x+ax*sx,y+h-ay*sy
        width = stringWidth(mark,'SalesBold',9)+12
        c.setStrokeColor(MARK)
        c.setFillColor(MARK)
        if (px-ax)**2+(py-ay)**2 > 16:
            c.setLineWidth(.65)
            c.line(cx,cy,anchor_x,anchor_y)
            c.circle(anchor_x,anchor_y,1.3,fill=1,stroke=0)
        c.setLineWidth(.85)
        c.setStrokeColor(white)
        c.roundRect(cx-width/2,cy-7,width,14,4,fill=1,stroke=1)
        c.setFillColor(white)
        c.setFont('SalesBold',9)
        c.drawCentredString(cx,cy-3,mark)
