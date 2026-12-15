"""Extract fitted drawer boards and purchasable components from the supplied FR3D."""
import argparse
import hashlib
import json
import re
import zlib
from pathlib import Path

from fr3d_reader import RichReader, hardware, panelinfo, cached, child, frame, kit, load, rules, scheme, vals, walk


SOURCES = {
    'legrabox-m': ('Blum LEGRABOX pure M', 'Серый Орион', 'LEGRABOX_pure_M Уневерс.fr3d'),
    'legrabox-c': ('Blum LEGRABOX pure C', 'Серый Орион', 'LEGRABOX_pure_C  Серый Орион Универс.fr3d'),
    'legrabox-f': ('Blum LEGRABOX pure F', 'Серый Орион', 'LEGRABOX. PURE_F. Уневерс..fr3d'),
    'legrabox-inner-m': ('Blum LEGRABOX pure M · внутренняя', 'Серый Орион', 'LEGRABOX_PURE M (внут.ящик) Уневерс.fr3d'),
    'legrabox-inner-c': ('Blum LEGRABOX pure C · внутренняя с релингом', 'Серый Орион', 'LEGRABOX_pure_C внутр.ящик,релинг Серый Орион Уневерс.fr3d'),
    'slimbox': ('AKS Slimbox Evolution · с доводчиком', 'Белый', 'Направляющие.Slimbox Evolution  белый.Уневерс..fr3d'),
    'slimbox-push': ('AKS Slimbox Evolution · Push', 'Белый', 'Направляющие.Slimbox Evolution Push белый.Уневерс..fr3d'),
    'slimbox-inner': ('AKS Slimbox Evolution H84 · внутренняя', 'Белый', 'Направляющие.Внутренний ящик Slimbox Evolution H=84 белый.Уневерс.fr3d'),
}
for height in (88, 120, 171, 203):
    SOURCES[f'aq-{height}'] = (f'AQ LineBox H{height}', 'Белый',
                               f'Направляющие.AQ LineBox Белый уневерсальные H={height}. за фасад.fr3d')


def schemes(model, axis):
    for node, _, _ in walk(model):
        if (value := scheme(node)) and vals(value).get('MountDir') == axis:
            yield value


def interval_from_rows(rows):
    minimum = 0
    for row in rows:
        if row['Count'] == 1:
            return [minimum, row['Length']]
        minimum = row['Length']
    raise ValueError('FR3D is missing an active installation interval')


def board_role(name):
    name = name.casefold()
    if name.startswith(('полик', 'дно')):
        return 'bottom'
    if name.startswith(('задняя', 'ст. задн.', 'з/с')):
        return 'rear'
    return None


EXTERNAL_KITS = {
    '117356': 'Slimbox Evolution L-500 H=116 белый PUSH TO OPEN ДСП16мм (117356).fr3d',
    '12.0059': '12.0059 Ящик низкий AQ LineBox NL=350 H=88 белый.fr3d',
}
EXTERNAL_HASHES = {
    EXTERNAL_KITS['117356']: '55c7079ffbc34c66d55015769508fc8f9849e47e55dc7b66e1b0ead60a05ec54',
    EXTERNAL_KITS['12.0059']: '3b849cea131f05669af775e849cf31a0ebe0aa6d0cfb0ef009859bf7c316dcdd',
}

# These two universal LEGRABOX fragments point to a separate local Blum library.
# Pin the layout as well as the name: the 10 mm reference frame is NOT the runner.
LEGRABOX_C_550 = {
    'LEGRABOX_pure_C, L=550_серый ОРИОН.fr3d': '19f2091dd5d9c342d3c7ce05f5032abc1d90cbf85bd8a4aad3929ec0f6dd88e6',
    'LEGRABOX_pure_C внутр. ящик, релинг, L=550_серый ОРИОН.fr3d': '67e38305ff8a4e5bf59b3d6d09930e21b798dd51f05b3d4444e5ee9e9f57d9d8',
}


