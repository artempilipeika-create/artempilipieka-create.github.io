"""Extract fitted drawer boards and purchasable components from the supplied FR3D."""
import argparse
import hashlib
import json
import re
from pathlib import Path

from fr3d_reader import cached, child, frame, kit, load, rules, scheme, vals, walk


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


def lengths(model):
    output = []
    for entry in schemes(model, 4):
        raw = kit(entry)
        name = raw['name']
        number = re.search(r'\b(?:NL=|L=|L-)(\d{3})(?!\d)', name)
        if not number:
            raise ValueError(f'No nominal runner length in {name}')
        result = {'length': int(number[1]), 'range': interval_from_rows(raw['rules'])}
        if raw.get('missing_cache'):
            output.append({**result, 'missing': True})
            continue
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
        hardware = [dict(p, unit='set' if p['name'].startswith(('Система ящиков','Внутренний ящик')) else 'pcs')
                    for p in raw['hardware'] if p['article'] and p['article']!='-Отв.']
        if 'AQ LineBox' in name and '\r' in name:
            title, sku = name.rsplit('\r', 1)
            hardware.insert(0,{'name':title,'article':sku,'quantity':1,'unit':'set'})
            for guide in (p for p in raw['hardware'] if p['name'].startswith('AQ LineBox Направляющая,')):
                hardware.append(dict(guide,unit='pcs'))
        output.append({**result, 'minWidth': width, 'height': height, 'boards': boards,
                       'hardware': hardware, 'name': name.replace('\r',' · ')})
    return output


def build(source_dir):
    data = {}
    for key, (title, finish, file) in SOURCES.items():
        path = source_dir/file
        model = child(load(path), 'Model')
        outer = frame(model)
        fixed_lengths = lengths(model)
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
                kits = lengths(source)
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
    args = parser.parse_args()
    args.output.write_text(json.dumps(build(args.source_dir),ensure_ascii=False,separators=(',',':'))+'\n')
