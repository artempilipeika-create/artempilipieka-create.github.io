"""One definition of panel dimensions for the cut estimate and both file exports."""
from decimal import Decimal
from uuid import NAMESPACE_URL, uuid5

from .calculation_math import dec, plain

BOARD_COLOUR_NAME = 'В цвет плиты'
GLUED_FINISHED_SIZES = 'Склейка 18+18 · готовые размеры 36 мм'
STANDARD_GLUE_ALLOWANCE_MM = Decimal(10)
LAMINATED_PANEL_MM = Decimal(36)
DEFAULT_GLUE_EDGE_WIDTH_MM = Decimal(42)


def glue_tape_key(variant, thickness, article=''):
    thickness = format(Decimal(str(thickness)).normalize(), 'f')
    return f'{variant or ""}|{thickness}|{article or ""}'


def colour_edge(material, route, release, customer_key, *, selected_tape=None):
    thickness = LAMINATED_PANEL_MM if route == 'glued_18_18' else dec(material['thickness'])
    width, tape = (23, '1') if thickness <= 18 else (max(DEFAULT_GLUE_EDGE_WIDTH_MM, thickness + 4), '1.8')
    if selected_tape is not None:
        tape = format(dec(selected_tape).normalize(), 'f')
    key = material.get('variant_id') or f'customer:{customer_key}'
    label = material.get('article') or material['name']
    return plain({'edge_id': uuid5(NAMESPACE_URL, f'martinforest.by/cutting/colour/{key}/{width}/{tape}'),
                  'name': f'{BOARD_COLOUR_NAME} · {label[:180]}', 'article': '', 'width': width, 'thickness': tape,
                  'catalogue_release': release, 'board_colour': True})


def milling_gauge(thickness):
    """BAZIS workshop setting only. The catalogue tape keeps its actual gauge."""
    return 2 if dec(str(thickness)) == 2 else 1


def dimensions(detail):
    length, width = dec(detail['length']), dec(detail['width'])
    # Only new 3D production snapshots opt in. Keep manually entered cutting
    # orders and previously sealed revisions on their original size basis.
    if detail.get('matched_edge_milling'):
        return (length, width), (length, width)
    allowances = {'length': Decimal(0), 'width': Decimal(0)}
    for side, assignment in detail['edges'].items():
        if (edge := assignment.get('edge')) and assignment.get('clip', True):
            axis = 'width' if side in ('L1', 'L2') else 'length'
            allowances[axis] += dec(edge['thickness'])
    if detail.get('size_basis') == 'blank':
        return (length, width), (length + allowances['length'], width + allowances['width'])
    blank = length - allowances['length'], width - allowances['width']
    if min(blank) <= 0:
        raise ValueError('NONPOSITIVE_BLANK_SIZE')
    return blank, (length, width)


def rectangle_area_m2(rectangle):
    return dec(rectangle['length']) * dec(rectangle['width']) / 1_000_000


def material_area(plan):
    """Deduct each usable retained rectangle at its listed size in the cut plan."""
    full = rectangle_area_m2(plan['sheet']) * plan['estimated_sheet_count']
    offcuts = [r for r in plan['offcuts'] if dec(r['length']) >= 2000 and dec(r['width']) >= 700]
    retained = sum(map(rectangle_area_m2, offcuts), Decimal(0))
    return plain({'sheet_count':plan['estimated_sheet_count'], 'full_area_m2':full,
                  'retained_area_m2':retained, 'payable_area_m2':full-retained, 'retained_offcuts':offcuts})
