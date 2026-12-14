from decimal import Decimal
from backend.v2.assistant_model import HANGERS, hanger_article
from backend.v2.three_d_document import hardware_for
from backend.v2.wardrobe_estimate import ratebook

def rows(code, groove=None, key='top'):
    spec = dict(kitchenModel='wall-swing', kitchenStandard=2, width=600, depth=317,
                height=720, thickness=18, back=True, front={}, surround={'upper':{'height':300}})
    if code:
        spec['hanger']=code
    if groove is not None:
        spec['backMount']=dict(kind='groove',layout='sides',width=4,depth=5,offset=groove)
    item=dict(item_id='test:'+key, module_type='blank', blank_axis='horizontal', width=564, height=18,
              depth=317, assistant_carcass=dict(group_id='test',spec=spec))
    return {r['article']:r['qty'] for r in hardware_for(item)[0] if r.get('article')}

def test_new_and_existing_kitchens_have_single_hanger_and_correct_pack():
    assert rows(None)['13198']==2
    for offset,code in [(None,'123813'),(18,'63467'),(8.5,'123813')]:
        new=rows('auto',offset)
        assert '13198' not in new and new[code]==1 and new['123728']==2
        assert rows('auto',offset,'mezz-top')[code]==1
        assert code not in rows('auto',offset,'bottom')
    assert rows('123814',18)['123814']==1
    assert rows('84457')['84457']==2
    for code in ('66754','105590','117919','116404'):
        assert '123728' not in rows(code,18)
    assert hanger_article({}) is None

def test_rates_match_retail_units():
    _,prices,_=ratebook()
    for k,item in HANGERS.items():
        if k=='106040':
            assert item['price'] is None
            continue
        assert prices[k]['price']==item['price']
        assert prices[k]['source']==item['source']
        assert prices[k]['pack']==item['pack']
    for code,total in [('123813','8.50'),('63467','12.12'),('117919','18.42'),('84457','0.83068')]:
        assert sum(Decimal(str(prices[k]['price']))*n/prices[k]['pack']
                   for k,n in rows(code,18).items() if k in HANGERS)==Decimal(total)
