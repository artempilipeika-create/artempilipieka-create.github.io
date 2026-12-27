"""Indicative costs for framed leaves, in BYN before markup."""
from decimal import Decimal

from . import modus_by as by, modus_frames

POLISH = 'https://steklohit.by/uslugi/obrabotka-kromki'
SCREWS = 'https://mshop.by/catalog/vint-s-potajnoj-golovkoj-zip-lok'
# A local hourly benchmark, not a workshop quote. Time allowances are estimates.
HOURLY = Decimal('50')
WORK = 'https://master-minsk.by/'
DIVIDER_WORK = 'Обработка MZS'
WORK_RATES = {
    'modus-divider': (DIVIDER_WORK, 'Присадка MZS · 8 отверстий, из них 6 с зенковкой на разделитель', 8 * 2),
    'modus-factory-hinge': ('Обработка петли MF', 'Фрезеровка посадки Modus · корпус и рамка', 10),
    'modus-hinge': ('Обработка Modus под петлю', 'Обработка рамки Modus под петлю Blum', 10),
    'modus-assembly': ('Сборка рамки Modus', 'Сборка рамки Modus · запилы, подготовка углов, установка стекла и расходники', 30),
}


def work_rate(key):
    code, title, minutes = WORK_RATES[key]
    rate = by.quote(by.money(HOURLY * minutes / 60),
                    f'трудоёмкости · {minutes} мин при {HOURLY} BYN/ч · ориентир по Минску', WORK)
    return dict(rate, name=title, pack=1, unit='pcs')


def add_work(lines, operations, key, qty):
    code, title, _ = WORK_RATES[key]
    record = operations.get(key) or {}
    if record.get('price') is None:
        record = work_rate(key)
    lines.add('work', key, title, qty, 'шт.', record['price'], record=record, price_key='hardware:pcs:'+code)


def add_hinge_machining(lines, operations, qty):
    add_work(lines, operations, 'modus-hinge', qty)


# Estimate MZ 01 at AKS's per-metre Z-1 rate, then scale by relative section
# area within the Modus range. The selected profile and its finish never change.
AREAS = {member['sku']: member['area'] for frame in modus_frames.ALL_FRAMES.values()
         for member in (frame['hingeStile'], frame['freeStile'], frame['rail'])}
AREAS.update(modus_frames.DIVIDER_AREAS)


def profile_price(sku):
    if sku not in AREAS:
        return {}
    rate = by.aks('Z1', 'Z-1, пересчёт по сечению относительно MZ 01', by.FRAME_CARDS.get(sku, by.MF.rstrip('/')))
    rate['price'] = by.money(rate['price'] * Decimal(str(AREAS[sku])) / Decimal(str(AREAS['MZ 01'])))
    return rate


def _divider_rates():
    def item(name, record, unit='pcs'):
        return dict(record, name=name, unit=unit, pack=1)

    return {
        'MZR 01': item('Ручка-скоба Modus MZR 01 · 80 мм',
                       by.aks('116548', 'скоба AK700 128 мм', by.MZ+'ruchka-dlya-razdelitelnogo-profilya.html')),
        'MZR 02': item('Ручка-зацеп Modus MZR 02 · 80 мм',
                       by.aks('92253', 'накладная MONBLAN 150 мм', by.MZ+'ruchka-dlya-razdelitelnogo-profilya-1.html')),
        'MZS': item('Крепление разделителя Modus с винтами',
                    by.aks('118236', 'крепление профиля с винтами',
                           by.FITTINGS+'kreplenie-dlya-razdelitelnogo-profilya.html')),
        'MZS 01': item('Разделитель Modus MZS 01 · A25', profile_price('MZS 01'), 'm'),
        'MZS 02': item('Накладка Modus MZS 02 · A25', profile_price('MZS 02'), 'm'),
        **{code: work_rate(key) for key, (code, _, _) in WORK_RATES.items()},
    }


DIVIDER_RATES = _divider_rates()


def profile_key(sku, finish):
    default = 'A26' if sku.startswith('MF 3') else 'A25'
    return 'modus-frame:'+sku+(':'+finish if finish != default else '')


def offer_rates(item):
    if not modus_frames.review_note(item):
        return {}
    front=item['assistant_carcass']['spec']['front']
    offer=front.get('mf60Offer') or {}
    match=(item['width'],item['height'],modus_frames.setting(item).get('article'),
           modus_frames.finish(item),modus_frames.filling(item,0))
    if tuple(offer.get(k) for k in ('width','height','article','finish','glass'))!=match:
        return {}
    return offer['rates']


def offer_line(key, record, rates, name):
    if name not in rates:
        return key,record
    price=Decimal(str(rates[name]))
    # Keep unlike quotations apart, even in a scene with multiple cabinets.
    return f'{key}:offer:{price}',dict(price=price,source='Цена проекта MF 60 · BYN',mf60_offer=True)


