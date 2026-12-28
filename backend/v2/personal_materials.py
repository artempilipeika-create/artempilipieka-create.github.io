"""Private constructor stock. Never add personal sheets or prices to a public release."""
import base64
import binascii
from decimal import Decimal
from io import BytesIO
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Request, Response
from PIL import Image, ImageOps
from psycopg.types.json import Jsonb
from pydantic import Field, StringConstraints, model_validator

from . import bazis_rates, catalogue
from .auth_api import StrictModel
from .constructor_access import require_design
from .db import transaction
from .estimate_market import stock_price_key
from .material_prices import PriceAmount, load_prices
from .pricing_currency import Currency, default_currency
from .security import error, identity, verified

Label = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120,
                                         pattern=r'^[^\x00-\x1f\x7f<>]+$')]
Picture = Annotated[str, Field(max_length=4200000)]


class Price(StrictModel):
    amount: PriceAmount
    unit: Literal['m2', 'sheet']
    currency: Currency


class Sheet(StrictModel):
    account_id: UUID
    name: Label
    manufacturer: Label
    article: Label
    length: int = Field(ge=100, le=12000, strict=True)
    width: int = Field(ge=100, le=6000, strict=True)
    thickness: Decimal = Field(ge=1, le=100, decimal_places=2, allow_inf_nan=False)
    grain: Literal['length', 'width', 'none'] = 'length'
    finish: Literal['matte', 'satin', 'gloss'] = 'matte'
    edge_ids: list[UUID] = Field(default_factory=list, max_length=10)
    photo: Picture | None = None
    texture: Picture | None = None
    price: Price | None = None
    copy_images_from: UUID | None = None

    @model_validator(mode='after')
    def distinct_edges(self):
        if len(set(self.edge_ids)) != len(self.edge_ids):
            raise ValueError('Кромка повторяется')
        return self


class Visibility(StrictModel):
    version: int = Field(ge=1, le=2147483646)
    archived: bool = Field(strict=True)


def image(value, *, photo):
    """Decode bounded still images and strip all metadata before serving."""
    if not value:
        return None, None
    try:
        prefix, encoded = value.split(',', 1)
        formats = {'data:image/jpeg;base64': 'JPEG', 'data:image/png;base64': 'PNG',
                   'data:image/webp;base64': 'WEBP'}
        if prefix not in formats:
            raise ValueError
        with Image.open(BytesIO(base64.b64decode(encoded, validate=True)), formats=[formats[prefix]]) as src:
            if src.width * src.height > 16_000_000 or max(src.size) > 8192 or getattr(src, 'is_animated', False):
                raise ValueError
            src.thumbnail((600, 600) if photo else (2048, 2048))
            rgb = ImageOps.exif_transpose(src).convert('RGB')
            color = '#%02x%02x%02x' % rgb.resize((1, 1)).getpixel((0, 0))
            out = BytesIO()
            rgb.save(out, format='JPEG', quality=89)
            if out.tell() > (524288 if photo else 2097152):
                raise ValueError
            return out.getvalue(), color
    except (ValueError, OSError, SyntaxError, binascii.Error, Image.DecompressionBombError):
        error(422, 'MATERIAL_IMAGE_INVALID')


def edge_map(conn, release, ids):
    if not ids or not release:
        return {}
    rows = conn.execute("""SELECT item_id, snapshot FROM mf_catalogue_items
        WHERE release_id=%s AND kind='edge' AND item_id=ANY(%s::uuid[])""", (release, list(ids)))
    return {str(r['item_id']): r['snapshot'] for r in rows}


def gauge(edge):
    return format(Decimal(str(edge['thickness'])).normalize(), 'f')


def validate_edges(conn, body):
    if not body.edge_ids:
        return
    edges = edge_map(conn, catalogue.active(conn), body.edge_ids)
    if (len(edges) != len(body.edge_ids) or len({gauge(e) for e in edges.values()}) != len(edges)
            or any(Decimal(str(e['width'])) < body.thickness for e in edges.values())):
        error(422, 'PERSONAL_EDGE_INVALID')


