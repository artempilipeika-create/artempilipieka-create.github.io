import shutil

import pytest
from fastapi import HTTPException

from backend.v2 import b3d_station as api


def request():
    return dict(wingline=dict(article='9339477', width=900, height=720, depth=330,
                              elevation=1450, density=750, extra=0.35, measured=None))


@pytest.mark.skipif(not shutil.which('node'), reason='Node runtime required')
def test_wingline_review_only():
    data = request()
    doc = api._design_document(data, wing=True)
    assert doc['minimum_importer'] == '9.9.117'
    assert doc['wingline_l'] == data['wingline']
    assert len(doc['items']) == 15 and not doc.get('editable_b3d')
    assert api.project(doc)
    for extra in [dict(items=[]), dict(article='000'), dict(measured=15),
                  dict(width=True), dict(source_file='x.fr3d'), dict(production_release=True)]:
        with pytest.raises(HTTPException) as exc:
            api._design_document(dict(wingline={**data['wingline'], **extra}), wing=True)
        assert exc.value.status_code == 422


def test_wingline_keeps_permissions_and_rejects_mixed_requests(monkeypatch):
    monkeypatch.setattr(api, 'permitted_scopes', lambda *_: set())
    with pytest.raises(HTTPException) as exc:
        api.enqueue(None, None, None, 'restricted', request())
    assert exc.value.status_code == 403
    for extra in [dict(studio={}), dict(scene={}), dict(wingline=[]), dict(items=[])]:
        with pytest.raises(HTTPException) as exc:
            api.enqueue(None, None, None, '', {**request(), **extra})
        assert exc.value.status_code == 422
