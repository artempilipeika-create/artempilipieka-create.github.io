"""Modus 2026, pp. 74-79 and 136-141. A separate, editable cutting and hardware schedule."""
import json
from decimal import Decimal
from pathlib import Path
from typing import Annotated, Literal

from pydantic import Field, model_validator

from .auth_api import StrictModel

_data = json.loads((Path(__file__).parent / 'cabinet_assets/planner/modus-kitchen.json').read_text('utf8'))
CATALOG = {k: {**_data['profiles'][v['baseCode']], **v} for k, v in _data['items'].items()}
Size = Annotated[float, Field(gt=0, le=6000, allow_inf_nan=False, strict=True)]
End = Literal['plain', 'capInside', 'capOutside', 'cornerInside', 'cornerOutside']


class KitchenModus(StrictModel):
    sku: str = Field(max_length=20)
    color: str = Field(pattern=r'^A\d\d$')
    host: str | None = Field(default=None, min_length=1, max_length=256)
    count: int = Field(default=1, ge=1, le=100, strict=True)
    span: Size
    mode: Literal['inner','outer','raw'] = 'raw'
    width: Size | None = None
    thickness: Size | None = None
    height: Size | None = None
    depth: Size | None = None
    gap: Size | None = None
    ends: list[End] | None = Field(default=None, min_length=2, max_length=2)
    light: bool = Field(default=False, strict=True)
    diffuser: Literal['black','white'] | None = None
    strip: Size | None = None
    pitch: Size | None = None

    @model_validator(mode='after')
    def approved(self):
        plan(self.model_dump(exclude_none=True))
        return self


def linked(record, item):
    """Derive dimensions from the linked panel on every estimate, without changing its cut list."""
    if not record.get('host'):
        return record
    if not item:
        raise ValueError('Связанная деталь удалена. Перепривяжите профиль Modus.')
    r = dict(record)
    p = CATALOG[r['sku']]
    g = p['group']
    axis = item.get('blank_axis')
    if g in ('tw', 'rp', 'rt'):
        if axis != 'front' or item.get('blank_front_frame') or item.get('blank_front_material'):
            raise ValueError('Для ручки нужен плитный фасад.')
        if g == 'tw':
            r.update(height=item['height'], thickness=item['blank_thickness_mm'])
            if r.get('mode') == 'inner':
                r['width'] = item['width']
            else:
                r['span'] = item['width']
        elif r['span'] > item['width']:
            raise ValueError('Ручка выходит за ширину фасада.')
    elif g == 'upper':
        if (item.get('assistant_carcass') or {}).get('spec',{}).get('kitchenKB') and item['item_id'].endswith(':bottom'):
            raise ValueError('Профиль KB уже задан в шкафу.')
        if axis != 'horizontal':
            raise ValueError('Для KB нужна горизонтальная панель.')
        r.update(span=item['width'], depth=item['depth'], thickness=item['blank_thickness_mm'])
    elif g == 'vertical':
        r['span'] = item['height']
    elif g == 'lower':
        r['span'] = item['width']
    return r


