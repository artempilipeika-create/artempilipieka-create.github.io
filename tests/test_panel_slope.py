from io import BytesIO

import pytest
from pypdf import PdfReader

from backend.v2.assistant_model import PanelOpening
from backend.v2.panel_a4 import render
from tests.test_manual_assembly import shelf_case


def test_slope_preserves_diagonal_and_signed_corner_on_saved_pdf():
    cut = dict(kind='slope', x=0, y=0, w=510, h=680, fromX=False, fromY=True, bands={'slope':1})
    panel = PanelOpening.model_validate(cut)
    assert panel.segment_lengths()=={'slope':850}
    assert panel.bounds(510,2082)==(0,1402,510,2082)
    with pytest.raises(ValueError):
        panel.bounds(509,2082)
    with pytest.raises(ValueError):
        PanelOpening.model_validate(dict(cut, x=1))
    with pytest.raises(ValueError):
        PanelOpening.model_validate(dict(cut, bands={'X0':1}))
    scene=shelf_case()
    scene['items'][0]['blank_cutouts']=[cut]
    pdf = render('Скос',scene,{},1,item_id='unit:left')
    face, detail=PdfReader(BytesIO(pdf)).pages
    assert 'Скос под углом' in detail.extract_text() and 'ПВХ 1 мм' in detail.extract_text()
    assert 'не сверлить' in face.extract_text()
