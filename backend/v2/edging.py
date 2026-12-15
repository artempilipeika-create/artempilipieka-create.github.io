"""One set of edging rules for 3D quotations, cutting orders and workshop notes."""
from decimal import Decimal

NARROW_MM = Decimal(60)
SEED_BOOK = '04000000-0000-4000-8000-000000000002'
SOURCE = 'Тимбел · 14.09.2026 · с НДС'
# Service only, BYN per net metre. Use the printed prices, including 3.92 in rows 26–27.
# Rows 32–33 and 36–37 have one price per width for either adhesive.
RATES = {
    # operation: (3D key, title, EVA, PUR)
    'edge_normal': ('edgeNormal', 'Оклейка 22/23 мм', '2.24', '2.71'),
    'edge_thick': ('edgeThick', 'Оклейка 42/43 мм', '3.92', '5.21'),
    'edge_complex': ('edgeComplex', 'Сложная оклейка 22/23 мм', '7.82', '7.82'),
    'edge_complex_thick': ('edgeComplexThick', 'Сложная оклейка 42/43 мм', '15.61', '15.61'),
    'edge_postforming': ('edgePostforming', 'Оклейка постформинга', '7.22', '7.22'),
}
EDGE_OPERATIONS = {}
DEFAULT_RATES = {}
for _base, (_key, _title, _eva, _pur) in RATES.items():
    EDGE_OPERATIONS.update({_base: _key, _base + '_pur': _key + 'Pur'})
    DEFAULT_RATES.update({_base: Decimal(_eva), _base + '_pur': Decimal(_pur)})


def settings_for(item, part=None):
    spec = (item.get('assistant_carcass') or {}).get('spec') or {}
    return item.get('edging') or spec.get('edging') or (part or {}).get('edging')


def operation(length, width, wide, adhesive, *, postforming=False):
    if adhesive not in ('eva', 'pur'):
        raise ValueError('Unknown edging adhesive')
    if min(length, width) < NARROW_MM:
        base = 'edge_complex_thick' if wide else 'edge_complex'
    elif postforming:
        base = 'edge_postforming'
    else:
        base = 'edge_thick' if wide else 'edge_normal'
    return base + '_pur' if adhesive == 'pur' else base


def title(key):
    return RATES[key.removesuffix('_pur')][1] + (' · PUR' if key.endswith('_pur') else ' · EVA')


def cut_note(detail):
    if detail.get('edge_adhesive') == 'pur' and any(a.get('edge') for a in detail['edges'].values()):
        return 'Клей PUR'
    return ''


def apply_defaults(tariffs, book_id):
    # The sealed original seed predates the EVA/PUR split. Keep later approved rates,
    # and snapshot the exact source and amount for each new service in the calculation.
    for key, amount in DEFAULT_RATES.items():
        if str(book_id) == SEED_BOOK or key not in tariffs:
            tariffs[key] = dict(entry_id=None, amount=amount, source=SOURCE, currency='BYN', unit='m')


def current_rates(conn):
    rows = conn.execute("""SELECT b.book_id, e.operation, e.amount FROM mf_calculation_defaults d
        JOIN mf_tariff_books b ON b.book_id=d.tariff_book_id
        JOIN mf_tariff_entries e ON e.book_id=b.book_id
        WHERE d.singleton AND b.effective_from<=now() AND (b.effective_to IS NULL OR b.effective_to>now())
          AND e.operation=ANY(%s)""", (list(EDGE_OPERATIONS),))
    return {row['operation']: row['amount'] for row in rows if str(row['book_id']) != SEED_BOOK}


def with_rates(book, rates, source='Тарифы МФ'):
    # Do not mutate the cached price book when applying an administrator's overrides.
    ops = dict(book['operations'])
    for key, amount in rates.items():
        ops[EDGE_OPERATIONS[key]] = dict(name=title(key), unit='м', price=str(amount), source=source)
    return {**book, 'operations': ops}
