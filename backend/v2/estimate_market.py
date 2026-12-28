"""Private selling-estimate prices. Workshop calculations do not use this market."""
from decimal import Decimal
import hashlib
import json
from uuid import UUID

from .material_prices import material_price_key, HARDWARE_UNITS


UNITS = {**HARDWARE_UNITS, 'м²': 'm2'}


def named_price(group, row, scope=None):
    """A missing purchase rate is reusable only for the same measured product.

    Never key an account rate on quantity, customer, group UUID or currency.
    Keep the product family, dimensions, option, treatment and unit distinct.
    A missing quantity or an inspection has no purchasable unit.
    """
    unit = UNITS.get(row['unit'])
    key = row['key']
    if (group not in ('hardware','materials','work') or not unit or not (row['name'] or '').strip()
            or row['qty'] is None or row['qty'] <= 0 or row['rate'] is not None
            or key.startswith(('drilling-unverified:', 'edge-plan:', 'cut-missing:', 'unmeasured:',
                               'ms161:check:', 'ms161:stock:', 'note:', 'shared:', 'special-hinge:'))
            or key == 'lighting-fit'):
        return None
    # These are pending choices, even if a known number of handles or
    # runners was requested. Do not reuse a rate across unresolved variants.
    if group == 'hardware' and any(marker in row['name'] for marker in (
            '(модель требует выбора)', 'L-?', 'подобрать по толщине плиты')):
        return None
    identity = [group, scope if scope is not None else key, row['name'], unit, row.get('article'), row.get('reason')]
    raw = json.dumps(identity, default=str, sort_keys=True, ensure_ascii=False, separators=(',', ':'))
    digest = hashlib.sha256(raw.encode()).hexdigest()
    prefix = {'pa02':'Modus PA 02', 'partition':'Перегородка Modus'}.get(key.partition(':')[0])
    label = prefix+' · '+row['name'] if prefix else row['name']
    return {'key': f'line:{group}:{unit}:{digest}', 'sheet_area': None, 'label': label}


def stock_price_key(kind, variant, *dimensions, article=None):
    try:
        ident = str(UUID(variant))
        fields = [kind, ident, *(format(Decimal(str(value)).normalize(), 'f') for value in dimensions)]
        if article is not None:
            fields.append(article)
        return material_price_key(':'.join(fields))
    except ValueError:
        return None


class EstimateMarket:
    def __init__(self, currency, account_currency, prices, load_exchange):
        self.currency = currency
        self.account_currency = account_currency
        self.prices = prices
        self.load_exchange = load_exchange
        self.exchange = None

    def apply(self, groups, overrides, *, installation):
        """Resolve the entered native price before markup, then use one FX snapshot."""
        selected = []
        currencies = {self.currency}
        if installation:
            currencies.add('BYN')
        for rows in groups.values():
            for row in rows.values():
                edit = row.pop('priceable', None)
                source, rate, native = 'catalogue', row['rate'], 'BYN'
                if edit:
                    allowed = [UNITS[row['unit']]]
                    if edit['sheet_area'] is not None:
                        allowed.append('sheet')
                    override = None
                    for scope, book in (('project', overrides), ('account', self.prices)):
                        candidate = book.get(edit['key'])
                        if candidate and candidate['unit'] in allowed:
                            source, override = scope, candidate
                            break
                    if override:
                        rate = Decimal(str(override['amount']))
                        native = override['currency']
                        if override['unit'] == 'sheet':
                            rate /= edit['sheet_area']
                        if edit.get('label') and row['key'].startswith(('special-front:', 'manualOpeningBand:', 'thin-finish')):
                            row['verification'] = row['reason']
                        row['reason'] = None
                        row['source'] = 'Мой прайс' if source == 'account' else 'Цена для этой сметы'
                        row['checked'] = None
                        row.pop('reference', None)
                    row['price_edit'] = {
                        'key': edit['key'], 'allowed_units': allowed,
                        'unit': override['unit'] if override else allowed[0],
                        'amount': format(Decimal(str(override['amount'])).normalize(), 'f') if override else None,
                        'currency': native if override else self.account_currency,
                        'source': 'missing' if rate is None else source,
                    }
                    if edit.get('label'):
                        row['price_edit']['label'] = edit['label']
                if rate is not None:
                    selected.append((row, rate, native))
                    currencies.add(native)
        if len(currencies) > 1 and self.exchange is None:
            self.exchange = self.load_exchange(currencies)
        for row, rate, native in selected:
            row['rate'] = self.convert(rate, native)
        return self.exchange.metadata() if len(currencies) > 1 else None

    def convert(self, amount, native):
        return amount if native == self.currency else self.exchange.convert(amount, native, self.currency)
