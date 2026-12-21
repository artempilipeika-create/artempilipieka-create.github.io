"""Personal production choices are versioned, isolated and independent of project geometry."""
import copy
from uuid import uuid4

import pytest
from pydantic import ValidationError

from backend.v2.constructor_presets import Preset
from tests.stage03.test_api import settings, api, admin_user, login
from tests.test_constructor_orders import create_client


ROOT = '/api/v2/constructor-presets'
LIST = ROOT + '?product=kitchen&part=production'


def profile():
    tiers = ('lower', 'upper', 'tall')
    return dict(product='kitchen', part='production', name='Мастерская', preferred=True, settings=dict(
        case=dict(profile=0.5, surface=20, plinth=65, back='module', upperBack='overlay',
                  builds={k: dict(bottomFit='inset') for k in tiers}),
        joints=dict(builds={k: dict(top='confirmat', bottom='cam_dowel', visibleLeft=True) for k in tiers}),
        hardware=dict(lowerHinge='71B3550', upperHanger='auto'), plinthHeight=150, worktopThickness=38,
        frontMaterialId=str(uuid4()),
        facadeGaps={k: dict(side=2, top=1.5, bottom=2, between=4) for k in tiers}))


def test_account_production_profiles_are_private_and_revisions_are_checked(settings, api, admin_user):
    _, user = create_client(settings, admin_user['user_id'])
    _, other = create_client(settings, admin_user['user_id'])
    _, denied = create_client(settings, admin_user['user_id'], constructor=False)
    login(api, user)
    original = profile()
    first = api.post(ROOT, json=original)
    assert first.status_code == 201, first.text
    target = ROOT + '/' + first.json()['id'] + '?version='
    data = api.get('/api/v2/3d-projects').json()['constructorDefaults']
    assert data == [{k: original[k] for k in ('product', 'part', 'settings')}]
    copy_for_order = copy.deepcopy(data[0]['settings'])
    copy_for_order['case']['upperBack'] = 'perimeter'
    assert api.get(LIST).json()['items'][0]['settings'] == original['settings']
    second = {**original, 'name': 'Пазы', 'settings': copy_for_order}
    assert api.post(ROOT, json=second).status_code == 201
    assert api.put(target+'1', json=original).status_code == 409
    rows = api.get(LIST).json()['items']
    assert [(r['name'], r['preferred']) for r in rows] == [('Пазы', True), ('Мастерская', False)]
    login(api, other)
    assert api.get(LIST).json()['items'] == []
    assert not api.get('/api/v2/3d-projects').json().get('constructorDefaults')
    assert api.put(target+'2', json=original).status_code in (404, 409)
    assert api.delete(target+'2').status_code in (404, 409)
    login(api, denied)
    assert api.get(LIST).status_code == 403
    assert api.post(ROOT, json=original).status_code == 403
    login(api, user)
    assert api.delete(target+'2').status_code == 200
    assert len(api.get(LIST).json()['items']) == 1


@pytest.mark.parametrize('bad', [
    {'customer': 'test'}, {'room': {'height': 2700}}, {'lowerHeight': 830}, {'plinthHeight': 0},
    {'facadeGaps': {}}, {'frontMaterialId': 'missing'}, {'hardware': {'upperHanger': 'unknown'}},
])
def test_production_settings_exclude_project_and_incomplete_data(bad):
    obj = profile()
    obj['settings'].update(bad)
    with pytest.raises(ValidationError):
        Preset.model_validate(obj)


def test_tier_gaps_and_category_boundaries():
    obj = profile()
    obj['settings']['facadeGaps']['upper']['side'] = 1.25
    with pytest.raises(ValidationError):
        Preset.model_validate(obj)
    with pytest.raises(ValidationError):
        Preset.model_validate({**profile(), 'product': 'wardrobe'})
    with pytest.raises(ValidationError):
        Preset.model_validate({**profile(), 'part': 'case'})


def test_drawer_heights_include_the_actual_perimeter_and_seams():
    from backend.v2.assistant_model import DrawerBank, FacadeGaps
    bank = DrawerBank(kind='external', faces=[dict(height=357),dict(height=359)])
    assert bank.span() == 722
    assert bank.span(reveals=FacadeGaps(side=1, top=1, bottom=1, between=2)) == 720
    assert bank.span(reveals=FacadeGaps(side=2, top=2.5, bottom=3, between=4)) == 725.5
