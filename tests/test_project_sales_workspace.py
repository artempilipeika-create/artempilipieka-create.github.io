from decimal import Decimal

from backend.v2 import project_sales, wardrobe_estimate, wardrobe_estimate_api
from tests.stage03.test_api import admin_user, api, post, settings
from tests.test_wardrobe_estimate import BOARD, panel


ALT = '8a32ec76-8a57-4720-b351-8960205f21eb'


def rates():
    sheets = [dict(variantIds=[key], brand='QA', code=key, texture='PO', thickness=18, price=amount)
              for key, amount in ((BOARD, 100), (ALT, 200))]
    edges = [dict(brand='QA', code=key, texture='PO', width=22, thickness=.8, price=1)
             for key in (BOARD, ALT)]
    operations = {key: {'name': key, 'unit': unit, 'price': 1}
                  for key, unit in (('edgeNormal', 'м'), ('pack', 'м²'), ('cut18', 'м'))}
    return {'sheets': sheets, 'edges': edges, 'operations': operations,
            'sheetFormats': {BOARD: [2800, 2070], ALT: [2800, 2070]}}, {}, {}


def test_project_card_revisions_and_price_comparison(api, admin_user, monkeypatch):
    monkeypatch.setattr(wardrobe_estimate_api, 'rates_for_catalogue', lambda conn: rates())
    two = [dict(panel(), item_id='top'), dict(panel(), item_id='bottom', name='Дно')]
    scene = {'items': two, 'installationCents': 12500}
    project = post(api, '/3d-projects', {'name': 'Пилот по комплектациям', 'scene': scene}, status=201)
    endpoint = '/api/v2/3d-projects/' + project['project_id']
    sales = endpoint + '/sales'
    fresh = api.get(sales).json()
    assert fresh['revision'] == 0
    assert [(m['id'], m['number']) for m in fresh['modules']] == [('top', 1), ('bottom', 2)]

    card = {'client_name': 'Пилотный клиент', 'responsible': 'Менеджер',
            'client_contact': 'pilot@example.invalid', 'contact_at': '2027-01-03', 'discount_percent': 10}
    question = {'id': 'decision', 'category': 'manual', 'module_id': 'bottom',
                'reason': 'Подтвердить присадку', 'owner': 'Технолог'}
    edited = api.patch(sales, json={'revision': 0, 'card': card, 'questions': [question]})
    assert edited.status_code == 200 and edited.json()['revision'] == 1
    assert api.patch(sales, json={'revision': 0, 'card': card}).status_code == 409
    assert api.put(sales + '/variants/A', json={'revision': 1, 'project_version': 1}).status_code == 200

    alternative = {'items': [two[1], dict(two[0], body_variant_id=ALT)], 'installationCents': 12500}
    assert api.patch(endpoint, json={'name': project['name'], 'scene': alternative, 'version': 1}).status_code == 200
    second = api.put(sales + '/variants/B', json={'revision': 2, 'project_version': 2})
    assert second.status_code == 200, second.text
    assert [(m['id'], m['number']) for m in second.json()['modules']] == [('bottom', 2), ('top', 1)]
    comparison = api.get(sales + '/compare').json()
    a, b = [comparison['variants'][slot] for slot in ('A', 'B')]
    assert a['complete'] and b['complete']
    assert a['installation'] == b['installation'] == 125
    assert Decimal(str(comparison['total_delta'])) == Decimal(str(b['total'])) - Decimal(str(a['total']))
    changed, = comparison['modules']
    assert changed['module_id'] == 'top' and changed['number'] == 1 and changed['delta'] > 0
    assert a['discount_amount'] > 0 and b['discount_amount'] > a['discount_amount']

    moved = {'items': [dict(two[0], x=50), two[1]]}
    assert api.patch(endpoint, json={'name': project['name'], 'scene': moved, 'version': 2}).status_code == 200
    assert api.put(sales + '/variants/B', json={'revision': 3, 'project_version': 3}).status_code == 409
    restored = api.post(sales + '/variants/B/restore', json={'revision': 3, 'project_version': 3})
    assert restored.status_code == 200 and restored.json()['version'] == 4
    assert restored.json()['scene']['items'][1]['body_variant_id'] == ALT
    assert api.get(endpoint + '/versions').json()['items'][0]['kind'] == 'before_restore'
    cleared = api.delete(sales + '/variants/A?revision=3')
    assert cleared.status_code == 200 and set(cleared.json()['variants']) == {'B'}


def test_discount_preserves_rows_and_missing_prices():
    rates_data = rates()
    rates_data[0]['operations'].pop('pack')
    quote = wardrobe_estimate.calculate({'items': [panel()], 'installationCents': 1050}, 25,
                                         '2026-12-10', rates_data, include_module_breakdown=True)
    old_total = quote['total']
    project_sales.apply_discount(quote, 12.5)
    assert quote['total'] < old_total
    assert quote['groups']['installation']['total'] == 10.5
    assert quote['missing'] == 1 and not quote['complete']
    assert sum(Decimal(str(group['total'])) for group in quote['groups'].values()) == Decimal(str(quote['total']))
    summary = project_sales.financial_summary(quote)
    assert summary['status'] == 'preliminary' and len(summary['missing_rows']) == 1
