import base64
from copy import deepcopy
from decimal import Decimal
from io import BytesIO
from uuid import uuid4

from PIL import Image
from pypdf import PdfReader

from backend.v2 import project_sales
from backend.v2.project_quote_view import differences
from tests.stage03.test_api import admin_user, api, login, settings
from tests.test_wardrobe_estimate import panel


def image_url(color):
    buffer = BytesIO()
    Image.new('RGB', (160, 100), color).save(buffer, 'PNG')
    return 'data:image/png;base64,' + base64.b64encode(buffer.getvalue()).decode()


def test_frozen_offer_public_projection_approval_and_revision_diff(api, settings, admin_user, monkeypatch):
    from backend.v2.db import transaction

    terms = {'price': 180, 'missing': False}

    def scene_price(conn, settings, user, name, scene, *, discount_percent=0):
        installation = scene.get('installationCents', 0) / 100
        prices = {'materials': {'title': 'Материалы', 'total': terms['price'], 'missing': 0,
                                'rows': [{'name': 'Плита', 'amount': terms['price']}]}}
        if terms['missing']:
            prices['hardware'] = {'title': 'Фурнитура', 'total': 0, 'missing': 1,
                                  'rows': [{'name': 'Комплект AQ', 'article': 'AQ-TEST',
                                            'reason': 'Требуется цена', 'amount': None}]}
        if installation:
            prices['installation'] = {'title': 'Монтаж', 'total': installation, 'missing': 0,
                                      'rows': [{'name': 'Монтаж', 'amount': installation}]}
        return {'date': '2026-12-10', 'complete': not terms['missing'], 'missing': int(terms['missing']),
                'groups': prices, 'total': terms['price'] + installation, 'base': 100, 'markup': 85,
                'discount_amount': 5, 'discount_percent': float(discount_percent), 'margin': terms['price'] - 100,
                'modules': [{'id': scene['items'][0]['item_id'], 'total': terms['price'],
                             'missing': int(terms['missing'])}]}

    monkeypatch.setattr(project_sales, 'quote_scene', scene_price)
    with transaction(settings) as conn:
        conn.execute('UPDATE mf_users SET company_name=%s WHERE user_id=%s', ('Фирма Вектор', admin_user['user_id']))
    scene = {'items': [panel()], 'installationCents': 12500}
    project = api.post('/api/v2/3d-projects', json={'name': 'Договор на кухню', 'scene': scene}).json()
    root = '/api/v2/3d-projects/' + project['project_id']
    sales = root + '/sales'
    photos = [image_url('#e7dec2'), image_url('#8fac9e')]
    saved = api.put(sales + '/variants/B', json={'revision': 0, 'project_version': 1, 'views': photos})
    assert saved.status_code == 200, saved.text

    issue = {'variant': 'B', 'final': True, 'installation_terms': 'Монтаж после доставки.',
             'request_id': str(uuid4())}
    question = {'id': 'price', 'category': 'price', 'module_id': 'sample', 'reason': 'Цена столешницы',
                'owner': 'Менеджер', 'affects_price': True, 'resolved': False}
    card = api.patch(sales, json={'revision': 1, 'questions': [question]})
    assert card.status_code == 200, card.text
    assert api.post(sales + '/quotes', json=issue).json()['detail']['code'] == 'PROPOSAL_PRICE_QUESTIONS_OPEN'
    updated = api.patch(sales, json={'revision': 2, 'questions': [{**question, 'resolved': True}]})
    assert updated.status_code == 200, updated.text

    terms['missing'] = True
    assert api.post(sales + '/quotes', json=issue).json()['detail']['code'] == 'PROPOSAL_PRICE_INCOMPLETE'
    draft = api.post(sales + '/quotes', json={'variant': 'B'}).json()
    draft_get = api.get('/api/v2' + draft['url']).json()
    assert draft['status'] == 'preliminary' and draft_get['total'] == 305
    assert [(item['name'], item['article']) for item in draft_get['unpriced']] == [('Комплект AQ', 'AQ-TEST')]

    terms['missing'] = False
    published_response = api.post(sales + '/quotes', json=issue)
    assert published_response.status_code == 201, published_response.text
    published = published_response.json()
    assert published['number'] == 2 and published['manager']['base'] == 100
    assert published['status'] == 'final' and published['diff']['previous_number'] == 1
    assert api.post(sales + '/quotes', json=issue).json()['id'] == published['id']
    changed_issue = {**issue, 'installation_terms': 'Изменить сумму'}
    assert api.post(sales + '/quotes', json=changed_issue).status_code == 409
    client_path = '/api/v2' + published['url']
    original = api.get(client_path).json()
    assert original['brand'] == 'Фирма Вектор'
    assert original['variant_label'] == 'Б' and original['installation'] == 125
    assert original['modules'][0]['dimensions'] == [600, 18, 400] and original['total'] == 305
    assert 'manager' not in original and 'scene' not in original and 'base' not in original
    assert original['modules'][0]['number'] == 1
    original_pdf = api.get(published['pdf_url']).content
    pages = PdfReader(BytesIO(original_pdf)).pages
    assert len(pages) == 2 and len(pages[0].images) == 2
    assert 'Монтаж' in pages[0].extract_text() and 'Фирма Вектор' in pages[0].extract_text()
    assert all('Наценка' not in p.extract_text() and 'Себестоимость' not in p.extract_text() for p in pages)
    assert api.get(original['views'][0]).headers['content-type'] == 'image/jpeg'

    # Neither a subsequent autosave nor recalculated prices can modify a link.
    changed_scene = deepcopy(scene)
    changed_scene['items'][0].update(width=650, blank_length_mm=650)
    updated_project = api.patch(root, json={'name': 'Новый черновик', 'version': 1, 'scene': changed_scene})
    assert updated_project.status_code == 200, updated_project.text
    terms['price'] = 250
    assert api.get(client_path).json() == original
    assert api.get(published['pdf_url']).content == original_pdf
    saved = api.put(sales + '/variants/B', json={'revision': 3, 'project_version': 2, 'views': photos})
    assert saved.status_code == 200, saved.text
    revised = api.post(sales + '/quotes', json={**issue, 'request_id': str(uuid4())}).json()
    assert revised['diff']['total_delta'] == 70
    assert revised['diff']['modules'][0]['dimensions'] == {'before': [600, 18, 400], 'after': [650, 18, 400]}

    api.cookies.clear()
    assert api.get(sales + '/quotes').status_code == 401
    page = api.get(published['url'])
    assert page.status_code == 200 and 'Новый черновик' not in page.text and 'Фирма Вектор' in page.text
    accepted = api.post(client_path + '/accept', json={}).json()
    assert accepted['variant'] == 'B' and accepted['number'] == published['number']
    assert api.post(client_path + '/accept', json={}).json()['accepted_at'] == accepted['accepted_at']
    comment = {'text': 'Уточнить цвет фасада', 'module_number': 1, 'request_id': str(uuid4())}
    sent = api.post(client_path + '/comments', json=comment).json()
    assert sent['text'] == comment['text'] and sent['module_number'] == 1
    assert api.post(client_path + '/comments', json=comment).json()['id'] == sent['id']
    assert api.post(client_path + '/comments', json={**comment, 'module_number': 99}).status_code == 422
    assert api.get('/api/v2/3d-proposals/invalid').status_code == 404

    login(api, admin_user['email'])
    history = api.get(sales + '/quotes').json()['items']
    assert [row['number'] for row in history] == [3, 2, 1]
    assert history[1]['accepted_at'] == accepted['accepted_at'] and history[1]['comments'] == [sent]
    assert history[0]['accepted_at'] is None


