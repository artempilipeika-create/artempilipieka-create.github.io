"""Sales quantities from the constructor's native catalogue, never from an image."""
from collections import OrderedDict
from copy import deepcopy
import json
from pathlib import Path
from .wardrobe_lighting_kit import project_lighting_kits
from .three_d_document import _facade_handle_row, hardware_for, drawer_slide_length, with_installed_drawer_depths
from .three_d_pullout_dryers import refresh_dryer_source
from .three_d_base import refresh_base_source
from .sink_drawers import sink_purchase_rows
from .three_d_drawers import drawer_variant, drawer_configuration

LEGACY = json.loads(Path(__file__).with_name('sales_hardware.json').read_text())


def module_hardware(item):
    item = refresh_dryer_source(refresh_base_source(item))
    p = LEGACY.get(item.get('bazis_id'))
    if not p:
        rows, note = hardware_for(item)
        return rows, ([note] if note else []) + ([] if rows else ['Нет проверенной ведомости фурнитуры'])
    warnings = []
    if item.get('bazis_sha256') != p['source_sha256']:
        return [], ['Версия исходного шкафа не совпадает с ведомостью']
    hw = deepcopy(p['hardware'])
    rows = hw['items']
    rule = p.get('shelf_rule')
    if rule:
        h = item['height'] - p.get('base_height', 0)
        shelf_count = rule['tall_count'] if h > rule['threshold_mm'] else rule['base_count']
    else:
        shelves = item.get('shelves')
        if shelves is None: shelves = p.get('shelves', [])
        shelf_count = sum(s.get('enabled', True) for s in shelves)
    if not hw.get('native_fixed_items'):
        rows = [r for r in rows if r['key'] != 'shelf-support-marcopol']
        if shelf_count and hw.get('shelf_fixing') != 'confirmat':
            rows.append(dict(key='shelf-support-marcopol',name='Полкодержатель, Marcopol, оцинкованный',quantity=shelf_count*4,unit='pcs'))
        if shelf_count and any('конфермат' in s.get('source_component','').lower() for s in p.get('shelves',[])) and hw.get('shelf_fixing') != 'confirmat':
            warnings.append('Крепление полки: в исходнике конферматы, в ведомости полкодержатели; требуется сверка')
    if hw.get('hinge_count') is not None and not hw.get('hinges_in_items'):
        rows.append(dict(key='hinge',name=hw['hinge_name'],quantity=hw['hinge_count'],unit='pcs',article=hw.get('hinge_article')))
    if hw.get('drawer_count') is not None:
        length = drawer_slide_length(item['depth']) if hw.get('slide_rule') else hw.get('slide_length_mm')
        if length is None: warnings.append('Для глубины шкафа не подобраны направляющие')
        soft = hw.get('slide_type') == 'ball_bearing_soft_close'
        rows.append(dict(key='slides',name=f"Направляющие шариковые L-{length or '?'} h=45 " + ('PRIME by AKS SOFT CLOSE' if soft else 'AKS PLUS'),quantity=hw['drawer_count'],unit='pair'))
    if item.get('handles') == 'handles':
        count = len(p.get('doors',[])) + hw.get('drawer_count',0)
        if count:
            sku=(item.get('kitchenFilling') or {}).get('pull')
            if sku:
                pull=_facade_handle_row({'article':sku},item)
                rows.append(dict(key='handle',name=pull['name'],article=sku,quantity=count,unit=pull['unit']))
            else:
                rows.append(dict(key='handle',name='Ручка мебельная (модель требует выбора)',quantity=count,unit='pcs'))
    if p.get('dryer'):
        for row in rows:
            if row['key'] == 'dish-dryer': row['name'] = f"Сушка для посуды {item['width']} MOUNT, белый AKS"
    if p.get('tier') == 'base' and item.get('legHeightMm',item.get('base_height',100)) != 100:
        warnings.append('Высота опор отличается от исходных 100 мм: требуется подбор')
    return [dict(name=r['name'],qty=r['quantity'],unit=r.get('unit','pcs'),article=r.get('article') or '') for r in rows], warnings


AQ_COMPONENTS = ('AQ LineBox Направляющая,', 'AQ LineBox Крепление задней стенки',
                 'AQ LineBox Царга', 'Заглушка AQ', 'Ограничитель высоты ящика AQ')

# The source uses a boxed pair for F 500. Antarion sells this finish as
# individual sides, without the two inner and two outer cover caps.
LEGRABOX_F500_PARTS = (
    ('770F5002S Z LI OG', 'LEGRABOX pure F 500 · левая царга · Серый Орион', 1),
    ('770F5002S Z RE OG', 'LEGRABOX pure F 500 · правая царга · Серый Орион', 1),
    ('ZA7.5700.BTABD V1000OG-M', 'LEGRABOX · внутренняя заглушка · Серый Орион', 2),
    ('ZA7.0700.BLABD V1000OG-M', 'LEGRABOX · внешняя заглушка Blum · Серый Орион', 2),
)


