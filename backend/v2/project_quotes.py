"""Versioned offers for managers and client access to the frozen proposal."""
from collections import defaultdict
from hashlib import sha256
from io import BytesIO
import re
import secrets
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Request, Response
from fastapi.encoders import jsonable_encoder
from fastapi.responses import HTMLResponse
from PIL import Image
from psycopg.types.json import Jsonb
from pydantic import Field, field_validator

from .auth_api import StrictModel
from .db import transaction
from .events import record_event
from .photo_brand import account_brand
from . import project_sales
from .project_quote_page import public_page
from .project_quote_pdf import render
from .project_quote_view import differences, material_selection, projection, snapshot_scene
from .sales_album import image_bytes
from .security import error
from .wardrobe_estimate import customer_totals

MANAGER = '/api/v2/3d-projects/{project_id}/sales/quotes'
PUBLIC = '/3d-proposals/{token}'
PUBLIC_API = '/api/v2' + PUBLIC
TOKEN = re.compile(r'[A-Za-z0-9_-]{43}\Z')
PICTURE = Annotated[str, Field(min_length=30, max_length=10_700_000)]
SUMMARY = """quote_id AS id, number, variant, public_token, is_final, created_at, accepted_at,
             snapshot->'client'->'total' AS total, snapshot->'client'->'missing' AS missing,
             snapshot->'client'->>'currency' AS currency, snapshot->'client'->'fx' AS fx,
             snapshot->'manager' AS manager, snapshot->'diff' AS diff"""
COMMENT_FIELDS = 'comment_id AS id, module_number, text, created_at'
PRIVATE = {'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer',
           'X-Robots-Tag': 'noindex, nofollow, noarchive'}


class Issue(StrictModel):
    variant: Literal['A', 'B', 'C']
    project_version: int | None = Field(default=None, ge=1)
    final: bool = False
    installation_terms: str = Field(default='', max_length=500)
    views: list[PICTURE] | None = Field(default=None, min_length=2, max_length=2)
    render: PICTURE | None = None
    request_id: UUID | None = None


class Comment(StrictModel):
    text: str = Field(min_length=1, max_length=1600)
    module_number: int | None = Field(default=None, gt=0)
    request_id: UUID | None = None

    @field_validator('text')
    @classmethod
    def meaningful_text(cls, value):
        if not (text := value.strip()):
            raise ValueError('Напишите замечание.')
        return text


def image(value):
    data = image_bytes(value)
    if not data:
        raise ValueError('Нет изображения')
    result = BytesIO()
    with Image.open(BytesIO(data)) as photo:
        photo.thumbnail((1800, 1300))
        photo.convert('RGB').save(result, 'JPEG', quality=89, optimize=True)
    return result.getvalue()


def issue_images(body, variant):
    # A saved variant owns its views. A fresh manager request can supply the
    # two views for an earlier variant which did not yet store screenshots.
    views = variant.get('views') or body.views
    optional = variant.get('render') or body.render
    if not views or len(views) != 2:
        error(422, 'PROPOSAL_TWO_VIEWS_REQUIRED')
    try:
        return [image(value) for value in [*views, *([optional] if optional else [])]]
    except (ValueError, OSError):
        error(422, 'INVALID_3D_PREVIEW')


def urls(token):
    url = f'/3d-proposals/{token}'
    return {'url': url, 'pdf_url': url + '/proposal.pdf'}


def response(row, comments):
    return {
        **{k: row[k] for k in ('id', 'number', 'variant', 'is_final', 'created_at',
                               'accepted_at', 'total', 'missing', 'manager', 'diff')},
        **urls(row['public_token']),
        'currency': row.get('currency') or 'BYN',
        **({'fx': row['fx']} if row.get('fx') else {}),
        'status': 'final' if row['is_final'] else 'preliminary',
        'comments': comments,
    }


def comments_for(conn, quote_id):
    return conn.execute(f'''SELECT {COMMENT_FIELDS} FROM mf_3d_sales_quote_comments
        WHERE quote_id=%s ORDER BY created_at, comment_id''', (quote_id,)).fetchall()


def public_quote(conn, token, *, lock=False):
    if not TOKEN.fullmatch(token):
        error(404, 'PROPOSAL_NOT_FOUND')
    sql = """SELECT q.quote_id, q.accepted_at, q.snapshot->'client' AS client,
             q.render_image IS NOT NULL AS has_render
             FROM mf_3d_sales_quotes q JOIN mf_3d_projects p USING(project_id)
             WHERE q.public_token=%s AND p.archived_at IS NULL"""
    row = conn.execute(sql + (' FOR UPDATE OF q' if lock else ''), (token,)).fetchone()
    if not row:
        error(404, 'PROPOSAL_NOT_FOUND')
    return row


