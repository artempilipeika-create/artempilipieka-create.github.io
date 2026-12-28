"""Manager workspace and plan-preserving variants of saved constructor projects."""

import hashlib
import json
from collections import defaultdict
from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Request
from psycopg.types.json import Jsonb
from pydantic import Field, field_validator

from .auth_api import StrictModel
from .constructor_access import require_design
from .db import transaction
from .events import record_event
from .kitchen_estimate import SHARED, source_owner
from .sales_album import image_bytes
from .security import error, identity
from .wardrobe_estimate import AGREED_SERVICES, cents, customer_currency, customer_totals, project_prices
from .wardrobe_estimate_api import calculate_for_user, can_price, pricing_market


Slot = Literal['A', 'B', 'C']
Category = Literal['size', 'appliance', 'collision', 'article', 'edging', 'manual', 'price', 'other']


class Card(StrictModel):
    order_reference: str = Field(default='', max_length=80)
    address: str = Field(default='', max_length=480)
    measure_by: str = Field(default='', max_length=160)
    designer: str = Field(default='', max_length=160)
    project_stage: str = Field(default='', max_length=80)
    manager_notes: str = Field(default='', max_length=2000)
    document_reference: str = Field(default='', max_length=2000)
    measure_date: str = Field(default='', max_length=10)
    production_due: str = Field(default='', max_length=10)
    installation_date: str = Field(default='', max_length=10)
    measure_done: bool = False
    contact_done: bool = False
    production_done: bool = False
    installation_done: bool = False

    @field_validator('measure_date', 'production_due', 'installation_date')
    @classmethod
    def valid_day(cls, value):
        if value and date.fromisoformat(value).isoformat() != value:
            raise ValueError('Укажите календарную дату.')
        return value

    client_name: str = Field(default='', max_length=160)
    client_contact: str = Field(default='', max_length=240)
    responsible: str = Field(default='', max_length=160)
    technologist_id: UUID | None = None
    contact_at: str = Field(default='', max_length=40)
    contact_note: str = Field(default='', max_length=1200)
    budget: Decimal | None = Field(default=None, ge=0, le=9_999_999, decimal_places=2)
    photo_reference: str = Field(default='', max_length=2000)
    measure_note: str = Field(default='', max_length=2000)
    discount_percent: Decimal = Field(default=Decimal(0), ge=0, le=100, decimal_places=2)

    @field_validator('contact_at')
    @classmethod
    def valid_contact_date(cls, value):
        if value:
            datetime.fromisoformat(value)
        return value


class Question(StrictModel):
    id: str = Field(min_length=1, max_length=100)
    category: Category
    module_id: str | None = Field(default=None, max_length=180)
    reason: str = Field(min_length=1, max_length=600)
    owner: str = Field(min_length=1, max_length=160)
    affects_price: bool = False
    resolved: bool = False
    check_key: str | None = Field(default=None, max_length=180)

    @field_validator('id', 'reason', 'owner')
    @classmethod
    def nonempty(cls, value):
        if not value.strip():
            raise ValueError('Заполните поле.')
        return value.strip()


class WorkspaceUpdate(StrictModel):
    revision: int = Field(ge=0)
    card: Card | None = None
    questions: list[Question] | None = Field(default=None, max_length=200)


class VariantVersion(StrictModel):
    revision: int = Field(ge=0)
    project_version: int = Field(ge=1)


class VariantSave(VariantVersion):
    tier: Literal['', 'Эконом', 'Стандарт', 'Премиум'] | None = None
    views: list[str] | None = Field(default=None, min_length=2, max_length=2)

    @field_validator('views')
    @classmethod
    def valid_views(cls, views):
        if views and any(len(view) > 5_000_000 or not image_bytes(view) for view in views):
            raise ValueError('Нужны два изображения конструктора.')
        return views


def managed_project(conn, settings, request, project_id, *, lock=False):
    from .three_d_api import normalized_project_scene

    user = identity(conn, request)
    if not can_price(user) or not set(user['roles']) & {'manager', 'admin'}:
        error(403, 'MANAGER_ESTIMATE_REQUIRED')
    require_design(conn, user)
    sql = '''SELECT * FROM mf_3d_projects
        WHERE project_id=%s AND owner_user_id=%s AND archived_at IS NULL'''
    row = conn.execute(sql + (' FOR UPDATE' if lock else ''), (project_id, user['user_id'])).fetchone()
    if not row:
        error(404, 'PROJECT_3D_NOT_FOUND')
    return user, {**row, 'scene': normalized_project_scene(row['scene'])}


