"""Order-scoped cutting spreadsheets, published material prices and private OBLX."""
from datetime import datetime, timezone
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Query, Request, Response
from pydantic import Field

from . import catalogue, edging, financial_profiles, wardrobe_estimate
from .auth_api import StrictModel
from .calculation_engine import calculate
from .calculation_math import plain
from .calculation_models import Detail
from .calculation_service import calculation_inputs, get as get_calculation
from .catalogue_model import matches
from .commercial_dimensions import dimensions
from .commercial_native import render as render_oblx
from .commercial_pricing import material_prices, published_prices, saved_board_price, saved_boards
from .constructor_access import can_export_excel, require_commercial_cut
from .constructor_cutlist import HEADERS, render_columns, render_groups
from .constructor_order_api import archive_access
from .db import transaction
from .domain_api import require
from .order_revisions import get as get_revision, normalize
from .security import error, identity

COLUMNS=('position','length','width','qty','X1','X2','Y1','Y2','note')
COLUMN_NAMES={**dict(zip(COLUMNS,HEADERS)), 'material':'Материал', 'name':'Наименование'}
CUT_COLUMNS=Literal['position','material','name','length','width','qty','X1','X2','Y1','Y2','note']
XLSX='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'


class Estimate(StrictModel):
    order_id: str | None = Field(default=None, max_length=80)
    catalogue_release_id: UUID
    details: list[Detail] = Field(min_length=1, max_length=1000)


def workbook(name, details, columns=()):
    grouped={}
    if not details:
        raise ValueError('CUT_EXPORT_DETAILS_INVALID')
    for d in details:
        material=d['material']
        if not material or not d['qty'] or any(e['state']!='confirmed' for e in d['edges'].values()):
            raise ValueError('CUT_EXPORT_DETAILS_INVALID')
        material_name=f"{material['name']} - {material['thickness']}мм"
        (length,width),_=dimensions(d)
        x1,x2,y1,y2=[mark if d['edges'].get(side,{}).get('edge') else None
                     for side,mark in zip(('L1','L2','W1','W2'),'xxyy')]
        note=' · '.join(filter(None,(d.get('comments',''),edging.cut_note(d))))
        if d['route']=='glued_18_18':
            note=' · '.join(filter(None,(note,'Склейка 18+18')))
        material_key=(material.get('variant_id') or d.get('customer_material_key') or material_name,d['supply_source'])
        rows=grouped.setdefault(material_key,(material_name,[]))[1]
        rows.append({'position':len(rows)+1,'length':length,'width':width,'qty':d['qty'], 'X1':x1,'X2':x2,'Y1':y1,'Y2':y2,
                     'material':material_name,'name':d.get('name',''),'note':note})
    if columns:
        return render_columns(tuple(COLUMN_NAMES[k] for k in columns),
                              [tuple(row[k] for k in columns) for _,rows in grouped.values() for row in rows])
    return render_groups(name,[(label,[[row[k] for k in COLUMNS] for row in rows]) for label,rows in grouped.values()])


