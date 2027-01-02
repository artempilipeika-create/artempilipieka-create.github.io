import json

import pytest

from backend.v2 import project_sales_release as release


def test_blum_release_preserves_station_and_inner_panel_positions():
    scene = {'items': []}
    quote = {'number': 1, 'snapshot': {'project_version': 1}}
    for version in ('9.9.115', '9.9.118', '9.9.119', '9.9.120', '9.9.122', '9.9.123', '9.9.125', '9.9.127', '9.9.128', '9.9.129', '9.9.130', '9.9.131', '9.9.132'):
        out = json.loads(release.align_native({'items': [], 'minimum_importer': version}, [], scene, quote))
        assert out['minimum_importer'] == version
    rows = [dict(module='M5', module_id='wardrobe', position=f'M5-{i:02}', part_id='d-' + part)
            for i, part in enumerate(('front', 'bottom', 'rear'), 10)]

    def package(parts):
        native = {'minimum_importer': '9.9.125', 'items': [dict(
            name='METABOX', blank_item_id='d-bottom', source_file='MF125_mb-m-i-c16_350.fr3d',
            metal_drawer_materials={'bottom': 'A', 'rear': 'A'})]}
        return json.loads(release.align_native(native, parts, scene, quote))

    meta = package(rows)['items'][0]['assembly_module']
    assert (meta['number'], meta['part'], meta['rear_part'], meta['front_part']) == (5, 2, 3, 1)
    with pytest.raises(ValueError, match='переднюю панель METABOX'):
        package(rows[1:])
    with pytest.raises(ValueError, match='переднюю панель METABOX'):
        package([{**rows[0], 'module': 'M6', 'module_id': 'other'}, *rows[1:]])
