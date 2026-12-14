"""Private BYN sheet prices for specific cards of an immutable BAZIS release."""
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from functools import lru_cache
import os
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator


Money = Annotated[Decimal, Field(gt=0, max_digits=12, decimal_places=2, allow_inf_nan=False)]
CardId = Annotated[int, Field(strict=True, gt=0)]


class PriceGroup(BaseModel):
    model_config = ConfigDict(extra='forbid', hide_input_in_errors=True)
    m2: Money
    sheet: Money
    cards: list[CardId] = Field(min_length=1)


class SheetPriceList(BaseModel):
    model_config = ConfigDict(extra='forbid', hide_input_in_errors=True)
    release: UUID
    namespace: str = Field(min_length=1, max_length=80)
    currency: Literal['BYN']
    source_date: date
    length: CardId
    width: CardId
    groups: list[PriceGroup] = Field(min_length=1)

    @model_validator(mode='after')
    def consistent(self):
        area = Decimal(self.length * self.width) / 1_000_000
        seen = set()
        for group in self.groups:
            if (group.sheet / area).quantize(Decimal('.01'), rounding=ROUND_HALF_UP) != group.m2:
                raise ValueError('Sheet and area prices disagree')
            for key in group.cards:
                if key in seen:
                    raise ValueError('A card has more than one price')
                seen.add(key)
        return self


@lru_cache(maxsize=1)
def _read(raw):
    book = SheetPriceList.model_validate_json(raw)
    prices = {}
    for group in book.groups:
        rate = dict(amount=str(group.m2), sheet_amount=str(group.sheet), unit='m2',
                    currency=book.currency, source='Прайс Мартин Форест', date=book.source_date.isoformat())
        for card in group.cards:
            prices[(book.namespace, card, str(book.length), str(book.width))] = rate
    return str(book.release), prices


def for_release(release):
    raw = os.environ.get('MF_SHEET_PRICE_LIST')
    if not raw:
        return {}
    target, prices = _read(raw)
    return prices if target == str(release) else {}


def lookup(prices, item):
    if not prices or item.get('kind') != 'material' or item.get('family') not in ('board', 'MDF'):
        return None
    key = (item.get('source_namespace'), item.get('bazis_id'), item.get('length'), item.get('width'))
    return prices.get(key)
