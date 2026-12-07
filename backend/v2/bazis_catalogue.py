"""Validated BAZIS cards for the existing immutable catalogue publisher."""
from collections import Counter, defaultdict
from datetime import date
from decimal import Decimal
import re
from typing import Annotated, Literal

from pydantic import Field, StringConstraints, model_validator

from .auth_api import StrictModel
from .catalogue_model import canonical, dimension, fingerprint, stable
from .material_visuals import bazis_swatches, visual_manufacturer, visual_metadata


PROFILE = 'bazis_snapshot_v1'
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=400)]
Size = Annotated[Decimal, Field(gt=0, le=100_000, decimal_places=4, allow_inf_nan=False)]
Amount = Annotated[Decimal, Field(gt=0, le=1_000_000, decimal_places=8, allow_inf_nan=False)]
Family = Literal['board', 'HDF', 'DVP', 'MDF', 'facade', 'glass', 'countertop', 'wall_panel', 'edge']
UNIT_NAMES = {
    'm2': 'м²', 'm': 'пог. м', 'km': 'пог. км', 'piece': 'шт.',
}


class Card(StrictModel):
    bazis_id: int = Field(strict=True, gt=0)
    name: Text
    article: Text | None = None
    manufacturer: Text | None = None
    decor: Text | None = None
    structure: Text | None = None
    family: Family
    group: list[Text] = Field(min_length=1, max_length=10)
    classes: list[Annotated[str, StringConstraints(pattern=r'^M[0-9]+$')]] = Field(max_length=8)
    length: Size | None = None
    width: Size
    thickness: Size
    designation: Annotated[str, StringConstraints(max_length=800)] | None = None
    decor_matches: list[Text] = Field(default_factory=list, max_length=100)
    unit: Literal['m2', 'm', 'km', 'piece']
    amount: Amount | None = None
    swatch: Annotated[str, StringConstraints(pattern=r'^(bazis-[0-9a-f]{24}\.webp|user-[0-9a-f]{24}\.(webp|jpg|png))$')] | None = None

    @model_validator(mode='after')
    def valid_geometry_and_unit(self):
        if self.family == 'edge':
            if self.unit not in {'m', 'km', 'piece'} or self.unit == 'piece' and self.length is None:
                raise ValueError('Edge requires a linear unit or a known piece length')
        elif self.length is None or self.unit not in (
            {'m2', 'm', 'piece'} if self.family in {'countertop', 'wall_panel'} else {'m2', 'piece'}
        ):
            raise ValueError('Material requires sheet geometry and a supported unit')
        if self.swatch and (self.family == 'edge' or self.swatch not in bazis_swatches()):
            raise ValueError('Unknown catalogue swatch')
        return self


class Snapshot(StrictModel):
    currency: Literal['BYN']
    source_date: date
    cards: list[Card] = Field(min_length=1, max_length=12_000)

    @model_validator(mode='after')
    def unique_source_cards(self):
        if len({card.bazis_id for card in self.cards}) != len(self.cards):
            raise ValueError('Duplicate BAZIS card ID')
        return self


def exact_code(value):
    return ' '.join((canonical(value) or '').upper().split())


def article_code(item):
    article = exact_code(item.get('article'))
    thickness = dimension(item.get('thickness'))
    suffix = re.search(r'\s*\((\d+(?:[.,]\d+)?)\s*(?:ММ)?\)$', article)
    if suffix and dimension(suffix[1]) == thickness:
        article = article[:suffix.start()]
    # Spacing and the size suffix vary between the old and new exports.
    # The complete structure is part of the key, including PO versus PE.
    return article.replace(' ', '')


def physical_key(item, include_length=True):
    code = article_code(item)
    identity = code or exact_code(item['name'])
    return (item['kind'], bool(code), identity, dimension(item['thickness']),
            dimension(item['width']), dimension(item.get('length')) if include_length else None)


