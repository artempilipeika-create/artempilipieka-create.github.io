"""Measured kitchen parts, shared row accessories and their owners in a quotation."""
import json
import re
import subprocess
from collections import Counter, defaultdict
from decimal import Decimal, ROUND_HALF_UP
from functools import lru_cache
from pathlib import Path
from threading import BoundedSemaphore

from .assistant_model import (
    DECOR_CENTRES, DECOR_FEET, PLINTH_FEET, KITCHEN_BASKETS, KITCHEN_PULLOUTS,
    TALL_CARGO_KITS, metal_drawer_kit,
)
from .three_d_document import AKS_GUIDES, LOFT_HARDWARE
from .three_d_drawers import drawer_variant, drawer_configuration
from .three_d_cargo import cargo_variant
from .three_d_pullout_dryers import dryer_variant
from .commercial_dimensions import milling_gauge

ROOT = Path(__file__).parent
KITCHEN = {'blum_case', 'base_cabinet', 'wall_cabinet', 'tall_cabinet'}
SHARED = ('shared', '')
AKS_PRICE_REQUESTS = {'117806', '117360', '117833', '117831', '117818', '117837', '85881', '72255'}
HETTICH_PRICE_REQUESTS = {'70152', '61852', '79693'}
_PROCESSES = BoundedSemaphore(2)


@lru_cache(maxsize=1)
def reference_prices():
    # Approved budget estimates only. Never populate the supplier or purchasing catalogue.
    return json.loads((ROOT / 'estimate_data/kitchen_references.json').read_text('utf-8'))


def reference_price(article, unit):
    ref = reference_prices().get(article)
    if not ref or ref['unit'] != unit:
        return {}
    return dict(price=ref['price'], pack=1, source=ref['source'], date='2026-12-17',
                reference='АКС '+ref['article']+' · '+ref['label'])


def is_kitchen(item):
    return item.get('module_type') in KITCHEN or bool(((item.get('assistant_carcass') or {}).get('spec') or {}).get('kitchenModel'))


@lru_cache(maxsize=6)
def geometry(payload):
    with _PROCESSES:
        run = subprocess.run(['node', str(ROOT / 'kitchen_geometry.mjs')], input=payload, capture_output=True,
                             check=True, timeout=25)
    return json.loads(run.stdout)


def project_geometry(scene, *, include_legacy=False, include_drawings=False, include_production_views=False,
                     include_module_layout=False):
    state = {k: scene.get(k) for k in ('items', 'room', 'plinths', 'wallPanels', 'materialIdentities','kitchenParameters')}
    state['room'] = state['room'] or {'width':6000, 'depth':4000, 'height':2700}
    if include_legacy:
        state['includeLegacy'] = True
    if include_module_layout:
        state['includeModuleLayout'] = True
    if include_drawings or include_production_views:
        state['includeDrawings'] = True
    if include_production_views:
        state['includeProductionViews'] = True
    return geometry(json.dumps(state, sort_keys=True, separators=(',', ':')).encode())


def project_corner_plinth_feet(items):
    state = {'items': items, 'onlyCornerPlinthFeet': True}
    return geometry(json.dumps(state, sort_keys=True, separators=(',', ':')).encode())


def board_panel(part, owner, book, body_id=None):
    variant = part.get('variant')
    if not variant and part['role']=='drawer' and body_id:
        selected=next((s for s in book['sheets'] if body_id in s.get('variantIds',[])),{})
        matches=[s for s in book['sheets'] if selected and all(s.get(k)==selected.get(k) for k in ('brand','code','texture'))
                 and s['thickness']==part['thickness'] and s.get('variantIds')]
        if len(matches)==1:
            variant=matches[0]['variantIds'][0]
    if not variant and part.get('materialName') and part['thickness'] == 3:
        name = part['materialName'].upper().replace(' ', '')
        if 'ЛХДФ' in name and 'БЕЛ' in name and 'PREMIUM' not in name:
            white = next((s for s in book['sheets'] if s['code']=='ЛХДФ БЕЛЫЙ' and s.get('variantIds')), None)
            if white:
                variant = white['variantIds'][0]
    return dict(item_id=part['id'], name=part['name'], module_type='blank', body_variant_id=variant,
                blank_length_mm=part['length'], blank_width_mm=part['width'], blank_thickness_mm=part['thickness'],
                edging=part.get('edging'), estimate_edges=part['edges'], estimate_cuts=part['cuts'], estimate_glass=part.get('glass'), angle_glass=part.get('angleGlass'),
                worktop_members=part.get('worktopMembers', []),
                estimate_role=part['role'], estimate_edge_review=part.get('edgeReview',False), estimate_owner=owner, estimate_drawer=part.get('drawer'))


