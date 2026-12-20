"""Outside frame dimensions, glass, long points of the mitres and Blum load."""
import json
from pathlib import Path


FRAMES = json.loads((Path(__file__).parent / 'cabinet_assets/planner/modus-frames.json').read_text('utf8'))


def glass_size(item):
    profile = FRAMES.get(item.get('blank_front_frame'))
    dx, dy = (profile['dx'], profile['dy']) if profile else (27.5, 27.5)
    # A priced blank may still carry the 3D preview's bounding box.
    # Use the same physical pair as panel_costs, including for legacy Z1.
    if item.get('blank_width_mm') is not None and item.get('blank_length_mm') is not None:
        width, height = float(item['blank_width_mm']), float(item['blank_length_mm'])
    else:
        width, height = item['width'], item['height']
    return round(width - dx, 3), round(height - dy, 3)


def members(code, width, height):
    profile = FRAMES[code]
    for member in ('hingeStile', 'freeStile', 'rail', 'rail'):
        length = (width - profile['start'] - profile['end'] if member == 'rail'
                  else height - 2 * profile['bias'])
        yield profile[member], round(length, 3)


DIVIDERS = {'MZ 01': (19, 19), 'MZ 02': (19, 8), 'MZ 04': (50, 15), 'MZ 13': (45, 8)}
DIVIDER_AREAS = {'MZS 01': 78.81767, 'MZS 02': 24.04514}  # aluminium section, mm²


def handle(item):
    spec = (item.get('assistant_carcass') or {}).get('spec') or {}
    settings = (spec.get('front') or {}).get('hinges') or {}
    return settings.get(item.get('item_id', '').split(':')[-1], {}).get('modusHandle') or {}


def check_option(code, option):
    if option['style'] == 'MZ 13-01':
        if code != 'MZ 13-01' or 'row' in option or 'divs' in option:
            raise ValueError('Для встроенной ручки MZ 13-01 нужно цельное стекло.')
    elif (code not in DIVIDERS or 'center' in option or not option.get('row')
          or option['row'] > len(option.get('divs', []))):
        raise ValueError('Для MZR выберите разделитель и совместимую рамку MZ 01, 02, 04 или 13.')
    for y in option.get('divs', []) + ([option['center']] if 'center' in option else []):
        if abs(round(y, 3) - y) > 1e-8:
            raise ValueError('Высота ручки и оси задаются с точностью до 0,001 мм.')


def rails(code, width, option):
    if not option.get('divs'):
        return
    bar, lip = DIVIDERS[code]
    spacer = 80 if bar > 19 else 0
    for i, _ in enumerate(option['divs'], 1):
        yield 'MZS 01', round(width-2*bar, 3)
        clip = width-2*lip
        if i == option['row']:
            if spacer:
                yield 'MZS 02', spacer
            clip -= 80+spacer
        if clip <= 0:
            raise ValueError('Не хватает места для ручки и накладки.')
        yield 'MZS 02', round(clip, 3)


def panes(item):
    width, length = glass_size(item)
    axes = handle(item).get('divs')
    if not axes:
        return [(width, length)]
    edge = FRAMES[item['blank_front_frame']]['dy']/2
    limits = [edge-5, *axes, edge+length+5]
    return [(width, round(top-bottom-10, 3)) for bottom, top in zip(limits, limits[1:])]


def glass_parts(item):
    pieces = panes(item)
    for i, (w, h) in enumerate(pieces, 1):
        if len(pieces) == 1:
            yield item['item_id'], item['name'], w, h
        else:
            yield f"{item['item_id']}:glass-{i}", f"{item['name']} · стекло {i} снизу", w, h


def hinge_count(code, width, height, mass=None, option=None):
    profile = FRAMES[code]
    if not (200 <= width <= profile['maxW'] and profile['minH'] <= height <= profile['maxH']):
        raise ValueError(f"{code} · ширина створки 200–{profile['maxW']} мм, высота {profile['minH']}–{profile['maxH']} мм.")
    volume = sum(p['area'] * length for p, length in members(code, width, height))
    if profile['grip']:
        volume += 250 * profile['grip']['area']
    option = option or {}
    axes = option.get('divs', [])
    if option:
        check_option(code, option)
        if axes:
            edge = DIVIDERS[code][0]+43
            if (axes[0] <= edge or axes[-1] >= height-edge or
                    any(b-a <= 39 for a, b in zip(axes, axes[1:]))):
                raise ValueError('Проверьте отступ разделителей от уголков и расстояние между осями.')
            volume += sum(DIVIDER_AREAS[sku]*span for sku, span in rails(code, width, option))
        else:
            center = option.get('center', height/2)
            if not max(170, height-1425) <= center <= min(height-170, 1425):
                raise ValueError('Центр хвата MZ 13-01 выходит за пределы хлыста или попадает на запил.')
    area = (width-profile['dx']) * (height-profile['dy']-10*len(axes))
    weight = max(mass or 0, area * .00001 + volume * .0000027)
    for count, (limit, kg) in enumerate(((750, 6), (1500, 12), (2000, 17), (2500, 22)), 2):
        if height <= limit and weight <= kg:
            return count
    raise ValueError(f'{code} · превышен диапазон петель Blum по массе створки.')


def operations(code):
    note = 'Стыки 90°, проверить отступы на образце.' if FRAMES[code]['bias'] else 'Запил 45°.'
    if code in ('MZ 07', 'MZ 17'):
        note += ' Непрозрачная зона склейки.'
    if code in ('MZ 10', 'MZ 12'):
        note += ' Обработка торцов стекла и вклейка.'
    if code.startswith('MF '):
        note += ' Отверстия и зенковки под угловой крепёж расчётные. Проверить на образце.'
    return note + ' В сборке .b3d обработка по осям петель и крепежа.'
