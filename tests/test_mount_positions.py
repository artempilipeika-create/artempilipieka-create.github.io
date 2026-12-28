from io import BytesIO

import pytest
from pydantic import ValidationError
from pypdf import PdfReader

from backend.v2.three_d_room import Room
from backend.v2.production_drawing_pack import render
from tests.test_installation_elevations import mounted_case
from tests.test_installation_boards import panel


def mount_scene():
    scene=mounted_case()
    scene['items'].append(dict(panel(),z=-1541,elevation_mm=1700))
    room=scene['room']
    room['measurements']['mounts']=[
        dict(origin=[0,0],end=[4500,0],offset_mm=1950,elevation_mm=1730,label='Закладная шкафа'),
        dict(origin=[0,0],end=[4500,0],offset_mm=2740,elevation_mm=540,label='Проверить розетку'),
        dict(origin=[4500,3100],end=[0,3100],offset_mm=277.5,elevation_mm=2110,label='Противоположная стена')]
    return scene


def test_mounts_do_not_change_panel_drills_or_reverse_wall_offsets():
    scene=mount_scene()
    scene['room']=Room.model_validate(scene['room']).model_dump(mode='json',exclude_none=True)
    data=render('Тест',scene,{},version=7,edition=True,book='steps')
    pages=[page.extract_text() for page in PdfReader(BytesIO(data)).pages]
    a,c=[p for p in pages if 'Места крепления' in p]
    assert any('После подрезки' in p and 'Заготовка 918 × 64 мм' in p for p in pages)
    assert any('Монтажная деталь у стены' in p and 'заготовка 918 × 64' in p for p in pages)
    assert 'Закладная шкафа' in a and 'слева 150 / снизу 30' in a
    assert 'Проверить пересечение на виде' in a
    assert 'К3' in c and 'X 277,5' in c and 'Y 2110' in c and 'от пола' in c
    assert all('Не сверлить по схеме' in page for page in [a,c])


def test_mounts_follow_actual_directed_edges_and_reject_duplicates_on_saved_rooms():
    room=mount_scene()['room']
    m=room['measurements']
    m['contour']=dict(points=[[0,0],[4500,0],[4100,2100],[4500,3100],[0,3100]],closed=True)
    m['mounts'].append(dict(origin=[4500,0],end=[4100,2100],offset_mm=350,elevation_mm=1800))
    Room.model_validate(room)
    m['contour']['points'].reverse()
    Room.model_validate(room)
    for invalid in [dict(origin=[4100,2100]),dict(offset_mm=5000),dict(elevation_mm=-1),dict(elevation_mm=4000),dict(offset_mm=25.0011),{}]:
        m['mounts'].append(dict(m['mounts'][-1],**invalid))
        with pytest.raises(ValidationError):
            Room.model_validate(room)
        m['mounts'].pop()
    assert 'mounts' not in Room(measurements={}).model_dump()['measurements']
