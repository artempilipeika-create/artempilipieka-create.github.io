"""Front regions on inner posts round-trip through the saved scene schema."""
import json
import os
import subprocess

from pydantic import ValidationError
import pytest

from backend.v2.three_d_api import Scene, normalized_project_scene


def test_post_supported_leaves_roundtrip(tmp_path):
    subprocess.run(['node', '--test', '--test-concurrency=1', 'tests/webgl/wardrobe-supported-fronts.test.mjs'],
                   env=dict(os.environ, MF_SUPPORTED_DIR=str(tmp_path)), check=True)
    for name in ('reversed', 'resized', 'double', 'manual'):
        raw = json.loads((tmp_path / (name+'.json')).read_text())
        parsed = Scene.model_validate(raw)
        scene = normalized_project_scene(Scene.model_validate_json(parsed.model_dump_json()).model_dump(mode='json'))
        leaf = next(i for i in scene['items'] if ':door-' in i['item_id'])
        front = leaf['assistant_carcass']['spec']['front']
        assert front['coverage']['supportDivider'] == front['hingeDivider']
        front['coverage']['supportDivider'] = (front['hingeDivider']+1) % 3
        with pytest.raises(ValidationError, match='опоры'):
            Scene.model_validate(scene)
    for name in ('triple', 'right', 'four', 'added'):
        parsed = Scene.model_validate_json((tmp_path / (name+'.json')).read_bytes())
        scene = normalized_project_scene(Scene.model_validate_json(parsed.model_dump_json()).model_dump(mode='json'))
        assert sum(':door-' in i['item_id'] for i in scene['items']) == (3 if name in ('triple', 'right') else 4)
    for name in ('mixed', 'reversed-row', 'row-pads', 'band-pads'):
        parsed = Scene.model_validate_json((tmp_path / (name+'.json')).read_bytes())
        scene = normalized_project_scene(Scene.model_validate_json(parsed.model_dump_json()).model_dump(mode='json'))
        front = scene['items'][0]['assistant_carcass']['spec']['front']
        if name in ('mixed', 'reversed-row'):
            assert front['hinges']['door-section-1-left']['modusOptions']['glass'] == ['mirror']
            assert front['hinges']['door-section-1-right']['modusOptions']['glass'] == ['reeded']
            assert len(front['leafMaterials']) == 2
