"""Private directory of workshop labels. No native file or private path is served."""
from base64 import b64decode
from decimal import Decimal, InvalidOperation
from pathlib import Path
import re
from hashlib import sha256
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
    rows = json.loads(gzip.decompress(Path(__file__).with_name('mf_fittings.json.gz').read_bytes()))
    # Match the exact assembly AND article. An accessory, shelf or inner
    # drawer sharing the same runner does not acquire verified status.
    recipes=json.loads((Path(__file__).parent/'cabinet_assets/planner/blum-movento.json').read_bytes())
    supported=set()
    for system in recipes.values():
        for kit in system['sizes'][0]['kits']:
            part=kit['fragment'].get('runner',kit['fragment'])
            name=' '.join(part['source'][:-5].split())
            supported.add((name,kit['hardware'][0]['article']))
    for row in rows:
        if row[0]!='Blum':
            continue
        # Classify the assembly itself. TIP-ON also occurs on runners and lifts.
        title = row[2].replace('_', ' ').casefold()
        if row[1] == 'Толкатели':
            if title.startswith(('направляющ', 'tandem plus tip-on')):
                row[1] = 'Направляющие'
            elif 'aventos' in title:
                row[1] = 'Подъёмники'
            elif title.startswith('мульти ящик'):
                row[1] = 'Ящики'
            elif title.startswith('уголок фиксации дна'):
                row[1] = 'Крепёж'
        for code in row[3]:
            if (row[2],code) in supported and ('39319' not in row[3] or row[2].startswith('Направляющие Movento L=')):
                row[5]=True
                row[8]=[code]
                break
    # The source list has identical captions across 16/18 mm and push variants.
    # Pin the row and its complete parts list. Unrecognised revisions remain read-only.
    table=json.loads((Path(__file__).parent/'cabinet_assets/planner/blum-boxes.json').read_bytes())
    blum=[row for row in rows if row[0]=='Blum']
    # Verify the full row. Three sources also list an alternate SKU or
    # a companion plate. Only the tested hinge is selectable on those rows.
    companion = {'70T453T.TLMB': '71B453T', '71B3580': '71B3590', '71T7500N-ONS': '175H3100'}
    clips = json.loads((Path(__file__).parent/'cabinet_assets/planner/blum-applications.json').read_bytes())
    for slot, (fingerprint, variant) in clips.get('selection', {}).items():
        if int(slot) >= len(blum):
            continue
        row = blum[int(slot)]
        identity = json.dumps(row[2:4], ensure_ascii=False, separators=(',', ':')).encode()
        code = variant.removesuffix('-ONS')
        expected = [code, companion[variant]] if variant in companion else [code]
        if len(row) == 9 and row[3] == expected and sha256(identity).hexdigest()[:16] == fingerprint:
            row[5], row[8] = True, [code]
            row.append('clip-' + variant)
    for system,profile in table['products'].items():
        for kit in profile['kits']:
            pos=kit['row']
            if pos>=len(blum):
                continue
            row=blum[pos]
            identity=json.dumps(row[2:4],ensure_ascii=False,separators=(',',':')).encode()
            if sha256(identity).hexdigest()[:16]!=kit['identity']:
                continue
            codes=[table['hardware'][i]['article'].split()[0] for i in kit['hardware']]
            if 'replaceArticle' in kit:
                old, corrected = kit['replaceArticle']
                if corrected not in codes or old in codes or old not in row[3]:
                    continue
                row[3] = list(dict.fromkeys(corrected if c == old else c for c in row[3]))
            row[8]=list(dict.fromkeys(code for code in codes if code in row[3] and re.match(r'^(?:378|770|780|320|57[68]\.|75[03]\.)',code)))
            if row[8]:
                row[5]=True
                row[2]=f"{profile['name']} · {kit['length']} мм · {profile['finish']}"
                row.append(system)
    # Even blocked configurations can have identical names and part numbers.
    # An exclusion applies only to its own model. Keep the native reference flag
    # (e.g. the dedicated sink module) separate from the replacement controls.
    notes = json.loads(Path(__file__).with_name('blum_box_exclusions.json').read_bytes())
    for slot, (digest, flag, board, motion) in notes.items():
        if int(slot) >= len(blum):
            continue
        row = blum[int(slot)]
        identity = json.dumps(row[2:4], ensure_ascii=False, separators=(',', ':')).encode()
        if row[8] or len(row) != 9 or sha256(identity).hexdigest()[:16] != digest:
            continue
        if board and flag != 'box-base':
            row[2] += f' · ЛДСП {board} мм'
        if motion and motion not in row[2]:
            row[2] += ' · ' + motion
        row.append(flag)
        if flag == 'box-sink':
            choice = table.get('sinkChoices', {}).get(slot)
            if choice and choice[0] == digest:
                key = choice[1]
                kind, finish, length = key.split('-')
                article = f'578.{length}1M' if kind.startswith('tb') else f'750.{length}1S'
                if article in row[3]:
                    row[3] = ['Z30C000S.22HO-R' if c == 'Z30C000S' else c for c in row[3]]
                    row.append(['sink:' + key, article])
            continue
        # A template or an 18 mm blank remains reference-only. Link to a specific
        # verified 16 mm model only if both source identities still agree.
        alt = table.get('alternatives', {}).get(slot)
        if alt and alt[0] == digest:
            _, target, length, pin = alt
            for kit in table['products'].get(target, {}).get('kits', []):
                if kit['length'] != length or kit['identity'] != pin or kit['row'] >= len(blum):
                    continue
                checked = blum[kit['row']]
                if len(checked) == 10 and checked[9] == target and checked[8] and checked[8][0] in row[3]:
                    row.append([target, checked[8][0]])
                break
    return json.dumps(rows,ensure_ascii=False,separators=(',',':')).encode('utf-8')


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
