"""Private purchasing prices for individual catalogue and estimate material rows."""
from decimal import Decimal
import re
import unicodedata
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Query, Request
from pydantic import Field, field_validator, model_validator

from .auth_api import StrictModel
from .db import transaction
from .pricing_currency import Currency, default_currency
from .security import error, identity


MaterialUnit = Literal['m', 'm2', 'sheet', 'pcs', 'pair', 'set', 'stock']
HARDWARE_UNITS = {'шт.':'pcs', 'пар':'pair', 'компл.':'set', 'хлыст':'stock', 'м':'m'}
LINE_PRICE_KEY = re.compile(r'line:(hardware|materials|work):(pcs|pair|set|stock|m2|m):[a-f0-9]{64}')


def _hardware(key):
    return key.startswith(('hardware:', 'line:hardware:'))


def service_price_key(code, unit):
    """Only unambiguous measured tariffs. No private prices for construction warnings."""
    from .edging import EDGE_OPERATIONS
    if unit == 'pcs' and (code in ('manualOpening','drill:z1:6:blind') or re.fullmatch(
            r'drill:[1-9][0-9]?(?:\.[0-9]{1,3})?:(?:blind|through|end)',code)):
        return 'service:pcs:'+code
    if unit == 'm2' and code in ('pack','glue18x18'):
        return 'service:m2:'+code
    if unit == 'm' and (code in EDGE_OPERATIONS.values() or code in (
            'cut18','cut36','cutHdf','cutPostforming38','mill16to18','groove','rabbet',
            'miter','gripGroove','glass-cut-4','sink-u-cut') or re.fullmatch(r'cut:[1-9][0-9]?',code)):
        return 'service:m:'+code
    return None


def hardware_price_key(article, unit):
    sku = ' '.join(str(article or '').split())
    if (unit not in HARDWARE_UNITS.values() or not sku or len(sku)>120 or
            any(unicodedata.category(c).startswith('C') for c in sku)):
        return None
    return f'hardware:{unit}:{sku}'


PriceAmount = Annotated[Decimal, Field(ge=0, max_digits=15, decimal_places=6, allow_inf_nan=False)]
_DIMENSION = re.compile(r'(?:0|[1-9][0-9]{0,3})(?:\.[0-9]{0,5}[1-9])?\Z')
GLASS_MATERIALS = {
    'glass:cristallo:6': 'Стекло CRISTALLO · 6 мм',
    'glass:mirror:6': 'Зеркало CRISTALLO · 6 мм',
    'glass:z1:4': 'Стекло для фасада Z1 · 4 мм',
    **{f'glass:shelf:{thickness}':f'Стекло для полки · {thickness} мм' for thickness in (4,6,8)},
}


def _dimension(value):
    return format(Decimal(str(value)).normalize(), 'f')


def _dimension_key(part):
    return bool(_DIMENSION.fullmatch(part)) and part != '0'


def material_price_key(value: str) -> str:
    if value.startswith('line:'):
        if not LINE_PRICE_KEY.fullmatch(value):
            raise ValueError('Некорректная позиция личного прайса')
        return value
    if value.startswith('service:'):
        parts = value.split(':',2)
        if len(parts)!=3 or service_price_key(parts[2],parts[1])!=value:
            raise ValueError('Некорректный тариф обработки')
        return value
    if value.startswith('hardware:'):
        parts = value.split(':', 2)
        if len(parts)!=3 or hardware_price_key(parts[2],parts[1])!=value:
            raise ValueError('Некорректный артикул или единица фурнитуры')
        return value
    if value in GLASS_MATERIALS:
        return value
    parts = value.split(':', 5)
    if len(parts) not in (3, 4, 6):
        raise ValueError('Некорректный ключ материала')
    kind, variant, stock, *edge = parts
    valid = (str(UUID(variant)) == variant and _dimension_key(stock)
             and ((kind == 'sheet' and not edge) or (kind == 'edge' and len(edge) in (1, 3))))
    if not valid or (edge and not _dimension_key(edge[0])):
        raise ValueError('Некорректный ключ материала')
    if len(edge) == 3 and (not _dimension_key(edge[1]) or len(edge[2]) > 60
                           or any(unicodedata.category(char).startswith('C') for char in edge[2])):
        raise ValueError('Некорректный ключ материала')
    return value