def load_sales(conn, project_id, *, lock=False):
    row = conn.execute('SELECT revision, document FROM mf_3d_sales_workspace WHERE project_id=%s' +
                       (' FOR UPDATE' if lock else ''), (project_id,)).fetchone()
    defaults = {'card': Card().model_dump(mode='json'), 'questions': [], 'variants': {}, 'module_numbers': {}}
    if not row:
        return {**defaults, 'revision': 0}
    document = row['document']
    return {**defaults, **document, 'card': {**defaults['card'], **(document.get('card') or {})},
            'revision': row['revision']}


def save_sales(conn, project_id, document):
    revision = document['revision'] + 1
    value = Jsonb({key: value for key, value in document.items() if key != 'revision'})
    if document['revision']:
        updated = conn.execute('''UPDATE mf_3d_sales_workspace SET revision=%s, document=%s, updated_at=now()
            WHERE project_id=%s AND revision=%s''', (revision, value, project_id, document['revision']))
        if updated.rowcount != 1:
            error(409, 'SALES_WORKSPACE_CHANGED')
    else:
        conn.execute('INSERT INTO mf_3d_sales_workspace(project_id, revision, document) VALUES(%s,%s,%s)',
                     (project_id, revision, value))
    return {**document, 'revision': revision}


def module_id(item):
    trim = item.get('kitchen_trim') or {}
    if trim.get('cabinet_id'):
        return trim['cabinet_id']
    key, _ = source_owner(item)
    return None if key == SHARED else key[1]


def scene_modules(scene):
    grouped = defaultdict(list)
    for item in scene.get('items') or []:
        key = module_id(item)
        if key is not None:
            grouped[key].append(item)
    modules = []
    for key, items in grouped.items():
        item = next((it for it in items if not it.get('kitchen_trim')), items[0])
        assembly = item.get('assistant_carcass') or {}
        spec = assembly.get('spec') or item
        position = assembly.get('position') or item
        dims = [spec.get('overallWidth') or spec.get('width'), spec.get('overallHeight') or spec.get('height'), spec.get('depth')]
        signature = [*dims, *(position.get(axis) or 0 for axis in ('x', 'z', 'rotation', 'elevation_mm'))]
        modules.append(dict(id=key, module_id=key, name=assembly.get('name') or item['name'],
                            dimensions=dims, signature=signature, items=items))
    return modules


def numbered_modules(scene, numbers):
    result = []
    next_number = max(numbers.values(), default=0) + 1
    for module in scene_modules(scene):
        key = module['id']
        if key not in numbers:
            numbers[key] = next_number
            next_number += 1
        number = numbers[key]
        result.append({k: module[k] for k in ('id', 'module_id', 'name', 'dimensions')} |
                      {'number': number, 'mark': f'М{number}'})
    return result


def layout_signature(scene):
    room = scene.get('room') or {}
    return ([room.get(key) for key in ('width', 'depth', 'height')],
            {module['id']: module['signature'] for module in scene_modules(scene)})


def variant_summary(variant):
    return {key: variant[key] for key in ('project_version', 'saved_at', 'name')} | {
        'has_views': bool(variant.get('views')), 'tier': variant.get('tier', '')
    }


def public_workspace(sales, scene):
    numbers = sales['module_numbers'].copy()
    modules = numbered_modules(scene, numbers)
    return {'revision': sales['revision'], 'card': sales['card'], 'questions': sales['questions'],
            'modules': modules, 'variants': {k: variant_summary(v) for k, v in sales['variants'].items()}}


def apply_discount(quote, percent):
    # Service prices are separately agreed selling amounts. Allocate the discount
    # over priced furniture lines cumulatively to keep displayed sums to the kopeck.
    services = sum(Decimal(str(quote['groups'].get(key, {}).get('total', 0))) for key in AGREED_SERVICES)
    before = Decimal(str(quote['total'])) - services
    factor = 1 - Decimal(str(percent)) / 100
    cumulative = Decimal(0)
    for key, group in quote['groups'].items():
        if key in AGREED_SERVICES:
            continue
        start = cents(cumulative * factor)
        for row in group['rows']:
            if row['amount'] is None:
                continue
            previous = cents(cumulative * factor)
            cumulative += Decimal(str(row['amount']))
            row['amount'] = float(cents(cumulative * factor) - previous)
            if row['unitPrice'] is not None:
                row['unitPrice'] = float(Decimal(str(row['unitPrice'])) * factor)
        group['total'] = float(cents(cumulative * factor) - start)
    module_total = Decimal(0)
    for row in quote.get('modules', []):
        start = cents(module_total * factor)
        module_total += Decimal(str(row['total']))
        row['total'] = float(cents(module_total * factor) - start)
        for drawer in row['drawers']:
            drawer['total'] = float(cents(Decimal(str(drawer['total'])) * factor))
    total = cents(cumulative * factor)
    quote.update(total=float(total + services), discount_percent=float(percent),
                 discount_amount=float(before - total), margin=float(total - Decimal(str(quote['base']))))
    quote.pop('fingerprint', None)
    quote['fingerprint'] = hashlib.sha256(json.dumps(quote, sort_keys=True, ensure_ascii=False).encode()).hexdigest()


