"""Validate persisted shelf relationships independently of the browser."""

from math import ceil

from .assistant_model import ROD_CATALOGUE
from .upper_lift import rod_lift_mounts


def local_point(item, rotation):
    x, z = item.x, item.z
    return {0: (x, z), 90: (z, -x), 180: (-x, -z), 270: (-z, x)}[rotation]


def _validate_post_ranges(roof, zone, by_id):
    """Verify every end and actual host of a stepped set of partitions."""
    spec=roof.assistant_carcass.spec
    prefix=str(roof.assistant_carcass.group_id)+':'
    floor=roof.elevation_mm+roof.height-spec.height
    section,level=zone.section,zone.level
    low,high=spec.niche_bounds(section,True)[level]
    limits,bridges=(zone.post_layout(low,high,spec.thickness) if zone.postRanges
                    else ([(low,high)]*(len(zone.columns)-1),{}))
    widths=zone.spans(spec.clear_widths()[section])
    ids=[prefix+('left' if not section else 'divider-'+str(section-1))]
    ids.extend(prefix+f'niche-{section}-{level}'+(f'-{j}' if j else '')+'-divider' for j in range(len(limits)))
    ids.append(prefix+('right' if section+1==spec.sections else 'divider-'+str(section)))
    supports=[by_id.get(key) for key in ids]
    if any(not p or p.rotation!=roof.rotation or p.blank_axis!='side' for p in supports):
        raise ValueError('У перегородки отсутствует опорная стойка.')
    for (a,b),post in zip(limits,supports[1:-1]):
        if post.width!=(zone.postStock or 18) or post.height!=b-a or post.elevation_mm!=floor+a:
            raise ValueError('Границы перегородки расходятся с её размерами.')
    for left,right,width in zip(supports,supports[1:],widths):
        lx,_=local_point(left,roof.rotation)
        rx,_=local_point(right,roof.rotation)
        if abs(rx-right.width/2-lx-left.width/2-width)>.001:
            raise ValueError('Ширина проёма не совпадает с положением стоек.')

    def shelf(key, indices, y):
        panel=by_id.get(prefix+key)
        binding=panel and panel.blank_binding
        if (not binding or (binding.left_id,binding.right_id)!=tuple(ids[i] for i in indices) or
                panel.blank_axis!='horizontal' or panel.elevation_mm!=floor+y):
            raise ValueError('Проверьте высоту и опорные стойки полки между перегородками.')
        return panel
    for key,(a,b,y) in bridges.items():
        panel=shelf(key,[a,b],y)
        if key.endswith(('-top','-bottom')):
            _,owner,end=key.rsplit('-',2)
            fit=(spec.partFits or {}).get(key)
            method=(fit and fit.shelfFixing) or getattr(zone.postRanges[int(owner)],end+'Fixing')
            if method and panel.blank_shelf!='board/'+method:
                raise ValueError('Крепёж опорной полки отличается от выбранного в анкете.')
        if (panel.height!=spec.thickness or key.endswith(('-top','-bottom')) and (
                panel.blank_shelf not in ('board/cam_dowel','board/confirmat','board/confirmat_dowel') or
                panel.blank_binding.gap_left_mm or panel.blank_binding.gap_right_mm)):
            raise ValueError('Требуется закреплённая опорная полка под перегородку.')
    sides=[(low,high),*limits,(low,high)]
    for i,col in enumerate(zone.columns):
        base=max(sides[i][0],sides[i+1][0])
        ceiling=min(sides[i][1],sides[i+1][1])
        openings=col.openings(base,ceiling,spec.thickness)
        for j,(_,y) in enumerate(openings[:-1]):
            panel=shelf(f'shelf-niche-{section}-{level}-{i}-{j}',[i,i+1],y)
            if panel.height!=openings[j+1][0]-y:
                raise ValueError('Толщина полки не совпадает с высотами проёмов.')
    if not zone.branches:
        return
    nodes,cells,anchors=zone.nested_layout(spec.clear_widths()[section],low,high,spec.thickness)
    pairs={i:(i,i+1) for i in range(len(widths))}
    x=local_point(supports[0],roof.rotation)[0]+supports[0].width/2
    for ident,(slot,axis,a,b) in nodes.items():
        key=prefix+f'niche-{section}-{level}-{100+ident}-divider'
        post=by_id.get(key)
        if (not post or post.rotation!=roof.rotation or post.blank_axis!='side' or post.width!=(zone.postStock or 18)
                or post.height!=b-a or post.elevation_mm!=floor+a or abs(local_point(post,roof.rotation)[0]-x-axis)>.001):
            raise ValueError('Размер или положение вложенной перегородки расходится с её проёмом.')
        left,right=pairs[slot]
        pivot=len(ids)
        ids.append(key)
        for side,indices in enumerate(((left,pivot),(pivot,right))):
            c=100+ident*2+side
            pairs[c]=indices
            rooms=cells[c][3]
            for k,(_,y) in enumerate(rooms[:-1]):
                panel=shelf(f'shelf-niche-{section}-{level}-{c}-{k}',indices,y)
                if panel.height!=rooms[k+1][0]-y:
                    raise ValueError('Толщина полки во вложенной нише не совпадает с проёмом.')
    for c,k in anchors:
        p=by_id[prefix+f'shelf-niche-{section}-{level}-{c}-{k}']
        if p.blank_shelf not in ('board/cam_dowel','board/confirmat','board/confirmat_dowel') or p.blank_binding.gap_left_mm or p.blank_binding.gap_right_mm:
            raise ValueError('Для вложенной перегородки нужна закреплённая полка из ЛДСП.')


