"""Production-oriented PDF specification for a saved 3D project."""
from . import modus_frames
from .upper_lift import CATALOGUE as LOFT_HARDWARE, lift_choice
from io import BytesIO
from pathlib import Path
from html import escape
from collections import OrderedDict
from math import ceil, floor
import hashlib
import re
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4,landscape
from reportlab.lib.units import mm
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import ImageReader
from reportlab.platypus import SimpleDocTemplate,TableStyle,Spacer,PageBreak,KeepTogether,Image as RLImage
import json
from .localized_pdf import Canvas, Paragraph, Table
from .assistant_model import HANGERS, hanger_article, ASSETS, LOWER_DRYERS, PLINTH_FEET, DECOR_FEET, DECOR_CENTRES, inner_foot_pairs, niche_address, metal_drawer_kit, TALL_CARGO_KITS, WALL_DRYERS, KITCHEN_PULLOUTS
from .document_renderer import FONTS
from .three_d_corner import corner_variant
from .three_d_cargo import cargo_variant, cargo_hardware, cargo_contents, cargo_adjustment
from .three_d_wall_special import wall_special_variant, wall_special_hardware, wall_special_contents
from .three_d_open_tall import open_tall_variant, open_tall_hardware, open_tall_contents, open_tall_adjustment, open_tall_metrics
from .three_d_pullout_dryers import dryer_variant, dryer_hardware, dryer_contents, refresh_dryer_source
from .three_d_tall import tall_variant,tall_shelf_count,tall_hardware,tall_drawer_note
from .three_d_accessories import dishwasher, dishwasher_hardware, dishwasher_contents, plinth_summary
from .three_d_gola import gola_variant, gola_contents, gola_hardware, gola_note
from .three_d_drawers import drawer_variant, drawer_contents, drawer_hardware as metal_drawer_hardware
from .three_d_modern import modern_variant, modern_hardware, modern_contents
from .three_d_upper import upper_variant, upper_contents, upper_hardware, upper_adjustment_note
from .wardrobe_lighting_kit import project_lighting_kits
from .three_d_vitrine import vitrine_variant,vitrine_hardware,vitrine_contents

FOREST=colors.HexColor('#153d2d');INK=colors.HexColor('#20382c');MUTED=colors.HexColor('#68736b');RULE=colors.HexColor('#d9ddd2');MINT=colors.HexColor('#e8efe9');PALE=colors.HexColor('#f7f9f5')
PAGE=landscape(A4);WIDTH=PAGE[0]-16*mm
MODULES={'chest':'Комод','base_cabinet':'Кухня · нижний','wall_cabinet':'Кухня · верхний','tall_cabinet':'Пенал','wardrobe':'Шкаф','vanity':'Тумба'}
D1={'bazis.0211e4f77fc4','bazis.784bf9af84f8'}
D2={'bazis.3079d0656398'}
SINK_D1={'bazis.facfa0cd038b','bazis.b226370aab54'}
SINK_D2={'bazis.5731630ddd87'}
OVEN={'bazis.9e77f4333545'}
CORNER={'bazis.b4420a0b4bbc'}
CORNER_SHA='e5145e6878304cde87b0344685ac309ed92302216394e01c6bb2fbdebb5b7b60'
DRAWERS={'bazis.39f282e08f0c':2,'bazis.5f5697e39e27':3}
WALL_D1={'bazis.858266606bc5','bazis.2175c60e84a6'}
WALL_D2={'bazis.877ba2f68d92'}
DRYER_D1={'bazis.b89bf9852860','bazis.60f79b573cd1'}
DRYER_D2={'bazis.1ac4fadd97b7'}

def _row(name,qty,unit='pcs',article=''):
    return {'name':name,'qty':qty,'unit':unit,'article':article}

def _sink_brackets(count):
    # Local BAZIS card 32 has no vendor SKU. Each bracket uses two separate screws.
    return [_row('Уголок №1 (литой)', count, 'pcs', 'MF-BAZIS-32'),
            _row('Шуруп 3,5×16 мм, Zn · уголки', count * 2, 'pcs', '81320')]


LOWER_COMMON=[
    _row('База для пластиковой ножки с упором под саморез',2,'pcs','05.0360'),
    _row('Ножка пластиковая без базы, высота 100 мм',2,'pcs','05.0360'),
    _row('Клипса усиленная',2,'pcs','06.152'),
    _row('Опора регулируемая H100 мм, черная',2,'pcs','415 10 P2 0Z 02'),
    _row('Основание для кухонной опоры H5',2,'pcs','840 00 P2 H5 00'),
    _row('Площадка клипсы усиленной',2,'pcs','06.080'),
    _row('Конфермат 7x50 мм, Zn',12),
    _row('Гвозди 1,4x25 РМЗ',51,'pcs','16181'),
    _row('Саморез универсальный 5,0x30, желтый цинк AKS',4,'pcs','12867'),
]
UPPER_COMMON=[
    _row('Конфермат 7x50 мм, Zn',8),
    _row('Навес простой, белый',2),
    _row('Шуруп 3x30 мм, Zn',4),
    _row('Гвозди 1,4x25 РМЗ',52),
]

def _blum_hardware(fit, plate_sku, quantity, setting=None):
    setting = setting or {}
    special = setting.get('special')
    if special:
        kind = special['kind']
        if plate:=special.get('reversePlate'):
            return [_row('Петля Blum CLIP top BLUMOTION 95° · чашка в боковине',quantity,'pcs','71B9750'),
                    _row('Клеевая планка CRISTALLO на фасаде',quantity,'pcs',plate)]
        if kind=='glass' and (code:=special.get('glassArticle')):
            plate=special.get('glassPlate') or '175H3100'
            return [_row('Петля Blum CLIP top 94° · стекло 6 мм',quantity,'pcs',code),
                    _row('Прямая планка Blum '+('H3' if plate=='175H3130' else 'H0'),quantity,'pcs',plate),
                    _row('Колпачок Blum · с двумя винтами 605.1100',quantity,'pcs','84.4140')]
        if kind=='thin' and special.get('thinArticle') in ('71B453T-ONS','70T453T.TLMB'):
            code=special['thinArticle']
            finish='ONS' if code.endswith('-ONS') else 'NI'
            title='BLUMOTION' if finish=='ONS' else 'без пружины'
            return [_row(f'Петля Blum EXPANDO T {title} · {finish}',quantity,'pcs',code),
                    _row(f'Прямая ответная планка Blum H0 · {finish}',quantity,'pcs','175H3100')]
        kit = {
            'glass': ('71B4500C','70T4568C-V25SMNI','175H3100'),
            'mirror': ('71B4500C','70T4568C-500SANI','175H3100'),
            'thin': ('71B453T','175H3100'),
            'fold': ('79T8500','173L6100','71T6550' if special.get('main')=='170' else '71B7550','175H3100'),
        }[kind]
        from .hardware_purchasing import hardware_catalogue
        book = hardware_catalogue()
        return [_row(book['hardware:pcs:'+sku]['name'],quantity,'pcs',sku) for sku in kit]
    from .assistant_model import BLUM_PLATES
    if fit.get('blindPlate'):
        closing={'soft':'с доводчиком','standard':'с пружиной','springless':'без пружины'}[fit['closing']]
        return [_row(f"Петля Blum {fit['series']} {fit['angle']}° под фальшпанель {closing} · {fit['finish']}",quantity,'pcs',fit['article']),
                _row(f"Крестообразная ответная планка Blum H3 · {fit['blindPlate']['finish']}",quantity,'pcs',fit['blindPlate']['article'])]
    kind={'overlay':'накладная','half':'полунакладная','inset':'вкладная'}[fit['kind']]
    closing={'soft':'с доводчиком','standard':'с пружиной','springless':'без пружины'}[fit['closing']]
    sku=plate_sku or fit.get('defaultPlate') or ('175H3100' if fit.get('frame') else '173H7100')
    plate=BLUM_PLATES[(sku,fit['finish'])]
    shape='Торцевая' if plate.get('endMount') else 'Прямая' if plate['shape']=='straight' else 'Крестообразная'
    rows = [_row(f"Петля Blum {fit['series']} {fit['angle']}° {kind} {closing} · {fit['finish']}",quantity,'pcs',fit['sku']),
            _row(f"{shape} ответная планка Blum H{plate['height']} · {fit['finish']}",quantity,'pcs',sku)]
    if setting.get('cover'):
        cap='70T7504' if fit['article']=='71B7550' else '70T3504'
        rows.append(_row('Заглушка чашки Blum · никель',quantity,'pcs',cap))
    if fit['sku']=='71B3690' or (fit['sku']=='71B3650' and sku in ('174H7100E','177H3100E')):
        rows.append(_row('Ограничитель Blum 110° до 86°',quantity,'pcs','70T3553'))
    if setting.get('limiter'):
        rows.append(_row('Ограничитель Blum 155° до 92°',quantity,'pcs','70T7553.09'))
    return rows


def drawer_slide_length(depth):
    d=int(depth or 0)
    if d==510:return 500
    if d>=1000:return 600
    if d>=600:return 550
    if d>=550:return 500
    if d>=500:return 450
    if d>=450:return 400
    if d>=400:return 350
    if d>=350:return 300
    if d>=300:return 250
    return None

def drawer_hardware(count,depth):
    guide=drawer_slide_length(depth)
    rows=[
      _row('Конфермат 7x50 мм, Zn',24),
      _row('Основание для кухонной опоры крепление H5 под саморезы',2),
      _row('Опора регулируемая H100 мм без основания, регулировка -5 +20 мм, черная',2),
      _row('1031 Ножка пластиковая без базы, высота 100 мм',2),
      _row('1031 База для пластиковой ножки с упором под саморез',2),
      _row('Площадка клипсы усиленной (06.152)',2),
      _row('Клипса усиленная',2),
      _row('Гвозди 1,4x25 РМЗ',51),
      _row('Саморез универсальный 5,0x30 желтый цинк AKS',10 if count==2 else 13),
      _row('Шурупы 3.5x16 д5',count*3),
    ]
    rows.append(_row(f'Направляющая шариковая L-{guide} h=45 PRIME by AKS SOFT CLOSE' if guide else 'Направляющая шариковая PRIME by AKS SOFT CLOSE - длина не определена',count,'set'))
    rows.append(_row('Шуруп 3.5x16 мм, Zn',count*18))
    return rows

TRIM_JOINT=json.loads((ASSETS/'wardrobe-trim-joint.json').read_text())
WARDROBE_FITTINGS=json.loads((ASSETS/'wardrobe-fittings.json').read_text())
WARDROBE_RODS=json.loads((ASSETS/'wardrobe-rods.json').read_text())


def rod_host_key(spec):
    omitted = (spec.get('builtIn') or {}).get('omit') or []
    return next((key for key in ('top', 'left', 'right') if key not in omitted), 'divider-0')

AKS_GUIDES=json.loads((ASSETS/'aks-wardrobe.json').read_text())['rails']

PRIME_DRAWERS=json.loads((ASSETS/'wardrobe-prime.json').read_text())

PRIME_JOINERY=json.loads((ASSETS/'prime-drawer-joinery.json').read_text())


def _prime_fixings(cams, dowels=None):
    return [_row('Эксцентриковая стяжка для плиты 18 мм',cams),
            _row('Шкант деревянный 8×35',cams if dowels is None else dowels,'pcs','39319')]


def _corner_gola_spans(items):
    """Long-edge lengths of the two rails at an installed level right-angle junction."""
    groups = {}
    for it in items:
        meta = it.get('assistant_carcass') or {}
        spec = meta.get('spec') or {}
        if not (spec.get('front') or {}).get('topProfile') or not (spec.get('kitchenModel') or '').startswith('base-'):
            continue
        group = meta['group_id']
        key = it['item_id'].removeprefix(group + ':')
        if key in ('bottom', 'left', 'dishwasher-face'):
            groups.setdefault(group, {})[key] = it

    # World vectors of the local X (width) and Z (front) axes in the planner.
    axes = {0: ((1, 0), (0, 1)), 90: ((0, 1), (-1, 0)),
            180: ((-1, 0), (0, -1)), 270: ((0, -1), (1, 0))}
    frames = []
    for group, parts in groups.items():
        side, door = parts.get('left'), parts.get('dishwasher-face')
        carrier = parts.get('bottom') or door
        if not carrier or not (side or door) or not {'x', 'z'}.issubset(side or door):
            continue
        spec = carrier['assistant_carcass']['spec']
        yaw = carrier.get('rotation') or 0
        along, front = axes[yaw]
        datum = side or door
        dx = (spec['width'] - side['width']) / 2 if side else 0
        dz = side['depth'] / 2 if side else -door['depth'] / 2
        # Midpoint of the front edge of the bare carcass, without the door or worktop.
        point = tuple(datum[k] + dx*along[i] + dz*front[i] for i, k in enumerate(('x', 'z')))
        level = (carrier.get('elevation_mm') or 0) + spec['height'] - (0 if side else 2)
        frames.append((group, spec, yaw, point, level))

    spans = {}
    for group, spec, yaw, p, level in frames:
        shop = spec.get('workshop') or {}
        if spec['kitchenModel'] != 'base-corner' or spec.get('kitchenStandard') not in (5,6) or shop.get('cornerFinish') != 'edge' or shop.get('cornerLayout') == 'handles':
            continue
        sign = 1 if spec['front']['swing'] == 'left' else -1
        turn = shop['blind'] - 20 - (shop.get('returnProjection') if shop.get('returnProjection') is not None else 18)
        spans[group] = spec['width'] - turn
        along, front = axes[yaw]
        for mate, other, rotation, q, height in frames:
            if other['kitchenModel']=='base-corner' or rotation != (yaw - 90*sign) % 360 or abs(height-level) > .01:
                continue
            delta = (q[0]-p[0], q[1]-p[1])
            x = sign*(delta[0]*along[0] + delta[1]*along[1]) + spec['width']/2
            z = delta[0]*front[0] + delta[1]*front[1] - other['width']/2
            bridge = 2*spec['thickness']
            if abs(x-turn) < .6 and abs(z-bridge) < .6:
                # Match panelProfiles: keep the measured section for the mitre,
                # quote the actual half-millimetre long-edge cuts for both legs.
                for part, span in ((group, spans[group]), (mate, other['width'] + bridge)):
                    spans[part] = floor((span + 26.8) * 2 + .5) / 2
                break
    return spans


