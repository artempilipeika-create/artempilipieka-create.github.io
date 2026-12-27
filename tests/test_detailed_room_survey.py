from base64 import b64encode
from copy import deepcopy
from io import BytesIO

import pytest
from PIL import Image
from pydantic import ValidationError

from backend.v2.three_d_api import InstallationChecks
from backend.v2.three_d_room import Room
from tests.stage03.test_api import admin_user, api, post, settings


def survey_room():
    image = BytesIO()
    Image.new('RGB', (12, 8), '#769080').save(image, 'JPEG')
    return {'width': 4200, 'depth': 3600, 'height': 2700, 'setup_complete': True,
            'features': [{'id': 'opening', 'kind': 'door', 'wall': 'a', 'offset': 200, 'elevation': 0,
                          'width': 900, 'height': 2100}],
            'measurements': {'walls': [{'wall': 'a', 'levels': [
                {'offset_mm': 0, 'floor_delta_mm': 0, 'ceiling_delta_mm': 0},
                {'offset_mm': 1900, 'floor_delta_mm': 5, 'ceiling_delta_mm': -12}],
                'openings': [{'feature_id': 'opening', 'widths_mm': [900, 896, 890],
                              'heights_mm': [2100, 2098, 2099]}],
                'photo': 'data:image/jpeg;base64,' + b64encode(image.getvalue()).decode()}],
                'confirmation': {'measurer': 'Замерщик теста', 'measured_on': '2026-12-10'}}}


def test_detailed_wall_survey_is_optional_and_validates_geometry_and_photo():
    assert 'measurements' not in Room.model_validate({'width': 3300}).model_dump(mode='json')
    room = survey_room()
    measured = Room.model_validate(room).model_dump(mode='json')['measurements']
    assert measured == room['measurements']
    other_wall = deepcopy(room)
    other_wall['features'][0]['wall'] = 'b'
    with pytest.raises(ValidationError, match='одному существующему окну или двери'):
        Room.model_validate(other_wall)
    repeated = deepcopy(room)
    repeated['measurements']['walls'][0]['levels'][1]['offset_mm'] = 0
    with pytest.raises(ValidationError, match='Точки перепада'):
        Room.model_validate(repeated)
    unsafe = deepcopy(room)
    unsafe['measurements']['walls'][0]['photo'] = 'data:image/svg+xml;base64,PHN2Zz4='
    with pytest.raises(ValidationError, match='JPEG'):
        Room.model_validate(unsafe)


def test_niche_clearance_and_side_are_preserved_without_changing_legacy_measurements():
    room = survey_room()
    niche = dict(offset_mm=500, widths_mm=[2000, 1993, 1987], heights_mm=[2700, 2694, 2688],
                 lean_side='right', gaps=dict(left=5, right=10, top=20, bottom=0, rear=10), assembly='lift')
    room['measurements']['walls'] = [dict(wall='c', levels=[], openings=[], niche=niche)]
    assert Room.model_validate(room).model_dump(mode='json')['measurements'] == room['measurements']
    niche['offset_mm'] = 2500
    with pytest.raises(ValidationError, match='за габарит'):
        Room.model_validate(room)
    niche['offset_mm'] = 500
    niche['gaps'].update(left=1000, right=1000)
    with pytest.raises(ValidationError, match='зазоры'):
        Room.model_validate(room)


def test_installation_requirements_reject_unknown_schemes_and_inverted_mass_range():
    installation = {'appliances': {'dishwasher': {'model': 'Тест ПММ', 'documentation_url': 'https://example.test/guide',
        'required_niche': {'width': 600, 'height': 820, 'depth': 560}, 'plinth_setback': 65, 'plinth_max_height': 100}},
        'lift': {'article': 'TEST-1', 'documentation_url': 'https://example.test/lift',
                 'front_mass_kg': 4.25, 'min_mass_kg': 1.8, 'max_mass_kg': 5}}
    assert InstallationChecks.model_validate(installation).model_dump(mode='json') == installation
    installation['lift']['max_mass_kg'] = 1
    with pytest.raises(ValidationError, match='Нижний предел массы'):
        InstallationChecks.model_validate(installation)
    installation['lift']['documentation_url'] = 'javascript:example'
    with pytest.raises(ValidationError, match='монтажную схему'):
        InstallationChecks.model_validate(installation)


def test_saved_survey_reopens_with_wall_photo_and_stays_private_on_shared_view(api, admin_user):
    room = survey_room()
    response = post(api, '/3d-projects', {'name': 'Проверка замера', 'scene': {'room': room}}, status=201)
    root = '/3d-projects/' + response['project_id']
    stored = api.get('/api/v2' + root).json()['scene']['room']
    assert stored['measurements'] == room['measurements']
    edited = deepcopy(room)
    edited['measurements']['walls'][0]['levels'][1]['ceiling_delta_mm'] = -18
    patch = api.patch('/api/v2' + root, json={'name': 'Проверка замера', 'version': response['version'],
                                           'scene': {'room': edited}})
    assert patch.status_code == 200, patch.text
    assert api.get('/api/v2' + root).json()['scene']['room']['measurements'] == edited['measurements']
    address = post(api, root + '/shares', {}, status=201)['url']
    token = address.split('token=')[-1]
    api.cookies.clear()
    shared = api.get('/api/v2/3d-shares/' + token)
    assert shared.status_code == 200, shared.text
    assert 'measurements' not in shared.json()['scene']['room']
    assert shared.json()['scene']['room']['features'][0]['id'] == 'opening'


def test_project_price_override_reopens_privately_and_currency_remains_saved(api, admin_user):
    key = 'sheet:7febbb5a-a681-45bb-a9f1-bee3b809b233:18'
    override = {key: {'amount': '120.50', 'currency': 'PLN', 'unit': 'sheet'}}
    project = post(api, '/3d-projects', {'name': 'Проверка сметы',
        'scene': {'estimateCurrency': 'EUR', 'materialPriceOverrides': override}}, status=201)
    root = '/3d-projects/' + project['project_id']
    reloaded = api.get('/api/v2' + root).json()['scene']
    assert reloaded['estimateCurrency'] == 'EUR'
    assert reloaded['materialPriceOverrides'] == override
    address = post(api, root + '/shares', {}, status=201)['url']
    api.cookies.clear()
    shared = api.get('/api/v2/3d-shares/' + address.split('token=')[-1])
    assert shared.status_code == 200, shared.text
    assert 'materialPriceOverrides' not in shared.json()['scene']
