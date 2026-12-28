"""Manager-only projections of settled invoice lines, separate from the signed quote."""
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP


def _money(value):
    return int((Decimal(str(value))*100).to_integral_value(rounding=ROUND_HALF_UP))


def _entries(sources):
    # A missing measurement has no defensible share of a lump sum. Keep such a
    # row common unless it has only one source.
    weights = defaultdict(Decimal)
    measured = True
    for source, qty in sources:
        target = (source[0] or '') if source else ''
        weights[target] += Decimal(str(qty or 0))
        measured &= qty is not None
    if not weights or not measured and len(weights)>1:
        return {'': Decimal(1)}, False
    if not measured or not sum(weights.values()):
        return {next(iter(weights)) if len(weights)==1 else '': Decimal(1)}, False
    return weights, True


def _distribute(weights, cents):
    total = sum(weights.values())
    cumulative = Decimal(0)
    previous = 0
    for ident, weight in weights.items():
        cumulative += weight
        if cents is None:
            yield ident, None
        else:
            amount = int((cumulative*cents/total).to_integral_value(rounding=ROUND_HALF_UP))
            yield ident, amount-previous
            previous = amount


class EstimateDetails:
    def __init__(self):
        self.layouts = []
        self.profiles = {}

    def sheet(self, key, plan, parts):
        # Keep a continuous grain set in one fixed rectangle. The plan already
        # contains the actual kerf between the members of each such set.
        choices = {p['detail_id'] for p in parts if p['rotation'] and p['grain']=='none'}
        blocks, members, positions = [], [], []
        for sheet in plan['sheets']:
            sets = defaultdict(list)
            rectangles = []
            for p in sheet['placements']:
                if p.get('grain_group'):
                    sets[p['grain_group']].append(p)
                else:
                    rectangles.append([float(p['x']),float(p['y']),len(blocks)])
                    members.append([p['detail_id']])
                    blocks.append([float(p['length']), float(p['width']), p['detail_id'] in choices])
            for group in sets.values():
                def span(axis, dim):
                    return max(float(i[axis])+float(i[dim]) for i in group)-min(float(i[axis]) for i in group)
                rectangles.append([min(float(i['x']) for i in group),min(float(i['y']) for i in group),len(blocks)])
                members.append([i['detail_id'] for i in group])
                blocks.append([round(span('x','length'),6),round(span('y','width'),6),False])
            positions.append(rectangles)
        self.layouts.append(dict(key=key, count=plan['estimated_sheet_count'], blocks=blocks,
            positions=positions, members=members, planHash=plan['plan_hash'], lowerBound=plan['area_lower_bound'],
            cutMetres=float(plan['cut_metres']),
            length=float(plan['sheet']['length']),width=float(plan['sheet']['width']),
            usableLength=float(plan['usable_length']),usableWidth=float(plan['usable_width']),
            kerf=float(plan['kerf_mm']),trim={k:float(v) for k,v in plan['trim'].items()}))

    def projection(self, result, sources, *, physical=False):
        # The row index is local to this exact response. Never use a displayed
        # position to address saved prices, which have stable independent keys.
        owners = defaultdict(list)
        for group, section in result['groups'].items():
            for index, row in enumerate(section['rows']):
                key = group,row.get('key')
                origins = sources.get(key,())
                if physical:
                    # The normal estimate selects the scene owner. For the register use the
                    # original panel ID, which can be a child of a single kitchen module.
                    origins = [((s[1],) if s and len(s)>1 else s, qty) for s,qty in origins]
                weights, measured = _entries(origins)
                if key in self.profiles:
                    weights, measured = _entries([((item,),span) for span,item in self.profiles[key]])
                    measured = False
                cents = None if row['amount'] is None else _money(row['amount'])
                for ident, share in _distribute(weights, cents):
                    qty = float(weights[ident]) if measured else None
                    owners[ident].append([group,index,share,qty])
        return dict(parts=[dict(id=k,lines=v) for k,v in owners.items()], sheets=self.layouts)