def cards(conn, uid, *, variants=None, archived=False):
    """By-ID resolution includes hidden stock, preserving previous project choices."""
    if variants is not None and not variants:
        return []
    where = 'AND archived=false' if not archived else ''
    args = [uid]
    if variants is not None:
        where = 'AND variant_id=ANY(%s::uuid[])'
        args.append(list(variants))
    rows = conn.execute("""SELECT variant_id,card,archived,version,photo IS NOT NULL AS has_photo,
        texture IS NOT NULL AS has_texture FROM mf_personal_materials WHERE owner_user_id=%s """
        + where + ' ORDER BY created_at DESC,variant_id', args).fetchall()
    result = []
    for row in rows:
        key, data = str(row['variant_id']), row['card']
        root = '/api/v2/personal-materials/' + key + '/'
        texture = root + 'texture.jpg' if row['has_texture'] else None
        photo = root + 'photo.jpg' if row['has_photo'] else None
        status = 'USER_TEXTURE' if texture else 'USER_PREVIEW' if photo else 'MISSING_VISUAL'
        visual = dict(preview_url=photo or texture, texture_url=texture, render_color=data.get('color'),
                      visual_status=status, grain_direction=data['grain'], scale_confirmed=bool(texture),
                      texture_size_mm=[int(data['width']), int(data['length'])],
                      roughness={'matte': .86, 'satin': .48, 'gloss': .18}[data['finish']])
        result.append(dict(**data, material_id=key, variant_id=key, kind='material', family='sheet',
                           group=['Свои материалы'], personal=True, rotation=data['grain']=='none',
                           visual=visual, visual_status=status, archived=row['archived'], version=row['version']))
    return result


def describe_edges(conn, release, entries):
    edges = edge_map(conn, release, {k for card in entries for k in card['edge_ids']})
    for card in entries:
        card['auto_edges'] = {gauge(edges[key]): {k: edges[key].get(k)
                              for k in ('edge_id', 'article', 'name', 'width', 'thickness')}
                              for key in card['edge_ids'] if key in edges}


def project_cards(conn, uid, variants, *, previews=False):
    """Only explicit authenticated project requests can load a private preview."""
    entries = cards(conn, uid, variants=variants) if uid and variants else []
    records = {card['variant_id']:card for card in entries}
    if records and previews:
        rows = conn.execute("""SELECT variant_id,coalesce(photo,texture) AS picture FROM mf_personal_materials
            WHERE owner_user_id=%s AND variant_id=ANY(%s::uuid[]) AND (photo IS NOT NULL OR texture IS NOT NULL)
            ORDER BY variant_id LIMIT 32""", (uid, list(records)))
        for row in rows:
            with Image.open(BytesIO(row['picture'])) as source:
                source.thumbnail((320, 320))
                out = BytesIO()
                source.save(out, format='JPEG', quality=89)
                records[str(row['variant_id'])]['visual']['private_sample'] = out.getvalue()
    return records


def with_rates(conn, uid, rates, *, variants=None):
    """Copy only the current buyer's sheets into the local, uncached rate book."""
    entries = cards(conn, uid, variants=variants, archived=True)
    if not entries:
        return rates
    source, prices, drilling = rates
    book = {**source, 'sheets': list(source['sheets'])}
    for key in ('mappedEdges', 'mappedWideEdges', 'sheetFormats', 'gluedBoards'):
        book[key] = dict(source.get(key, {}))
    ids = {k for card in entries for k in card['edge_ids']}
    edges = edge_map(conn, catalogue.active(conn), ids) if ids else {}
    for card in entries:
        sku = card['variant_id']
        board = bazis_rates.estimate_board(card)
        book['sheets'].append(board)
        book['sheetFormats'][sku] = [card['length'], card['width']]
        mapped = [edges[key] for key in card['edge_ids'] if key in edges]
        book['mappedEdges'][sku] = mapped
        book['mappedWideEdges'][sku] = [e for e in mapped if Decimal(str(e['width'])) >= 36]
        book['gluedBoards'][sku] = board
    return book, prices, drilling


def owner(conn, request):
    user = identity(conn, request)
    require_design(conn, user)
    verified(user)
    return user


