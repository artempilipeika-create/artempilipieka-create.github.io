"""Editable cut list in the workshop's single-sheet Excel layout."""
from decimal import Decimal

from .localization import text as localized_text
from io import BytesIO
from pathlib import Path
from uuid import NAMESPACE_URL, uuid5
from xml.etree import ElementTree as ET
from zipfile import ZIP_DEFLATED, ZipFile
import re

from .kitchen_estimate import project_geometry
from .sink_drawers import sink_cutout
from .kitchen_worktop import with_default_worktops
from .commercial_dimensions import DEFAULT_GLUE_EDGE_WIDTH_MM, GLUED_FINISHED_SIZES, glue_tape_key
from .bazis_rates import glued_edge
from .edging import settings_for
from . import panel_tapes

SHEET = 'Деталировка'
OPENING_BANDS = 'Кромка выреза по А3'
HEADERS = ('№', 'длина (Х)', 'ширина (У)', 'кол-во', 'Х1', 'Х2', 'Y1', 'Y2', 'Примечание')
DETAIL_HEADERS = ('Позиция', 'Наименование', 'Длина (Х)', 'Ширина (У)', 'Количество', 'Х1', 'Х2', 'Y1', 'Y2', 'Комментарий')
MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
DOC_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
PKG_REL = 'http://schemas.openxmlformats.org/package/2006/relationships'
MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.'
ASSETS = Path(__file__).with_name('document_assets')


def _decimal(value):
    return Decimal(str(value)).quantize(Decimal('.01'))


def item_panels(item, geometry):
    ident = item['item_id']
    if item['module_type'] == 'blank':
        if raw:=item.get('blank_front_material'):
            from .three_d_document import SPECIAL_MATERIALS
            return [dict(id=ident, name=item['name'], length=item['height'], width=item['width'],
                         thickness=item['depth'], materialName=SPECIAL_MATERIALS[raw].rsplit(' ',2)[0],
                         glass=raw!='mdf', edges=[], role='blank', cuts=[])]
        if item.get('blank_front_frame'):
            from .modus_frames import glass_parts, material as glass_material
            return [dict(id=key, name=name, length=h, width=w, thickness=4, materialName=glass_material(item,i), glass=True, edges=[])
                    for i,(key, name, w, h) in enumerate(glass_parts(item))]
        glass = bool(item.get('blank_shelf') and not item['blank_shelf'].startswith('board/'))
        marks = item.get('blank_edge_code') or '0000'
        tapes = panel_tapes.assignments(item)
        edges = [] if glass else [
            dict(span='length' if index < 2 else 'width', side=index % 2, clip=True,
                 thick=item.get('blank_edge_thickness_mm', 1), **({'article': tapes[index]['article'],
                 'edge_id': str(tapes[index]['edge_id']), 'width': tapes[index]['width']} if tapes[index] else {}))
            for index, bit in enumerate(marks) if bit == '1'
        ]
        extra = {}
        if item.get('blank_backing_variant_id'):
            extra['backing_variant']=str(item['blank_backing_variant_id'])
        if step:=item.get('blank_ceiling_step'):
            extra['productionNote'] = (f'Цельная боковина. У переднего верхнего угла оставить выступ '
                                       f'{step["projection"]:g} × {step["height"]:g} мм. '
                                       f'Глубина ниже выступа {item["depth"]:g} мм.')
        if notch:=item.get('blank_plinth_notch'):
            from .wardrobe_plinth import notch_note
            extra['productionNote']=notch_note(notch)
        if ident.endswith(':sink-base') and (item.get('assistant_carcass') or {}).get('spec',{}).get('sinkDrawer'):
            model = item['assistant_carcass']['spec']['sinkDrawer']['model']
            width, depth = sink_cutout(item['blank_length_mm'], item['blank_width_mm'], model)
            wings = (item['blank_length_mm']-width)/2
            bridge = item['blank_width_mm']-depth
            extra['productionNote'] = (f'П-образный вырез по центру сзади {width:g} × {depth:g} мм. '
                                       f'Боковые полосы {wings:g} мм, перемычка спереди {bridge:g} мм.'
                                       + (' Четыре четверти по чертежу БАЗИС.' if model.endswith('18') else ''))
        length,width=item['blank_length_mm'],item['blank_width_mm']
        if trim:=item.get('blank_site_trim'):
            note=f'Подрезать по месту. После монтажа {length:g} × {width:g} мм.'
            length+=trim['length_mm']
            width+=trim['width_mm']
            extra['productionNote']=' '.join(filter(None,[extra.get('productionNote'),note,
                f'Заготовка {length:g} × {width:g} мм. Сверить сторону подрезки, кромку и присадку перед изготовлением.']))
        if installation:=item.get('blank_install'):
            extra['productionNote']=' '.join(filter(None,[extra.get('productionNote'),
                'Монтажная деталь у стены '+installation['wall'].upper()+'. Крепление уточнить по месту.']))
        return [dict(id=ident, name='Общий цоколь' if item.get('blank_plinth_run') and ((item.get('assistant_carcass') or {}).get('row') or {}).get('plinth')=='shared' else item['name'], role='blank', cuts=[], **extra,
                     length=length, width=width,
                     thickness=item['blank_thickness_mm'], variant=item.get('body_variant_id'),
                     laminated=item.get('blank_lamination')=='glued_18_18',
                     materialName='Стекло' if glass else None, glass=glass, edges=edges)]
    module = geometry['modules'].get(ident)
    parts = module['panels'] if module else geometry['legacyPanels'].get(ident)
    if parts is None:
        raise ValueError(f'Проверьте исходную деталировку модуля «{item["name"]}».')
    return [{**part, 'bodyVariant': item.get('body_variant_id')} for part in parts]


