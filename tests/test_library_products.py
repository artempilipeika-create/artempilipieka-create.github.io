import json
from uuid import uuid4

import pytest
from pydantic import TypeAdapter,ValidationError

from backend.v2.wardrobe_library import Template, encode
from tests.test_assistant import SPEC
from tests.test_wardrobe_library import SECTION
from tests.test_wardrobe_estimate import panel

adapter=TypeAdapter(Template)
materials={'body':str(uuid4()), 'back':str(uuid4()), 'front':str(uuid4())}
dresser=dict(SPEC,width=1000,height=750,depth=450,shelves=0,sectionShelves=[0],shelfSetback=5,
            dividerSetback=1,clearLayout=True,topFit='overlay',
            dresser=dict(installation='floor',topOverhang=20,bays=[dict(kind='drawers',drawers=3)]),
            feet=dict(layout='width',article='86502',front=80,rear=50),
            assembly=dict(dividerTop='cam_dowel',dividerBottom='cam_dowel'),
            joints=dict(top='cam_dowel',bottom='confirmat'),
            drawerBanks=[dict(kind='external',layout='equal',gap=3,faces=[dict(height=None)]*3,bottomOffset=0,height=732)])
upper=dict(height=380,divider=False,leaves=2,side='left',opening='swing',shelfCounts=[1],
           push=dict(article='70787',mount='auto',support='auto',heightMm=1050))


def test_dresser_and_upper_are_editable_designs_without_project_data():
    data=dict(kind='dresser',name='Образец',spec=dresser,materials=materials)
    assert json.loads(encode(adapter.validate_python(data)))['spec']==dresser
    for wrong in [dict(kind='desk'),dict(kind='wardrobe'),dict(owner_user_id=str(uuid4())),dict(x=1000)]:
        with pytest.raises(ValidationError):
            adapter.validate_python({**data,**wrong})
    cap=dict(kind='mezzanine',name='Образец',upper=upper,width=800,depth=577)
    assert json.loads(encode(adapter.validate_python(cap)))['upper']==upper
    with pytest.raises(ValidationError):
        adapter.validate_python(dict(cap,machining={'left':[dict(edge='x1',face=0,kind='miter')]}))


def test_section_processing_is_accepted_and_standalone_module_has_no_room_references():
    row=dict(SECTION,cutouts={},partFits={'shelf-0-0':dict(depth=450,anchor='back')})
    assert json.loads(encode(adapter.validate_python(row)))['partFits']==row['partFits']
    loose=panel()
    del loose['item_id']
    data=dict(kind='module',name='Образец',item=loose)
    assert json.loads(encode(adapter.validate_python(data)))['item']==loose
    for bad in [dict(x=0),dict(rotation=0),dict(item_id='external'),dict(assistant_carcass={}),
                dict(blank_binding={}),dict(blank_edge_code='11111'),dict(extra='x')]:
        with pytest.raises(ValidationError):
            adapter.validate_python(dict(data,item={**loose,**bad}))