def legrabox_parts(tree, width):
    # The supplier groups the left and right fittings into one purchased set
    # (4004). Its children are generic assemblies, not extra billable fittings.
    parts = []
    for node, _, _ in walk(child(tree, 'Model')):
        row = vals(node)
        if row.get('Type') == 4004:
            name, article = row['Name'].split('\r')
            parts.append(dict(name=name, article=article, quantity=1, unit='set'))
        if row.get('Type') == 2004:
            name, article = row['Mat'].split('\r')
            parts.append(dict(name=name, article=article, quantity=1, unit='pcs',
                              cutDeduction=round(width - row['Thickness'], 3)))
    # Industrial 500 mm packs use handed components instead of a paired
    # parent. Keep their two covers per side and the actual EXPANDO fittings.
    parts.extend(dict(it, unit='pcs') for it in hardware(tree)
                 if it['article'] and it['article'] != '-Отв.')
    parts.sort(key=lambda it: not it['article'].startswith(('750.', '753.')))
    for prefix in (('750.', '753.'), ('770',), ('ZB7',)):
        selected = [it for it in parts if it['article'].startswith(prefix)]
        if sum(it['quantity'] * (2 if it['unit']=='set' else 1) for it in selected) != 2:
            raise ValueError(f'Incomplete LEGRABOX pair {prefix}')
    return parts


def external_kit(entry, directory):
    # Resolve only known basenames inside the selected workshop library. Never
    # follow paths or execute installation instructions embedded in a fragment.
    name = vals(child(entry, 'PrimObj'))['File'].split('\\')[-1]
    expected = LEGRABOX_C_550.get(name) or EXTERNAL_HASHES.get(name)
    if not directory or not expected:
        return None
    # The complete fittings library also contains other releases with
    # identical basenames. Only the exact approved revision can be used.
    for path in directory.rglob(name):
        b = path.read_bytes()
        if hashlib.sha256(b).hexdigest() == expected:
            break
    else:
        raise ValueError(f'No verified source for {name}')
    blum = name in LEGRABOX_C_550
    reader = RichReader(zlib.decompress(b[b.index(b'\xff\x01x\x9c')+2:]))
    t = reader.node()
    if reader.i != len(reader.b):
        raise ValueError(f'Incomplete fragment {name}')
    model = child(t, 'Model')
    bounds = frame(model)
    panels = []
    for node, transform, key in walk(model):
        if vals(node).get('Type') == 4002 and vals(node).get('Thick', 0) >= 1:
            panel = panelinfo(node, transform, key)
            panels.append({'name': panel['name'], **panel['bounds']})
    fittings = legrabox_parts(t, bounds['size'][0]) if blum else hardware(t)
    return {'frame': bounds, 'panels': panels, 'hardware': fittings,
            'fragment': {'source': name, 'sha': hashlib.sha256(b).hexdigest(),
                         'frame': bounds['size'], **({'frontZ': 0, 'railY': 39} if blum else {})}}


def inner_parts(tree, width, aq=False):
    """Read paired sets and the two profiles which are cross-cut to the clear span."""
    out, profiles = [], []
    for node, _, _ in walk(child(tree, 'Model')):
        row = vals(node)
        if row.get('Type') == 4004:
            name, article = row['Name'].split('\r')
            out.append(dict(name=name, article=article, quantity=1, unit='set'))
        if row.get('Type') == 2004:
            name, article = row['Mat'].split('\r')
            profiles.append(dict(name=name, article=article, quantity=1, unit='pcs',
                                 cutDeduction=round(width - abs(row['Thickness']), 3)))
    for row in hardware(tree):
        if aq:
            if row['name'].startswith('Соединитель передней панели'):
                name, article = row['name'].rsplit(' (Артикул ', 1)
                out.append(dict(name=name, article=article.rstrip(')'), quantity=row['quantity'], unit='pcs'))
            if row['name']=='Шуруп 4х16':
                out.append(dict(row, article='', unit='pcs'))
        elif (row.get('article') or '').startswith(('750.', '753.', '770')):
            # The two 500 mm kits encode separate left and right fittings.
            out.append(dict(row, unit='pcs'))
    if not aq:
        out.sort(key=lambda it: not it['article'].startswith(('750.', '753.')))
    if not out or not profiles or not out[0]['article'].startswith(('12.', '750.', '753.')):
        raise ValueError('Missing inner drawer guides or cross profile')
    return out + profiles


