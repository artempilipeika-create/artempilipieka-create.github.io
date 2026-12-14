"""Use the published BAZIS price and decor match for the selected stock variant."""
from collections import defaultdict
from decimal import Decimal

from . import sheet_price_list
from .bazis_catalogue import exact_code
from .commercial_dimensions import DEFAULT_GLUE_EDGE_WIDTH_MM, LAMINATED_PANEL_MM


def rate(item, *, area=False, sheet_prices=None):
    source = sheet_price_list.lookup(sheet_prices, item) or item.get('bazis_price')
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


def glued_edge(book, variant, thickness, article=''):
    thickness = Decimal(str(thickness))
    mapped = book.get('mappedWideEdges', {}).get(str(variant), ())
    choices = book.get('wideEdgesByArticle', {}).get(article, ()) if article else mapped
    if choices:
        return next((edge for edge in choices if Decimal(str(edge['thickness'])) == thickness), choices[0])
    if article:
        return None
    board = book.get('gluedBoards', {}).get(str(variant))
    if not board:
        return None
    if 'bazis' in board:
        index = book.get('bazisEdges', {})
        return (matching_edge(board['bazis'], index, thickness=thickness, min_width=LAMINATED_PANEL_MM)
                or matching_edge(board['bazis'], index, min_width=LAMINATED_PANEL_MM))
    legacy = [edge for edge in book.get('edges', ()) if edge['width'] in
              (DEFAULT_GLUE_EDGE_WIDTH_MM, DEFAULT_GLUE_EDGE_WIDTH_MM + 1)
              and all(edge.get(key) == board.get(key) for key in ('brand', 'code', 'texture'))]
    exact = [edge for edge in legacy if Decimal(str(edge['thickness'])) == thickness]
    return max(exact or legacy, key=lambda edge: edge['price'], default=None)


def with_glued_edges(book, conn=None, release=None):
    mapped, articles = defaultdict(list), defaultdict(list)
    if conn is not None and release is not None:
        rows = conn.execute('''SELECT e.snapshot, m.variant_id FROM mf_catalogue_items e
            LEFT JOIN mf_material_edge_mappings m ON m.edge_id=e.item_id
            WHERE e.release_id=%s AND e.kind='edge' AND (e.snapshot->>'width')::numeric>=%s
            ORDER BY m.version DESC NULLS LAST,e.item_id''', (release,LAMINATED_PANEL_MM))
        seen = set()
        for row in rows:
            edge, variant = row['snapshot'], row['variant_id']
            if variant:
                mapped[str(variant)].append(edge)
            if edge['edge_id'] not in seen and edge.get('article'):
                seen.add(edge['edge_id'])
                articles[edge['article']].append(edge)
    return {**book, 'gluedBoards': {str(key): board for board in book['sheets'] for key in board.get('variantIds', ())},
            'mappedWideEdges': dict(mapped), 'wideEdgesByArticle': dict(articles)}


def estimate_board(item, sheet_prices=None):
    price = rate(item, sheet_prices=sheet_prices)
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