def cut_geometry(scene, *, positions=False):
    geometry = project_geometry(scene, include_legacy=True, include_module_layout=positions)
    if geometry['issues']:
        raise ValueError(geometry['issues'][0])
    return geometry


def positioned_panels(scene, module_numbers=None, *, scene_order=False):
    from .assembly_documents import build_modules
    from .execution_drafts import require_complete_executions

    require_complete_executions(scene)
    scene = with_default_worktops(scene)
    geometry = cut_geometry(scene, positions=True)
    modules, _ = build_modules(scene, geometry, item_panels=item_panels, module_numbers=module_numbers)
    items = {item['item_id']: item for item in scene.get('items', ())}
    parts = [part for module in modules for part in module['parts']]
    if scene_order:
        order = {item_id: index for index, item_id in enumerate(items)}
        parts.sort(key=lambda part: order.get(part.get('source_item_id'), len(items)))
    for part in parts:
        yield part, items.get(part.get('source_item_id'), {})


def part_identity(part):
    value = str(part.get('id') or f'{part.get("source_item_id") or "shared"}:{part["mark"]}')
    return value if len(value)<=100 else str(uuid5(NAMESPACE_URL,'martinforest.by/detail/'+value))


def laminated_tape(part, edge, book, frozen=None):
    if edge.get('edge_id') and edge.get('width'):
        return format(Decimal(str(edge['width'])).normalize(), 'f')
    variant, thickness, article = part.get('variant'), edge['thick'], edge.get('article') or ''
    if frozen and (width := frozen.get(glue_tape_key(variant, thickness, article))):
        return width
    stock = glued_edge(book or {}, variant, thickness, article)
    return (stock or {}).get('width') or DEFAULT_GLUE_EDGE_WIDTH_MM


def panel_edges(part):
    sides = {'length': [None, None], 'width': [None, None]}
    review = part.get('edgeReview', False)
    for edge in sorted(part['edges'], key=lambda e: 'side' not in e):
        span = edge.get('span')
        if span not in sides:
            review = True
            continue
        slots = sides[span]
        side = edge.get('side')
        if side not in (0, 1):
            side = next((i for i, v in enumerate(slots) if v is None), None)
        if side is None or slots[side] is not None:
            review = True
            continue
        slots[side] = edge
    return sides, review


def part_name(part, item):
    name = part['name'].strip()
    cabinet = (item.get('assistant_carcass') or {}).get('name')
    if cabinet:
        name = name.removeprefix(cabinet + ' · ')
    if name.casefold() in {'левая боковая', 'боковая левая', 'боковая лево', 'боковина l'}:
        return 'Боковина левая'
    if name.casefold() in {'правая боковая', 'боковая правая', 'боковая право', 'боковина p'}:
        return 'Боковина правая'
    return name


