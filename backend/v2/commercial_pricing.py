"""Rates shared by the commercial material list and each sealed cut calculation."""
from collections import defaultdict
from decimal import Decimal

from . import bazis_rates, financial_profiles as profiles, kitchen_estimate, sheet_price_list, wardrobe_estimate
from .calculation_math import CATEGORIES, dec, money


def published_prices(conn, defaults, release_id, at):
    prices = {}
    sheet_prices = sheet_price_list.for_release(release_id)
    # Include previously unpriced boards when a private list supplies their first price.
    for row in conn.execute("""SELECT item_id,snapshot FROM mf_catalogue_items
        WHERE release_id=%s AND (snapshot ? 'bazis_price'
            OR (%s AND kind='material' AND snapshot ? 'bazis_id'))""", (release_id, bool(sheet_prices))):
        if price := bazis_rates.rate(row['snapshot'], area=True, sheet_prices=sheet_prices):
            prices[str(row['item_id'])] = price
    book = profiles.get(conn,'price',defaults['price_book_id']) if defaults['price_book_id'] else None
    if book and str(book['release_id'])==str(release_id) and profiles.effective(book,at):
        rows = conn.execute('SELECT * FROM mf_sale_price_entries WHERE book_id=%s ORDER BY item_id',
                            (book['book_id'],)).fetchall()
        prices.update((str(r['item_id']),r) for r in rows)
    return book, prices


def saved_boards(book):
    return {str(ident):board for board in book['sheets'] for ident in board.get('variantIds',())}


def saved_board_price(material, boards):
    row=boards.get(str(material.get('variant_id')))
    if row and Decimal(str(row['thickness']))==dec(material['thickness']) and row.get('price') is not None:
        return {'entry_id':None, 'unit':'m2', 'amount':str(row['price']),
                'source':row.get('source'), 'date':row.get('date')}


def material_prices(material, price):
    area=dec(material['length'])*dec(material['width'])/1_000_000
    if price is None or area<=0:
        return {'per_sheet':None, 'per_m2':None}
    amount=dec(price['amount'])
    if price.get('sheet_amount') is not None:
        return {'per_sheet':money(price['sheet_amount']), 'per_m2':money(amount)}
    return {'per_sheet':money(amount*area if price['unit']=='m2' else amount),
            'per_m2':money(amount if price['unit']=='m2' else amount/area)}


def estimate_terms(revision, prices, tariffs, discount):
    book, _, _=wardrobe_estimate.ratebook()
    boards=saved_boards(book)
    matched_edges=defaultdict(list)
    edge_rates=defaultdict(list)
    for row in book['edges']:
        edge_rates[row['brand'],row['code'],row['texture'],Decimal(str(row['width'])),Decimal(str(row['thickness']))].append(row)

    def add_board(material):
        if not material or not material.get('variant_id'):
            return None
        key=str(material['variant_id'])
        if key not in prices and (price:=saved_board_price(material,boards)):
            prices[key]=price
        return boards.get(key)

    for detail in revision.get('details',()):
        material=detail.get('material')
        board=add_board(material)
        if backing:=detail.get('glue_backing'):
            add_board(backing.get('material'))
        if not material:
            continue
        for assignment in detail['edges'].values():
            if not (edge:=assignment.get('edge')) or edge['edge_id'] in prices:
                continue
            width,thickness=dec(edge['width']),dec(edge['thickness'])
            rate_width=36 if detail['route']=='glued_18_18' else dec(material['thickness'])
            if not board and not edge.get('board_colour'):
                continue
            rates_board=board or {'brand':material.get('manufacturer') or '', 'code':material.get('article') or '',
                                 'name':material['name'], 'texture':material.get('structure') or ''}
            exact=edge_rates[rates_board['brand'],rates_board['code'],rates_board['texture'],width,thickness]
            candidates=kitchen_estimate.edge_options(rates_board,thickness,rate_width,exact)
            matched_edges[edge['edge_id']].extend(r for r in candidates if Decimal(str(r['width']))==width
                                                 or (edge.get('board_colour') and width==23 and r['width']==22))
    for ident,candidates in matched_edges.items():
        if candidates:
            row=max(candidates,key=lambda r:Decimal(str(r['price'])))
            prices[ident]={'entry_id':None, 'unit':'m', 'amount':str(row['price']), 'source':row.get('source')}

    for key,source in (('cutting_18','cut18'), ('cutting_hdf','cutHdf'), ('cutting_36','cut36'),
                       ('edge_normal','edgeNormal'), ('edge_complex','edgeComplex'), ('edge_thick','edgeThick'),
                       ('glue','glue18x18'), ('glued_finish_cut','cut36'), ('packaging','pack')):
        if key not in tariffs and (rate:=book['operations'].get(source)) and rate.get('price') is not None:
            tariffs[key]={'entry_id':None, 'amount':str(rate['price']), 'source':rate.get('source')}
    return discount if discount is not None else {key:0 for key in CATEGORIES}
