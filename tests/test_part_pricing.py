"""Synthetic, independent buyer tariffs and exact settled register totals."""
from decimal import Decimal
from io import BytesIO
from uuid import uuid4
from zipfile import ZipFile

from pypdf import PdfReader

from backend.v2.estimate_market import EstimateMarket
from backend.v2.wardrobe_estimate import Lines
from backend.v2.part_pricing import PanelAudit, costs, build
from tests.stage03.test_api import api, admin_user, settings, login
from tests.test_constructor_orders import create_client
from tests.test_wardrobe_estimate import panel, BOARD
from tests.test_estimate_details import rates
from backend.v2.wardrobe_estimate import calculate

ROOT='/api/v2/3d-estimates/part-register'
PRICE='/api/v2/account/material-prices'


def test_unknown_charges_do_not_turn_into_drilling_points():
    lines=Lines(market=EstimateMarket('BYN','BYN',{
        'service:pcs:drill:5:blind':dict(amount='1.25',unit='pcs',currency='BYN'),
        'service:pcs:manualOpening':dict(amount='9',unit='pcs',currency='BYN')},lambda _:None))
    lines.add('work','drill:5:blind','Глухое Ø5',4,'шт.')
    lines.add('work','manualOpening','Вырез',2,'шт.')
    lines.add('work','drilling-unverified:hinge','Неизвестный профиль',None,'шт.')
    q=lines.finish(0,'2026-12-11',overrides={'service:pcs:manualOpening':dict(
        amount='7',unit='pcs',currency='BYN')})
    assert q['total']==19 and q['missing']==1
    assert [r.get('price_edit',{}).get('source') for r in q['groups']['work']['rows']]==['account','project',None]


def test_positions_and_sums_do_not_depend_on_equal_names_or_table_order():
    scene=dict(items=[panel(),dict(panel(),item_id='second',x=1800)], deliveryCents=1200)
    quote=calculate(scene,20,'2026-12-11',rates(),audit=PanelAudit())
    result=build(scene,quote,{BOARD:'Тестовая плита'},{BOARD:dict(article='S1',grain='length')})
    assert result['assigned']+result['common']==result['total']==int(Decimal(str(quote['total']))*100)
    assert result['common']>=1200
    assert len({r['position'] for r in result['rows']})==2
    assert {r['id'] for r in result['rows']}=={'sample','second'}
    assert all(r['article']=='S1' and len(r['tapes'])==4 and r['finished']=='600 × 400 × 18'
               and r['cost']['cents']>0 for r in result['rows'])


def test_user_tariffs_and_authorized_register_documents(api, settings, admin_user):
    for code in ('drill:5:blind','drill:3.5:through','drill:z1:6:blind','manualOpening'):
        key='service:pcs:'+code
        entry=dict(key=key,name='Контрольный тариф '+code,unit='pcs',currency='BYN',amount='1.14')
        res=api.put(PRICE,json=entry)
        assert res.status_code==200,res.text
        assert res.json()['amount']=='1.14'
        assert api.put(PRICE,json={**entry,'unit':'m2'}).status_code==422
    assert api.put(PRICE,json={**entry,'key':'service:pcs:drill:missing'}).status_code==422
    assert api.get(PRICE+'?q=Контрольный').json()['total']==4
    scene=dict(items=[panel()],deliveryCents=1200)
    data=api.post(ROOT,json=scene)
    assert data.status_code==200,data.text
    report=data.json()
    assert report['excel'] and report['pdf'] and report['rows'][0]['position']=='M1-01'
    assert report['assigned']+report['common']==report['total']
    stamp=report['stamp']
    x=api.post(ROOT+'?output=xlsx&stamp='+stamp,json=scene)
    assert x.status_code==200,x.text
    with ZipFile(BytesIO(x.content)) as file:
        raw=file.read('xl/worksheets/sheet1.xml').decode()
        assert 'M1-01' in raw and 'Присадка по смете' in raw
    p=api.post(ROOT+'?output=pdf&stamp='+stamp,json=scene)
    assert p.status_code==200,p.text
    assert 'M1-01' in PdfReader(BytesIO(p.content)).pages[0].extract_text()
    assert api.post(ROOT+'?output=pdf&stamp='+stamp,json=dict(scene,deliveryCents=1300)).status_code==409
    assert api.post(ROOT+'?project_id='+str(uuid4())+'&version=1',json=scene).status_code==404
    _,email=create_client(settings,admin_user['user_id'])
    login(api,email)
    assert api.get(PRICE+'?q=Контрольный').json()['total']==0
    assert api.post(ROOT,json=scene).status_code==403
    assert api.post(ROOT+'?output=xlsx&stamp='+stamp,json=scene).status_code==403
