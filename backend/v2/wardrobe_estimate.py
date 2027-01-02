"""A dated wardrobe quotation, built from the same panel geometry and BOM as production."""
from . import modus_by, modus_frames, modus_frame_estimate
import base64
import gzip
import hashlib
import json
import os
import re
from collections import defaultdict
from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP
from functools import lru_cache
from pathlib import Path
from zoneinfo import ZoneInfo

from . import kitchen_estimate as kitchen
from . import bazis_rates, catalogue, edging, sheet_price_list, sink_drawers
from . import panel_tapes
from .kitchen_worktop import WORKTOP, WORKTOP_ID
from .kitchen_worktop import with_default_worktops
from . import constructor_stock, sheet_estimator
from . import panel_grain
from .commercial_dimensions import DEFAULT_GLUE_EDGE_WIDTH_MM, STANDARD_GLUE_ALLOWANCE_MM, glue_tape_key
from .estimate_market import stock_price_key, named_price
from .execution_drafts import reference_geometry
from .estimate_drilling import drill_key
from .material_prices import GLASS_MATERIALS, glass_price_key, HARDWARE_UNITS, hardware_price_key
from .sales_hardware import module_hardware, purchasing_rows
from .assistant_model import HANGERS, hanger_article, WALL_DRYERS, LOWER_DRYERS
from .three_d_document import WARDROBE_RODS, rod_host_key, with_installed_drawer_depths
from .wardrobe_lighting_kit import project_lighting_kits, pack_lengths

DATA = Path(__file__).with_name('estimate_data')
GROUPS = {'hardware': 'Фурнитура', 'materials': 'Материалы', 'work': 'Работы'}
INSTALLATION_TITLE = 'Монтаж'
AGREED_SERVICES = {'assembly': 'Сборка', 'delivery': 'Доставка', 'installation': INSTALLATION_TITLE}
UNITS = {'m': 'м', 'm2': 'м²', 'pcs': 'шт.', 'pair': 'пар', 'set': 'компл.'}
CUT = dict(kerf_mm='4.4', trim_left_mm=10, trim_right_mm=10, trim_top_mm=10, trim_bottom_mm=10)
CENT = Decimal('0.01')


def decimal(value):
    return Decimal(str(value))


def cents(value):
    return value.quantize(CENT, rounding=ROUND_HALF_UP)


def data_file(name):
    return json.loads((DATA / (name + '.json')).read_text())


@lru_cache(maxsize=1)
def ratebook():
    fragments = [v for k, v in sorted(os.environ.items()) if k.startswith('MF_WARDROBE_RATES_PART_')]
    book = data_file('materials')
    if fragments:
        book.update(json.loads(gzip.decompress(base64.b64decode(''.join(fragments), validate=True))))
    # Timberland, tariff 16 for 10–18 mm board. BYN per metre, VAT included.
    book['operations'].setdefault('sink-u-cut', dict(
        name='П-образный вырез под сифон · фрезеровка ЛДСП 16 мм', unit='м', price=11.60,
        date='2026-12-16', source='https://timbel.info/wp-content/uploads/2026/11/prajs-uslugi-14.09.26-gomelminsk-na-sajt.pdf#page=1'))
    for key in ('glass:z1:4', 'glass:shelf:4'):
        book.setdefault('glassRates', {}).setdefault(key, dict(
            price=39, date='2026-11-03', source='https://timbel.info/wp-content/uploads/2026/11/prajs-timberland-.xlsx'))
    operations = book['operations']
    operations.setdefault('glass-cut-4', dict(
        name='Распил стекла 4 мм по периметру', unit='м', price=0.64, date='2026-12-16',
        source='https://timbel.info/wp-content/uploads/2026/11/prajs-uslugi-14.09.26-gomelminsk-na-sajt.pdf#page=2'))
    operations.setdefault('drill:z1:6:blind', dict(
        name='Присадка Ø6 · алюминиевая рамка Z-1', unit='шт.', price=0.44,
        date='2026-12-16', source='Мартин Форест · присадка рамки Z-1'))
    operations.setdefault('cutPostforming38', dict(
        name='Раскрой постформинга 38 мм', unit='м', price=1.70,
        date='2026-12-16', source='Мартин Форест · раскрой постформинга'))
    for kind, title in [('sink', 'мойку'), ('hob', 'варочную панель')]:
        operations[f'{kind}-worktop-cutout'] = dict(
            name=f'Вырез в столешнице под {title} · входит в монтаж', unit='шт.', price=0,
            date='2026-12-16', source='Мартин Форест · монтаж кухни')
    # Timberland item 10, per board operation including VAT. Keep shop-specific tariffs.
    for diameter in (2, 6, 10):
        operations.setdefault(f'drill:{diameter}:blind', dict(
            name=f'Присадка Ø{diameter}, глухое', unit='шт.', price=0.44, date='2026-12-16',
            source='https://timbel.info/wp-content/uploads/2026/11/prajs-uslugi-14.09.26-gomelminsk-na-sajt.pdf#page=2'))
    supplier = 'https://timbel.info/wp-content/uploads/2026/11/prajs-uslugi-14.09.26-gomelminsk-na-sajt.pdf#page=2'
    operations.setdefault('drill:25:blind', dict(
        name='Присадка FLAT Ø25', unit='шт.', price=2.13, date='2026-12-17', source=supplier,
        reference='фрезеровке чашки в плите'))
    for key, title, price in (
        ('drill:26:blind', 'Чашка петли MINI Ø26', 2.13),
        ('drill:3:through', 'Присадка Ø3, сквозное', 0.44),
        ('operation:countertop-euro', 'Еврозапил постформинга · один стык', 46.12),
    ):
        operations.setdefault(key, dict(name=title, unit='шт.', price=price, date='2026-12-17', source=supplier))
    operations['operation:countertop-standard'] = dict(
        name='Обычный стык столешницы · входит в монтаж', unit='шт.', price=0,
        date='2026-12-17', source='Мартин Форест · монтаж кухни')
    book = edging.with_rates(book, edging.DEFAULT_RATES, edging.SOURCE)
    prices = data_file('hardware')
    book.setdefault('frameZ1', prices['Z1'])
    for sku, product in list(prices.items()):
        if vendor_article := product.get('vendorArticle'):
            prices.setdefault(vendor_article, product)
    return bazis_rates.with_glued_edges(book), prices, data_file('drilling')


def rates_for_catalogue(conn, release=None):
    base, prices, drilling = ratebook()
    base = edging.with_rates(base, edging.current_rates(conn))
    release = release or catalogue.active(conn)
    if not release:
        return base, prices, drilling
    items = conn.execute("""SELECT snapshot FROM mf_catalogue_items
        WHERE release_id=%s AND snapshot ? 'bazis_id' ORDER BY item_id""", (release,))
    materials, edges = [], []
    for row in items:
        item = row['snapshot']
        (materials if item['kind']=='material' else edges).append(item)
    if not materials and not edges:
        return bazis_rates.with_glued_edges(base,conn,release), prices, drilling
    sheet_prices = sheet_price_list.for_release(release)
    sheets = [bazis_rates.estimate_board(item, sheet_prices) for item in materials]
    widths = {item['variant_id']: [item['length'], item['width']] for item in materials}
    standard = next((board for board in sheets if board['family']=='countertop'
                     and board['code']==WORKTOP['article'] and board['thickness']==38
                     and widths[board['variantIds'][0]]==['4100','600']), None)
    if standard:
        standard['variantIds'].append(WORKTOP_ID)
        widths[WORKTOP_ID] = ['4100','600']
    replacement = constructor_stock.back_replacement(materials)
    if replacement:
        # Preserve the saved project and its personal price key.
        next(s for s in sheets if replacement in s['variantIds'])['variantIds'].append(constructor_stock.WHITE_BACK)
        widths[constructor_stock.WHITE_BACK] = widths[replacement]
    updated = set(widths)
    previous = [{**board, 'variantIds': [i for i in board.get('variantIds', ()) if i not in updated]}
                for board in base['sheets']]
    book = {**base, 'sheets': sheets+previous, 'sheetFormats': {**base.get('sheetFormats',{}), **widths},
            'backReplacement': replacement, 'bazisEdges': bazis_rates.edge_index(edges),
            'worktopEdge': next((e for e in edges if e.get('bazis_id') == 46426
                                 and e.get('article') == 'В цвет столешницы'
                                 and decimal(e['width']) == 42 and decimal(e['thickness']) == 1), None)}
    return bazis_rates.with_glued_edges(book,conn,release), prices, drilling