def audit_parts(panels, book):
    """Match the actual priced panels to BAZIS by stable item id, never by row number."""
    from .project_sales_release import BLANK_SIDES
    boards = {sku: board for board in book['sheets'] for sku in board.get('variantIds', [])}
    for panel in panels:
        if panel.get('module_type')!='blank':
            continue
        key = str(panel.get('body_variant_id') or panel.get('front_variant_id') or '')
        board = boards.get(key, {})
        length, width, thick = (float(panel['blank_'+prop+'_mm']) for prop in ('length','width','thickness'))
        if extra:=panel.get('blank_site_trim'):
            length+=extra['length_mm']
            width+=extra['width_mm']
        special = special_front(panel)
        glass = bool(panel.get('estimate_glass') or panel.get('blank_shelf') and
                     not panel['blank_shelf'].startswith('board/'))
        if panel.get('blank_front_frame'):
            from .modus_frames import glass_parts, material as glass_material
            for i,(key, name, w, h) in enumerate(glass_parts(panel)):
                yield dict(id=key, name=name, size=[h,w,4], edges=[], material=glass_material(panel,i),article=None,preview=False)
            continue
        edges = None
        sides = BLANK_SIDES.get(panel.get('blank_axis'))
        if glass:
            edges = []
        elif sides and 'estimate_edges' not in panel:
            edges = [dict(side=side,thickness=milling_gauge(panel.get('blank_edge_thickness_mm',1)),clip=True)
                     for side, bit in zip(sides,panel.get('blank_edge_code') or '0000') if bit=='1']
        yield dict(id=panel['item_id'], name=panel['name'], size=[length,width,thick], edges=edges,
                   material='Стекло' if glass else board.get('name'),
                   article=None if glass else board.get('code') or (board.get('bazis') or {}).get('article'),
                   preview=bool(special))


def source_owner(item):
    if 'estimate_owner' in item:
        return item['estimate_owner'], item.get('estimate_drawer')
    group = item.get('assistant_carcass') or {}
    if group:
        if item.get('blank_plinth_run') or item.get('blank_cap_run'):
            return SHARED, None
        gid = group['group_id']
        match = re.match(r'drawer-(\d+)-(\d+)-', item['item_id'].removeprefix(gid+':'))
        return ('item',gid), (int(match[1]),int(match[2])) if match else None
    return ('item',item['item_id']), None


def money_part(value):
    return value.quantize(Decimal('.01'), rounding=ROUND_HALF_UP)


