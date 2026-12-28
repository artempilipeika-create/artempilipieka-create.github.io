"""Personal sheets stay out of public releases, other buyers' catalogues and prices."""
from base64 import b64encode
from io import BytesIO
from uuid import uuid4

import pytest
from PIL import Image
from pydantic import ValidationError

from backend.v2 import bazis_rates, personal_materials
from backend.v2.constructor_stock import orientation
from backend.v2.album_materials import sample
from backend.v2.production_drawing_pack import drawing_materials
from backend.v2.project_quote_view import material_selection
from backend.v2.db import transaction
from backend.v2.wardrobe_estimate_api import calculate_for_user
from tests.stage03.test_api import settings, api, admin_user, login, publish
from tests.test_constructor_orders import create_client
from tests.test_wardrobe_estimate import panel

ROOT = '/api/v2/personal-materials'
CATALOGUE = '/api/v2/catalogue/materials'
PRICES = '/api/v2/account/material-prices'
SHEET = dict(name='Синий лён', manufacturer='Свой склад', article='PRIVATE157',
             thickness=18, length=2800, width=2070, grain='none', finish='satin')


def picture(rgb):
    stream = BytesIO()
    Image.new('RGB', (10, 5), rgb).save(stream, 'PNG')
    return 'data:image/png;base64,' + b64encode(stream.getvalue()).decode()


@pytest.mark.parametrize('bad', [
    {'width': 0}, {'length': 12001}, {'thickness': -1}, {'thickness': '18.3333'}, {'name': '<script>'},
    {'owner_user_id': str(uuid4())}, {'manufacturer': '   '}, {'grain': 'up'}, {'price': {'amount': -1}},
    {'price': {'amount': '1.2', 'currency': 'EUR', 'unit': 'pcs'}},
])
def test_sheet_validation(bad):
    with pytest.raises(ValidationError):
        personal_materials.Sheet.model_validate(dict(SHEET, account_id=uuid4()) | bad)


