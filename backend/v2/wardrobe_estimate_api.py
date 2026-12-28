"""Personal selling terms and immutable, owner-scoped client estimate documents."""
from decimal import Decimal
from hashlib import sha256
from uuid import UUID, uuid4
from typing import Literal

from fastapi import Request, Response
from psycopg.types.json import Jsonb
from pydantic import Field

from .auth_api import StrictModel
from .db import transaction
from .estimate_market import EstimateMarket
from .localization import document_language, language
from .material_prices import load_prices, MaterialPriceValue
from .pricing_currency import Currency, RatesUnavailable, default_currency, rates_for
from .constructor_access import require_design
from .sales_album import image_bytes
from .security import error, identity, verified
from .wardrobe_estimate import calculate, design_worktops, customer_totals, project_prices, rates_for_catalogue
from .wardrobe_estimate_pdf import issued_price, render


class WorktopQuery(StrictModel):
    variant: UUID
    length: int = Field(ge=1, le=12000)
    width: int = Field(ge=200, le=1200)
    thickness: int = Field(ge=1, le=100)
    estimateCurrency: Currency | None = None
    materialPriceOverrides: dict[str, MaterialPriceValue] = Field(default_factory=dict, max_length=500)


class Terms(StrictModel):
    markup: Decimal = Field(ge=0,le=Decimal('999999.99'),decimal_places=2,allow_inf_nan=False)


class Issue(StrictModel):
    version: int = Field(ge=1)
    fingerprint: str = Field(pattern=r'^[0-9a-f]{64}$')
    preview_data_url: str | None = Field(default=None,max_length=11_000_000)


def can_price(user):
    if user['roles'] == {'client'}:
        return user.get('account_status') == 'active' and bool(user.get('email_verified_at'))
    return user.get('account_status') == 'active' and bool(user['roles'] & {'admin', 'manager'})


def markup(conn, user):
    row = conn.execute('SELECT markup_bp FROM mf_estimate_preferences WHERE user_id=%s',
                       (user['user_id'],)).fetchone()
    return Decimal(row['markup_bp'] if row else 0) / 100


def pricing_market(conn, user, scene):
    account = default_currency(user.get('currency'))
    currency = default_currency(scene.get('estimateCurrency') or account)
    return EstimateMarket(currency, account, load_prices(conn,user['user_id']), lambda currencies: rates_for(conn,currencies))


def calculate_for_user(conn, user, scene, *, market=None, include_module_breakdown=False, audit=None):
    from .personal_materials import with_rates
    if scene.get('estimateDecisions') and not set(user.get('roles', ())) & {'admin', 'manager'}:
        scene = {key: value for key, value in scene.items() if key != 'estimateDecisions'}
    market = market if market is not None else pricing_market(conn, user, scene)
    try:
        rates = with_rates(conn, user['user_id'], rates_for_catalogue(conn))
        return calculate(scene,markup(conn,user),rates=rates,market=market,
                         include_module_breakdown=include_module_breakdown, audit=audit)
    except RatesUnavailable:
        error(503,'EXCHANGE_RATES_UNAVAILABLE')


def issued_album_price(conn, project_id, version):
    row = conn.execute("""SELECT cost_date, amount, complete, pdf, selling_snapshot FROM mf_3d_estimates
        WHERE project_id=%s AND project_version=%s ORDER BY created_at DESC, estimate_id DESC LIMIT 1""",
        (project_id, version)).fetchone()
    if row:
        if row.get('selling_snapshot'):
            return row['selling_snapshot']['customer']
        return issued_price(row['pdf'], row['cost_date'].isoformat(), row['amount'], row['complete'])


def document_fingerprint(fingerprint, selected):
    selected = language(selected)
    if selected == 'ru':
        return fingerprint
    return sha256(f'{fingerprint}:{selected}'.encode()).hexdigest()


def save_offer(conn, project, quote, pdf, selected=None):
    customer = customer_totals(quote)
    money = {'currency':quote['currency'], 'fx':quote['fx']} if quote.get('fx') else {'currency':quote['currency']}
    snapshot = Jsonb({'name':project['name'], 'language':language(selected), 'base':quote['base'], 'markup':quote['markup'],
                      'customer':customer, 'project_prices':project_prices(customer), **money})
    return conn.execute('''INSERT INTO mf_3d_estimates
        (estimate_id,project_id,project_version,cost_date,fingerprint,amount,complete,pdf,selling_snapshot)
        VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)
        ON CONFLICT (project_id,project_version,fingerprint) DO UPDATE
        SET selling_snapshot=coalesce(mf_3d_estimates.selling_snapshot,excluded.selling_snapshot)
        RETURNING estimate_id''',
        (uuid4(),project['project_id'],project['version'],quote['date'],document_fingerprint(quote['fingerprint'], selected),
         quote['total'],quote['complete'],pdf,snapshot)).fetchone()


