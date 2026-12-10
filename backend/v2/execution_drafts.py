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


def require_complete_executions(scene):
    for item in scene.get('items') or ():
        draft = item.get('draft_execution')
        if draft:
            name = (item.get('assistant_carcass') or {}).get('name') or item.get('name') or 'Модуль'
            reason = DRAFT_REASONS[draft['kind']]
            raise ValueError(f'{name} · {reason}')
