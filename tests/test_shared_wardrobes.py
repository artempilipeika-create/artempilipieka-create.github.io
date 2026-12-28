import os
import subprocess

from backend.v2.three_d_api import Scene, normalized_project_scene


def test_joined_wardrobes_keep_real_supports_and_fittings(tmp_path):
    subprocess.run(['node', '--test', '--test-concurrency=1', 'tests/webgl/shared-wardrobe.test.mjs'],
                   env=dict(os.environ, MF_JOINED_OUTPUT=str(tmp_path)), check=True)
    for tag in ('posts', 'doors', 'seam', 'single', 'stack', 'custom'):
        scene = Scene.model_validate_json((tmp_path / f'{tag}.json').read_bytes())
        data = normalized_project_scene(Scene.model_validate_json(scene.model_dump_json()).model_dump(mode='json'))
        items = data['items']
        spec = items[0]['assistant_carcass']['spec']
        assert len({p['assistant_carcass']['group_id'] for p in items}) == (2 if tag == 'seam' else 1)
        if tag == 'posts':
            assert spec['sections'] == 4
            assert spec['sectionShelves'] == [1, 2, 1, 0]
            assert [j['top'] for j in spec['dividerJoints']] == ['cam_dowel', 'confirmat', 'cam_dowel']
        if tag == 'single':
            assert spec['front']['swing'] == 'right'
        if tag == 'doors':
            assert spec['front']['swing'] == 'triple'
        if tag == 'custom':
            assert spec['front']['handles']['door-left']['article'] == '116550'
            assert spec['front']['hinges']['door-left']['manual'] is True
        if tag == 'stack':
            assert spec['surround']['upper']['sharedFront']
            assert next(p['height'] for p in items if p['item_id'].endswith(':door-left')) == 2207
        ids = {p['item_id'] for p in items}
        for p in items:
            for side in ('left_id', 'right_id'):
                support = (p.get('blank_binding') or {}).get(side)
                if support:
                    assert support in ids
