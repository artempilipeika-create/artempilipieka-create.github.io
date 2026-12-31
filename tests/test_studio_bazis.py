"""Studio requests are interpreted from whitelisted options, never executable instructions."""
import shutil

import pytest
from fastapi import HTTPException

from backend.v2.b3d_station import editable_input, project, studio_document


def studio_request():
    sections = [dict(id=i, w=w, show=False, mat=1) for i, w in enumerate((800, 900, 1100))]
    design = dict(type="rack", height=2387, depth=513, selected=1, sections=sections)
    return dict(studio=dict(design=design, project="Тест размеров", note=""))


@pytest.mark.skipif(not shutil.which("node"), reason="Node runtime required")
def test_studio_station_document():
    data = studio_request()
    model = studio_document(data)
    assert model["dimensions_mm"] == [2800, 2387, 513]
    assert model["project_name"] == "Тест размеров"
    assert editable_input(model)
    assert project(model)
    data["studio"]["design"]["items"] = [{"source_file": "custom.fr3d"}]
    with pytest.raises(HTTPException) as exc:
        studio_document(data)
    assert exc.value.status_code == 422


def test_studio_station_request_limits():
    data = studio_request()
    with pytest.raises(HTTPException) as exc:
        studio_document(dict(data, scene={}))
    assert exc.value.status_code == 422
    data["studio"]["note"] = "а" * 17000
    with pytest.raises(HTTPException) as exc:
        studio_document(data)
    assert exc.value.status_code == 413
