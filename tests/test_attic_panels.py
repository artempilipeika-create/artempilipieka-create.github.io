import os
import subprocess

from backend.v2.three_d_api import Scene


def test_manual_and_measured_roofs_preserve_contours_and_datum(tmp_path):
    subprocess.run(['node', '--test', '--test-concurrency=1', 'tests/webgl/sloped-panels.test.mjs'],
                   env=dict(os.environ, MF_SLOPE_OUTPUT=str(tmp_path)), check=True)
    survey = Scene.model_validate_json((tmp_path / 'survey.json').read_bytes())
    assert min(it.elevation_mm for it in survey.items) == 8
    assert sum(bool(it.blank_cutouts) for it in survey.items) == 2
    steps = Scene.model_validate_json((tmp_path / 'steps.json').read_bytes())
    assert sum('Крыша секции' in it.name for it in steps.items) == 3
    assert all(not it.blank_cutouts for it in steps.items)
