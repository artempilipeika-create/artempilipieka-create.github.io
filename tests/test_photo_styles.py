"""Isolated image QA. Never calls a rendering provider."""
from base64 import b64encode
from io import BytesIO
from uuid import uuid4

from PIL import Image, ImageDraw, ImageEnhance
import pytest

from backend.v2 import sales_render, sales_render_store
from backend.v2.photo_direction import direction, STYLES
from backend.v2.render_compare import inspect
from backend.v2.three_d_api import SalesPhotoRender


def frame(shift=0, omit=False):
    image=Image.new('RGB',(1152,810),'#d8d1c5')
    pen=ImageDraw.Draw(image)
    pen.rectangle((95,60,1060,730),fill='#f8f6ea',outline='#3b3630',width=8)
    for x in (330,580,825):
        pen.line((x+shift,60,x+shift,730),fill='#6b7064',width=6)
    for y in (219,388,557):
        if not (omit and y==388):
            pen.line((95,y,1060,y),fill='#5d5950',width=6)
    return image


def encoded(im):
    stream=BytesIO()
    im.save(stream,'JPEG',quality=97)
    return 'data:image/jpeg;base64,'+b64encode(stream.getvalue()).decode()


def test_reference_keeps_geometry_when_light_changes():
    base=frame()
    assert inspect(base,ImageEnhance.Brightness(base).enhance(.7))['state']=='aligned'
    assert 'vertical' in inspect(base,frame(87))['axes']
    assert 'horizontal' in inspect(base,frame(omit=True))['axes']
    assert inspect(base,Image.new('RGB',base.size))['state']=='review'
    white=Image.new('RGB',(400,400))
    assert inspect(white,white)['state']=='insufficient'


def test_one_receipt_caches_exact_selected_view_and_warning(tmp_path):
    pid=uuid4()
    scene={'items':[{'width':600}]}
    calls=[]
    def render():
        calls.append(True)
        return encoded(frame(omit=True))
    first=sales_render_store.for_scene(tmp_path,'owner',pid,uuid4(),1,scene,encoded(frame()),render,'premium')
    assert first['state']=='ready' and first['geometry_check']['state']=='review'
    assert first['reference_data_url'].startswith('data:image/jpeg;base64,')
    result=sales_render_store.for_scene(tmp_path,'owner',pid,uuid4(),1,scene,encoded(frame(35)),render,'evening')
    assert result==first and len(calls)==1
    assert sales_render_store.current(tmp_path,'other',pid,scene,1) is None


@pytest.mark.parametrize('style',STYLES)
def test_four_distinct_styles_use_existing_product(style):
    request=SalesPhotoRender(version=2,request_id=uuid4(),preview_data_url=encoded(frame()),
                             render_style=style,paid_confirmed=True)
    assert request.render_style==style
    scene={'items':[{'module_type':'base_cabinet','width':600}],
           'displaySettings':{'materialAppearance':{'board':{'rotation':90}}}}
    prompt=sales_render.kitchen_prompt(scene,{'board':'BYSPAN 605 SM'},style)
    assert 'BYSPAN 605 SM' in prompt and '"rotation":90' in prompt
    assert 'never merge separate fronts' in prompt and 'per-panel grain direction' in prompt
    assert ('Blue hour' in prompt)==(style=='evening')
    assert ('Editorial architectural' in prompt)==(style=='premium')
    assert ('coffee maker' in prompt)==(style=='lived_in')
    assert 'use indirect ambient illumination only' in prompt or style!='evening'


@pytest.mark.parametrize('name,term',[('Комод','ceramic vase'),('Прихожая','shoes'),('Шкаф','jackets')])
def test_props_depend_on_subject(name,term):
    scene={'items':[{'name':name,'module_type':'wardrobe'}]}
    assert term in direction(scene,'lived_in','wardrobe')
    assert term not in direction(scene,'catalog','wardrobe')
