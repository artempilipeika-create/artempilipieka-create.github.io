"""Isolated Stage 2 API. Legacy frontend/router and public storage are never mounted."""
from contextlib import asynccontextmanager, suppress
import asyncio
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import PlainTextResponse, JSONResponse, HTMLResponse
from fastapi.exceptions import RequestValidationError
from .security import WebPolicy
from . import admin_mfa, auth_api, domain_api, catalogue_api, calculation_api, document_api, cabinet_ui, production_api, presentation_ui, attachment_api, three_d_api
import secrets
import os
from .config import Settings
from .db import connect, check_identity
from .daily_backup import run_worker as run_backup_worker
from .storage import VolumeStore
from . import assistant_api
from . import wardrobe_library, constructor_presets, personal_materials
from . import workshop_labels
from . import commercial_cut_api, constructor_order_api
from . import activity_api
from . import material_prices
from . import project_sales, project_quotes, project_sales_release
from .migrate import MIGRATIONS
import hashlib


def readiness(settings):
    with connect(settings) as conn:
        check_identity(conn, settings)
        applied = {r['version']:r['sha256'] for r in conn.execute('SELECT * FROM mf_schema_migrations')}
        expected = {p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in MIGRATIONS.glob('*.sql')}
        if applied != expected:
            raise ValueError('Migration version mismatch')


