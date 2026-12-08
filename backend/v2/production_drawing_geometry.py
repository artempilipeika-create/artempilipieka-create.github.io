"""Placed panel solids shared by the plan, elevations and exploded diagrams."""
from dataclasses import dataclass, field, replace
from math import cos, radians, sin
import re


AXES = 'xyz'
PLANES = {'side': (2,1,0), 'horizontal': (2,0,1), 'front': (0,1,2), 'back': (1,0,2)}


def xyz(values):
    return tuple(float(values.get(k,0)) for k in AXES)


def plus(a,b):
    return tuple(x+y for x,y in zip(a,b))


def minus(a,b):
    return tuple(x-y for x,y in zip(a,b))


@dataclass(frozen=True)
class Frame:
    center: tuple=(0,0,0)
    angle: float=0

    def turn(self, point, inverse=False):
        x,y,z=point
        a=radians(-self.angle if inverse else self.angle)
        return (x*cos(a)-z*sin(a),y,x*sin(a)+z*cos(a))

    def world(self, point):
        return plus(self.center,self.turn(point))

    def local(self, point):
        return self.turn(minus(point,self.center),True)


@dataclass(frozen=True)
class Solid:
    part: dict
    kind: str
    rings: tuple
    drawer: object=None
    frame: Frame=Frame()

    @property
    def points(self):
        return self.rings[0]+self.rings[1]

    @property
    def center(self):
        return tuple((min(axis)+max(axis))/2 for axis in zip(*self.points))

    def faces(self):
        a,b=self.rings
        yield a
        yield b
        for i in range(len(a)):
            j=(i+1)%len(a)
            yield (a[i],a[j],b[j],b[i])

    def shift(self, amount):
        rings=tuple(tuple(plus(p,amount) for p in ring) for ring in self.rings)
        return replace(self,rings=rings,frame=Frame(plus(self.frame.center,amount),self.frame.angle))


@dataclass
class ModuleView:
    data: dict
    tier: str
    frame: Frame
    solids: list=field(default_factory=list)
    fixtures: list=field(default_factory=list)

    @property
    def mark(self):
        return self.data['mark']

    @property
    def name(self):
        return self.data['name'].removeprefix('ИИ · ')

    @property
    def building(self):
        """Shared trim stays visible on its own view with the original part number."""
        normal=self.data.get('size')
        return [s for s in self.solids if not (
            normal and s.kind=='plinth' and s.part.get('length',0)>normal[0]+2)]


def prism(part, kind, center, size, frame, plane, outline=None, drawer=None):
    u,v,w=plane
    outline=outline or [(0,0),(size[u],0),(size[u],size[v]),(0,size[v])]
    def ring(depth):
        points=[]
        for a,b in outline:
            p=list(center)
            p[u]+=a-size[u]/2
            p[v]+=b-size[v]/2
            p[w]+=depth
            points.append(frame.world(p))
        return tuple(points)
    return Solid(part,kind,(ring(-size[w]/2),ring(size[w]/2)),drawer,frame)


def outline_points(segments):
    points=[]
    for segment in segments:
        if 'arc' in segment:
            x,y,a,b,u,v=segment['arc']
            points.extend(((x,y),(a,b),(u,v)))
        else:
            points.append(tuple(segment['line'][:2]))
    return points


def part_kind(part, item):
    key=(part.get('drawing') or {}).get('key','')
    if item and part['role']=='blank':
        meta=item.get('assistant_carcass') or {}
        key=item['item_id'].removeprefix((meta.get('group_id') or '')+':')
    draw=None
    match=re.search(r'(?:^|:)drawer-(\d+)-(\d+)-',key)
    if match:
        draw=tuple(int(value) for value in match.groups())
    elif part.get('drawer') is not None:
        draw=(0,part['drawer'])
    role=part['role']
    if role!='blank':
        return role,draw
    axis=item.get('blank_axis') if item else None
    if axis=='front':
        return 'front',draw
    if draw is not None:
        return 'drawer',draw
    if 'plinth' in key:
        return 'plinth',None
    if axis=='back':
        return 'back',None
    if key.startswith(('shelf','fixed-')) or key in ('oven-support','micro-support','appliance-cap'):
        return 'shelf',None
    return 'body',None


def part_solid(part, item, technical):
    drawing=part.get('drawing') or {}
    if not drawing.get('size') or not drawing.get('position'):
        return None
    size=xyz(drawing['size'])
    if min(size)<=0:
        return None
    center=xyz(drawing['position'])
    kind,drawer=part_kind(part,item)
    frame=Frame()
    if item:
        angle=float(item.get('rotation') or 0)
        if item['module_type']=='blank':
            frame=Frame(center,angle)
            center=(0,0,0)
            if item.get('blank_front_frame')=='Z1':
                size=part['width'],part['length'],part['thickness']
        else:
            frame=Frame((item['x'],technical['levels'][item['item_id']],item['z']),angle)
    elif drawing.get('frame'):
        base=drawing['frame']
        frame=Frame(xyz(base['position']),base['rotation'])
    elif drawing.get('rotation'):
        frame=Frame(center,drawing['rotation'])
        center=(0,0,0)
    native=drawing.get('nativePolygon')
    if native and len(native.get('front',()))>2 and len(native['front'])==len(native['back']):
        rings=tuple(tuple(frame.world(point) for point in native[side]) for side in ('front','back'))
        return Solid(part,kind,rings,drawer,frame)
    if drawing.get('worktopContour'):
        outline=[(x-center[0]+size[0]/2,z-center[2]+size[2]/2) for x,z in drawing['worktopContour']]
        return prism(part,kind,center,size,frame,(0,2,1),outline,drawer)
    shop=drawing.get('workshop') or {}
    axis=shop.get('axis') or drawing.get('axis')
    thin=min(range(3),key=size.__getitem__)
    plane=PLANES.get(axis,(*[i for i in range(3) if i!=thin],thin))
    outline=outline_points(shop.get('outline') or ())
    return prism(part,kind,center,size,frame,plane,outline,drawer)


