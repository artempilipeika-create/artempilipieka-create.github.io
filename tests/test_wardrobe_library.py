"""Owner boundary and independent revisions of editable wardrobe templates."""
from uuid import uuid4

import pytest
from pydantic import TypeAdapter, ValidationError

from backend.v2.wardrobe_library import Template
from tests.stage03.test_api import settings, api, admin_user, login
from tests.test_assistant import SPEC
from tests.test_constructor_orders import create_client

ROOT = '/api/v2/wardrobe-library'
WARDROBE = dict(kind='wardrobe', name='Спальня', spec={**SPEC, 'sectionShelves': [4]},
                materials={'body': str(uuid4()), 'back': str(uuid4())},
                finishes={'left': {'role': 'body', 'thickness': 18, 'production_note': 'Отметка 150'}})
SECTION = dict(kind='section', name='Полки', width=764, height=2200, depth=577, count=1,
               choices=['board/confirmat'], levels=[None], locks=[], topGap=None, splits=[],
               rods=[], fittings=[], banks=[], machining={}, lighting={})


@pytest.mark.parametrize('bad', [
    {**WARDROBE, 'spec': {**SPEC, 'kitchenModel': 'base-swing'}},
    {**WARDROBE, 'spec': {**SPEC, 'desk': 'straight'}},
    {**WARDROBE, 'position': {'x': 11}}, {**WARDROBE, 'name': '   '},
    {**SECTION, 'owner_user_id': str(uuid4())}, {**SECTION, 'count': 2},
    {**SECTION, 'rods': [dict(id='x', section=1, level=0, article='22109', anchor='top', offset=50)]},
    {**SECTION, 'levels': [], 'choices': [], 'count': 0},
])
def test_library_rejects_non_wardrobes_and_other_sections(bad):
    with pytest.raises(ValidationError):
        TypeAdapter(Template).validate_python(bad)


def test_private_library_across_sessions_and_concurrent_edits(api, settings, admin_user):
    _, user = create_client(settings, admin_user['user_id'])
    _, other = create_client(settings, admin_user['user_id'])
    _, denied = create_client(settings, admin_user['user_id'], constructor=False)
    products = ROOT + '?kind=wardrobe'
    login(api, user)
    first = api.post(ROOT, json=WARDROBE)
    assert first.status_code == 201, first.text
    ref = first.json()
    target = ROOT + '/' + ref['id'] + '?version=1'
    assert api.post(ROOT, json=SECTION).status_code == 201
    assert api.get(ROOT + '?kind=section').json()['items'][0]['levels'] == [None]
    assert api.get(products + '&q=альня').json()['items'] == [{**WARDROBE, **ref}]
    assert api.get(products + '&q=Полки').json()['items'] == []
    login(api, other)
    assert api.get(products).json() == {'items': [], 'more': False}
    assert api.put(target, json=WARDROBE).status_code == 409
    assert api.delete(target).status_code == 409
    login(api, denied)
    assert api.get(products).status_code == 403
    assert api.post(ROOT, json=SECTION).status_code == 403
    login(api, user)
    assert api.put(target, json=SECTION).status_code == 409
    updated = api.put(target, json={**WARDROBE, 'name': 'Зал'})
    assert updated.json() == {**ref, 'version': 2}
    assert api.put(target, json=WARDROBE).status_code == 409
    assert api.delete(target).status_code == 409
    assert api.get(products).json()['items'][0]['name'] == 'Зал'
    assert api.delete(target[:-1] + '2').status_code == 200
    assert not api.get(products).json()['items']
    assert len(api.get(ROOT + '?kind=section').json()['items']) == 1


def test_kitchen_library_matches_wardrobe_ownership_and_version_checks(api, settings, admin_user):
    _, owner = create_client(settings, admin_user['user_id'])
    _, other = create_client(settings, admin_user['user_id'])
    login(api, owner)
    url = ROOT + '?kind=kitchen'
    spec = dict(recipe='base', width=600, height=722, depth=510, thickness=18, shelves=1, sections=1,
                back=True, elevation=0, shelfSetback=5, shelfGap=1, edgeThickness=1, edgePolicy='front',
                kitchenModel='base-swing', kitchenStandard=2, clearLayout=True, sectionShelves=[1],
                kitchenMaterials=dict(body=str(uuid4()), front=str(uuid4()), parts={}),
                kitchenWorktop=dict(depth=600, rearGap=71.5, fixedRear=True, offsets=dict(profile=.5, surface=20, plinth=50)),
                feet=dict(layout='width', article='86502', front=80, rear=50), bottomFit='overlay',
                joints=dict(top='confirmat', bottom='confirmat'), shelfChoices=[['board/confirmat']],
                front=dict(swing='left', offset=90, autoHinges=True,
                           hinges={'door-left': {'article': '112595'}}, topProfile=True))
    module = dict(kind='kitchen', name='Нижняя 600', spec=spec)
    assert api.post(ROOT, json={**module, 'spec': WARDROBE['spec']}).status_code == 422
    assert api.post(ROOT, json={**module, 'project_id': str(uuid4())}).status_code == 422
    created = api.post(ROOT, json=module)
    assert created.status_code == 201, created.text
    ref = created.json()
    target = ROOT + '/' + ref['id'] + '?version=1'
    assert api.get(url + '&q=600').json()['items'] == [{**module, **ref}]
    assert not api.get(ROOT + '?kind=wardrobe').json()['items']
    login(api, other)
    assert not api.get(url).json()['items']
    assert api.put(target, json=module).status_code == 409
    assert api.delete(target).status_code == 409
    login(api, owner)
    assert api.put(target, json={**module, 'name': 'Мой образец'}).json()['version'] == 2
    assert api.delete(target).status_code == 409
    assert api.delete(target[:-1] + '2').status_code == 200