def router(settings):
    from .wardrobe_estimate_api import can_price

    api = APIRouter(prefix='/api/v2/personal-materials')

    @api.get('')
    def library(request: Request, response: Response):
        response.headers['Cache-Control'] = 'private, no-store'
        with transaction(settings) as conn:
            user = owner(conn, request)
            uid = user['user_id']
            entries = cards(conn, uid, archived=True)
            describe_edges(conn, catalogue.active(conn), entries)
            prices = load_prices(conn, uid) if can_price(user) else {}
            for entry in entries:
                key = stock_price_key('sheet', entry['variant_id'], entry['thickness'])
                if item := prices.get(key):
                    entry['price'] = dict(unit=item['unit'], currency=item['currency'], amount=str(item['amount']))
            return dict(items=entries, account_id=uid, currency=default_currency(user.get('currency')),
                        can_price=can_price(user))

    @api.post('', status_code=201)
    def create(body: Sheet, request: Request):
        with transaction(settings) as conn:
            user = owner(conn, request)
            uid = user['user_id']
            if str(uid) != str(body.account_id):
                error(409, 'ACCOUNT_CHANGED')
            if body.price and not can_price(user):
                error(403, 'MANAGER_ESTIMATE_REQUIRED')
            validate_edges(conn, body)
            photo, color = image(body.photo, photo=True)
            texture, tint = image(body.texture, photo=False)
            if body.copy_images_from:
                src = conn.execute("""SELECT photo,texture,card FROM mf_personal_materials
                    WHERE owner_user_id=%s AND variant_id=%s""", (uid, body.copy_images_from)).fetchone()
                if not src:
                    error(404, 'PERSONAL_MATERIAL_NOT_FOUND')
                photo, texture = photo or src['photo'], texture or src['texture']
                color = color or src['card'].get('color')
            conn.execute('SELECT user_id FROM mf_users WHERE user_id=%s FOR UPDATE', (uid,))
            usage = conn.execute("""SELECT count(*) AS n,
                coalesce(sum(coalesce(octet_length(photo),0)+coalesce(octet_length(texture),0)),0) AS bytes
                FROM mf_personal_materials WHERE owner_user_id=%s""", (uid,)).fetchone()
            if usage['n'] >= 500 or usage['bytes'] + len(photo or b'') + len(texture or b'') > 512*1024*1024:
                error(409, 'PERSONAL_MATERIAL_LIMIT')
            sku = uuid4()
            data = dict(name=body.name, manufacturer=body.manufacturer, article=body.article,
                        thickness=format(body.thickness.normalize(), 'f'), length=str(body.length),
                        width=str(body.width), grain=body.grain, finish=body.finish,
                        edge_ids=list(map(str, body.edge_ids)), color=color or tint)
            conn.execute("""INSERT INTO mf_personal_materials(variant_id,owner_user_id,card,photo,texture)
                VALUES(%s,%s,%s,%s,%s)""", (sku, uid, Jsonb(data), photo, texture))
            if price := body.price:
                key = stock_price_key('sheet', str(sku), body.thickness)
                conn.execute("""INSERT INTO mf_material_prices(user_id,material_key,unit,amount,currency,name,article)
                    VALUES(%s,%s,%s,%s,%s,%s,%s)""", (uid, key, price.unit, price.amount,
                                                        price.currency, body.name, body.article))
        return dict(variant_id=sku)

    @api.post('/{variant_id}/visibility')
    def visibility(variant_id: UUID, body: Visibility, request: Request):
        with transaction(settings) as conn:
            uid = owner(conn, request)['user_id']
            row = conn.execute("""UPDATE mf_personal_materials SET archived=%s,version=version+1
                WHERE owner_user_id=%s AND variant_id=%s AND version=%s RETURNING version""",
                (body.archived, uid, variant_id, body.version)).fetchone()
            if not row:
                error(409, 'REVISION_CONFLICT')
            return row

    @api.get('/{variant_id}/{kind}.jpg')
    def picture(variant_id: UUID, kind: Literal['photo', 'texture'], request: Request):
        with transaction(settings) as conn:
            uid = owner(conn, request)['user_id']
            row = conn.execute("""SELECT CASE WHEN %s='photo' THEN photo ELSE texture END AS image
                FROM mf_personal_materials WHERE owner_user_id=%s AND variant_id=%s""",
                (kind, uid, variant_id)).fetchone()
            if not row or not row['image']:
                error(404, 'PERSONAL_MATERIAL_NOT_FOUND')
        return Response(content=bytes(row['image']), media_type='image/jpeg',
                        headers={'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
                                 'Cross-Origin-Resource-Policy': 'same-origin'})

    return api
