"""Integration boundaries for adhesive, edge length and the retail service schedule."""
from decimal import Decimal
from io import BytesIO

import pytest
from pypdf import PdfReader

from backend.v2 import edging, project_cut_details, wardrobe_estimate
from backend.v2.calculation_engine import calculate
from backend.v2.db import transaction
from backend.v2.wardrobe_estimate_pdf import render
from tests.stage03.test_api import admin_user, api, post, publish, settings
from tests.stage04.test_api import calc, configure, item, request_detail, revision
from tests.stage04.test_engine import fixture, detail
from tests.test_kitchen_estimate import cabinet, quote
from tests.test_wardrobe_estimate import panel


def work(q):
    return {r['key']: r for r in q['groups']['work']['rows'] if r['key'].startswith('edge')}


def piece(length=1000, width=50, sides='1000', glue='eva', thickness=18, ident='sample'):
    return dict(panel(),item_id=ident,blank_length_mm=length,blank_width_mm=width,blank_edge_code=sides,
                blank_thickness_mm=thickness,edging={'mode':'standard','adhesive':glue})


@pytest.mark.parametrize('length,width,code,glue,t,key,metres,rate,amount',[
    (1000,50,'1000','eva',18,'edgeComplex',1,7.82,7.82),
    (1000,50,'1100','pur',18,'edgeComplexPur',2,7.82,15.64),
    (1000,50,'1111','pur',18,'edgeComplexPur',2.1,7.82,16.42),
    (1000,50,'0010','eva',18,'edgeComplex',.05,7.82,.39),
    (59,1000,'0001','eva',18,'edgeComplex',1,7.82,7.82),
    (59.99,1000,'0010','pur',36,'edgeComplexThickPur',1,15.61,15.61),
    (60,1000,'0010','pur',18,'edgeNormalPur',1,2.71,2.71),
    (1000,60,'1000','eva',18,'edgeNormal',1,2.24,2.24),
    (1000,60,'1000','eva',36,'edgeThick',1,3.92,3.92),
    (1000,60,'1000','pur',36,'edgeThickPur',1,5.21,5.21),
])
def test_finished_piece(length,width,code,glue,t,key,metres,rate,amount):
    q=wardrobe_estimate.calculate({'items':[piece(length,width,code,glue,t)]})
    rows=work(q)
    assert list(rows)==[key]
    assert (rows[key]['qty'],rows[key]['unitPrice'],rows[key]['amount'])==(metres,rate,amount)
    assert glue.upper() in rows[key]['name']


def test_mixed_adhesives_separate_work_not_tape_and_pdf():
    a=piece(width=120)
    b=piece(width=120,glue='pur',ident='b')
    scene={'items':[a,b,piece(sides='0000',ident='c')]}
    q=wardrobe_estimate.calculate(scene)
    assert {k:r['amount'] for k,r in work(q).items()}=={'edgeNormal':2.24,'edgeNormalPur':2.71}
    assert [r['qty'] for r in q['groups']['materials']['rows'] if r['key'].startswith('edge:')]==[2]
    pdf=PdfReader(BytesIO(render('Проверка',scene,q)))
    text=' '.join(p.extract_text() for p in pdf.pages)
    assert 'EVA' in text and 'PUR' in text
    del a['edging']
    assert work(wardrobe_estimate.calculate({'items':[a]}))['edgeNormal']['amount']==2.24


def test_native_kitchen_includes_panels_and_shared_countertop():
    base=cabinet()
    eva=quote(dict(base,edging={'mode':'standard','adhesive':'eva'}))
    pur=quote(dict(base,edging={'mode':'standard','adhesive':'pur'}))
    assert work(pur)['edgeNormalPur']['qty']==work(eva)['edgeNormal']['qty']>0
    assert work(pur)['edgePostformingPur']['baseUnit']==7.22
    assert all(r['name'].endswith('PUR') for r in work(pur).values())
    assert eva['groups']['materials']['total']==pur['groups']['materials']['total']
    assert pur['total']>eva['total']
    assert sum(Decimal(str(m['total'])) for m in pur['modules'])==Decimal(str(pur['total']))


@pytest.mark.parametrize('width,basis,tape,op,amount',[
    ('59','finished','23','edge_complex_pur','33.13'),
    ('59','blank','23','edge_normal_pur','11.52'),
    ('59','finished','43','edge_complex_thick_pur','66.12'),
    ('60','finished','43','edge_thick_pur','22.09'),
])
def test_cut_uses_finished_geometry_and_qty_not_purchase_allowance(width,basis,tape,op,amount):
    x,e=fixture()
    x['revision']['commercial_cut']=True
    x['production_profile']['policies']['edge_consumption']=None
    edging.apply_defaults(x['tariffs'],edging.SEED_BOOK)
    e.update(width=tape,thickness='1')
    d=detail(x)
    d.update(length='1000',width=width,qty=2,edge_adhesive='pur',size_basis=basis,
             edges={side:{'edge':e,'supply_source':'company'} for side in ('L1','L2','W1','W2')})
    out=calculate(x)
    assert [(l['operation'],l['gross']) for l in out['lines'] if l['operation'] in edging.EDGE_OPERATIONS]==[(op,amount)]
    assert Decimal(next(s['billable_metres'] for s in out['price_snapshots'] if s['kind']=='edge'))>=5


def test_cut_preview_seal_and_versioned_admin_prices(api,settings,admin_user):
    _,release=publish(api)
    board=item(api,release,'621 PE')
    order=post(api,'/orders',{'business_name':'Проверка тарифов','preparation_mode':'self_prepared','commercial_cut':True},status=201)
    configure(api,order,release,board)
    d=request_detail(board,length='1000',width='59',edge_adhesive='pur',edges={'L1':{'selection_mode':'auto'}})
    def preview():
        return post(api,'/commercial-cut/estimate',{'catalogue_release_id':release,'details':[d]})['edging']
    assert Decimal(preview()[0]['amount'])==Decimal('7.82')
    d['width']='60'
    assert Decimal(preview()[0]['amount'])==Decimal('2.71')
    sealed=revision(api,order,release,[d])
    calculation=calc(api,order,sealed)
    assert [r['gross'] for r in calculation['lines'] if r['operation']=='edge_normal_pur']==['2.71']
    url='/api/v2/financial/edging'
    old=api.get(url).json()
    body={**old['rates'],'expected_version':old['version'],'edge_normal_pur':'2.99'}
    assert api.put(url,json={**body,'edge_normal_pur':'1.00'}).status_code==422
    saved=api.put(url,json=body)
    assert saved.status_code==200,saved.text
    assert api.put(url,json=body).status_code==412
    assert Decimal(preview()[0]['rate'])==Decimal('2.99')
    with transaction(settings) as conn:
        rates=wardrobe_estimate.rates_for_catalogue(conn,release)
        raw=conn.execute('SELECT result FROM mf_calculations WHERE calculation_id=%s',(calculation['calculation_id'],)).fetchone()
        assert raw['result']['lines']==calculation['lines']
        assert len(edging.current_rates(conn))==10
        p=dict(panel(),body_variant_id=board['variant_id'],edging={'mode':'standard','adhesive':'pur'})
        transferred,_=project_cut_details.build(conn,{'scene':{'items':[p]}},release)
        assert transferred[0]['edge_adhesive']=='pur'
    assert work(wardrobe_estimate.calculate({'items':[p]},rates=rates))['edgeNormalPur']['baseUnit']==2.99
    assert work(wardrobe_estimate.calculate({'items':[p]}))['edgeNormalPur']['baseUnit']==2.71
