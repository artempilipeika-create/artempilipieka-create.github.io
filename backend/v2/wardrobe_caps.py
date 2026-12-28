"""Verify the lengths, layers and joints of real shared ceiling panels."""
from .wardrobe_plinth import local


def require(valid):
    if not valid:
        raise ValueError('Проверьте длину, положение, стыки и состав общей закладной в разделе «Шкафы вдоль стены».')


def near(a, b):
    return abs(a-b) < .001


def span(meta, parts, *, strip=False):
    s = meta.spec
    a = s.surround
    cap = a.cap if a else None
    require(s.recipe in ('shelves', 'divided') and not (s.kitchenModel or s.coupeMS161 or s.desk or s.dresser))
    require(cap and (cap.shape in ('flat', 'double', 'vertical', 'angle') or strip and cap.shape=='strip')
            and (strip or not cap.seam))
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


_strip_names = {'upper': {'trim-cap-strip-top', 'trim-cap-board-0-strip', 'trim-cap-decor-0-strip'},
                'lower': {'trim-lower-board', 'trim-lower-decor'}}


def _strip_span(meta, parts, role):
    s = meta.spec
    require(s.surround and s.recipe in ('shelves', 'divided') and not (s.kitchenModel or s.coupeMS161 or s.desk or s.dresser))
    if role=='upper':
        start, end, y, face = span(meta, parts, strip=True)
        cap=s.surround.cap
        if cap.shape=='strip':
            key='trim-cap-'+('decor' if cap.finish=='front' else 'board')+'-0-strip'
            height,fixing=cap.height,cap.fixing
        else:
            require(cap.stripHeight)
            key='trim-cap-strip-top'
            start-=cap.gapLeft or 0
            end+=cap.gapRight or 0
            face+=(cap.inset or 0)-(cap.stripInset or 0)
            height,fixing=cap.stripHeight,cap.stripSettings and cap.stripSettings.fixing
    else:
        lower = s.surround.lower
        left, right = parts.get('left'), parts.get('right')
        require(lower and left and right and left.rotation == right.rotation == meta.position.rotation)
        start, end = local(left)[0]-left.width/2, local(right)[0]+right.width/2
        require(near(end-start, s.width))
        start+=lower.gapLeft or 0
        end-=lower.gapRight or 0
        key='trim-lower-'+('board' if lower.finish=='body' else 'decor')
        height,fixing=lower.height,lower.fixing
        y=meta.position.elevation_mm+s.body_floor-s.elevation-(lower.gap or 0)-height
        front=local(left)[1]+left.depth/2
        faces=[local(p)[1]+p.depth/2 for name,p in parts.items()
               if p.blank_axis=='front' and not name.startswith('mezz-')]
        face=max([front+18]+faces)+(lower.projection or 0)
    require(end-start>=100 and (not fixing or fixing.kind=='manual'))
    return start,end,y,face-9,key,height


def _validate_strips(group, parts, role):
    spans={id_: _strip_span(meta,parts[id_],role) for id_,meta in group.items()}
    ids=sorted(spans,key=lambda id_:spans[id_][0])
    base=group[ids[0]]
    limit=base.row.trimRuns[role].limit
    _,_,level,z,key,height=spans[ids[0]]
    runs=[]
    for i,id_ in enumerate(ids):
        m=group[id_]
        lo,hi,bottom,plane,name,h=spans[id_]
        setting=m.row.trimRuns[role]
        require(setting.limit==limit and hi-lo<=limit and (i+1<len(ids) or not setting.breakAfter))
        require(m.position.rotation==base.position.rotation and m.row.wall==base.row.wall)
        require(near(level,bottom) and near(z,plane) and name==key and h==height)
        if i:
            require(near(spans[ids[i-1]][1],lo))
        if not i or group[ids[i-1]].row.trimRuns[role].breakAfter or hi-spans[runs[-1][0]][0]>limit:
            runs.append([])
        runs[-1].append(id_)
    starts={run[0]:run for run in runs}
    material=None
    for id_ in ids:
        run=starts.get(id_)
        require(_strip_names[role].intersection(parts[id_])==({key} if run else set()))
        if not run:
            continue
        lo,hi=spans[id_][0],spans[run[-1]][1]
        b=parts[id_][key]
        if sheet:=(base.row.sheets or {}).get(role):
            require(sheet.contains(b,limit))
        require((b.blank_cap_run or [id_])==run and b.rotation==base.position.rotation)
        require(b.blank_axis=='back' and b.blank_thickness_mm==18 and b.blank_width_mm==height)
        x,actual_z=local(b)
        require(near(b.width,hi-lo) and near(b.elevation_mm,level) and near(x,(lo+hi)/2) and near(actual_z,z))
        require(not any((b.blank_machining,b.blank_cutouts,b.blank_hook,b.blank_binding,b.blank_edge_overrides,
                         b.production_note,b.blank_site_trim,b.blank_lamination,b.blank_ceiling_step)))
        finish=(b.body_variant_id,b.blank_edge_code,b.blank_edge_thickness_mm,b.blank_grain)
        require(material is None or material==finish)
        material=finish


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
            role=next((k for k,names in _strip_names.items() if name in names),None)
            if role:
                require(role in (meta.row.trimRuns or {}))
            else:
                require(meta.row.capLimit and name.startswith(('trim-cap-board-0-', 'trim-cap-decor-0-')))
        parts.setdefault(meta.group_id, {})[name] = item

    for group in groups.values():
        require(len(group) >= 2)
        row=next(iter(group.values())).row
        roles=set(row.trimRuns or {})
        require(all(set(m.row.trimRuns or {})==roles and m.row.capLimit==row.capLimit for m in group.values()))
        require(all(m.row.sheets==row.sheets for m in group.values()))
        for role in roles:
            _validate_strips(group,parts,role)
        if not row.capLimit:
            continue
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
            actual = {key for key in parts[id_] if key.startswith(('trim-cap-board-', 'trim-cap-decor-')) and key not in _strip_names['upper']}
            require(actual == (set(layers) if run else set()))
            if not run:
                continue
            lo, hi = spans[id_][0], spans[run[-1]][1]
            for key, (axis, width, level, z) in layers.items():
                p = parts[id_][key]
                if sheet:=(base.row.sheets or {}).get('cap'):
                    require(sheet.contains(p,base.row.capLimit))
                require((p.blank_cap_run or [id_]) == run and p.rotation == base.position.rotation)
                require(p.blank_axis == axis and p.blank_thickness_mm == thickness and p.blank_width_mm == width)
                require(near(p.width, hi-lo) and near(p.elevation_mm, level))
                x, actual_z = local(p)
                require(near(x, (lo+hi)/2) and near(actual_z, z))
                require(not any((p.blank_machining, p.blank_cutouts, p.blank_hook, p.blank_binding, p.blank_edge_overrides,
                                 p.production_note, p.blank_site_trim, p.blank_lamination, p.blank_ceiling_step)))
                material = p.body_variant_id, p.blank_edge_code, p.blank_edge_thickness_mm, p.blank_grain
                require(finishes.setdefault(key, material) == material)
