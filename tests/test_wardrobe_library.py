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
