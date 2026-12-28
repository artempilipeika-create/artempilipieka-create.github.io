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


def decor_key(material):
    # Older cards split structure from decor. Never match on the digits alone.
    code = exact_code(material.get('decor') or material.get('article'))
    structure = exact_code(material.get('structure'))
    if structure and code and not code.replace(' ', '').endswith(structure.replace(' ', '')):
        code += ' ' + structure
    return code


def edge_index(items):
    index = defaultdict(list)
    for edge in items:
        if edge.get('article'):
            for decor in edge.get('decor_matches', ()):
                if decor:
                    index[exact_code(decor).replace(' ', '')].append(edge)
    return index


def matching_edge(material, index, *, thickness=None, min_width=None):
    decor = decor_key(material)
    code = decor.replace(' ', '')
    width = max(Decimal(material['thickness']), Decimal(str(min_width or 0)))
    candidates = [i for i in index.get(code, index.get(decor, ())) if Decimal(i['width']) >= width
                  and (thickness is None or Decimal(i['thickness']) == Decimal(str(thickness)))]
    return min(candidates, key=lambda i: (
        i.get('bazis_price') is None, Decimal(i['width']),
        Decimal((i.get('bazis_price') or {}).get('amount', 0)),
        i['article'], i['edge_id'],
    ), default=None)


def panel_edge(book, material, variant, thickness, article=''):
    size = Decimal(str(thickness))
    stock = Decimal(str(material['thickness']))
    choices = (book.get('edgesByArticle', {}).get(article, ()) if article
               else book.get('mappedEdges', {}).get(str(variant), ()))
    for edge in choices:
        if Decimal(str(edge['thickness'])) == size and Decimal(str(edge['width'])) >= stock:
            return edge
    if article or material.get('personal'):
        return None
    minimum = 22 if stock <= 18 else 42 if stock <= 38 else stock
    return matching_edge(material, book.get('bazisEdges', {}), thickness=size, min_width=minimum)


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
        if board['bazis'].get('personal'):
            return None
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
    all_mapped, by_article = defaultdict(list), defaultdict(list)
    if conn is not None and release is not None:
        rows = conn.execute('''SELECT e.snapshot, m.variant_id FROM mf_catalogue_items e
            LEFT JOIN mf_material_edge_mappings m ON m.edge_id=e.item_id
            WHERE e.release_id=%s AND e.kind='edge'
            ORDER BY m.version DESC NULLS LAST,e.item_id''', (release,))
        seen = set()
        for row in rows:
            edge, variant = row['snapshot'], row['variant_id']
            wide = Decimal(str(edge['width'])) >= LAMINATED_PANEL_MM
            if variant:
                all_mapped[str(variant)].append(edge)
                if wide:
                    mapped[str(variant)].append(edge)
            if edge['edge_id'] not in seen and edge.get('article'):
                seen.add(edge['edge_id'])
                by_article[edge['article']].append(edge)
                if wide:
                    articles[edge['article']].append(edge)
    return {**book, 'gluedBoards': {str(key): board for board in book['sheets'] for key in board.get('variantIds', ())},
            'mappedEdges': dict(all_mapped), 'edgesByArticle': dict(by_article),
            'mappedWideEdges': dict(mapped), 'wideEdgesByArticle': dict(articles)}


def describe_edges(conn, release, boards):
    """Attach only the matched public identities. No prices or private mappings."""
    active = [b for b in boards if b.get('variant_id') and b.get('thickness')
              and 10 <= Decimal(str(b['thickness'])) <= 40 and b.get('family') != 'customer']
    if not active or not release:
        return
    codes = sorted({decor_key(b).replace(' ', '') for b in active} - {''})
    variants = [str(b['variant_id']) for b in active]
    rows = conn.execute("""SELECT e.snapshot, m.variant_id FROM mf_catalogue_items e
        LEFT JOIN mf_material_edge_mappings m ON m.edge_id=e.item_id AND m.variant_id=ANY(%s::uuid[])
        WHERE e.release_id=%s AND e.kind='edge' AND
        (m.variant_id IS NOT NULL OR EXISTS (SELECT 1 FROM
           jsonb_array_elements_text(e.snapshot->'decor_matches') AS d(code)
           WHERE replace(upper(d.code),' ','')=ANY(%s::text[])))
        ORDER BY m.version DESC NULLS LAST,e.item_id""", (variants,release,codes))
    mapped, edges = defaultdict(list), {}
    for row in rows:
        edge = row['snapshot']
        edges[edge['edge_id']] = edge
        if row['variant_id']:
            mapped[str(row['variant_id'])].append(edge)
    book = {'mappedEdges': mapped, 'bazisEdges': edge_index(edges.values())}
    sizes = {Decimal(str(e['thickness'])) for e in edges.values()}
    for board in active:
        matched = {}
        for size in sorted(sizes):
            edge = panel_edge(book, board, board['variant_id'], size)
            if edge:
                matched[format(size.normalize(), 'f')] = {key: edge.get(key) for key in
                    ('edge_id','article','name','width','thickness')}
        board['auto_edges'] = matched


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
