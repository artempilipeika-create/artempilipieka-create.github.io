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
            if kind=='thin' and not 8 <= special['thickness'] <= 14:
                deficit = max(8-special['thickness'],special['thickness']-14)
                return f'EXPANDO T · толщина вне диапазона 8–14 мм на {deficit} мм.'
            return {
                'glass':'CRISTALLO · подтвердите стекло, клеевые площадки и схему фиксации.',
                'mirror':'CRISTALLO · подтвердите покрытие зеркала и клеевые площадки.',
                'thin':'EXPANDO T · подтвердите материал, толщину и карту обработки тонкого фасада.',
                'fold':'Складная дверь · проверьте две створки, основную петлю и межфасадную присадку.',
            }[kind]
        if setting['article']=='71T0550':
            width=setting.get('railWidth')
            if not width:
                return 'MINI · укажите ширину сплошной стойки рамки.'
            # Distances from inside support face measured on the pinned 71T0550.
            required=spec['thickness']-1.5+18
            if width<required:
                return f'MINI · до габарита чашки не хватает {required-width:g} мм. Расширьте стойку.'
    return None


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
            checked.add(meta.get('group_id'))
        draft = item.get('draft_execution')
        if draft:
            name = (item.get('assistant_carcass') or {}).get('name') or item.get('name') or 'Модуль'
            reason = DRAFT_REASONS[draft['kind']]
            raise ValueError(f'{name} · {reason}')
