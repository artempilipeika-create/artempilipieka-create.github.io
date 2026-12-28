"""One source of AKS lift choices for scene validation and hardware lists."""

from math import ceil
import json
from pathlib import Path


CATALOGUE = json.loads((Path(__file__).parent / 'cabinet_assets/planner/kitchen-loft-hardware.json').read_text('utf-8'))


def lift_choice(upper, width, height):
    mass = upper.get('massKg') or width * height * 18 * 700 / 1e9
    if upper.get('liftMass'):
        parts = upper['liftMass']
        base = parts.get('panelG')
        if base is None:
            base = width * height * 18 * parts['density'] / 1e6
        mass = (base + sum(parts[key] for key in ('glassG', 'profileG', 'handleG', 'extraG'))) / 1000
        if not 0.1 <= mass <= 22:
            raise ValueError('Проверьте массу створки антресоли с комплектующими.')
    side = upper.get('springSide')
    counts = [2 if side == 'both' else 1] if side else ([2] if upper['leaves'] == 1 else [1, 2])
    for count in counts:
        for sku, spring in sorted(CATALOGUE['springs'].items(), key=lambda p: (p[1]['mount'], p[1]['force'])):
            mount = CATALOGUE['mounts'][spring['mount']]
            if upper.get('spring') and upper['spring'] != sku or upper['height'] - 36 < mount['clearHeight']:
                continue
            if spring['force'] >= ceil(mass * 9.81 * height * 1.1 / (2 * mount['movingDrop'] * count)):
                return sku, spring['force'], count
    raise ValueError('Проверьте высоту проёма и усилие газлифтов антресоли.')


def rod_lift_mounts(upper, width):
    """Resolve the leaf edges bearing springs, in the same order as upperLeaves."""
    data = upper.model_dump(exclude_none=True)
    n = upper.leaves
    edges = [width*i/n if n<=2 else int(width*i/n+0.5) for i in range(n+1)]
    for i,(left,right) in enumerate(zip(edges,edges[1:])):
        hand = upper.side if n==1 else 'right' if i==n-1 or n==4 and i==1 else 'left'
        name = 'mezz-door-'+(str(i)+'-' if 0<i<n-1 else '')+hand
        span = right-left-3
        if not 160<=span<=1200 or not upper.push:
            raise ValueError('Проверьте размеры и открывание подъёмного фасада антресоли.')
        sku,_,count = lift_choice(data,span,upper.height-3)
        spring = CATALOGUE['springs'][sku]
        mount = CATALOGUE['mounts'][spring['mount']]
        sides = ('left','right') if count==2 else (upper.springSide or hand,)
        for side in sides:
            j = i+int(side=='right')
            key = 'left' if j==0 else 'right' if j==n else 'divider' if j==n/2 else 'divider-'+str(j)
            host = key if upper.sharedSides and j in (0,n) else 'mezz-'+key
            yield name,side,host,edges[j],left,right,mount


def validate_lift_settings(upper, width):
    if not upper or upper.openFront or not (upper.springSide or upper.liftMass or upper.liftAngle):
        return
    row = upper.model_dump(exclude_none=True)
    leaves = upper.leaves
    def mark(i):
        value = width * i / leaves
        return value if leaves <= 2 else int(value + 0.5)
    for i in range(leaves):
        lift_choice(row, mark(i + 1) - mark(i) - 3, upper.height - 3)
