"""Private directory of workshop labels. No native file or private path is served."""
from base64 import b64decode
from decimal import Decimal, InvalidOperation
from pathlib import Path
import re
import gzip
import json
from functools import lru_cache

from fastapi import Request, Response
from pydantic import Field

from .auth_api import StrictModel
from .db import transaction
from .security import error
from .wardrobe_library import owner
from .xlsx import read_workbook


class PricePreview(StrictModel):
    workbook: str = Field(min_length=12, max_length=7_000_000)


@lru_cache(maxsize=1)
def catalogue():
    return gzip.decompress(Path(__file__).with_name('mf_fittings.json.gz').read_bytes())


def parse_prices(data):
    book = read_workbook(data)
    prices, issues = [], []
    for sheet in book['sheets']:
        cols = {}
        for row in sheet['rows']:
            cells = row['cells']
            values = {k: str(v.get('value') or '').strip() for k,v in cells.items()}
            if not any(values.values()) and not any(v.get('formula') is not None for v in cells.values()):
                continue
            if not cols:
                cols = {v.casefold(): k for k,v in values.items() if v}
                if not {'артикул','цена'}.issubset(cols) or len(cols)!=sum(bool(v) for v in values.values()):
                    issues.append([sheet['name'],row['row'],'Требуются уникальные заголовки Артикул, Цена'])
                    break
                continue
            def value(k):
                return values.get(cols.get(k),'')
            maker, code, currency = value('производитель'), value('артикул'), value('валюта').upper() or 'BYN'
            raw = value('цена').replace(' ','').replace('\xa0','').replace(',','.')
            problem = ''
            try:
                if not re.fullmatch(r'[0-9]{1,12}(?:\.[0-9]{1,4})?',raw):
                    raise InvalidOperation
                price = Decimal(raw)
                if not price.is_finite() or not 0 <= price <= 100000000 or price.as_tuple().exponent < -4:
                    problem = 'Проверьте цену'
            except InvalidOperation:
                problem = 'Проверьте цену'
            if currency not in ('BYN','RUB','USD','EUR','KZT'):
                problem = 'Проверьте валюту'
            if not code or len(code)>100 or len(maker)>100:
                problem = 'Проверьте артикул и производителя'
            if any(cells.get(cols.get(k),{}).get('type') in ('b','e','d') for k in ('цена','артикул','производитель','валюта')):
                problem = 'Недопустимый тип данных'
            if any(cells.get(cols.get(k),{}).get('formula') is not None for k in ('цена','артикул','производитель','валюта')):
                problem = 'Для импорта нужны значения без формул'
            if problem:
                issues.append([sheet['name'],row['row'],problem])
            else:
                prices.append([sheet['name'],row['row'],maker,code,str(price.quantize(Decimal('.0001'))),currency])
            if len(issues)+len(prices)>20000:
                raise ValueError('Too many prices')
    return {'rows':prices,'issues':issues}


def register(api, settings):
    @api.get('/fittings')
    def fittings(request:Request):
        with transaction(settings) as conn:
            owner(conn,request)
        return Response(catalogue(),media_type='application/json',headers={'Cache-Control':'private, no-store'})

    @api.post('/fittings/preview')
    def prices(payload:PricePreview,request:Request):
        with transaction(settings) as conn:
            owner(conn,request)
        try:
            result = parse_prices(b64decode(payload.workbook, validate=True))
        except (ValueError,TypeError,OverflowError,InvalidOperation,RuntimeError,LookupError,OSError):
            error(422,'INVALID_HARDWARE_PRICES')
        return Response(json.dumps(result,ensure_ascii=False),media_type='application/json',headers={'Cache-Control':'private, no-store'})