def material_price_unit(key, unit):
    if key.startswith('line:'):
        match = LINE_PRICE_KEY.fullmatch(key)
        if not match or unit != match.group(2):
            raise ValueError('Единица цены должна совпадать с единицей позиции')
        return unit
    if key.startswith('service:'):
        if unit!=key.split(':',2)[1]:
            raise ValueError('Проверьте единицу тарифа обработки')
        return unit
    if key.startswith('hardware:'):
        if unit!=key.split(':',2)[1]:
            raise ValueError('Единица цены не совпадает с единицей закупки фурнитуры')
        return unit
    if unit not in ('m','m2','sheet'):
        raise ValueError('Проверьте единицу материала')
    if key.startswith('edge:') and unit != 'm':
        raise ValueError('Цена кромки должна быть за погонный метр')
    if key in GLASS_MATERIALS and unit != 'm2':
        raise ValueError('Цена стекла должна быть за квадратный метр')
    return unit


def glass_price_key(thickness, facade):
    kind = 'z1' if facade else 'shelf'
    key = f'glass:{kind}:{_dimension(thickness)}'
    return key if key in GLASS_MATERIALS else None


class MaterialPriceValue(StrictModel):
    amount: PriceAmount
    currency: Currency
    unit: MaterialUnit


class MaterialPriceEdit(MaterialPriceValue):
    key: str = Field(max_length=160)
    amount: PriceAmount | None
    name: str = Field(default='', max_length=240)
    article: str = Field(default='', max_length=120)

    @field_validator('key')
    @classmethod
    def key_format(cls, value):
        return material_price_key(value)

    @field_validator('name', 'article', mode='before')
    @classmethod
    def clean_metadata(cls, value):
        if value is None:
            return ''
        if isinstance(value, str):
            value = ' '.join(value.split())
            if any(unicodedata.category(char) == 'Cc' for char in value):
                raise ValueError('Недопустимый символ в названии или артикуле')
        return value

    @model_validator(mode='after')
    def matching_unit(self):
        material_price_unit(self.key, self.unit)
        return self


def load_prices(conn, user_id) -> dict:
    rows = conn.execute('''SELECT material_key AS key,unit,amount,currency,name,article
        FROM mf_material_prices WHERE user_id=%s''', (user_id,))
    return {row['key']: row for row in rows}


def without_private_prices(scene):
    private = ('materialPriceOverrides','estimateDecisions','estimateOffcuts','estimateSheetCounts')
    return {key: value for key, value in scene.items() if key not in private}


def _catalogue_materials(conn, user_id=None):
    from .wardrobe_estimate import decor_label, rates_for_catalogue
    from .personal_materials import with_rates
    rates = rates_for_catalogue(conn)
    book, _, _ = with_rates(conn, user_id, rates) if user_id else rates
    formats = book.get('sheetFormats', {})
    rows = {key: {'key':key,'name':name,'article':'','unit':'m2','units':['m2']}
            for key, name in GLASS_MATERIALS.items()}
    for key, record in book.get('glassRates', {}).items():
        if key in rows:
            rows[key].update(catalogue_price=record.get('price'), checked=record.get('date'),
                             supplier=record.get('source'))
    for board in book['sheets']:
        thickness = _dimension(board['thickness'])
        article = str(board.get('bazis', {}).get('article') or board.get('code') or '')
        name = f'{decor_label(board)} · {thickness} мм'
        linear = board.get('price_unit') == 'm' or (
            board.get('family') in {'countertop', 'wall_panel'} and board.get('price') is None)
        unit = 'm' if linear else 'm2'
        for variant in board.get('variantIds', ()):
            try:
                key = material_price_key(f'sheet:{variant}:{thickness}')
            except ValueError:
                continue
            dims = formats.get(variant)
            known_sheet = dims and len(dims) == 2 and all(Decimal(str(v)) > 0 for v in dims)
            units = ['m2', 'sheet'] if not linear and known_sheet else [unit]
            rows[key] = {'key': key, 'name': name, 'article': article, 'unit': unit, 'units': units}
    return rows