def test_diff_reports_real_materials_and_hardware_when_order_changes():
    before = {'number': 4, 'total': 50, 'modules': [
        {'number': 5, 'name': 'Шуфляда', 'dimensions': [600, 400, 500], 'materials': ['Дуб'],
         'hardware': ['Направляющая 450'], 'total': 50, 'missing': 0}]}
    after = deepcopy(before)
    after['number'] = 5
    after['total'] = 70
    after['modules'][0].update(materials=['Ясень'], hardware=['Направляющая 500'], total=70)
    difference = differences({'client': before}, {'client': after})
    row = difference['modules'][0]
    assert row['number'] == 5 and row['price_delta'] == 20
    assert row['materials'] == {'before': ['Дуб'], 'after': ['Ясень']}
    assert row['hardware'] == {'before': ['Направляющая 450'], 'after': ['Направляющая 500']}


def test_issued_price_reuses_actual_tariffs_markup_and_discount(api, settings, admin_user):
    from backend.v2.wardrobe_estimate import cents

    scene = {'items': [panel()], 'installationCents': 12500}
    markup = api.put('/api/v2/account/estimate-settings', json={'markup': 25})
    assert markup.status_code == 200, markup.text
    expected = api.post('/api/v2/3d-estimates/preview', json=scene).json()
    project = api.post('/api/v2/3d-projects', json={'name': 'Проверка расчёта', 'scene': scene}).json()
    sales = f"/api/v2/3d-projects/{project['project_id']}/sales"
    card = api.patch(sales, json={'revision': 0, 'card': {'discount_percent': '10'}})
    assert card.status_code == 200, card.text
    saved = api.put(sales + '/variants/A', json={'revision': 1, 'project_version': 1,
                                                  'views': [image_url('#e7dec2'), image_url('#8fac9e')]})
    assert saved.status_code == 200, saved.text
    issue = api.post(sales + '/quotes', json={'variant': 'A', 'project_version': 1})
    assert issue.status_code == 201, issue.text
    quote = issue.json()
    installed = Decimal(125)
    furniture = Decimal(str(expected['total'])) - installed
    discounted = cents(furniture * Decimal('.90'))
    assert quote['total'] == float(discounted + installed)
    assert quote['manager'] == {'base': expected['base'], 'markup': 25, 'discount_percent': 10,
                                'discount': float(furniture - discounted),
                                'margin': float(discounted - Decimal(str(expected['base'])))}
    assert api.get('/api/v2' + quote['url']).json()['installation'] == 125
    stale = api.post(sales + '/quotes', json={'variant': 'A', 'project_version': 2})
    assert stale.status_code == 409 and stale.json()['detail']['code'] == 'PROPOSAL_VARIANT_CHANGED'