def quote_scene(conn, settings, user, project_name, scene, *, discount_percent=0, market=None):
    quote = calculate_for_user(conn,user,scene,market=market,include_module_breakdown=True)
    apply_discount(quote, discount_percent)
    quote['project_prices'] = project_prices(customer_totals(quote))
    return quote


_FRONT = ('body_variant_id', 'front_variant_id', 'back_variant_id', 'handles', 'part_materials', 'blank_axis','blank_backing_variant_id')
_TOP = ('countertopMaterialId', 'countertopThickness', 'worktop_fixture', 'countertopJoint')
_HARDWARE = ('bazis_id', 'drawer_kit', 'kitchenFilling', 'kitchenVitrineHinge', 'door_hardware')


def selection(items, fields):
    return [(it['item_id'], {key: it[key] for key in fields if key in it})
            for it in sorted(items, key=lambda it: it['item_id'])]


def variant_changes(previous, current):
    if previous is None or current is None:
        return ['Состав модуля']
    changes = []
    if selection(previous['items'], _FRONT) != selection(current['items'], _FRONT):
        changes.append('Фасады и материалы')
    if selection(previous['items'], _TOP) != selection(current['items'], _TOP):
        changes.append('Столешница или техника')
    if selection(previous['items'], _HARDWARE) != selection(current['items'], _HARDWARE):
        changes.append('Фурнитура и направляющие')
    left_items = sorted(previous['items'], key=lambda item: item['item_id'])
    right_items = sorted(current['items'], key=lambda item: item['item_id'])
    for left, right in zip(left_items, right_items):
        a = (left.get('assistant_carcass') or {}).get('spec') or {}
        b = (right.get('assistant_carcass') or {}).get('spec') or {}
        if any(a.get(key) != b.get(key) for key in ('drawerBanks', 'workshop', 'doorFittings', 'drawerSystem')):
            if 'Фурнитура и направляющие' not in changes:
                changes.append('Фурнитура и направляющие')
            break
    return changes


def financial_summary(quote):
    return {key: quote[key] for key in ('base', 'markup', 'margin', 'discount_percent', 'discount_amount',
                                        'missing', 'complete', 'date', 'currency')} | {
        'total': customer_totals(quote)['total'],
        'installation': quote['groups'].get('installation', {}).get('total', 0),
        **{key: quote['groups'][key]['total'] for key in ('assembly','delivery') if key in quote['groups']},
        'status': 'complete' if quote['complete'] else 'preliminary',
        'missing_rows': [{'name': row['name'], 'reason': row.get('reason') or 'Требуется цена',
                          'article': row.get('article')}
                         for group in quote['groups'].values() for row in group['rows'] if row['amount'] is None],
    } | customer_currency(quote)


def difference(a, b):
    return None if a is None or b is None else float(cents(Decimal(str(b)) - Decimal(str(a))))


def module_prices(scene, quote):
    owners = {item['item_id']: module_id(item) for item in scene.get('items') or []}
    prices = {}
    for row in quote.get('modules', []):
        key = owners.get(row['id'], row['id'])
        if key not in prices:
            prices[key] = {'total': Decimal(0), 'missing': 0}
        prices[key]['total'] += Decimal(str(row['total']))
        prices[key]['missing'] += row['missing']
    return prices


def compare_variants(variants, quotes, numbers):
    pairs = []
    for left, right in [('A', 'B'), ('A', 'C'), ('B', 'C')]:
        if left in variants and right in variants:
            pair = _compare_two({'A':variants[left], 'B':variants[right]},
                                {'A':quotes[left], 'B':quotes[right]}, numbers)
            pairs.append(dict(left=left, right=right, modules=pair['modules'], total_delta=pair['total_delta']))
    result = _compare_two(variants, quotes, numbers)
    if 'C' in variants:
        result['pairs'] = pairs
        if 'A' in variants and 'B' in variants:
            result['modules'] = pairs[0]['modules']
    return result


