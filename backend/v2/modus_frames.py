"""Outside frame dimensions, glass, long points of the mitres and Blum load."""
import json
import math
from pathlib import Path


FRAMES = json.loads((Path(__file__).parent / 'cabinet_assets/planner/modus-frames.json').read_text('utf8'))


CATALOG = json.loads((Path(__file__).parent / 'cabinet_assets/planner/modus-options.json').read_text('utf8'))


FACTORY = json.loads((Path(__file__).parent / 'cabinet_assets/planner/modus-factory.json').read_text('utf8'))
ALL_FRAMES = {**FRAMES, **FACTORY}


def setting(item):
    spec = (item.get('assistant_carcass') or {}).get('spec') or {}
    settings = (spec.get('front') or {}).get('hinges') or {}
    return settings.get(item.get('item_id', '').split(':')[-1], {})


FLUTED = frozenset(('fluted','fluted-bronze','fluted-graphite'))


def choose_hinge(code, handle, options):
    if code not in ALL_FRAMES:
        raise ValueError('Неизвестная рамка Modus.')
    if not options:
        return ALL_FRAMES[code]['article']
    finish, glass, mount = options['finish'], options['glass'], options['mount']
    axes = handle.get('divs', [])
    if finish not in CATALOG['profiles'][code] or axes and finish not in CATALOG['accessories']:
        raise ValueError('Проверьте общую отделку рамки и разделителей.')
    if len(glass) != len(axes)+1 or any(g not in CATALOG['glass'] for g in glass):
        raise ValueError('Для каждой вставки нужно выбрать заполнение.')
    if FLUTED.intersection(glass) and code!='MF 60':
        raise ValueError('Для рифлёного стекла выберите MF 60/61/62.')
    if any((g == 'tempered') != (code == 'MF 70') for g in glass):
        raise ValueError('Для MF 70 требуется закалённое стекло 4 мм.')
    if code in FACTORY:
        if mount != 'overlay' or handle:
            raise ValueError('Проверьте посадку специальной петли Modus.')
        return FACTORY[code]['article']
    kind = 'inset' if mount == 'inner' else mount
    sku = CATALOG['hinges'][ALL_FRAMES[code]['article']].get(kind)
    if not sku:
        raise ValueError('Для этой рамки нет совместимой петли с выбранной посадкой.')
    return sku + ('-ONS' if finish in ('A25','A26') and sku in CATALOG['onyx'] else '')


def finish(item):
    return (setting(item).get('modusOptions') or {}).get('finish') or CATALOG['profiles'][item['blank_front_frame']][0]


def filling(item, index):
    types = (setting(item).get('modusOptions') or {}).get('glass')
    return types[index] if types else 'tempered' if item.get('blank_front_frame')=='MF 70' else 'clear'


def material(item, index):
    ident = filling(item, index)
    return 'Стекло' if ident == 'clear' else CATALOG['glass'][ident][0]


def checked_weight(record, setup, width, height):
    if not record or setup.modusFrame!='MF 60':
        return None
    options=setup.modusOptions
    if (record.width,record.height,record.article,record.finish,record.glass)!=(
            width,height,setup.article,options.finish if options else 'A25',options.glass[0] if options else 'clear'):
        return None
    if record.kg<(width-66)*(height-6)*.00001:
        raise ValueError('Полная масса створки меньше массы стекла.')
    return record.kg


def weight_note(item):
    # MF 60 uses four sections. Weighings are unique to a leaf and build.
    width,height=glass_size(item)
    glass=width*height*.00001
    volume=sum(p['area']*length for p,length in members('MF 60',item['width'],item['height']))
    estimate=glass+volume*.0000027
    front=item['assistant_carcass']['spec']['front']
    key=item['item_id'].split(':')[-1]
    row=(front.get('leafWeights') or {}).get(key) or {}
    measured=(row.get('width'),row.get('height'),row.get('article'),row.get('finish'),row.get('glass'))==(
        item['width'],item['height'],setting(item).get('article'),finish(item),filling(item,0))
    def kg(value):
        return f'{value:.2f}'.replace('.',',')+' кг'
    note=f"Стекло {kg(glass)}. Вместе с профилем ≈ {kg(estimate)} без крепежа. "
    return note+(f"По взвешиванию {kg(row['kg'])}." if measured else 'Взвешивание не выполнено.')


def review_note(item):
    if item.get('blank_front_frame')!='MF 60':
        return ''
    spec=(item.get('assistant_carcass') or {}).get('spec') or {}
    key=item.get('item_id','').split(':')[-1]
    fluted=filling(item,0) in FLUTED
    covered=(spec.get('feet') or {}).get('floorGapMm') is not None and not key.startswith('door-upper-')
    card=(spec.get('front') or {}).get('mf60GapMm')==2 and (setting(item).get('modusOptions') or {}).get('mount','overlay')=='overlay'
    if spec.get('kitchenModel') or not (fluted or covered or card):
        return ''
    w,h=glass_size(item)
    sheet=' Требуется длинный лист Flutes, проверьте закалку.' if fluted and (w>1650 or h>2000) else ''
    ribs=' Рёбра вертикально.' if fluted else ''
    return ('MF 62 · проверка технолога. До проверки полной массы, уплотнения и карты петли Ø35 '
            'количество петель и присадка не выпущены. Паз 5,3 мм, нужна пробная сборка.'+ribs+sheet+
            (' Зазоры по карте проекта 2 мм на сторону.' if card else ''))


