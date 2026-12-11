from datetime import date
from decimal import Decimal
from uuid import uuid4

import httpx
import pytest

from backend.v2 import pricing_currency as fx
from backend.v2.db import transaction
from tests.stage03.test_api import PASSWORD, api, login, settings


DAY = date(2026, 12, 11)
RATES = {'BYN': '1', 'USD': '3', 'EUR': '3.2', 'PLN': '0.75', 'RUB': '0.034'}


class RateStore:
    def __init__(self, rows=()):
        self.rows = dict(rows)
        self.selected = None

    def execute(self, query, values):
        if query.startswith('SELECT'):
            [on] = values
            available = [day for day in self.rows if day <= on]
            self.selected = max(available) if available else None
            return self
        day, wrapped = values
        self.rows[day] = wrapped.obj

    def fetchone(self):
        return ({'rate_date': self.selected, 'rates': self.rows[self.selected]} if self.selected else None)


@pytest.fixture
def rate_clock(monkeypatch):
    monkeypatch.setattr(fx, '_business_day', lambda: DAY)
    monkeypatch.setattr(fx, '_next_refresh_attempt', 0)
    monkeypatch.setattr(fx, '_recent_official', None)


def test_official_rates_account_for_units_and_convert_from_native_amount(rate_clock, monkeypatch):
    records = [{'Cur_Abbreviation': code, 'Cur_Scale': scale, 'Cur_OfficialRate': official,
                'Date': DAY.isoformat()+'T00:00:00'}
               for code, scale, official in [('USD', 1, '3'), ('EUR', 1, '3.2'), ('PLN', 10, '7.5'), ('RUB', 100, '3.4')]]
    store = RateStore()
    monkeypatch.setattr(fx, '_download', lambda day: fx._normalise(records, day))
    rates = fx.rates_for(store, ['PLN', 'EUR'])
    assert rates.convert('120', 'PLN', 'EUR') == Decimal('28.125')
    assert rates.convert('200', 'RUB', 'BYN') == Decimal('6.8')
    assert rates.convert('120', 'PLN', 'PLN') == Decimal('120')
    assert rates.metadata() == {'source':'NBRB','date':'2026-12-11','stale':False,'rates':RATES}
    assert store.rows == {DAY: RATES}
    with pytest.raises(ValueError, match='Incomplete'):
        fx._normalise(records[:-1], DAY)


def test_offline_rate_has_its_own_date_and_same_currency_works_without_provider(rate_clock, monkeypatch):
    attempts = []

    def offline(day):
        attempts.append(day)
        raise httpx.ConnectError('offline')

    monkeypatch.setattr(fx, '_download', offline)
    store = RateStore({date(2026, 12, 10):RATES, date(2026, 12, 12):RATES}.items())
    assert fx.rates_for(None, ['PLN']).convert('120', 'PLN', 'PLN') == Decimal('120')
    assert not attempts
    for _ in range(2):
        assert fx.rates_for(store, ['BYN','USD']).metadata()['date'] == '2026-12-10'
        assert fx.rates_for(store, ['BYN','USD']).metadata()['stale']
    assert attempts == [DAY]
    with pytest.raises(fx.RatesUnavailable):
        fx.rates_for(RateStore(), ['BYN','USD'])


def test_fetched_rate_is_persisted_if_the_first_quote_rolled_back(rate_clock, monkeypatch):
    fetches = []

    def download(day):
        fetches.append(day)
        return fx.ExchangeRates(day, {key: Decimal(value) for key, value in RATES.items()})

    monkeypatch.setattr(fx, '_download', download)
    fx.rates_for(RateStore(), {'PLN', 'EUR'})
    committed = RateStore()
    fx.rates_for(committed, {'PLN', 'EUR'})
    assert committed.rows == {DAY: RATES}
    assert fetches == [DAY]
    monkeypatch.setattr(fx, '_recent_official', None)
    assert fx.rates_for(committed, {'PLN', 'EUR'}).metadata()['date'] == DAY.isoformat()


def test_currency_registration_and_private_prices_survive_login_and_remain_owner_scoped(api, settings, monkeypatch):
    monkeypatch.setenv('MF_EMAIL_PROVIDER','fake')
    endpoint = '/api/v2/account/material-prices'

    def member(currency=None):
        email = f'{uuid4().hex}@example.invalid'
        body = {'email':email,'password':PASSWORD, **({'currency':currency} if currency else {})}
        response = api.post('/api/v2/auth/register',json=body)
        assert response.status_code == 201, response.text
        assert response.json()['currency'] == (currency or 'BYN')
        with transaction(settings) as conn:
            conn.execute('UPDATE mf_users SET email_verified_at=now() WHERE email=%s',(email,))
        login(api,email)
        return email

    first = member('PLN')
    assert api.get('/api/v2/auth/me').json()['currency'] == 'PLN'
    assert api.patch('/api/v2/auth/currency',json={'currency':'LTL'}).status_code == 422
    assert api.patch('/api/v2/auth/currency',json={'currency':'EUR'}).json() == {'currency':'EUR'}

    catalogue = api.get(endpoint, params={'missing':True, 'limit':100}).json()
    row = next(item for item in catalogue['items'] if 'sheet' in item['units'])
    patch = {key:row[key] for key in ('key','name','article')}
    patch.update(unit='sheet', amount='120.25', currency='PLN')
    assert api.put(endpoint, json=patch).json()['amount'] == '120.25'
    assert api.put(endpoint, json={**patch,'amount':'-0.01'}).status_code == 422
    assert api.put(endpoint, json={**patch,'unit':'m'}).status_code == 422
    search = {'q':row['article'] or row['name'],'limit':100}

    def saved():
        return next(item for item in api.get(endpoint,params=search).json()['items'] if item['key']==row['key'])

    assert saved()['amount'] == '120.25'
    member()
    assert api.get('/api/v2/auth/me').json()['currency'] == 'BYN'
    assert saved()['amount'] is None
    login(api,first)
    assert api.get('/api/v2/auth/me').json()['currency'] == 'EUR'
    assert saved()['currency'] == 'PLN'
    assert api.put(endpoint,json={**patch,'unit':'m2','amount':'65'}).json()['unit'] == 'm2'
    assert saved()['amount'] == '65'
    assert api.put(endpoint,json={**patch,'amount':None}).json()['amount'] is None
    assert saved()['amount'] is None
