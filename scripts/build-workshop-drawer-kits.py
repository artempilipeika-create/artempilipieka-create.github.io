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
    parts.extend(it for it in hardware(tree) if (it['article'] or '').startswith('ZF7C70E2'))
    parts.sort(key=lambda it: not it['article'].startswith('750.5501S'))
    if not parts or not parts[0]['article'].startswith('750.5501S'):
        raise ValueError('Missing LEGRABOX C 550 runner pair')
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
    return data


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source_dir', type=Path)
    parser.add_argument('--output', type=Path, default=Path('backend/v2/cabinet_assets/planner/workshop-drawer-kits.json'))
    parser.add_argument('--library', type=Path, help='Root of the supplied runner fragments')
    args = parser.parse_args()
    args.output.write_text(json.dumps(build(args.source_dir, args.library),ensure_ascii=False,separators=(',',':'))+'\n')
