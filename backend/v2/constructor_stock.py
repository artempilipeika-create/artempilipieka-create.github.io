"""Cutting orientation for constructor panels. Never change panel axes in the scene."""
from decimal import Decimal
import re


WHITE_BACK = 'fb7b270e-66ad-5411-affc-5717b1adf0d6'
# Verified unpatterned finishes from the workshop's HDF catalogue. Wood and
# stone finishes without explicit grain metadata keep the original direction.
PLAIN_HDF = re.compile(
    r'(?:л?хдф|l?hdf) (?:kronospan )?(?:[0-9]+(?:[.,][0-9]+)? *(?:мм|mm) )?'
    r'(?:белый|черный|серый(?: u708/u5034)?|светло-серый|бежевый|антрацит|'
    r'ламинированная белая|без покрытия|шлифованная|холодный серый, 1 сторона|'
    r'egger 4mm light grey u708 st9 melamine-faced chipboard)'
    r'(?:[, ]+\d+ *[хx×] *\d+ *(?:мм|mm))?(?: 191)?'
)


def orientation(material):
    stock = material.get('bazis') or material
    grain = stock.get('grain')
    if grain in ('none', 'length', 'width'):
        return grain, grain != 'length' and stock.get('rotation') is not False
    family = (stock.get('family') or stock.get('type') or '').upper()
    if (family in {'HDF', 'ЛХДФ', 'ХДФ'} and stock.get('rotation') is not False
            and stock.get('texture') is not True and grain is None):
        name = ' '.join((stock.get('name') or '').lower().replace('ё', 'е').split())
        if stock.get('texture') is False or PLAIN_HDF.fullmatch(name):
            return 'none', True
    return 'length', False


def back_replacement(materials):
    """Only supersede the retired white back when its exact successor is available."""
    if any(m['variant_id'] == WHITE_BACK for m in materials):
        return None
    matches = [m for m in materials if m.get('bazis_id') == 5306 and m['family'] == 'HDF'
               and tuple(Decimal(m[k]) for k in ('length', 'width', 'thickness')) == (2800, 2070, 3)
               and 'белый' in m['name'].lower() and orientation(m) == ('none', True)]
    return matches[0]['variant_id'] if len(matches) == 1 else None