def _validate_builtin_rods(cabinet, by_id):
    spec = cabinet.spec
    prefix = str(cabinet.group_id)+':'
    removed = set(spec.builtIn.omit)
    key = next((k for k in ('top', 'left', 'right') if k not in removed), 'divider-0')
    host = by_id.get(prefix+key)
    if not host or not host.assistant_carcass or host.assistant_carcass.spec != spec:
        raise ValueError('Не найдена несущая деталь встроенного шкафа со штангой.')
    widths = spec.clear_widths()
    base = spec.panel_thickness('bottom')
    origin = host.elevation_mm - (spec.height-spec.panel_thickness('top') if key=='top'
                                  else base if key=='divider-0' else 0)
    rear = local_point(host, host.rotation)[1] - host.depth/2
    for rod in spec.rods:
        n = rod.section
        left = by_id.get(prefix+('left' if not n else f'divider-{n-1}'))
        right = by_id.get(prefix+('right' if n+1==spec.sections else f'divider-{n}'))
        if any(not p or p.rotation!=host.rotation or p.blank_axis!='side' or not p.assistant_carcass
               or p.assistant_carcass.group_id!=cabinet.group_id or p.assistant_carcass.spec!=spec for p in (left,right)):
            raise ValueError('У штанги отсутствует опорная стойка.')
        lx, lz = local_point(left, host.rotation)
        rx, rz = local_point(right, host.rotation)
        if abs(rx-lx-(left.width+right.width)/2-widths[n])>.001:
            raise ValueError('Фактическое расстояние между стойками не соответствует длине штанги.')
        low, high = spec.niche_bounds(n,True)[rod.level]
        y = origin+(high-rod.offset if rod.anchor=='top' else low+rod.offset)
        usable = spec.depth-((spec.dividerSetback or 1) if spec.sections>1 else 0)
        z = rear+(rod.fromBack if rod.fromBack is not None else usable/2)
        ymin, ymax, zmin, zmax = ROD_CATALOGUE[rod.article]['bounds']
        for panel, center in ((left,lz),(right,rz)):
            if (panel.elevation_mm>y+ymin or panel.elevation_mm+panel.height<y+ymax
                    or center-panel.depth/2>z+zmin+.001 or center+panel.depth/2<z+zmax-.001):
                raise ValueError('Положение держателя штанги выходит за границы стойки.')


