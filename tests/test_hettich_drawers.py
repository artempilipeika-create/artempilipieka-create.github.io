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

    assert DrawerFace(height=357,system='ht-actro5-i',guideLength=750).guideLength==750
    for system,n in [('ht-qv6-i',420),('ht-qv6',420),('ht-qv6',450),('ht-q25hd',500),('av-101',750),('legrabox-c',420)]:
        with pytest.raises(ValidationError):
            DrawerFace(height=357,system=system,guideLength=n)
    with pytest.raises(ValidationError):
        HiddenDrawer(behind=1,system='legrabox-inner-m',guideLength=420)


def test_swapping_hettich_updates_the_cut_and_quantity():
    def bom(system,width,depth):
        rows,note=hardware_for({'item_id':'qa:drawer-0-0-bottom','width':width,'module_type':'blank',
            'assistant_carcass':{'group_id':'qa','spec':{'thickness':18}},
            'drawer_kit':{'system':system,'depth':depth,'height':350}})
        assert not note
        return rows
    r=bom('av-187-i-g-il-a-q',540,512)
    assert any('377 × 130 × 10' in i['name'] and i['qty']==2 for i in r)
    assert any('498 × 130 × 10' in i['name'] and i['qty']==1 for i in r)
    assert any(i['article']=='9256872' for i in r)
    assert next(i for i in r if i['article']=='9257702')['qty']==2
    v=bom('av-101',740,503)
    assert next(i for i in v if i['article']=='9257702')['qty']==3
    assert all('стекло' not in i['name'] for i in v)
    v=bom('ht-actro5',522,503)
    assert next(i for i in v if i['article']=='12867')['qty']==2
    assert {'9257079','9257080'}.issubset({i['article'] for i in v})