def glass_size(item):
    profile = ALL_FRAMES.get(item.get('blank_front_frame'))
    dx, dy = (profile['dx'], profile['dy']) if profile else (27.5, 27.5)
    # A priced blank may still carry the 3D preview's bounding box.
    # Use the same physical pair as panel_costs, including for legacy Z1.
    if item.get('blank_width_mm') is not None and item.get('blank_length_mm') is not None:
        width, height = float(item['blank_width_mm']), float(item['blank_length_mm'])
    else:
        width, height = item['width'], item['height']
    return round(width - dx, 3), round(height - dy, 3)


def members(code, width, height):
    profile = ALL_FRAMES[code]
    for member in ('hingeStile', 'freeStile', 'rail', 'rail'):
        length = (width - profile['start'] - profile['end'] if member == 'rail'
                  else height - 2 * profile['bias'])
        yield profile[member], round(length, 3)


DIVIDERS = {'MZ 01': (19, 19), 'MZ 02': (19, 8), 'MZ 04': (50, 15), 'MZ 13': (45, 8)}
DIVIDER_AREAS = {'MZS 01': 78.81767, 'MZS 02': 24.04514}  # aluminium section, mm²


def resolved(code, height, option):
    if not option.get('even'):
        return option
    n = len(option['divs'])
    dy = ALL_FRAMES[code]['dy']
    step = (height-dy+10)/(n+1)
    return dict(option, divs=[round(dy/2-5+i*step, 3) for i in range(1, n+1)])


def handle(item):
    option = setting(item).get('modusHandle') or {}
    if option.get('even'):
        height = float(item.get('blank_length_mm') or item['height'])
        return resolved(item['blank_front_frame'], height, option)
    return option


def check_option(code, option):
    if option['style'] == 'MZ 13-01':
        if code != 'MZ 13-01' or 'row' in option or 'divs' in option or 'even' in option:
            raise ValueError('Для встроенной ручки MZ 13-01 нужно цельное стекло.')
    elif (code not in DIVIDERS or 'center' in option or not option.get('divs')
          or ('row' in option if option['style']=='MZS' else not 1 <= option.get('row',0) <= len(option['divs']))):
        raise ValueError('Для MZR выберите разделитель и совместимую рамку MZ 01, 02, 04 или 13.')
    for y in option.get('divs', []) + ([option['center']] if 'center' in option else []):
        if abs(round(y, 3) - y) > 1e-8:
            raise ValueError('Высота ручки и оси задаются с точностью до 0,001 мм.')


def rails(code, width, option):
    if not option.get('divs'):
        return
    bar, lip = DIVIDERS[code]
    spacer = 80 if bar > 19 else 0
    for i, _ in enumerate(option['divs'], 1):
        yield 'MZS 01', round(width-2*bar, 3)
        clip = width-2*lip
        if i == option.get('row'):
            if spacer:
                yield 'MZS 02', spacer
            clip -= 80+spacer
        if clip <= 0:
            raise ValueError('Не хватает места для ручки и накладки.')
        yield 'MZS 02', round(clip, 3)


def panes(item):
    width, length = glass_size(item)
    axes = handle(item).get('divs')
    if not axes:
        return [(width, length)]
    edge = ALL_FRAMES[item['blank_front_frame']]['dy']/2
    limits = [edge-5, *axes, edge+length+5]
    return [(width, round(top-bottom-10, 3)) for bottom, top in zip(limits, limits[1:])]


def glass_parts(item):
    pieces = panes(item)
    for i, (w, h) in enumerate(pieces, 1):
        kind = material(item, i-1)
        if len(pieces) == 1:
            name = item['name'] if kind == 'Стекло' else item['name']+' · '+kind
            yield item['item_id'], name, w, h
        else:
            yield f"{item['item_id']}:glass-{i}", f"{item['name']} · {kind.lower()} {i} снизу", w, h


