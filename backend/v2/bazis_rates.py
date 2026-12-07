"""Use the published BAZIS price and decor match for the selected stock variant."""
from collections import defaultdict
from decimal import Decimal

from .bazis_catalogue import exact_code


def rate(item, *, area=False):
    source = item.get('bazis_price')
    if source is None:
        return None
    result = {'entry_id': None, **source}
    if area and source['unit'] == 'm' and item['kind'] == 'material':
        result['amount'] = str(Decimal(source['amount']) * 1000 / Decimal(item['width']))
        result['unit'] = 'm2'
    return result


def edge_index(items):
    index = defaultdict(list)
    for edge in items:
        if edge.get('article'):
            for decor in edge.get('decor_matches', ()):
                index[decor].append(edge)
    return index


def matching_edge(material, index, *, thickness=None, min_width=None):
    code = exact_code(material.get('decor') or material.get('article'))
    width = max(Decimal(material['thickness']), Decimal(str(min_width or 0)))
    candidates = [i for i in index.get(code, ()) if Decimal(i['width']) >= width
                  and (thickness is None or Decimal(i['thickness']) == Decimal(str(thickness)))]
    return min(candidates, key=lambda i: (
        i.get('bazis_price') is None, Decimal(i['width']),
        Decimal(i.get('bazis_price', {}).get('amount', 0)),
        i['article'], i['edge_id'],
    ), default=None)


def estimate_board(item):
    price = rate(item)
    code = item.get('decor') or item.get('article') or ''
    if not code and item['family'] == 'HDF' and 'БЕЛЫЙ' in item['name'].upper():
        code = 'ЛХДФ БЕЛЫЙ'
    display = {
        'name': item['name'], 'brand': item.get('manufacturer') or '', 'code': code,
        'texture': item.get('structure') or '', 'family': item['family'],
        'thickness': float(item['thickness']), 'variantIds': [item['variant_id']],
        'bazis': item,
    }
    if price:
        display.update(price=price['amount'], price_unit=price['unit'],
                       source=price['source'], date=price['date'])
        if price['unit']=='sheet':
            area=Decimal(item['length'])*Decimal(item['width'])/1_000_000
            display.update(price=str(Decimal(price['amount'])/area),price_unit='m2')
    return display