def router(settings):
    api=APIRouter(prefix='/api/v2')

    @api.post('/commercial-cut/estimate')
    def estimate(body:Estimate,request:Request):
        with transaction(settings) as conn:
            user=identity(conn,request);require_commercial_cut(conn,user)
            if body.order_id:
                require(conn,user,'calculations.create',order_id=body.order_id)
                require(conn,user,'orders.prices.read',order_id=body.order_id)
                order=conn.execute('SELECT * FROM mf_orders WHERE order_id=%s',(body.order_id,)).fetchone()
                if not order or not order['commercial_cut']: error(404,'COMMERCIAL_CUT_ORDER_REQUIRED')
                if order['workflow_status']!='draft': error(409,'DRAFT_REQUIRED')
            else:
                require(conn,user,'orders.draft.write')
                order={'order_id':None,'owner_user_id':user['user_id']}
            release=body.catalogue_release_id
            if not conn.execute('SELECT 1 FROM mf_catalogue_release_seals WHERE release_id=%s',(release,)).fetchone():
                error(422,'SEALED_CATALOGUE_REQUIRED')
            if sum(d.qty for d in body.details)>10000: error(422,'DETAIL_IDENTITIES_OR_QUANTITY_LIMIT')
            details=[normalize(conn,release,d,commercial=True) for d in body.details]
            inputs=plain(calculation_inputs(conn,order,{'commercial_cut':True,'details':details},release))
        result=calculate(inputs)
        preview={key:result[key] for key in ('total','calculated_part','currency','completeness','reasons')}
        preview['edging']=[{'name':edging.title(line['operation']), 'metres':line['quantity'],
                            'rate':line['unit_price'], 'amount':line['gross']}
                           for line in result['lines'] if line['operation'] in edging.EDGE_OPERATIONS]
        return preview

    @api.get('/commercial-cut/materials')
    def price_list(request:Request,q:str=Query('',max_length=120),offset:int=Query(0,ge=0),limit:int=Query(40,ge=1,le=100)):
        with transaction(settings) as conn:
            user=identity(conn,request);require_commercial_cut(conn,user);require(conn,user,'catalogue.read')
            release=catalogue.active(conn)
            if not release: error(409,'CATALOGUE_NOT_PUBLISHED')
            _,prices=published_prices(conn,financial_profiles.current(conn),release,datetime.now(timezone.utc))
            rows=conn.execute("SELECT snapshot FROM mf_catalogue_items WHERE release_id=%s AND kind='material' ORDER BY item_id",
                              (release,)).fetchall()
        materials=[r['snapshot'] for r in rows if not q.strip() or matches(r['snapshot'],q)]
        materials.sort(key=lambda m:(m.get('manufacturer') or '',m.get('article') or '',m.get('name') or '',str(m['variant_id'])))
        boards=saved_boards(wardrobe_estimate.ratebook()[0])
        items=[]
        for material in materials[offset:offset+limit]:
            price=prices.get(str(material['variant_id'])) or saved_board_price(material,boards)
            items.append({**{key:material.get(key) for key in ('name','manufacturer','article','length','width','thickness')},
                          **material_prices(material,price)})
        return {'total':len(materials),'items':items}

    def xlsx(order_id,request,columns=()):
        with transaction(settings) as conn:
            user=identity(conn,request);require(conn,user,'orders.read',order_id=order_id)
            order=conn.execute('SELECT * FROM mf_orders WHERE order_id=%s',(order_id,)).fetchone()
            if not order or not order['commercial_cut']: error(404,'COMMERCIAL_CUT_ORDER_REQUIRED')
            if order['project_production_route']:
                if 'client' in user['roles'] and not can_export_excel(conn,user):
                    error(403,'EXCEL_EXPORT_ACCESS_REQUIRED')
            else:
                require_commercial_cut(conn,user)
            revision=get_revision(conn,order_id,order['active_revision_id'])
        try:
            data=workbook(order['business_name'],revision['content']['details'],columns)
        except (ValueError,ArithmeticError):
            error(422,'CUT_EXPORT_DETAILS_INVALID')
        return Response(data,media_type=XLSX,headers={'Content-Disposition':f'attachment; filename={order["display_number"]}.xlsx'})

    @api.get('/orders/{order_id}/commercial-cut.xlsx')
    def excel(order_id:str,request:Request,columns:list[CUT_COLUMNS]=Query(default=[],max_length=len(COLUMN_NAMES))):
        if len(set(columns))!=len(columns): error(422,'CUT_EXCEL_COLUMNS_UNIQUE')
        return xlsx(order_id,request,columns)

    @api.get('/calculations/{calculation_id}/commercial-cut.oblx')
    def cutting_file(calculation_id:UUID,request:Request):
        with transaction(settings) as conn:
            archive_access(conn,request)
            calculation=get_calculation(conn,calculation_id)
            order=conn.execute('SELECT * FROM mf_orders WHERE order_id=%s',(calculation['order_id'],)).fetchone()
            if not order or not order['commercial_cut']: error(404,'COMMERCIAL_CUT_ORDER_REQUIRED')
            revision=get_revision(conn,order['order_id'],calculation['revision_id'])
        try:
            data=render_oblx(order,revision,calculation)
        except (ValueError,ArithmeticError):
            error(422,'CUT_EXPORT_DETAILS_INVALID')
        return Response(data,media_type='application/xml',headers={'Content-Disposition':f'attachment; filename={order["display_number"]}.oblx'})

    return api