def plan(r):
    """Validate a saved schedule and calculate every quantity again on the server."""
    sku, shade, span = r['sku'], r['color'], r['span']
    p = CATALOG.get(sku)
    if not p or shade not in p['colors']:
        raise ValueError('Неизвестный профиль или цвет Modus.')
    g, mode = p['group'], r.get('mode', 'raw')
    if mode != 'raw' and sku != 'TW 06' or p['fixed'] and span != p['sample']:
        raise ValueError('Проверьте длину и установку ручки Modus.')
    if r.get('ends') and g != 'lower' or r.get('pitch') is not None and g != 'rt':
        raise ValueError('Примыкания или шаг не подходят этому профилю.')
    if not r.get('light') and (r.get('diffuser') or r.get('strip')):
        raise ValueError('Выберите профиль с подсветкой.')
    cut = Decimal(str(span))
    parts = []
    def add(name, amount=1, unit='шт.', group='hardware'):
        parts.append((group,name,Decimal(str(amount))*r.get('count',1),unit))
    if g == 'tw':
        t = r.get('thickness', p['base'])
        if not (t == 16 if p['glass'] else 18 <= t <= 19 if sku == 'TW 06' else 16 <= t <= 18):
            raise ValueError('Толщина фасада не подходит профилю TW.')
        inner = mode == 'inner'
        d = 11 if inner else p['groove'][1]
        if r.get('height',720) <= p['sub'] + d or (r.get('width',span)<=span if inner else r.get('width',span)!=span):
            raise ValueError('Проверьте размеры выреза и фасада TW.')
        if mode != 'raw':
            cut -= Decimal('4' if inner else '3.4')
            add('TW 06 · заглушка '+('внутренняя' if inner else 'внешняя'),2)
        if inner:
            add('TW 06 · выборка под ручку',group='work')
        add(sku+' · паз и установка на клей',Decimal(str(span))/1000,'м','work')
        if p['glass']:
            add(sku+' · облицовка стеклом 4 мм',group='work')
    elif g == 'upper':
        if not p['seat']-.51 <= r.get('thickness',16 if sku=='KB 94' else 18) <= p['seat'] or r.get('depth',300) <= p['sub']+p['groove'][1]:
            raise ValueError('Проверьте толщину и глубину дна под KB.')
        add(sku+' · паз в дне',cut/1000,'м','work')
    elif g == 'lower':
        for end in r.get('ends',[]):
            if end=='plain':
                continue
            corner = end.startswith('corner')
            if p['led'] and corner:
                cut -= 26
            elif not p['led'] and not corner:
                cut -= 2
            elif corner:
                add(sku+' · запил 45°',group='work')
            add(f"{sku} {shade} · "+('уголок' if corner else 'заглушка')+(' внутр.' if end.endswith('Inside') else ' внеш.'))
        add('Комплект креплений KB '+p['form'],unit='компл.')
        add(sku+' · выборки в боковинах',group='work')
    elif g == 'vertical':
        if r.get('gap',30)!=30:
            raise ValueError('Оставьте зазор 30 мм под KB.')
        add(sku+' · крепление Ø4,2 по месту',unit='компл.')
    elif g == 'rt':
        if r.get('pitch',p['pitch'][0]) not in p['pitch']:
            raise ValueError('Проверьте межосевое расстояние RT.')
        add('Винт RT · сверить резьбу',2)
    elif g == 'rp':
        if p['fixed']:
            add('Саморез для RP · подобрать по толщине фасада',len(p['fix']))
        else:
            add('Крепёж RP по месту',unit='компл.')
    if not 0 < cut <= p['stock']:
        raise ValueError('Проверьте длину отрезка Modus.')
    if r.get('light'):
        dual = p.get('led')==2
        diff = r.get('diffuser','white')
        width = r.get('strip',8)
        if not p.get('led') or not 5 <= width <= (15 if dual else 10) or (dual and diff=='black'):
            raise ValueError('Подсветка не подходит этому профилю.')
        metres = cut*p['led']/1000
        add('Рассеиватель '+('16.3' if dual else '10.2')+' мм '+('чёрный' if diff=='black' else 'белый'),metres,'пог. м')
        add(f'Лента LED {width:g} мм',metres,'пог. м')
    code = (p['baseCode'] if g=='rp' and not p['fixed'] else sku)+' '+shade
    add(code,1 if p['fixed'] else cut/1000,'шт.' if p['fixed'] else 'пог. м')
    return parts


def estimate(scene, lines, upper=()):
    if not scene.get('kitchenModus') and not upper:
        return
    items = {it['item_id']:it for it in scene.get('items',[])}
    for record in upper:
        lines.owner(items.get(record['host']))
        for group,code,qty,unit in plan(record):
            lines.add(group,'modus-kitchen:'+code,'Modus · '+code,qty,unit,reason='Уточните стоимость по ведомости Modus.')
    for record in scene.get('kitchenModus') or []:
        item = items.get(record.get('host'))
        lines.owner(item)
        try:
            rows = plan(linked({k:v for k,v in record.items() if v is not None},item))
        except (ValueError, KeyError, TypeError):
            lines.add('hardware','modus-kitchen:fit:'+record['sku'],record['sku'],None,'',
                      reason='Проверьте привязку и размеры в разделе «Ручки Modus».')
            continue
        for group,code,qty,unit in rows:
            lines.add(group,'modus-kitchen:'+code,'Modus · '+code,qty,unit,reason='Уточните стоимость по ведомости Modus.')
    lines.owner(None)