def module_numbers(scene, sales, variant):
    numbers = {**(sales.get('module_numbers') or {}), **(variant.get('module_numbers') or {})}
    project_sales.numbered_modules(scene, numbers)
    return numbers


def manager_price(quote, client):
    currency = quote.get('currency', 'BYN')
    return {'base': quote['base'], 'markup': quote['markup'],
            'discount_percent': quote.get('discount_percent', 0),
            'discount': quote.get('discount_amount', 0), 'margin': quote.get('margin',
                round(quote['total'] - sum(client.get(k) or 0 for k in ('assembly','delivery','installation')) - quote['base'], 2)),
            **({'currency':currency} if currency != 'BYN' or quote.get('fx') else {}),
            **({'fx':quote['fx']} if quote.get('fx') else {})}


def router(settings):
    api = APIRouter()

    @api.get(MANAGER)
    def history(project_id: UUID, request: Request):
        with transaction(settings) as conn:
            project_sales.managed_project(conn, settings, request, project_id)
            rows = conn.execute(f'''SELECT {SUMMARY} FROM mf_3d_sales_quotes
                WHERE project_id=%s ORDER BY number DESC''', (project_id,)).fetchall()
            comments = defaultdict(list)
            for entry in conn.execute(f'''SELECT quote_id, {COMMENT_FIELDS}
                FROM mf_3d_sales_quote_comments
                WHERE quote_id=ANY(%s) ORDER BY created_at, comment_id''',
                ([row['id'] for row in rows],)).fetchall():
                comments[entry.pop('quote_id')].append(entry)
            return {'items': [response(row, comments[row['id']]) for row in rows]}

    @api.post(MANAGER, status_code=201)
    def issue(project_id: UUID, body: Issue, request: Request):
        with transaction(settings) as conn:
            user, project = project_sales.managed_project(conn, settings, request, project_id, lock=True)
            request_hash = (sha256(body.model_dump_json(exclude={'request_id'}).encode()).hexdigest()
                            if body.request_id else None)
            if body.request_id:
                existing = conn.execute(f'''SELECT {SUMMARY}, request_hash FROM mf_3d_sales_quotes
                    WHERE project_id=%s AND request_id=%s''', (project_id, body.request_id)).fetchone()
                if existing:
                    if existing['request_hash'] != request_hash:
                        error(409, 'PROPOSAL_REQUEST_CHANGED')
                    return response(existing, comments_for(conn, existing['id']))
            sales = project_sales.load_sales(conn, project_id, lock=True)
            variant = sales['variants'].get(body.variant)
            if not variant or not (variant.get('scene') or {}).get('items'):
                error(409, 'PROPOSAL_VARIANT_REQUIRED')
            if body.project_version is not None and body.project_version != variant['project_version']:
                error(409, 'PROPOSAL_VARIANT_CHANGED')
            if body.final and any(item['affects_price'] and not item['resolved']
                                  for item in sales['questions']):
                error(409, 'PROPOSAL_PRICE_QUESTIONS_OPEN')
            scene = snapshot_scene(variant['scene'])
            # Hold the single active-catalogue row until both the pricing
            # kernel and the production material snapshots are captured.
            active = conn.execute('SELECT release_id FROM mf_catalogue_active WHERE singleton FOR SHARE').fetchone()
            release_id = active['release_id'] if active else None
            name = variant.get('name') or project['name']
            price_scene = {**scene, 'estimateCurrency': project['scene'].get('estimateCurrency')}
            quote = project_sales.quote_scene(conn, settings, user, name, price_scene,
                                               discount_percent=(sales.get('card') or {}).get('discount_percent', 0))
            if body.final and not customer_totals(quote)['complete']:
                error(409, 'PROPOSAL_PRICE_INCOMPLETE')
            pictures = issue_images(body, variant)
            previous = conn.execute('''SELECT number, snapshot FROM mf_3d_sales_quotes
                WHERE project_id=%s ORDER BY number DESC LIMIT 1''', (project_id,)).fetchone()
            number = (previous['number'] if previous else 0) + 1
            brand = account_brand(user.get('company_name'))
            materials = material_selection(conn, scene, release_id, uid=user['user_id'])
            stable = module_numbers(scene, sales, variant)
            client, material_ids = projection(name, brand, number, body.variant, body.final,
                                              body.installation_terms.strip(), scene, quote, materials, stable)
            if variant.get('tier'):
                client['variant_label'] += ' · ' + variant['tier']
            snapshot = {
                'scene': scene, 'project_name': name, 'project_version': variant['project_version'],
                'catalogue_release_id': release_id, 'brand': brand, 'client': client, 'materials': materials,
                'module_numbers': stable, 'material_ids': material_ids, 'manager': manager_price(quote, client),
                'glue_widths': quote.get('glue_widths', {}),
            }
            snapshot['diff'] = differences(previous['snapshot'] if previous else None, snapshot)
            pdf = render(client, pictures)
            row = conn.execute(f'''INSERT INTO mf_3d_sales_quotes
                (quote_id,project_id,number,variant,public_token,snapshot,is_final,pdf,
                 view_one,view_two,render_image,created_by,request_id,request_hash)
                VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                RETURNING {SUMMARY}''',
                (uuid4(), project_id, number, body.variant, secrets.token_urlsafe(32), Jsonb(jsonable_encoder(snapshot)),
                 body.final, pdf, pictures[0], pictures[1], pictures[2] if len(pictures) == 3 else None,
                 user['user_id'], body.request_id, request_hash)).fetchone()
            record_event(conn, settings, actor=user['user_id'], action='3d.sales.quote.published',
                         object_type='3d_sales_quote', object_id=row['id'],
                         reason=f'Manager published proposal {number}, variant {body.variant}')
        return response(row, [])

    @api.get(PUBLIC, response_class=HTMLResponse)
    def page(token: str):
        with transaction(settings) as conn:
            row = public_quote(conn, token)
        nonce = secrets.token_urlsafe(18)
        return HTMLResponse(public_page(row['client'], urls(token)['url'], nonce=nonce,
                                        accepted=bool(row['accepted_at']), has_render=row['has_render']),
                            headers={**PRIVATE, 'Content-Security-Policy':
                                f"default-src 'none'; script-src 'nonce-{nonce}'; style-src 'nonce-{nonce}'; "
                                "img-src 'self'; connect-src 'self'; frame-ancestors 'none'; "
                                "base-uri 'none'; form-action 'none'"})

    @api.get(PUBLIC_API)
    def customer_view(token: str, response: Response):
        with transaction(settings) as conn:
            row = public_quote(conn, token)
        response.headers.update(PRIVATE)
        paths = urls(token)
        return {**row['client'], **paths, 'accepted_at': row['accepted_at'],
                'views': [f"{paths['url']}/images/{i}" for i in range(1, 4 if row['has_render'] else 3)]}

    @api.get(PUBLIC + '/proposal.pdf')
    def pdf(token: str):
        with transaction(settings) as conn:
            row = public_quote(conn, token)
            data = conn.execute('SELECT pdf FROM mf_3d_sales_quotes WHERE quote_id=%s', (row['quote_id'],)).fetchone()
        return Response(bytes(data['pdf']), media_type='application/pdf',
                        headers={**PRIVATE, 'Content-Disposition':
                            f"inline; filename=Martin_Forest_Proposal_{row['client']['number']}.pdf"})

    @api.get(PUBLIC + '/images/{index}')
    def picture(token: str, index: int):
        column = {1: 'view_one', 2: 'view_two', 3: 'render_image'}.get(index)
        if column is None:
            error(404, 'PROPOSAL_VIEW_NOT_FOUND')
        with transaction(settings) as conn:
            row = public_quote(conn, token)
            data = conn.execute(f'SELECT {column} AS content FROM mf_3d_sales_quotes WHERE quote_id=%s',
                                (row['quote_id'],)).fetchone()
        if data['content'] is None:
            error(404, 'PROPOSAL_VIEW_NOT_FOUND')
        return Response(bytes(data['content']), media_type='image/jpeg', headers=PRIVATE)

    @api.post(PUBLIC_API + '/accept')
    def accept(token: str):
        with transaction(settings) as conn:
            row = public_quote(conn, token, lock=True)
            accepted = conn.execute('''UPDATE mf_3d_sales_quotes SET accepted_at=coalesce(accepted_at,now())
                WHERE quote_id=%s RETURNING accepted_at,number,variant''', (row['quote_id'],)).fetchone()
        return accepted

    @api.post(PUBLIC_API + '/comments', status_code=201)
    def comment(token: str, body: Comment):
        with transaction(settings) as conn:
            row = public_quote(conn, token, lock=True)
            if body.module_number is not None and not any(m['number'] == body.module_number
                                                         for m in row['client']['modules']):
                error(422, 'PROPOSAL_MODULE_NOT_FOUND')
            if body.request_id:
                existing = conn.execute(f'''SELECT {COMMENT_FIELDS} FROM mf_3d_sales_quote_comments
                    WHERE quote_id=%s AND request_id=%s''', (row['quote_id'], body.request_id)).fetchone()
                if existing:
                    if (existing['text'], existing['module_number']) != (body.text, body.module_number):
                        error(409, 'PROPOSAL_REQUEST_CHANGED')
                    return existing
            return conn.execute(f'''INSERT INTO mf_3d_sales_quote_comments
                (comment_id,quote_id,module_number,text,request_id)
                VALUES (%s,%s,%s,%s,%s) RETURNING {COMMENT_FIELDS}''',
                (uuid4(), row['quote_id'], body.module_number, body.text, body.request_id)).fetchone()

    return api