def _validate_upper_rod_lift(cabinet, by_id):
    """Verify the actual supports, including spring mounts shared by two leaves."""
    spec=cabinet.spec
    u=spec.surround.upper
    prefix=str(cabinet.group_id)+':'
    roof=by_id.get(prefix+'mezz-top')
    if not roof or roof.blank_axis!='horizontal' or roof.height!=18:
        raise ValueError('Для антресоли со штангой нужна крыша 18 мм.')
    x,z=local_point(roof,roof.rotation)
    left=x-spec.width/2
    front=z+roof.depth/2
    base=roof.elevation_mm-u.height+36

    def support(key,axis):
        p=by_id.get(prefix+key)
        if (not p or p.rotation!=roof.rotation or p.blank_axis!=axis or not p.assistant_carcass
                or p.assistant_carcass.group_id!=cabinet.group_id or p.assistant_carcass.spec!=spec):
            raise ValueError('Не найдена деталь антресоли со штангой. Проверьте опоры и фасады.')
        return p

    bottom=support('mezz-bottom','horizontal')
    bx,bz=local_point(bottom,roof.rotation)
    top=support('top','horizontal')
    tx,tz=local_point(top,roof.rotation)
    if (bottom.height!=18 or bottom.elevation_mm+18!=base or top.elevation_mm+18!=bottom.elevation_mm
            or abs(bx-x)>.001 or abs(tx-x)>.001 or abs(bz+bottom.depth/2-front)>.001
            or abs(tz+top.depth/2+(u.bodyDepth or spec.depth)-spec.depth-front)>.001
            or bottom.width!=spec.width-36 or roof.width!=spec.width-36):
        raise ValueError('Проверьте стык 18 + 18 мм, дно и крышу антресоли.')
    posts=spec.upper_rod_posts()
    for key,axis in posts:
        p=support(key,'side')
        px,pz=local_point(p,roof.rotation)
        if (p.width!=18 or abs(px-left-axis)>.001 or abs(pz+p.depth/2-front)>.001
                or p.elevation_mm>base or p.elevation_mm+p.height<roof.elevation_mm):
            raise ValueError('Стойка антресоли не совпадает с опорой штанги или газлифта.')
    for name,side,host,_,a,b,mount in rod_lift_mounts(u,spec.width):
        door=support(name,'front')
        dx,dz=local_point(door,roof.rotation)
        if (abs(dx-left-(a+b)/2)>.001 or abs(dz-front-11)>.001 or door.depth!=18
                or door.width!=b-a-3 or door.height!=u.height-3 or abs(door.elevation_mm-base+16.5)>.001):
            raise ValueError('Проверьте положение подъёмной створки антресоли.')
        p=support(host,'side')
        px,pz=local_point(p,roof.rotation)
        fixed_z=front+2-mount['setback']
        fixed_y=roof.elevation_mm-mount['fixedDrop']
        if (abs(fixed_z-pz)+12>p.depth/2+.001 or fixed_y-12<p.elevation_mm or fixed_y+12>p.elevation_mm+p.height
                or abs(px+(24 if side=='left' else -24)-dx)+8>door.width/2
                or roof.elevation_mm-mount['movingDrop']-16<door.elevation_mm):
            raise ValueError('Крепление газлифта выходит за опорную деталь.')
    rear=ceil(u.groove.offset+u.groove.width) if u.groove else spec.rear_clearance if spec.back else 18
    depth=(u.bodyDepth or spec.depth)-rear
    openings=[]
    for section,((lhs,a),(rhs,b)) in enumerate(zip(posts,posts[1:])):
        count=(u.shelfCounts or [])[section] if section<len(u.shelfCounts or []) else 0
        levels=(u.shelfHeights or {}).get(str(section)) or [
            18*j+int((u.height-36-18*count)*(j+1)/(count+1)+.5) for j in range(count)]
        for index,h in enumerate(levels):
            shelf=support(f'mezz-shelf-{section}-{index}','horizontal')
            sx,sz=local_point(shelf,roof.rotation)
            binding=shelf.blank_binding
            if (not binding or binding.left_id!=prefix+lhs or binding.right_id!=prefix+rhs
                    or abs(sx-left-(a+b)/2)>.001 or abs(sz+shelf.depth/2-front+52)>.001
                    or shelf.height!=18 or shelf.width!=b-a-20 or shelf.elevation_mm!=base+h):
                raise ValueError('Проверьте полки антресоли. Штанга и газлифт зависят от положения полок.')
        openings.append(levels)
    for r in u.rods:
        levels=openings[r.section]
        low=levels[r.level-1]+18 if r.level else 0
        high=levels[r.level] if r.level<len(levels) else u.height-36
        y=base+(high-r.offset if r.anchor=='top' else low+r.offset)
        z=front-depth+(r.fromBack if r.fromBack is not None else depth/2)
        y0,y1,z0,z1=ROD_CATALOGUE[r.article]['bounds']
        if z+z1>front-120+.001:
            raise ValueError('Оставьте перед штангой 120 мм для газлифта и петель.')
        for key,_ in posts[r.section:r.section+2]:
            p=support(key,'side')
            _,pz=local_point(p,roof.rotation)
            if (z+z0<pz-p.depth/2-.001 or z+z1>pz+p.depth/2+.001
                    or y+y0<p.elevation_mm or y+y1>p.elevation_mm+p.height):
                raise ValueError('Держатель штанги антресоли выходит за границы стойки.')


