"""Sanitised views of a released BAZIS scene. The native document stays private."""
from functools import lru_cache
import io
import math
import re
import struct
from PIL import Image

from . import label_machining, label_model as model, material_visuals as catalogue

# The visual index is limited to shipped catalogue records. Uploaded text never
# becomes an asset path, link, markup or a customer-facing material name.
ARTICLE = re.compile(r'(?<![A-Z0-9])([A-Z]?\d{3,5})[\s_]*(ST\d{1,2}|SM|WML|PE|PO|BS|PR|SU|MX|HG|SWN|SWO|PW|TM\d+|PM|PG|FE|SN|SE|GR|WO|AG|MG|BL|MN|AD|AL|RF|FP|KP|NM|MT|SG|SK|PD|NL|CS|GL|AM|MS|SF|AN|RW)(?![A-Z0-9])')
ASSET = re.compile(r'/account/planner/materials/([a-zA-Z0-9_-]+\.(?:jpg|jpeg|webp|png))')
SOFT_ERRORS = (ValueError, KeyError, TypeError, IndexError, OverflowError, struct.error)


def norm(s):
    return ' '.join(s.upper().split())


@lru_cache(maxsize=1)
def sheets():
    matches = {}
    for item in catalogue.user_textures()['variants'].values():
        key = norm(item['name']), norm(item['article']), float(item['thickness'])
        if key in matches and (matches[key] or {}).get('asset') != item['asset']:
            matches[key] = None
        else:
            matches[key] = item
    return matches


@lru_cache(maxsize=512)
def average(asset):
    """Mean colour for print and non-WebGL displays, sampled from the same image."""
    try:
        if asset.startswith('user-'):
            f = io.BytesIO(catalogue.user_texture_bytes(asset))
        else:
            f = catalogue.ROOT/asset
        with Image.open(f) as im:
            im.draft('RGB', (32,32))
            rgb = im.convert('RGB').resize((1,1),Image.Resampling.BOX).getpixel((0,0))
            return '#%02x%02x%02x' % rgb
    except (ValueError,OSError,TypeError):
        return None


def tone(name):
    for desc,colour in ((r'БЕЛ(?:Ы|АЯ|ОЕ)|WHITE','#efefeb'),(r'Ч[ЕЁ]РН|BLACK','#28292a'),
                        ('ГРАФИТ|АНТРАЦИТ','#505457'),('ВАНИЛ','#eee2cc'),('СТАЛЬ|АЛЮМ|ХРОМ','#a9afb3')):
        if re.search(desc,name):
            return colour


@lru_cache(maxsize=4096)
def surface(raw, thickness):
    lines = raw.splitlines() or ['']
    name = norm(lines[0])
    sku = norm(lines[1]) if len(lines)>1 else ''
    record = sheets().get((name,sku,thickness))
    codes = {' '.join(pair) for pair in ARTICLE.findall(name+' '+sku)}
    brands = set(re.findall(r'\b(EGGER|BYSPAN|KRONOSPAN|SWISSPAN|ULTRADECOR|SENOSAN)\b',
                            name.replace('ЭГГЕР','EGGER')))
    code = next(iter(codes)) if len(codes)==1 else ''
    brand = next(iter(brands)) if len(brands)==1 else ''
    if code and not record and len(brands)<=1:
        key = brand+'|'+code if brand and brand!='EGGER' else code
        # Some official EGGER worktop articles have no brand in the BLN.
        if brand or re.fullmatch(r'F\d{3,4} ST\d{1,2}',code):
            record = catalogue.manifest()['decors'].get(key)
            if record and not brand:
                brand = 'EGGER'
    label = (brand+' '+code).strip() if code else ''
    if record:
        url = record.get('texture_url') or record.get('preview_url') or ''
        match = ASSET.fullmatch(url)
        colour = record.get('render_color')
        if not re.fullmatch('#[a-fA-F0-9]{6}',str(colour)) and match:
            colour = average(match[1])
        if match:
            return dict(label=label or 'Декор из каталога',colour=colour or '#c4c5c3',
                        image=url, size=record.get('texture_size_mm') or [1000,1000],
                        rotation=record.get('rotation_deg') or 0,
                        roughness=record.get('roughness',.8),
                        source='texture' if record.get('texture_url') else 'sample')
        if colour:
            return dict(label=label or 'Цвет из каталога',colour=colour,source='colour')
    if 'СТЕКЛ' in name or 'ЗЕРКАЛ' in name:
        return dict(label='Стекло' if 'СТЕКЛ' in name else 'Зеркало',
                    colour='#a5bdc1',source='tone',glass='СТЕКЛ' in name)
    colour = tone(name)
    return dict(label=label or ('Белый' if colour=='#efefeb' else 'Без образца'),
                colour=colour or '#c6c8c6',source='tone' if colour else 'missing')


