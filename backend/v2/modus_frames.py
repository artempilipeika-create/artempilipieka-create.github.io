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


def hinge_count(code, width, height, mass=None):
    profile = FRAMES[code]
    if not (200 <= width <= profile['maxW'] and profile['minH'] <= height <= profile['maxH']):
        raise ValueError(f"{code} · ширина створки 200–{profile['maxW']} мм, высота {profile['minH']}–{profile['maxH']} мм.")
    volume = sum(p['area'] * length for p, length in members(code, width, height))
    if profile['grip']:
        volume += 250 * profile['grip']['area']
    weight = max(mass or 0, (width - profile['dx']) * (height - profile['dy']) * .00001 + volume * .0000027)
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
    return note + ' Фасонная выборка и зенковка отдельно по схеме петли.'
