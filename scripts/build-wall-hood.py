"""Register the workshop hood cabinet from its exact, unmodified FR3D source."""
import argparse
import hashlib
import json
from pathlib import Path

import numpy as np

from fr3d_reader import child, contour, frame, hardware, load, points_bound, polygons, r, vals, walk


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'backend/v2/cabinet_assets/planner'
SOURCE_NAME = 'ВМД2-600. Под вытяжку без дна.fr3d'
SOURCE_HASH = '0f723ea56bc966f3c8abbd202818668a1a526638b4c5624bd874e9ca55f4149a'


def read_panel(node, matrix):
    value = vals(node)
    name = value['Name']
    local = polygons(value['Contour'])
    faces = [[np.array([(matrix @ [x, y, z, 1])[:3] for x, y in ring]) for ring in local]
             for z in [0, value['Thick']]]
    bounds = points_bound(np.concatenate([faces[0][0], faces[1][0]]))
    role = ('front' if name.startswith('Фасад') else 'back' if name == 'З.С'
            else 'shelf' if name == 'Полка' else 'body')
    cuts = []
    for cut in child(node, 'Cuts')['children']:
        c = vals(cut)
        cuts.append(dict(name=c['Name'], sign=c['Sign'], front=c.get('Front', True),
                         thickness=c['Thickness'], contour=contour(c['Contour']),
                         trajectory=contour(c['Trajectory']), parameters=vals(child(cut, 'Params'))))
    row = dict(key=f"native-{value['ID']}", native_id=value['ID'], name=name, role=role,
               material_name=value['Mat'].split('\r')[0], lo=bounds['lo'], size=bounds['size'],
               axes=[int(np.argmax(np.abs(matrix[:3, i]))) for i in range(3)],
               thickness=value['Thick'], front_vertices=r(faces[0][0]), back_vertices=r(faces[1][0]),
               edges=[vals(edge) for edge in child(node, 'Butts')['children']], cuts=cuts,
               texture_direction=value.get('TexDir'))
    if len(local) > 1:
        row['holes'] = [dict(front=r(front), back=r(back)) for front, back in zip(faces[0][1:], faces[1][1:])]
    if role == 'front':
        row['door_index'] = 0 if name.endswith('Левый') else 1
    return row


def build(source):
    assert source.name == SOURCE_NAME and hashlib.sha256(source.read_bytes()).hexdigest() == SOURCE_HASH
    tree = load(source)
    model = child(tree, 'Model')
    native_frame = frame(model)
    assert native_frame['size'] == [900, 958, 342]
    panels = [read_panel(node, matrix) for node, matrix, _ in walk(model) if vals(node).get('Type') == 4002]
    assert len(panels) == 10 and not any(p['name'] == 'Дно' for p in panels)
    hardware_items = [dict(item, key=f'native-{i}', unit='pcs') for i, item in enumerate(hardware(tree))]
    return dict(id='bazis.' + SOURCE_HASH[:12], source_file=source.name, source_sha256=SOURCE_HASH,
                family='hood', fixed_native=True, rear_inset_mm=0, native_frame=native_frame,
                description='Без дна, две двери, короб воздуховода',
                back=dict(type='groove', thickness=10,
                          material_name=next(p['material_name'] for p in panels if p['role'] == 'back')),
                door_count=2, opening='double', execution='handles', light_system=None, lighting=None,
                panels=panels, profiles=[], hardware_items=hardware_items, native_dependency=None,
                warnings=['Габарит корпуса по фрагменту 900 × 958 × 342 мм. Сверить модель вытяжки, '
                          'воздуховод, высоту монтажа и обработку в БАЗИС перед изготовлением.'])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    row = build(parser.parse_args().source)
    target = ASSETS / 'wall-special-variants.json'
    rows = json.loads(target.read_text(encoding='utf-8'))
    rows = [r for r in rows if r['id'] != row['id']] + [row]
    target.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    # Keep browser mirrors generated from the same donor data.
    script = '/* Static geometry from source-pinned FR3D files. */\nglobalThis.MF_WALL_SPECIAL_VARIANTS='
    (ASSETS / 'wall-special-variants.js').write_text(
        script + json.dumps(rows, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')


if __name__ == '__main__':
    main()
