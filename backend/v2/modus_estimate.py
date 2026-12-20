"""Modus MS. Price the same cuts and sets as the local BAZIS worker."""
import json
from collections import Counter
from decimal import Decimal

from . import modus_by as by

# Belarusian retail benchmarks only. Never substitute a different product in
# the project, workstation or order link. All amounts are BYN before markup.
CHECKED = '2026-12-21'
ROLLER = by.SHOP+'sistema-razdvizhnykh-dverey-tipa-senator-roli/'
HEAVY = by.SHOP+'senator-zakrytyy-usilennyy-sistema-r/'
GLASS = 'https://4dom.by/uslugi/rezka-stekla-i-zerkal/'
SOFT = 'https://new-design.by/product/kit-0197-komplekt-dovodchikov-dlya-razdvizhnoj-dveri-maks-40-kg/'
SCREWS = by.SHOP+'416-samorezy-mebelnye/'
WORK = 'https://timbel.info/wp-content/uploads/2026/11/prajs-uslugi-14.09.26-gomelminsk-na-sajt.pdf#page=2'
SOFT_PRICE = Decimal('127.39')
ROLLER_PRICE = {'R3+': Decimal('15'), 'R4': Decimal('20')}


def cabinet_work_rate(key):
    """Public VAT-inclusive tariffs for known operations on the sliding wardrobe body."""
    if key == 'cutHdf':
        return dict(name='Раскрой ХДФ', price=Decimal('0.80'), unit='м', date='2026-09-14',
                    source=WORK.replace('#page=2', '#page=1'))
    if key in ('drill:35:blind', 'drill:26:blind'):
        return dict(price=Decimal('2.13'), date='2026-09-14', source=WORK, unit='шт.')
    fields = key.split(':')
    if (len(fields) == 3 and fields[0] == 'drill' and fields[1] in ('2','3','5','6','8','10','15')
            and fields[2] in ('end','through','blind')):
        return dict(price=Decimal('0.44'), date='2026-09-14', source=WORK, unit='шт.')
    return None

# Retail prices for an opening profile (5.3 m stick), joining bar, upper
# track and lower track (per metre). Preserve the A25 estimate for unmatched
# finishes and disclose the reference finish on the quote.
FINISHES = {
    'A25': ('чёрный браш', '109.50', '12.50', '39.50',
            'profil-senator-senator-vertikalnyj-otkrytyj-53-metra-chernyj-brashirovannyj',
            'profil-senator-senator-soedinitelnyj-chernyj-brashirovannyj',
            'napravlyayushhaya-senator-senator-verhnyaya-chernyj-brashirovannyj',
            'napravlyayushhaya-senator-senator-nizhnyaya-chernyj-brashirovannyj'),
    'A00': ('серебро', '92.50', '9.00', '29.50', 'profil-vertikalnyy-otkrytyy-serebro',
            'profil-soedinitelnyy-serebro', 'napravlyayushhaya-verkhnyaya-tipa-senator-serebro',
            'napravlyayushhaya-nizhnyaya-tipa-senator-serebro'),
    'A06': ('шампань', '99.50', '9.00', '34.50', 'profil-vertikalnyy-otkrytyy-shampan',
            'profil-soedinitelnyy-shampan', 'napravlyayushhaya-verkhnyaya-tipa-senator-shampan',
            'napravlyayushhaya-nizhnyaya-tipa-senator-shampan'),
    'A16': ('белый глянец', '89.50', '9.00', '31.50', 'profil-vertikalnyy-otkrytyy',
            'profil-soedinitelnyy', 'napravlyayushhaya-verkhnyaya-tipa-senator',
            'napravlyayushhaya-nizhnyaya-tipa-senator'),
}

# Assembly is a workshop service, separate from cutting inserts and site
# installation. Timberland, 14.09.2026, page 2, items 2–4 including VAT.
ASSEMBLY = (
    ('ms-assembly-simple', 'Сборка двери-купе Modus без разделителей', '15.69'),
    ('ms-assembly-1-2', 'Сборка двери-купе Modus с 1–2 разделителями', '31.94'),
    ('ms-assembly-3-plus', 'Сборка двери-купе Modus с 3 и более разделителями', '48.39'),
)