def purchasing_rows(item, rows):
    """Project BOM stays intact; the sales ledger buys each drawer only once."""
    rows = deepcopy(rows)
    notes = []
    # Keep the workshop assembly intact. Buy only the fasteners missing from
    # stand-alone Blum parts. Z1 cups use their own aluminium-frame fixing.
    from .assistant_model import BLUM_PLATES, DOOR_HINGES, metal_drawer_kit
    screws = 0
    for row in rows:
        code = row.get('article') or ''
        if row.get('name','').endswith('· ONS') and (code+'-ONS' in DOOR_HINGES or (code,'ONS') in BLUM_PLATES):
            code = row['article'] = code+'-ONS'
        if item.get('module_type')!='blank' or not row.get('qty'):
            continue
        fit = DOOR_HINGES.get(code,{})
        if (fit.get('brand')=='Blum' and not fit.get('frame') and fit.get('fixing')=='screw'
                or code in ('173L6130','173L6100','175H3100','173H7100','175H3100-ONS','173H7100-ONS','79T8500',
                            '193L6100','175H3130','175H3130-ONS','173H7130','173H7130-ONS')):
            screws += 2*row['qty']
        if fit.get('widePlate'):
            screws += row['qty']
    if screws:
        rows.append(dict(name='Саморез 3,5×16 мм · петли и планки Blum',qty=screws,unit='pcs',
                         article='20646',hinge_fasteners=True))
    item = refresh_dryer_source(item)
    spec = (item.get('assistant_carcass') or {}).get('spec') or {}
    if spec.get('sinkDrawer') and item.get('item_id', '').endswith(':basket-face-1'):
        rows = list(sink_purchase_rows(rows))
    variant = drawer_variant(item)
    install = item.get('drawer_kit') or {}
    if spec.get('kitchenModel') and install.get('system', '').startswith('aq-'):
        # The assistant gives each drawer its own floor item. A kit on another
        # floor, even of the same length, must never remove this floor's guides.
        kit = metal_drawer_kit(install['system'], install['depth'], install['height'])
        parent = next((r for r in (kit or {}).get('hardware', []) if r['unit']=='set' and r['article']), None)
        if parent and any(r['unit']=='set' and r.get('qty')==1 and r.get('article')==parent['article']
                          and r['name']==parent['name'] for r in rows):
            guide = 'AQ LineBox Направляющая, '+str(kit['length'])
            rows = [r for r in rows if r.get('article') or r['name'] != guide]
            if install['system'].startswith('aq-inner-'):
                for row in rows:
                    if not row.get('article') and row['name']=='Шуруп 4х16' and row['unit']=='pcs':
                        row['article'] = '36936'
    if install.get('system') in ('lb-m-c16','lb-m-i-c16'):
        # The black M 500 pair includes both types of cap on ordinary and inner drawers too.
        rows = list(sink_purchase_rows(rows))
    if install.get('system') in ('legrabox-f','lb-f-o16'):
        for i, row in enumerate(rows):
            if row['unit']=='set' and ' '.join((row['article'] or '').split())=='770F5002S Z R+L V1 OG-M':
                rows[i:i+1] = [dict(article=sku, name=name, unit='pcs',
                                    qty=None if row['qty'] is None else n * row['qty'])
                               for sku, name, n in LEGRABOX_F500_PARTS]
                break
    if variant and variant.get('system') == 'aq':
        drawers, error = drawer_configuration(item, variant)
        if error:
            raise ValueError(error)
        # Only remove assembly children when every selected parent kit is present.
        expected = {}
        for drawer in drawers:
            kit = drawer['kit']
            key = (kit['name'], kit.get('article') or '')
            expected[key] = expected.get(key, 0) + 1
        if expected and all(article and sum(r['qty'] for r in rows
                if (r['name'], r['article']) == (name, article) and r['unit'] == 'set') == qty
                for (name, article), qty in expected.items()):
            rows = [r for r in rows if not r['name'].startswith(AQ_COMPONENTS)]
            notes.append('AQ LineBox учтены комплектами; направляющие, царги, заглушки и крепления комплекта повторно не закупать. Комплектацию поставки сверить у поставщика.')
    for row in rows:
        # This source object represents one complete drawer slide pair, not one rail.
        # Verified against the AKS 114797 product sold per complete set.
        if row['article'] == '114797' and row['name'] == 'Направляющая шариковая L-500 h=45 PRIME by AKS SOFT CLOSE':
            row['unit'] = 'set'
    return rows, notes


def ledger(scene):
    result = OrderedDict(); warnings = []
    items = scene.get('items') or []
    if not items: raise ValueError('Добавьте шкафчики в проект')
    lighting = project_lighting_kits(items)
    for i, item in enumerate(with_installed_drawer_depths(items), 1):
        rows, notes = module_hardware(item)
        if kit := lighting.get(item.get('item_id')):
            rows = [*rows, *({k:r[k] for k in ('name','article','unit','qty')} for r in kit['rows'])]
            notes = [n for n in notes if n != 'Нет проверенной ведомости фурнитуры']
            notes.extend(kit['notes'])
        rows, purchase_notes = purchasing_rows(refresh_base_source(item), rows)
        notes += purchase_notes
        warnings.extend(f'М{i}: {note}' for note in notes)
        for row in rows:
            # Unknown articles never inherit a similar-looking part's article.
            key = (row['name'],row['article'],row['unit'])
            if key not in result: result[key] = {**row,'qty':0,'modules':[]}
            # A mounting quantity not yet specified is unknown, never zero or one.
            if row['qty'] is None:
                result[key]['qty'] = None
                result[key]['modules'].append(f'М{i}: уточнить')
                warnings.append(f'М{i}: {row["name"]} — количество уточнить по монтажу')
            else:
                if result[key]['qty'] is not None: result[key]['qty'] += row['qty']
                if row['qty'] != 0: result[key]['modules'].append(f'М{i}: {row["qty"]:g}')
    by_article = {}
    for row in result.values():
        if row['article']: by_article.setdefault(row['article'],set()).add(row['name'])
    for article, names in by_article.items():
        if len(names)>1: warnings.append(f'Артикул {article} указан у разных деталей: уточнить перед закупкой')
    return list(result.values()), list(dict.fromkeys(warnings))
