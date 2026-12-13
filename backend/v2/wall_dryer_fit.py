"""Dryer fit in mm. Keep the cabinet and hinge datums in sync with wall-dryer-fit.js."""
from math import ceil


def dryer_minimum(series, upper, *, inset=False, shelf_drop=0, top_profile=False):
    # The upper hinge axis is 130 mm below the leaf edge. The arm needs
    # another 25 mm clear of the fitting. Touching the boundary is allowed.
    fitting_top = upper + {'MOUNT': 12, 'INOX': 24}.get(series, 45)
    leaf_gap = 30 if top_profile else 1.5 + (18 if inset else 0)
    hinge = ceil(fitting_top + 25 + 130 + leaf_gap)
    opening = ceil(upper + 100 + 18 + shelf_drop)
    return max(hinge, opening), hinge >= opening


def dryer_height_error(series, upper, height, **options):
    minimum, hinge = dryer_minimum(series, upper, **options)
    if height < minimum:
        reason = ('верхняя петля попадает в зону крепления сушки' if hinge
                  else 'над верхним ярусом нужно оставить 100 мм')
        return (f'{series} · {reason}. Высота корпуса {height:g} мм, не хватает {minimum-height:g} мм. '
                f'Увеличьте высоту корпуса до {minimum} мм.')
    return ''


def dryer_depth_error(series, depth, free, low, high=None):
    if low <= free and (not high or free <= high):
        return ''
    required = f'{low}–{high}' if high else f'от {low}'
    delta = (low if free < low else high) - free
    reason, action = ('не хватает', 'Увеличьте') if delta > 0 else ('превышение на', 'Уменьшите')
    return (f'{series} · нужна полезная глубина {required} мм. Сейчас {free:g} мм, '
            f'{reason} {abs(delta):g} мм. {action} глубину боковины до {depth+delta:g} мм.')


def stock_dryer_error(variant, item):
    series = variant.get('dryer', 'mount').upper()
    # Archived MOUNT variants use the 395 mm drilling line above an 18 mm bottom.
    upper = max((row[1] for row in variant.get('dryer_mounts', ())), default=413)
    free = item['depth'] - (14 if variant.get('back') == 'groove' else 0)
    return (dryer_height_error(series, upper, item['height'])
            or dryer_depth_error(series, item['depth'], free, 280))