def _compare_two(variants, quotes, numbers):
    modules = {slot: {m['id']: m for m in scene_modules(v['scene'])} for slot, v in variants.items()}
    prices = {slot: module_prices(variants[slot]['scene'], quote) for slot, quote in quotes.items()}
    summaries = {slot: financial_summary(quote) for slot, quote in quotes.items()}
    delta = difference(summaries.get('A', {}).get('total'), summaries.get('B', {}).get('total'))
    currency = next((quote['currency'] for quote in quotes.values()), 'BYN')
    fx = next((summary['fx'] for summary in summaries.values() if summary.get('fx')), None)
    result = {'variants': summaries, 'total_delta': delta, 'modules': [], 'currency':currency}
    if fx:
        result['fx'] = fx
    if set(variants) != {'A', 'B'}:
        return result
    rows = []
    a, b = modules['A'], modules['B']
    for key in sorted(a.keys() | b.keys(), key=lambda key: numbers.get(key, 0)):
        left, right = (prices[slot].get(key, {}) for slot in ('A', 'B'))
        cost_a, cost_b = left.get('total'), right.get('total')
        changes = variant_changes(a.get(key), b.get(key))
        module_delta = difference(cost_a, cost_b)
        if changes or module_delta or left.get('missing') != right.get('missing'):
            number = numbers.get(key)
            rows.append({'module_id': key, 'number': number, 'mark': f'М{number}',
                         'name': (b.get(key) or a[key])['name'], 'a': cost_a, 'b': cost_b,
                         'delta': module_delta, 'missing_a': left.get('missing'), 'missing_b': right.get('missing'),
                         'changes': changes})
    cost_a, cost_b = (prices[slot].get(None, {}).get('total') for slot in ('A', 'B'))
    shared_delta = difference(cost_a or 0, cost_b or 0)
    top_changed = variants['A']['scene'].get('countertopSettings') != variants['B']['scene'].get('countertopSettings')
    if shared_delta or top_changed:
        rows.append({'module_id': None, 'number': None, 'mark': '', 'name': 'Общие элементы',
                     'a': cost_a, 'b': cost_b, 'delta': shared_delta,
                     'changes': ['Столешница'] if top_changed else ['Общие материалы и работы']})
    return {**result, 'modules':rows}


def require_revision(sales, revision):
    if sales['revision'] != revision:
        error(409, 'SALES_WORKSPACE_CHANGED')


def require_variant(sales, slot):
    variant = sales['variants'].get(slot)
    if variant is None:
        error(404, 'SALES_VARIANT_NOT_FOUND')
    return variant