class Lines:
    def __init__(self, breakdown=None, market=None):
        self.breakdown = breakdown
        self.market = market
        self.groups = {group: {} for group in GROUPS}
        self.glue_widths = {}
        self.source = None
        self.coupe_body = False
        self.sources = defaultdict(list)
        self.stock_conflicts = []
        self.details = None

    def add(self, group, key, name, qty, unit, rate=None, *, record=None, reason=None, article=None, photo=None,
            price_key=None, sheet_area=None, price_scope=None):
        if qty == 0:
            return
        if self.breakdown:
            self.breakdown.track(group,key,qty)
        self.sources[group, key].append((self.source, qty))
        rows = self.groups[group]
        if key in rows:
            row = rows[key]
            row['qty'] = None if qty is None or row['qty'] is None else row['qty'] + decimal(qty)
            if row['qty'] is None:
                row.pop('priceable', None)
            return
        record = record or {}
        rows[key] = dict(key=key, name=name, qty=None if qty is None else decimal(qty), unit=unit,
                         rate=None if rate is None else decimal(rate), article=article, photo=photo,
                         source=record.get('source'), checked=record.get('date'), photoSeries=bool(record.get('photoSeries')),
                         reason=reason or ('Требуется цена' if rate is None else None))
        if record.get('reference'):
            rows[key]['reference'] = record['reference']
        # A local supplier card remains available even when the manager replaces
        # the reference rate. A price analogue alone is not an order link.
        vendor = record.get('supplier')
        if not vendor and not record.get('reference'):
            vendor = modus_by.supplier(record.get('source'))
        if vendor:
            rows[key]['supplier'] = vendor
        if group=='hardware' and qty is not None:
            code = article or ('Z1' if key=='frame-z1' else None)
            if code=='05.0360':
                code += '/base' if 'база' in name.lower() else '/stem'
            price_key = hardware_price_key(code, HARDWARE_UNITS.get(unit))
        if group=='work' and self.market is not None and rate is None and qty is not None and (
                not reason or reason=='Требуется тариф на оклейку'):
            from .material_prices import service_price_key
            price_key = service_price_key(key, {'м':'m','м²':'m2','шт.':'pcs'}.get(unit))
        if self.market is not None and price_key and qty is not None:
            rows[key]['priceable'] = {'key': price_key, 'sheet_area': sheet_area}
        elif self.market is not None and rate is None:
            if edit := named_price(group, rows[key], price_scope):
                rows[key]['priceable'] = edit

    def owner(self, item):
        self.source = None
        self.coupe_body = bool(item and ((item.get('assistant_carcass') or {}).get('spec') or {}).get('coupeMS161'))
        if item is not None:
            owner, drawer = kitchen.source_owner(item)
            ident = item['item_id']
            target = owner[1] if 'estimate_owner' in item else ident
            self.source = (target, ident, item.get('name'), item.get('body_variant_id'),
                           item.get('front_variant_id'), item.get('blank_edges'),
                           *(item.get('blank_' + dim + '_mm') for dim in ('length', 'width', 'thickness')),
                           *(item.get(dim) for dim in ('width', 'height', 'depth')), drawer)
        if self.breakdown:
            self.breakdown.current = kitchen.source_owner(item) if item else (kitchen.SHARED, None)

    def review(self, group, row, currency, decisions):
        prefix = row['key'].partition(':')[0]
        kind = {'edge-plan': 'edge', 'drilling-unverified': 'drill', 'cut-missing': 'cut'}.get(prefix)
        if not kind:
            kind = 'price' if row['qty'] is not None and row['rate'] is None else 'other'
        sources = self.sources[group, row['key']]
        identity = [currency, group, row['key'], row['name'], row['reason'], row['unit'], row['qty'], sources]
        encoded = json.dumps(identity, default=str, sort_keys=True, ensure_ascii=False)
        digest = hashlib.sha256(encoded.encode()).hexdigest()
        targets = list(dict.fromkeys(source[0] for source, _ in sources if source and source[0]))
        editable = kind != 'other' and not (kind == 'cut' and any(
            conflict['key'] == row['key'] for conflict in self.stock_conflicts))
        decision = decisions.get(digest) if editable else None
        confirmed = bool(decision and decision['currency'] == currency)
        review = dict(id=digest, kind=kind, itemIds=targets, editable=editable,
                      reason=row['reason'], confirmed=confirmed)
        if not confirmed:
            return dict(row, review=review)
        # A manager approves the entire row, including all its occurrences, in the estimate currency.
        qty = row['qty'] if row['qty'] is not None else Decimal(1)
        rate = decimal(decision['amountCents']) / 100 / qty
        return dict(row, review=review, qty=qty, rate=rate, reason=None,
                    unit=row['unit'] if row['qty'] is not None else 'позиция',
                    source='Уже учтено' if decision['included'] else 'Согласовано для этой сметы')

    def work(self, operations, key, qty, label=None, unit='м'):
        record = operations.get(key, {})
        if self.coupe_body and record.get('price') is None:
            from .modus_estimate import cabinet_work_rate
            if fallback := cabinet_work_rate(key):
                # Do not let a wardrobe-specific fallback resolve another
                # module's unpriced work when the two share a project.
                key, record = 'ms-body:'+key, fallback
        self.add('work', key, record.get('name') or label or key, qty, record.get('unit', unit), record.get('price'), record=record)

    def finish(self, markup, date, installation_cents=0, overrides=None, decisions=None, *,
               assembly_cents=0, delivery_cents=0):
        groups = {}
        currency = self.market.currency if self.market is not None else 'BYN'
        # All three are independently agreed selling amounts in BYN. Include
        # BYN in the shared exchange snapshot even for an otherwise foreign quote.
        services = {'assembly':assembly_cents, 'delivery':delivery_cents, 'installation':installation_cents}
        if self.market is not None and decisions:
            # A saved project agreement must survive a new account rate. Reset
            # the agreement or set a project unit price to replace it explicitly.
            for group, rows in self.groups.items():
                for row in rows.values():
                    edit = row.get('priceable')
                    if edit and edit.get('label') and edit['key'] not in (overrides or {}):
                        if self.review(group, row, currency, decisions)['review']['confirmed']:
                            row.pop('priceable')
        fx = self.market.apply(self.groups, overrides or {}, installation=sum(services.values())) if self.market is not None else None
        factor = 1 + decimal(markup) / 100
        base_total = Decimal(0)
        customer_total = Decimal(0)
        missing = 0
        for key, title in GROUPS.items():
            items = []
            base_before, customer_before = base_total, customer_total
            for row in self.groups[key].values():
                if row['reason'] or row['qty'] is None or row['rate'] is None:
                    row = self.review(key, row, currency, decisions or {})
                qty, rate = row['qty'], row['rate']
                base = amount = None
                if qty is not None and rate is not None and not row['reason']:
                    base = cents(qty * rate)
                    base_total += base
                    # Keep the invoice, its sections and the account percentage equal to the cent.
                    new_total = cents(base_total * factor)
                    amount, customer_total = new_total - customer_total, new_total
                item = {k: v for k, v in row.items() if k not in ('qty','rate')}
                item.update(qty=None if qty is None else float(qty), baseUnit=None if rate is None else float(rate),
                            unitPrice=None if rate is None else float((rate * factor).quantize(Decimal('.000001'))),
                            base=None if base is None else float(base), amount=None if amount is None else float(amount))
                if item.get('reference'):
                    item['name'] += ' · Цена ориентировочная по ' + item['reference']
                items.append(item)
            count = sum(row['amount'] is None for row in items)
            missing += count
            groups[key] = dict(title=title, rows=items, missing=count, base=float(base_total-base_before),
                               total=float(customer_total-customer_before))
        result = dict(date=date, currency=currency, markup=float(markup), groups=groups, missing=missing,
                      base=float(base_total), total=float(customer_total), complete=missing == 0)
        references = sum(bool(r.get('reference')) for g in groups.values() for r in g['rows'])
        if references:
            result['referenceCount'] = references
        if fx:
            result['fx'] = fx
        if self.breakdown:
            result['modules'] = self.breakdown.finish(result)
        if self.stock_conflicts:
            result['stockConflicts'] = self.stock_conflicts
        if self.glue_widths:
            result['glue_widths'] = self.glue_widths
        for key, title in AGREED_SERVICES.items():
            if not services[key]:
                continue
            agreed = Decimal(services[key]) / 100
            if self.market is not None:
                agreed = cents(self.market.convert(agreed, 'BYN'))
            row = dict(name=title, qty=1, unit='услуга', unitPrice=float(agreed),
                       amount=float(agreed), article=None)
            groups[key] = dict(title=title, rows=[row], missing=0, base=0, total=float(agreed))
            customer_total += agreed
            result['total'] = float(customer_total)
        result['fingerprint'] = hashlib.sha256(json.dumps(result, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
        return result


def decor_label(record):
    if 'bazis' in record:
        return record['name']
    return ' '.join(str(s) for s in (record.get('type'), record.get('brand'), record.get('code'),
                    record.get('texture'), record.get('name')) if s)


def worktop_formats(book, variant, length, width, thickness, settings):
    """Offer actual catalogue SKUs. Switching a decor always requires an explicit choice."""
    options = []
    formats = book.get('sheetFormats', {})
    original = next((b for b in book['sheets'] if variant in b.get('variantIds', [])), {})
    def decor(board):
        return tuple(' '.join(str(board.get(k) or '').upper().split()) for k in ('brand', 'code', 'texture'))
    for board in book['sheets']:
        if board.get('family') != 'countertop' or decimal(board['thickness']) != thickness:
            continue
        for sku in board.get('variantIds', []):
            size = formats.get(sku)
            if not size or sku == WORKTOP_ID or sku in original.get('variantIds', []):
                continue
            l, w = map(decimal, size)
            if l - settings['trim_left_mm'] - settings['trim_right_mm'] < length or w < width:
                continue
            title = ' '.join(filter(None, (board.get('brand'), board.get('code')))) or board.get('name')
            if title:
                options.append(dict(id=sku, title=title, length=float(l), width=float(w),
                                    thickness=float(thickness), priced=decimal(board.get('price') or 0)>0,
                                    sameDecor=bool(board.get('code') and decor(board)==decor(original))))
    return sorted(options, key=worktop_rank)[:6]


def worktop_rank(x):
    return not x['sameDecor'], not x['priced'], x['width'], x['length'], x['title'], x['id']


def design_worktops(book, query, market):
    """Single cabinet preview. The full quote rechecks the combined run and its cuts."""
    thickness = decimal(query['thickness'])
    options = worktop_formats(book, str(query['variant']), decimal(query['length']),
                              decimal(query['width']), thickness, CUT)
    boards = {sku: board for board in book['sheets'] for sku in board.get('variantIds', [])}
    lines = Lines(market=market)
    for entry in options:
        sku = entry['id']
        board = boards[sku]
        linear = board.get('price_unit')=='m' or board.get('price') is None
        lines.add('materials', sku, entry['title'], 1, 'м' if linear else 'м²', board.get('price'),
                  price_key=stock_price_key('sheet', sku, thickness),
                  sheet_area=None if linear else decimal(entry['length'])*decimal(entry['width'])/1000000)
    market.apply(lines.groups, query.get('materialPriceOverrides', {}), installation=0)
    for entry in options:
        row = lines.groups['materials'][entry['id']]
        rate = row['rate']
        entry.update(price=float(rate) if rate is not None else None, priced=rate is not None, unit=row['unit'])
    return dict(currency=market.currency, choices=sorted(options, key=worktop_rank))


def worktop_conflict(book, variant, thickness, settings, parts, owners, usable_l, usable_w):
    panels = [owners[p['detail_id']] for p in parts]
    # Compare finished depths to the manufacturer's nominal sizes. The saw
    # estimate itself still uses the net dimensions after clipping the tapes.
    length = max(decimal(p['length']) for p in parts)
    width = max(decimal(p['blank_width_mm']) for p in panels)
    members = list(dict.fromkeys(mid for p in panels for mid in p.get('worktop_members', [])))
    options = worktop_formats(book, variant, length, width, thickness, settings)
    why = []
    if width>usable_w:
        why.append(f'Глубина {float(width):g} мм, ширина заготовки {float(usable_w):g} мм. Не хватает {float(width-usable_w):g} мм')
    if length>usable_l:
        why.append(f'По длине после торцовки не хватает {float(length-usable_l):g} мм')
    if options:
        first = options[0]
        note = 'тот же декор' if first['sameDecor'] else 'согласуйте смену декора'
        why.append(f"Подходит {first['title']} {first['length']:g} × {first['width']:g} мм · {note}")
    else:
        why.append('Выберите другой формат столешницы или измените размеры участка')
    return dict(variant=variant, members=members, choices=options, message='. '.join(why))


def panel_costs(scene, book, lines):
    operations = book['operations']
    sheets = {v: row for row in book['sheets'] for v in row.get('variantIds', [])}
    edges = defaultdict(list)
    for edge in book['edges']:
        edges[edge['brand'],edge['code'],edge['texture'],edge['width'],decimal(edge['thickness'])].append(edge)
    batches = defaultdict(list)
    owners = {}
    for item in scene.get('items', []):
        name = item['name']
        lines.owner(item)
        if item.get('module_type') != 'blank':
            lines.add('materials', 'unmeasured:'+item['item_id'], name, None, 'м²', reason='Нужна деталировка модуля')
            continue
        length, width, thickness = (decimal(item['blank_'+v+'_mm']) for v in ('length','width','thickness'))
        if item.get('angle_glass'):
            kitchen.cristallo(lines,book,item['angle_glass'],length,width)
            continue
        if (special := kitchen.special_front(item)) and not (special.get('production') and special['kind']=='fold'):
            if special.get('glassArticle'):
                lines.add('materials','special-front:'+item['item_id'],**kitchen.special_front_quote(item,special),
                          price_scope=['special-front',special,length,width])
                continue
            if special['kind'] in ('glass','mirror') and special['thickness']==6:
                kitchen.cristallo(lines, book, special['kind'], length, width)
                continue
            if not (mdf := kitchen.thin_mdf_variant(sheets, special)):
                lines.add('materials', 'special-front:'+item['item_id'], **kitchen.special_front_quote(item, special),
                          price_scope=['special-front', special, item.get('body_variant_id'), item.get('front_variant_id')])
                continue
            thickness = decimal(special['thickness'])
            item = dict(item, body_variant_id=mdf, blank_thickness_mm=12, estimate_edges=[],
                        blank_machining=[], blank_edge_pull=None, blank_lamination=None)
            if special.get('production'):
                for suffix, title, quantity, unit in (
                    ('faces','Окраска двух плоскостей МДФ 12 мм',length*width*2/1000000,'м²'),
                    ('ends','Окраска торцов МДФ 12 мм',(length+width)*2/1000,'м'),
                ):
                    key = 'thin-finish-'+suffix
                    rate = operations.get(key, {})
                    lines.add('work', key, title+' · EXPANDO T', quantity, unit, rate.get('price'), record=rate,
                              reason=None if rate.get('price') is not None else 'Уточните тип покрытия и стоимость отделки без плиты и раскроя.')
            else:
                lines.add('work', 'thin-finish:'+item['item_id'],
                          f'Отделка МДФ 12 мм · EXPANDO T · {length:g} × {width:g} мм',
                          1, 'шт.', reason='Укажите стоимость отделки плоскостей и торцов. Плита, распил и присадка учтены отдельно.',
                          price_scope=['thin-finish',special,item.get('body_variant_id'),item.get('front_variant_id')])
        shelf = item.get('blank_shelf') or ''
        if item.get('estimate_glass') or item.get('blank_front_frame') or (shelf and not shelf.startswith('board/')):
            frame = item.get('blank_front_frame')
            definition = modus_frames.ALL_FRAMES.get(frame)
            dx, dy = (definition['dx'],definition['dy']) if definition else (27.5,27.5) if frame else (0,0)
            glass_length, glass_width = length-decimal(dy), width-decimal(dx)
            option = modus_frames.handle(item) if definition else {}
            dividers = len(option.get('divs', []))
            glass_length -= 10*dividers
            area = glass_length * glass_width
            glass = 'Стекло для фасада '+frame if frame else 'Стекло '+str(thickness)+' мм'
            facade = bool(frame) or item.get('estimate_role') == 'front'
            glass_key = glass_price_key(4 if frame else thickness, facade)
            price_key = glass_key if lines.market else None
            # Ordinary 4 mm glass by net area. Do not apply a complete facade price to a frame.
            record = book.get('glassRates', {}).get(glass_key, {})
            if definition:
                shade = modus_frames.finish(item)
                for i,(w,h) in enumerate(modus_frames.panes(item)):
                    filling = modus_frames.filling(item,i)
                    name = glass if filling=='clear' else modus_frames.material(item,i)+' для фасада '+frame
                    rate = record
                    if filling=='tempered':
                        url='https://steklohit.by/produkcziya/zakalennoe-steklo'
                        rate=modus_by.quote(Decimal('37'),'Стеклохит · закалённое стекло 4 мм от 37 BYN/м², рез до закалки',url,url)
                    elif filling=='mirror':
                        rate = dict(price=60,source='Тимберлэнд · зеркало серебро 4 мм')
                    elif filling.startswith('reeded'):
                        rate = book.get('glassRates', {}).get('glass:'+filling+':4', {})
                    elif filling!='clear':
                        rate = dict(price=39,source='Ориентир для Modus 4 мм',reference='прозрачному стеклу 4 мм')
                    lines.add('materials',name,name+' · 4 мм',decimal(w)*decimal(h)/1000000,'м²',
                              rate.get('price'),record=rate,price_key=price_key if filling=='clear' else None)
            else:
                lines.add('materials',price_key or glass,GLASS_MATERIALS.get(price_key,glass),
                          area/1000000,'м²',record.get('price'),record=record,price_key=price_key)
            perimeter = (glass_length + glass_width*(1+dividers)) * 2 / 1000
            if glass_key in ('glass:z1:4', 'glass:shelf:4'):
                lines.work(operations, 'glass-cut-4', perimeter)
            if definition:
                seal = perimeter
                if dividers:
                    # At a divider the seal stops at the back of each stile.
                    bar, _ = modus_frames.DIVIDERS[frame]
                    seal -= (glass_width-(width-2*bar))*2*dividers/1000
                    modus_frame_estimate.add_dividers(lines, operations, frame, width, option, shade)
                modus_frame_estimate.add_frame(lines, operations, frame, width, length, seal, shade)
            elif frame:
                profile = book.get('frameZ1', {})
                lines.add('hardware', 'frame-z1', profile.get('name', 'Алюминиевый профиль Z1'),
                          (length+width)*2/1000, 'м', profile.get('price'), record=profile)
            continue
        variant = str(item.get('body_variant_id') or item.get('front_variant_id') or '')
        laminated = item.get('blank_lamination') == 'glued_18_18'
        stock = Decimal(18) if laminated else thickness
        identity = scene.get('materialIdentities', {}).get(variant, {})
        board = sheets.get(variant, {})
        if board and decimal(board['thickness']) != stock:
            board = {}
        label = decor_label(board) if board else ' '.join(x for x in (identity.get('manufacturer'),identity.get('article')) if x) or name
        label += ' · '+str(stock)+' мм'
        material_key = variant or label
        # Material, edging and packing use the actual blank, while room
        # placement and assembly continue to use installed dimensions.
        if extra:=item.get('blank_site_trim'):
            length+=decimal(extra['length_mm'])
            width+=decimal(extra['width_mm'])
        raw_l, raw_w = length, width
        dimensions = {'length':length,'width':width}
        parts = item.get('estimate_edges')
        manual_tapes = panel_tapes.assignments(item)
        if parts is None:
            bits = item.get('blank_edge_code') or '0000'
            parts = [dict(span=span,thick=item.get('blank_edge_thickness_mm',1),clip=True,
                          article=(picked or {}).get('article'), edge_id=(picked or {}).get('edge_id'))
                     for bit,span,picked in zip(bits,['length','length','width','width'],manual_tapes) if bit=='1']
        totals = defaultdict(Decimal)
        if item.get('estimate_edge_review'):
            lines.add('materials','edge-plan:'+item['item_id'],name+' · схема кромления',None,'м',reason='Сверить оклейку с фрагментом БАЗИС')
        for edge in parts:
            et=decimal(edge['thick'])
            article = edge.get('article') or ''
            totals[et,article,edge.get('edge_id')] += (
                decimal(edge['mm'])/1000 if 'mm' in edge else dimensions[edge['span']]/1000)
        if notch:=item.get('blank_plinth_notch'):
            from .wardrobe_plinth import notch_path
            path=decimal(notch_path(notch))
            rate=operations.get('mill16to18',{}) if 16<=thickness<=18 else {}
            lines.add('work','wardrobe-toe-r5:'+str(thickness),'Вырез под общий цоколь · R5',
                      path/1000,'м',rate.get('price'),record=rate,
                      reason=None if rate.get('price') is not None else 'Подтвердите стоимость выреза R5')
            bits=item.get('blank_edge_code') or '0000'
            if bits[0]=='1':
                manual=manual_tapes[0] or {}
                art=(decimal(item.get('blank_edge_thickness_mm',1)),manual.get('article',''),manual.get('edge_id'))
                if art in totals:
                    totals[art]+=(path-decimal(notch['height'])-decimal(notch['depth'])+notch['radius'])/1000
            if bits[2]=='1':
                manual=manual_tapes[2] or {}
                art=(decimal(item.get('blank_edge_thickness_mm',1)),manual.get('article',''),manual.get('edge_id'))
                if art in totals:
                    totals[art]-=decimal(notch['radius'])/1000
        worktop38 = (thickness == 38 and item.get('estimate_role') == 'counter'
                     and (variant == str(WORKTOP_ID) or board.get('family') == 'countertop'))
        for (edge_t,article,manual_id),edge_m in totals.items():
            widths=(22,23) if thickness<=18 else (42,43) if thickness<=36 or worktop38 else ()
            if manual_id:
                widths_for_id = {v['width'] for v in manual_tapes if v and v['edge_id'] == manual_id}
                selected = panel_tapes.selected(book, manual_id, article, edge_t, thickness,
                                                widths_for_id.pop()) if len(widths_for_id) == 1 else None
                match = {**(selected or {}), **(bazis_rates.rate(selected or {}) or {})}
                if 'amount' in match:
                    match['price']=match['amount']
            elif laminated:
                selected = bazis_rates.glued_edge(book, variant, edge_t,article)
                match = {**(selected or {}), **(bazis_rates.rate(selected or {}) or {})}
                if 'amount' in match:
                    match['price']=match['amount']
            elif 'bazis' in board or article or book.get('mappedEdges', {}).get(variant):
                selected = bazis_rates.panel_edge(book, board.get('bazis', {**board, 'thickness': thickness}),
                                                  variant, edge_t, article)
                if not selected and not article and worktop38 and edge_t == 1:
                    selected = book.get('worktopEdge')
                match={**(selected or {}), **(bazis_rates.rate(selected or {}) or {})}
                if 'amount' in match:
                    match['price']=match['amount']
            else:
                candidates=[v for w in widths for v in edges.get((board.get('brand'),board.get('code'),board.get('texture'),w,edge_t),[])]
                if lines.breakdown:
                    candidates=kitchen.edge_options(board,edge_t,thickness,candidates)
                match=max(candidates,key=lambda r:r['price'],default={})
            tape=match.get('name') if 'bazis' in board or laminated or match.get('edge_id') else None
            if tape and (laminated or worktop38):
                tape += ' · '+str(match['width'])+' × '+str(match['thickness'])+' мм'
            if not tape:
                tape='Кромка ПВХ '+str(match.get('width') or next(iter(widths),'—'))+' × '+str(match.get('thickness',edge_t))+' мм · '+label
            edge_id='edge:'+material_key+':'+str(thickness)+':'+str(decimal(match.get('thickness',edge_t)).normalize())
            # Price reference only. Keep the 22×2 tape, stock deduction and work tariff as drawn.
            model = ((item.get('assistant_carcass') or {}).get('spec') or {}).get('kitchenModel')
            if (not article and match.get('price') is None and thickness == 18 and edge_t == 2
                    and model in ('wall-corner', 'base-corner')
                    and item['item_id'].rpartition(':')[2] in ('corner-filler', 'corner-blind')
                    and board.get('brand') == 'BYSPAN' and board.get('code') in ('605 PO', '605')
                    and board.get('texture') == 'PO'):
                match = dict(price='3.17213', width=22, thickness=2, date='2026-12-16',
                             source='https://aks.by/130598-149801-p?OFFER_ID=149855')
                tape = 'Кромка ПВХ 22 × 2 мм · BYSPAN 605 PO · ориентир по цене AKS 129253'
                edge_id += ':corner-reference'
            edit_key = stock_price_key('edge', variant, thickness, match.get('thickness', edge_t)) if lines.market else None
            if laminated:
                tape_width = str(match.get('width') or DEFAULT_GLUE_EDGE_WIDTH_MM)
                lines.glue_widths[glue_tape_key(variant, edge_t, article)] = tape_width
                edge_id+=':'+tape_width+':'+str(match.get('article') or article)
                if lines.market:
                    edit_key = stock_price_key('edge', variant, thickness, match.get('thickness', edge_t), tape_width,
                                               article=str(match.get('article') or article))
            elif article:
                edge_id += ':' + article
            if manual_id:
                edge_id += ':' + str(manual_id)
                # The catalogue ID separates two tapes with the same gauge,
                # width and SKU. Never borrow the automatic board-colour rate.
                edit_key = stock_price_key('edge', variant, thickness, edge_t, match['width'],
                    article='id-'+str(manual_id)) if lines.market and match else None
                if not match:
                    tape = 'Кромка ПВХ '+article+' · проверьте артикул в каталоге'
            elif not match and 'bazis' in board:
                tape += ' · нет точного совпадения в каталоге'
            lines.add('materials',edge_id,tape,edge_m,'м',match.get('price'),record=match,
                      article=match.get('article') or article or None, price_key=edit_key)
            # Charge only the net length for this tape. Procurement and clipping are separate.
            wide = decimal(match['width']) >= 42 if match.get('width') else thickness > 22
            setting = edging.settings_for(item) or {}
            postforming = (item.get('estimate_role') == 'counter' or variant == str(WORKTOP_ID)
                           or board.get('family') == 'countertop' or (board.get('bazis') or {}).get('family') == 'countertop')
            op = edging.operation(length, width, wide, setting.get('adhesive', 'eva'), postforming=postforming)
            edge_key = edging.EDGE_OPERATIONS[op]
            record = operations.get(edge_key, {})
            lines.add('work', edge_key, edging.title(op), edge_m, 'м', record.get('price'),
                      record=record, reason=None if record.get('price') is not None else 'Требуется тариф на оклейку')
        backing = str(item.get('blank_backing_variant_id') or '') if laminated else ''
        separate = bool(backing and backing!=variant)
        layers = 2 if laminated and not separate else 1
        if laminated:
            raw_l,raw_w=length+2*STANDARD_GLUE_ALLOWANCE_MM,width+2*STANDARD_GLUE_ALLOWANCE_MM
            lines.work(operations,'glue18x18',raw_l*raw_w/1000000,unit='м²')
            lines.work(operations,'cut36',(length+width)/1000,'Чистовой рез склейки 36 мм')
        linear=board.get('price_unit')=='m' or board.get('family') in {'countertop','wall_panel'} and board.get('price') is None
        qty=layers*(raw_l/1000 if linear else raw_l*raw_w/1000000)
        price_key = stock_price_key('sheet', variant, stock) if lines.market else None
        sizes = book.get('sheetFormats',{}).get(variant) if price_key and not linear else None
        sheet_area = decimal(sizes[0])*decimal(sizes[1])/1000000 if sizes else None
        lines.add('materials','sheet:'+material_key+':'+str(stock),label,qty,
                  'м' if linear else 'м²',board.get('price'),record=board,article=board.get('bazis',{}).get('article'),
                  price_key=price_key, sheet_area=sheet_area if sheet_area else None,
                  reason='Согласуйте цену выбранного формата столешницы' if worktop38 and item.get('worktop_members')
                  and board.get('price') is None else None)
        owners[item['item_id']]=item
        grain, rotation = constructor_stock.orientation(board)
        batches[(material_key,stock,worktop38)].append(dict(detail_id=item['item_id'],length=str(raw_l),width=str(raw_w),
                                                 qty=layers,**panel_grain.settings(item,grain,rotation)))
        if separate:
            # One finished item and one edging operation. Each 18 mm blank
            # occupies its own stock sheet with the normal glue allowance.
            second = sheets.get(backing,{})
            if second and decimal(second['thickness'])!=stock:
                raise ValueError(f'Второй слой детали «{name}» должен быть 18 мм.')
            identity=scene.get('materialIdentities',{}).get(backing,{})
            title=decor_label(second) if second else ' '.join(v for v in
                  (identity.get('manufacturer'),identity.get('article')) if v) or name+' · второй слой'
            sizes=book.get('sheetFormats',{}).get(backing) if lines.market else None
            lines.add('materials','sheet:'+backing+':18',title+' · 18 мм',raw_l*raw_w/1000000,'м²',
                      second.get('price'),record=second,article=second.get('bazis',{}).get('article'),
                      price_key=stock_price_key('sheet',backing,stock) if lines.market else None,
                      sheet_area=decimal(sizes[0])*decimal(sizes[1])/1000000 if sizes else None)
            grain,rotation=constructor_stock.orientation(second)
            batches[(backing,stock,False)].append(dict(detail_id=item['item_id'],length=str(raw_l),
                    width=str(raw_w),qty=1,**panel_grain.settings(item,grain,rotation)))
        lines.work(operations,'pack',length*width/1000000,unit='м²')
        for cut in item.get('estimate_cuts',()):
            qty=None if cut['mm'] is None else decimal(cut['mm'])/1000
            lines.work(operations,cut['key'],qty,cut['name'])
        if item.get('blank_cutouts'):
            lines.work(operations,'manualOpening',Decimal(len(item['blank_cutouts'])),
                       'Сквозной вырез · согласовать в цехе',unit='шт.')
            for opening in item['blank_cutouts']:
                if not opening.get('bands'):
                    continue
                from .assistant_model import PanelOpening
                cut=PanelOpening.model_validate(opening)
                spans=cut.segment_lengths()
                for segment,mm in cut.bands.items():
                    if mm:
                        tape=f'{mm:g}'.replace('.',',')
                        lines.add('work',f'manualOpeningBand:{mm:g}:{thickness}:{material_key}',
                                  f'Кромка выреза · ПВХ {tape} мм · {label}',
                                  decimal(spans[segment])/1000,'м',
                                  reason='Согласовать материал и стоимость кромления выреза в цехе')
        for op in item.get('blank_machining') or []:
            kind = op['kind']
            label_op = {'groove':'Фрезеровка паза','rabbet':'Выборка четверти','miter':'Запил под 45°'}[kind]
            span = length if op['edge'].startswith('x') else width
            tariff = 'mill16to18' if 16<=thickness<=18 and kind in ('groove','rabbet') else kind
            lines.work(operations,tariff,(span-decimal(op.get('start') or 0)-decimal(op.get('end') or 0))/1000,label_op)
        grip = item.get('blank_edge_pull')
        if grip:
            span = decimal(item['height'] if grip['edge'] in ('left','right') else item['width'])
            lines.work(operations,'mill16to18' if 16<=thickness<=18 else 'gripGroove',span/1000,'Фрезеровка под врезную ручку')
    for (variant,thickness,worktop38), parts in batches.items():
        sizes = book.get('sheetFormats',{}).get(variant)
        rate_key = 'cutHdf' if thickness in (3,4) else 'cut18' if 10<=thickness<=18 else 'cut36' if thickness==36 else 'cut:'+str(thickness)
        # A postformed strip has finished longitudinal edges. Trim its two ends only.
        settings = CUT
        if worktop38:
            settings = {**CUT, 'trim_top_mm': 0, 'trim_bottom_mm': 0}
            if rate_key not in operations:
                rate_key = 'cutPostforming38'
        if sizes:
            try:
                cuts={}
                plan = sheet_estimator.estimate(dict(length=str(sizes[0]),width=str(sizes[1])),parts,settings,cut_by_detail=cuts)
                if lines.details is not None:
                    lines.details.sheet('sheet:'+variant+':'+str(thickness),plan,parts)
                for ident,metres in cuts.items():
                    lines.owner(owners[ident])
                    lines.work(operations,rate_key,metres,'Раскрой плиты '+str(thickness)+' мм')
                continue
            except sheet_estimator.PlacementError:
                pass
        suggestion = None
        if sizes and worktop38 and all(owners[part['detail_id']].get('worktop_members') for part in parts):
            usable_l = decimal(sizes[0]) - settings['trim_left_mm'] - settings['trim_right_mm']
            usable_w = decimal(sizes[1])
            if any(decimal(p['length'])>usable_l or decimal(p['width'])>usable_w for p in parts):
                suggestion = worktop_conflict(book, variant, thickness, settings, parts, owners, usable_l, usable_w)
        for part in parts:
            item = owners[part['detail_id']]
            lines.owner(item)
            key = 'cut-missing:'+variant+':'+str(thickness)
            if sizes:
                usable_l = decimal(sizes[0]) - settings['trim_left_mm'] - settings['trim_right_mm']
                usable_w = decimal(sizes[1]) - settings['trim_top_mm'] - settings['trim_bottom_mm']
                length, width = decimal(part['length']), decimal(part['width'])
                fits = (part['grain'] != 'width' and length <= usable_l and width <= usable_w)
                turned = (part['rotation'] and part['grain'] != 'length' and width <= usable_l and length <= usable_w)
                if not (fits or turned):
                    members = item.get('worktop_members') or []
                    conflict = dict(key=key, itemId=members[0] if members else lines.source[0], name=item['name'],
                                    length=float(length), width=float(width), usableLength=float(usable_l), usableWidth=float(usable_w))
                    if suggestion:
                        conflict['worktop'] = suggestion
                    lines.stock_conflicts.append(conflict)
            lines.add('work',key,'Раскрой · '+(decor_label(sheets.get(variant,{})) or 'плита '+str(thickness)+' мм'),
                      None,'м',reason=suggestion['message'] if suggestion else 'Уточнить формат листа или карту раскроя')



def rod_lengths(spec):
    inner = spec['width']-2*spec['thickness']
    n, t = spec['sections'], spec['thickness']
    if positions := spec.get('dividerPositions'):
        widths = [end-start for start,end in zip([0,*[x+t for x in positions]],[*positions,inner])]
    else:
        w, extra = divmod(inner-t*(n-1),n)
        widths = [w+int(i<extra) for i in range(n)]
    design = None
    if spec.get('builtIn') or any(fit.get('stock') for fit in (spec.get('partFits') or {}).values() if fit):
        from .assistant_model import CarcassDesign
        design = CarcassDesign.model_validate(spec)
        widths = design.clear_widths()
    for rod in spec.get('rods') or []:
        width = widths[rod['section']]
        if rod.get('bridge') or rod.get('nested') is not None:
            from .assistant_model import CarcassDesign
            design = design or CarcassDesign.model_validate(spec)
            part = next(p for p in design.rods if p.id == rod['id'])
            zone = next(z for z in design.nicheSplits if z.section == part.section and z.level == part.level)
            bounds = design.niche_bounds(part.section, True)[part.level]
            _, _, width = zone.hardware_space(bounds, design.thickness, width, part)
        elif rod.get('column') is not None:
            zone = next(z for z in spec['nicheSplits'] if z['section']==rod['section'] and z['level']==rod['level'])
            from .assistant_model import column_widths
            width = column_widths(width, len(zone.get('columns') or []) or 2,
                                  zone.get('columnSizes'), zone.get('leftWidth'), zone.get('postStock') or 18)[rod['column']]
        product = WARDROBE_RODS[rod['article']]
        yield rod['article'], width-product['cutAllowance'], product['holderArticle']
    if rods := (((spec.get('surround') or {}).get('upper') or {}).get('rods')):
        from .assistant_model import CarcassDesign
        design = design or CarcassDesign.model_validate(spec)
        widths = design.upper_rod_widths()
        for rod in rods:
            product = WARDROBE_RODS[rod['article']]
            yield rod['article'], widths[rod['section']]-product['cutAllowance'], product['holderArticle']


def drill_costs(operations, lines, rule, qty, *, frame=False):
    for hole in rule:
        key = 'drill:'+str(hole['diameter'])+':'+hole['kind']
        if frame and key == 'drill:6:blind':
            key = 'drill:z1:6:blind'
        kind = {'end':'торцевое','blind':'глухое','through':'сквозное'}[hole['kind']]
        lines.work(operations,key,decimal(qty)*hole['count'],'Присадка Ø'+str(hole['diameter'])+', '+kind,'шт.')


# Approved analogues, per purchased unit. Keep the actual SKU and native model.
WARDROBE_REFERENCES = {
    '115593': ('115591', 312.52, 'BRUNO, верхнее крепление', '121184-145206-p?OFFER_ID=145207'),
    '115594': ('115592', 312.52, 'BRUNO, верхнее крепление', '121184-145206-p?OFFER_ID=145208'),
    '123799': ('123793', 315.01, 'VENTO 520–670 в другой отделке', '126318-147880-p?OFFER_ID=147882'),
    '123800': ('123794', 315.01, 'VENTO 660–890 в другой отделке', '126318-147880-p?OFFER_ID=149628'),
    '123801': ('123795', 315.01, 'VENTO 890–1210 в другой отделке', '126318-147880-p?OFFER_ID=149629'),
    '112490': ('29304', 0.56, 'держатель овальной штанги, никель', '49520-90723-p?OFFER_ID=90738'),
}


def wardrobe_reference(item, article, unit):
    if (item.get('module_type')!='blank' or not item.get('assistant_carcass') or
            article not in WARDROBE_REFERENCES or unit!=('pcs' if article=='112490' else 'set')):
        return {}
    source, price, label, url = WARDROBE_REFERENCES[article]
    return dict(price=price, pack=1, source='https://aks.by/'+url, date='2026-12-17',
                reference='АКС '+source+' · '+label)


def hardware_costs(scene, book, prices, drilling, lines, geometry=None):
    from .assistant_model import MODUS_PULLS
    items = scene.get('items') or []
    kits = project_lighting_kits(items)
    cuts = defaultdict(list)
    drawer_profiles = set()
    operations = book['operations']
    for item in with_installed_drawer_depths(items):
        lines.owner(item)
        owner=kitchen.source_owner(item)
        measured=(geometry or {}).get('modules',{}).get(item['item_id']) or {}
        if item.get('blum_case'):
            drill_costs(operations,lines,measured['holes'],1)
            for row in measured['hardware']:
                sku=row['article']
                product=prices.get(sku) or {}
                rate=decimal(product['price'])/decimal(product['pack']) if product.get('price') is not None else None
                lines.add('hardware',sku+':pcs',row['name'],row['qty'],'шт.',rate,record=product,article=sku,
                          photo=product.get('photo'),reason=None if rate is not None else 'Уточните цену по артикулу '+sku)
                if sku=='70T4568C-500SANI':
                    lines.add('work','cristallo-adhesive','Приклейка площадок CRISTALLO с клеем · входит в сборку',
                              row['qty'],'шт.',0,record={'source':'Входит в сборку'})
            continue
        rows, warnings = module_hardware(item)
        rows, _ = purchasing_rows(item,rows)
        if measured and (item.get('kitchenFilling') or {}).get('backMount'):
            rows=[r for r in rows if r.get('article')!='16181' and not r['name'].lower().startswith('гвозди')]
        for note in warnings:
            if measured and (item.get('kitchenFilling') or {}).get('backMount'):
                note = re.sub(r'(?: · )?(?:Паз|Четверть) под ЛХДФ 3 мм · [0-9.,]+ × [0-9.,]+ мм$', '', note)
                if not note:
                    continue
            if note == 'Нет проверенной ведомости фурнитуры' and item.get('module_type')=='blank':
                continue
            lines.add('hardware','note:'+note,note,None,'',reason='Уточнить комплектацию')
        kit = kits.get(item['item_id'])
        if kit:
            rows += kit['rows']
            if not all(line['fitted'] for line in kit['lines']):
                lines.add('hardware','lighting-fit','Комплект подсветки',None,'',reason='Уточнить длину подсветки')
        spec = (item.get('assistant_carcass') or {}).get('spec') or {}
        feet = spec.get('feet') or {}
        door_code = item['item_id'].split(':')[-1]
        setup = ((spec.get('front') or {}).get('hinges') or {}).get(door_code) or {}
        if setup.get('special') and not kitchen.special_front(item):
            lines.add('work','special-hinge:'+item['item_id'],'Специальный фасад · '+item.get('name',''),None,'шт.',
                      reason='Предварительная комплектация. Требуется карта обработки фасада и проверка присадки.')
        panel_key = item['item_id'].rpartition(':')[2]
        if feet.get('article')=='118779' and spec.get('bottomFit')=='none' and panel_key.startswith('divider-'):
            positions=spec.get('dividerPositions') or []
            if feet.get('layout')=='width' and not positions:
                n,t=spec['sections'],spec['thickness']
                w,extra=divmod(spec['width']-(n+1)*t,n)
                positions=[(w+t)*i+min(i,extra)-t for i in range(1,n)]
            index=int(panel_key[8:]) if panel_key[8:].isdigit() else -1
            central=(0<=index<len(positions) and spec['width']>800 and abs(positions[index]+1.5*spec['thickness']-spec['width']/2)<9)
            if feet.get('layout')!='width' or central:
                rows += [dict(article=sku,name=label,unit='pcs',qty=2) for sku,label in (
                    ('118779','Регулятор уровня М6 чёрный'),('106466','Муфта регулятора М6 вбиваемая'))]
        if item['item_id'].endswith(':'+rod_host_key(spec)) and (spec.get('rods') or ((spec.get('surround') or {}).get('upper') or {}).get('rods')):
            rows=[r for r in rows if r['article'] not in WARDROBE_RODS]
            for sku, length, holder in rod_lengths(spec):
                cuts[sku].append((length,item['item_id']))
                rows.append(dict(article=holder, name='Держатель штанги AKS · '+holder, unit='pcs', qty=2))
        sink_face=spec.get('sinkDrawer') and door_code=='basket-face-1'
        if sink_face:
            boards,sources,_=sink_drawers.from_spec(spec)
            for source in sources:
                drill_costs(operations,lines,[dict(diameter=int(d),kind='blind',count=n)
                    for d,n in source['holes'].items()],1)
            if 'sink-base' in boards:
                width, depth = sink_drawers.sink_cutout(*boards['sink-base'][:2], spec['sinkDrawer']['model'])
                lines.work(operations, 'sink-u-cut', decimal(width + 2*depth) / 1000)
        if (item.get('drawer_kit') or {}).get('system','').startswith('legrabox-'):
            drill_costs(operations,lines,kitchen.legrabox_drilling(item),1)
        drawer_drilling=kitchen.metal_drawer_drilling(item) if measured else {}
        for index,holes in drawer_drilling.items():
            lines.breakdown.current=(owner[0],index)
            drill_costs(operations,lines,holes,1)
        for drawer,row in kitchen.drawer_rows(item,rows,measured.get('panels',[]),measured.get('guideDepth')) if measured else ((None,r) for r in rows):
            if lines.breakdown:
                lines.breakdown.current=(owner[0],drawer if drawer is not None else owner[1])
            article, name, qty, unit = row.get('article') or '', row['name'], row['qty'], row['unit']
            article = str(article).replace('\xa0',' ').strip()
            fcode=item.get('blank_front_frame')
            if article in MODUS_PULLS:
                product=MODUS_PULLS[article]
                price=prices.get(article) or {}
                lines.add('hardware',article+':'+unit,name,qty,'м' if unit=='m' else 'шт.',
                          price.get('price'),article=article,record=price,
                          reason=None if price.get('price') is not None else 'Запросите цену ручки Modus · '+article)
                if product.get('fix'):
                    rt=product.get('mount')=='surface'
                    drill_costs(operations,lines,[dict(diameter=5 if rt else 3, kind='through' if rt else 'blind',count=len(product['fix']))],qty)
                continue
            if fcode in modus_frames.FACTORY and article==modus_frames.FACTORY[fcode]['article']:
                price=prices.get(article) or {}
                lines.add('hardware',article+':pcs',name,qty,'шт.' if fcode=='MF 70' else 'компл.',
                          price.get('price'),article=article,record=price,
                          reason=None if price.get('price') is not None else 'Запросите цену Modus · '+name)
                modus_frame_estimate.add_work(lines,operations,'modus-factory-hinge',qty if fcode=='MF 70' else qty*2)
                continue
            if article in ('70T4568C-V25SMNI','70T4568C-500SANI','175M4C20N','175M4C20') and kitchen.special_front(item):
                lines.add('work','cristallo-adhesive','Приклейка площадок CRISTALLO с клеем · входит в сборку',
                          qty,'шт.',0,record={'source':'Входит в сборку'})
            legrabox = ((sink_face or (item.get('drawer_kit') or {}).get('system','').startswith('legrabox-'))
                        and article.startswith(('750.', '753.', '770', 'ZB7', 'ZF7', 'ZA7', 'ZI7', 'ZV7', 'ZR7')))
            if legrabox:
                # Full vendor codes distinguish a pair from a left or right part.
                # These are purchases from the fitted kit, not individual drill patterns.
                article = ' '.join(article.split())
                product = prices.get(article,{})
                if 'cut_mm' in row and qty == 1 and product.get('stockMm'):
                    cuts[article].append((row['cut_mm'],item['item_id']))
                    drawer_profiles.add(article)
                    continue
                rate = decimal(product['price'])/decimal(product['pack']) if product and 'cut_mm' not in row else None
                lines.add('hardware',article+':'+unit,name,qty,UNITS.get(unit,unit),rate,record=product,
                          article=article,photo=product.get('photo'),
                          reason=None if rate is not None else 'Уточните цену и единицу поставки Blum · '+article)
                continue
            if kitchen.is_kitchen(item) and article not in prices and re.search(r'blum|бл[юу]м|legrabox|леграбокс|tandembox|тандембокс|movento', name, re.I):
                lines.add('hardware','blum:'+str(article or name),name,qty,UNITS.get(unit,unit),reason='Уточните цену Blum по артикулу '+article,article=article)
                continue
            product = prices.get(article,{})
            if not product and (spec.get('kitchenModel') or article=='72255' and item.get('module_type')=='blank' and spec):
                product = kitchen.reference_price(article, unit)
            elif not product:
                product = wardrobe_reference(item, article, unit)
            mounted = (geometry or {}).get('pushMounts', {}).get(item['item_id'])
            if mounted and mounted['article']==article:
                row = {**row, 'push_install': mounted['install']}
            profile = drill_key(item,row,drilling)
            rule = [] if drawer in drawer_drilling else drilling.get(profile)
            if rule is None and (kitchen.is_kitchen(item) or kitchen.special_front(item) or panel_key.startswith('mezz-door-')):
                rule = kitchen.fitting_rule(item, row, drilling)
            if article in ('175L6000.21MPL','175L6030.21MPL'):
                rule=[dict(kind='end',diameter=2,count=2)]
            if article=='79B9950':
                rule=[dict(kind='blind',diameter=35,count=1),dict(kind='blind',diameter=2,count=2)]
            if article=='71B9750' and (kitchen.special_front(item) or {}).get('reversePlate'):
                rule=[dict(kind='blind',diameter=35,count=1),dict(kind='blind',diameter=2,count=2)]
            if article in ('84.4140','175M4C20N','175M4C20'):
                rule=[]
            if article=='38440' and panel_key.startswith('vent-'):
                rule=[{'kind':'blind','diameter':3,'count':4}]
            if panel_key.startswith('vent-') and name.startswith('Саморез под магнит'):
                rule=[]  # the four pilots are already counted with the catch
            if row.get('hinge_fasteners'):
                # Pilot holes are charged with the cup and mounting plate.
                rule=[]
            frame = modus_frames.ALL_FRAMES.get(item.get('blank_front_frame'))
            if frame and article in ('MZS','MZR 01','MZR 02'):
                if unit == 'pcs' and product.get('price') is None:
                    product = modus_frame_estimate.DIVIDER_RATES[article]
                rule = []  # Holes in the two stiles and the crossbar are quoted together.
            if frame and article == modus_frames.setting(item).get('article',frame['article']):
                # One machined hinge seat replaces the separate metal holes.
                # The mounting plate still drills its two pilots in the cabinet.
                modus_frame_estimate.add_hinge_machining(lines, operations, qty)
                rule = []
            if panel_key in ('top','mezz-top') and (hanger:=hanger_article(spec)):
                if article==hanger:
                    config=HANGERS[article]
                    rule=[dict(kind='blind',diameter=hole[2],count=2//config['qty']) for hole in config['drills']]
                    if article=='73641':
                        rule.append(dict(kind='through',diameter=5,count=1))
                elif article in ('123728','20646'):
                    rule=[]
            # One kit in the BOM, one mirrored drilling pattern on each side.
            if (panel_key=='top' and article==(spec.get('kitchenDryer') or {}).get('article')
                    and (rack:=WALL_DRYERS.get(article))):
                rule=[{'kind':'blind','diameter':rack['drill'][0],'count':2*len(rack['holes'])}]
            if panel_key.startswith('drawer-') and panel_key.endswith('-face') and article in LOWER_DRYERS:
                rule=[{'kind':'blind','diameter':3,'count':len(LOWER_DRYERS[article]['holes'])}]
            if (measured or spec.get('backDivider') is not None) and (article=='16181' or name.lower().startswith('гвозди')):
                rule=[]
            if measured and rule is None:
                rule=kitchen.native_rule(item,row)
            if measured:
                # An explicit empty list in the source means no machining on boards.
                from .estimate_drilling import _joint, _normal
                joint = _joint(_normal(name))
                if joint:
                    profile=joint
                    if rule is None:
                        rule=drilling.get(joint)
            if measured and rule is None:
                lines.add('work','drilling-unverified:'+(article or name),'Присадка · '+name,None,'шт.',
                          reason='Уточнить схему присадки')
            # The BOM gives the entire eccentric joint. The shop sells its two components separately.
            if (profile or '').endswith('joint:confirmat') and not article:
                article='73116'
                product=prices.get(article,{})
            if (profile or '').endswith('joint:cam') and not article:
                for sku in ('108917','88567'):
                    part=prices.get(sku,{})
                    rate=decimal(part['price'])/decimal(part['pack']) if part else None
                    lines.add('hardware',sku+':pcs',part.get('name') or 'Стяжка · '+sku,qty,'шт.',rate,
                              record=part,article=sku,photo=part.get('photo'))
            if rule is None and item.get('module_type')=='blank' and row not in (kit or {}).get('rows',[]):
                lines.add('work','drilling-unverified:'+(article or name),'Присадка · '+name,None,'шт.',
                          reason='Уточнить схему присадки')
            if rule is not None and qty is not None:
                drill_costs(operations, lines, rule, qty, frame=(profile or '').startswith('z1:'))
            if (profile or '').endswith('joint:cam') and not article:
                continue
            if unit=='m' and product.get('stockMm') and qty is not None:
                cuts[article].append((float(decimal(qty)*1000),item['item_id']))
                continue
            rate = decimal(product['price'])/decimal(product['pack']) if product else None
            row_key = (article+'·'+name if article=='05.0360' else article or name)+':'+unit
            if frame and article in ('MZR 01','MZR 02') and modus_frames.finish(item)!='A25':
                row_key += ':'+modus_frames.finish(item)
            # A native BAZIS item with the same SKU must keep its own price policy.
            if product.get('reference'):
                row_key += ':reference'
            lines.add('hardware',row_key,name,qty,UNITS.get(unit,unit),rate,record=product,
                      article=article or None,photo=product.get('photo'),reason='Уточнить количество' if qty is None else
                      'Уточните цену AKS по артикулу '+article if rate is None and (
                          article in WALL_DRYERS or spec.get('kitchenModel') and article in kitchen.AKS_PRICE_REQUESTS) else
                      'Уточните цену Hettich по артикулу '+article if rate is None and spec.get('kitchenModel')
                      and article in kitchen.HETTICH_PRICE_REQUESTS else None)
    lines.owner(None)
    for article,pieces in cuts.items():
        product = prices.get(article,{})
        length = product.get('stockMm')
        ok = length and all(0 < span <= length for span,_ in pieces)
        qty = len(pack_lengths(pieces,length,4.4)) if ok else None
        if lines.breakdown:
            owners={lines.breakdown.by_item.get(key) for _,key in pieces}
            lines.breakdown.current=owners.pop() if len(owners)==1 else (kitchen.SHARED,None)
        lines.add('hardware',article+':stock',product.get('name') or 'Профиль · '+article,qty,'хлыст',
                  product.get('price'),record=product,article=article,photo=product.get('photo'),
                  reason=None if ok else 'Уточнить длину хлыста')
        if lines.breakdown and article in drawer_profiles:
            lines.breakdown.share_profile(article+':stock',pieces)
        if lines.details is not None and ok:
            lines.details.profiles['hardware',article+':stock'] = pieces


def calculate(scene, markup=0, date=None, rates=None, *, include_module_breakdown=False, market=None, audit=None):
    scene = with_default_worktops(scene)
    book, prices, drilling = rates or ratebook()
    items = scene.get('items') or []
    if any(item.get('draft_execution') for item in items):
        items = [item for item in items if not reference_geometry(item)]
        scene = {**scene, 'items': items}
    has_kitchen = any(kitchen.is_kitchen(it) for it in items) or bool(scene.get('wallPanels') or scene.get('plinths'))
    lines = Lines(kitchen.Breakdown(items) if has_kitchen or include_module_breakdown else None, market)
    if audit is not None:
        from .estimate_details import EstimateDetails
        lines.details = EstimateDetails()
    racks = [it for it in items if it.get('module_type') == 'modus_pa02']
    if racks:
        rows = [[it['width'], it['height'], it['depth'], it['modus_pa02']] for it in racks]
        bills = kitchen.geometry(json.dumps({'racks': rows}, allow_nan=False).encode())
        for part, bill in zip(racks, bills, strict=True):
            lines.owner(part)
            for row in bill:
                lines.add('hardware', 'pa02:'+row['name'], row['name'], row['qty'], row['unit'],
                          reason='Уточнить стоимость комплектации PA 02.')
        lines.owner(None)
        items = [it for it in items if it.get('module_type') != 'modus_pa02']
        scene = {**scene, 'items': items}
    partitions = [it for it in items if it.get('module_type') == 'modus_partition']
    if partitions:
        rows = [[it['width'], it['height'], it['modus_partition']] for it in partitions]
        bills = kitchen.geometry(json.dumps({'partitions': rows}, allow_nan=False).encode())
        for part, bill in zip(partitions, bills, strict=True):
            lines.owner(part)
            for row in bill:
                lines.add('hardware', 'partition:'+row['name'], row['name'], row['qty'], row['unit'],
                          reason='Уточнить стоимость комплектации перегородки Modus.')
        lines.owner(None)
        items = [it for it in items if it.get('module_type') != 'modus_partition']
        scene = {**scene, 'items': items}
    kits = [it for it in items if it.get('module_type') == 'modus_ms161']
    # One kit per opening. The recipe is shared by all carcass panels.
    for panel in items:
        group = panel.get('assistant_carcass') or {}
        spec = group.get('spec') or {}
        if spec.get('coupeMS161') and panel['item_id'] == str(group['group_id'])+':top':
            t = spec['thickness']
            kits.append({**panel, 'modus_ms161': spec['coupeMS161'],
                         'width': spec['width']-2*t,
                         'height': spec['height']-t*(1 if spec.get('bottomFit')=='none' else 2)})
    if kits:
        from .modus_estimate import add_kits
        add_kits(kits, lines, book['operations'], CUT)
        # A door kit has no carcass. Its panels and mechanisms are already counted.
        items = [it for it in items if it.get('module_type') != 'modus_ms161']
        scene = {**scene, 'items': items}
    geometry = None
    if has_kitchen:
        geometry=kitchen.project_geometry(scene)
        panels=[]
        for it in items:
            module=geometry['modules'].get(it['item_id'])
            if module is None:
                panels.append(it)
            else:
                owner=kitchen.source_owner(it)[0]
                panels.extend(kitchen.board_panel(p,owner,book,it.get('body_variant_id')) for p in module['panels'])
        panels.extend(kitchen.board_panel(p,kitchen.SHARED,book) for p in geometry['extraPanels'])
        panel_costs({**scene,'items':panels},book,lines)
        if audit is not None and items and not geometry['issues'] and all(
                it.get('blum_case') or (it.get('assistant_carcass') or {}).get('spec', {}).get('kitchenModel')
                and not it.get('bazis_file') for it in items):
            audit.extend(kitchen.audit_parts(panels, book))
        by_id = {it['item_id']: it for it in items}
        for op in geometry['operations']:
            lines.owner(by_id.get(op.get('item')))
            qty=decimal(op['mm'])/1000 if 'mm' in op else op['qty']
            lines.work(book['operations'],op['key'],qty,op['name'],op.get('unit','м'))
            if tie := op.get('tie'):
                article = tie['article']
                product = prices.get(article) or {}
                rate = decimal(product['price'])/decimal(product['pack']) if product else None
                lines.add('hardware',article+':pcs',tie['name'],qty*tie['quantity'],'шт.',rate,
                          record=product,article=article,photo=product.get('photo'))
        lines.owner(None)
        for issue in geometry['issues']:
            lines.add('work','shared:'+issue,issue,None,'',reason='Уточнить конструкцию')
    else:
        def resolve_push(item):
            spec = (item.get('assistant_carcass') or {}).get('spec') or {}
            key = item['item_id'].rpartition(':')[2]
            if item.get('blank_axis')!='front':
                return False
            if key.startswith('mezz-door-'):
                push = ((spec.get('surround') or {}).get('upper') or {}).get('push')
            else:
                push = (((spec.get('front') or {}).get('hinges') or {}).get(key) or {}).get('push')
            return isinstance(push, dict) and push.get('mount', 'auto')=='auto'
        if any(resolve_push(i) for i in items):
            geometry = {'pushMounts': kitchen.project_geometry(scene).get('pushMounts', {})}
        panel_costs(scene,book,lines)
    hardware_costs(scene,book,prices,drilling,lines,geometry)
    if scene.get('kitchenModus') or geometry and geometry.get('upperKB'):
        from .modus_kitchen import estimate as estimate_kitchen_profiles
        estimate_kitchen_profiles(scene,lines,(geometry or {}).get('upperKB',[]))
    result = lines.finish(markup, date or datetime.now(ZoneInfo('Europe/Minsk')).date().isoformat(),
                          scene.get('installationCents', 0), scene.get('materialPriceOverrides'), scene.get('estimateDecisions'),
                          assembly_cents=scene.get('assemblyCents', 0), delivery_cents=scene.get('deliveryCents', 0))
    if lines.details is not None:
        result['estimateDetails'] = lines.details.projection(result,lines.sources,
            physical=bool(getattr(audit, 'physical', False)))
    return result


def customer_currency(quote):
    currency = quote.get('currency', 'BYN')
    fx = quote.get('fx')
    result = {'currency': currency} if currency != 'BYN' or fx else {}
    if fx:
        result['fx'] = {key: fx[key] for key in ('date','source','stale') if key in fx}
    return result


def customer_totals(quote):
    """Only customer selling amounts are passed from the estimate into the album."""
    groups = {}
    has_price = False
    for group in quote['groups'].values():
        priced = group['missing'] < len(group['rows'])
        has_price = has_price or priced
        groups[group['title']] = group['total'] if priced or not group['rows'] else None
    return dict(date=quote['date'], total=quote['total'] if has_price else None,
                complete=has_price and quote['complete'], missing=quote['missing'], groups=groups) | customer_currency(quote)


def project_prices(price):
    """Only selling amounts. Separately agreed services are outside the furniture price."""
    price = price or {}
    groups = price.get('groups', {})
    board, work = (groups.get(GROUPS[key]) for key in ('materials', 'work'))
    hardware = groups.get(GROUPS['hardware'])
    without = cents(decimal(board) + decimal(work)) if board is not None and work is not None else None
    amount = price.get('total')
    services = sum(decimal(groups.get(title) or 0) for title in AGREED_SERVICES.values())
    total = cents(decimal(amount) - services) if amount is not None else None
    return {
        'with_hardware': float(total) if total is not None else None,
        'without_hardware': float(without) if without is not None else None,
        'hardware': float(hardware) if hardware is not None else None,
        'complete': bool(price.get('complete')),
    } | customer_currency(price)