def view_tier(items, level):
    if not items:
        return 'shared'
    it=items[0]
    model=((it.get('assistant_carcass') or {}).get('spec') or {}).get('kitchenModel') or ''
    kind=it['module_type']
    if kind=='wall_cabinet' or model.startswith('wall-'):
        return 'upper'
    if kind in ('tall_cabinet','wardrobe') or model.startswith('tall-'):
        return 'tall'
    return 'upper' if not model and level>900 and kind=='blank' else 'lower'


def build_views(source):
    technical=source.geometry['technical']
    items={it['item_id']:it for it in source.scene['items']}
    owners={}
    views=[]
    for module in source.modules:
        member=module['items'][0] if module['items'] else {}
        loc=(member.get('assistant_carcass') or {}).get('position') or member
        level=loc.get('elevation_mm')
        if level is None:
            level=technical['levels'].get(member.get('item_id'),0)
        frame=Frame((loc.get('x',0),level,loc.get('z',0)),float(loc.get('rotation') or 0))
        view=ModuleView(module,view_tier(module['items'],level),frame)
        for it in module['items']:
            owners[it['item_id']]=view
        for part in module['parts']:
            if solid:=part_solid(part,items.get(part.get('source_item_id')),technical):
                view.solids.append(solid)
        views.append(view)
    for foot in technical['feet']:
        view=owners.get(foot['item'])
        if view and foot['height']>0:
            frame=Frame() if foot.get('absolute') else view.frame
            view.fixtures.append(prism({},'foot',xyz(foot['position']),(24,foot['height'],24),frame,(0,2,1)))
    for profile in technical['profiles']:
        view=owners[profile['item']]
        frame=Frame() if profile.get('absolute') else view.frame
        rings=tuple(tuple(frame.world(point) for point in ring) for ring in profile['faces'])
        if rings and min(map(len,rings))>2:
            view.fixtures.append(Solid({'mark':profile['name'],'article':profile['article']},'profile',rings))
    for niche in technical['niches']:
        view=owners[niche['item']]
        frame=Frame(xyz(niche),niche['rotation'])
        h,w,d=niche['height'],niche['width'],niche['depth']
        part={'name':niche['name'],'purpose':'niche','width':w,'height':h}
        view.fixtures.append(prism(part,'niche',(0,h/2,0),(w,h,d),frame,(0,2,1)))
        if niche['front']:
            view.fixtures.append(prism(part,'equipment',(0,h/2,d/2+1),(w,h,2),frame,(0,1,2)))
    for it in items.values():
        if it['module_type']=='blank':
            continue
        view=owners[it['item_id']]
        for shape in technical['shapes'].get(it['item_id'],()):
            if shape['role']=='appliance':
                center=(shape['x']+shape['w']/2,shape['y']+shape['h']/2,it['depth']/2+1)
                part={'name':shape.get('label','Техника'),'width':shape['w'],'height':shape['h']}
                view.fixtures.append(prism(part,'equipment',center,(shape['w'],shape['h'],3),view.frame,(0,1,2)))
        if not view.solids and not it.get('bazis_sha256') and not it.get('bazis_file'):
            view.fixtures.append(prism({'variant':it.get('front_variant_id') or it.get('body_variant_id')},
                                       'outline',(0,it['height']/2,0),
                                       (it['width'],it['height'],it['depth']),view.frame,(0,1,2)))
    for fixture in technical['equipment']:
        view=owners.get(fixture['item'])
        if not view:
            continue
        frame=Frame((fixture['x'],fixture['y'],fixture['z']),fixture['rotation'])
        view.fixtures.append(prism({'name':'Мойка' if fixture['kind']=='sink' else 'Варочная панель',
                                   'finish':fixture.get('finish'),'faucet_finish':fixture.get('faucet_finish')},'appliance_plan',
                                   (0,2,0),(fixture['width'],2,fixture['depth']),frame,(0,2,1)))
        if hood:=fixture.get('hood'):
            frame=Frame(xyz(hood),fixture['rotation'])
            view.fixtures.append(prism({'name':'Вытяжка'},'equipment',(0,0,0),
                                       (hood['width'],hood['height'],hood['depth']),frame,(0,1,2)))
    return views,owners


def convex_hull(points):
    pts=sorted(set(points))
    if len(pts)<3:
        return pts
    def side(order):
        result=[]
        for p in order:
            while len(result)>1:
                a,b=result[-2:]
                if (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])>1e-8:
                    break
                result.pop()
            result.append(p)
        return result[:-1]
    return side(pts)+side(reversed(pts))


def box2(points):
    xs,ys=zip(*points)
    return min(xs),min(ys),max(xs),max(ys)
