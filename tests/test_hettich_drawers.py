import json
import pytest
from backend.v2.assistant_model import METAL_DRAWER_KITS, kitchen_guide_depth, metal_drawer_kit
from backend.v2.fittings_directory import catalogue
from backend.v2.three_d_document import hardware_for


def test_catalogue_search_only_links_qualified_hettich_rows():
    rows = json.loads(catalogue())
    tested = {code for row in rows if row[0]=='Hettich' for code in row[8]}
    for system,product in METAL_DRAWER_KITS.items():
        if not system.startswith(('av-','ht-')):
            continue
        for kit in product['sizes'][0]['kits']:
            n, height = kit['length'], kit['height']+30
            depth = kitchen_guide_depth(system,950,height,n)
            assert metal_drawer_kit(system,depth,height) == kit
            assert depth == kit['range'][0]+1
            assert all(r['article'] in tested for r in kit['hardware'][:2])
            with pytest.raises(ValueError):
                kitchen_guide_depth(system,depth-1,height,n)
    for system,n in [('ht-q25hd',500),('ht-qv6',450)]:
        with pytest.raises(ValueError):
            kitchen_guide_depth(system,700,300,n)


def test_runner_pin_is_specific_to_system_and_mount():
    from backend.v2.assistant_model import DrawerFace, HiddenDrawer
    from pydantic import ValidationError

    assert DrawerFace(height=357,system='ht-qv6-i',guideLength=420).guideLength==420
    for system,n in [('ht-qv6',420),('ht-qv6',450),('ht-q25hd',500),('av-101',750),('legrabox-c',420)]:
        with pytest.raises(ValidationError):
            DrawerFace(height=357,system=system,guideLength=n)
    with pytest.raises(ValidationError):
        HiddenDrawer(behind=1,system='legrabox-inner-m',guideLength=420)


def test_width_changes_the_actual_rastex_count_and_kit_parts():
    def counts(system,width,depth):
        rows,note=hardware_for({'item_id':'qa:drawer-0-0-bottom','width':width,'module_type':'blank',
            'assistant_carcass':{'group_id':'qa','spec':{'thickness':18}},
            'drawer_kit':{'system':system,'depth':depth,'height':350}})
        assert not note
        return {r['article']:r['qty'] for r in rows}

    for system,depth in [('ht-qv6',513),('ht-actro5',503),('ht-qv6-i',531),('ht-actro5-i',521),('ht-q25hd-i',431),('ht-q25-i',431)]:
        for width,expected in [(599,12),(600,12),(601,14),(1099,14),(1100,14),(1101,16)]:
            if width in (600,1100) and system.endswith('-i'):
                expected += 2 if system=='ht-q25hd-i' else 1
            parts=counts(system,width,depth)
            assert parts['79462']==parts['9047644']==expected
            assert parts['8*35-РБ']==expected-4
    for system,depth,width in [('ht-actro5-shelf-i',521,546),('ht-qv6-shelf-i',531,748),('ht-q25-shelf-i',431,548),('ht-q25hd-shelf-i',331,548)]:
        parts=counts(system,width,depth)
        assert parts['79462']==parts['9047644']==parts['8*35-РБ']==3
        assert parts['1008313']==8
        if 'actro5' in system:
            assert parts['9257733']==1


def test_narrow_front_belongs_to_a_quadro_internal_shelf():
    from backend.v2.three_d_api import FurnitureItem
    from pydantic import ValidationError

    gid = '26b74941-08cd-4bcc-af2b-83b8de1e0a51'
    face = dict(height=None, system='ht-q25hd-shelf-i', guideLength=300)
    bank = dict(kind='internal',layout='equal',gap=30,faces=[face,face],height=706)
    spec = dict(recipe='shelves',width=600,height=820,depth=550,thickness=18,back=False,
                sections=1,shelves=1,sectionShelves=[1],drawerBanks=[bank],elevation=0,
                shelfLevels=[[dict(mode='floor',mm=724)]],shelfChoices=[['board/cam_dowel']],
                edgeThickness=1,edgePolicy='front',shelfGap=1,shelfSetback=5,dividerSetback=1)
    group = dict(group_id=gid,spec=spec,position=dict(x=0,z=0,rotation=0,elevation_mm=0))
    strip = dict(item_id=gid+':drawer-0-0-front',module_type='blank',name='Планка',
                 width=560,height=38,depth=16,base='wall',base_height=0,body_height=38,
                 layout='doors',drawers=0,handles='handleless',shelves=[],
                 worktop_thickness=0,blank_axis='back',blank_edge_code='1111',blank_edge_thickness_mm=1,
                 blank_length_mm=560,blank_width_mm=38,blank_thickness_mm=16,assistant_carcass=group)
    assert FurnitureItem.model_validate(strip).height == 38
    for patch in [dict(assistant_carcass=None), dict(width=559,blank_length_mm=559),
                  dict(height=39,blank_width_mm=39,body_height=39), dict(item_id=gid+':drawer-0-0-rear')]:
        with pytest.raises(ValidationError):
            FurnitureItem.model_validate({**strip, **patch})
    face['system'] = 'ht-qv6-shelf-i'
    with pytest.raises(ValidationError):
        FurnitureItem.model_validate(strip)


def test_swapping_hettich_updates_the_cut_and_quantity():
    def bom(system,width,depth):
        rows,note=hardware_for({'item_id':'qa:drawer-0-0-bottom','width':width,'module_type':'blank',
            'assistant_carcass':{'group_id':'qa','spec':{'thickness':18}},
            'drawer_kit':{'system':system,'depth':depth,'height':350}})
        assert not note
        return rows
    r=bom('av-187-i-g-il-a-q',540,412)
    assert any('277 × 130 × 10' in i['name'] and i['qty']==2 for i in r)
    assert any('498 × 130 × 10' in i['name'] and i['qty']==1 for i in r)
    assert any(i['article']=='9256864' for i in r)
    assert next(i for i in r if i['article']=='9257702')['qty']==2
    v=bom('av-101',740,503)
    assert next(i for i in v if i['article']=='9257702')['qty']==3
    assert all('стекло' not in i['name'] for i in v)
    v=bom('ht-qv6',524,513)
    assert next(i for i in v if i['article']=='12867')['qty']==2
    assert {'9047770','9047771'}.issubset({i['article'] for i in v})
