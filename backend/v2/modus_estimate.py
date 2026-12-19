"""Modus MS 161. Price the *same* cuts and sets as the local BAZIS worker."""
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


def add_kits(items, lines, operations, settings):
    # The cache and worker limit are shared with other geometry requests.
    data = [[it['width'], it['height'], it['modus_ms161']] for it in items]
    kits = kitchen_estimate.geometry(json.dumps({'modusKits': data}, allow_nan=False).encode())
    boards, owners = [], {}
    for item, kit in zip(items, kits, strict=True):
        lines.owner(item)
        if 'error' in kit:
            lines.add('work', 'ms161:check:'+item['item_id'], 'MS 161', None, '', reason=kit['error'])
            continue
        for width, height, thickness in kit['cuts']:
            if thickness == 4:
                lines.work(operations, 'glass-cut-4', (Decimal(str(width))+Decimal(str(height)))/500)
            else:
                key = 'ms161-board-'+str(len(boards))
                boards.append(dict(detail_id=key, width=str(width), length=str(height), qty=1,
                                   grain='length', rotation=False))
                owners[key] = item
        for row in kit['lines']:
            code, unit = row['code'], row['unit']
            cost = _PRICES.get(code)
            rate = Decimal(cost)/100 if cost is not None else None
            record = {'date': '2026-12-19', 'source': 'Modus MS 161'}
            if rate is not None and unit != 'м²':
                record['reference'] = {
                    'MS 310 A51': 'MS 310C A51',
                    'MS 415': 'базовому MS 415 без учёта отделки',
                    'MS 10/4 BK': 'чёрному аналогу 10/4',
                    'MS 10/4 CL': 'прозрачному аналогу 10/4',
                }.get(code, 'каталогу РФ в пересчёте по курсу НБРБ')
            group = 'materials' if unit == 'м²' else 'hardware'
            key = 'ms161:'+code
            if code == 'MS 415':
                key += ':'+item['modus_ms161']['finish']
            lines.add(group, key, row['title']+' · '+code, row['quantity'], unit,
                      rate, article=code, record=record,
                      reason='Уточните цену комплекта Modus '+code if rate is None else None)
    if boards:
        cuts = {}
        try:
            sheet_estimator.estimate(dict(length='2800', width='2070'), boards, settings, cut_by_detail=cuts)
        except sheet_estimator.PlacementError:
            lines.owner(None)
            lines.add('work', 'ms161:stock', 'Раскрой вставок 10 мм', None, 'м',
                      reason='Проверьте раскрой на листе 2800 × 2070 с учётом припусков.')
        else:
            for key, metres in cuts.items():
                lines.owner(owners[key])
                lines.work(operations, 'cut18', metres, 'Раскрой плиты 10 мм')
    lines.owner(None)
