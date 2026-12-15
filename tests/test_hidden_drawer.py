from copy import deepcopy

import pytest
from pydantic import ValidationError

from backend.v2.assistant_model import HiddenDrawer, metal_drawer_kit
from backend.v2.three_d_document import hardware_for


def test_hidden_drawer_selection_is_a_single_inner_system():
    for invalid in [dict(behind=2, system='legrabox-inner-m'), dict(behind=False, system='aq-inner-88'),
                    dict(behind=0, system='legrabox-m'), dict(behind=1, system='aq-88')]:
        with pytest.raises(ValidationError):
            HiddenDrawer.model_validate(invalid)
    for i, key in enumerate(('legrabox-inner-m', 'legrabox-inner-c')):
        HiddenDrawer(behind=i, system=key)
        for depth in (330, 380, 420, 470, 520, 570, 670):
            kit=metal_drawer_kit(key, depth, 300)
            assert kit and kit['hardware'][0]['article'].startswith(('750.', '753.'))
            assert any(r.get('cutDeduction')==126 for r in kit['hardware'])


def test_internal_linebox_dimensions_and_bom_use_fragment_colour():
    board=dict(item_id='unit:drawer-0-2-bottom',module_type='blank',blank_axis='horizontal',
               width=489,height=16,depth=440,blank_thickness_mm=16,
               assistant_carcass=dict(group_id='unit',spec=dict(thickness=18,width=600)))
    for height in (88,203):
        for suffix, panel, rail in [('', '12.0081','12.0083'),('-graphite','12.0077','12.0079')]:
            key=f'aq-inner-{height}'+suffix
            for length in range(300,551,50):
                kit=metal_drawer_kit(key,length+23,300)
                assert kit['length']==length and kit['boards']['bottom']['d']==length-10
                assert kit['boards']['rear']['h']==height-20
                previous=metal_drawer_kit(key,length+22,300)
                assert not previous or previous['length']==length-50
            it=deepcopy(board)
            it['drawer_kit']=dict(system=key,depth=510,height=143 if height==88 else 232)
            rows,_=hardware_for(it)
            parts={r['article']:r for r in rows if r.get('article')}
            assert '520.5 мм' in parts[panel]['name']
            assert (rail in parts)==(height==203)
            if height==203:
                assert '508 мм' in parts[rail]['name']