def hinge_count(code, width, height, mass=None, option=None):
    profile = ALL_FRAMES[code]
    if not (profile.get('minW',200) <= width <= profile['maxW'] and profile['minH'] <= height <= profile['maxH']):
        raise ValueError(f"{code} · ширина створки {profile.get('minW',200)}–{profile['maxW']} мм, высота {profile['minH']}–{profile['maxH']} мм.")
    volume = sum(p['area'] * length for p, length in members(code, width, height))
    if profile['grip']:
        volume += 250 * profile['grip']['area']
    option = option or {}
    if option:
        check_option(code, option)
    option = resolved(code, height, option)
    axes = option.get('divs', [])
    if option:
        if axes:
            edge = DIVIDERS[code][0]+43
            if (axes[0] <= edge or axes[-1] >= height-edge or
                    any(b-a <= 39 for a, b in zip(axes, axes[1:]))):
                raise ValueError('Проверьте отступ разделителей от уголков и расстояние между осями.')
            volume += sum(DIVIDER_AREAS[sku]*span for sku, span in rails(code, width, option))
        else:
            center = option.get('center', height/2)
            if not max(170, height-1425) <= center <= min(height-170, 1425):
                raise ValueError('Центр хвата MZ 13-01 выходит за пределы хлыста или попадает на запил.')
    area = (width-profile['dx']) * (height-profile['dy']-10*len(axes))
    weight = max(mass or 0, area * .00001 + volume * .0000027)
    # Modus MF, pp. 62, 64, 69, 75. Check the extrusion even on Blum hinges.
    if profile.get('limitKg') and weight > profile['limitKg']:
        raise ValueError(f"{code} · превышен предел {profile['limitKg']} кг. Уменьшите створку или разделите фасад.")
    if code in FACTORY:
        from math import ceil
        return max(2, ceil(height/750)) if code == 'MF 70' else 2
    for count, (limit, kg) in enumerate(((750, 6), (1500, 12), (2000, 17), (2500, 22)), 2):
        if height <= limit and weight <= kg:
            return count
    raise ValueError(f'{code} · превышен диапазон петель Blum по массе створки.')


def operations(code):
    if code in FACTORY:
        f=FACTORY[code]['factory']
        return f'Запил 45°. Петли Modus {f}. '+{
            'MF 10':'Усиление 18 мм сверху и снизу. Проверить посадку на образце.',
            'MF 20':'Фрезеровка под петлю только на стороне MF 20.',
            'MF 50':'Готовые окна MF 52. Отрезать поровну с двух концов.',
            'MF 70':'Только безопасное стекло. Резать до закалки. Количество PIN проверить по весу.',
        }[f]
    note = 'Стыки 90°, проверить отступы на образце.' if ALL_FRAMES[code]['bias'] else 'Запил 45°.'
    if code in ('MZ 07', 'MZ 17'):
        note += ' Непрозрачная зона склейки.'
    if code in ('MZ 10', 'MZ 12'):
        note += ' Обработка торцов стекла и вклейка.'
    if code.startswith('MF '):
        note += ' Отверстия и зенковки под угловой крепёж расчётные. Проверить на образце.'
    return note + ' В сборке .b3d обработка по осям петель и крепежа.'


def read_card(value, w, h, thickness):
    # B3D/BLN input is untrusted. Rebuild a small, typed recipe, never expose
    # raw model properties, job names, paths, or any editable document data.
    def dim(t):
        return type(t) in (float, int) and 0 < t <= 3000 and math.isfinite(t) and t == round(t, 3)

    if not isinstance(value, str) or len(value) > 1024 or thickness != 4:
        return None
    try:
        raw = json.loads(value)
        if not isinstance(raw, list) or not dim(w) or not dim(h):
            return None
        version, code, width, height, side, finish_id, mount, panes_in, axes, style, divs, row, center, index = raw
        if (type(version) is not int or version != 1 or code not in ALL_FRAMES
                or side not in ('left','right') or mount not in ('overlay','half','inset','inner')
                or not dim(width) or not dim(height) or type(index) is not int
                or type(row) is not int or not 0 <= row <= 12
                or type(center) not in (int,float) or center and not dim(center)
                or not isinstance(divs,list) or len(divs)>12 or not all(dim(y) for y in divs)
                or not isinstance(axes,list) or not 2 <= len(axes) <= 5
                or not all(dim(y) and y<height for y in axes)
                or len(set(axes))!=len(axes) or not isinstance(panes_in,list)
                or not 0 <= index < len(panes_in) or style not in ('','MZS','MZR 01','MZR 02','MZ 13-01')):
            return None
        option = dict(style=style) if style else {}
        if divs:
            option['divs'] = divs
        if row:
            option['row'] = row
        if center:
            option['center'] = center
        if option:
            check_option(code,option)
        settings=dict(mount=mount,finish=finish_id,glass=panes_in)
        choose_hinge(code,option,settings)
        count=hinge_count(code,width,height,None,option)
        if len(axes)<count or code in FACTORY and count!=len(axes):
            return None
        profile=ALL_FRAMES[code]
        if code in FACTORY:
            family = profile['factory']
            edge = {'MF 10': 11, 'MF 20': 10.25, 'MF 50': (height-1742.2)/2,
                    'MF 70': min(100, height/2-38)}[family]
            for i, y in enumerate(sorted(axes)):
                if abs(y - (edge + (height-2*edge)*i/(count-1))) > .000501:
                    return None
        limits=[profile['dy']/2-5,*divs,height-profile['dy']/2+5]
        if (abs(width-profile['dx']-w)>.05 or abs(limits[index+1]-limits[index]-10-h)>.05):
            return None
        return dict(code=code,width=width,height=height,right=side=='right',options=settings,
                    axes=sorted(axes),handle=option or None,selected=index)
    except (ValueError,TypeError,KeyError,AttributeError,RecursionError,OverflowError,IndexError):
        return None
