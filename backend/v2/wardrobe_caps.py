"""Verify the lengths, layers and joints of real shared ceiling panels."""
from .wardrobe_plinth import local


def require(valid):
    if not valid:
        raise ValueError('Проверьте длину, положение, стыки и состав общей закладной в разделе «Шкафы вдоль стены».')


def near(a, b):
    return abs(a-b) < .001


def span(meta, parts):
    s = meta.spec
    a = s.surround
    cap = a.cap if a else None
    require(s.recipe in ('shelves', 'divided') and not (s.kitchenModel or s.coupeMS161 or s.desk or s.dresser))
    require(cap and cap.shape in ('flat', 'double', 'vertical', 'angle') and not cap.seam)
    left, right = parts.get('left'), parts.get('right')
    require(left and right and left.rotation == right.rotation == meta.position.rotation)
    start, end = local(left)[0]-left.width/2, local(right)[0]+right.width/2
    require(near(end-start, s.width))

    def width(side):
        return 0 if not side or cap.fit != 'over' else 18 if side.kind == 'end' else side.width

    start += (cap.gapLeft or 0) - width(a.left)
    end += width(a.right) - (cap.gapRight or 0)
    require(end-start >= 100)
    y = meta.position.elevation_mm+s.assembly_top-s.elevation-cap.height
    # Use the actual topmost fronts, including the independent mezzanine.
    prefix = 'mezz-door-' if a.upper else 'door-'
    doors = [b for key, b in parts.items() if key.startswith(prefix) and b.blank_axis == 'front']
    if doors:
        top = max(p.elevation_mm+p.height for p in doors)
        face = max(local(p)[1]+p.depth/2 for p in doors if near(p.elevation_mm+p.height, top))
    elif a.upper:
        roof = parts.get('mezz-top')
        require(roof and a.upper.openFront)
        face = local(roof)[1]+roof.depth/2
    else:
        # Without doors the drawing reserves the closed front, or the real
        # plane of external drawer fronts if they project further.
        front = local(left)[1]+left.depth/2
        face = max([front+18]+[local(p)[1]+p.depth/2 for p in parts.values() if p.blank_axis == 'front'])
    return start, end, y, face-(cap.inset or 0)


def validate_row_caps(items):
    groups, parts = {}, {}
    for item in items:
        meta = item.assistant_carcass
        key = meta.row.capGroup if meta and meta.row else None
        if not key:
            require(not item.blank_cap_run)
            continue
        group = groups.setdefault(key, {})
        require(group.setdefault(meta.group_id, meta) == meta)
        name = item.item_id.removeprefix(str(meta.group_id)+':')
        if item.blank_cap_run:
            require(name.startswith(('trim-cap-board-0-', 'trim-cap-decor-0-')))
        parts.setdefault(meta.group_id, {})[name] = item

    for group in groups.values():
        require(len(group) >= 2)
        spans = {id_: span(m, parts[id_]) for id_, m in group.items()}
        ids = sorted(spans, key=lambda id_: spans[id_][0])
        base = group[ids[0]]
        cap = base.spec.surround.cap
        thickness = cap.stock or 18
        _, _, y, face = spans[ids[0]]
        prefix = 'trim-cap-'+('decor' if cap.finish == 'front' else 'board')+'-0-'
        layers = {}
        if cap.shape in ('vertical', 'angle'):
            layers[prefix+'vertical'] = ('back', cap.height, y, face-thickness/2)
        if cap.shape != 'vertical':
            depth = cap.depth-(thickness if cap.shape == 'angle' else 0)
            layers[prefix+'flat'] = ('horizontal', depth, y, face-cap.depth+depth/2)
            if cap.shape == 'double':
                layers[prefix+'upper'] = ('horizontal', depth, y+18, face-depth/2)

        # Recompute the same greedy split, respecting deliberate breaks at posts.
        runs = []
        for i, id_ in enumerate(ids):
            m = group[id_]
            c = m.spec.surround.cap
            require(c.stock == cap.stock and c.panel == cap.panel)
            require((c.shape, c.depth, c.height, c.finish, c.edge) == (cap.shape, cap.depth, cap.height, cap.finish, cap.edge))
            require(m.position.rotation == base.position.rotation and m.row.wall == base.row.wall and m.row.capLimit == base.row.capLimit)
            lo, hi, bottom, plane = spans[id_]
            require(near(y, bottom) and near(face, plane) and hi-lo <= m.row.capLimit)
            if i:
                require(near(spans[ids[i-1]][1], lo))
            if not i or group[ids[i-1]].row.capBreakAfter or hi-spans[runs[-1][0]][0] > m.row.capLimit:
                runs.append([])
            runs[-1].append(id_)
        expected = {run[0]: run for run in runs}
        finishes = {}
        for id_ in ids:
            run = expected.get(id_)
            actual = {key for key in parts[id_] if key.startswith(('trim-cap-board-', 'trim-cap-decor-'))}
            require(actual == (set(layers) if run else set()))
            if not run:
                continue
            lo, hi = spans[id_][0], spans[run[-1]][1]
            for key, (axis, width, level, z) in layers.items():
                p = parts[id_][key]
                require((p.blank_cap_run or [id_]) == run and p.rotation == base.position.rotation)
                require(p.blank_axis == axis and p.blank_thickness_mm == thickness and p.blank_width_mm == width)
                require(near(p.width, hi-lo) and near(p.elevation_mm, level))
                x, actual_z = local(p)
                require(near(x, (lo+hi)/2) and near(actual_z, z))
                require(not any((p.blank_machining, p.blank_cutouts, p.blank_hook, p.blank_binding, p.blank_edge_overrides,
                                 p.production_note, p.blank_site_trim, p.blank_lamination, p.blank_ceiling_step)))
                material = p.body_variant_id, p.blank_edge_code, p.blank_edge_thickness_mm, p.blank_grain
                require(finishes.setdefault(key, material) == material)