def coating(part):
    return surface(part.get('raw',''),part['dim'][2])


def profile(v,t):
    length = float(v['Thickness'])
    model.check(.01<=abs(length)<=50000)
    loops = model._rings(model.segments(v['Contour']))
    model.check(sum(map(len,loops))<=4000)
    x,y = (min(p[j] for p in loops[0]) for j in (0,1))
    w,h = (max(p[j] for p in loops[0])-k for j,k in enumerate((x,y)))
    model.check(.001<min(w,h) and max(w,h)<=50000)
    base = model.apply(t,(x,y,min(0,length)))
    return dict(dim=model.rounded([w,h,abs(length)]),profile=True,
                rings=[[model.rounded((a-x,b-y)) for a,b in ring] for ring in loops],
                matrix=[row[:3]+[round(k,3)] for row,k in zip(t,base)],
                colour=tone(norm(str(v.get('Mat','')))) or '#a5aaab')


def triangles(blob,limit):
    """Read only transformed vertices. Discard names, paths, normals and metadata."""
    count = struct.unpack_from('<I',blob)[0]
    model.check(0<count<=512)
    points=[]
    at=4
    for _ in range(count):
        size=struct.unpack_from('<I',blob,at)[0]
        model.check(size<=2048)
        at+=4+2*size
        mat=struct.unpack_from('<16d',blob,at)
        at+=129
        n=struct.unpack_from('<I',blob,at)[0]
        at+=4
        model.check(n<=limit and at+n*112<=len(blob))
        limit-=n
        for i in range(n):
            for j in (0,12,24):
                x,y,z=struct.unpack_from('<3f',blob,at+112*i+j)
                for k in range(3):
                    a=mat[k]*x+mat[4+k]*y+mat[8+k]*z+mat[12+k]
                    model.check(abs(a)<100000)
                    points.append(round(a,2))
        at+=112*n
    model.check(at==len(blob) and points)
    return points


def accessory(v,kind):
    """Classify a fitting without putting free text into shared diagrams."""
    name = norm(str(v.get('Name','')))
    for expr, label in [('РУЧК','Ручка-профиль' if kind==2004 else 'Ручка'),
                        ('ШУРУП|САМОРЕЗ','Шуруп'),('КОНФ[ЕИ]РМАТ','Конфирмат'),
                        ('НАПРАВЛЯЮЩ','Направляющая'),('СТЯЖК','Стяжка'),('ПЕТЛ|SENSYS','Петля'),
                        ('ОПОРА|ОНОВА','Опора'), ('ЦАРГ','Царга'),('ДЕРЖАТЕЛ','Держатель'),
                        ('ПЛАНКА','Планка'),('НАВЕС','Навес'),('ШКАНТ','Шкант')]:
        if re.search(expr,name):
            return label
    return 'Профиль' if kind==2004 else 'Фурнитура'


