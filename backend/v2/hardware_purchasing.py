"""Manager-facing purchasing catalogue. One row per SKU and purchase unit."""
import json
from functools import lru_cache
from pathlib import Path

from .material_prices import hardware_price_key
from .modus_estimate import MS_PURCHASES
from .modus_frame_estimate import DIVIDER_RATES
from .sink_drawers import BLACK_M500_SIDES, KITS as SINK_KITS, TANDEM as TANDEM_SINK, sink_purchase_rows


BASE = Path(__file__).parent
PLAN = BASE / 'cabinet_assets' / 'planner'


@lru_cache(maxsize=1)
def hardware_catalogue():
    def read(name):
        return json.loads((PLAN / (name + '.json')).read_text(encoding='utf-8'))

    rates = json.loads((BASE / 'estimate_data/hardware.json').read_text(encoding='utf-8'))
    rows = {}
    seen = set()

    def add(code, name, unit):
        sku = ' '.join((code or '').split())
        key = hardware_price_key(sku, unit)
        if not key or key in rows:
            return
        seen.add(sku)
        rate = rates.get(sku, {})
        amount = rate.get('price')
        if amount is not None and unit != 'stock':
            amount = round(amount / rate['pack'], 6)
        supplier = rate.get('supplier') or {}
        rows[key] = dict(key=key, name=rate.get('name') or name or sku, article=sku, unit=unit,
                         units=[unit], catalogue_price=amount, checked=rate.get('date'),
                         supplier=supplier.get('url') or (rate.get('source') if not rate.get('reference') else None))

    add('Z1','Алюминиевый профиль Z1','m')
    for sku, estimate in {**DIVIDER_RATES, **MS_PURCHASES}.items():
        if rates.get(sku, {}).get('price') is None:
            suffix = ' · ориентир по '+estimate['reference'] if estimate.get('reference') else ''
            rates[sku] = dict(estimate, price=float(estimate['price']),
                              name=estimate['name']+suffix)
        add(sku, estimate['name'], estimate['unit'])
    for code, item in read('hardware-supplements').items():
        add(code, item['name'], item['unit'])
    for family in ('wall-dryers', 'lower-dryers', 'tall-cargo-kits', 'kitchen-pullouts',
                   'kitchen-baskets', 'kitchen-magic-corners', 'cabinet-hangers'):
        for code, item in read(family).items():
            add(item.get('article') or code, item.get('label') or item.get('name') or item.get('series'),
                'pcs' if code in ('84457','123728') else 'set')
    for foot in read('decor-feet'):
        add(foot['article'], f"Опора {foot['name']} · {foot['height']} мм · {foot['finish']}", 'pcs')
    for centre in read('decor-centres').values():
        if centre.get('socket'):
            add(centre['article'], 'Центральная опора · '+centre['name'], 'pcs')
            add(centre['socket'], 'Подпятник Hettich Planform под прикручивание', 'pcs')
    for code, push in read('wardrobe-aks-push').items():
        if code not in rates:
            add(code, push['name'], 'pcs')
    for item in read('kitchen-corner-hinges') + read('wardrobe-prime-hinges'):
        add(item['article'], item.get('label') if item.get('blindPlate') else item['file'].removesuffix('.fr3d'), 'pcs')
        if plate:=item.get('blindPlate'):
            add(plate['article'], 'Blum · планка H3 под фальшпанель '+plate['article'], 'pcs')
    blum = read('blum-applications')
    add('84.4140','Колпачок Blum для стекла · с двумя винтами 605.1100', 'pcs')
    for item in blum['hinges']+list(blum['thinVariants'].values())+list(blum['glassVariants'].values()):
        add(item['article'], 'Blum '+item['series']+' · '+item['article'], 'pcs')
    for item in blum['plates']:
        shape='CRISTALLO · под клей' if item.get('onGlass') else f"H{item['height']}"
        add(item['article'], f"Планка Blum {shape} · {item['article']}", 'pcs')
    # A mechanism can be used in several schemes. Enter supplier prices once
    # per article, keeping the hinge, plate and wedges independently priced.
    for kit in read('blum-angled').values():
        add(kit['article'], 'Угловая петля Blum · '+kit['article'], 'pcs')
        add(kit['plate'], 'Планка Blum · '+kit['plate'], 'pcs')
        if kit.get('wedge'):
            add(kit['wedge'], 'Клин Blum · '+kit['wedge'], 'pcs')
    fittings = read('wardrobe-z1-data')
    for group in ('boardHinges','hinges','plates'):
        for item in fittings[group]:
            add(item['article'], 'Blum ' + item['article'], 'pcs')
    for kit in (*SINK_KITS.values(), *TANDEM_SINK.values()):
        for item in sink_purchase_rows(kit['hardware']):
            add(item['article'], item['name'], item['unit'])
    for system in {**read('workshop-drawer-kits'), **read('blum-movento')}.values():
        for size in system['sizes']:
            for kit in size['kits']:
                for item in kit['hardware']:
                    code = ' '.join((item.get('article') or '').split())
                    if code == '770F5002S Z R+L V1 OG-M':
                        continue  # Purchased as two sides and covers in purchasing_rows().
                    add(code, item['name'], 'stock' if rates.get(code,{}).get('stockMm') else item['unit'])
    for item in read('blum-boxes')['hardware']:
        code = ' '.join((item.get('article') or '').split())
        if code not in BLACK_M500_SIDES and code != '770F5002S Z R+L V1 OG-M':
            add(code, item['name'], 'stock' if rates.get(code,{}).get('stockMm') else item['unit'])
    for sku, rate in rates.items():
        if sku not in seen:
            unit = 'stock' if rate.get('stockMm') else 'set' if rate['unit'].startswith('компл') else 'pcs'
            add(sku, rate.get('name'), unit)
    return rows
