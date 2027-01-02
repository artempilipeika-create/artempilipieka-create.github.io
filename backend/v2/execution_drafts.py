"""Prevent workshop documents from being generated for incomplete executions."""


DRAFT_REASONS = {
    'sink-u-drawer': 'Проверьте положение сифона на объекте и присадку Blum LEGRABOX M перед выпуском.',
    'corner-mechanism': 'Нужно подтвердить выбранный механизм, бленду, открывание и присадку по монтажной схеме.',
    'laundry': 'Сверьте реальные модели машин, зазоры, воздухозабор и доступ к коммуникациям перед выпуском.',
}


def reference_geometry(item):
    draft = item.get('draft_execution') or {}
    part = item['item_id'].rsplit(':',1)[-1]
    return ((draft.get('kind') == 'laundry' and part in {'laundry-washer','laundry-dryer'}) or
            (draft.get('kind') == 'corner-mechanism' and part.startswith('titan-basket-')))


def hinge_release_error(spec):
    """Draft-only door applications may be quoted, never sent to machining."""
    for setting in ((spec.get('front') or {}).get('hinges') or {}).values():
        special = setting.get('special')
        if special:
            kind = special['kind']
            if special.get('production') and not spec.get('kitchenModel'):
                from .assistant_model import SpecialFront
                SpecialFront.model_validate(special)
                continue
            if kind=='thin' and not 8 <= special['thickness'] <= 14:
                deficit = max(8-special['thickness'],special['thickness']-14)
                return f'EXPANDO T · толщина вне диапазона 8–14 мм на {deficit} мм.'
            return {
                'glass':'CRISTALLO · подтвердите стекло, клеевые площадки и схему фиксации.',
                'mirror':'CRISTALLO · подтвердите покрытие зеркала и клеевые площадки.',
                'thin':'EXPANDO T · подтвердите материал, толщину и карту обработки тонкого фасада.',
                'fold':'Складная дверь · проверьте две створки, основную петлю и межфасадную присадку.',
            }[kind]
        if setting['article'] in ('71T0550','71T0650','71T0750'):
            width=setting.get('railWidth')
            if not width:
                return 'MINI · укажите ширину сплошной стойки рамки.'
            # Distances from inside support face measured on the pinned 71T0550.
            required=spec['thickness']-1.5+18 if setting['article']=='71T0550' else 35
            if width<required:
                return f'MINI · до габарита чашки не хватает {required-width:g} мм. Расширьте стойку.'
    return None


def check_special_group(scene, meta):
    spec = meta.get('spec') or {}
    prefix = meta['group_id']+':'
    upper=(spec.get('surround') or {}).get('upper')
    if upper and not spec.get('kitchenModel') and not upper.get('frame'):
        from .three_d_document import _upper_hardware
        doors=[i for i in scene['items'] if i['item_id'].startswith(prefix+'mezz-door-')]
        if len(doors)!=upper['leaves']:
            raise ValueError('Проверьте количество створок антресоли.')
        for door in doors:
            _, error=_upper_hardware(door, door['item_id'][len(prefix):], upper, (upper.get('push') or {}).get('article'))
            if error:
                raise ValueError(error)
    for key, setting in ((spec.get('front') or {}).get('hinges') or {}).items():
        p = setting.get('special') or {}
        if not p.get('production'):
            continue
        panels = {i['item_id']: i for i in scene['items'] if (i.get('assistant_carcass') or {}).get('group_id')==meta['group_id']}
        leaf = panels.get(prefix+key) or {}
        if leaf.get('blank_axis')!='front' or leaf.get('depth')!=p['thickness']:
            raise ValueError('Проверьте толщину и наличие специального фасада.')
        if p['kind']!='fold':
            if leaf.get('blank_front_material')!=p['material'] or leaf.get('blank_edge_code')!='0000':
                raise ValueError('Проверьте материал фасада Blum без ПВХ.')
            continue
        other = panels.get(prefix+'fold-return-'+key) or {}
        if (other.get('blank_axis')!='side' or other.get('width')!=18 or other.get('depth')!=p['returnWidth']
                or other.get('height')!=leaf['height'] or other.get('rotation')!=leaf['rotation']
                or other.get('elevation_mm')!=leaf['elevation_mm'] or other.get('blank_edge_code')!='1111'
                or leaf.get('width')!=spec['width']-3+50):
            raise ValueError('Для складной двери 79T8500 нужны обе створки по схеме.')
        dx = (1 if key.endswith('-left') else -1)*(leaf['width']/2+10)
        dz = 10+p['returnWidth']/2
        for _ in range(leaf['rotation']//90):
            dx, dz = -dz, dx
        if abs(other['x']-leaf['x']-dx)>.01 or abs(other['z']-leaf['z']-dz)>.01:
            raise ValueError('Проверьте привязку второй створки к основной двери.')


def require_complete_executions(scene):
    checked = set()
    for item in scene.get('items') or ():
        meta = item.get('assistant_carcass') or {}
        if meta and meta.get('group_id') not in checked:
            if (meta.get('spec') or {}).get('sinkDrawer'):
                from .sink_drawers import check_sink_group
                check_sink_group(scene,meta)
            reason = hinge_release_error(meta.get('spec') or {})
            if reason:
                raise ValueError(f"{meta.get('name') or item.get('name') or 'Модуль'} · {reason}")
            check_special_group(scene, meta)
            checked.add(meta.get('group_id'))
        draft = item.get('draft_execution')
        if draft:
            name = (item.get('assistant_carcass') or {}).get('name') or item.get('name') or 'Модуль'
            reason = DRAFT_REASONS[draft['kind']]
            raise ValueError(f'{name} · {reason}')
