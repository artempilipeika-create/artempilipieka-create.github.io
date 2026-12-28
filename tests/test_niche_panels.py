import pytest
from pydantic import ValidationError
from backend.v2.assistant_model import CarcassDesign

BASE = dict(recipe='shelves', width=800, height=2200, depth=577, thickness=18,
            shelves=4, sections=1, back=True, elevation=0, shelfSetback=20,
            shelfGap=0, edgeThickness=1, edgePolicy='front')
PANEL = dict(id='a123456789',name='Своя полка',axis='horizontal',section=0,level=0,
             opening=0,left=50,floor=200,front=20,length=600,width=350)


def test_custom_panel_opt_in_roundtrip():
    assert 'nichePanels' not in CarcassDesign.model_validate(BASE).model_dump()
    data = dict(BASE, nichePanels=[PANEL])
    assert CarcassDesign.model_validate(data).model_dump()['nichePanels'] == [PANEL]
    locked = dict(PANEL, positionLocked=True)
    assert CarcassDesign.model_validate(dict(BASE,nichePanels=[locked])).model_dump()['nichePanels'] == [locked]
    for changes in (dict(left=-1), dict(axis='diagonal'), dict(id='bogus')):
        with pytest.raises(ValidationError):
            CarcassDesign.model_validate(dict(BASE, nichePanels=[dict(PANEL, **changes)]))