def validate_bindings(items):
    fitted = {c.group_id:c for item in items if (c:=item.assistant_carcass) and c.spec.builtIn and c.spec.rods}
    lifts = {c.group_id:c for item in items if (c:=item.assistant_carcass) and c.spec.surround and
             (u:=c.spec.surround.upper) and u.rods and not u.openFront and u.opening=='lift'}
    if not fitted and not lifts and not any(item.blank_binding or item.assistant_carcass and item.item_id.endswith(':top') and
                              any(z.branches or z.postStock for z in item.assistant_carcass.spec.nicheSplits or []) for item in items):
        return
    by_id = {item.item_id: item for item in items}
    if len(by_id) != len(items):
        raise ValueError('Идентификаторы деталей с привязками должны быть уникальны.')
    for cabinet in fitted.values():
        _validate_builtin_rods(cabinet, by_id)
    for cabinet in lifts.values():
        _validate_upper_rod_lift(cabinet, by_id)
    for item in items:
        binding = item.blank_binding
        if not binding:
            continue
        left, right = by_id.get(binding.left_id), by_id.get(binding.right_id)
        if (not left or not right or left is right or any(
                support.module_type != 'blank' or support.blank_axis != 'side' or support.blank_binding
                for support in (left, right))):
            raise ValueError('Для полки нужны две разные боковые стойки.')
        if item.rotation != left.rotation or left.rotation != right.rotation:
            raise ValueError('Поворот полки должен совпадать с поворотом обеих стоек.')
        lx, lz = local_point(left, item.rotation)
        rx, rz = local_point(right, item.rotation)
        start = lx + left.width / 2 + binding.gap_left_mm
        end = rx - right.width / 2 - binding.gap_right_mm
        x, z = local_point(item, item.rotation)
        if item.blank_length_mm != end - start or x != (start + end) / 2 or abs(z - lz - binding.depth_offset_mm) > .00001:
            raise ValueError('Длина или положение полки не соответствует привязке к стойкам.')
        if binding.gola_flush:
            prefix=item.item_id.rsplit(':',1)[0]+':'
            side=by_id.get(prefix+'left')
            if (not side or side.rotation!=item.rotation or not all(s.item_id.startswith(prefix) for s in (left,right)) or
                    abs(z+item.depth/2+(binding.gola_setback_mm or 0)-local_point(side,item.rotation)[1]-side.depth/2)>.001):
                raise ValueError('Проверьте отступ полки над Gola от переднего торца боковины.')
        for support, center_z in ((left, lz), (right, rz)):
            if (z - item.depth / 2 < center_z - support.depth / 2 - .00001 or
                    (not binding.gola_flush and z + item.depth / 2 > center_z + support.depth / 2) or
                    z - item.depth / 2 >= center_z + support.depth / 2 or
                    (item.elevation_mm or 0) < (support.elevation_mm or 0) or
                    (item.elevation_mm or 0) + item.height > (support.elevation_mm or 0) + support.height):
                raise ValueError('Полка выходит за глубину или высоту опорной стойки.')

    for roof in items:
        cabinet=roof.assistant_carcass
        if cabinet and roof.item_id==str(cabinet.group_id)+':top':
            for zone in cabinet.spec.nicheSplits or []:
                if zone.postRanges or zone.branches or zone.postStock:
                    _validate_post_ranges(roof,zone,by_id)
        if not cabinet or not cabinet.spec.rods or roof.item_id!=str(cabinet.group_id)+':top' or not cabinet.spec.has_grip_at_shelf():
            continue
        spec=cabinet.spec
        prefix=str(cabinet.group_id)+':'
        for rod in spec.rods:
            key=f'shelf-{rod.section}-'
            origin=roof.elevation_mm+roof.height-spec.height
            bottom,top=spec.niche_bounds(rod.section,True)[rod.level]
            low,high=origin+bottom,origin+top
            lower=by_id.get(prefix+key+str(rod.level-1))
            upper=by_id.get(prefix+key+str(rod.level))
            if lower:low=lower.elevation_mm+lower.height
            if upper:high=upper.elevation_mm
            if rod.nested is not None or rod.bridge:
                zone=next(z for z in spec.nicheSplits if z.section==rod.section and z.level==rod.level)
                low,high,_=zone.hardware_space((low-origin,high-origin),spec.thickness,spec.clear_widths()[rod.section],rod)
                low+=origin
                high+=origin
            elif rod.column is not None:
                column=f'{prefix}shelf-niche-{rod.section}-{rod.level}-{rod.column}-'
                below=by_id.get(column+str(rod.opening-1))
                above=by_id.get(column+str(rod.opening))
                if below:low=below.elevation_mm+below.height
                if above:high=above.elevation_mm
            axis=high-rod.offset if rod.anchor=='top' else low+rod.offset
            min_y,max_y,*_=ROD_CATALOGUE[rod.article]['bounds']
            if axis+min_y<low or axis+max_y>high:
                raise ValueError('Держатель штанги выходит за границы установленной полки.')
