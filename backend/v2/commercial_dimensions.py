"""One definition of panel dimensions for the cut estimate and both file exports."""
from decimal import Decimal

from .calculation_math import dec, plain


def dimensions(detail):
    length, width = dec(detail['length']), dec(detail['width'])
    allowances = {'length': Decimal(0), 'width': Decimal(0)}
    for side, assignment in detail['edges'].items():
        if edge := assignment.get('edge'):
            axis = 'width' if side in ('L1', 'L2') else 'length'
            allowances[axis] += dec(edge['thickness'])
    if detail.get('size_basis') == 'blank':
        return (length, width), (length + allowances['length'], width + allowances['width'])
    blank = length - allowances['length'], width - allowances['width']
    if min(blank) <= 0:
        raise ValueError('NONPOSITIVE_BLANK_SIZE')
    return blank, (length, width)


def material_area(plan):
    """Deduct each usable retained rectangle at its listed size in the cut plan."""
    area = dec(plan['sheet']['length']) * dec(plan['sheet']['width'])
    full = area * plan['estimated_sheet_count'] / 1_000_000
    offcuts = [r for r in plan['offcuts'] if dec(r['length']) >= 2000 and dec(r['width']) >= 700]
    retained = sum((dec(r['length']) * dec(r['width']) for r in offcuts), Decimal(0)) / 1_000_000
    return plain({'sheet_count':plan['estimated_sheet_count'], 'full_area_m2':full,
                  'retained_area_m2':retained, 'payable_area_m2':full-retained, 'retained_offcuts':offcuts})