def glue_faces(item):
    if item.get('blank_axis')=='side':
        return 'Снаружи','Изнутри'
    if item['item_id'].endswith(':top'):
        return 'Сверху','Снизу'
    return 'Снизу','Сверху'


def opening_notes(item):
    """The same measured coordinates must reach both the shop list and the priced register."""
    notes = []
    if item.get('blank_cutouts'):
        from .assistant_model import PanelOpening
        labels = {'rect':'Прямоугольный вырез','corner':'Г-образный вырез','notch':'П-образный вырез',
                  'circle':'Круглое отверстие','oval':'Овальное отверстие','slope':'Скос',
                  'round':'Скругление угла','polygon':'Контур по точкам'}
        notes.append('Сквозные вырезы согласовать с цехом по А3. Координаты от краёв готовой детали после подрезки.'
                     if item.get('blank_site_trim') else 'Сквозные вырезы согласовать с цехом по А3. Координаты в системе заготовки.')
        if any(row.get('bands') for row in item['blank_cutouts']):
            notes.append(OPENING_BANDS+' · X по ширине, Y по длине.\n0 и 1 обозначают минимум и максимум по оси.')
        else:
            notes.append('Оси вырезов · X по ширине, Y по длине.')
        for data in item['blank_cutouts']:
            cut = PanelOpening.model_validate(data)
            x, y, _, _ = cut.bounds(item['blank_width_mm'], item['blank_length_mm'])
            radius = f' R{cut.r:g}' if cut.r else ''
            notes.append(f'{labels[cut.kind]} {cut.w:g} × {cut.h:g}{radius} мм, начало габарита X{x:g} Y{y:g}.')
            if cut.cutterDiameter is not None:
                notes[-1] += f'\nУказанная фреза Ø{cut.cutterDiameter:g} мм. Подтвердить в цехе.'
            if cut.kind=='round':
                notes.append(f'Угол X{int(cut.fromX)} Y{int(cut.fromY)} · R{cut.w:g} мм.')
            if cut.vertices:
                coords=[(x+(cut.w-a if cut.fromX else a), y+(cut.h-b if cut.fromY else b)) for a,b in cut.vertices]
                notes.append('Вершины от X0 и Y0 в мм. Замкнуть последнюю с первой.')
                if cut.r:
                    arcs=', '.join(k for k in cut.segment_lengths() if k.startswith('A'))
                    notes.append(f'Вершины до скругления. Дуги R{cut.r:g} по касательной к сторонам · {arcs}. Номер дуги соответствует вершине.')
                notes.extend(f'P{i+1} · X{a:g} Y{b:g}' for i,(a,b) in enumerate(coords))
            if cut.kind == 'slope':
                notes.append(f'Снять угол X{int(cut.fromX)} Y{int(cut.fromY)}. Длина скоса {cut.segment_lengths()["slope"]:.2f} мм.')
            if cut.bands:
                spans=cut.segment_lengths()
                for segment,mm in sorted(cut.bands.items()):
                    name='Наклонный торец' if segment=='slope' else 'Весь контур' if segment=='loop' else ('Дуга ' if len(segment)==4 or segment.startswith('A') else '')+segment
                    tape=f'ПВХ {mm:g} мм'.replace('.',',') if mm else 'без кромки'
                    span=f'{spans[segment]:.2f}'.rstrip('0').rstrip('.').replace('.',',')
                    notes.append(f'{name} · {span} мм · {tape}')
    return notes