def add_frame(lines, operations, code, width, height, glass_perimeter, finish=None, *, rates=None):
    """Charge net lengths. The handle stile already includes its integrated grip."""
    for member, span in modus_frames.members(code, float(width), float(height)):
        sku = member['sku']
        record = profile_price(sku)
        finish = finish or modus_frames.CATALOG['profiles'][code][0]
        key,record=offer_line(profile_key(sku,finish),record,rates or {},sku)
        lines.add('hardware', key, f'Профиль Modus {sku} · {finish}',
                  Decimal(str(span))/1000, 'м', record.get('price'), article=sku, record=record)

    def part(article, name, qty, record, unit='шт.'):
        key,record=offer_line('modus-part:'+article,record,rates or {},'screw')
        lines.add('hardware', key, name, qty, unit, record['price'], article=article, record=record)

    if code == 'MF 60':
        part('MF 60 3.5x30', 'Саморез по металлу 3,5×30 мм · MF 60', 6,
             by.aks('12867', 'универсальный саморез 5×30, только оценка цены'))
    elif code in modus_frames.FACTORY:
        family = modus_frames.FACTORY[code]['factory']
        cast = family in ('MF 50','MF 70')
        part('Уголок '+family, 'Уголок Modus '+family+(' · литой' if cast else ' · 2 левых и 2 правых с крепежом'),
             4, by.aks('118236','уголок для профиля',by.MF.rstrip('/')))
        if cast:
            part('Винт '+family,'Винт литого уголка '+family,16,
                 by.quote(Decimal('1.54') / 50, 'винту М4×8 STARFIX · упаковка 50 шт.', SCREWS, SCREWS))
    elif code.startswith('MF 3'):
        part('MF 30/31/32', 'Литой уголок Modus · серия MF 30', 4,
             by.aks('118236', 'металлический уголок для профиля',
                    by.FITTINGS+'ugolok-dlya-sborki-profilej-mf-30-i-mf-31-litoj.html'))
        part('MF 30 M4x8', 'Винт к литому уголку · серия MF 30', 16,
             by.quote(Decimal('1.54') / 50, 'винту М4×8 STARFIX · упаковка 50 шт.', SCREWS, SCREWS))
    else:
        narrow = code in ('MZ 01','MZ 02','MZ 07')
        part('СП01 MODUS' if narrow else 'СП MODUS',
             ('Узкий' if narrow else 'Широкий')+' уголок Modus с крепежом', 4,
             by.aks('118236', 'металлический уголок для профиля с винтами',
                    by.FITTINGS+('ugolok-uzkij.html' if narrow else 'ugolok-shirokij.html')))

    if code in ('MZ 10', 'MZ 12'):
        rate = operations.get('modus-polish-4') or {}
        if rate.get('price') is None:
            rate = by.quote(Decimal('13'), 'тарифу «Стеклохит» от 13 BYN/м', POLISH, POLISH)
        lines.add('work', 'modus-polish-4', 'Полировка стекла 4 мм · MZ 10 и MZ 12',
                  glass_perimeter, 'м', rate['price'], record=rate)
    elif code != 'MF 60':
        clear = code in ('MZ 07','MZ 17')
        url = by.FITTINGS+('uplotnitel-mz-07-17.html' if clear else 'uplotnitel-mz.html')
        part('MZ 07/17' if clear else 'MZ L black',
             'Прозрачный уплотнитель Modus MZ 07/17' if clear else 'Уплотнитель MZ · чёрный',
             glass_perimeter, by.quote(Decimal('3'), 'аналогу Furnitura-Shop · уплотнитель 4 мм', by.SEAL, url), 'м')
    if rates is not None:
        # A priced kit is not a drilling plan. Never infer the number of
        # hinges, mounting holes, packing pieces or metres of seal.
        for group,key,title in (
            ('hardware','seal','MF 60 · уплотнение створки, проверить необходимость'),
            ('hardware','hinges','MF 62 · комплект петель с планками на створку'),
            ('work','processing','MF 60 · доп. обработка створки сверх резки и сборки'),
        ):
            ident,offer=offer_line('mf60-'+key,{},rates,key)
            lines.add(group,ident,title,1,'компл.',offer.get('price'),record=offer,
                      reason=None if offer else 'Уточнить состав и цену по карте проекта')
    if rates and 'assembly' in rates:
        ident,offer=offer_line('modus-assembly',{},rates,'assembly')
        lines.add('work',ident,WORK_RATES['modus-assembly'][1],1,'шт.',offer['price'],record=offer)
    else:
        add_work(lines, operations, 'modus-assembly', 1)


def add_dividers(lines, operations, code, width, option, finish='A25'):
    for sku, span in modus_frames.rails(code, float(width), option):
        rate = DIVIDER_RATES[sku]
        lines.add('hardware', profile_key(sku, finish), rate['name'].replace('A25',finish), Decimal(str(span))/1000, 'м',
                  rate['price'], article=sku, record=rate)
    add_work(lines, operations, 'modus-divider', len(option['divs']))
