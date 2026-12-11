"""Account currencies and official dated NBRB rates, quoted in BYN per unit."""
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal, DecimalException
import json
from threading import Lock
from time import monotonic
from typing import Literal, get_args
from zoneinfo import ZoneInfo

import httpx
from psycopg.types.json import Jsonb


Currency = Literal['BYN', 'USD', 'EUR', 'PLN', 'RUB']
CURRENCIES = frozenset(get_args(Currency))
FOREIGN_CURRENCIES = CURRENCIES - {'BYN'}
NBRB_API = 'https://api.nbrb.by/exrates/rates'
MINSK = ZoneInfo('Europe/Minsk')
REFRESH_BACKOFF_SECONDS = 300
_refresh_lock = Lock()
_next_refresh_attempt = 0.0
_recent_official = None


class RatesUnavailable(ValueError):
    pass


def default_currency(value) -> Currency:
    return value if isinstance(value, str) and value in CURRENCIES else 'BYN'


@dataclass(frozen=True)
class ExchangeRates:
    date: date | None
    rates: dict[str, Decimal]
    stale: bool = False

    def convert(self, amount, source: Currency, target: Currency) -> Decimal:
        value = Decimal(str(amount))
        if source == target:
            return value
        try:
            return value * self.rates[source] / self.rates[target]
        except KeyError as exc:
            raise RatesUnavailable('Exchange rate unavailable') from exc

    def metadata(self):
        if self.date is None:
            return None
        return {'source': 'NBRB', 'date': self.date.isoformat(), 'stale': self.stale,
                'rates': {key: str(value) for key, value in sorted(self.rates.items())}}


def _business_day():
    return datetime.now(MINSK).date()


def _normalise(payload, day):
    if not isinstance(payload, list):
        raise ValueError('Invalid rate list')
    rates = {'BYN': Decimal(1)}
    dates = set()
    for row in payload:
        if not isinstance(row, dict):
            raise ValueError('Invalid rate record')
        code = row.get('Cur_Abbreviation')
        if code not in FOREIGN_CURRENCIES:
            continue
        scale = row['Cur_Scale']
        value = Decimal(str(row['Cur_OfficialRate']))
        if code in rates or type(scale) is not int or scale < 1 or not value.is_finite() or value <= 0:
            raise ValueError('Invalid official rate')
        rates[code] = value / scale
        dates.add(datetime.fromisoformat(row['Date']).date())
    if set(rates) != CURRENCIES or len(dates) != 1 or max(dates) > day:
        raise ValueError('Incomplete or inconsistent official rates')
    return ExchangeRates(dates.pop(), rates)


def _download(day):
    response = httpx.get(NBRB_API, params={'periodicity': 0},
                         timeout=httpx.Timeout(2.5), follow_redirects=False)
    response.raise_for_status()
    return _normalise(json.loads(response.content, parse_float=Decimal), day)


def _saved_rates(conn, day):
    row = conn.execute('''SELECT rate_date, rates FROM mf_pricing_exchange_rates
        WHERE rate_date<=%s ORDER BY rate_date DESC LIMIT 1''', (day,)).fetchone()
    if row:
        return ExchangeRates(row['rate_date'], {key: Decimal(value) for key, value in row['rates'].items()},
                             stale=row['rate_date'] < day)
    return None


def rates_for(conn, currencies) -> ExchangeRates:
    """Use the official day or the latest known dated snapshot during a provider outage."""
    global _next_refresh_attempt, _recent_official
    if len(set(currencies)) <= 1:
        return ExchangeRates(None, {'BYN': Decimal(1)})
    day = _business_day()
    saved = _saved_rates(conn, day)
    if saved and not saved.stale:
        return saved
    with _refresh_lock:
        if (not _recent_official or _recent_official.date != day) and monotonic() >= _next_refresh_attempt:
            _next_refresh_attempt = monotonic() + REFRESH_BACKOFF_SECONDS
            try:
                incoming = _download(day)
            except (httpx.HTTPError, ValueError, TypeError, KeyError, DecimalException):
                incoming = None
            if incoming and (not _recent_official or incoming.date >= _recent_official.date):
                _recent_official = incoming
        recent = _recent_official
    if recent and recent.date <= day and (not saved or recent.date > saved.date):
        # A quote may have fetched the rates in a transaction that later rolled back.
        conn.execute('''INSERT INTO mf_pricing_exchange_rates(rate_date,rates) VALUES (%s,%s)
            ON CONFLICT (rate_date) DO NOTHING''',
            (recent.date, Jsonb({key: str(rate) for key, rate in recent.rates.items()})))
        return ExchangeRates(recent.date, recent.rates, stale=recent.date < day)
    if saved:
        return saved
    raise RatesUnavailable('Official exchange rates unavailable')
