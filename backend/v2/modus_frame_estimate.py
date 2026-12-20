"""Glass doors with Blum hinges. Dated public estimates, not supplier contracts."""
from decimal import Decimal, ROUND_HALF_UP

from . import modus_frames


DATE = '2026-12-20'
# https://api.nbrb.by/exrates/rates/RUB?parammode=2&ondate=2026-12-20
RUB = Decimal('3.6622') / 100
RF = 'https://vologda.rusfk.ru/catalog/alyuminievyy_profil_razlichnogo_naznacheniya/profil_fasadnyy/'
PROFILES = RF + 'profil_chernyy_matovyy_brash_okraska/'
FITTINGS = RF + 'furnitura_dlya_fasadnogo_profilya/'
FTECH = 'https://ftech.su/catalog/alyuminievye_sistemy_modus/ramochnyy_fasadnyy_profil/37681/'
METAL_SCREW = 'https://1001krep.ru/samorez-din-7982-h-potaynoy-shlits-phillips-3-5x30mm-artikul-65349'
WORK = 'https://basis-vrn.ru/dveri-kupe-na-zakaz/'
POLISH = 'https://steklohit.by/uslugi/obrabotka-kromki'


def byn(rubles, metres='1', precision='0.01'):
    return (Decimal(rubles) * RUB / Decimal(metres)).quantize(Decimal(precision), rounding=ROUND_HALF_UP)


# Price in RUB per stock length, length in metres, public product card.
STOCK = {
    'MZ 01': ('2909.40', '6', '112911'),
    'MZ 02': ('2598.70', '6', '114816'),
    'MZ 04': ('4914', '6', '114877'),
    'MZ 07': ('2359.50', '6', '119575'),
    'MZ 09': ('3360', '6', '37681'),
    'MZ 10': ('4561.70', '6', '120516'),
    'MZ 12': ('3753.10', '6', '121351'),
    'MZ 13': ('4722.90', '6', '112908'),
    'MZ 13-01': ('4001.40', '2.85', '120953'),
    'MZ 17': ('4521.40', '6', '125797'),
    'MF 30': ('4552.60', '5.5', '113196'),
    'MF 31': ('5705.70', '2.85', '113197'),
    'MF 32': ('6004.70', '5.5', '121284'),
    'MF 60': ('3399.50', '6', '121270'),
    'MF 61': ('4201.60', '6', '121866'),
    'MF 62': ('6496.10', '6', '121867'),
}
ANALOGUES = {'MF 33': 'MF 31', 'MF 34': 'MF 32', 'MF 35': 'MF 31'}


def profile_price(sku):
    source = ANALOGUES.get(sku, sku)
    if source not in STOCK:
        return {}
    price, length, product = STOCK[source]
    reference = 'каталогу РФК, курс НБРБ'
    link = PROFILES + product + '/'
    if sku == 'MZ 09':
        link, reference = FTECH, 'аналогу MZ 09 A00 · серебро'
    elif source != sku:
        reference = f'аналогу {source} A26'
    return dict(price=byn(price, length), date=DATE, source=link, reference=reference)


def add_work(lines, operations, key, title, qty, unit, price, source=WORK):
    # Keep a workshop-specific rate when entered, including an explicit zero.
    record = operations.get(key, dict(price=price, source=source, date=DATE,
        reference='тарифу «Стеклохит»' if source == POLISH else 'тарифу «Базис Воронеж», курс НБРБ'))
    lines.add('work', key, title, qty, unit, record.get('price'), record=record)


def add_hinge_machining(lines, operations, qty):
    add_work(lines, operations, 'modus-hinge', 'Обработка рамки Modus под петлю Blum',
             qty, 'шт.', byn('200'))


def add_frame(lines, operations, code, width, height, glass_perimeter):
    """Lengths are net cuts. The grip on a handle stile is already part of its price."""
    for member, span in modus_frames.members(code, float(width), float(height)):
        sku = member['sku']
        record = profile_price(sku)
        finish = 'A26' if sku.startswith('MF 3') else 'A25'
        lines.add('hardware', 'modus-frame:'+sku, f'Профиль Modus {sku} · {finish}',
                  Decimal(str(span))/1000, 'м', record.get('price'), article=sku, record=record)

    def part(article, name, qty, rubles, product, *, unit='шт.', reference=None):
        source = METAL_SCREW if product == '65349' else FITTINGS + product + '/'
        record = dict(date=DATE, source=source, reference=reference or 'каталогу РФК, курс НБРБ')
        price = byn(rubles, precision='0.00001' if Decimal(rubles) < 2 else '0.01')
        lines.add('hardware', 'modus-part:'+article, name, qty, unit, price, article=article, record=record)

    if code == 'MF 60':
        part('MF 60 3.5x30', 'Саморез по металлу 3,5×30 мм · MF 60', 6, '1.17', '65349',
             reference='саморезу DIN 7982 · 65349')
    elif code.startswith('MF 3'):
        part('MF 30/31/32', 'Литой уголок Modus · серия MF 30', 4, '239.20', '114842')
        part('MF 30 M4x8', 'Винт к литому уголку · серия MF 30', 16, '1.40', '123569',
             reference='аналогу M4×8 · 16.0029')
    elif code in ('MZ 01', 'MZ 02', 'MZ 07'):
        part('СП01 MODUS', 'Узкий уголок Modus с крепежом', 4, '101.40', '112913')
    else:
        part('СП MODUS', 'Широкий уголок Modus с крепежом', 4, '143', '112914')

    if code in ('MZ 10', 'MZ 12'):
        add_work(lines, operations, 'modus-polish-4', 'Полировка стекла 4 мм · MZ 10 и MZ 12',
                 glass_perimeter, 'м', Decimal('13'), POLISH)
    elif code in ('MZ 07', 'MZ 17'):
        part('MZ 07/17', 'Прозрачный уплотнитель Modus MZ 07/17', glass_perimeter, '45.50', '115234', unit='м')
    elif code != 'MF 60':
        part('MZ L black', 'Уплотнитель MZ · чёрный', glass_perimeter, '41.60', '96555',
             unit='м', reference='чёрному L-образному уплотнителю для алюминиевых фасадов')

    add_work(lines, operations, 'modus-assembly',
             'Сборка рамки Modus · запилы, подготовка углов, установка стекла и расходники',
             1, 'шт.', byn('1500'))


def add_dividers(lines, operations, code, width, option):
    titles = {'MZS 01': 'Разделитель', 'MZS 02': 'Накладка'}
    for sku, span in modus_frames.rails(code, float(width), option):
        lines.add('hardware', 'modus-frame:'+sku, f'{titles[sku]} Modus {sku} · A25',
                  Decimal(str(span))/1000, 'м', article=sku, reason=f'Уточните цену за метр {sku} A25.')
    machining = operations.get('modus-divider', {})
    lines.add('work', 'modus-divider', 'Присадка MZS · 8 отверстий с зенковкой по схеме на разделитель',
              len(option['divs']), 'шт.', machining.get('price'), record=machining)