def price_term(card, source_date):
    if card.amount is None:
        return None
    rate, unit = card.amount, card.unit
    if card.family == 'edge':
        if unit == 'km':
            rate /= 1000
        elif unit == 'piece':
            rate *= 1000 / card.length
        unit = 'm'
    elif unit == 'piece':
        unit = 'sheet'
    return {
        'amount': format(rate.quantize(Decimal('0.00000001')).normalize(), 'f'),
        'unit': unit, 'currency': 'BYN', 'source': 'БАЗИС-Мебельщик',
        'date': source_date.isoformat(),
    }


def normalize_snapshot(source, sha256, namespace, previous):
    previous_exact, previous_edges = defaultdict(list), defaultdict(list)
    for item in previous:
        previous_exact[physical_key(item)].append(item)
        if item['kind'] == 'edge' and article_code(item):
            previous_edges[physical_key(item, False)].append(item)

    records, classes = [], Counter()
    incoming = [(card, {
        'kind': 'edge' if card.family == 'edge' else 'material',
        'name': card.name, 'article': card.article, 'manufacturer': card.manufacturer,
        'family': card.family, 'group': card.group, 'classes': sorted(set(card.classes)),
        'length': dimension(card.length), 'width': dimension(card.width),
        'thickness': dimension(card.thickness), 'unit': UNIT_NAMES[card.unit],
        'designation': card.designation, 'source_namespace': namespace,
        'bazis_id': card.bazis_id, 'decor': card.decor, 'structure': card.structure,
        'decor_matches': sorted(set(map(exact_code, card.decor_matches))),
    }) for card in source.cards]
    exact_counts = Counter(physical_key(item) for _, item in incoming)
    edge_counts = Counter(physical_key(item, False) for _, item in incoming if item['kind'] == 'edge')
    retained = set()
    for row, (card, item) in enumerate(incoming, 2):
        external = f'bazis:{card.bazis_id}'
        classes[' '.join(item['classes'])] += 1
        key = physical_key(item)
        candidates = previous_exact[key] if exact_counts[key] == 1 else []
        if not candidates and item['kind'] == 'edge' and article_code(item):
            key = physical_key(item, False)
            if edge_counts[key] == 1:
                candidates = previous_edges[key]
        identity = 'variant' if item['kind'] == 'material' else 'edge'
        id_field = f'{identity}_id'
        matched = candidates[0] if len(candidates) == 1 else None
        if matched and (brand := visual_manufacturer(matched)) and item['manufacturer']:
            if exact_code(item['manufacturer']) != brand:
                matched = None
        # A roll may have acquired a real stock length. Prefer an exact physical
        # match and never reuse one site's ID for two variants in a new release.
        if matched and matched[id_field] in retained:
            matched = None
        if matched:
            sig = matched['identity_signature']
            item[id_field] = matched[id_field]
            retained.add(matched[id_field])
            if identity == 'variant':
                item['material_id'] = matched['material_id']
                if visuals := visual_metadata(matched):
                    item['visual'] = visuals
        else:
            sig = fingerprint([external, physical_key(item)])
            item[id_field] = stable(namespace, identity, sig)
            if identity == 'variant':
                item['material_id'] = stable(namespace, 'material', sig)
        if card.swatch:
            visual = bazis_swatches()[card.swatch]
            if not item.get('visual', {}).get('texture_url') or visual.get('texture_url'):
                item['visual'] = visual
        if price := price_term(card, source.source_date):
            item['bazis_price'] = price
        item['identity_signature'] = sig
        values = {
            'A': card.article, 'B': card.name, 'C': item['unit'],
            'D': str(card.amount) if card.amount is not None else None,
            'E': item['length'], 'F': item['width'], 'G': item['thickness'],
            'H': card.designation, 'J': ' '.join(item['classes']), 'L': external,
        }
        records.append({
            'raw_row_id': stable(sha256 + namespace, 'raw', ['БАЗИС', row]),
            'sheet': 'БАЗИС', 'row': row, 'raw': values,
            'cells': {column: {'value': value} for column, value in values.items()},
            'signature': sig, 'normalized': item, 'disposition': 'published',
            'reason': 'retained_bazis_variant' if matched else 'validated_bazis_card',
        })
    return records, dict(classes)
