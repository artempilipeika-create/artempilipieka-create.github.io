import pytest
from pydantic import ValidationError

from backend.v2.assistant_model import KitchenHK, hk_top_article
from backend.v2.three_d_document import _panel_hardware


@pytest.mark.parametrize('width,height,code',[(600,300,'22K2301'),(800,400,'22K2501'),(900,460,'22K2701'),(1050,540,'22K2901')])
def test_hk_top_bom(width,height,code):
    spec={'kitchenModel':'wall-loft','front':{'swing':'left'},'height':height,
          'kitchenHK':{'choice':'auto','gramsM2':12600,'handleG':0}}
    panel={'item_id':'abc:door-left','assistant_carcass':{'spec':spec,'group_id':'abc'},
           'blank_axis':'front','module_type':'blank','width':width-3,'height':height-4}
    rows,warning=_panel_hardware(panel)
    assert warning is None
    assert [(row['article'],row['qty']) for row in rows]==[(code,2),('20S4201',2)]


def test_hk_top_weight_and_sku():
    assert hk_top_article(797,396,12600,250,400)=='22K2701'
    with pytest.raises(ValueError):
        hk_top_article(1100,580,31000,0,584)
    with pytest.raises(ValueError):
        hk_top_article(240,190,10300,0,194)
    with pytest.raises(ValidationError):
        KitchenHK(choice='22K2300',gramsM2=12600,handleG=0)
