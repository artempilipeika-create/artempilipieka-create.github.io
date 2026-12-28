"""A quotation's public composition and differences between published versions."""
from decimal import Decimal
from uuid import UUID

from . import catalogue
from .catalogue_model import safe_item
from .customer_hardware import module_rows
from .kitchen_worktop import WORKTOP_ID, catalogue_worktop, with_default_worktops
from .project_sales import module_prices, scene_modules
from .wardrobe_estimate import customer_currency, customer_totals

MATERIAL_FIELDS = {
    'body_variant_id': 'Корпус', 'front_variant_id': 'Фасад', 'back_variant_id': 'Задняя стенка',
    'countertopMaterialId': 'Столешница', 'plinthMaterialId': 'Цоколь',
}
PANEL_ROLE = {'front': 'Фасад', 'back': 'Задняя стенка'}


def selected_materials(item):
    for field, role in MATERIAL_FIELDS.items():
        if ident := item.get(field):
            blank_axis = item.get('blank_axis') if item.get('module_type') == 'blank' else None
            yield (PANEL_ROLE.get(blank_axis, role) if field == 'body_variant_id' else role), str(ident)
    for ident in (item.get('part_materials') or {}).values():
        if ident:
            yield 'Отдельная деталь', str(ident)
    for shelf in item.get('shelves') or []:
        if ident := shelf.get('material_variant_id'):
            yield 'Полка', str(ident)


def material_selection(conn, scene, release, *, uid=None):
    ids = {ident for item in scene.get('items') or [] for _, ident in selected_materials(item)}
    for key in ('plinths', 'wallPanels'):
        ids.update(str(item['material_id']) for item in scene.get(key) or [] if item.get('material_id'))
    cards = {WORKTOP_ID: catalogue_worktop()} if WORKTOP_ID in ids else {}
    found = catalogue.material_snapshots(conn, release, [UUID(ident) for ident in ids - {WORKTOP_ID}],
                                         include_archived=True)
    cards.update({ident: safe_item(*row) for ident, row in found.items()})
    if uid:
        from .personal_materials import project_cards
        for key, card in project_cards(conn, uid, ids - cards.keys()).items():
            cards[key] = {field: card[field] for field in ('name','manufacturer','article','variant_id',
                                                           'length','width','thickness','grain','rotation')}
    return cards


def describe_material(scene, cards, role, ident):
    identity = (scene.get('materialIdentities') or {}).get(ident) or {}
    card = cards.get(ident) or {}
    article = card.get('article') or identity.get('article') or ''
    return {'role': role, 'name': card.get('name') or identity.get('name') or
            identity.get('manufacturer') or 'Материал уточняется', 'article': article}


def money_delta(before, after):
    if before is None or after is None:
        return None
    return float((Decimal(str(after)) - Decimal(str(before))).quantize(Decimal('.01')))


def projection(name, brand, number, variant, final, terms, scene, price, materials, module_numbers):
    customer = customer_totals(price)
    rows = module_prices(scene, price)
    modules, material_ids = [], {}
    for module in scene_modules(scene):
        key, parts = module['id'], module['items']
        selected = sorted({entry for part in parts for entry in selected_materials(part)})
        fittings = sorted(module_rows(parts), key=lambda h: (h['name'], h['article'], h['installed']))
        line = rows.get(key, {})
        module_number = module_numbers[key]
        material_ids[str(module_number)] = selected
        modules.append({
            'number': module_number, 'name': module['name'], 'dimensions': module['dimensions'],
            'materials': [describe_material(scene, materials, role, ident) for role, ident in selected],
            'hardware': [{k: row[k] for k in ('name', 'article', 'installed')} for row in fittings],
            'total': float(line['total']) if 'total' in line else None, 'missing': line.get('missing'),
        })
    modules.sort(key=lambda module: module['number'])
    unpriced = [{
        'name': row['name'], 'article': row.get('article') or '',
        'reason': row.get('reason') or 'Уточнить стоимость',
    } for group in price['groups'].values() for row in group['rows'] if row.get('amount') is None]
    client = {
        'project_name': name, 'brand': brand, 'number': number, 'variant': variant,
        'variant_label': {'A': 'А', 'B': 'Б', 'C': 'В'}[variant], 'date': customer['date'],
        'currency': price.get('currency', 'BYN'), 'status': 'final' if final else 'preliminary',
        'total': customer['total'], 'missing': customer['missing'],
        'installation': (price['groups'].get('installation') or {}).get('total'),
        **{key: price['groups'][key]['total'] for key in ('assembly','delivery') if key in price['groups']},
        'installation_terms': terms, 'modules': modules, 'unpriced': unpriced,
    } | customer_currency(price)
    return client, material_ids


def differences(previous, published):
    if not previous:
        return None
    a, b = previous['client'], published['client']
    currency_before, currency_after = (offer.get('currency', 'BYN') for offer in (a, b))
    comparable = currency_before == currency_after
    before = {m['number']: m for m in a['modules']}
    after = {m['number']: m for m in b['modules']}
    changed = []
    for number in sorted(before.keys() | after.keys()):
        left, right = before.get(number), after.get(number)
        old, new = left or {}, right or {}
        fields = {}
        for field in ('dimensions', 'materials', 'hardware'):
            identifies_material = (field == 'materials' and
                                   (previous.get('material_ids') or {}).get(str(number)) !=
                                   (published.get('material_ids') or {}).get(str(number)))
            if old.get(field) != new.get(field) or identifies_material:
                fields[field] = {'before': old.get(field), 'after': new.get(field)}
        delta = money_delta(old.get('total') if left else 0, new.get('total') if right else 0) if comparable else None
        if fields or delta or old.get('missing') != new.get('missing') or not (left and right):
            changed.append({
                'number': number, 'name': (right or left)['name'], 'change': (
                    'added' if not left else 'removed' if not right else 'updated'),
                'price_delta': delta, **fields,
            })
    return {
        'previous_number': a['number'], 'total_delta': money_delta(a['total'], b['total']) if comparable else None,
        'installation_delta': money_delta(a.get('installation') or 0, b.get('installation') or 0) if comparable else None,
        **{key+'_delta': money_delta(a.get(key) or 0, b.get(key) or 0) if comparable else None
           for key in ('assembly','delivery') if key in a or key in b},
        'currency_before': currency_before, 'currency_after': currency_after,
        'modules': changed,
    }


def snapshot_scene(scene):
    # Account for the constructor's standard worktop before freezing either
    # the material list or the quote that was calculated with that default.
    return with_default_worktops(scene)