def create_app(settings=None, policy=None, *, dispatch_constructor_orders=False, backup_target=None):
    settings = settings or Settings.from_env()
    enabled = os.environ.get('MF_SECURITY_API','enabled') == 'enabled'
    policy = (policy or WebPolicy.from_env()) if enabled else None
    presentation_enabled = enabled and os.environ.get('MF_PRESENTATION_UI','disabled') == 'enabled'
    public_origin = policy.public_origin if presentation_enabled else ''

    @asynccontextmanager
    async def lifespan(app):
        readiness(settings)
        VolumeStore(settings.storage_root)
        worker = None
        notification_worker = None
        backup_worker = None
        activity_worker = asyncio.create_task(activity_api.maintain(settings)) if enabled else None
        b3d_worker = asyncio.create_task(b3d_station.maintain(settings)) if enabled and os.getenv('MF_B3D_STORAGE') == 's3' else None
        if enabled and dispatch_constructor_orders:
            from .b3d_notifications import run_worker as run_notifications
            from .constructor_dispatch import run_worker
            notification_worker = asyncio.create_task(run_notifications(settings, policy.public_origin or policy.origin))
            worker = asyncio.create_task(run_worker(settings, site_origin=policy.public_origin or policy.origin))
        if backup_target:
            backup_worker = asyncio.create_task(run_backup_worker(settings, backup_target))
        try:
            yield
        finally:
            tasks = [task for task in (worker, backup_worker, activity_worker, b3d_worker, notification_worker) if task]
            for task in tasks:
                task.cancel()
            for task in tasks:
                with suppress(asyncio.CancelledError):
                    await task

    app = FastAPI(title='Martin Forest staging foundation', docs_url=None, redoc_url=None,
                  openapi_url=None, lifespan=lifespan)
    app.state.policy = policy

    async def checked_request(request, call_next):
        if not enabled and request.url.path not in {'/health','/robots.txt'}:
            return JSONResponse({'detail':{'code':'STAGING_API_DISABLED'}},status_code=404)
        agent_request=request.url.path.startswith('/api/v2/agent/')
        if agent_request and os.environ.get('MF_STAGING_AGENT_API','disabled')!='enabled':
            return JSONResponse({'detail':{'code':'STAGING_AGENT_API_DISABLED'}},status_code=503)
        if agent_request:
            if request.headers.get('cookie') or request.headers.get('origin'):
                return JSONResponse({'detail':{'code':'AGENT_BROWSER_AUTH_DENIED'}},status_code=403)
            if request.method=='POST':
                if request.headers.get('content-type','').split(';')[0]!='application/json':
                    return JSONResponse({'detail':{'code':'JSON_REQUIRED'}},status_code=415)
                size=0;chunks=[]
                async for chunk in request.stream():
                    size+=len(chunk)
                    if size>5*1024*1024: return JSONResponse({'detail':{'code':'AGENT_BODY_LIMIT'}},status_code=413)
                    chunks.append(chunk)
                request._body=b''.join(chunks)
        if not agent_request and request.method in {'POST','PUT','PATCH','DELETE'} and request.url.path.startswith('/api/v2/'):
            if not policy.allows_origin(request.headers.get('origin')):
                return JSONResponse({'detail':{'code':'ORIGIN_DENIED'}},status_code=403)
            label_upload = request.method == 'POST' and request.url.path == workshop_labels.UPLOAD
            if request.method != 'DELETE' and not label_upload and request.headers.get('content-type','').split(';')[0] != 'application/json':
                return JSONResponse({'detail':{'code':'JSON_REQUIRED'}},status_code=415)
        body_limit = None
        if request.method=='POST':
            if request.url.path.startswith(workshop_labels.UPLOAD + '/'):
                # Up to 40 queued notes of 600 characters, including JSON escaping.
                body_limit = (160*1024 if request.url.path.endswith('/worklog') else 512, 'LABEL_BODY_LIMIT')
            if request.url.path=='/api/v2/activity/presence':
                body_limit = (512, 'ACTIVITY_BODY_LIMIT')
            elif request.url.path=='/api/v2/personal-materials':
                body_limit = (9*1024*1024, 'MATERIAL_IMAGE_INVALID')
            elif request.url.path.startswith('/api/v2/workshop-files/') and request.url.path.endswith('/measurements'):
                body_limit = (11*1024*1024, 'MEASUREMENT_BODY_LIMIT')
            elif request.url.path.startswith('/api/v2/orders/') and request.url.path.endswith('/attachments'):
                body_limit = (14*1024*1024, 'ATTACHMENT_SIZE_LIMIT')
            elif request.url.path.startswith('/api/v2/3d-proposals/'):
                body_limit = (16*1024, 'PROPOSAL_BODY_LIMIT')
        if request.method in {'POST', 'PUT', 'PATCH'} and request.url.path.startswith('/api/v2/3d-projects/'):
            parts = request.url.path.split('/')
            if parts[5:] == ['cover']:
                body_limit = (672*1024, 'PROJECT_COVER_LIMIT')
            if len(parts) >= 6 and parts[5] == 'sales':
                images = (request.method == 'POST' and parts[6:] == ['quotes'] or
                          request.method == 'PUT' and parts[6:7] == ['variants'])
                release = request.method == 'POST' and parts[6:] == ['releases']
                card_file = request.method == 'POST' and parts[6:] == ['attachments']
                body_limit = ((25 if images else 10 if release else 11 if card_file else 1)*1024*1024, 'SALES_BODY_LIMIT')
        if body_limit:
            maximum, code = body_limit
            size=0; chunks=[]
            async for chunk in request.stream():
                size+=len(chunk)
                if size>maximum: return JSONResponse({'detail':{'code':code}},status_code=413)
                chunks.append(chunk)
            request._body=b''.join(chunks)
        return await call_next(request)

    @app.middleware('http')
    async def staging_headers(request, call_next):
        response = await checked_request(request, call_next)
        event = getattr(request.state, 'visit_event', None)
        if event and response.status_code < 400:
            await asyncio.to_thread(activity_api.write_note, settings, event)
        if not (request.method in {'GET', 'HEAD'}
                and presentation_ui.is_public_host(request, public_origin)
                and (request.url.path in presentation_ui.PAGES
                     or request.url.path in {'/robots.txt', presentation_ui.SITEMAP_PATH})
                and 200 <= response.status_code < 400):
            response.headers['X-Robots-Tag'] = 'noindex, nofollow, noarchive'
        if not (request.method == 'GET' and response.status_code == 200 and
                (getattr(request.state, 'versioned_planner_asset', False) or
                 request.url.path in {'/ui/languages/en.json', '/ui/languages/lt.json', '/ui/languages/pl.json'})):
            response.headers['Cache-Control'] = 'no-store'
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['Referrer-Policy'] = 'no-referrer'
        response.headers['X-Frame-Options'] = 'DENY'
        # Railway terminates TLS before forwarding the request. Match the configured
        # HTTPS hosts without trusting client-supplied forwarding headers.
        if enabled and any(presentation_ui.is_public_host(request, origin)
                           for origin in (policy.origin, policy.public_origin)):
            response.headers['Strict-Transport-Security'] = 'max-age=31536000'
        return response

    @app.api_route('/robots.txt', methods=['GET', 'HEAD'], response_class=PlainTextResponse)
    def robots(request: Request):
        if presentation_ui.is_public_host(request, public_origin):
            return f'User-agent: *\nDisallow: /api/\nSitemap: {public_origin}{presentation_ui.SITEMAP_PATH}\n'
        return 'User-agent: *\nDisallow: /\n'

    @app.get('/health')
    def health():
        try:
            readiness(settings)
        except Exception:
            raise HTTPException(503, 'Staging database is not ready') from None
        return {'ok': True, 'environment': 'staging', 'stage': '6', 'agent_transport': 'disabled',
                'staging_agent_api':os.environ.get('MF_STAGING_AGENT_API','disabled'),'native_execution':'calibration_required'}

    if not enabled:
        return app

    @app.exception_handler(RequestValidationError)
    async def validation_error(request, exc):
        # FastAPI's default error echoes submitted fields, including passwords/tokens.
        detail={'code':'VALIDATION_ERROR'}
        if request.url.path.startswith('/api/v2/3d-projects'):
            from .project_validation import project_validation_issues
            detail['issues']=project_validation_issues(exc.errors())
            import logging
            logging.getLogger(__name__).warning('Project validation rejected: %s', detail['issues'])
        return JSONResponse({'detail':detail},status_code=422)

    @app.get('/verify-email',response_class=HTMLResponse)
    def verification_page(request: Request):
        from .localization import LANGUAGE_COOKIE, language
        nonce = secrets.token_urlsafe(24)
        selected = language(request.query_params.get('lang') or request.cookies.get(LANGUAGE_COOKIE))
        html = """<!doctype html><html lang="ru" data-mf-preferred-language="PREFERRED_LANGUAGE"><head>
        <meta charset="utf-8"><meta name="robots" content="noindex">
        <meta name="referrer" content="no-referrer"><title>Подтверждение email — Martin Forest</title>
        <script defer nonce="NONCE" src="/ui/i18n.js?v=20261210"></script></head><body>
        <h1>Подтверждение email</h1><p id="state">Проверяем ссылку…</p><p><a id="login" href="/login" hidden>Войти в кабинет</a></p>
        <script nonce="NONCE">const token=new URLSearchParams(location.hash.slice(1)).get('token');
        history.replaceState(null,'','/verify-email');
        (async()=>{const state=document.getElementById('state'),login=document.getElementById('login');
          if(!token){state.textContent='Ссылка недействительна. Запросите новое письмо.';return;}
          const response=await fetch('/api/v2/auth/email-verification/confirm',{method:'POST',credentials:'same-origin',
            headers:{'Content-Type':'application/json'},body:JSON.stringify({token})});
          if(response.ok){state.textContent='Email подтверждён. Теперь можно войти в личный кабинет.';login.hidden=false;}
          else state.textContent='Ссылка недействительна или истекла. Запросите новое письмо.';
        })();</script></body></html>""".replace('NONCE',nonce).replace('PREFERRED_LANGUAGE', selected)
        return HTMLResponse(html,headers={'Content-Security-Policy':
            f"default-src 'none'; script-src 'nonce-{nonce}'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"})

    from . import b3d_station
    app.include_router(auth_api.router(settings,policy))
    app.include_router(b3d_station.router(settings))
    app.include_router(workshop_labels.router(settings))
    app.include_router(material_prices.router(settings))
    app.include_router(activity_api.router(settings,policy))
    app.include_router(admin_mfa.router(settings,policy))
    app.include_router(domain_api.router(settings,policy))
    app.include_router(catalogue_api.router(settings,policy))
    app.include_router(calculation_api.router(settings,policy))
    app.include_router(document_api.router(settings,policy))
    app.include_router(attachment_api.router(settings,policy))
    app.include_router(three_d_api.router(settings))
    app.include_router(project_sales.router(settings))
    app.include_router(project_quotes.router(settings))
    app.include_router(project_sales_release.router(settings))
    app.include_router(constructor_order_api.router(settings))
    app.include_router(commercial_cut_api.router(settings))
    app.include_router(assistant_api.router(settings))
    app.include_router(wardrobe_library.router(settings))
    app.include_router(personal_materials.router(settings))
    app.include_router(constructor_presets.router(settings))
    app.include_router(production_api.router(settings,policy))
    app.include_router(cabinet_ui.router(track_usage=enabled))
    if presentation_enabled:
        app.include_router(presentation_ui.router(public_origin, track_usage=True))
    return app
