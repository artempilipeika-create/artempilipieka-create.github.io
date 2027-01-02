"""Workshop TANDEMBOX and LEGRABOX under-sink assemblies. All distances in millimetres."""
from collections import Counter
import json
from pathlib import Path

KITS = json.loads((Path(__file__).parent / 'cabinet_assets/planner/sink-drawer-kits.json').read_text('utf-8'))


TANDEM = json.loads((Path(__file__).parent / 'cabinet_assets/planner/sink-tandembox.json').read_text('utf-8'))


# Blum 03455919 (M 500) and 09402187 (M 350) include both kinds of cover.
BLACK_M500_SIDES = ('770M5002S Z LI V20CS-M', '770M5002S Z RE V20CS-M')
BLACK_M500_PAIR = '770M5002S Z R+L V1 CS-M'
BLACK_M350_PAIR = '770M3502S Z R+L V1 CS-M'
BLACK_COVERS = ('ZA7.0700.BLABD V1000CS-M', 'ZA7.5700.BTABD V1000CS-M')


def sink_purchase_rows(rows):
    """Match complete black M pairs within one drawer, preserving the workshop BOM."""
    counts = Counter()
    for row in rows:
        if row['qty'] is not None and row['qty'] > 0:
            counts[row['article'], row['unit']] += row['qty']
    pairs = min(counts[sku, 'pcs'] for sku in BLACK_M500_SIDES)
    included = 2 * (pairs + counts[BLACK_M350_PAIR, 'set'])
    consume = {sku: pairs for sku in BLACK_M500_SIDES}
    consume.update({sku: included for sku in BLACK_COVERS})
    for row in rows:
        sku, qty = row['article'], row['qty']
        if row['unit'] != 'pcs' or not consume.get(sku) or qty is None or qty <= 0:
            yield row
            continue
        covered = min(qty, consume[sku])
        consume[sku] -= covered
        if qty > covered:
            yield dict(row, qty=qty-covered)
    if pairs:
        yield dict(article=BLACK_M500_PAIR, unit='set', qty=pairs,
                   name='LEGRABOX pure M 500 · левая и правая царги с заглушками · Карбон чёрный матовый')


def sink_cutout(bottom_width, bottom_depth, model='strip'):
    """Notch from the back measured on the finished drawer base."""
    if model.startswith('tb'):
        wing = 50 + (bottom_width + 75 - 364) // 4
        return bottom_width - 2*wing, bottom_depth - 140
    return bottom_width - 2*111, bottom_depth - 138


def sink_plan(width, height, depth, q):
    mode, finish = q['model'], q['finish']
    paired, strip = mode == 'm', mode == 'strip'
    kits = TANDEM if mode.startswith('tb') else KITS
    lengths = [k['length'] for k in kits.values() if k['kind'] == mode and k['finish'] == finish]
    length = q['guide'] or max((n for n in lengths if n + 5 <= depth), default=0)
    if not 600 <= width <= 1200 or length not in lengths or length + 5 > depth:
        raise ValueError('Проверьте ширину корпуса, глубину и длину ящика под мойку.')
    kit = kits[f'{mode}-{finish}-{length}']
    origin = height - max(q['bowl'] + q['gap'], 120) - kit['frame'][1]
    if origin < 301 or q['pipesDepth'] + q['gap'] > depth - (150 if strip or kits is TANDEM else 0):
        raise ValueError('Под чашей или перед коммуникациями мало места для ящика под мойку.')
    if kits is TANDEM:
        lw = width - 36
        if width > 900 or width % 4 or q['left'] or q['right'] or kit['gap'] and lw > 699:
            raise ValueError('Проверьте ширину TANDEMBOX под мойку и синхронизацию TIP-ON.')
        wing = 50 + (lw-364)//4
        clear = lw - 150 - 2*wing
        if clear < q['pipesWidth'] + 2*(abs(q['offset']) + q['gap']):
            raise ValueError('Сифон или трубы пересекают внутреннюю царгу TANDEMBOX.')
        return {
            'sink-base': (lw-75, length-8-kit['stock'], 'horizontal'),
            'sink-left-rear': (wing-12, 84, 'back'),
            'sink-right-rear': (wing-12, 84, 'back'),
            'sink-bridge': (lw-75-2*(wing-6), 71, 'back'),
        }, [kit], origin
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
    boards, sources, origin = from_spec(spec)
    prefix = str(meta['group_id']) + ':'
    parts = {it['item_id'][len(prefix):]: it for it in scene['items'] if it['item_id'].startswith(prefix)}
    if {key for key in parts if key.startswith('sink-')} != set(boards):
        raise ValueError('Проверьте комплектность шуфляды под мойку.')
    boards['basket-face-1'] = (spec['height']-origin-5, spec['width']-3, 'front')
    for key, dimensions in boards.items():
        part = parts.get(key, {})
        if ((part.get('blank_length_mm'), part.get('blank_width_mm'), part.get('blank_axis')) != dimensions
                or part.get('blank_thickness_mm') != (18 if key == 'basket-face-1' else sources[0].get('stock', 16))):
            raise ValueError('Изменились размеры ящика Blum под мойку. Пересоберите модуль.')