def with_installed_drawer_depths(items):
    # The side records the fitted ball-slide length including the door and rear setbacks.
    sides = {it['item_id'].removesuffix('side-left')+'face': it['depth'] for it in items
             if it.get('assistant_carcass') and re.search(r':drawer-\d+-\d+-side-left$', it.get('item_id', ''))}
    gola = _corner_gola_spans(items)
    for it in items:
        key = it.get('item_id', '')
        group = (it.get('assistant_carcass') or {}).get('group_id')
        if group in gola and key.removeprefix(group + ':') in ('bottom', 'dishwasher-face'):
            yield {**it, 'installed_gola_span_mm': gola[group]}
        elif it.get('assistant_carcass') and re.search(r':drawer-\d+-\d+-face$', key):
            yield {**it, 'installed_drawer_depth_mm': sides.get(key)}
        else:
            yield it


def _fasteners(spec, ends, *, rail=False, single=False):
    # Counts refer to one bearing edge. Short rails have space for one pair.
    rule = spec.get('assembly') or {}
    screws = cams = pins = 0
    for side, method in ends:
        if not method or method == 'none':
            continue
        if side in ('left','right') and rule.get('visible'+side.title()):
            method = 'cam_dowel'
        pair = method.endswith('_dowel')
        count = (1 if pair or single else 2) if rail else (rule.get('count') or 2)
        if method.startswith('cam'):
            cams += count
        else:
            screws += count
        if pair:
            pins += count
    rows = []
    if screws:
        rows.append(_row('Конфирмат 7×50',screws))
    if cams:
        rows.append(_row('Эксцентриковая стяжка для плиты 18 мм',cams))
    if pins:
        rows.append(_row('Шкант деревянный 8×35',pins,'pcs','39319'))
    return rows, None


