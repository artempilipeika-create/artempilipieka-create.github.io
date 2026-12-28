"""Production room models keep the optional wall contour and legacy projects intact."""
import pytest
from pydantic import ValidationError

from backend.v2.three_d_room import Room


def test_pipe_offset_and_optional_door_pose():
    pipe=dict(id='pipe',kind='pipe',wall='a',width=52,height=2650,offset=100,
              elevation=0,projection=52,wall_gap=40)
    door=dict(id='d',kind='door',wall='b',width=850,height=2100,offset=500,
              elevation=0,projection=0)
    values=dict(width=3900,depth=3200,height=2650,features=[pipe,door])
    assert 'door_leaf' not in Room.model_validate(values).model_dump()['features'][1]
    door['door_leaf']=dict(angle=85,hinge='start',thickness=38)
    model=Room.model_validate(values)
    assert Room.model_validate_json(model.model_dump_json())==model
    pipe['door_leaf']=door['door_leaf']
    with pytest.raises(ValidationError):
        Room.model_validate(values)
    del pipe['door_leaf']
    door['door_leaf']['angle']=181
    with pytest.raises(ValidationError):
        Room.model_validate(values)


def room(points,closed=True):
    return Room.model_validate(dict(width=4200,depth=3200,height=2700,
        measurements=dict(walls=[],contour=dict(points=points,closed=closed))))


def test_room_contour_legacy_and_arbitrary_angles():
    assert 'measurements' not in Room().model_dump()
    for points,closed in [
        ([[0,0],[4200,0]],False),
        ([[0,0],[3500,0],[3604.672,1997.259],[0,3100]],True),
        ([[0,0],[4200,0],[4200,1000],[1300,1000],[1300,3200],[0,3200]],True)
    ]:
        model=room(points,closed)
        assert Room.model_validate_json(model.model_dump_json())==model
        assert model.model_dump(mode='json')['measurements']['contour']['points']==points


@pytest.mark.parametrize('points',[
    [[0,0],[1,1]],
    [[0,0],[1000,1000],[0,1000],[1000,0]],
    [[0,0],[4201,0],[0,3200]],
    [[0,0],[4200,0],[2000,0],[2000,3200]],
    [[0,0],[4200,0],[4200,0],[0,3200]],
    [[0,0],[4200,0],[0,3200],[0,0]],
    [[0,0],[False,42],[1000,0]],
])
def test_bad_measured_contour_rejected(points):
    with pytest.raises(ValidationError):
        room(points)


def test_extra_features_preserve_current_dimensions():
    for k in ['beam','coving','stretch_ceiling','curtain','curtain_rail','power_panel','pipe','sill','baseboard']:
        data=dict(id='object',kind=k,wall='a',width=2100,height=100,offset=0,elevation=2600,
                  projection=3200 if k=='stretch_ceiling' else 500)
        model=Room.model_validate(dict(features=[data]))
        assert Room.model_validate_json(model.model_dump_json())==model
        data['projection']=3300
        with pytest.raises(ValidationError):
            Room.model_validate(dict(features=[data]))
