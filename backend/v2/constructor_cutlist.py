"""Editable cut list in the workshop's single-sheet Excel layout."""
from collections import Counter
from collections.abc import Mapping
from decimal import Decimal
from io import BytesIO
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZIP_DEFLATED, ZipFile
import re

from .kitchen_estimate import project_geometry
from .kitchen_worktop import with_default_worktops
from .commercial_dimensions import GLUED_FINISHED_SIZES

SHEET = 'Деталировка'
HEADERS = ('№', 'длина (Х)', 'ширина (У)', 'кол-во', 'Х1', 'Х2', 'Y1', 'Y2', 'Примечание')
MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
DOC_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
PKG_REL = 'http://schemas.openxmlformats.org/package/2006/relationships'
MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.'
ASSETS = Path(__file__).with_name('document_assets')


def _decimal(value):
    return Decimal(str(value)).quantize(Decimal('.01'))


def panels_for(scene):
    geometry = project_geometry(scene, include_legacy=True)
    if geometry['issues']:
        raise ValueError(geometry['issues'][0])
    for item in scene.get('items', ()):
        note = item.get('production_note') or ''
        if item['module_type'] == 'blank':
            if item.get('blank_front_frame') == 'Z1':
                yield dict(name=item['name'], length=item['height']-27.5, width=item['width']-27.5,
                           thickness=4, materialName='Стекло', glass=True, edges=[]), note
                continue
            glass = bool(item.get('blank_shelf') and not item['blank_shelf'].startswith('board/'))
            marks = item.get('blank_edge_code') or '0000'
            edges = [] if glass else [
                dict(span='length' if index < 2 else 'width', side=index % 2, clip=True,
                     thick=item.get('blank_edge_thickness_mm', 1))
                for index, bit in enumerate(marks) if bit == '1'
            ]
            yield dict(id=item['item_id'], name=item['name'], role='blank', cuts=[],
                       length=item['blank_length_mm'], width=item['blank_width_mm'],
                       thickness=item['blank_thickness_mm'], variant=item.get('body_variant_id'),
                       laminated=item.get('blank_lamination')=='glued_18_18',
                       materialName='Стекло' if glass else None, glass=glass, edges=edges), note
            continue
        ident = item['item_id']
        module = geometry['modules'].get(ident)
        parts = module['panels'] if module else geometry['legacyPanels'].get(ident)
        if parts is None:
            raise ValueError(f'Проверьте исходную деталировку модуля «{item["name"]}».')
        for part in parts:
            yield {**part, 'bodyVariant': item.get('body_variant_id')}, note
    for part in geometry['extraPanels']:
        yield part, ''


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


def groups_for(scene, materials):
    groups = {}
    for part, note in panels_for(with_default_worktops(scene)):
        variant = str(part.get('variant') or '')
        material = materials.get(variant) or part.get('materialName')
        title = material or 'Материал не выбран'
        laminated = part.get('laminated', False)
        thickness = _decimal(18 if laminated else part['thickness'])
        label = f'{title} - {thickness.normalize():f}мм'
        dims = {'length': _decimal(part['length']), 'width': _decimal(part['width'])}
        sides, review = panel_edges(part)
        if not laminated:
            for span, edges in sides.items():
                other = 'width' if span == 'length' else 'length'
                dims[other] -= sum(_decimal(edge['thick']) for edge in edges if edge and edge.get('clip'))
        if not all(value > 0 for value in dims.values()):
            raise ValueError('Размер детали после вычета кромки должен быть положительным.')
        notes = [note.strip()] if note.strip() else []
        if laminated:
            notes[:0] = [GLUED_FINISHED_SIZES, 'Два слоя ЛДСП 18 мм · кромка на всю толщину детали']
        if review:
            notes.append('Сверить кромку')
        if any(cut.get('key') == 'curveCut' for cut in part.get('cuts', ())):
            notes.append('Контур по проекту')
        marks = [letter if edge else None for letter, edge in zip('xxyy', sides['length']+sides['width'])]
        key = (dims['length'], dims['width'], *marks, '\n'.join(notes))
        groups.setdefault(label, Counter())[key] += part.get('qty', 1)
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
        safe=re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f]','',value)
        ET.SubElement(ET.SubElement(cell,'is'),'t',{'xml:space':'preserve'}).text=safe