def milling_notes(item):
    """Use only the machining fields present on the actual blank, in its local axes."""
    names = {'groove':'Паз','rabbet':'Четверть','miter':'Запил под 45°'}
    rows = []
    for cut in item.get('blank_machining') or ():
        text = [names.get(cut['kind'],cut['kind'])]
        if cut.get('edge'):
            text.append('торец '+cut['edge'].upper())
        if cut.get('face') is not None:
            text.append('пласть '+str(cut['face']))
        for field,title in (('width','ширина'),('depth','глубина'),('land','остаток'),('offset','отступ'),
                            ('start','от начала'),('end','от конца')):
            if cut.get(field) is not None:
                text.append(f'{title} {cut[field]:g} мм')
        if cut.get('lightSystem'):
            text.append('подсветка '+cut['lightSystem'])
        rows.append(' · '.join(text))
    if grip := item.get('blank_edge_pull'):
        side = {'top':'сверху','bottom':'снизу','left':'слева','right':'справа'}[grip['edge']]
        text = ['Врезная ручка '+grip['article'], side]
        if grip.get('grooveWidth') is not None and grip.get('grooveDepth') is not None:
            text.append(f"паз {grip['grooveWidth']:g} × {grip['grooveDepth']:g} мм")
        else:
            text.append('сверить профиль и размеры паза')
        fit = grip.get('install') or {}
        if fit.get('kind') == 'inner':
            text.append(f"вырез {fit['length']:g} мм, отступ {fit['offset']:g} мм")
        elif fit.get('kind') == 'outer':
            text.append('наружная установка')
        rows.append(' · '.join(text))
    return rows


def groups_for(scene, materials, *, edge_book=None, module_numbers=None):
    groups = {}
    for part, item in positioned_panels(scene, module_numbers):
        note = (item.get('production_note') or '').strip()
        variant = str(part.get('variant') or '')
        material = materials.get(variant) or part.get('materialName')
        title = material or 'Материал не выбран'
        laminated = part.get('laminated', False)
        thickness = _decimal(18 if laminated else part['thickness'])
        label = f'{title} - {thickness.normalize():f}мм'
        dims = {'length': _decimal(part['length']), 'width': _decimal(part['width'])}
        sides, review = panel_edges(part)
        # Matching pre-milling and trimming cancel on every taped edge.
        if not all(value > 0 for value in dims.values()):
            raise ValueError('Размер детали для распила должен быть положительным.')
        notes = [value for value in (note, part.get('productionNote')) if value]
        if tape_note := panel_tapes.note(item):
            notes.append(tape_note)
        if item.get('blank_grain'):
            from .panel_grain import note as grain_note
            notes.insert(0,grain_note(item))
        notes.extend(opening_notes(item))
        notes.extend(milling_notes(item))
        edging = settings_for(item, part)
        if edging and any(edge for edges in sides.values() for edge in edges):
            glue = 'PUR' if edging['adhesive'] == 'pur' else 'EVA'
            mode = {'economy': 'Эконом', 'standard': 'Средний', 'premium': 'Премиум'}[edging['mode']]
            notes.append(f'Кромление {mode} · клей {glue}')
        if laminated:
            notes[:0] = [GLUED_FINISHED_SIZES, 'Два слоя ЛДСП 18 мм · кромка на всю толщину детали']
            if second:=item.get('blank_backing_variant_id'):
                face,back=glue_faces(item)
                notes.extend([f'{face} · {title} · 18 мм',f'{back} · {materials.get(str(second)) or second} · 18 мм'])
            widths = [f'{side} {laminated_tape(part, edge, edge_book)} мм' for side, edge in
                      zip(('X1','X2','Y1','Y2'),sides['length']+sides['width']) if edge]
            if widths:
                notes.append('Ширина кромки · '+', '.join(widths))
            notes.append('ID детали '+part_identity(part))
        if review:
            notes.append('Сверить кромку')
        if any(cut.get('key') == 'curveCut' for cut in part.get('cuts', ())):
            notes.append('Контур по проекту')
        marks = [letter if edge else None for letter, edge in zip('xxyy', sides['length']+sides['width'])]
        row = (part['mark'], part_name(part, item), dims['length'], dims['width'], part.get('qty', 1),
               *marks, '\n'.join(notes))
        groups.setdefault(label, []).append(row)
    if not groups:
        raise ValueError('В сохранённом проекте нет деталей для распила.')
    return groups


def _cell(row, ref, value, style):
    cell=ET.SubElement(row,'c',{'r':ref, 's':str(style)})
    if value is None: return
    if isinstance(value,(int,Decimal)):
        ET.SubElement(cell,'v').text=str(value) if isinstance(value,int) else format(value,'f')
    else:
        cell.set('t','inlineStr')
        safe=re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f]','',localized_text(value))
        ET.SubElement(ET.SubElement(cell,'is'),'t',{'xml:space':'preserve'}).text=safe


