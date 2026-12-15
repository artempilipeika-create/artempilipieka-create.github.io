from backend.v2.assistant_model import metal_drawer_kit
from backend.v2.three_d_document import hardware_for


def test_legrabox_c_depth_contract():
    for key, start in [('legrabox-c', 565), ('legrabox-inner-c', 563)]:
        def length(d):
            return metal_drawer_kit(key, d, 310)['length']

        assert [length(n) for n in (start-1, start, start+99, start+100)] == [500, 550, 550, 650]
        kit = metal_drawer_kit(key, start, 310)
        assert not kit.get('missing')
        assert kit['fragment']['frontZ'] == 0
        assert kit['boards']['bottom']['d'] == 540
        assert kit['boards']['rear']['h'] == 148
    assert [metal_drawer_kit('legrabox-c', n, 300)['length'] for n in (454, 455, 464, 465)] == [400, 400, 400, 450]


def test_legrabox_c_bom_uses_purchased_pairs_and_distinct_front_parts():
    for key in ('legrabox-c', 'legrabox-inner-c'):
        board = dict(item_id='unit:drawer-0-0-bottom', module_type='blank', blank_axis='horizontal',
                     width=529, height=16, depth=540, blank_thickness_mm=16,
                     assistant_carcass=dict(group_id='unit', spec=dict(thickness=18, width=600)),
                     drawer_kit=dict(system=key, depth=595, height=310))
        rows, _ = hardware_for(board)
        parts = {r['article'].split()[0]: r for r in rows if r.get('article')}
        for pair in ['750.5501S', '770C5502S', 'ZB7C000S']:
            assert parts[pair]['qty'] == 1 and parts[pair]['unit'] == 'set'
        assert len(rows) == len(parts)
        if key == 'legrabox-c':
            assert parts['ZF7C70E2']['qty'] == 2 and len(parts) == 4
        else:
            assert parts['ZI7.3CS0']['qty'] == 1 and len(parts) == 6
            assert '474 мм' in parts['ZR7.1080U']['name']
            assert '438 мм' in parts['ZV7.1043C01VORD-ST']['name']
