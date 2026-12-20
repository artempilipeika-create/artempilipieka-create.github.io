"""Modus MS. Price the same cuts and sets as the local BAZIS worker."""
import json
from decimal import Decimal

from . import kitchen_estimate, sheet_estimator

# Indicative public supply prices converted to BYN per metre, in kopecks.
# In order: stile, upper/lower horizontals, upper/lower tracks.
_PROFILES = ('161', '215', '225', '310', '320')
_RATES = {
    'A25': (2370, 1861, 3175, 3623, 1490),
    'A00': (1915, 1504, 2566, 1761, 1204),
    'A06': (1739, 1385, 2347, 1299, 1224),
    'A11': (2259, 1776, 3028, 3880, 1419),
    'A16': (1989, 1566, 2666, 2433, 1356),
    'A18': (2054, 1609, 2752, 3193, 1481),
    'A19': (2382, 1876, 3195, 2547, 1552),
    'A21': (2425, 1919, 3237, 4256, 1723),
    'A29': (2573, 1828, 3123, 2561, 1614),
    'A51': (1975, 1557, 2652, 2661, 1266),
    'A59': (2742, 1909, 3247, 3317, 1723),
}
_PRICES = {f'MS {code} {finish}': cost for finish, prices in _RATES.items()
           for code, cost in zip(_PROFILES, prices, strict=True)}
_PRICES.update({'MS 415': 1381, 'MS 10/4 BK': 212, 'MS 10/4 CL': 157,
                'R3+': 1719, 'R4': 1852, '376 WML (10мм)': 1979,
                'стекло 4 мм': 3900, 'зеркало 4 мм': 6000})
# Same indicative 19 December rate book as the BAZIS material library, per metre.
_BASE = {
    '110':1961, '120':1545, '130':2151, '140':2675, '145':1439, '150':3855, '155':2000,
    '160':1985, '162':1839, '163':1975, '164':1873, '210':1020, '220':1645, '213':1571,
    '223':2704, '410':1028, '413':1590, '215N':1562, '225N':2661, '415N':1462,
}
_ANALOGUES={'128':'120','165':'161','165N':'161','238':'215','248':'225','428':'415'}
_PRICES.update({'MS '+k:v for k,v in _BASE.items()})
_PRICES.update({'605 SM':1634, 'R3+ · симметричный Ø6':1571, 'R4 · симметричный Ø6':1785,
                'R3+ · асимметричный Ø6':1762, 'R4 · асимметричный Ø6':2047,
                'R3+ · узкий Ø6':1657})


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
            cost = _PRICES.get(code)
            sku=code.removeprefix('MS ') if code.startswith('MS ') else ''
            if sku in _ANALOGUES:
                alt='MS '+_ANALOGUES[sku]
                cost=_PRICES.get(alt+' '+finish,_PRICES.get(alt))
            if code=='R3+ · узкий Ø6' and series=='145':
                cost=1971
            rate = Decimal(cost)/100 if cost is not None else None
            record = {'date': '2026-12-19', 'source': 'Modus MS '+series}
            if rate is not None and unit != 'м²':
                record['reference'] = {
                    'MS 310 A51': 'MS 310C A51',
                    'MS 415': 'базовому MS 415 без учёта отделки',
                    'MS 10/4 BK': 'чёрному аналогу 10/4',
                    'MS 10/4 CL': 'прозрачному аналогу 10/4',
                }.get(code, 'каталогу РФ в пересчёте по курсу НБРБ')
                if sku in _BASE:
                    record['reference']='базовой цене MS '+sku+' без уточнения отделки'
                if sku in _ANALOGUES:
                    record['reference']='аналогу MS '+_ANALOGUES[sku]
            group = 'materials' if unit == 'м²' else 'hardware'
            key = 'ms161:'+code
            if sku in _BASE or sku in _ANALOGUES or code=='MS 415':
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