def _purchase_rates():
    rows = {}

    def add(code, name, unit, record):
        rows[code] = dict(record, name=name, unit=unit, pack=1)

    # One KIT 0197 allowance per leaf. D1 and D4 already include lower
    # rollers. Their budget includes a roller allowance inside the set only.
    for code in by.MS_CLOSERS:
        count = 3 if code == 'D4' else 1
        roller = {'D1': 'R3+', 'D4': 'R4'}.get(code)
        amount = count * (SOFT_PRICE + ROLLER_PRICE.get(roller, 0))
        doors = '3 двери' if count == 3 else '1 дверь'
        basis = 'цене комплекта KIT 0197 у «Нового Дизайна»'
        basis += ' + ролики SENATOR (Furnitura-Shop)' if roller else ' · нижние ролики отдельно'
        if count == 3:
            basis += ' · бюджет на три двери'
        name = f'Мягкое закрывание Modus {code} · {doors}'
        name += ' с нижними роликами' if roller else ' без нижних роликов'
        add(code, name, 'set', by.quote(amount, basis, SOFT, by.ms_card(code), CHECKED))

    add('Ворс MS', 'Щёточный уплотнитель Modus · две крайние стойки', 'm',
        by.quote(Decimal('1.50'), 'аналогу Furnitura-Shop · ворс 7×5 мм', by.SHOP+'vors-mebelnyy-serebro/',
                 by.MS_ACCESSORIES+'vors.html', CHECKED))
    add('Зажим MS', 'Зажим для ворса Modus · по два на полосу', 'pcs',
        by.aks('124677', 'держатель профиля, только оценка цены', by.MS_ACCESSORIES+'zazhim-dlya-vorsa.html'))
    add('Стопор MS', 'Металлический стопор Modus для нижней направляющей', 'pcs',
        by.quote(Decimal('2.50'), 'аналогу Furnitura-Shop · стопор купе', by.SHOP+'metallicheskiy-stopor-usy/',
                 by.MS_ACCESSORIES+'stopor-metallicheskij.html', CHECKED))
    add('fs00249', 'Шурупы 4×16 мм для направляющих · резерв 50 шт. на корпус', 'pcs',
        by.quote(Decimal('5.50') / 100, 'расходу крепежа · Furnitura-Shop, цена за 100 шт. пересчитана на штуку',
                 SCREWS, SCREWS, CHECKED))
    for _, name, price in ASSEMBLY:
        add(name, name, 'pcs', dict(price=Decimal(price), date='2026-09-14', source=WORK))
    return rows


MS_PURCHASES = _purchase_rates()


def ms_rate(code, areas, finish=None):
    if code in MS_PURCHASES:
        return MS_PURCHASES[code]
    card = by.ms_card(code)

    def estimate(price, basis, link):
        return by.quote(price, 'аналогу Furnitura-Shop · '+basis, link, card, CHECKED)

    if code.startswith('MS 10/4 '):
        return estimate(3, 'уплотнитель 10/4', by.SEAL)
    if code.startswith('MS '):
        _, sku, *suffix = code.split()
        tone = suffix[0] if suffix else finish
        colour, stick, cross, top, upright_url, cross_url, top_url, bottom_url = FINISHES.get(tone, FINISHES['A25'])
        if sku == '310':
            return estimate(top, 'верхняя направляющая SENATOR, '+colour, by.SHOP+top_url+'/')
        if sku == '320':
            return estimate('17.50', 'нижняя направляющая SENATOR, '+colour, by.SHOP+bottom_url+'/')
        if sku in areas:
            # Use section measurements from the same model as the weight test.
            # One MS 120 metre is budgeted like a metre of the open SENATOR
            # stile. Use the same convention for the dividing bar MS 410.
            divider = sku.startswith('4')
            base = '410' if divider else '120'
            rate = Decimal(cross) if divider else Decimal(stick) / Decimal('5.3')
            scaled = rate * Decimal(str(areas[sku])) / Decimal(str(areas[base]))
            return estimate(by.money(scaled), f'SENATOR, {colour}, по сечению относительно MS '+base,
                            by.SHOP+(cross_url if divider else upright_url)+'/')
    roller = code.split(' · ')[0]
    if roller in ROLLER_PRICE:
        heavy = roller == 'R4'
        return estimate(ROLLER_PRICE[roller], 'ролики SENATOR'+(' усиленные' if heavy else ''),
                        HEAVY if heavy else ROLLER)
    if code in ('стекло 4 мм','зеркало 4 мм'):
        return by.quote(45 if code=='стекло 4 мм' else 62, 'начальной цене «Пресман» · 4dom', GLASS, GLASS)
    if code in ('376 WML (10мм)', '605 SM'):
        # Internal BYSPAN board catalogue. The 10 mm insert remains 10 mm.
        if code == '376 WML (10мм)':
            return by.quote('19.79', 'каталогу МФ · 376 WML 18 мм как ориентир для 10 мм', 'Каталог МФ · 1479')
        return dict(price=16, date=by.DATE, source='Каталог МФ · 1502')
    # New SKUs must remain visible as unpriced until explicitly mapped.
    return dict(supplier=by.supplier(card), source=None, price=None)


def add_finishing(lines, operations, kit, attached):
    # Classify each leaf independently, including mixed glass/board doors.
    tiers = Counter(0 if n == 0 else 1 if n <= 2 else 2 for n in kit['divisions'])
    for tier, qty in tiers.items():
        key, name, _ = ASSEMBLY[tier]
        record = operations.get(key) or {}
        if record.get('price') is None:
            record = MS_PURCHASES[name]
        lines.add('work', key, name, qty, 'шт.', record['price'], record=record, price_key='hardware:pcs:'+name)

    def accessory(code, qty):
        record = MS_PURCHASES[code]
        lines.add('hardware', 'ms161:'+code, record['name'], qty, 'м' if record['unit']=='m' else 'шт.',
                  record['price'], article=code, record=record)

    # MS 163 workshop bill: two outside stiles, both ends of each strip.
    # Frame screws come with the roller kits. Track fixings are only for a
    # cabinet; a standalone opening may require a different substrate fixing.
    accessory('Ворс MS', Decimal(str(kit['doorHeight'])) * 2 / 1000)
    accessory('Зажим MS', 4)
    if attached:
        accessory('fs00249', 50)
    if kit['system'] == 'off':
        accessory('Стопор MS', len(kit['divisions']))


def add_kits(items, lines, operations, settings):
    from . import kitchen_estimate, sheet_estimator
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
            record = ms_rate(code, kit['areas'], finish)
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
        add_finishing(lines, operations, kit, attached=bool(item.get('assistant_carcass')))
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