def _sheet(groups, name, phone):
    sheet = ET.Element('worksheet', {'xmlns': MAIN})
    ET.SubElement(ET.SubElement(sheet, 'sheetViews'), 'sheetView', {'workbookViewId': '0'})
    ET.SubElement(sheet, 'sheetFormatPr', {'defaultColWidth': '9.140625', 'defaultRowHeight': '15'})
    cols = ET.SubElement(sheet, 'cols')
    for first, last, width, style in ((1,1,'3.7109375','8'),(2,4,'11.42578125','8'),
                                      (5,8,'5.5703125','9'),(9,9,'53.42578125','9')):
        ET.SubElement(cols, 'col', dict(min=str(first), max=str(last), width=width, style=style, customWidth='1'))
    data = ET.SubElement(sheet, 'sheetData')
    merged = []

    def row(values, styles, merge=False):
        nr = len(data)+1
        current = ET.SubElement(data, 'row', {'r': str(nr)})
        if merge:
            merged.append(f'A{nr}:I{nr}')
        for col, value, style in zip('ABCDEFGHI', values, styles):
            _cell(current,f'{col}{nr}',value,style)

    empty = (None,)*8
    row((phone or None, *empty), (13,)*9, merge=True)
    title = name if name.lower().startswith('заказ ') else f'Заказ {name}'
    row((title, *empty), (14,)+(15,)*8, merge=True)
    row(HEADERS, (5,)*8+(6,))
    for group_index, (name, rows) in enumerate(groups.items() if isinstance(groups,Mapping) else groups):
        if group_index:
            row((None, *empty), (11,)+(12,)*8, merge=True)
        row((name, *empty), (11,)+(12,)*8, merge=True)
        if isinstance(rows,Mapping):
            rows=[(i,length,width,qty,x1,x2,y1,y2,note) for i,((length,width,x1,x2,y1,y2,note),qty) in enumerate(rows.items(),1)]
        for *values,note in rows:
            row((*values,note or None), (7,)+(2,)*7+(10,))
    merges = ET.SubElement(sheet, 'mergeCells', {'count': str(len(merged))})
    for ref in merged:
        ET.SubElement(merges, 'mergeCell', {'ref': ref})
    ET.SubElement(sheet, 'pageMargins', dict(left='.23622047244094488', right='.23622047244094488',
                  top='.19685039370078741', bottom='.19685039370078741',
                  header='.31496062992125984', footer='.31496062992125984'))
    ET.SubElement(sheet, 'pageSetup', dict(paperSize='9', orientation='portrait', fitToWidth='0'))
    return sheet, len(data)


def _relationships(entries):
    root = ET.Element('Relationships', {'xmlns': PKG_REL})
    for i, (kind, target) in enumerate(entries, 1):
        ET.SubElement(root, 'Relationship', Id=f'rId{i}', Type=f'{DOC_REL}/{kind}', Target=target)
    return root


def _xml(element):
    return ET.tostring(element, encoding='utf-8', xml_declaration=True)


def render(name, scene, materials, phone=''):
    return render_groups(name,groups_for(scene,materials),phone)


def render_groups(name, groups, phone=''):
    sheet,end=_sheet(groups,name,phone)
    return _workbook(sheet,'I',end)


def render_columns(headers, rows):
    sheet=ET.Element('worksheet',{'xmlns':MAIN})
    data=ET.SubElement(sheet,'sheetData')
    for index,values in enumerate((headers,*rows),1):
        row=ET.SubElement(data,'row',{'r':str(index)})
        for col,value in enumerate(values):
            _cell(row,f'{chr(65+col)}{index}',value,5 if index==1 else 2)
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
    ET.SubElement(ET.SubElement(book, 'sheets'), 'sheet', {'name': SHEET, 'sheetId': '1', 'r:id': 'rId1'})
    area = ET.SubElement(ET.SubElement(book, 'definedNames'), 'definedName',
                         {'name': '_xlnm.Print_Area', 'localSheetId': '0'})
    area.text = f"'{SHEET}'!$A$1:${last_column}${end}"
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
