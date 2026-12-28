from io import BytesIO

import pytest
from pydantic import ValidationError
from pypdf import PdfReader

from backend.v2.assembly_distribution import preview,resolve
from backend.v2.production_drawing_pack import render
from backend.v2.three_d_api import FurnitureItem
from tests.test_assembly_workshop import gola_item
from tests.stage03.test_api import api, admin_user, settings, login
from tests.test_constructor_orders import create_client


def load(scene):
    return preview(scene,'pinned-gola')


def example():
    scene={'items':[gola_item()]}
    schedule=load(scene)
    shares=[dict(row=1,step=1,quantity=10),dict(row=1,step=3,quantity=7),dict(row=1,step=4,quantity=7),
            dict(row=14,step=1,quantity=.55)]
    scene['items'][0]['assembly_distribution']=dict(stamp=schedule['stamp'],shares=shares)
    return scene


def test_native_quantities_are_split_once_and_only_on_selected_steps():
    scene=example()
    data=render('Модуль',scene,{},version=4,edition=True,book='steps')
    pdf=PdfReader(BytesIO(data))
    pages=[page.extract_text() for page in pdf.pages]
    ledger,=[p for p in pages if 'Распределение крепежа по шагам' in p]
    assert 'Ш1 · 10 шт.' in ledger and 'Ш3 · 7 шт.' in ledger and '0,05 м' in ledger
    for step,amount in [(1,'10 шт.'),(3,'7 шт.'),(4,'7 шт.')]:
        page,=[p for p in pages if 'Шаг '+str(step)+' из' in p and 'Разнесённый вид' in p]
        assert 'Крепёж по назначению в проекте' in page
        assert 'Конфермат 7х50 мм,Zn' in page and amount in page
    assert 'На шаг ничего не назначено' in next(p for p in pages if 'Шаг 2 из' in p)
    assert 'Количество на весь модуль' not in ''.join(pages)
    printout=FurnitureItem.model_validate(scene['items'][0]).model_dump(mode='json',exclude_none=True)
    assert printout['assembly_distribution']==scene['items'][0]['assembly_distribution']
    for page in pdf.pages:
        for link in page.get('/Annots',[]):
            dest=link.get_object().get('/Dest')
            if dest:
                assert pdf.get_page_number(dest[0].get_object())>=0


def test_stale_and_excess_assignments_cannot_change_actual_schedule():
    scene=example()
    stamp=load(scene)['stamp']
    saved=scene['items'][0]['assembly_distribution']
    saved['stamp']='0'*64
    assert load(scene)['stale']
    data=render('Модуль',scene,{},version=4,edition=True,book='steps')
    text=''.join(page.extract_text() for page in PdfReader(BytesIO(data)).pages)
    assert 'Распределение устарело' in text and 'Крепёж по назначению в проекте' not in text
    saved['stamp']=stamp
    saved['shares'][0]['quantity']=11
    schedule=load(scene)
    assert schedule['stale'] and not schedule['shares']
    for change in [dict(quantity=.5),dict(step=55),dict(row=888),dict(quantity=0),dict(quantity=45),dict(row=14,quantity=.2345)]:
        with pytest.raises(ValueError):
            resolve(schedule,[dict(dict(row=1,step=1,quantity=2),**change)])
    saved['shares'].append(saved['shares'][0])
    with pytest.raises(ValidationError):
        FurnitureItem.model_validate(scene['items'][0])


def test_authorized_schedule_preview(api, settings, admin_user):
    url='/api/v2/3d-projects/assembly-distribution/preview?item_id=pinned-gola'
    scene={'items':[gola_item()]}
    response=api.post(url,json=scene)
    assert response.status_code==200,response.text
    result=response.json()
    assert result['rows'][0]['qty']=='24' and len(result['steps'])==4
    scene['items'][0]['assembly_distribution']=dict(stamp=result['stamp'],shares=[dict(row=1,step=1,quantity=3)])
    assert api.post(url,json=scene).json()['shares'][0]['quantity']==3
    _,email=create_client(settings,admin_user['user_id'])
    login(api,email)
    assert api.post(url,json=scene).status_code==403