def hardware_for(it, *, extra_plinth_foot=False):
    if it.get('blum_case'):
        from .kitchen_estimate import geometry
        import json
        row={key:it.get(key) for key in ('blum_case','height','width','depth','body_variant_id','front_variant_id','item_id')}
        bill=geometry(json.dumps({'blumCases':[row]},sort_keys=True,default=str).encode())
        if isinstance(bill,dict):
            raise ValueError(bill['error'])
        return bill[0]['hardware'], ''
    meta = it.get('assistant_carcass') or {}
    hutch = (meta.get('spec') or {}).get('deskHutch')
    if hutch and it.get('item_id', '').startswith(prefix := str(meta['group_id']) + ':hutch:'):
        # Use the same ball-slide and carcass schedules as the separately fitted box.
        spec = {**hutch, 'thickness':18, 'sections':1, 'backThickness':18,
                'joints':{'top':'cam_dowel','bottom':'cam_dowel'},
                'drawerBanks':[{'kind':'external','faces':[{'handle':hutch.get('handle')}]}]}
        it = {**it, 'assistant_carcass':{**meta,'group_id':prefix[:-1],'spec':spec}}
    rows,description=_panel_hardware(it)
    if built:=(meta.get('spec') or {}).get('builtIn'):
        key=it.get('item_id','').split(':')[-1]
        omitted=set(built['omit'])
        wall_shelf=key.startswith('shelf-') and not it.get('blank_binding')
        wall_cap=key in ('top','bottom') and omitted.intersection(('left','right'))
        post=(key in ('left','right') or key.startswith('divider-')) and omitted.intersection(('top','bottom'))
        if wall_shelf or wall_cap or post:
            method={'manual':'по монтажной схеме','bracket':'уголки','rail':'опорная рейка'}[built['mount']]
            sides=[]
            if wall_cap or wall_shelf:
                section=int(key.split('-')[1]) if wall_shelf else None
                if 'left' in omitted and section in (None,0):
                    sides.append('слева')
                if 'right' in omitted and section in (None,meta['spec']['sections']-1):
                    sides.append('справа')
            support=' и '.join(sides) if sides else 'по месту'
            note=f'Монтаж к стене {support} · {method}. Крепёж по основанию подбирается отдельно.'
            if wall_shelf:
                note+=' Низ полки от пола '+f"{it['elevation_mm']:g} мм."
                if built.get('frontOffsets'):
                    note+=' Отметки от переднего края '+', '.join(f'{x:g}' for x in built['frontOffsets'])+' мм.'
            description=' · '.join(filter(None,[description,note]))
    if it.get('kitchenGolaReview'):
        description=' · '.join(filter(None,[description,'Требуется исполнение Gola. Согласовать посадку и длину профиля до изготовления.']))
    if setting:=it.get('kitchenVitrineHinge'):
        from .assistant_model import Z1_HINGES
        fit=Z1_HINGES[setting['article']];plate=setting['plate']
        rows=[dict(r) for r in rows if fit['closing']=='springless' or r.get('article')!='09.0016']
        for r in rows:
            article=r.get('article') or ''
            if article.startswith('70T950A.TL'):r.update(article=fit['sku'],name=f"Петля Blum {fit['series']} 95° для рамки Z1 · {fit['finish']}")
            elif article.startswith('175H3100'):r.update(article=plate,name=f"Ответная планка Blum {'прямая' if plate=='175H3100' else 'крестообразная'} H0 · {fit['finish']}")
    filling=it.get('kitchenFilling') or {}
    if article:=filling.get('pull'):
        pull=_facade_handle_row({'article':article},it);pull['qty']=it['drawers']
        rows=[*(r for r in rows if not r['name'].lower().startswith('ручка')),pull]
    if b:=filling.get('backMount') or it.get('kitchenBackMount'):
        title='Паз' if b['kind']=='groove' else 'Четверть'
        description=(description+' · ' if description else '')+f"{title} под ЛХДФ 3 мм · {b['width']:g} × {b['depth']:g} мм"

    hook=it.get('blank_hook')
    if hook and hook['article']=='68416':
        rows=[*rows,_row('Крючок AKKORD двухрожковый, античная латунь',hook.get('count',1),'pcs','68416')]
    meta=it.get('assistant_carcass') or {}
    if not meta and it.get('blank_edge_pull'):
        rows=[*rows,_facade_handle_row(it['blank_edge_pull'],it)]
    spec=meta.get('spec') or {}
    key=it.get('item_id','').removeprefix(str(meta.get('group_id'))+':')
    front=spec.get('front') or {}
    if spec.get('kitchenStandard') in (2,3,4,5,6):
        if key=='top' and not spec.get('hanger') and spec.get('kitchenModel','').startswith('wall-'):
            rows=[*rows,_row('Навес простой, белый',2,'pcs','13198'),_row('Шуруп 3×30 мм, Zn',4)]
        if key == 'rail-front':
            if spec.get('kitchenModel') == 'base-sink' and not front.get('topProfile'):
                rows = [*rows, *_sink_brackets(4)]
            elif spec.get('kitchenModel') == 'base-corner' and (spec.get('workshop') or {}).get('sink'):
                rows = [*rows, *_sink_brackets(6)]
    profile_carrier='dishwasher-face' if spec.get('kitchenModel')=='base-dishwasher' else 'bottom' if (spec.get('kitchenModel') or '').startswith('base-') else 'top'
    if key==profile_carrier and (it.get('blank_gola_runs') or front.get('topProfile') or (front.get('division') or {}).get('gola')):
        width=spec['width']; split=front.get('division') or {};scope=split.get('scope','all')
        widths=spec.get('dividerPositions') or [(width-3*spec['thickness']+1)//2]
        half=widths[0]+1.5*spec['thickness'] if spec.get('sections')==2 else width/2
        spans=[('118124','L',it.get('installed_gola_span_mm',width))] if front.get('topProfile') else []
        own=spec.get('workshop') or {}
        if front.get('topProfile') and spec.get('kitchenModel') in ('tall-appliance','base-drawer-unit') and (own.get('drawers') or 0)>1:
            middle_count=1 if spec.get('kitchenStandard')==9 else own['drawers']-1
            spans.extend([('118129','S (C)',width)]*middle_count)
        if spec.get('sinkDrawer'):spans.append(('118129','S (C)',width))
        if split.get('gola'):spans.append(('118129','S (C)',width if scope=='all' else half if scope=='left' else width-half))
        if it.get('blank_gola_runs'):
            spans=[(r['article'],'L' if r['article']=='118124' else 'S (C)',r['length_mm']) for r in it['blank_gola_runs']]
        rows=list(rows)
        for article,label,span in spans:
            rows.extend([_row('Профиль Gola '+label+' · '+format(span,'g')+' мм',span/1000,'m',article),_row('Крепление профиля Gola · уголок с винтами',2,'pcs','118236'),_row('Саморез универсальный 4×16 мм для уголка Gola',4,'pcs','36936')])
    if key in ('dishwasher-face','fridge-lower','fridge-upper','tall-cargo-face') and (spec.get('workshop') or {}).get('pull'):
        rows=[*rows,_facade_handle_row({'article':spec['workshop']['pull']},it)]
    if key=='bottom' and (magic:=(spec.get('workshop') or {}).get('magicCorner')):
        series={'114073':'FOCUS','112515':'ICON'}[magic]
        rows=[*rows,_row(f'Магический угол 900 {series}, графит PRIME by AKS',1,'set',magic)]
    if key=='tall-cargo-face' and (p:=TALL_CARGO_KITS.get((spec.get('workshop') or {}).get('cargo'))):
        rows=[*rows,_row(f"{p['name']} {p['width']} PRIME by AKS, графит",1,'set',p['article'])]
    if (key=='top' or key=='mezz-top' and (spec.get('surround') or {}).get('upper')) and (code:=hanger_article(spec)):
        kit=HANGERS[code]
        rows=[*rows,_row('Навес AKS '+kit['label'],kit['qty'],'pcs' if code=='84457' else 'set',code)]
        if kit['mount']=='rail':
            rows.append(_row(HANGERS['123728']['label'],2,'pcs','123728'))
        if code=='73641':
            rows.append(_row('Саморез 3,5×16 мм',4,'pcs','20646'))
    if key=='top' and (dryer:=spec.get('kitchenDryer')):
        p=WALL_DRYERS[dryer['article']]
        label=f"Сушка для посуды {p['series']} {p['width']} мм, {p['finish']}"+(', с профилем' if p['profile'] else '')
        rows=[*rows,_row(label,1,'set',dryer['article'])]
    if spec.get('sinkDrawer') and key=='basket-face-1':
        from .sink_drawers import from_spec
        _,sources,_=from_spec(spec)
        rows=list(rows)
        for source in sources:
            rows.extend(_row(r['name'],r['qty'],r['unit'],r['article']) for r in source['hardware'])
    if basket:=spec.get('kitchenBasket'):
        sku=basket['article']
        if key=='bottom':
            if p:=KITCHEN_PULLOUTS.get(basket.get('variant')):
                mount={'left':'слева','right':'справа','bottom':'на дно','both':'на боковины'}[p['mount']]
                kind='Контейнеры' if 'litres' in p else 'Карго-органайзер' if p['series']=='FLAT LINE' else 'Карго'
                label=f"{kind} {p['series']} {p['nominal']} мм, {p['finish']}, {mount}"
                if 'litres' in p:label+=f", {p['litres']} л"
                if 'soft' in p:label+=', с доводчиком' if p['soft'] else ', без доводчика'
            else:
                label='Выдвижная корзина '+('FOCUS' if sku.startswith('114') else 'ICON')+(' за дверью' if sku=='115611' else ' с креплением фасада')
            rows=[*rows,_row(label,basket['count'],'set',sku)]
            if front.get('topProfile') and sku!='115611' and basket['count']>1:
                seams=basket['count']-1
                rows.extend([_row('Профиль Gola C между корзинами',seams*spec['width']/1000,'m','118129'),
                             _row('Крепление профиля Gola',2*seams,'pcs','118236'),_row('Саморез 4×16 мм',4*seams,'pcs','36936')])
        if key.startswith('basket-face-') and basket.get('pull'):
            rows=[*rows,_facade_handle_row({'article':basket['pull']},it)]
    if key=='top' and spec.get('fittings'):
        rows=list(rows)
        for fitting in spec['fittings']:
            p=WARDROBE_FITTINGS[fitting['variant']]
            rows.append(_row(p['name'].split(' · держатели')[0],1,'pcs' if p['series']=='FAME' else 'set',p['article']))
            for component in p.get('components',[]):
                rows.append(_row(component['name'],component['qty'],'pcs',component['sku']))
    if straightener:=(spec.get('doorFittings') or {}).get(key):
        p=WARDROBE_FITTINGS[straightener['variant']]
        rows=[*rows,_row(p['name'],straightener['quantity'],'pcs',p['article'])]
    if key==rod_host_key(spec) and (spec.get('rods') or ((spec.get('surround') or {}).get('upper') or {}).get('rods')):
        # Each fitted rail is one purchased set, even though the native model contains both holders.
        rows=list(rows)
        for rod in [*(spec.get('rods') or []),*(((spec.get('surround') or {}).get('upper') or {}).get('rods') or [])]:
            article=rod['article']
            product=WARDROBE_RODS[article]
            profile='Ø25' if product['family']=='round' else '30×15'
            finish={'chrome':'хром','black':'чёрная','white':'белая'}[product['finish']]
            rows.append(_row(f'Штанга AKS {profile}, {finish}, с двумя держателями',1,'set',article))
    drawer=re.fullmatch(r'drawer-(\d+)-(\d+)-face',key)
    if drawer:
        banks=spec.get('drawerBanks') or []
        slot,number=map(int,drawer.groups())
        if slot<len(banks) and banks[slot] and number<len(banks[slot]['faces']):
            face=banks[slot]['faces'][number]
            handle=face.get('handle')
            if handle and handle['article'] not in ('118124','118129'):rows=[*rows,_facade_handle_row(handle,it)]
            if article:=face.get('dryer'):
                p=LOWER_DRYERS[article]
                return [*rows,_row(f"Выдвижная сушка {p['series']} {p['width']} мм · {p['finish']} с направляющими",1,'set',article)],''
            if face.get('system'):
                return rows,''
            rear=54 if spec.get('kitchenModel')=='tall-appliance' and (spec.get('workshop') or {}).get('lowerBack') else spec.get('backThickness') or 0
            depth=spec['depth']-rear-((banks[slot].get('hingeInsetMm') or 3)+18 if banks[slot]['kind']=='internal' else 0)
            if spec.get('coupeMS161'):
                depth-=100
                if any(banks[slot].get('coupe'+side.capitalize())==50 and
                       not (banks[slot].get('coupeReturn') or {}).get(side) for side in ('left','right')):
                    depth-=18
            guide=face.get('guide') or banks[slot]
            if 'installed_drawer_depth_mm' in it and guide.get('railFamily')!='concealed':
                length=it['installed_drawer_depth_mm']
                if length is None or not float(length).is_integer() or str(int(length)) not in AKS_GUIDES:
                    return rows,'Проверьте глубину боковины шуфляды для подбора направляющей.'
            else:
                length=guide.get('railLength') or min(600,((depth-5)//50)*50)
            rail=AKS_GUIDES.get(str(int(length)))
            if rail and guide.get('railFamily')!='concealed':
                section,level,right_bank=niche_address(slot)
                shared=banks[slot].get('columnOpening') is not None or any(
                    z['kind']=='drawers' and z['section']==section and z['level']==level for z in spec.get('nicheSplits') or [])
                count=next((len(z.get('columns') or []) for z in spec.get('nicheSplits') or []
                            if z['section']==section and z['level']==level),0) or 2
                common_sides=[side for side,used in (('left',int(right_bank)>0),('right',int(right_bank)<count-1)) if shared and used]
                small=2*len(rail['moving'])+len(rail['fixed'])*(2-len(common_sides))
                rows=[*rows,_row(f'Направляющие PRIME by AKS Soft Close {length} × 45 мм',1,'set',rail['article']),
                      _row('Шуруп 3,5×16 мм, Zn',small,'pcs','20646'),
                      _row('Конфирмат 7×50',8),_row('Саморез 5×30 AKS',3,'pcs','12867')]
                if common_sides:
                    rows.append(_row('Саморез 3,5×18 мм · общая стойка',sum(len(rail['shared'][side]['fixed']) for side in common_sides)))
    if install:=it.get('drawer_kit'):
        kit=metal_drawer_kit(install['system'],install['depth'],install['height'])
        if not kit:
            return rows,'Для этой шуфляды нет подходящего монтажного комплекта.'
        av=install['system'].startswith('av-')
        span=it['width']+kit['boards']['bottom']['deduction']
        if av:
            options=install['system'].split('-')
            if 'il' in options:
                rows.append(_row(f"AvanTech YOU Inlay · боковое стекло {kit['length']-123:g} × 130 × 10 мм",2))
            if 'g' in options:
                rows.append(_row(f"AvanTech YOU · стекло передней панели {span-66:g} × 130 × 10 мм",1))
            elif 'i' in options:
                high=187.5 if options[1]=='187' else int(options[1])
                rows.append(_row(f"AvanTech YOU · внутренняя панель {span-12:g} × {high:g} × 6 мм",1))
        for r in kit['hardware']:
            qty=r['quantity']+(r.get('wideExtra',0) if it['width']>600 else 0)
            if (install['system'].startswith('ht-') and 'side-left' in kit['boards']
                    and r['article'] in ('79462','9047644','8*35-РБ')):
                # Each of the two width joints has 50 mm end margins.
                # BAZIS adds a cam, stud and dowel for each extra 500 mm.
                width=it['width']
                qty += 2 * max(0, ceil((width - 600) / 500))
                # Internal joints in the source files extend 0.02 mm on one
                # edge (both for Quadro 25 HD). This changes the exact boundary.
                if width>=600 and (width-600)%500==0 and install['system'].endswith('-i'):
                    qty += 2 if install['system']=='ht-q25hd-i' else 1
                if r['article']=='8*35-РБ':
                    # The 275 mm donor has room for only one dowel per width joint.
                    qty += 2
            if av and r['article']=='9257702':
                # Individual side profiles. Hettich AvanTech YOU, rear stabilisers, p. 9.
                cabinet_width=span+2*spec.get('thickness',18)
                qty=5 if cabinet_width>=1200 else 3 if cabinet_width>=800 else 2 if cabinet_width>=600 else 1
            row = _row(r['name'],qty,r['unit'],r['article'] or '')
            if 'cutDeduction' in r:
                span = it['width'] + kit['boards']['bottom']['deduction']
                cut = span - r['cutDeduction']
                row['name'] += f" · в размер {cut:g} мм"
                if install['system'].startswith('legrabox-'):
                    row['cut_mm'] = cut
            rows.append(row)
        return rows,''
    part=re.fullmatch(r'drawer-(\d+)-(\d+)-(bottom|rear|side-left|side-right)',key)
    if part:
        slot,number=map(int,part.group(1,2))
        banks=spec.get('drawerBanks') or []
        bank=banks[slot] if slot<len(banks) else None
        guide=(bank['faces'][number].get('guide') or bank) if bank and number<len(bank['faces']) else None
        if guide and guide.get('railFamily')=='concealed' and not bank['faces'][number].get('system'):
            direct=guide.get('faceFixing','cam')=='cam'
            role=part[3]
            if role=='bottom':
                # The cut floor records the fitted nominal length even in an inset niche.
                mode=guide.get('opening') or 'soft'
                length=int(it['depth'])+10
                product=PRIME_DRAWERS[mode].get(str(length))
                if not product:return rows,'Пересчитайте длину направляющей PRIME в анкете шкафа.'
                face_width=bank['faces'][number].get('width') or it['width']
                bottom_pairs=1+int(min(it['width'],face_width)>=PRIME_JOINERY['twoFloorPairsFrom'])
                rows=[*rows,_row(f'Направляющие скрытого монтажа PRIME by AKS {length} мм · '+('Push to open' if mode=='push' else 'с доводчиком'),1,'set',product['article']),
                      _row('Шуруп 3,5×16 мм, Zn',4,'pcs','20646'),*_prime_fixings(4+bottom_pairs),
                      _row('Конфирмат 7×50',2 if direct else 8)]
                if not direct:rows.append(_row('Саморез 5×30 AKS',3,'pcs','12867'))
                if mode=='push':
                    cut=it['width']+49-206
                    rows.append(_row(f'Штанга синхронизации PRIME 1000 мм · отрезок {cut:g} мм',1,'pcs','114679'))
            elif role=='rear' or direct:
                per_edge=1+int(it['height']>=PRIME_JOINERY['twoVerticalPairsFrom'])
                if role=='rear':
                    dowels_per_edge=1+int(it['height']>=PRIME_JOINERY['secondRearDowelFrom'])
                    rows=[*rows,*_prime_fixings(2*per_edge,2*dowels_per_edge)]
                else:
                    rows=[*rows,*_prime_fixings(per_edge)]
    spacer=re.fullmatch(r'drawer-(\d+)-spacer-(left|right)(?:-layer-[234])?',key)
    if spacer and it.get('height'):
        count=2*max(2,ceil((it['height']-50)/320)+1)
        slot,side=spacer.groups()
        banks=spec.get('drawerBanks') or []
        bank=banks[int(slot)] if int(slot)<len(banks) else None
        if bank and (bank.get('swingReturn') is not None and ('swingPads' not in bank or bank['swingReturn'].get(side))
                     or (bank.get('coupeReturn') or {}).get(side)):
            section,level,right_bank=niche_address(int(slot))
            split=any(z['section']==section and z['level']==level and
                      (z['kind']=='drawers' or bank.get('columnOpening') is not None)
                      for z in spec.get('nicheSplits') or [])
            count=next((len(z.get('columns') or []) for z in spec.get('nicheSplits') or []
                        if z['section']==section and z['level']==level),0) or 2
            outside = section==(0 if side=='left' else spec['sections']-1) and (not split or int(right_bank)==(0 if side=='left' else count-1))
            visible = outside and (spec.get('assembly') or {}).get('visible'+side.capitalize())
            # Two cam/dowel pairs from the strip into the front edge of the post.
            # Two screws at each post end, two additional screws or cam/dowel
            # pairs at the carcass. Charge the complete L once on its post.
            return [*rows,*_prime_fixings(4 if visible else 2),_row('Конфирмат 7×50',4 if visible else 6)],''
        if bank and bank.get('coupe'+side.capitalize())==50:
            count*=2  # Each end cap is fixed to both the upright and the rail support.
        rows=[*rows,_row('Саморез 5×30 AKS · проставка',count,'pcs','12867')]
    leg=PLINTH_FEET.get((spec.get('feet') or {}).get('article'))
    feet=spec.get('feet')
    inner=inner_foot_pairs(spec['width'],spec['sections'],feet.get('layout')) if feet else 0
    decor=DECOR_FEET.get((feet or {}).get('article'))
    additional=[p for k,p in ((feet or {}).get('positions') or {}).items() if k.startswith('extra')]
    if decor:
        if key=='bottom':
            rows=[*rows,_row('Опора '+decor['name']+' · '+decor['finish']+' · '+str(decor['height'])+' мм',4,'pcs',decor['article'])]
            for screw in decor['screws']:
                rows.append(_row(screw['name'],4*screw['quantity'],'pcs',screw['article']))
            if spec.get('kitchenModel') and not decor['screws']:
                # Some decorative FR3D feet carry only Ø3 × 3 pilot markers.
                # STATE has three per foot. The other marker-only models have four.
                pilots = 3 if decor['name']=='STATE' else 4
                rows.append(_row('Саморез 4×16 мм · декоративные опоры',4*pilots,'pcs','36936'))
            if count:=int(spec['width']>800)+len(additional):
                centre=DECOR_CENTRES[str(decor['height'])]
                rows.append(_row('Центральная опора · '+centre['name']+' · '+str(decor['height'])+' мм',count,'pcs',centre['article']))
                if centre.get('socket'):
                    rows.append(_row('Подпятник Hettich Planform под прикручивание',count,'pcs',centre['socket']))
                else:
                    rows.append(_row('Саморез 4×20',count*centre['screws'],'pcs',centre['screw']))
    elif leg and key=='bottom':
        count=2*(2+inner)+int(extra_plinth_foot)+len(additional)
        screw=leg['screw']
        rows=[*rows,_row('Опора '+leg['name']+' '+str(leg['height'])+' мм',count,'pcs',leg['article']),
              _row('Саморез '+('3,5×16' if screw=='20646' else '4×20'),count*leg['screws'],'pcs',screw)]
    elif not leg and spec.get('feet') and key in ('left','right','bottom'):
        overlay=spec.get('bottomFit')=='overlay'
        count=2*(inner+2*int(overlay)) if key=='bottom' else (0 if overlay else 2)
        count+=sum(('bottom' if overlay or p.get('axis')=='m' else 'left' if p.get('axis')=='l' else 'right')==key for p in additional)
        if count:
            rows=[*rows,_row('Регулятор уровня М6 чёрный',count,'pcs','118779'),_row('Муфта регулятора М6 вбиваемая',count,'pcs','106466')]
    return rows,description

def _facade_handle_row(handle,it):
    from .assistant_model import DOOR_HARDWARE
    article=handle['article'];product=DOOR_HARDWARE[article]
    spec=(it.get('assistant_carcass') or {}).get('spec') or {}
    install=handle.get('install') or (it.get('blank_edge_pull') or {}).get('install') or {}
    if set(handle)=={'article'} and article in [(spec.get(k) or {}).get('pull') for k in ('kitchenBasket','workshop')]:
        install=(spec.get('kitchenHandlePosition') or {}).get('install') or {}
    if product.get('modus') and product['family']!='insetTW':
        if install.get('kind')=='cut':
            from math import ceil
            size=install['length']
            count=1+ceil((size-2*install['end'])/install['step'])
            code=product['series']+' '+product['color']
            return _row(f"Ручка Modus {code} · {size:g} мм из 3100 · {count} отв. Ø3 × 3 с тыла · цеховая проба",size/1000,'m',code)
        test='Ø5 сквозное · М4' if product.get('mount')=='surface' else 'Ø3 × 3 с тыла'
        if install.get('kind')=='pitch':test+=f''' · шаг {install['pitch']} мм'''
        return _row('Ручка Modus '+article+' · '+test+' · цеховая проба',1,'pcs',article)
    if product['family'] in ('insetL','insetC','insetTW'):
        shape='L-образная' if product['family']=='insetL' else 'C-образная'
        # Workshop appliances and pull-out baskets store just the SKU on
        # the kit. The installed panel carries the edge used for machining.
        grip = it.get('blank_edge_pull') or {}
        edge = handle.get('edge') or (grip.get('edge') if grip.get('article') == article else None)
        if not edge:
            # Older saved panels may only have the kitchen placement preset.
            # Both default placements (top or bottom) span the panel width.
            spec = (it.get('assistant_carcass') or {}).get('spec') or {}
            edge = (spec.get('kitchenHandlePosition') or {}).get('edge')
        span=it['height'] if edge in ('left','right') else it['width']
        if product.get('modus'):
            if install.get('kind')=='inner':span=install['length']-4
            if install.get('kind')=='outer':span-=3.4
            return _row('Торцевая ручка Modus '+article,span/1000,'m',article)
        return _row('Ручка-профиль врезная AKS '+shape,span/1000,'m',article)
    if product.get('model'):
        model='Ручка рейлинговая' if product['family']=='rail' else 'Ручка-скоба '+product['model']
        name=f"{model} AKS · {product['pitch']} / {product['length']} мм · {product['finish']} · с крепежом"
    else:
        name=('Ручка-скоба AK700' if product['family']=='ak700' else 'Ручка торцевая MONBLAN')+' · '+str(product['pitch'])+' мм с крепежом'
    return _row(name,1,'set',article)

def _upper_hardware(it, key, upper, article):
    from .assistant_model import AKS_PUSH
    rows = [_facade_handle_row(upper['handle'],it)] if upper.get('handle') else [_row(AKS_PUSH[article]['name'], 1, 'pcs', article)]
    width, height = it['width'], it['height']
    mass = upper.get('massKg') or width * height * 18 * 700 / 1e9
    if upper['opening']=='swing':
        count = next((i for i,(h,kg) in enumerate(((900,8),(1600,13),(2000,17),(2400,22)),2)
                      if height<=h and mass<=kg), None)
        if not count or width>600:
            return rows, 'Проверьте габариты и массу створки антресоли.'
        inner = key.startswith(('mezz-door-1-', 'mezz-door-2-'))
        if upper.get('handle'):
            rows.append(_row('Петля PRIME 3D · '+('полунакладная' if inner else 'накладная'),
                             count, 'pcs', '112644' if inner else '112595'))
            return rows,None
        rows.append(_row('Петля PRIME 3D без пружины · '+('полунакладная' if inner else 'накладная'),
                         count, 'pcs', '112708' if inner else '112706'))
        return rows, None
    rows.append(_row('Петля PRIME 3D без пружины · на крышу', 2, 'pcs', '112706'))
    # Same per-leaf moment, order and bracket geometry as upperLiftPlan.
    try:
        sku, force, count = lift_choice(upper, width, height)
    except ValueError as exc:
        return rows, str(exc)
    note = {'left':' · слева', 'right':' · справа', 'both':' · с двух сторон'}.get(upper.get('springSide'), '')
    rows.append(_row(f"Газлифт AKS · {force} Н"+note, count, 'pcs', sku))
    return rows, None


def _trim_hardware(surround,key):
    """Only explicit quantities. One schedule per run, even across a seam."""
    side=re.fullmatch(r'trim-(left|right)(-\d+)?-face',key)
    if side:
        settings=surround.get(side[1]) or {}
        if not (settings.get('lap') or settings.get('fixing')):
            return None
        if side[2]:
            return [],None
    elif key in ('trim-lower-board','trim-lower-decor'):
        settings=surround.get('lower') or {}
    elif key=='trim-cap-strip-top':
        settings=(surround.get('cap') or {}).get('stripSettings') or {}
        if not settings.get('fixing'):
            return None
    elif panel:=re.fullmatch(r'trim-cap-(?:decor|board)-0-(vertical|flat|strip)',key):
        settings=surround.get('cap') or {}
        if panel[1]!='strip' and not settings.get('fixing'):
            return None
        if settings.get('shape')=='angle' and panel[1]=='flat':
            return None
    else:
        return None
    fix=settings.get('fixing') or {}
    count=fix.get('count')
    names={'cam_dowel':['Эксцентриковая стяжка для плиты 18 мм','Шкант деревянный 8×35'],
           'dowel':['Шкант деревянный 8×35'],'confirmat':['Конфирмат 7×50'],
           'bracket':['Уголок для фальшпланки'],'screw':['Шуруп для планки']}
    selected=names.get(fix.get('kind'),[])
    if not selected or not count:
        note=' + '.join(selected) or 'Крепление планки'
        return [],note+'. Количество и присадку уточнить перед изготовлением.'
    return ([_row(name,count,'pcs',TRIM_JOINT['dowel_article'] if name.startswith('Шкант') else '') for name in selected],
            'Количество указано вручную на всю планку. Проверить крепление и присадку перед изготовлением.')


def _panel_hardware(it):
    meta = it.get('assistant_carcass') or {}
    key=it.get('item_id','').removeprefix(str(meta.get('group_id'))+':')
    spec = meta.get('spec') or {}
    surround=spec.get('surround') or {}
    if surround and it.get('module_type')=='blank' and key.startswith('trim-'):
        custom=_trim_hardware(surround,key)
        if custom is not None:
            return custom
    if key=='oven-batten' and spec.get('kitchenModel')=='base-oven':
        return [_row('Конфирмат 7×50',4),_row('Шуруп AKS 5×30 · фальшфасад',4,'pcs','12867')],None
    if spec.get('kitchenHood') or spec.get('kitchenVent'):
        # Two fittings per contacting edge in duct-joints.mjs. Legacy loose shelves
        # keep their supplied fittings until the duct is rebuilt.
        count = 0
        cover = spec.get('kitchenHood') or spec.get('kitchenVent') or {}
        if cover.get('shieldMount'):
            if key == 'hood-face' or re.fullmatch(r'vent-(?:mezz-)?(?:face[0-4]|screen)-rail-(top|bottom)',key):
                return [_row('Конфирмат 7×50',2)], None
            if key == 'hood-slide-top':
                return [], None
            if re.fullmatch(r'vent-(?:mezz-)?(?:face[0-4]|screen)',key):
                mode = (cover.get('shieldOverrides') or {}).get(key,cover['shieldMount'])
                if mode.startswith('magnet'):
                    qty = {'magnet2':2,'magnet4':4,'magnet6':6}[mode]
                    return [_row('Магнит AKS 38440 белый с ответной планкой',qty,'pcs','38440'),
                            _row('Саморез под магнит и планку · подобрать по толщине плиты',4*qty)], None
                return [_row('Эксцентриковая стяжка для плиты 18 мм',8 if spec.get('kitchenHood') else 4)], None
        if key in ('hood-left','hood-right'):
            count = 2
        elif key == 'hood-face':
            count = 6
        elif re.fullmatch(r'vent-(?:mezz-)?(?:face\d+|screen)',key):
            count = 4 if (spec.get('kitchenVent') or {}).get('insertMount') and not spec.get('kitchenHood') else 8
        elif (re.fullmatch(r'vent-(?:mezz-)?(?:[lr]\d+|turn-[lr])',key)
              or key.startswith(('shelf-vent-', 'shelf-hood-')) and it.get('blank_shelf') == 'board/confirmat'
              or spec.get('kitchenHood') and key in ('mezz-bottom','mezz-top','top')):
            count = 4
        if count:
            if (spec.get('kitchenHood') or {}).get('construction') and key.startswith(('hood-', 'vent-')):
                return [_row('Эксцентриковая стяжка для плиты 18 мм',count)],None
            return [_row('Конфирмат 7×50', count)], None
    post=(it.get('kitchen_trim') or {}).get('component')=='post'
    if post and it.get('blank_thickness_mm')!=18:
        return [],'Для двойного добора этой толщины уточните крепление стойки.'
    if post or surround and it.get('module_type')=='blank' and re.fullmatch(r'trim-(?:cap|(?:left|right)(?:-[1-9]\d*)?)-face',key):
        # Each complete native assembly has just one joint. Other boards and the
        # standalone end post do not add another set to the purchasing schedule.
        length=it['width'] if key=='trim-cap-face' else it['height']
        clear_span=length-2*TRIM_JOINT['symmetric_end_inset_mm']
        pairs=next((qty for limit,qty in TRIM_JOINT['pairs_by_clear_span'] if clear_span<=limit),None)
        if post and pairs is None:
            pairs=1+ceil(clear_span/600)
        if pairs is None:
            return [],'Эксцентрики для плиты 18 мм и шканты 8×35 (арт. '+TRIM_JOINT['dowel_article']+'). Для стыка '+str(length)+' мм количество пар указано в заметках сборки после импорта в БАЗИС.'
        return [_row('Эксцентриковая стяжка для плиты 18 мм',pairs),
                _row('Шкант деревянный 8×35',pairs,'pcs',TRIM_JOINT['dowel_article'])],None
    upper=spec.get('liftFront') or surround.get('upper')
    if it.get('blank_front_frame'):
        from .assistant_model import AKS_PUSH, DOOR_HINGES, z1_hinge_count
        main=spec.get('front') or {}
        mezz=key.startswith('mezz-door-')
        setup={'article':'70T950A.TL','push':upper['push']} if mezz else main['hinges'][key]
        fit=DOOR_HINGES[setup['article']]
        if code:=setup.get('modusFrame'):
            count=modus_frames.hinge_count(code,it['width'],it['height'],main.get('massKg'),setup.get('modusHandle'))
        else:
            count=z1_hinge_count(it['width'],it['height'],None if mezz else main.get('massKg'))
        if code in modus_frames.FACTORY:
            family = modus_frames.FACTORY[code]['factory']
            return [_row(('Петля PIN Modus MF 70' if code=='MF 70' else 'Комплект петель Modus '+family+' · 2 шт.'),
                         count if code=='MF 70' else 1,'pcs',setup['article'])],None
        rows=_blum_hardware(fit,upper.get('plate') if mezz else setup.get('plate'),count)
        option=setup.get('modusHandle') or {}
        if axes:=option.get('divs'):
            if option['style']!='MZS':
                shade=' · '+modus_frames.finish(it) if setup.get('modusOptions') else ''
                rows.append(_row('Ручка Modus '+option['style']+' · 80 мм'+shade,1,'pcs',option['style']))
            rows.append(_row('Крепление разделителя Modus с винтами',len(axes)*2,'pcs','MZS'))
        push=setup.get('push')
        if isinstance(push,dict):
            sku=push['article']
            rows.append(_row(AKS_PUSH[sku]['name'],1,'pcs',sku))
        elif push:
            rows.extend([_row('Толкатель AQ ONE-PUSH',1,'pcs','09.0019'),_row('Адаптер AQ',1,'pcs','09.0020'),_row('Ответная планка AQ',1,'pcs','09.0021')])
        return rows,None
    if upper and it.get('blank_axis')=='front' and re.fullmatch(r'mezz-door-(?:[12]-)?(?:left|right)',key):
        from .assistant_model import AKS_PUSH
        article=(upper.get('push') or {}).get('article')
        if spec.get('kitchenModel')=='tall-cargo':
            return [_row(AKS_PUSH[article]['name'],1,'pcs',article),
                    _row('Петля накладная PRIME 3D без пружины',2,'pcs','112706')],None
        if not spec.get('kitchenModel') and all(k in upper for k in ('height','leaves')) and 'width' in it and 'height' in it:
            return _upper_hardware(it, key, upper, article)
        note=('Беспружинные петли и газлифт' if upper['opening']=='lift' else 'Беспружинные петли')+' · модель и присадка подбираются по образцу.'
        return [_row(AKS_PUSH[article]['name'],1,'pcs',article)],note
    if it.get('blank_axis')=='front' and spec.get('front') and re.fullmatch(r'door-(?:(?:lower|upper|section-[0-3])-)?(?:left|right)',key):
        if spec.get('kitchenModel')=='wall-loft':
            if single:=spec.get('kitchenSingle'):
                if single['family'] in ('HK-S','HK-XS','HKi'):
                    from .assistant_model import compact_lift_parts
                    lift,count,hinges=compact_lift_parts(spec['width'],spec['height'],**single)
                    def part(sku,title,n):return _row('Blum · '+title,n,'pcs',sku)
                    if single['family']=='HKi':
                        return [part(lift,'пара HKi, полуврезные',1),part('24K42E1','крепление фасада EXPANDO',2),
                                part('24K8000','комплект заглушек',1)],None
                    if single['family']=='HK-S':
                        return [part(lift,'механизм HK-S',2),part('175H3100','крепление фасада',2),
                                part('20K8A01','заглушка серая',2),part('','шуруп 4 × 35 для механизма',6)],None
                    return [part(lift,'механизм HK-XS',count),part('20K5101','крепление к корпусу',count),
                            part('20K4101','крепление фасада',count),part('71B3550','петля 110°',hinges),
                            part('173L6100','ответная планка',hinges)],None
                from .assistant_model import single_lift_parts
                lift,arm=single_lift_parts(spec['width'],spec['height'],**single)
                rows=[_row('Blum AVENTOS '+single['family']+' top · силовой механизм',2,'pcs',lift),
                      _row('Blum · рычаг',2,'pcs',arm),
                      _row('Blum · крепление фасада',2,'pcs','20S4201')]
                if single['family']=='HL':
                    rows.extend([_row(f"Blum HL top · рез {spec['width']-151} мм",1,'pcs','22Q1076U'),
                                 _row('Blum · держатель',1,'pcs','22Q0002'),
                                 _row('Blum · заглушка',2,'pcs','22Q0003'),
                                 _row('Blum · компенсатор',1,'pcs','22Q0004')])
                return rows,None
            if hf:=spec.get('kitchenHF'):
                from .assistant_model import hf_top_parts
                lift,arm,n=hf_top_parts(spec['width'],spec['height'],hf['gramsM2'],hf['handleG'])
                if key=='door-upper-left':
                    return [_row('Blum CLIP top 120° без пружины',n,'pcs','70T5550.TL'),
                            _row('Blum · планка верхней петли',n,'pcs','173L6100')],None
                if key!='door-lower-left':
                    raise ValueError('Для HF top требуются две створки.')
                return [_row('Blum AVENTOS HF top · силовой механизм',2,'pcs',lift),
                        _row('Blum HF top · рычаг',2,'pcs',arm),
                        _row('Blum · крепление рычага',2,'pcs','175H3100'),
                        _row('Blum · средняя петля',n,'pcs','78Z5500T'),
                        _row('Blum · планка средней петли',n,'pcs','173L6100')],None
            if hk:=spec.get('kitchenHK'):
                from .assistant_model import hk_top_article
                article=hk_top_article(it['width'],it['height'],hk['gramsM2'],hk['handleG'],spec['height'])
                return [_row('Blum AVENTOS HK top · пара '+article[:-1]+'0',2,'pcs',article),
                        _row('Blum · крепление деревянного фасада · пара 20S4200',2,'pcs','20S4201')],None
            rows=[_row('Петля накладная PRIME h2 · верхнее крепление',2,'pcs',LOFT_HARDWARE['hinge']['article'])]
            height=spec['height']-2*spec['thickness']
            mounts=LOFT_HARDWARE['mounts']
            article=spec.get('kitchenLiftArticle') or ('115816' if height>=mounts['standard']['clearHeight'] else '115817')
            spring=LOFT_HARDWARE['springs'][article]
            if height<mounts[spring['mount']]['clearHeight']:
                return rows,'Проверьте высоту проёма под выбранный газлифт.'
            if spec.get('shelves') and spec.get('shelfSetback',0)<50:
                return rows,'Для газлифта оставьте 50 мм перед полкой.'
            quantity=1 if spec['front']['swing']=='pair' else 2
            return rows+[_row('Газлифт AKS · '+str(spring['force'])+' Н',quantity,'pcs',article)],None
        w,h=it['width'],it['height']
        if grip:=it.get('blank_edge_pull'):
            from .assistant_model import DOOR_HARDWARE
            rise=0 if (grip.get('install') or {}).get('kind')=='inner' else DOOR_HARDWARE[grip['article']]['edgeRise']
            if grip['edge'] in ('left','right'):w+=rise
            else:h+=rise
        mass=spec['front'].get('massKg') or w*h*18*700/1e9
        from .assistant_model import DOOR_HINGES
        selected=(spec['front'].get('hinges') or {}).get(key) or {}
        model=DOOR_HINGES.get(selected.get('article'),{})
        special=selected.get('special') or {}
        if special.get('production'):
            density={'thin':800,'fold':700,'glass':2500,'mirror':2500}[special['kind']]
            mass=max(spec['front'].get('massKg') or 0, (w+(special.get('returnWidth') or 0))*h*special['thickness']*density/1e9)
        levels=([(750,6),(1500,12),(2000,17),(2400,22)]
                if model.get('brand')=='Blum' and model['kind']!='blind'
                else [(900,8),(1600,13),(2000,17),(2400,22)])
        for n,(limit,kg) in enumerate(levels,2):
            if w<=(626 if (spec.get('workshop') or {}).get('cornerFinish')=='vmud' else 600) and h<=limit and mass<=kg:
                from .assistant_model import DoorHingeSetting, DOOR_HINGES
                setting=(spec['front'].get('hinges') or {}).get(key) or {}
                sku=DoorHingeSetting.model_validate(setting).article if setting else '112595'
                fitting=DOOR_HINGES[sku]
                if fitting.get('brand')=='Blum':
                    rows=_blum_hardware(fitting,setting.get('plate'),n,setting)
                elif fitting.get('mounts'):
                    rows=[_row(f"Петля {fitting['brand']} {fitting['series']} · {fitting['drillLabel']}",n,'pcs',sku)]
                    if fitting.get('mountPlate'):
                        rows.append(_row('Ответная планка '+fitting['brand'],n,'pcs',fitting['mountPlate']))
                else:
                    kind={'overlay':'накладная','half':'полунакладная','inset':'вкладная','blind':'под фальшпанель'}[fitting['kind']]
                    fixing='еврошурупы' if fitting['fixing']=='euro' else 'саморезы'
                    closing={'soft':'с доводчиком','springless':'без пружины','reverse':'с пружиной обратного действия'}[fitting['closing']]
                    rows=[_row(f"Петля {fitting['series']} {kind} {closing} с планкой H0 · {fixing}",n,'pcs',sku)]
                push=setting.get('push')
                if isinstance(push,dict):
                    from .assistant_model import AKS_PUSH
                    article=push['article']
                    rows.append(_row(AKS_PUSH[article]['name'],1,'pcs',article))
                elif push:
                    rows.extend([_row('Толкатель AQ ONE-PUSH с магнитом, белый',1,'pcs','09.0019'),
                                 _row('Адаптер для толкателя AQ, белый',1,'pcs','09.0020'),
                                 _row('Ответная планка AQ',1,'pcs','09.0021')])
                handle=(spec['front'].get('handles') or {}).get(key)
                if handle and handle['article'] not in ('118124','118129'):rows.append(_facade_handle_row(handle,it))
                return rows,None
        raise ValueError('Створка выходит за пределы таблицы AKS Ø35.')
    if key=='rear-brace':
        method=(spec.get('assembly') or {}).get('fixed') or spec.get('drawerFixing') or 'cam_dowel'
        return _fasteners(spec, [('left',method),('right',method)], rail=True)
    if key.startswith('niche-') and key.endswith('-divider'):
        _,section,level,*number,_=key.split('-')
        ends=1+int(int(level)>0 or spec.get('bottomFit')!='none' or bool(dict(enumerate(spec.get('drawerBanks') or [])).get(int(section))))
        zone=next((z for z in spec.get('nicheSplits') or [] if z['section']==int(section) and z['level']==int(level)),{})
        index=int(number[0]) if number else 0
        if index>=100:
            branch=next((b for b in zone.get('branches') or [] if b['id']==index-100),None)
            if not branch:
                raise ValueError('Не найдена вложенная перегородка.')
            return _fasteners(spec,[(None,branch['fixing'])]*2)
        if zone.get('postRanges') and (zone['postRanges'][index] or {}).get('bottom'):
            ends=2
        method='cam_dowel' if spec.get('kitchenDryer') else zone.get('fixing') or (spec.get('assembly') or {}).get('fixed') or spec.get('drawerFixing') or 'cam_dowel'
        if zone.get('postFixings'):
            method=zone['postFixings'][int(number[0]) if number else 0]
        return _fasteners(spec, [(None,method)]*ends)
    if spec.get('backDivider') is not None and key in ('back','back-right'):
        # One staggered nail row per half, as shown in the rear view.
        def board(key):
            return 36 if key in (spec.get('gluedPanels') or ()) else spec['thickness']
        span=spec['height']-board('top')-(0 if spec.get('bottomFit')=='none' else board('bottom'))
        return [_row('Гвозди 1,4x25 РМЗ',1+ceil(max(0,span-100)/100),'pcs','16181')],None
    if upper and any(upper.get(field) for field in ('sharedSides','followDividers','postOffsets','shelfCounts')) and re.fullmatch(r'mezz-divider(?:-own-\d+|-\d+)?',key):
        joint=spec.get('assembly') or {}
        return _fasteners(spec,[(None,joint.get(end) or 'cam_dowel') for end in ('dividerTop','dividerBottom')])
    upper_back=key=='mezz-back' and upper and (spec.get('backThickness') or not spec.get('back'))
    if upper_back or key=='back' and spec.get('backThickness') or key=='appliance-insert' and spec.get('kitchenModel')=='tall-appliance':
        # Two end cams, plus intermediate cams wherever a span exceeds 400 mm.
        per_side = max(2, 1 + ceil((it['height'] - 200) / 400))
        pairs = 2 * per_side + sum(1 + int((spec['width'] if not upper_back and spec.get(edge+'Fit')=='overlay' else it['width']) > 800)
                        for edge in (('top',) if not upper_back and spec.get('bottomFit')=='none' else ('bottom','top')))
        return [_row('Эксцентриковая стяжка · задняя стенка',pairs),_row('Шкант деревянный 8×35',pairs,'pcs','39319')],None
    if (it.get('module_type')=='blank' and it.get('blank_axis')=='side' and it.get('width') in (16,18,25)
            and (it.get('width')==18 or spec.get('dividerJoints')) and re.search(r':divider-\d+$',it.get('item_id',''))):
        index=int(it['item_id'].rsplit('-',1)[1])
        choices=spec.get('dividerJoints') or []
        if index < len(choices):
            ends=choices[index]
        else:
            legacy=spec.get('joints') or {}
            ends={end:'cam_dowel' if legacy.get(end)=='cam_dowel' else 'confirmat' for end in ('top','bottom')}
        removed=(spec.get('builtIn') or {}).get('omit',[])
        actual=[scheme for end,scheme in ends.items() if end not in removed and (end=='top' or spec.get('bottomFit')!='none')]
        return _fasteners(spec, [(None,method) for method in actual])
    meta=it.get('assistant_carcass') or {}
    spec=meta.get('spec') or {}
    sink_cabinet=spec.get('kitchenModel')=='base-sink' or spec.get('kitchenModel')=='base-corner' and (spec.get('workshop') or {}).get('sink')
    vmud=spec.get('kitchenModel')=='wall-corner' and (spec.get('workshop') or {}).get('cornerFinish')=='vmud'
    if (vmud or spec.get('kitchenModel')=='base-corner' and (spec.get('kitchenStandard') or 0)>=3) and key=='corner-blind':
        return [_row('Конфирмат 7×50',2)],None
    if (vmud or spec.get('kitchenModel')=='base-corner' and spec.get('kitchenStandard')==6) and key=='corner-strip-edge-body':
        return [_row('Шуруп универсальный AKS 5×30 · двойная бленда',3,'pcs','12867')],None
    if sink_cabinet and key in ('rail-front','rail-rear','rail-rear-lower'):
        single = spec.get('kitchenModel')!='base-corner' or key=='rail-front'
        method = (spec.get('joints') or {}).get('top','confirmat')
        return _fasteners(spec,[('left',method),('right',method)],rail=True,single=single)
    binding=it.get('blank_binding')
    if spec.get('builtIn') and key in ('top','bottom') and not binding:
        scheme=(spec.get('joints') or {}).get(key)
        return _fasteners(spec,[(side,scheme) for side in ('left','right') if side not in spec['builtIn']['omit']])
    if it.get('module_type')=='blank' and it.get('blank_axis')=='horizontal' and (binding or vmud and key=='bottom' or (it.get('assistant_carcass') or {}).get('spec',{}).get(it.get('item_id','').rsplit(':',1)[-1]+'Fit')=='overlay'):
        binding=binding or {}
        key=it.get('item_id','').rsplit(':',1)[-1]
        fixed=':' in it.get('item_id','') and (key in ('bottom','top') or key.startswith('rail-'))
        mounting=binding.get('mounting') or ('none' if fixed else 'sekura-95388')
        shelf = it.get('blank_shelf') or ''
        article = shelf.partition('/')[2]
        metadata = it.get('assistant_carcass') or {}
        cabinet_spec = metadata.get('spec') or {}
        joint_key = 'top' if cabinet_spec.get('kitchenModel') in ('base-basket','base-cargo','base-geo','base-swing','base-vitrine','base-drawer-unit','base-corner') and key in ('rail-front','rail-rear') else key
        scheme = article if shelf else (cabinet_spec.get('joints') or {}).get(joint_key)
        if key in ('mezz-bottom','mezz-top') and upper and upper.get('sharedSides'):
            scheme = (cabinet_spec.get('joints') or {}).get(key.removeprefix('mezz-'))
        if scheme in ('cam','cam_dowel','confirmat','confirmat_dowel'):
            if shelf and ((cabinet_spec.get('partFits') or {}).get(key) or {}).get('shelfFixing')!=scheme:
                scheme=(cabinet_spec.get('assembly') or {}).get('fixed') or scheme
            ends=[]
            for side in ('left','right'):
                visible_end=not shelf or binding.get(side+'_id')==str(metadata.get('group_id'))+':'+side
                ends.append((side if visible_end else None,scheme))
            return _fasteners(cabinet_spec,ends,rail=key.startswith('rail-'))
        if article:
            names={'95388':'SEKURA 2','60714':'SEKURA 6','70245':'SEKURA 6','134286':'Casper',
                   '134762':'MYSTI 12×22','134763':'MYSTI 14×16','80936':'АК133','103819':'АК133',
                   **dict.fromkeys(('1 61200 10 YA','1 61200 10 KB','1 61200 10 YQ','1 61200 30 YA','1 61200 30 KB','1 61200 30 YQ'),'Italiana Ferramenta GRACE'),
                   **dict.fromkeys(('1 61210 10 YA','1 61210 10 KB','1 61210 10 YQ','16121030YA','1 61210 30 KB','1 61210 30 YQ'),'Italiana Ferramenta GRACE'),'103814':'306','103820':'MV-09','103816':'АК104','103817':'АК104','64145':'АК104','103818':'АК104',
                   '48846':'SEKURA 0.8','48848':'SEKURA 0.8','39544':'SEKURA 0.8','39543':'L-003B','48862':'L-003B'}
            return [_row('Полкодержатель '+names.get(article,article),4,'pcs',article)],None
        if mounting=='sekura-95388':
            return [_row('Полкодержатель SEKURA 2 никель AKS',4,'pcs','95388')],None
    it=refresh_dryer_source(it)
    if modern_variant(it):return [_row(r['name'],r['quantity'],r['unit'],r.get('article') or '') for r in modern_hardware(it)],modern_contents(it)
    if wall_special_variant(it):return [_row(r['name'],r['quantity'],r['unit'],r.get('article') or '') for r in wall_special_hardware(it)],wall_special_contents(it)
    if open_tall_variant(it):return [_row(r['name'],r['quantity'],r['unit'],r.get('article') or '') for r in open_tall_hardware(it)],' '.join(filter(None,[open_tall_adjustment(it),open_tall_metrics(it)['lighting_note']])) or None
    if cargo_variant(it):return [_row(r['name'],r['quantity'],r['unit'],r.get('article') or '') for r in cargo_hardware(it)],cargo_adjustment(it)
    if dryer_variant(it):return [_row(r['name'],r['quantity'],r['unit'],r.get('article') or '') for r in dryer_hardware(it)],' '.join(dryer_variant(it)['warnings']) or None
    if dishwasher(it):return [_row(r['name'],r['quantity'],r['unit'],r.get('article') or '') for r in dishwasher_hardware(it)],None
    if gola_variant(it):return [_row(r['name'],r['quantity'],r['unit'],r.get('article') or '') for r in gola_hardware(it)],gola_note(it)
    upper=upper_variant(it)
    if upper and not upper['legacy']:
        return [_row(r['name'],r['quantity'],r['unit'],r.get('article') or '') for r in upper_hardware(it)],upper_adjustment_note(it)
    bid=it.get('bazis_id');h=int(it.get('height') or 0);w=int(it.get('width') or 0);rows=[]
    drawer=drawer_variant(it)
    if drawer:return [_row(r['name'],r['quantity'],r['unit'],r.get('article') or '') for r in metal_drawer_hardware(it)],('Опоры отличаются от исходных 100 мм; артикулы подобрать. В БАЗИС заменить опоры и выставить корпус на новую отметку без растяжения.' if (it.get('legHeightMm') or it.get('base_height') or 100)!=100 else None)
    if vitrine_variant(it):
        return [_row(r['name'],r['quantity'],r['unit'],r.get('article') or '') for r in vitrine_hardware(it)],None
    tall=tall_variant(it)
    if tall:
        return [_row(r['name'],r['quantity'],r['unit'],r.get('article','')) for r in tall_hardware(it)],tall_drawer_note(it)
    corner=corner_variant(it)
    if corner:
        return [_row(r['name'],r['quantity'],r['unit'],r.get('article','')) for r in corner['hardware_items']],None
    if bid in CORNER and it.get('bazis_sha256')==CORNER_SHA:
        return [*_sink_brackets(6),_row('Конфермат 7х50 мм,Zn',10),
                _row('Основание для кухонной опоры крепление Н5 под саморезы',3),
                _row('Опора регулируемая Н100 мм без основания регулировка -5 +20 мм - черная',3),
                _row('1031 Ножка пластиковая без базы, высота 100 мм',3),
                _row('1031 База для пластиковой ножки с упором под саморез',3),
                _row('Площадка клипсы усиленной (06.152)',3),_row('Клипса усиленная',3),
                _row('Стяжка-евровинт с потайной головкой под шестигранник, оцинкованный, Marcopol',5),
                _row('Шуруп 4х16',4),_row('Петля гидравлическая HCKT под фальшпанель с эксцентриком, Clip-On H=0',2)],None
    if bid in SINK_D1|SINK_D2:
        rows=[_row('1031 База для пластиковой ножки с упором под саморез',2),
              _row('1031 Ножка пластиковая без базы, высота 100 мм',2),_row('Клипса усиленная',2),
              _row('Конфермат 7х50 мм,Zn',10),
              _row('Опора регулируемая Н100 мм без основания регулировка -5 +20 мм - черная',2),
              _row('Основание для кухонной опоры крепление Н5 под саморезы',2),
              _row('Петля накладная с доводчиком 48мм h2 clip-on PRIME (саморезы, заглушки) (упак.-2шт.)',2 if bid in SINK_D1 else 4),
              _row('Площадка клипсы усиленной (06.152)',2),*_sink_brackets(4)]
        return rows,None
    if bid in OVEN:
        return [_row('Основание для кухонной опоры крепление Н5 под саморезы',4),
                _row('Опора регулируемая Н100 мм без основания регулировка -5 +20 мм - черная',4),
                _row('Крепление клипсы к цоколю из ДСП',2),_row('Клипса к пластиковой ножке (универсальная, без крепления)',2),
                _row('Конфермат 7х50 мм,Zn',12),_row('Саморез универсальный 5,0*30 желтый цинк (уп/0,5тыс.шт) AKS',2),
                _row('Шурупы 3.5х16 д5',2),_row('Направляющая шариковая h=45 L-500 AKS PLUS',1),
                _row('Шуруп 3.5х16 мм,Zn',16)],None
    if bid in D1|D2:
        rows=[dict(x) for x in LOWER_COMMON]
        rows.insert(6,_row('Петля накладная с доводчиком 48мм h2 clip-on PRIME',2 if bid in D1 else 4,'pcs','112602'))
        return rows,None
    if bid in DRAWERS:
        return drawer_hardware(DRAWERS[bid],int(it.get('depth') or 0)),None
    if bid in WALL_D1|WALL_D2|DRYER_D1|DRYER_D2:
        rows=[dict(x) for x in UPPER_COMMON]
        rows.append(_row('Петля накладная с доводчиком 48мм h2 clip-on PRIME',2 if bid in WALL_D1|DRYER_D1 else 4))
        if bid in DRYER_D1|DRYER_D2:
            rows.append(_row(f'Сушка для посуды {w} MOUNT, белый AKS',1))
            if h>850: rows.append(_row('Полкодержатель, Marcopol, оцинкованный',4))
        else:
            rows.append(_row('Полкодержатель, Marcopol, оцинкованный',8 if h>850 else 4))
        return rows,None
    return [],None

SPECIAL_MATERIALS={'glass':'Стекло 6 мм', 'mirror':'Зеркало 6 мм', 'mdf':'МДФ 12 мм'}


def module_contents(it):
    if s:=it.get('blum_case'):
        return ('Петли '+('слева' if s['side']=='left' else 'справа')+f" · проекция {s['span']} мм · стойка {s['depth']} мм"
                +(' · закреплённая полка' if s['shelf'] else ' · без полки'))
    if kind:=it.get('blank_front_material'):
        from .kitchen_estimate import special_front
        if code:=(special_front(it) or {}).get('reversePlate'):
            edge,axis=('21','22,5') if code=='175M4C20N' else ('12','21,5')
            return (SPECIAL_MATERIALS[kind]+f' · планка {code} на клей, отступ {edge} мм, без сверления. '
                    f'Боковина · чашка 71B9750 Ø35 × 13, ось {axis} мм от передней кромки, два Ø2 × 10 мм.')
        if code:=(special_front(it) or {}).get('glassArticle'):
            return f'Стекло 6 мм · {code} · сквозное Ø26 на петлю и полировка до закалки. Колпачок 84.4140 с двумя винтами 605.1100.'
        return (SPECIAL_MATERIALS[kind]+' · '+('EXPANDO T · два глухих Ø10 × 6 на петлю, отделка плоскостей и торцов.'
                if kind=='mdf' else 'CRISTALLO · полировка по периметру, приклейка площадок без сверления.'))
    if ':hinge-stile-' in it.get('item_id',''):
        return 'Стойка лицевой рамы · в торец Ø2 × 10 мм, шаг 32 мм, 9,5 мм от передней кромки. Узел крепления рамы согласовать.'
    if ':fold-return-door-' in it.get('item_id',''):
        return 'Вторая створка · ответная планка 173L6100. Чашка 79T8500 на основной створке.'
    if (code:=it.get('blank_front_frame')) in modus_frames.ALL_FRAMES:
        note='Рамка Modus '+code+' · '+modus_frames.finish(it)+' · '+modus_frames.operations(code)
        option=modus_frames.handle(it)
        if axes:=option.get('divs'):
            note+=' Оси от низа '+', '.join(f'{y:g}' for y in axes)+' мм.'
            if option['style']!='MZS':
                note+=f" Ручка {option['style']} на № {option['row']} снизу со стороны открывания. Вставить с торца до установки стоек."
        elif code=='MZ 13-01':
            note+=f" Хват 250 мм на свободной стойке. Центр от низа {option.get('center',it['height']/2):g} мм."
        return note
    if it.get('blank_front_frame')=='Z1':
        return 'Распашная витрина. Петли закрепить в алюминиевой стойке Z1, выбранные ответные планки H0 — на стойке корпуса.'
    grip=it.get('blank_edge_pull')
    if grip:
        row=_facade_handle_row(grip,it)
        edge={'left':'Левый','right':'Правый','top':'Верхний','bottom':'Нижний'}[grip['edge']]
        length=row['qty']*1000
        from .assistant_model import DOOR_HARDWARE
        product=DOOR_HARDWARE[grip['article']]
        width=grip.get('grooveWidth') or product['trialGrooveWidth']
        depth=11 if (grip.get('install') or {}).get('kind')=='inner' else grip.get('grooveDepth') or product['trialGrooveDepth']
        kerf=f"Паз {width:g} × {depth:g} мм (ширина × глубина), ось {product.get('grooveCenterFromFace',9):g} мм от лицевой пласти."
        fit=grip.get('install') or {}
        if fit.get('kind')=='inner':
            kerf+=f" Вырез {fit['length']:g} × 28 мм от {fit['offset']:g} мм. Паз на дне выреза. Две внутренние заглушки."
        elif fit.get('kind')=='outer':
            kerf+=" Две наружные заглушки."
        if grip.get('grooveWidth') is None:kerf+=' Расчётная посадка, проверить на обрезке перед серией.'
        return f"{edge} торец под ручкой оклеить ПВХ {it.get('blank_edge_thickness_mm', 2):g} мм. Глубина паза от готового торца. Длина отрезка ручки {'Modus' if product.get('modus') else 'AKS'} {grip['article']} — {length:g} мм. {kerf}"
    it=refresh_dryer_source(it)
    v=gola_variant(it) or dryer_variant(it) or cargo_variant(it);dish=dishwasher(it)
    gola_front=(v and v.get('execution')=='gola') or (dish and dish.get('variant')=='gola')
    alignment=' От лицевой поверхности закрытого фасада до переднего края столешницы 0,5 мм.' if gola_front else ''
    if modern_variant(it):return modern_contents(it)+alignment
    if wall_special_variant(it):return wall_special_contents(it)+alignment
    if open_tall_variant(it):return open_tall_contents(it)+alignment
    if cargo_variant(it):return cargo_contents(it)+alignment
    if dryer_variant(it):return dryer_contents(it)+alignment
    if dish:return dishwasher_contents(it)+alignment
    if gola_variant(it):return gola_contents(it)+alignment
    if upper_variant(it):return upper_contents(it)
    if drawer_variant(it):return drawer_contents(it)
    if vitrine_variant(it):return vitrine_contents(it)
    bid=it.get('bazis_id');h=int(it.get('height') or 0);w=int(it.get('width') or 0)
    tall=tall_variant(it)
    if tall:
        row=tall['row_height'];n=tall['doors_per_section'];fw=w/n-3
        opening={'left':'L, петли слева','right':'P, петли справа','double':'Д2, две створки в каждой секции'}[tall['opening']]
        if tall.get('execution')=='gola':
            fronts=[p for p in tall['panels'] if p['role']=='front']
            sizes=', '.join(f"{p['size'][1]+(h-tall['native_height'] if p['stretch']=='height' else 0):g} × {p['size'][0]+(w-600)/n:g}" for p in fronts)
            return (f"Gola L; база {row} мм, цоколь 100 мм; {opening}; "
                    +('полки' if tall['layout']=='storage' else ('ящик' if tall['drawer'] else 'дверь')+' + духовка'+(' + СВЧ' if tall['microwave'] else ''))
                    +(f"; ниша духовки 564 × 595 мм на отметке {tall['oven_bottom']:g} мм" if tall['family']=='appliance' else '')
                    +('; ниша СВЧ 564 × 380 мм' if tall['microwave'] else '')
                    +f"; фасады {sizes} мм; {tall_shelf_count(it)} съёмн. полк. сверху; профиль AKS 89731, отрезок {w} мм"
                    +('; '+tall_drawer_note(it) if tall_drawer_note(it) else ''))
        if tall.get('family')=='appliance':
            lower=next(p for p in tall['panels'] if p['key']=='front-lower')
            upper=next(p for p in tall['panels'] if p['key']=='door-upper')
            return (f"база нижнего ряда {row} мм, цоколь 100 мм; {opening}; "
                    +('шуфляда' if tall['drawer'] else 'дверь')+' + духовка'+(' + микроволновка' if tall['microwave'] else '')
                    +f"; ниша духовки 564 × 595 мм на отметке {tall['oven_bottom']:g} мм от пола"
                    +('; ниша СВЧ 564 × 380 мм' if tall['microwave'] else '')
                    +f"; фасады {lower['size'][1]:g} × 597 и {upper['size'][1]+h-tall['native_height']:g} × 597 мм; "
                    +f"{tall_shelf_count(it)} съёмн. полк. сверху; задние стенки 3 мм в пазу; за техникой открытый проём"
                    +('; '+tall_drawer_note(it) if tall_drawer_note(it) else ''))
        return (f'база нижнего ряда {row} мм = корпус {row-100} + цоколь 100 мм, без столешницы; '
                f'{opening}; {n*2} фасадов: нижние {row-103:g} × {fw:g} мм, верхние {h-row-1.5:g} × {fw:g} мм; '
                f'горизонтальный зазор 1,5 мм; нижняя полка на конфирматах; {tall_shelf_count(it)} съёмн. полк. сверху; задняя стенка 3 мм')
    corner=corner_variant(it)
    if corner:
        n=corner['door_count'];door_width=(w-631-3*(n-1))/n
        side='левый' if corner['side']=='left' else 'правый'
        fill='три вертикальные царги, нижняя сзади над дном' if corner['purpose']=='sink' else 'полка; задняя стенка 3 мм; две горизонтальные царги'
        return f'{side} угол; установочная ширина {w} мм = корпус {w-50} мм + отступ 50 мм; фальшпанель 120 мм (фасад) + 458 мм (корпус); {n} дверц. шириной {door_width:g} мм; бленда 50 мм; {fill}; шесть ножек'
    if bid in CORNER and it.get('bazis_sha256')==CORNER_SHA:
        return f'установочная ширина {w} мм = корпус {w-50} мм + отступ 50 мм; фальшпанель 578 мм; дверца {w-631} мм; три бленды 50 мм; три вертикальные царги; шесть ножек'
    if bid in SINK_D1|SINK_D2:
        return 'корпус; '+('1 фасад' if bid in SINK_D1 else '2 фасада')+'; 3 вертикальные царги (2 сверху, 1 сзади над дном); ножки'
    if bid in OVEN:
        return 'корпус шириной 600 мм; верхняя ниша 595 мм; перегородка; нижняя шуфляда; направляющие; ножки'
    if bid in DRAWERS:
        return f"корпус; фасады ящиков; {DRAWERS[bid]} ящика; задняя стенка; днища ящиков; направляющие"
    if bid in DRYER_D1|DRYER_D2:
        return f"корпус; {'1 фасад' if bid in DRYER_D1 else '2 фасада'}; задняя стенка; сушка {w} мм"+("; верхняя полка" if h>850 else "")
    if bid in WALL_D1|WALL_D2:
        return f"корпус; {'1 фасад' if bid in WALL_D1 else '2 фасада'}; задняя стенка; {2 if h>850 else 1} полк."
    if bid in D1|D2:
        return f"корпус; {'1 фасад' if bid in D1 else '2 фасада'}; задняя стенка; полка; основание/ножки"
    return 'состав определяется выбранным модулем'

def module_materials(it,body,front,materials=None):
    if second:=it.get('blank_backing_variant_id'):
        from .constructor_cutlist import glue_faces
        a,b=glue_faces(it)
        return [(a+' · 18 мм',body or 'Не выбран'),(b+' · 18 мм',(materials or {}).get(str(second),'Не выбран')),
                ('Общая кромка 36 мм',it.get('blank_edge_code') or '0000')]
    if kind:=it.get('blank_front_material'):
        return [(SPECIAL_MATERIALS[kind],f"{it['height']:g} × {it['width']:g} мм")]
    if (code:=it.get('blank_front_frame')) in modus_frames.ALL_FRAMES:
        shade=' · '+modus_frames.finish(it) if modus_frames.setting(it).get('modusOptions') else ''
        rows=[(modus_frames.material(it,i)+' 4 мм',f"{w:g} × {h:g} мм") for i,(w,h) in enumerate(modus_frames.panes(it))]
        rows.extend((f'Modus {sku}'+shade,f'{length:g} мм') for sku,length in modus_frames.rails(code,it['width'],modus_frames.handle(it)))
        return rows+[(f"Modus {p['sku']}"+shade,f"{length:g} мм") for p,length in modus_frames.members(code,it['width'],it['height'])]
    if it.get('blank_front_frame')=='Z1':
        w,h=it['width'],it['height']
        return [('Профиль Z1',f"2 × {h:g} мм и 2 × {w:g} мм · рез 45°"),('Стекло 4 мм',f"{w-27.5:g} × {h-27.5:g} мм")]
    if grip:=it.get('blank_edge_pull'):
        row=_facade_handle_row(grip,it)
        return [('Заготовка фасада 18 мм',body or 'Не выбран'),('Алюминиевый профиль',f"{row['name']} · {grip['article']}")]
    it=refresh_dryer_source(it)
    if dishwasher(it):
        profiles=dishwasher(it)['profiles']
        profile=profiles[0].get('documentation_profile',profiles[0]) if profiles else None
        return [('Фасад 18 мм',front if front and front!='Не выбран' else 'Evagloss P004')]+([('Профиль',profile['material_name'])] if profile else [])
    if modern_variant(it):
        v=modern_variant(it);rows=[('Корпус 18 мм',body or 'Не выбран'),('Фасады 18 мм',front or 'Не выбран')]
        if v['back']!='none':rows.append(('Задняя стенка 3 мм',(materials or {}).get(str(it.get('back_variant_id')),'ЛХДФ 3ММ Белый')))
        return rows
    if wall := wall_special_variant(it):
        if wall.get('fixed_native'):
            back=wall['back']
            return [('Корпус 18 мм',body or 'Не выбран'),('Фасады 18 мм',front or 'Не выбран'),
                    (f"Задняя стенка {back['thickness']:g} мм",(materials or {}).get(str(it.get('back_variant_id')),back['material_name']))]
        if wall['family'].startswith('vitrine'):return [('Корпус 18 мм',body or 'Не выбран'),('Задняя стенка 3 мм',(materials or {}).get(str(it.get('back_variant_id')),'ЛХДФ 3ММ Белый')),('Фасады и полки','Стекло 4 мм'),('Рамки фасадов','Z1')]
    if open_tall_variant(it):return [('Корпус и полки 18 мм',body if body and body!='Не выбран' else 'ЛДСП- БЕЛЫЙ'),('Задняя стенка ЛДСП 18 мм',(materials or {}).get(str(it.get('back_variant_id')),body if body and body!='Не выбран' else 'ЛДСП- БЕЛЫЙ'))]
    cargo=cargo_variant(it)
    if cargo:
        return [('Корпус 18 мм',body if body and body!='Не выбран' else 'ЛДСП- БЕЛЫЙ'),('Фасад 18 мм',front if front and front!='Не выбран' else 'Evagloss P004'),('Задняя стенка 3 мм',(materials or {}).get(str(it.get('back_variant_id')),'ЛХДФ 3ММ Белый'))]+([('Профиль',cargo['profiles'][0]['material_name'])] if cargo['profiles'] else [])
    gola=gola_variant(it)
    if gola and not drawer_variant(it):
        materials=materials or {}
        rows=[('Корпус 18 мм',body or 'ЛДСП- БЕЛЫЙ'),('Фасады 18 мм',front or 'Evagloss P004'),('Профиль','Gola AKS, чёрный')]
        if gola['purpose']!='sink':rows.append(('ЛХДФ 3 мм',materials.get(str(it.get('back_variant_id')),'ЛХДФ 3ММ Белый')))
        if gola['system']=='ball':rows.append(('Стенки ящиков 18 мм',body or 'ЛДСП- БЕЛЫЙ'))
        return rows
    if upper_variant(it):
        materials=materials or {}
        return [('Корпус 18 мм',body if body and body!='Не выбран' else 'ЛДСП- БЕЛЫЙ'),
                ('Фасады 18 мм',front if front and front!='Не выбран' else 'Evagloss P004'),
                ('Задняя стенка 3 мм',materials.get(str(it.get('back_variant_id')),'ЛХДФ 3ММ Белый'))]
    if drawer_variant(it):
        materials=materials or {}
        ids={str(v) for k,v in it.get('part_materials',{}).items() if k.startswith('drawer-')}
        drawer_names='; '.join(sorted({materials.get(v,'Материал '+v) for v in ids})) if ids else 'Не выбран · требуется ЛДСП 16 мм; цвет в 3D — по корпусу'
        return [('Корпус 18 мм',body or 'ЛДСП- БЕЛЫЙ'),('Фасады 18 мм',front or 'Evagloss P004'),('Днища и задние стенки ящиков 16 мм',drawer_names),('Фурнитура','Белая'),('Задник корпуса 3 мм',materials.get(str(it.get('back_variant_id')),'ЛХДФ 3ММ Белый'))]
    if vitrine_variant(it):
        return [('Корпус и задняя стенка 18 мм',body if body and body!='Не выбран' else 'ЛДСП- БЕЛЫЙ'),('Фасад и полки','Стекло 4 мм'),('Рамка','Z1, чёрный'),('Уплотнитель','Уплотнитель Z1, совместимость уточнить у поставщика')]
    bid=it.get('bazis_id');corner=corner_variant(it);tall=tall_variant(it);known=bool(corner or tall) or bid in set(DRAWERS)|WALL_D1|WALL_D2|DRYER_D1|DRYER_D2|SINK_D1|SINK_D2|OVEN or (bid in CORNER and it.get('bazis_sha256')==CORNER_SHA)
    if known and (not body or body=='Не выбран'):body='ЛДСП- БЕЛЫЙ'
    if known and (not front or front=='Не выбран'):front='Evagloss P004'
    rows=[('Корпус',body or 'Не выбран'),('Фасад',front or 'Не выбран')]
    if tall or (corner and corner['purpose']=='shelf') or bid in D1|D2|set(DRAWERS)|WALL_D1|WALL_D2|DRYER_D1|DRYER_D2:rows.append(('Задняя стенка','ЛХДФ 3ММ Белый'))
    if bid in set(DRAWERS)|OVEN:
        rows.extend([('Короба ящиков','ЛДСП- БЕЛЫЙ'),('Днища ящиков','ЛХДФ 3ММ Белый')])
    return rows

def preview_image(raw,max_w=WIDTH,max_h=92*mm):
    if not raw:return None
    reader=ImageReader(BytesIO(raw));w,h=reader.getSize()
    scale=min(max_w/w,max_h/h)
    image=RLImage(BytesIO(raw),width=w*scale,height=h*scale)
    image.hAlign='CENTER'
    return image

def render(name,scene,materials,preview_png=None,module_previews=None):
    module_previews=module_previews or {}
    root=Path(__file__).parent/'document_assets'
    for file,expected in FONTS.items():
        path=root/file
        if hashlib.sha256(path.read_bytes()).hexdigest()!=expected: raise ValueError('Font integrity')
        pdfmetrics.registerFont(TTFont('MF-Bold' if 'Bold' in file else 'MF',str(path)))
    styles={
      'title':ParagraphStyle('t',fontName='MF-Bold',fontSize=15,leading=17,textColor=FOREST,spaceAfter=1),
      'section':ParagraphStyle('sec',fontName='MF-Bold',fontSize=11,leading=13,textColor=FOREST,spaceBefore=2,spaceAfter=4),
      'module':ParagraphStyle('mod',fontName='MF-Bold',fontSize=8,leading=10,textColor=FOREST,spaceAfter=2),
      'head':ParagraphStyle('h',fontName='MF-Bold',fontSize=7,leading=8,textColor=FOREST),
      'body':ParagraphStyle('b',fontName='MF',fontSize=6.6,leading=7.8,textColor=INK),
      'small':ParagraphStyle('s',fontName='MF',fontSize=6,leading=7,textColor=MUTED)}
    p=lambda x,s='body':Paragraph(escape(str(x)),styles[s])
    room=scene.get('room') or {'width':4200,'depth':3200,'height':2700}
    items=scene.get('items') or [{'module_type':scene.get('module_type','chest'),'name':MODULES.get(scene.get('module_type','chest'),'Модуль'),
        'width':scene.get('width',1000),'height':scene.get('height',850),'depth':scene.get('depth',450),'x':0,'z':0,'rotation':0,
        'body_variant_id':scene.get('body_variant_id'),'front_variant_id':scene.get('front_variant_id')}]
    summary=[]
    for i,it in enumerate(items,1):
        body=materials.get(str(it.get('body_variant_id')),'Не выбран')
        front='Стекло 4 мм / Z1' if (wall_special_variant(it) or {}).get('family','').startswith('vitrine') else 'Без фасада' if open_tall_variant(it) else 'Стекло 4 мм / Z1 чёрный' if vitrine_variant(it) else materials.get(str(it.get('front_variant_id')),'Не выбран')
        position=f"X {it.get('x',0)} · Z {it.get('z',0)} · {it.get('rotation',0)}°"
        if it.get('module_type')=='wall_cabinet':
            bottom=it.get('elevation_mm')
            if bottom is None:bottom=max(0,room.get('height',2700)-it['height']-500)
            position+=f" · низ {bottom:g} мм · верх {bottom+it['height']:g} мм"
        summary.append([p(i),p(it.get('name') or MODULES.get(it.get('module_type'),'Модуль')),
            p(f"{it.get('width')} x {it.get('height')} x {it.get('depth')}"),p(position),
            p(body,'small'),p(front,'small')])
    story=[p('Martin Forest · 3D-проект','title'),p(name,'head'),
      p(f"Помещение: {room.get('width')} x {room.get('depth')} x {room.get('height')} мм · Модулей: {len(items)}",'body')]
    hero=preview_image(preview_png)
    if hero:story.extend([Spacer(1,2*mm),hero,Spacer(1,2*mm)])
    table=Table([[p(x,'head') for x in ['№','Модуль','Ш x В x Г, мм','Положение','Корпус','Фасад']]]+summary,
      colWidths=[WIDTH*.04,WIDTH*.17,WIDTH*.14,WIDTH*.16,WIDTH*.245,WIDTH*.245],repeatRows=1)
    table.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),MINT),('LINEBELOW',(0,0),(-1,-1),.3,RULE),
      ('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),3),('RIGHTPADDING',(0,0),(-1,-1),3),
      ('TOPPADDING',(0,0),(-1,-1),2),('BOTTOMPADDING',(0,0),(-1,-1),2)]))
    story.extend([table,Spacer(1,3*mm),p('Предварительная 3D-спецификация. Далее каждый модуль расположен на отдельном листе, затем идёт сводная закупка. Цены заполняются по фактическому прайсу.','small'),PageBreak()])
    aggregate=OrderedDict()
    kits = project_lighting_kits(items)
    extra_foot_hosts = set()
    for it in items:
        spec = (it.get('assistant_carcass') or {}).get('spec') or {}
        if spec.get('kitchenModel')=='base-corner' and (spec.get('feet') or {}).get('article') in PLINTH_FEET:
            from .kitchen_estimate import project_corner_plinth_feet
            extra_foot_hosts.update(project_corner_plinth_feet(items))
            break
    lighting_prices = {}
    def money(value):
        return 'Уточнить' if value is None else f'{value:.2f}'.replace('.', ',')
    for i,it in enumerate(with_installed_drawer_depths(items),1):
        if i>1: story.append(PageBreak())
        story.append(p('Комплектация по модулям','title'))
        title=f"{i}. {it.get('name') or MODULES.get(it.get('module_type'),'Модуль')} · {it.get('width')} x {it.get('height')} x {it.get('depth')} мм"
        body=materials.get(str(it.get('body_variant_id')),'Не выбран');front='Стекло 4 мм / Z1' if (wall_special_variant(it) or {}).get('family','').startswith('vitrine') else 'Без фасада' if open_tall_variant(it) else 'Стекло 4 мм / Z1 чёрный' if vitrine_variant(it) else materials.get(str(it.get('front_variant_id')),'Не выбран')
        hardware,note=hardware_for(it,extra_plinth_foot=it.get('item_id') in extra_foot_hosts)
        if cut:=it.get('blank_plinth_notch'):
            from .wardrobe_plinth import notch_note
            note=' '.join(filter(None,[note,notch_note(cut)]))
        if kit := kits.get(it.get('item_id')):
            hardware = [*hardware, *kit['rows']]
            mounting = [f"Группа {i}: {g['watts']:g} Вт, блок {g['rated']} Вт" for i, g in enumerate(kit['groups'], 1)]
            note = ' '.join(filter(None, [note, *mounting, *kit['notes']]))
        rows=[[p(x,'head') for x in ['№','Наименование','Артикул / тип','Кол-во','Ед.','Цена BYN','Сумма BYN','Компл.']]]
        for n,r in enumerate(hardware,1):
            qty=r.get('qty');unit={'pcs':'шт.','set':'компл.','m':'м'}.get(r.get('unit'),r.get('unit',''))
            rows.append([p(n),p(r['name']),p(r.get('article') or '', 'small'),p(qty if qty is not None else ''),p(unit),p(money(r['price']) if 'price' in r else ''),p(money(r['amount']) if 'amount' in r else ''),p('[ ]')])
            k=(r['name'],r.get('article') or '',unit)
            if 'price' in r:
                lighting_prices.setdefault(k, []).append((r['price'],r['amount']))
            if k not in aggregate: aggregate[k]=0
            aggregate[k]=round(aggregate[k]+qty,6) if isinstance(qty,(int,float)) and aggregate[k] is not None else None
        if not hardware:
            rows.append([p(''),p('Фурнитура для этого модуля не описана подтверждённой спецификацией.'),p(''),p(''),p(''),p(''),p(''),p('')])
        hwtable=Table(rows,colWidths=[WIDTH*.035,WIDTH*.35,WIDTH*.15,WIDTH*.075,WIDTH*.07,WIDTH*.10,WIDTH*.11,WIDTH*.07],repeatRows=1)
        hwtable.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),MINT),('BACKGROUND',(0,1),(-1,-1),PALE),
          ('GRID',(0,0),(-1,-1),.3,RULE),('VALIGN',(0,0),(-1,-1),'TOP'),
          ('LEFTPADDING',(0,0),(-1,-1),3),('RIGHTPADDING',(0,0),(-1,-1),3),('TOPPADDING',(0,0),(-1,-1),2),('BOTTOMPADDING',(0,0),(-1,-1),2)]))
        material_rows=[[p('Материал','head'),p('Значение','head')]]
        material_rows.extend([[p(kind),p(value)] for kind,value in module_materials(it,body,front,materials)])
        module_image=preview_image(module_previews.get(str(it.get('item_id'))),110*mm,38*mm)
        side_preview=bool(vitrine_variant(it) and module_image)
        material_table=Table(material_rows,colWidths=[WIDTH*(.20 if side_preview else .22),WIDTH*(.31 if side_preview else .72)])
        material_table.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),MINT),('GRID',(0,0),(-1,-1),.3,RULE),
          ('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),3),('RIGHTPADDING',(0,0),(-1,-1),3),
          ('TOPPADDING',(0,0),(-1,-1),2),('BOTTOMPADDING',(0,0),(-1,-1),2)]))
        countertop=''
        if it.get('module_type')=='base_cabinet':
            thickness=it.get('countertopThicknessMm') or it.get('worktop_thickness') or 38
            countertop=(' Столешница над модулем отключена.' if it.get('countertopEnabled') is False else
                f" Столешница {thickness} мм, глубина {it.get('countertopDepthMm') or 600} мм; "+
                ('еврозапил на угловых стыках' if it.get('countertopJoint')=='euro' else 'обычное соединение')+
                f". Высота со столешницей: {it['height']+thickness} мм.")
        block=[p(title,'module'),p('Состав: '+module_contents(it)+countertop,'body'),Spacer(1,1.5*mm),p('Фурнитура','section'),hwtable]
        if note:block.extend([Spacer(1,1*mm),p(note,'small')])
        if side_preview:
            footer=Table([[[p('Материалы','section'),material_table],[p('Вид модуля','section'),module_image]]],colWidths=[WIDTH*.54,WIDTH*.46])
            footer.setStyle(TableStyle([('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),0),('RIGHTPADDING',(0,0),(-1,-1),0)]))
            block.extend([Spacer(1,2*mm),footer])
        else:
            block.extend([Spacer(1,2*mm),p('Материалы','section'),material_table])
            if module_image:block.extend([Spacer(1,2*mm),p('Вид модуля','section'),module_image])
        block.append(Spacer(1,2*mm))
        story.append(KeepTogether(block))
    if scene.get('plinths'):
        story.extend([PageBreak(),p('Цоколи по рядам','title')])
        for i,entry in enumerate(scene['plinths'],1):
            material_id=entry.get('material_id') or next((it.get('plinthMaterialId') for it in items if it['item_id'] in entry['members']),None)
            story.extend([p(f'Цоколь ряда {i}','module'),p(plinth_summary(scene,entry),'body'),p('Материал: '+str('по модулям; см. экспорт БАЗИС' if entry.get('automatic') and not material_id else materials.get(str(material_id),'Evagloss P004 · из исходного FR3D')),'small'),Spacer(1,3*mm)])
    story.extend([PageBreak(),p('Сводная закупка фурнитуры','title'),p('Количество суммируется по модулям. Для комплектов подсветки указаны цены из сметы шкафа.' if kits else 'Количество суммируется по модулям. Цена и сумма оставлены пустыми до подключения/ввода актуального прайса.','small')])
    rows=[[p(x,'head') for x in ['№','Наименование','Артикул / тип','Всего','Ед.','Цена BYN','Сумма BYN','Компл.']]]
    for n,((label,article,unit),qty) in enumerate(aggregate.items(),1):
        entries = lighting_prices.get((label,article,unit),[])
        price = total_price = ''
        if entries:
            prices = {v for v,_ in entries}
            price = money(entries[0][0]) if len(prices)==1 else 'По шкафам'
            total_price = money(sum(a for _,a in entries)) if all(a is not None for _,a in entries) else 'Уточнить'
        rows.append([p(n),p(label),p(article,'small'),p(qty if qty is not None else 'Уточнить'),p(unit),p(price),p(total_price),p('[ ]')])
    if len(rows)==1: rows.append([p(''),p('Нет подтверждённых строк фурнитуры для суммирования.'),p(''),p(''),p(''),p(''),p(''),p('')])
    total=Table(rows,colWidths=[WIDTH*.035,WIDTH*.35,WIDTH*.15,WIDTH*.075,WIDTH*.07,WIDTH*.10,WIDTH*.11,WIDTH*.07],repeatRows=1)
    total.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),MINT),('GRID',(0,0),(-1,-1),.3,RULE),('VALIGN',(0,0),(-1,-1),'TOP'),
      ('LEFTPADDING',(0,0),(-1,-1),3),('RIGHTPADDING',(0,0),(-1,-1),3),('TOPPADDING',(0,0),(-1,-1),2),('BOTTOMPADDING',(0,0),(-1,-1),2)]))
    story.append(total)
    if kits:
        label = 'Итого подсветка' if all(k['complete'] for k in kits.values()) else 'Подсветка по известным ценам'
        story.append(p(label + ' · ' + money(sum(k['subtotal'] for k in kits.values())) + ' BYN','section'))
    story.extend([Spacer(1,3*mm),p('Производственная деталировка, кромка, склейка и окончательная стоимость подтверждаются в редакторе заказа. Фурнитура без подтверждённой спецификации не додумывается.','small')])
    buf=BytesIO();doc=SimpleDocTemplate(buf,pagesize=PAGE,leftMargin=8*mm,rightMargin=8*mm,topMargin=8*mm,bottomMargin=8*mm)
    doc.build(story, canvasmaker=Canvas)
    return buf.getvalue()
