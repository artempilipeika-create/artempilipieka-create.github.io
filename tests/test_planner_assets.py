"""The boot template and immutable allowlist stay on opposite sides of auth."""
import json
import pytest

from backend.v2 import cabinet_ui
from tests.stage03.test_api import settings, api


@pytest.fixture(autouse=True)
def built(tmp_path, monkeypatch):
    manifest = {key: f'mf-build-{key}-1234ABCD.{extension}' for key, extension in
                [('boot', 'js'), ('styles', 'css'), ('core', 'js'), ('studio', 'js'),
                 ('native', 'mjs'), ('editor', 'mjs')]}
    files = list(manifest.values()) + ['mf-build-visual-1234ABCD.json']
    for name in files:
        (tmp_path / name).write_bytes(b'{}')
    (tmp_path / 'manifest.json').write_text(json.dumps({
        **manifest, 'files': files, 'preload': [manifest['editor'], manifest['native']]}))
    install = cabinet_ui.install_build
    monkeypatch.setattr(cabinet_ui, 'install_build', lambda app, path, csp: install(app, tmp_path, csp))
    return manifest


def test_only_versioned_public_assets_are_cached(built, api):
    root = '/account/planner/'
    page = api.get('/constructor')
    assert page.headers['cache-control'] == 'no-store'
    before, template = page.text.split('<template id="constructor-assets">')
    assert built['boot'] in before and built['editor'] not in before
    assert built['editor'] in template and 'data-account' in template
    assert template.index(built['core']) < template.index('catalogue-drilling.js') < template.index(built['studio'])
    account = api.get('/account')
    assert 'name="planner-assets"' in account.text
    for name in [*built.values(), 'mf-build-visual-1234ABCD.json']:
        result = api.get(root + name)
        assert result.status_code == 200 and result.content == b'{}'
        assert result.headers['cache-control'] == 'public, max-age=31536000, immutable'
    for url in [root + 'entry.mjs', '/account', '/api/v2/auth/me', '/api/v2/3d-projects?summary=true']:
        assert api.get(url).headers['cache-control'] == 'no-store'
    for name in ['mf-build-unlisted-1234ABCD.mjs', 'mf-build-studio-1234ABCD.zip', 'manifest.json']:
        result = api.get(root + name)
        assert result.status_code == 404 and result.headers['cache-control'] == 'no-store'
    assert api.get(root + 'mf-interior-45.bin').status_code == 200