def aq_inner_kits(source_dir):
    groups = {}
    for path in sorted(source_dir.rglob('LineBox*внутренний*.fr3d')):
        match = re.fullmatch(r'LineBox NL=(\d+), H=(88|203) .*внутренний.*\.fr3d', path.name)
        if not match or path.parent.name not in ('Белый', 'Графит'):
            continue
        length, height = map(int, match.groups())
        key = f'aq-inner-{height}' + ('-graphite' if path.parent.name == 'Графит' else '')
        raw = path.read_bytes()
        reader = RichReader(zlib.decompress(raw[raw.index(b'\xff\x01x\x9c')+2:]))
        tree = reader.node()
        model = child(tree, 'Model')
        dims = frame(model)
        w, h, depth = dims['size']
        if reader.i != len(reader.b) or dims['origin'] != [0,0,0] or w != 164 or depth != length+23:
            raise ValueError(f'Unexpected mounting frame in {path.name}')
        boards = {}
        for node, mat, label in walk(model):
            row = vals(node)
            if row.get('Type')!=4002 or row.get('Thick', 0)<1:
                continue
            panel = panelinfo(node, mat, label)
            role = board_role(panel['name'])
            x,y,z = panel['bounds']['lo']
            pw,ph,pd = panel['bounds']['size']
            boards[role] = dict(deduction=round(w-pw,4), x=round(x+(pw-w)/2,4),
                                y=y, z=round(z-depth,4), h=ph, d=pd)
        # Both supplied H88/450 floors stop 9 mm short of the front panel.
        # The LineBox sheet specifies NL-10 with the rear resting on the bottom.
        # Mirror the importer's forward extension in the cutting list.
        if (height, length)==(88,450) and boards['bottom']['d']==431 and boards['bottom']['z']==-458:
            boards['bottom']['d'] = 440
        parts = inner_parts(tree,w,True)
        if (set(boards) != {'bottom','rear'} or boards['bottom']['d']!=length-10
                or boards['rear']['h']!=height-20 or len(parts)!=(5 if height==203 else 4)):
            raise ValueError(f'Unexpected components in {path.name}')
        fragment = dict(source=path.name,sha=hashlib.sha256(raw).hexdigest(),frame=dims['size'])
        # Open lower bound in drawerKit. The supplied frame includes the inner front.
        groups.setdefault(key,[]).append(dict(length=length,range=[depth-1,depth+49 if length<550 else 1200],
            minWidth=w,height=h,boards=boards,hardware=parts,fragment=fragment,name=path.stem))
    if len(groups)!=4:
        raise ValueError('Expected AQ LineBox H88/H203 in white and graphite')
    for key in sorted(groups,key=lambda k:('203' in k,k)):
        kits = sorted(groups[key],key=lambda it: -it['length'])
        if [it['length'] for it in kits]!=[550,500,450,400,350,300]:
            raise ValueError(f'Incomplete lengths for {key}')
        title = 'AQ LineBox ' + ('H203 · внутренняя с релингом' if '203' in key else 'H88 · внутренняя')
        yield key, dict(name=title,finish='Графит' if 'graphite' in key else 'Белый',inside=True,hiddenOnly=True,
                        sizes=[dict(range=[0,1000], nativeHeight=kits[0]['height'], kits=kits)])


