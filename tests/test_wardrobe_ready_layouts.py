"""Drawer purchasing must follow the geometry saved by the questionnaire."""
import pytest

from backend.v2.customer_hardware import module_rows
from backend.v2.sales_hardware import ledger
from backend.v2.three_d_document import hardware_for, with_installed_drawer_depths


@pytest.mark.parametrize('side_depth,article', [(450, '114796'), (400, '114795')])
def test_installed_drawer_pair_in_both_purchasing_views(side_depth, article):
    spec = {'width': 700, 'height': 2200, 'depth': 480, 'thickness': 18, 'backThickness': 3,
            'sections': 1, 'backMount': {'kind': 'perimeter', 'offset': 480 - side_depth - 26},
            'drawerBanks': [{'kind': 'internal', 'faces': [{}, {}]}]}
    parts = []
    for n in range(2):
        for part, axis, width, depth in [('face', 'front', 550, 18), ('side-left', 'side', 18, side_depth)]:
            parts.append({'item_id': f'cabinet:drawer-0-{n}-{part}', 'module_type': 'blank',
                          'blank_axis': axis, 'width': width, 'height': 175, 'depth': depth,
                          'assistant_carcass': {'group_id': 'cabinet', 'spec': spec}})
    installed = [row for part in with_installed_drawer_depths(parts) for row in hardware_for(part)[0]
                 if row['article'] in ('114796', '114795')]
    assert [(r['article'], r['qty']) for r in installed] == [(article, 1), (article, 1)]
    rows, _ = ledger({'items': parts})
    assert [(r['article'], r['qty']) for r in rows if r['article'] in ('114796', '114795')] == [(article, 2)]
    customer = [r for r in module_rows(parts) if r['article'] in ('114796', '114795')]
    assert len(customer) == 1 and customer[0]['article'] == article
    assert customer[0]['installed'] == customer[0]['purchase'] and customer[0]['purchase'].startswith('2 ')
    assert all('installed_drawer_depth_mm' not in p for p in parts)


@pytest.mark.parametrize('depth,expected', [(510, 495.3), (400, 605.3)])
def test_installed_mitred_gola_lengths_in_purchasing(depth, expected):
    top={'topProfile': True, 'swing': 'left'}
    common={'height': 720, 'thickness': 18, 'sections': 1, 'front': top}
    main=dict(common, kitchenModel='base-corner', kitchenStandard=5, width=1050, depth=510,
              workshop={'cornerFinish': 'edge', 'blind': 71.5+depth+18+20, 'returnProjection': 18})
    mate=dict(common, kitchenModel='base-swing', width=600, depth=depth)
    def panel(group, spec, key, xyz, width, body_depth, rotation):
        return {'item_id': f'{group}:{key}', 'assistant_carcass': {'group_id': group, 'spec': spec},
                'module_type': 'blank', 'blank_axis': 'side' if key=='left' else 'horizontal',
                'width': width, 'depth': body_depth, 'height': 702 if key=='left' else 18,
                'x': xyz[0], 'z': xyz[1], 'rotation': rotation, 'elevation_mm': 118 if key=='left' else 100}
    parts=[panel('main', main, 'left', (9,326.5), 18, 510, 0), panel('main', main, 'bottom', (525,326.5), 1050,510,0),
           panel('arm', mate, 'left', (71.5+depth/2,1208.5),18,depth,270), panel('arm', mate, 'bottom',(71.5+depth/2,917.5),600,depth,270)]
    def cut_lengths():
        return [round(1000*r['qty'],3) for p in with_installed_drawer_depths(parts) for r in hardware_for(p)[0] if r['article']=='118124']
    assert cut_lengths()==[expected,662.8]
    for part in parts[2:]:
        part['z']+=100
    assert cut_lengths()==[round(expected-26.8,3),600]


def test_paired_corner_trim_counts_three_concealed_face_screws_once():
    spec={'kitchenModel':'base-corner','kitchenStandard':6,'width':1050,'height':720,'depth':510,'thickness':18,
          'workshop':{'cornerLayout':'handles','sink':True},'front':{'topProfile':True}}
    boards=[{'item_id':'corner:corner-strip-edge-'+key,'module_type':'blank','blank_axis':'side',
             'width':18,'height':688,'depth':50,'assistant_carcass':{'group_id':'corner','spec':spec}}
            for key in ('face','body','end')]
    rows=[row for board in boards for row in hardware_for(board)[0] if row['article']=='12867']
    assert [row['qty'] for row in rows]==[3]