def router(settings):
    from .three_d_api import normalized_project_scene, projection

    api = APIRouter(prefix='/api/v2/3d-projects/{project_id}/sales')
    from .project_card_files import register as register_card_files
    register_card_files(api, settings, managed_project)

    @api.get('')
    def read(project_id: UUID, request: Request):
        with transaction(settings) as conn:
            _, project = managed_project(conn, settings, request, project_id)
            return public_workspace(load_sales(conn, project_id), project['scene'])

    @api.patch('')
    def update(project_id: UUID, body: WorkspaceUpdate, request: Request):
        with transaction(settings) as conn:
            user, project = managed_project(conn, settings, request, project_id, lock=True)
            sales = load_sales(conn, project_id, lock=True)
            require_revision(sales, body.revision)
            numbered_modules(project['scene'], sales['module_numbers'])
            if body.card is not None:
                fields = body.card.model_dump(mode='json', exclude_unset=True)
                if 'technologist_id' in fields and body.card.technologist_id:
                    assigned = conn.execute('''SELECT 1 FROM mf_users u JOIN mf_user_roles r USING(user_id)
                        WHERE u.user_id=%s AND r.role='production' AND u.account_status='active'
                        AND u.archived_at IS NULL''', (body.card.technologist_id,)).fetchone()
                    if not assigned:
                        error(422, 'SALES_TECHNOLOGIST_UNAVAILABLE')
                sales['card'].update(fields)
            if body.questions is not None:
                ids = {question.id for question in body.questions}
                if len(ids) != len(body.questions):
                    error(422, 'DUPLICATE_SALES_QUESTION')
                if any(q.module_id and q.module_id not in sales['module_numbers'] for q in body.questions):
                    error(422, 'SALES_MODULE_NOT_FOUND')
                sales['questions'] = [q.model_dump(mode='json') for q in body.questions]
            sales = save_sales(conn, project_id, sales)
            record_event(conn, settings, actor=user['user_id'], action='3d.sales.workspace.updated',
                         object_type='3d_project', object_id=project_id, reason='Manager updated project sales card')
            return public_workspace(sales, project['scene'])

    @api.get('/variants/{slot}')
    def variant(project_id: UUID, slot: Slot, request: Request):
        with transaction(settings) as conn:
            managed_project(conn, settings, request, project_id)
            return require_variant(load_sales(conn, project_id), slot)

    @api.put('/variants/{slot}')
    def save_variant(project_id: UUID, slot: Slot, body: VariantSave, request: Request):
        with transaction(settings) as conn:
            user, project = managed_project(conn, settings, request, project_id, lock=True)
            sales = load_sales(conn, project_id, lock=True)
            require_revision(sales, body.revision)
            if project['version'] != body.project_version:
                error(409, 'PROJECT_3D_VERSION_CONFLICT')
            scene = project['scene']
            if not scene.get('items'):
                error(422, 'ESTIMATE_EMPTY')
            signature = layout_signature(scene)
            if any(layout_signature(peer['scene']) != signature
                   for other, peer in sales['variants'].items() if other != slot):
                error(409, 'SALES_VARIANT_LAYOUT_CHANGED')
            numbered_modules(scene, sales['module_numbers'])
            sales['variants'][slot] = {
                'tier': body.tier if body.tier is not None else sales['variants'].get(slot, {}).get('tier', ''),
                'name': project['name'], 'project_version': project['version'], 'scene': scene,
                'saved_at': project['updated_at'].isoformat(), 'views': body.views or [],
                'module_numbers': sales['module_numbers'].copy(),
            }
            sales = save_sales(conn, project_id, sales)
            record_event(conn, settings, actor=user['user_id'], action='3d.sales.variant.saved',
                         object_type='3d_project', object_id=project_id, reason=f'Manager saved variant {slot}')
            return public_workspace(sales, scene)

    @api.delete('/variants/{slot}')
    def clear_variant(project_id: UUID, slot: Slot, revision: int, request: Request):
        with transaction(settings) as conn:
            _, project = managed_project(conn, settings, request, project_id, lock=True)
            sales = load_sales(conn, project_id, lock=True)
            require_revision(sales, revision)
            if sales['variants'].pop(slot, None) is not None:
                sales = save_sales(conn, project_id, sales)
            return public_workspace(sales, project['scene'])

    @api.post('/variants/{slot}/restore')
    def restore_variant(project_id: UUID, slot: Slot, body: VariantVersion, request: Request):
        with transaction(settings) as conn:
            user, project = managed_project(conn, settings, request, project_id, lock=True)
            sales = load_sales(conn, project_id, lock=True)
            require_revision(sales, body.revision)
            saved = require_variant(sales, slot)
            scene = normalized_project_scene(saved['scene'])
            if project['scene'] == scene:
                return projection(project)
            if project['version'] != body.project_version:
                error(409, 'PROJECT_3D_VERSION_CONFLICT')
            conn.execute('''INSERT INTO mf_3d_project_versions(version_id,project_id,label,kind,project_version,name,scene)
                VALUES(%s,%s,%s,'before_restore',%s,%s,%s)''',
                (uuid4(), project_id, f'Перед восстановлением комплектации {slot}', project['version'],
                 project['name'], Jsonb(project['scene'])))
            restored = conn.execute('''UPDATE mf_3d_projects SET scene=%s,version=version+1,updated_at=now()
                WHERE project_id=%s RETURNING *''', (Jsonb(scene), project_id)).fetchone()
            from .project_timeline import track
            track(conn, user['user_id'], project, restored, 'Восстановлена комплектация ' + {'A':'А','B':'Б','C':'В'}[slot])
            record_event(conn, settings, actor=user['user_id'], action='3d.sales.variant.restored',
                         object_type='3d_project', object_id=project_id, reason=f'Manager restored variant {slot}',
                         version=restored['version'])
            return projection(restored)

    @api.get('/compare')
    def compare(project_id: UUID, request: Request):
        with transaction(settings) as conn:
            user, project = managed_project(conn, settings, request, project_id)
            sales = load_sales(conn, project_id)
            variants = sales['variants']
            market = pricing_market(conn,user,project['scene'])
            quotes = {slot: quote_scene(conn, settings, user, project['name'], value['scene'],
                                        discount_percent=sales['card']['discount_percent'],market=market)
                      for slot, value in variants.items()}
            return {**compare_variants(variants, quotes, sales['module_numbers']), 'currency':market.currency}

    return api