class Breakdown:
    """Allocate each already-rounded invoice line. Drawer rows are included in their module."""
    def __init__(self, items):
        self.owners = {}
        self.quantities = defaultdict(dict)
        self.by_item = {}
        self.child_names = {}
        self.current = None
        for item in items:
            key, drawer = source_owner(item)
            self.by_item[item['item_id']] = (key,drawer)
            if variant:=cargo_variant(item):
                self.child_names[key]={1:'Контейнеры GEO X' if variant.get('waste') else 'Корзина карго'}
            elif dryer_variant(item):
                self.child_names[key]={1:'Нижняя шуфляда',2:'Выдвижная сушка'}
            meta = item.get('assistant_carcass') or {}
            dims = meta.get('spec') or item
            install = item.get('drawer_kit') or {}
            if isinstance(drawer, tuple) and install.get('system','').startswith('legrabox-'):
                kit = metal_drawer_kit(install['system'],install['depth'],install['height'])
                if kit:
                    bank, number = drawer
                    banks = dims.get('drawerBanks') or []
                    hidden = banks[bank].get('hidden') if bank < len(banks) else None
                    label = f'Шуфляда {number+1}'
                    if hidden and number == len(banks[bank]['faces']):
                        label = 'Скрытая за ' + ('верхним' if hidden['behind'] else 'нижним') + ' фасадом'
                    elif install['system'].startswith('legrabox-inner-'):
                        label = f'Внутренняя шуфляда {number+1}'
                    self.child_names.setdefault(key,{})[drawer] = (
                        f"{label} · LEGRABOX {install['system'][-1].upper()} {kit['length']} мм")
            self.owners.setdefault(key,dict(id=key[1],name=meta.get('name') or item['name'],
                                            width=dims.get('width'),height=dims.get('height'),depth=dims.get('depth')))

    def track(self, group, key, qty):
        amounts = self.quantities[group,key]
        if qty is None or amounts.get(self.current,0) is None:
            amounts[self.current] = None
        else:
            amounts[self.current] = amounts.get(self.current,0) + Decimal(str(qty))

    def share_profile(self, key, pieces):
        # Price whole bars once. Use each drawer's cut length as its share of
        # the rounded line, including when several cabinets share one bar.
        weights = defaultdict(Decimal)
        for length, item_id in pieces:
            weights[self.by_item[item_id]] += Decimal(str(length))
        self.quantities['hardware',key] = weights

    def finish(self, result):
        def entry():
            return {'base':Decimal(0),'total':Decimal(0),'missing':set()}
        sums = defaultdict(entry)
        for group_id,group in result['groups'].items():
            for row in group['rows']:
                owners = self.quantities.get((group_id,row['key']),{})
                if row.get('review', {}).get('confirmed') and None in owners.values():
                    # No measured quantities. Apportion a confirmed lump sum once across its owners.
                    owners = dict.fromkeys(owners, 1)
                known = sum(q or 0 for q in owners.values())
                cumulative = prev_base = prev_total = Decimal(0)
                for owner, qty in owners.items():
                    if owner is None:
                        continue
                    module, drawer = owner
                    if row['amount'] is None:
                        for target in {(module,None), (module,drawer)}:
                            sums[target]['missing'].add((group['title'],row['key']))
                        continue
                    if not known:
                        continue
                    cumulative += qty
                    base = money_part(Decimal(str(row['base']))*cumulative/known)
                    total = money_part(Decimal(str(row['amount']))*cumulative/known)
                    for target in {(module,None),(module,drawer)}:
                        sums[target]['base'] += base-prev_base
                        sums[target]['total'] += total-prev_total
                    prev_base, prev_total = base, total

        def summary(key):
            s=sums[key]
            return {'base':float(s['base']),'total':float(s['total']),'missing':len(s['missing'])}
        rows=[]
        for module, meta in self.owners.items():
            if module == SHARED:
                continue
            drawers=sorted(k[1] for k in sums if k[0]==module and k[1] is not None)
            children=[]
            for drawer in drawers:
                label = 'Шуфляда '+str(drawer if isinstance(drawer,int) else drawer[1]+1)
                label=self.child_names.get(module,{}).get(drawer,label)
                if isinstance(drawer,tuple) and len({d[0] for d in drawers})>1:
                    label+=' · блок '+str(drawer[0]+1)
                children.append(dict(name=label,**summary((module,drawer))))
            rows.append(dict(**meta,**summary((module,None)),drawers=children))
        if (SHARED,None) in sums:
            rows.append(dict(id=None,name='Общие элементы кухни',width=None,height=None,depth=None,
                             **summary((SHARED,None)),drawers=[]))
        return rows


