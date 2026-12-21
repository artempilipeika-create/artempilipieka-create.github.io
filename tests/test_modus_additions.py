import base64
import io
from uuid import uuid4

from PIL import Image
import pytest
from pydantic import ValidationError

from backend.v2.sheet_import import BoardBatch, additions
from backend.v2.three_d_api import Scene
from tests.stage03.test_api import admin_user, api, post, publish, settings


def board(t, name='900 SWN'):
    return dict(bazis_id=700000+t, name='ЛДСП BYSPAN '+name, family='board', decor=name, manufacturer='BYSPAN',
                article=f'{name} ({t})', group=['ЛДСП','BYSPAN'], classes=['M1'], length=2800, width=2070, thickness=t, unit='m2')


def test_same_decor_other_thickness_new_no_price():
    snapshot=dict(currency='BYN',source_date='2026-12-01',cards=[board(10),board(16)])
    batch=BoardBatch(snapshot=snapshot)
    create, skip, _=additions(batch.snapshot.cards,[{**board(10),'bazis_id':123,'article':'900SWN 10','decor':'900SWN'}])
    assert [c.thickness for c in create]==[16] and skip==['900 SWN (10)']
    for card in [board(18), {**board(16),'amount':'10'}, {**board(16),'family':'MDF'}]:
        with pytest.raises(ValidationError):
            BoardBatch(snapshot={**snapshot,'cards':[card]})


def test_append_board_release_pins_catalogue_and_verifies_images(api,admin_user):
    _, previous=publish(api,namespace='test.'+uuid4().hex)
    assert api.get('/admin/sheets').status_code==200
    assert api.get('/api/v2/catalogue/boards').json()['active']==previous
    url='/catalogue/boards'
    card=board(10,'S'+uuid4().hex[:8].upper())
    card['bazis_id']=uuid4().int%1000000000+1000000
    data={'snapshot':dict(currency='BYN',source_date='2026-12-01',cards=[card])}
    old=api.get('/api/v2/catalogue/materials').json()['total']
    bid=str(card['bazis_id'])
    post(api,url,{**data,'images':{bid:'bad'}},status=422)
    raw=io.BytesIO()
    Image.new('RGB',(3,3)).save(raw,'PNG')
    data['images']={bid:base64.b64encode(raw.getvalue()).decode()}
    preview=post(api,url,data)
    assert preview['written']==0 and preview['release']==previous and preview['visual']==1
    post(api,url,{**data,'expected':str(uuid4())},status=409)
    done=post(api,url,{**data,'expected':previous})
    assert done['written']==1 and done['release']!=previous
    assert api.get('/api/v2/catalogue/materials').json()['total']==old+1
    found=api.get('/api/v2/catalogue/materials',params={'q':card['decor']}).json()['items'][0]
    assert api.get(found['visual']['texture_url']).content==raw.getvalue()
    assert post(api,url,data)['skip']==[card['article']]
    assert api.get('/api/v2/catalogue/materials',params={'release':previous}).json()['total']==old


def test_rts_and_trim_validation():
    kit=dict(pattern='01',finish='A25',seal='BK',rollers='R3+',closer='off',leaves=[[{'kind':'wood','mm':None}]]*2,
             returns={'left':'angle','bottom':'strip'},pulls=[None,dict(sku='RTS 02',side='right',height=1000,offset=100,color='A26')])
    it=dict(item_id='doors',module_type='modus_ms161',name='Test',width=1800,height=2400,depth=100,x=0,z=0,
            rotation=0,body_height=2400,base_height=0,base='plinth',layout='doors',drawers=0,shelves=[],
            handles='handleless',countertopEnabled=False,worktop_thickness=0,modus_ms161=kit)
    scene=dict(module_type='modus_ms161',width=1800,depth=100,height=2400,items=[it],rtsSchedule={'RTS 03 A26':2})
    assert Scene(**scene).items[0].modus_ms161.setback('bottom')==18
    with pytest.raises(ValidationError):
        Scene(**{**scene,'items':[{**it,'depth':80}]})
    kit['pulls'][1]['sku']='RTS 03'
    with pytest.raises(ValidationError):
        Scene(**scene)