def register(api, settings, own):
    from .three_d_api import Scene

    def owner(conn,request,*,preferences_only=False):
        user=identity(conn,request)
        if not can_price(user):
            error(403,'MANAGER_ESTIMATE_REQUIRED')
        if not (preferences_only and user['roles'] == {'client'}):
            require_design(conn,user)
        return user

    @api.get('/account/estimate-settings')
    def get_terms(request:Request):
        with transaction(settings) as conn:
            return {'markup':float(markup(conn,owner(conn,request,preferences_only=True)))}

    @api.put('/account/estimate-settings')
    def set_terms(body:Terms,request:Request):
        with transaction(settings) as conn:
            user=owner(conn,request,preferences_only=True)
            conn.execute('''INSERT INTO mf_estimate_preferences(user_id,markup_bp) VALUES (%s,%s)
                ON CONFLICT (user_id) DO UPDATE SET markup_bp=EXCLUDED.markup_bp''',(user['user_id'],int(body.markup*100)))
            return {'markup':float(body.markup)}

    @api.post('/3d-estimates/worktop-options')
    def worktop_options(body:WorktopQuery,request:Request):
        with transaction(settings) as conn:
            user=owner(conn,request)
            if not set(user['roles']) & {'admin', 'manager'}:
                error(403,'MANAGER_ESTIMATE_REQUIRED')
            query=body.model_dump(mode='json')
            try:
                return design_worktops(rates_for_catalogue(conn)[0], query, pricing_market(conn,user,query))
            except RatesUnavailable:
                error(503,'EXCHANGE_RATES_UNAVAILABLE')

    @api.post('/3d-estimates/part-register')
    def part_register(body:Scene, request:Request, project_id:UUID|None=None, version:int|None=None,
                      output:Literal['screen','xlsx','pdf']='screen', stamp:str=''):
        from . import catalogue, part_pricing
        from .constructor_access import can_export_excel, can_export_assembly
        from .production_drawing_pack import drawing_materials
        from .project_sales import load_sales
        scene = body.model_dump(mode='json',exclude_none=True)
        with transaction(settings) as conn:
            user=owner(conn,request)
            if not set(user['roles']) & {'admin','manager'}:
                error(403,'MANAGER_ESTIMATE_REQUIRED')
            excel, printing = can_export_excel(conn,user), can_export_assembly(conn,user)
            if output=='xlsx' and not excel:
                error(403,'EXCEL_EXPORT_ACCESS_REQUIRED')
            if output=='pdf' and not printing:
                error(403,'ASSEMBLY_PDF_ACCESS_REQUIRED')
            numbers=None
            if project_id:
                project=own(conn,user,project_id)
                if project['version']!=version:
                    error(409,'REVISION_CONFLICT')
                numbers=load_sales(conn,project_id)['module_numbers'] or None
            audit=part_pricing.PanelAudit()
            # Use identical defaults and price precedence to the preview endpoint.
            quote=calculate_for_user(conn,user,body.model_dump(mode='json'),audit=audit)
            labels,stocks=drawing_materials(conn,scene,catalogue.active(conn),uid=user['user_id'])
        try:
            report=part_pricing.build(scene,quote,labels,stocks,numbers,audit)
        except ValueError:
            error(422,'REGISTER_GEOMETRY_INCOMPLETE')
        if output=='screen':
            return {**report,'excel':excel,'pdf':printing}
        if stamp!=report['stamp']:
            error(409,'REVISION_CONFLICT')
        with document_language(user.get('language')):
            if output=='xlsx':
                content=part_pricing.spreadsheet(report)
                mime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            else:
                content=part_pricing.pdf(report)
                mime='application/pdf'
        return Response(content,media_type=mime,headers={'Cache-Control':'private, no-store',
            'Content-Disposition':'attachment; filename=Martin_Forest_Register.'+output})

    @api.post('/3d-estimates/preview')
    def preview(body:Scene,request:Request):
        with transaction(settings) as conn:
            user=owner(conn,request)
            audit=[] if set(user['roles']) & {'admin','manager'} else None
            quote=calculate_for_user(conn,user,body.model_dump(mode='json'),audit=audit)
        return {**quote, **({'bazisParts':audit} if audit else {}), 'account_currency':default_currency(user.get('currency')),
                'project_prices':project_prices(customer_totals(quote))}

    @api.post('/3d-estimates/client-preview')
    def client_preview(body:Scene,request:Request):
        with transaction(settings) as conn:
            quote=calculate_for_user(conn,owner(conn,request),body.model_dump(mode='json'))
        price=project_prices(customer_totals(quote))
        return {'total':price['with_hardware'], 'complete':price['complete'],
                **({'referenceCount':quote['referenceCount']} if quote.get('referenceCount') else {}),
                **{key:price[key] for key in ('currency','fx') if key in price}}

    @api.get('/3d-projects/{project_id}/prices')
    def saved_prices(project_id:UUID,version:int,request:Request):
        with transaction(settings) as conn:
            user=owner(conn,request)
            project=own(conn,user,project_id)
            if project['version']!=version:
                error(409,'PROJECT_3D_VERSION_CONFLICT')
            issued=issued_album_price(conn,project_id,version)
            if issued is not None:
                return project_prices(issued)
            quote=calculate_for_user(conn,user,project['scene'])
        return project_prices(customer_totals(quote))

    @api.post('/3d-projects/{project_id}/estimates',status_code=201)
    def issue(project_id:UUID,body:Issue,request:Request):
        with transaction(settings) as conn:
            user=owner(conn,request)
            row=own(conn,user,project_id,True)
            if row['version']!=body.version:
                error(409,'PROJECT_3D_VERSION_CONFLICT')
            if not row['scene'].get('items'):
                error(422,'ESTIMATE_EMPTY')
            quote=calculate_for_user(conn,user,row['scene'])
            if quote['fingerprint']!=body.fingerprint:
                error(409,'ESTIMATE_CHANGED')
            result=conn.execute('''SELECT estimate_id FROM mf_3d_estimates
                WHERE project_id=%s AND project_version=%s AND fingerprint=%s''',
                (project_id,body.version,document_fingerprint(body.fingerprint,user.get('language')))).fetchone()
            if result:
                return result
            try:
                image=image_bytes(body.preview_data_url)
            except ValueError:
                error(422,'INVALID_3D_PREVIEW')
            with document_language(user.get('language')):
                data = render(row['name'],row['scene'],quote,image)
            return save_offer(conn, row, quote, data, user.get('language'))

    @api.get('/3d-projects/{project_id}/estimates')
    def previous(project_id:UUID,request:Request):
        with transaction(settings) as conn:
            own(conn,owner(conn,request),project_id)
            return {'items':conn.execute('''SELECT estimate_id,project_version,cost_date,amount,complete,
                selling_snapshot->'project_prices' AS project_prices
                FROM mf_3d_estimates WHERE project_id=%s ORDER BY created_at DESC''',(project_id,)).fetchall()}

    @api.get('/admin/partner-estimates')
    def partner_estimates(request:Request):
        with transaction(settings) as conn:
            user=identity(conn,request)
            if user['roles'] != {'admin'}:
                error(403,'PERMISSION_DENIED')
            verified(user)
            return {'items':conn.execute('''SELECT u.email, e.project_version, e.created_at, e.complete,
                e.selling_snapshot->>'name' AS name, e.selling_snapshot->'base' AS base,
                e.selling_snapshot->'markup' AS markup, e.selling_snapshot->'project_prices' AS project_prices
                FROM mf_3d_estimates e JOIN mf_3d_projects p USING(project_id)
                JOIN mf_users u ON p.owner_user_id=u.user_id
                JOIN mf_user_roles r ON r.user_id=u.user_id AND r.role='client'
                WHERE e.selling_snapshot IS NOT NULL
                ORDER BY e.created_at DESC, e.estimate_id DESC LIMIT 100''').fetchall()}

    @api.get('/3d-projects/{project_id}/estimates/{estimate_id}.pdf')
    def download(project_id:UUID,estimate_id:UUID,request:Request):
        with transaction(settings) as conn:
            own(conn,owner(conn,request),project_id)
            row=conn.execute('SELECT cost_date,pdf FROM mf_3d_estimates WHERE project_id=%s AND estimate_id=%s',
                             (project_id,estimate_id)).fetchone()
            if not row:
                error(404,'ESTIMATE_NOT_FOUND')
            return Response(bytes(row['pdf']),media_type='application/pdf',
                headers={'Content-Disposition':f'attachment; filename="Martin_Forest_{row["cost_date"]}_{str(estimate_id)[:8]}.pdf"',
                         'Cache-Control':'private, no-store'})