def drawer_rows(item, rows, panels, guide_depth=None):
    """Keep discrete kits and runners with the actual drawer that owns them."""
    indices = sorted({p['drawer'] for p in panels if p.get('drawer')})
    variant = drawer_variant(item)
    kits = defaultdict(list)
    if variant:
        configured, error = drawer_configuration(item,variant)
        if not error:
            for d in configured:
                kit=d['kit']
                kits[kit.get('article'),kit['name']].append(d['index'])
    for row in rows:
        name = row['name']
        article = row.get('article') or ''
        owners = kits.get((article,name))
        if owners and len(owners)==row['qty']:
            for index in owners:
                yield index,dict(row,qty=1)
            continue
        if not article and re.search(r'шариков\w*.*PRIME|PRIME.*шариков',name,re.I):
            from .three_d_document import drawer_slide_length
            length=drawer_slide_length(guide_depth or item['depth'])
            rail=AKS_GUIDES.get(str(length))
            if rail:
                row=dict(row,article=rail['article'],name='Направляющие шариковые PRIME by AKS '+str(length)+' мм',unit='set')
        record=native_book().get(item.get('bazis_sha256'),{})
        places=(record.get('owners') or {}).get(name+'|'+article,[])
        if places and row.get('qty') is not None and all(i in [0,*indices] for i in places):
            quantities=Counter(places)
            if len(places)==row['qty']:
                for index,n in quantities.items():
                    yield index or None,dict(row,qty=n)
                continue
            # Kit contents also appear in FR3D. Only the loose screws on the purchase
            # schedule are bought separately, once per drawer.
            if indices and set(quantities)==set(indices) and row['qty']%len(indices)==0 and name.lower().startswith(('шуруп','саморез')):
                for index in indices:
                    yield index,dict(row,qty=row['qty']//len(indices))
                continue
        if indices and row.get('qty')==len(indices) and ('направляющ' in name.lower() or name.lower().startswith('ручка')):
            for index in indices:
                yield index, dict(row,qty=1)
        else:
            yield None,row

@lru_cache(maxsize=1)
def edge_tariffs():
    return json.loads((ROOT/'estimate_data'/'edge_tariffs.json').read_text())


def edge_options(board, thickness, board_thickness, exact):
    """Highest available rate for this board, decoration and compatible tape size."""
    widths = (22,23) if board_thickness<=18 else (42,43) if board_thickness<=36 else ()
    if not board or not widths:
        return exact
    decor = str(board.get('name','')).lower()
    brand = board.get('brand','').upper()
    texture = str(board.get('texture','')).upper()
    wood = re.search(r'дуб|орех|ясень|сосн|ольх|кл[её]н|венге|каштан|бук\b|пихт|вяз\b|вишн|акаци|гикори|бер[её]з|лиственниц|тик\b|\bель\b|палисандр|дерев|зебрано|кедр|таксус|бодега|ноче\b|барнвуд|артвуд|блэквуд|черешн|кипарис|граб\b',decor)
    group = 'декорированная' if wood or brand=='EGGER' and str(board.get('code','')).startswith('H') else 'однотонная'
    white = bool(re.search(r'\bбелый\b',decor)) and not wood
    matches=list(exact)
    thickness = Decimal(str(thickness))
    for row in edge_tariffs():
        if row['width'] not in widths or not Decimal(str(row['minT']))<=thickness<=Decimal(str(row['maxT'])):
            continue
        supplier,g=row['supplier'],row['group']
        if supplier=='ABC Egger' and brand!='EGGER' or supplier=='Dekta' and brand!='DEKTA':
            continue
        ok = (g=='одноцветная' and group=='однотонная') or g==group or white and g=='белая базовая'
        if g=='Perfect Sense Top&Smart':
            ok='perfectsense' in decor.replace(' ', '') and ('top' in decor or 'smart' in decor)
        if supplier=='Dekta':
            ok=bool(texture and texture in [s.strip().upper() for s in g.split(',')])
        if ok:
            matches.append(row)
    return matches

@lru_cache(maxsize=1)
def native_book():
    return json.loads((ROOT/'estimate_data'/'kitchen_native.json').read_text())


def special_front(item):
    meta = item.get('assistant_carcass') or {}
    spec = meta.get('spec') or {}
    if item.get('module_type')!='blank':
        return None
    door = item['item_id'].rpartition(':')[2]
    settings = ((spec.get('front') or {}).get('hinges') or {}).get(door) or {}
    special = settings.get('special')
    if spec.get('kitchenModel') or special and special.get('production'):
        return special
    return None


def cristallo(lines, book, kind, length, width):
    """Frameless fronts use finished outside dimensions, with no Z1 inset or PVC."""
    mirror = kind == 'mirror'
    key = 'glass:mirror:6' if mirror else 'glass:cristallo:6'
    glass = book.get('glassRates', {}).get(key)
    if not glass:
        glass = dict(price=60 if mirror else 44, date='2026-12-17',
                     source=('https://timbel.info/wp-content/uploads/2026/11/prajs-timberland-.xlsx'
                             if mirror else 'https://steklohit.by/uslugi/rezka-stekla-i-zerkal'),
                     reference='зеркалу 4 мм «Тимберлэнд»' if mirror else 'тарифу «Стеклохит» от 44 BYN/м²')
    lines.add('materials', key, ('Зеркало' if mirror else 'Стекло')+' CRISTALLO · 6 мм',
              length*width/1000000, 'м²', glass.get('price'), record=glass, price_key=key)
    perimeter = (length+width)*2/1000
    for op, label, default in (
        ('cristallo-cut', 'Раскрой', dict(price=.64, reference='раскрою стекла 4 мм',
             source=book['operations'].get('glass-cut-4', {}).get('source'))),
        ('cristallo-polish', 'Полировка торцов', dict(price=13, reference='тарифу «Стеклохит» от 13 BYN/м',
             source='https://steklohit.by/uslugi/obrabotka-kromki')),
    ):
        rate = book['operations'].get(op, dict(default, date='2026-12-17'))
        lines.add('work', op, label+' · CRISTALLO 6 мм', perimeter, 'м', rate.get('price'), record=rate)


def thin_mdf_variant(sheets, special):
    if special['kind']!='thin' or special['material']!='mdf' or special['thickness']!=12:
        return None
    # Raw MDF only. Never substitute a wall panel or laminated stock by thickness.
    return next((sku for sku, board in sheets.items() if board.get('family')=='facade'
                 and board['thickness']==12 and re.sub(r'\s+', '', board.get('code') or '').upper()=='МДФ12ММ'), None)


def special_front_quote(item, special):
    """Replace the 18 mm preview panel with one reviewable, finished-front purchase."""
    kind, thickness = special['kind'], special['thickness']
    size = f"{item['blank_length_mm']:g} × {item['blank_width_mm']:g} × {thickness:g} мм"
    material = {'chipboard':'ЛДСП', 'mdf':'МДФ', 'compact':'компакт-плита', 'other':'другой материал',
                'glass':'стекло', 'mirror':'зеркало'}[special['material']]
    if kind=='fold':
        title = 'Складной фасад · 79T8500 + '+('71T6550' if special.get('main')=='170' else '71B7550')
        scope = 'Согласуйте обе створки с обработкой кромок по карте сгиба. Показан габарит первой створки'
    elif kind=='thin':
        title = 'Тонкий фасад · EXPANDO T'
        if not 8 <= thickness <= 14:
            return dict(name=title+' · '+size, reason='Выберите толщину от 8 до 14 мм и подтвердите материал',
                        qty=None, unit='шт.')
        scope = 'Согласуйте готовый фасад с обработкой торцов и проверьте прочность материала'
        if not thin_board_rate(special):
            scope += '. Включите по два отверстия Ø10 × 6 на петлю'
    elif special.get('glassArticle'):
        title = special['glassArticle']
        material = 'закалённое стекло 6 мм'
        scope = 'Согласуйте изготовление с полировкой и Ø26 насквозь до закалки'
    else:
        title = 'CRISTALLO'
        material = 'стекло' if kind=='glass' else 'зеркало'
        scope = 'Согласуйте материал, раскрой, обработку торцов и приклейку площадок без сверления полотна'
        if kind=='mirror':
            scope += '. Проверьте покрытие зеркала'
    return dict(name=f"{title} · {material} · {size} · {item['name']}",
                reason=scope+'. Фурнитура и отдельно указанные работы уже учтены. До выпуска проверьте карту обработки',
                qty=1, unit='компл.' if kind=='fold' else 'шт.')


def thin_board_rate(special):
    return special['material'] in ('chipboard','mdf') and 10 <= special['thickness'] <= 14


def fitting_rule(item, row, drilling):
    """Board holes per purchased unit. A companion already covered by its kit returns []."""
    article = row.get('article')
    spec = (item.get('assistant_carcass') or {}).get('spec') or {}
    model = spec.get('kitchenModel')
    panel = item['item_id'].rpartition(':')[2]

    def blind(diameter, count):
        return dict(kind='blind', diameter=diameter, count=count)

    if article == 'MF-BAZIS-32':
        return [blind(3, 2)]
    if article == '81320' and row['name'].endswith('· уголки'):
        return []
    if not model and not special_front(item) and not panel.startswith('mezz-door-'):
        return None
    install = item.get('drawer_kit') or {}
    if install.get('system', '').startswith(('aq-', 'slimbox')):
        # FR3D: each fitted screw has one Ø3 pilot. The 0.1 mm marks and the
        # holes in the metal sides are not drill operations on the boards.
        kit = metal_drawer_kit(install['system'], install['depth'], install['height'])
        if article and any(part['article']==article for part in (kit or {}).get('hardware', [])):
            return [blind(3, 1)] if article=='81320' else []
    if panel == 'bottom':
        selected = (spec.get('feet') or {}).get('article')
        foot = PLINTH_FEET.get(selected) or DECOR_FEET.get(selected)
        if foot:
            centre = DECOR_CENTRES.get(str(foot['height']), {}) if selected in DECOR_FEET and spec['width']>800 else {}
            if article and article in (selected, centre.get('article'), centre.get('socket')):
                return []
            if article == '29164' and article in (foot.get('screw'), centre.get('screw')):
                return [blind(3, 1)]
        basket = spec.get('kitchenBasket') or {}
        if article and article == basket.get('article'):
            kit = KITCHEN_PULLOUTS.get(basket.get('variant')) or KITCHEN_BASKETS.get(article)
            if kit and kit['article'] == article:
                return [blind(3, len(kit['holes']))]
    if panel == 'tall-cargo-face' and article in TALL_CARGO_KITS:
        # Only the 16 board pilots, excluding through holes in the metal assembly.
        return [blind(3, 16)]
    if article == '48846' and item.get('blank_shelf') == '4/48846':
        # The opposing Ø2 mark is coaxial with the Ø5 socket, outside the board.
        return [blind(5, 1)]
    if special := special_front(item):
        if article and article==special.get('glassArticle'):
            return [dict(kind='through',diameter=26,count=1)]
        if article=='71B4500C' and special['kind'] in ('glass','mirror'):
            return []  # CRISTALLO bonds to a pad. No glass boring.
        if article=='71B453T' and special['kind']=='thin':
            return [blind(10, 2)] if thin_board_rate(special) else []
        if article=='79T8500' and special['kind']=='fold':
            return [blind(35, 1), blind(2, 2)]
    if article in ('112649', '112650'):
        return [blind(35, 1), blind(3, 4)]
    if article in ('113405', '113408'):
        return [blind(35, 1), blind(3, 2), blind(5, 2)]
    if article in ('71B3750', '71B3750-ONS', '71T3750', '70T3750.TL'):
        # The Blum mounting plate is a separate purchase with its own profile.
        return [blind(35, 1), blind(2, 2)]
    if model in ('base-corner', 'wall-corner'):
        if article in ('18845', '65559', '117003'):
            return [blind(35, 1), blind(3, 4)]
        if article == '12867' and panel == 'corner-strip-edge-body':
            # Double blind strips use the same AKS face joint as drawer fronts.
            return drilling.get('12867')
    if model == 'wall-loft' or panel.startswith('mezz-door-') and (spec.get('liftFront') or (spec.get('surround') or {}).get('upper')):
        if article == LOFT_HARDWARE['hinge']['article']:
            return [blind(35, 1), blind(3, 4)]
        if article in LOFT_HARDWARE['springs']:
            return [blind(3, 5)]
    return None


def native_rule(item, row):
    records=native_book().get(item.get('bazis_sha256'),{}).get('drilling',{})
    name=row['name']
    article=row.get('article') or ''
    exact=records.get(name+'|'+article)
    if exact is not None:
        return exact
    if article:
        options=[holes for key,holes in records.items() if key.endswith('|'+article)]
    else:
        options=[holes for key,holes in records.items() if key.partition('|')[0].strip()==name.strip()]
    if options and all(rule==options[0] for rule in options):
        return options[0]
    return None

def legrabox_drilling(item):
    """Board holes from the 32 signed drawer kits. One source at the drawer bottom."""
    install = item.get('drawer_kit') or {}
    system = install.get('system')
    spec = (item.get('assistant_carcass') or {}).get('spec') or {}
    if (not spec.get('kitchenModel') or item.get('bazis_file') or spec.get('sinkDrawer')
            or not re.search(r':drawer-\d+-\d+-bottom$',item['item_id'])):
        return []
    # Runner, drawer bottom and back fasteners, then the external front anchors.
    counts = {'legrabox-m':(12,4), 'legrabox-c':(16,6), 'legrabox-f':(16,10),
              'legrabox-inner-m':(12,0), 'legrabox-inner-c':(16,0)}
    if system not in counts:
        return []
    kit = metal_drawer_kit(system, install['depth'], install['height'])
    if not kit:
        return []
    pilots, anchors = counts[system]
    diameter = 3 if system=='legrabox-m' and kit['length']==300 else 2
    return [dict(kind='blind',diameter=d,count=n) for d,n in ((diameter,pilots),(10,anchors)) if n]


def metal_drawer_drilling(item):
    variant=drawer_variant(item)
    record=native_book().get(item.get('bazis_sha256'),{})
    if not variant or not record.get('holes') or variant.get('system') not in ('aq','slimbox'):
        return {}
    default={**item,'height':820,'legHeightMm':100,'base_height':100,'depth':510}
    original,err=drawer_configuration(default,variant)
    current,err_now=drawer_configuration(item,variant)
    if err or err_now:
        return {}
    result={}
    for new,old in zip(current,original):
        index=new['index']
        if new['kit'].get('article') and new['kit']['article']==old['kit'].get('article') and str(index) in record['holes']:
            result[index]=record['holes'][str(index)]
    return result
