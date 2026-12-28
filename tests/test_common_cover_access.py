import os
import subprocess

from backend.v2.three_d_api import Scene


def test_common_covers_remain_independent_with_all_original_cabinets(tmp_path):
    subprocess.run(['node', '--test', '--test-concurrency=1', 'tests/webgl/common-cover-access.test.mjs'],
                   env=dict(os.environ, MF_COVER_OUTPUT=str(tmp_path)), check=True)
    for key in ('worktop', 'decor'):
        scene = Scene.model_validate_json((tmp_path / f'{key}.json').read_bytes())
        assert len({p.assistant_carcass.group_id for p in scene.items if p.assistant_carcass}) == 3
        boards = [p for p in scene.items if not p.assistant_carcass]
        assert len(boards) == 2 and sum(b.width for b in boards) == 3000
        assert all(b.blank_axis == ('back' if key == 'decor' else 'horizontal') for b in boards)
        assert all(b.blank_grain.axis == ('width' if key == 'decor' else 'length') for b in boards)