def test_user_sheet_and_swatch_isolation(api, settings, admin_user):
    _, release = publish(api)
    uid, email = create_client(settings, admin_user['user_id'])
    other_uid, other = create_client(settings, admin_user['user_id'])
    _, blocked = create_client(settings, admin_user['user_id'], constructor=False)
    login(api, email)
    edges = api.get('/api/v2/catalogue/edges').json()['items']
    tape = next(e for e in edges if e['article'] == 'E-22')
    entry = dict(SHEET, account_id=str(uid), edge_ids=[tape['edge_id']],
                 photo=picture('blue'), texture=picture('green'),
                 price=dict(unit='sheet', amount='579.60', currency='BYN'))
    for wrong in [{'photo':'data:image/svg+xml;base64,QQ=='}, {'texture':'data:image/jpeg;base64,QQ=='},
                  {'edge_ids':[str(uuid4())]}, {'edge_ids':[tape['edge_id']]*2}, {'thickness':25}]:
        assert api.post(ROOT, json=entry | wrong).status_code == 422
    response = api.post(ROOT, json=entry)
    assert response.status_code == 201, response.text
    sku = response.json()['variant_id']
    key = f'sheet:{sku}:18'
    query = CATALOGUE + '?personal=1&q=PRIVATE157&thickness=18'
    assert not api.get(CATALOGUE + '?q=PRIVATE157').json()['items']
    assert not api.get(query + '&release=' + release).json()['items']
    assert not api.get(query + '&family=countertop').json()['items']
    assert not api.get(query.replace('18', '16')).json()['items']
    card, = api.get(query).json()['items']
    assert card['personal'] and 'price' not in card and card['variant_id'] == sku
    assert card['auto_edges']['0.4']['edge_id'] == tape['edge_id']
    assert api.get(CATALOGUE+'/'+sku).json() == card
    assert api.get(ROOT).json()['items'][0]['price']['unit'] == 'sheet'
    assert api.get(PRICES+'?q=PRIVATE157').json()['items'][0]['key'] == key
    pictures = [card['visual'][k] for k in ('preview_url','texture_url')]
    assert pictures[0] != pictures[1]
    for url in pictures:
        photo = api.get(url)
        assert photo.status_code == 200 and photo.headers['content-type'] == 'image/jpeg'
        assert 'no-store' in photo.headers['cache-control']
        assert Image.open(BytesIO(photo.content)).size == (10,5)

    visibility = ROOT+'/'+sku+'/visibility'
    hide = dict(archived=True, version=1)
    login(api, other)
    assert not api.get(ROOT).json()['items']
    assert not api.get(query).json()['items']
    assert api.get(CATALOGUE+'/'+sku).status_code == 422
    assert not api.get(PRICES+'?q=PRIVATE157').json()['items']
    assert all(api.get(url).status_code == 404 for url in pictures)
    assert api.post(visibility, json=hide).status_code == 409
    assert api.post(ROOT, json=entry).status_code == 409
    assert api.post(ROOT, json=dict(SHEET, account_id=str(other_uid), copy_images_from=sku)).status_code == 404
    login(api, blocked)
    assert api.get(ROOT).status_code == 403
    assert api.post(ROOT, json=entry).status_code == 403
    assert api.get(pictures[0]).status_code == 403

    login(api, email)
    assert api.post(visibility, json=hide).json() == {'version': 2}
    assert api.post(visibility, json=hide).status_code == 409
    assert api.get(query).json()['items'] == []
    assert api.get(CATALOGUE+'/'+sku).json()['archived']
    with transaction(settings) as conn:
        scene = {'items':[dict(panel(), body_variant_id=sku)]}
        assert not personal_materials.project_cards(conn, other_uid, [sku], previews=True)
        own = personal_materials.project_cards(conn, uid, [sku], previews=True)
        assert sample(own[sku]['visual'])['image'] == own[sku]['visual']['private_sample']
        assert sku not in material_selection(conn, scene, release, uid=other_uid)
        quote_card = material_selection(conn, scene, release, uid=uid)[sku]
        assert quote_card['name'] == SHEET['name'] and 'visual' not in quote_card and 'price' not in quote_card
        assert sku not in drawing_materials(conn, scene, release, uid=other_uid)[1]
        assert SHEET['name'] in drawing_materials(conn, scene, release, uid=uid)[0][sku]
        old = ({'sheets': []}, {}, {})
        book = personal_materials.with_rates(conn, uid, old)[0]
        assert old[0] == {'sheets': []}
        assert personal_materials.with_rates(conn, other_uid, old) == old
        assert orientation(book['sheets'][0]) == ('none', True)
        assert book['sheetFormats'][sku] == ['2800', '2070']
        assert bazis_rates.panel_edge(book, card, sku, '.4')['edge_id'] == tape['edge_id']
        assert bazis_rates.panel_edge(book, card, sku, '2') is None
        quote = calculate_for_user(conn, {'user_id': uid}, {'items':[dict(panel(), body_variant_id=sku,
                                                                           blank_edge_thickness_mm=.4)]})
        row = next(r for r in quote['groups']['materials']['rows'] if r['price_edit']['key'] == key)
        assert row['baseUnit'] == 100 and row['price_edit']['source'] == 'account'
    assert api.post(visibility, json=dict(archived=False, version=2)).json() == {'version':3}
    assert api.get(query).json()['total'] == 1
    updated = api.put(PRICES, json=dict(key=key, amount='127.15', unit='m2', currency='BYN'))
    assert updated.status_code == 200 and api.get(ROOT).json()['items'][0]['price']['unit'] == 'm2'
    copy = api.post(ROOT, json=dict(SHEET, account_id=str(uid), copy_images_from=sku, width=2100))
    assert copy.status_code == 201
    copied = api.get(CATALOGUE+'/'+copy.json()['variant_id']).json()
    assert copied['width'] == '2100'
    assert api.get(copied['visual']['texture_url']).content == api.get(pictures[1]).content