def _sheet(groups, name, phone, *, detailed=False):
    headers = DETAIL_HEADERS if detailed else HEADERS
    letters = 'ABCDEFGHIJ'[:len(headers)]
    last = letters[-1]
    sheet = ET.Element('worksheet', {'xmlns': MAIN})
    if detailed:
        ET.SubElement(ET.SubElement(sheet, 'sheetPr'), 'pageSetUpPr', {'fitToPage': '1'})
    ET.SubElement(ET.SubElement(sheet, 'sheetViews'), 'sheetView', {'workbookViewId': '0'})
    ET.SubElement(sheet, 'sheetFormatPr', {'defaultColWidth': '9.140625', 'defaultRowHeight': '15'})
    cols = ET.SubElement(sheet, 'cols')
    widths = ((1,1,'12','8'),(2,2,'36','8'),(3,5,'13','8'),(6,9,'5.5703125','9'),(10,10,'45','9')) if detailed else (
        (1,1,'3.7109375','8'),(2,4,'11.42578125','8'),(5,8,'5.5703125','9'),(9,9,'53.42578125','9'))
    for first, end, width, style in widths:
        ET.SubElement(cols, 'col', dict(min=str(first), max=str(end), width=width, style=style, customWidth='1'))
    data = ET.SubElement(sheet, 'sheetData')
    merged = []

    def row(values, styles, merge=False):
        nr = len(data)+1
        current = ET.SubElement(data, 'row', {'r': str(nr)})
        if merge:
            merged.append(f'A{nr}:{last}{nr}')
        for col, value, style in zip(letters, values, styles):
            _cell(current,f'{col}{nr}',value,style)

    filling = len(headers) - 1
    empty = (None,)*filling
    row((phone or None, *empty), (13,)*len(headers), merge=True)
    title = name if name.lower().startswith('заказ ') else f'Заказ {name}'
    row((title, *empty), (14,)+(15,)*filling, merge=True)
    row(headers, (5,)*filling+(6,))
    for group_index, (name, rows) in enumerate(groups):
        if group_index:
            row((None, *empty), (11,)+(12,)*filling, merge=True)
        row((name, *empty), (11,)+(12,)*filling, merge=True)
        styles = (7,10)+(2,)*7+(10,) if detailed else (7,)+(2,)*7+(10,)
        for *values,note in rows:
            if note and (OPENING_BANDS in note or '\n' in note):
                # Style 16 wraps the segment list inside the existing comments column.
                row((*values,note), (*styles[:-1],16))
                lines=sum(1+len(line)//48 for line in note.splitlines())
                data[-1].attrib.update(ht=str(min(405,13*lines+5)),customHeight='1')
            else:
                row((*values,note or None), styles)
    merges = ET.SubElement(sheet, 'mergeCells', {'count': str(len(merged))})
    for ref in merged:
        ET.SubElement(merges, 'mergeCell', {'ref': ref})
    ET.SubElement(sheet, 'pageMargins', dict(left='.23622047244094488', right='.23622047244094488',
                  top='.19685039370078741', bottom='.19685039370078741',
                  header='.31496062992125984', footer='.31496062992125984'))
    ET.SubElement(sheet, 'pageSetup', dict(paperSize='9', orientation='landscape' if detailed else 'portrait',
                  fitToWidth='1' if detailed else '0', **({'fitToHeight': '0'} if detailed else {})))
    return sheet, len(data)


def _relationships(entries):
    root = ET.Element('Relationships', {'xmlns': PKG_REL})
    for i, (kind, target) in enumerate(entries, 1):
        ET.SubElement(root, 'Relationship', Id=f'rId{i}', Type=f'{DOC_REL}/{kind}', Target=target)
    return root


def _xml(element):
    return ET.tostring(element, encoding='utf-8', xml_declaration=True)


def render(name, scene, materials, phone='', *, edge_book=None, module_numbers=None):
    groups = groups_for(scene, materials, edge_book=edge_book, module_numbers=module_numbers)
    sheet, end = _sheet(groups.items(), name, phone, detailed=True)
    return _workbook(sheet, 'J', end)


def render_groups(name, groups, phone=''):
    sheet,end=_sheet(groups,name,phone)
    return _workbook(sheet,'I',end)


def render_columns(headers, rows, *, widths=None, wrap=False):
    sheet=ET.Element('worksheet',{'xmlns':MAIN})
    if widths:
        pane=ET.SubElement(ET.SubElement(sheet,'sheetViews'),'sheetView',{'workbookViewId':'0'})
        ET.SubElement(pane,'pane',{'ySplit':'1','topLeftCell':'A2','activePane':'bottomLeft','state':'frozen'})
        cols=ET.SubElement(sheet,'cols')
        for i,width in enumerate(widths,1):
            ET.SubElement(cols,'col',{'min':str(i),'max':str(i),'width':str(width),'customWidth':'1'})
    data=ET.SubElement(sheet,'sheetData')
    for index,values in enumerate((headers,*rows),1):
        row=ET.SubElement(data,'row',{'r':str(index)})
        if wrap and widths and index>1:
            lines=max((sum(1+len(line)//max(1,int(width*.85)) for line in value.splitlines())
                       for value,width in zip(values,widths) if isinstance(value,str)),default=1)
            row.attrib.update(ht=str(min(405,14*max(1,lines)+6)),customHeight='1')
        for col,value in enumerate(values):
            style = 16 if wrap and isinstance(value,str) else 2
            _cell(row,f'{chr(65+col)}{index}',value,5 if index==1 else style)
    if widths:
        ET.SubElement(sheet,'autoFilter',{'ref':f'A1:{chr(64+len(headers))}{len(data)}'})
    return _workbook(sheet,chr(64+len(headers)),len(data))


def _workbook(sheet, last_column, end):
    types = ET.Element('Types', xmlns='http://schemas.openxmlformats.org/package/2006/content-types')
    ET.SubElement(types, 'Default', Extension='rels', ContentType='application/vnd.openxmlformats-package.relationships+xml')
    ET.SubElement(types, 'Default', Extension='xml', ContentType='application/xml')
    for path, mime in {'workbook.xml': MIME+'sheet.main+xml', 'styles.xml': MIME+'styles+xml',
                       'worksheets/sheet1.xml': MIME+'worksheet+xml',
                       'theme/theme1.xml': 'application/vnd.openxmlformats-officedocument.theme+xml'}.items():
        ET.SubElement(types, 'Override', PartName='/xl/'+path, ContentType=mime)
    book = ET.Element('workbook', {'xmlns': MAIN, 'xmlns:r': DOC_REL})
    sheet_name = localized_text(SHEET)
    ET.SubElement(ET.SubElement(book, 'sheets'), 'sheet', {'name': sheet_name, 'sheetId': '1', 'r:id': 'rId1'})
    area = ET.SubElement(ET.SubElement(book, 'definedNames'), 'definedName',
                         {'name': '_xlnm.Print_Area', 'localSheetId': '0'})
    area.text = f"'{sheet_name}'!$A$1:${last_column}${end}"
    ET.SubElement(book, 'calcPr', calcMode='autoNoTable', iterate='1', iterateCount='100', iterateDelta='0.001')
    out = BytesIO()
    with ZipFile(out, 'w', ZIP_DEFLATED) as bundle:
        bundle.writestr('[Content_Types].xml', _xml(types))
        bundle.writestr('_rels/.rels', _xml(_relationships((('officeDocument', 'xl/workbook.xml'),))))
        bundle.writestr('xl/workbook.xml', _xml(book))
        bundle.writestr('xl/_rels/workbook.xml.rels', _xml(_relationships((
            ('worksheet', 'worksheets/sheet1.xml'), ('styles', 'styles.xml'), ('theme', 'theme/theme1.xml')))))
        bundle.writestr('xl/worksheets/sheet1.xml', _xml(sheet))
        bundle.write(ASSETS/'cutlist_styles.xml', 'xl/styles.xml')
        bundle.write(ASSETS/'cutlist_theme.xml', 'xl/theme/theme1.xml')
    return out.getvalue()