def _catalogue_hardware():
    from .hardware_purchasing import hardware_catalogue
    return hardware_catalogue()


def _row(key, available, saved, currency):
    row = {**(available or {'key': key, 'name': '', 'article': ''}), 'amount': None, 'currency': currency,
           **(saved or {})}
    if available:
        row['name'] = available['name']
        row['article'] = available['article'] or row['article']
    if row['amount'] is not None:
        row['amount'] = format(row['amount'].normalize(), 'f')
    row['units'] = list(dict.fromkeys([*row.get('units', ()), row['unit']]))
    return row


def router(settings):
    api = APIRouter(prefix='/api/v2/account/material-prices')

    def owner(conn, request):
        from .wardrobe_estimate_api import can_price

        user = identity(conn, request)
        if not can_price(user):
            error(403, 'MANAGER_ESTIMATE_REQUIRED')
        return user

    @api.get('')
    def list_prices(request: Request, section: Literal['materials','hardware','all']='materials',
                    no_base: bool=False, q: Annotated[str, Query(max_length=120)] = '', missing: bool = False,
                    offset: Annotated[int, Query(ge=0)] = 0, limit: Annotated[int, Query(ge=1, le=100)] = 36):
        with transaction(settings) as conn:
            user = owner(conn, request)
            own = load_prices(conn, user['user_id'])
            available = {} if section=='hardware' else _catalogue_materials(conn, user['user_id'])
            if section!='materials':
                available.update(_catalogue_hardware())
            if section!='all':
                own = {k:v for k,v in own.items() if _hardware(k)==(section=='hardware')}
        needle = q.strip().casefold()
        currency = default_currency(user.get('currency'))
        rows = [_row(key, available.get(key), own.get(key), currency)
                for key in available.keys() | own.keys() if not missing or key not in own]
        rows = [row for row in rows if needle in (row['name'] + ' ' + row['article']).casefold()]
        if no_base:
            rows = [r for r in rows if _hardware(r['key']) and r.get('catalogue_price') is None]
        rows.sort(key=lambda row: (row['name'].casefold(), row['article'].casefold(), row['key']))
        return {'total': len(rows), 'items': rows[offset:offset+limit]}

    @api.put('')
    def edit_price(body: MaterialPriceEdit, request: Request):
        with transaction(settings) as conn:
            user = owner(conn, request)
            if body.key.startswith('line:') and body.amount is not None and not body.name:
                error(422,'MATERIAL_PRICE_NAME_REQUIRED')
            available = _catalogue_materials(conn, user['user_id']).get(body.key) if body.key.startswith(('sheet:', 'glass:')) else None
            if body.key.startswith('hardware:'):
                available = _catalogue_hardware().get(body.key)
                if body.article and ' '.join(body.article.split())!=body.key.split(':',2)[2] and not (
                        body.article=='05.0360' and body.key in ('hardware:pcs:05.0360/base','hardware:pcs:05.0360/stem')):
                    error(422,'HARDWARE_ARTICLE_INVALID')
            currency = default_currency(user.get('currency'))
            if body.amount is None:
                conn.execute('DELETE FROM mf_material_prices WHERE user_id=%s AND material_key=%s',
                             (user['user_id'], body.key))
                saved = None if available else body.model_dump()
            else:
                if available and body.unit not in available['units']:
                    error(422, 'MATERIAL_PRICE_UNIT_INVALID')
                saved = body.model_dump()
                conn.execute('''INSERT INTO mf_material_prices(user_id,material_key,unit,amount,currency,name,article)
                    VALUES (%s,%s,%s,%s,%s,%s,%s) ON CONFLICT (user_id,material_key) DO UPDATE SET
                    unit=EXCLUDED.unit,amount=EXCLUDED.amount,currency=EXCLUDED.currency,
                    name=EXCLUDED.name,article=EXCLUDED.article''',
                    (user['user_id'], body.key, body.unit, body.amount, body.currency, body.name, body.article))
        return _row(body.key, available, saved, currency)

    return api