def extras(tree,parts):
    """Bound visual complexity independently from drilling and cutting."""
    positions,profiles,meshes,instances=[],[],[],[]
    machining={}
    indexed={}
    hardware={f.values.get('FastID'):f.values for f in tree.get('FurnList').children}
    remaining=60000
    visible=350000
    max_points=85000
    missing=0
    visited=0
    fittings={}
    def visit(n,t,root=None):
        nonlocal remaining,visible,max_points,missing,visited
        t=model.compose(t,n.get('Trans').values)
        v=n.values
        kind=v.get('Type') if n.key=='Obj' else None
        if n.key=='Obj':
            visited+=1
            if root is None:
                root=str(visited)
        if kind in (2004,3001):
            pos=str(v.get('ArtPos') or '')
            pos=pos if re.fullmatch(r'[МMЦСТЗ]?\d{1,6}(?:[ .-]\d{1,5})?',pos) else ''
            label=accessory(v,kind)
            if (pos or label!='Фурнитура') and len(fittings)<8000:
                key=(root,label,pos,round(abs(v.get('Thickness',0)),2) if kind==2004 else 0)
                fittings[key]=fittings.get(key,0)+1
        if kind==4002 and 'Contour' in v and 'Thick' in v:
            part=parts[len(positions)]
            if label_machining.needed(part) or n.get('Cuts').children:
                machining[str(part['no'])]=label_machining.read(n,part)
            positions.append(1 if v.get('TexDir')==1 else 2)
        elif kind==2004 and 'Contour' in v:
            try:
                model.check(len(profiles)<1800 and max_points>0)
                p=profile(v,t)
                p.update(root=root,pos=pos,role=label)
                max_points-=sum(map(len,p['rings']))
                profiles.append(p)
            except SOFT_ERRORS:
                missing+=1
        elif kind==3001:
            key=v.get('FastID')
            record=hardware.get(key,{})
            if 'TriData' in record:
                if key not in indexed:
                    try:
                        points=triangles(record['TriData'],remaining)
                        remaining-=len(points)//9
                        indexed[key]=len(meshes)
                        meshes.append(points)
                    except SOFT_ERRORS:
                        indexed[key]=None
                i=indexed[key]
                if i is not None and len(instances)<4000 and visible>=len(meshes[i])//9:
                    visible-=len(meshes[i])//9
                    instances.append(dict(mesh=i,matrix=t,root=root,role=label,pos=pos,
                                          colour=tone(norm(str(v.get('Name','')))) or '#909697'))
                else:
                    missing+=1
        for child in n.children:
            if child.key not in ('Butts','Trans','Params','Holes','Cuts','User'):
                visit(child,t,root)
    visit(tree.get('Model'),model.IDENTITY)
    model.check(len(positions)==len(parts))
    from . import label_hardware, label_install_joints
    assemblies=label_install_joints.prepare(label_hardware.extract(tree,parts),parts,machining,profiles)
    return dict(grain=positions,profiles=profiles,meshes=meshes,instances=instances,skipped=missing,
                fittings=[[*key,n] for key,n in fittings.items()]) | {
                    label_machining.CACHE:machining,label_hardware.CACHE:assemblies}


def whole(parts,extra,selected=None,*,single=False):
    """Rebase the entire set together, with no fields from the workshop or customer."""
    base=[row[3] for row in parts[0]['matrix']]
    def matrix(obj):
        return [r[:3]+[round(r[3]-d,4)] for r,d in zip(obj['matrix'],base)]
    palette=[]
    rows=[]
    indexes={}
    grain=extra.get('grain',[])
    group=parts[selected-1]['group'] if single and selected else None
    root=group.split('/')[0] if group else ''
    shared_root=group and any(p['group']!=group and p['group'].split('/')[0]==root for p in parts)
    for i,part in enumerate(parts):
        if group and part['group']!=group:
            continue
        key=part['raw'],part['dim'][2]
        if key not in indexes:
            indexes[key]=len(palette)
            palette.append(coating(part))
        row=dict(rings=part['rings'],dim=part['dim'],matrix=matrix(part),surface=indexes[key],
                 front=part['kind'] in ('Фасад','Дверь'),grain=grain[i] if i<len(grain) else 0)
        if part['dim'][2]<=.1 and 'НАПОЛНЕНИЕ' in norm(part['raw']):
            row['guide']=True
        if part['drawer'] and not row['front'] and (part['unit']!=part['group'].split('/')[0]
                or re.search('ящик|шуф|box',part['name'],re.I)):
            row['drawer']=True
        if part['no']==selected:
            row['selected']=True
        rows.append(row)
    for p in extra.get('profiles',[]):
        if group and (shared_root or p['root']!=root):
            continue
        rows.append({k:p[k] for k in ('dim','rings','profile','colour')} | {'matrix':matrix(p)})
    instances=[]
    meshes={}
    for a in extra.get('instances',[]):
        if group and (shared_root or a['root']!=root):
            continue
        index=meshes.setdefault(a['mesh'],len(meshes))
        instances.append(dict(mesh=index,colour=a['colour'],matrix=matrix(a)))
    return dict(parts=rows,palette=palette,meshes=[extra['meshes'][i] for i in meshes],instances=instances,
                incomplete=not grain or bool(extra.get('skipped')))
