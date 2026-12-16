"""Workshop LEGRABOX under-sink assemblies. All distances in millimetres."""
import json
from pathlib import Path

KITS = json.loads((Path(__file__).parent / 'cabinet_assets/planner/sink-drawer-kits.json').read_text('utf-8'))


def sink_plan(width, height, depth, q):
    mode, finish = q['model'], q['finish']
    paired, strip = mode == 'm', mode == 'strip'
    lengths = [k['length'] for k in KITS.values() if k['kind'] == mode and k['finish'] == finish]
    length = q['guide'] or max((n for n in lengths if n + 5 <= depth), default=0)
    if not 600 <= width <= 1200 or length not in lengths or length + 5 > depth:
        raise ValueError('Проверьте ширину корпуса, глубину и длину LEGRABOX под мойку.')
    kit = KITS[f'{mode}-{finish}-{length}']
    origin = height - max(q['bowl'] + q['gap'], 120) - kit['frame'][1]
    if origin < 301 or q['pipesDepth'] + q['gap'] > depth - (150 if strip else 0):
        raise ValueError('Под чашей или перед коммуникациями мало места для LEGRABOX.')
    span = width - 71
    boards = {}
    if strip:
        boards['sink-base'] = (span, length-10, 'horizontal')
        boards['sink-bridge'] = (width-283, 63, 'back')
    for key, sign in (('left', 1), ('right', -1)):
        available = (span-q['pipesWidth'])/2 + sign*q['offset'] - q['gap'] - 11
        if q[key] and (not paired or not 125 <= q[key] <= 155):
            raise ValueError('Ширина дна регулируется только у LEGRABOX M от 125 до 155 мм.')
        wing = (q[key] or max(125, min(155, int(available)))) if paired else 111 if strip else 112
        if wing > available:
            raise ValueError('Сифон или трубы пересекают боковую секцию LEGRABOX.')
        if not strip:
            boards[f'sink-{key}-bottom'] = (wing, length-10, 'horizontal')
        boards[f'sink-{key}-rear'] = (wing-3, 63 if paired else 148, 'back')
    sources = [kit, kit, KITS[f'rail-zn-{length}']] if paired else [kit]
    return boards, sources, origin


def from_spec(spec):
    return sink_plan(spec['width'], spec['height'], spec['depth'], spec['sinkDrawer'])


def check_sink_group(scene, meta):
    spec = meta['spec']
    if not spec['sinkDrawer']['measured']:
        raise ValueError('Подтвердите замеры чаши, сифона и труб в разделе «Мойка» перед выгрузкой.')
    boards, _, origin = from_spec(spec)
    prefix = str(meta['group_id']) + ':'
    parts = {it['item_id'][len(prefix):]: it for it in scene['items'] if it['item_id'].startswith(prefix)}
    if {key for key in parts if key.startswith('sink-')} != set(boards):
        raise ValueError('Проверьте комплектность шуфляды под мойку.')
    boards['basket-face-1'] = (spec['height']-origin-5, spec['width']-3, 'front')
    for key, dimensions in boards.items():
        part = parts.get(key, {})
        if ((part.get('blank_length_mm'), part.get('blank_width_mm'), part.get('blank_axis')) != dimensions
                or part.get('blank_thickness_mm') != (18 if key == 'basket-face-1' else 16)):
            raise ValueError('Изменились размеры LEGRABOX под мойку. Пересоберите модуль.')
