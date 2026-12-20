"""Modus MS. Price the same cuts and sets as the local BAZIS worker."""
import json
from decimal import Decimal

from . import kitchen_estimate, sheet_estimator
from . import modus_by as by

# Belarusian estimates only. Product links are always for the selected Modus
# family. Different colours use the same benchmark until a private price is set.
STILE = by.SHOP+'profil-senator-senator-vertikalnyj-otkrytyj-53-metra-chernyj-brashirovannyj/'
CROSS = by.SHOP+'profil-senator-senator-soedinitelnyj-chernyj-brashirovannyj/'
TOP = by.SHOP+'napravlyayushhaya-senator-senator-verhnyaya-chernyj-brashirovannyj/'
BOTTOM = by.SHOP+'napravlyayushhaya-nizhnyaya-tipa-senator/'
ROLLER = by.SHOP+'sistema-razdvizhnykh-dverey-tipa-senator-roli/'
HEAVY = by.SHOP+'senator-zakrytyy-usilennyy-sistema-r/'
GLASS = 'https://4dom.by/uslugi/rezka-stekla-i-zerkal/'


def ms_rate(code, areas):
    card = by.ms_card(code)

    def estimate(price, basis, link):
        return by.quote(price, 'аналогу Furnitura-Shop · '+basis, link, card)

    if code.startswith('MS 10/4 '):
        return estimate(3, 'уплотнитель 10/4', by.SEAL)
    if code.startswith('MS '):
        sku = code.split()[1]
        if sku == '310':
            return estimate('39.50', 'верхняя направляющая SENATOR, чёрный браш', TOP)
        if sku == '320':
            return estimate('17.50', 'нижняя направляющая SENATOR', BOTTOM)
        if sku in areas:
            # Use section measurements from the same model as the weight test.
            # One MS 120 metre is budgeted like a metre of the open SENATOR
            # stile. Use the same convention for the dividing bar MS 410.
            divider = sku.startswith('4')
            base = '410' if divider else '120'
            rate = Decimal('12.50') if divider else Decimal('109.50') / Decimal('5.3')
            scaled = rate * Decimal(str(areas[sku])) / Decimal(str(areas[base]))
            return estimate(by.money(scaled), 'SENATOR, по сечению относительно MS '+base,
                            CROSS if divider else STILE)
    if code.startswith(('R3+', 'R4')):
        heavy = code.startswith('R4')
        return estimate(20 if heavy else 15, 'ролики SENATOR'+(' усиленные' if heavy else ''),
                        HEAVY if heavy else ROLLER)
    if code in ('стекло 4 мм','зеркало 4 мм'):
        return by.quote(45 if code=='стекло 4 мм' else 62, 'начальной цене «Пресман» · 4dom', GLASS, GLASS)
    if code in ('376 WML (10мм)', '605 SM'):
        # Internal BYSPAN board catalogue. The 10 mm insert remains 10 mm.
        if code == '376 WML (10мм)':
            return by.quote('19.79', 'каталогу МФ · 376 WML 18 мм как ориентир для 10 мм', 'Каталог МФ · 1479')
        return dict(price=16, date=by.DATE, source='Каталог МФ · 1502')
    # No public Belarusian price for the exact closer set. Preserve the
    # purchase link and the explicit request for a price, including D4 per set.
    return dict(supplier=by.supplier(card), source=None, price=None)


def add_kits(items, lines, operations, settings):
    # The cache and worker limit are shared with other geometry requests.
    data = [[it['width'], it['height'], it['modus_ms161']] for it in items]
    kits = kitchen_estimate.geometry(json.dumps({'modusKits': data}, allow_nan=False).encode())
    boards, owners = {}, {}
    for item, kit in zip(items, kits, strict=True):
        lines.owner(item)
        recipe=item['modus_ms161']
        series=recipe.get('profile','161')
        finish=recipe['finish']
        if 'error' in kit:
            lines.add('work', 'ms161:check:'+item['item_id'], 'MS '+series, None, '', reason=kit['error'])
            continue
        for width, height, thickness in kit['cuts']:
            if thickness == 4:
                lines.work(operations, 'glass-cut-4', (Decimal(str(width))+Decimal(str(height)))/500)
            else:
                key = 'ms161-board-'+str(len(owners))
                boards.setdefault(thickness,[]).append(dict(detail_id=key, width=str(width), length=str(height), qty=1,
                                   grain='length', rotation=False))
                owners[key] = item
        for row in kit['lines']:
            code, unit = row['code'], row['unit']
            record = ms_rate(code, kit['areas'])
            rate = record['price']
            sku = code.removeprefix('MS ') if code.startswith('MS ') else ''
            group = 'materials' if unit == 'м²' else 'hardware'
            key = 'ms161:'+code
            if sku in kit['areas']:
                key += ':'+finish
            if ' · узкий Ø6' in code and series=='145':
                key += ':145'
            lines.add(group, key, row['title']+' · '+code, row['quantity'], unit,
                      rate, article=code, record=record,
                      reason='Уточните цену комплекта Modus '+code if rate is None else None)
    for thickness, batch in boards.items():
        cuts = {}
        try:
            sheet_estimator.estimate(dict(length='2800', width='2070'), batch, settings, cut_by_detail=cuts)
        except sheet_estimator.PlacementError:
            lines.owner(None)
            lines.add('work', f'ms161:stock:{thickness}', f'Раскрой вставок {thickness} мм', None, 'м',
                      reason='Проверьте раскрой на листе 2800 × 2070 с учётом припусков.')
        else:
            for key, metres in cuts.items():
                lines.owner(owners[key])
                lines.work(operations, 'cut18', metres, 'Раскрой плит для дверей купе')
    lines.owner(None)
