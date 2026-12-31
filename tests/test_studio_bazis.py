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


@pytest.mark.skipif(not shutil.which("node"), reason="Node runtime required")
def test_coupe_warnings_follow_verified_worker_result(tmp_path, monkeypatch):
    import base64
    from types import SimpleNamespace
    from backend.v2 import b3d_station as api

    monkeypatch.setattr(api, 'configuration', lambda: ('0' * 64, '1' * 64))
    settings = SimpleNamespace(storage_root=tmp_path)
    sections = [dict(id=i, w=1000, show=False, mat=0) for i in range(3)]
    design = dict(type='slide', height=2200, depth=660, sections=sections, selected=1,
                  doors=[2, 5, 0], offset=[0, 992, 1984], pick=1)
    data = dict(studio=dict(design=design, project='Контроль', note=''))
    preview = api.enqueue(settings, None, 'test-user', '', data)
    assert 'studio_block' not in preview and set(preview['warnings']) == api.COUPE_PREVIEW_NOTES
    marker = 'Купе R03 · Modus MS 161'
    access = 'Двери купе мешают выдвинуть ящики. Проверьте ширину и порядок секций.'
    content = b'BZ85' + b'0' * 2400
    monkeypatch.setattr(api, 'CHUNK', 1300)
    with api.locked(settings, 'test-user') as root:
        base = api.find(root, preview['id'])
        for origin, loaded, panels, notes, updated in [
            ('studio-slide-1', 46, 47, [marker], True),
            ('studio-slide-1', 46, 47, [], False),
            ('studio-slide-1', 45, 47, [marker], False),
            ('studio-slide-1', 46, 46, [marker], False),
            ('studio-rack-1', 46, 47, [marker], False),
            (None, 46, 47, [marker], False),
        ]:
            job = dict(base, warnings=base['warnings'] + [access])
            if not origin:
                job.pop('studio_block')
            elif origin != 'studio-slide-1':
                job['studio_block'] = origin
            stats = dict.fromkeys(api.COUNTERS, 1)
            stats.update(loaded=loaded, panels=panels)
            for offset in range(0, len(content), api.CHUNK):
                payload = dict(stats, bytes=len(content), digest=job['digest'], hash=api.digest(content),
                               offset=offset, warnings=notes + ['Проверить крепёж'],
                               data=base64.b64encode(content[offset:offset+api.CHUNK]).decode())
                api.accept(root, job, payload)
                if offset == 0:
                    assert api.COUPE_PREVIEW_NOTES.issubset(job['warnings'])
            assert job['state'] == 'ready' and job['partial']
            assert {access, 'Проверить крепёж', *notes}.issubset(job['warnings'])
            assert api.COUPE_PREVIEW_NOTES.isdisjoint(job['warnings']) == updated