def lengths(model, directory=None):
    output = []
    for entry in schemes(model, 4):
        raw = kit(entry)
        name = raw['name']
        number = re.search(r'\b(?:NL=|L=|L-)(\d{3})(?!\d)', name)
        if not number:
            raise ValueError(f'No nominal runner length in {name}')
        result = {'length': int(number[1]), 'range': interval_from_rows(raw['rules'])}
        if raw.get('missing_cache'):
            resolved = external_kit(entry, directory)
            if not resolved:
                output.append({**result, 'missing': True})
                continue
            raw.update(resolved)
            result['fragment'] = resolved['fragment']
        width, height, depth = raw['frame']['size']
        axis_z = depth if depth > 100 else 0
        boards = {}
        for panel in raw['panels']:
            role = board_role(panel['name'])
            if not role:
                continue
            x, y, z = panel['lo']
            w, h, d = panel['size']
            # The cached kits describe their own test width. Retain the deductions
            # and front mount datum, with the transverse centre relative to the opening.
            boards[role] = {
                'deduction': round(width-w, 4), 'x': round(x+(w-width)/2, 4),
                'y': y, 'z': round(z-axis_z, 4), 'h': h, 'd': d,
            }
        if set(boards) != {'bottom', 'rear'}:
            raise ValueError(f'Incomplete furniture boards in {name}')
        hardware = [dict(p, unit=p.get('unit', 'set' if p['name'].startswith(('Система ящиков','Внутренний ящик')) else 'pcs'))
                    for p in raw['hardware'] if p['article'] and p['article']!='-Отв.']
        if name.startswith('LEGRABOX_pure_') and not raw.get('missing_cache'):
            parse = inner_parts if 'внутр.' in name else legrabox_parts
            hardware = parse(cached(entry), width)
        if 'AQ LineBox' in name and '\r' in name:
            title, sku = name.rsplit('\r', 1)
            hardware.insert(0,{'name':title,'article':sku,'quantity':1,'unit':'set'})
            for guide in (p for p in raw['hardware'] if p['name'].startswith('AQ LineBox Направляющая,')):
                hardware.append(dict(guide,unit='pcs'))
        output.append({**result, 'minWidth': width, 'height': height, 'boards': boards,
                       'hardware': hardware, 'name': name.replace('\r',' · ')})
    return output


def build(source_dir, directory=None):
    data = {}
    for key, (title, finish, file) in SOURCES.items():
        path = source_dir/file
        if not path.is_file():
            matches = list(source_dir.rglob(file))
            if not matches or len({hashlib.sha256(f.read_bytes()).digest() for f in matches}) != 1:
                raise ValueError(f'No unique universal source for {file}')
            path = matches[0]
        model = child(load(path), 'Model')
        outer = frame(model)
        fixed_lengths = lengths(model, directory)
        if key == 'legrabox-c':
            # The external donor has a gap above 454 until the 450 runner
            # becomes available (>464). Leave the extra space at the rear.
            small = next(x for x in fixed_lengths if x['length'] == 400)
            larger = next(x for x in fixed_lengths if x['length'] == 450)
            if small['range'][1] < larger['range'][0]:
                small['maxSourceDepth'] = small['range'][1]
                small['range'][1] = larger['range'][0]
        heights = [{'range': [0, 1000], 'nativeHeight': outer['size'][1], 'kits': fixed_lengths}]
        if key.startswith('slimbox'):
            heights = []
            seen = set()
            for entry in schemes(model, 1):
                if key=='slimbox-inner' and 'H=84' not in vals(child(entry,'PrimObj')).get('Name',''):
                    continue
                span = interval_from_rows(rules(entry))
                if tuple(span) in seen:
                    continue
                source = child(cached(entry), 'Model')
                kits = lengths(source, directory)
                if not kits:
                    continue
                seen.add(tuple(span))
                rule_height = round(span[0]+1, 3)
                heights.append({'range': span, 'nativeHeight': rule_height, 'kits': kits})
            if not heights:
                raise ValueError(f'Missing side height selection in {file}')
        data[key] = {'name': title, 'finish': finish, 'inside': 'inner' in key,
                     'source': file, 'sha': hashlib.sha256(path.read_bytes()).hexdigest(),
                     'frame': outer['size'], 'sizes': heights}
    data.update(aq_inner_kits(source_dir))
    return data


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source_dir', type=Path)
    parser.add_argument('--output', type=Path, default=Path('backend/v2/cabinet_assets/planner/workshop-drawer-kits.json'))
    parser.add_argument('--library', type=Path, help='Root of the supplied runner fragments')
    args = parser.parse_args()
    args.output.write_text(json.dumps(build(args.source_dir, args.library),ensure_ascii=False,separators=(',',':'))+'\n')
