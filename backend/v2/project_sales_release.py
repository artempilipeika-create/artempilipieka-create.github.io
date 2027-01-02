"""Freeze a work-shop package from the scene the customer actually approved."""

from collections import Counter, defaultdict
from datetime import datetime, timezone
from decimal import Decimal
from functools import lru_cache
from hashlib import sha256
from hmac import compare_digest
from io import BytesIO
import json
from pathlib import Path, PureWindowsPath
import subprocess
from uuid import UUID, uuid4
from zipfile import ZIP_DEFLATED, ZipFile

from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.responses import FileResponse
from pydantic import Field

from . import assembly_documents, catalogue, constructor_cutlist, customer_hardware, production_drawing_pack, wardrobe_estimate
from .assembly_drilling import MAX_BYTES, Panel, Report
from .auth_api import StrictModel
from .cabinet_ui import CSP
from .commercial_dimensions import STANDARD_GLUE_ALLOWANCE_MM, milling_gauge
from .constructor_document import materials_for_scene, render_document
from .db import transaction
from .edging import settings_for
from .events import record_event
from .localization import document_language
from .project_sales import load_sales, managed_project
from .security import error, identity, verified

PROJECT = '/3d-projects/{project_id}/sales'
CHECKS = Path(__file__).with_name('project_release_checks.mjs')
ASSETS = Path(__file__).with_name('cabinet_assets')
NATIVE_FILE = '01_BAZIS.mf-bazis.json'
RELEASE_IMPORTER = '9.9.91'
ARCHIVE_LIMIT = 48_000_000
AXIS_SIDES = {'x': ('Лево','Право'), 'y': ('Низ','Верх'), 'z': ('Зад','Перед')}
BLANK_SIDES = {
    # BAZIS's blank donor edge bits are x-max, x-min, y-min, y-max.
    'side': ('Перед','Зад','Низ','Верх'), 'horizontal': ('Перед','Зад','Лево','Право'),
    'front': ('Право','Лево','Низ','Верх'), 'back': ('Низ','Верх','Лево','Право'),
}
LABELS = {'size': 'Размеры', 'appliance': 'Техника', 'collision': 'Коллизия', 'article': 'Артикул',
          'edging': 'Кромка', 'manual': 'Ручная обработка', 'price': 'Цена', 'other': 'Прочее'}


class ReleaseEdge(StrictModel):
    side: str | None = Field(max_length=16)
    thickness: float = Field(gt=0, le=10)
    clip: bool


class ReleasePanel(Panel):
    edges: list[ReleaseEdge] = Field(max_length=250)


class ReleaseReport(Report):
    export_sha256: str = Field(pattern=r'^[0-9a-f]{64}$')
    panels: list[ReleasePanel] = Field(min_length=1,max_length=3500)


class ReleaseRequest(StrictModel):
    quote_id: UUID
    native_sha256: str | None = Field(default=None, pattern=r'^[0-9a-f]{64}$')
    native_report: ReleaseReport | None = None


def json_bytes(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, indent=2, default=str).encode('utf-8')


def module_id(item):
    return ((item.get('assistant_carcass') or {}).get('group_id') or
            (item.get('kitchen_trim') or {}).get('cabinet_id') or item['item_id'])


def module_mark(number):
    return f'M{number}' if number else None


def workshop_checks(scene):
    run = subprocess.run(['node', str(CHECKS)], input=json_bytes(scene), capture_output=True,
                         check=True, timeout=25)
    return json.loads(run.stdout)


def readiness_row(quote, project, workspace, scene, numbers, checks):
    owners = {item['item_id']: module_id(item) for item in scene.get('items', ())}
    confirmed = {r.get('check_key') for r in workspace.get('questions', ())
                 if r.get('resolved') and r.get('owner') and r.get('check_key')}
    card = workspace.get('card') or {}
    owner = (card.get('technologist_name') or card.get('responsible') or 'Технолог')
    if not isinstance(owner, str):
        owner = 'Технолог'
    issues = {}

    def add(code, category, reason, *, target=None, confirmable=False, issue_owner=None, question_id=None):
        discriminator = sha256(f'{target or "project"}\x1f{reason}'.encode()).hexdigest()[:20]
        # A confirmation in the draft or in an earlier release cannot close
        # a check attached to a different quotation.
        key = f'{quote["quote_id"] if quote else "draft"}:{code}:{discriminator}'
        if confirmable and key in confirmed:
            return
        key = str(question_id) if question_id is not None else key
        issues[key] = dict(id=key, category=category, module_id=target, module_mark=module_mark(numbers.get(target)),
                           reason=reason, owner=issue_owner or owner, blocking=True, confirmable=confirmable)

    if not scene.get('items'):
        add('empty','size','Добавьте модули в проект.')
    if not quote:
        add('quote','other','Выберите согласованное итоговое КП для производственного выпуска.')
    elif not quote['is_final'] or not quote['accepted_at']:
        add('quote','other','Для выпуска нужно итоговое КП с подтверждением клиента.')
    for row in workspace.get('questions', ()):
        if not row.get('resolved'):
            source_id = row.get('module_id')
            add('workspace',row['category'],row['reason'],target=owners.get(source_id, source_id),
                issue_owner=row.get('owner'),question_id=row['id'])
    for check in checks:
        add(check['code'],check['category'],check['reason'],target=owners.get(check.get('item_id')),
            confirmable=check.get('confirmable', False))
    return {'ready': not issues, 'issues':list(issues.values()), 'quote':quote_projection(quote),
            'reviewer':owner if (card.get('technologist_name') or card.get('responsible')) else None,
            'live_version':project['version'], 'checked_modules':len(set(owners.values())),
            'project_version': quote['snapshot'].get('project_version') if quote else project['version']}


def quote_projection(quote):
    if quote is not None:
        return {'id':quote['quote_id'],'number':quote['number'],'variant':quote['variant'],
                'final':quote['is_final'],'accepted_at':quote['accepted_at']}
    return None


def edge_names(part):
    drawing = part.get('drawing') or {}
    axis = drawing.get('axis') or (drawing.get('workshop') or {}).get('axis')
    orientation = drawing.get('orientation') or {}
    length = AXIS_SIDES.get(orientation.get('length_axis'))
    width = AXIS_SIDES.get(orientation.get('width_axis'))
    if length and width:
        # X1/X2 are the ends on the two sides parallel to length.
        # The orientation is measured in the cabinet's axes, so turning a
        # module in the room does not rename its front or left side.
        return (*width, *length)
    return BLANK_SIDES.get(axis, ('X1','X2','Y1','Y2'))


def edge_text(side, edge):
    if not edge:
        return None
    article = edge.get('article')
    width = edge.get('tape_width')
    sizing = f'{width} × {edge.get("thick",1):g} мм' if width else f'{edge.get("thick",1):g} мм'
    return ' · '.join(str(v) for v in (side, article, sizing) if v is not None and v != '')


def part_rows(source, labels, edge_book=None, frozen_glue_widths=None):
    rows = []
    for module in source.modules:
        group = module_id(module['items'][0]) if module['items'] else None
        items = {it['item_id']:it for it in module['items']}
        for part in module['parts']:
            item = items.get(part.get('source_item_id'),{})
            if item.get('module_type')=='blank':
                blank = constructor_cutlist.item_panels(item,source.geometry)[0]
                part = {**part,**blank, 'name':part['name']}
            part_identifier = constructor_cutlist.part_identity(part)
            material = labels.get(str(part.get('variant') or '')) or part.get('materialName') or (
                'Стекло' if part.get('glass') else None)
            if not material:
                raise ValueError(f'У детали {part["mark"]} «{part["name"]}» не назначен материал.')
            finished = tuple(Decimal(str(part[key])) for key in ('length','width','thickness'))
            cut = list(finished)
            sides, review = constructor_cutlist.panel_edges(part)
            raw_edges = sides['length']+sides['width']
            if part.get('laminated'):
                allowance = 2*STANDARD_GLUE_ALLOWANCE_MM
                cut = [finished[0]+allowance, finished[1]+allowance, Decimal('18')]
            if not all(value>0 for value in cut):
                raise ValueError(f'Проверьте размеры заготовки {part["mark"]} для распила.')
            labels_by_edge = edge_names(part)
            edges = [{**edge,'side_name':side} if edge else None for side,edge in zip(labels_by_edge,raw_edges)]
            notes = [part.get('productionNote'),item.get('production_note'),
                     'Проверить стороны кромления' if review else None]
            setting = settings_for(item, part)
            if setting and any(edges):
                notes.append('Клей ' + setting['adhesive'].upper())
            if part.get('laminated'):
                final = ' × '.join(f'{size:g}' for size in finished)
                notes.append(f'Склейка 18 + 18 мм, две заготовки на деталь · готовый размер {final} мм')
                for edge in edges:
                    if edge:
                        edge['tape_width'] = constructor_cutlist.laminated_tape(part,edge,edge_book,frozen_glue_widths)
            layers={}
            if second:=item.get('blank_backing_variant_id'):
                other=labels.get(str(second))
                if not other:
                    raise ValueError(f'Проверьте второй материал детали {part["mark"]}.')
                face,back=constructor_cutlist.glue_faces(item)
                notes.extend([face+' · '+material,back+' · '+other,'Общая кромка после склейки'])
                layers=dict(backing_material=other,layer_names=(face,back))
            rows.append(dict(module=module['mark'],module_id=group,position=part['mark'],part_id=part_identifier,**layers,
                             name=part['name'],material=material,qty=part.get('qty',1),finished=finished,cut=tuple(cut),
                             edges=edges,note=' · '.join(text for text in notes if text),native_item=part.get('source_item_id'),
                             edge_review=review,operations={'cuts':part.get('cuts') or [],
                                 'surface':(part.get('drawing') or {}).get('operations') or []},
                             laminated=bool(part.get('laminated'))))
    return rows


def cutlist(rows):
    headers = ('Модуль','Позиция','Наименование','Материал','Длина X (мм)','Ширина Y (мм)',
               'Толщина (мм)','Количество','X1','X2','Y1','Y2','Примечание','Идентификатор детали')
    values = []
    for row in rows:
        edging = [edge_text(edge['side_name'],edge) if edge else None for edge in row['edges']]
        if row.get('backing_material'):
            for i,decor in enumerate([row['material'],row['backing_material']]):
                values.append((row['module'],row['position'],row['name']+' · '+row['layer_names'][i],decor,*row['cut'],
                               row['qty'],*(edging if i==0 else [None]*4),row['note'],row['part_id']))
            continue
        values.append((row['module'],row['position'],row['name'],row['material'],*row['cut'],
                       row['qty']*(2 if row['laminated'] else 1),*edging,row['note'],row['part_id']))
    return constructor_cutlist.render_columns(headers,values)


def hardware_rows(source):
    summary = defaultdict(lambda: {'installed':Decimal(0),'purchase':Decimal(0),'modules':set()})
    for module in source.modules:
        for item in customer_hardware.with_installed_drawer_depths(module['items']):
            for row, qty, unit, pack in customer_hardware.module_components(item):
                add_hardware(summary,row,qty,unit,pack,module['mark'])
    for op in source.geometry.get('operations', ()):
        if tie := op.get('tie'):
            qty = op['qty'] * tie['quantity']
            add_hardware(summary,{**tie, 'qty':qty},qty,'шт.',1,None)
    items = customer_hardware.project_lighting_kits(source.scene['items'])
    owners = {item['item_id']:module['mark'] for module in source.modules for item in module['items']}
    for item_id, kit in items.items():
        for row,qty,unit,pack in customer_hardware.light_components(kit):
            add_hardware(summary,row,qty,unit,pack,owners.get(item_id))
    return [{**values, 'name':name, 'article':article, 'unit':unit, 'pack':pack,
             'modules':sorted(values['modules'])} for (article,name,unit,pack),values in sorted(summary.items(),
             key=lambda entry: (entry[0][0],entry[0][1],entry[0][2],str(entry[0][3])))]


def add_hardware(summary,row,qty,unit,pack,mark):
    article = str(row.get('article') or '')
    # Consolidate articles independent of the description used by the module.
    key = next((key for key in summary if article and (key[0],key[2],key[3]) == (article,unit,pack)),
               (article,row['name'],unit,pack))
    value = summary[key]
    for target, incoming in (('installed',qty),('purchase',row['qty'])):
        value[target] = None if incoming is None or value[target] is None else value[target]+Decimal(str(incoming))
    if mark:
        value['modules'].add(mark)


def hardware_workbook(rows):
    values = [(row['article'],row['name'],row['installed'],row['unit'],row['purchase'],
               ' × '.join(map(str,row['pack'])) if row['pack'] else '',', '.join(row['modules'])) for row in rows]
    return constructor_cutlist.render_columns(
        ('Артикул','Наименование','Количество по модели','Единица','К заказу','Упаковка','Модули'),values)


def release_input(project, workspace, quote):
    snapshot = quote['snapshot'] if quote else {}
    return (snapshot.get('project_name') or project['name'], snapshot.get('scene') or project['scene'],
            snapshot.get('module_numbers') or workspace['module_numbers'],
            snapshot.get('catalogue_release_id'))


def native_source(conn, name, scene, release, quote):
    fallback = quote['created_at'] if quote else datetime.now(timezone.utc)
    material_rows = quote['snapshot'].get('materials') if quote else None
    if not material_rows:
        material_rows = materials_for_scene(conn, scene, release)
    document = render_document({'project_name':name, 'scene':scene, 'submitted_at':fallback}, material_rows)
    return json.loads(document)


def align_native(native, rows, scene, quote):
    by_id = {row['part_id']:row for row in rows}
    owners = {item['item_id']:module_id(item) for item in scene.get('items', ())}
    group_numbers = {row['module_id']:int(row['module'][1:]) for row in rows if row['module'].startswith('M')}
    # Assembly slots locate boards inside a fragment (some native boards
    # occupy implicit slots). The release keeps the full model-wide marks.
    slots = {}
    counts = defaultdict(int)
    for row in rows:
        counts[row['module']] += 1
        slots[row['position']] = counts[row['module']]
    for item in native['items']:
        meta = item.get('assembly_module')
        construction = item.get('construction') or {}
        labels = [p.get('part_id') for p in construction.get('parts') or () if p.get('part_id')]
        part = by_id.get(item.get('blank_item_id'))
        if construction.get('key')=='countertop':
            labels = (construction.get('countertop') or {}).get('parts') or []
        if part is None and len(labels)==1 and labels[0]:
            # Long run IDs are represented by a stable UUID in the released cut list.
            part = by_id.get(constructor_cutlist.part_identity({'id':labels[0]}))
        if part is None and construction.get('key')=='countertop' and not (meta or {}).get('display_mark'):
            target = item['target']
            candidates = [row for row in rows if row['module_id'] is None and
                          sorted(row['finished'])==sorted(Decimal(str(target[a])) for a in ('width','height','depth'))]
            part = candidates[0] if len(candidates)==1 else None
        if part:
            mark = part['position']
            code = part['module']
            numbering = {'number':int(code[1:])} if code.startswith('M') else {'display_mark':code}
            item['assembly_module'] = {**(meta or {}), **numbering, 'name':(meta or {}).get('name') or item['name'],
                                       'part':slots[mark],
                                       'item':part['part_id']}
            if item.get('sink_parts'):
                numbers = {}
                for key, ident in item['sink_parts'].items():
                    detail = by_id.get(ident)
                    if not detail or detail['module'] != part['module']:
                        raise ValueError('Позиции ящика Blum под мойку не совпадают с деталировкой.')
                    numbers[key] = slots[detail['position']]
                item['assembly_module']['sink_parts'] = numbers
            elif item.get('metal_drawer_materials') and item.get('blank_item_id','').endswith('-bottom'):
                rear=by_id.get(item['blank_item_id'].removesuffix('-bottom')+'-rear')
                if rear and rear['module']==part['module']:
                    item['assembly_module']['rear_part']=slots[rear['position']]
                if item.get('source_file','').startswith('MF125_mb-'):
                    front=by_id.get(item['blank_item_id'].removesuffix('-bottom')+'-front')
                    if not front or front['module']!=part['module']:
                        raise ValueError('Проверьте переднюю панель METABOX в спецификации.')
                    item['assembly_module']['front_part']=slots[front['position']]
        elif meta:
            group = owners.get(meta.get('item'))
            if group in group_numbers:
                meta['number'] = group_numbers[group]
    # Keep the workshop positions through import. BAZIS's optional automatic
    # renumbering can replace them with sequential integers from local preferences.
    native['hierarchical_positions'] = False
    if native.get('minimum_importer') not in ('9.9.92', '9.9.93', '9.9.94', '9.9.95', '9.9.96', '9.9.97', '9.9.98', '9.9.99', '9.9.100', '9.9.101', '9.9.102', '9.9.104',
                                              '9.9.115', '9.9.118', '9.9.119', '9.9.120', '9.9.122', '9.9.123', '9.9.125', '9.9.127', '9.9.128', '9.9.129', '9.9.130', '9.9.131', '9.9.132'):
        native['minimum_importer'] = RELEASE_IMPORTER
    native['production_release'] = {
        'quote_number':quote['number'], 'project_version':quote['snapshot']['project_version'],
        'parts':rows,
    }
    return json_bytes(native)


def structural_checks(checks, source, rows, native):
    for name in source.unavailable:
        checks.append(dict(code='missing-detail',category='manual',item_id=None,
                           reason=f'{name} · Деталь отсутствует в выданной геометрии.'))
    for row in rows:
        if row['edge_review']:
            checks.append(dict(code='review-edge',category='edging',confirmable=True,item_id=row['native_item'],
                               reason=f'{row["position"]} «{row["name"]}» · Подтвердите стороны кромления.'))
    for item in native.get('skipped_non_bazis') or ():
        label = item if isinstance(item,str) else item.get('name') or item.get('item_id')
        checks.append(dict(code='missing-native',category='article',
                           reason=f'Нет проверенного фрагмента БАЗИС для модуля «{label}».',
                           item_id=None if isinstance(item,str) else item.get('item_id')))
    for top in (native.get('kitchen_production') or {}).get('countertops_requiring_adjustment') or ():
        checks.append(dict(code='worktop-adjustment',category='manual',confirmable=True,item_id=None,
                           reason=f'«{top.get("label") or "Столешница"}» · '+
                                  ' '.join(top.get('native_notes') or ['Подтвердите ручную доработку в БАЗИС.'])))


def packages(conn, project, workspace, quote):
    name, scene, numbers, release = release_input(project,workspace,quote)
    card = workspace['card']
    if card.get('technologist_id'):
        technologist = conn.execute('SELECT email FROM mf_users WHERE user_id=%s',
                                    (card['technologist_id'],)).fetchone()
        if technologist:
            workspace = {**workspace, 'card':{**card, 'technologist_name':technologist['email']}}
    checks = workshop_checks(scene) if scene.get('items') else []
    archive_source = None
    if scene.get('items') and not any(check['code']=='draft-execution' for check in checks):
        # A draft can be checked against the current catalogue. A published
        # quote always uses its own catalogue release, even after rollback.
        release = (UUID(release) if isinstance(release,str) else release) if quote else catalogue.active(conn)
        try:
            source = assembly_documents.prepare(scene, production=True, module_numbers=numbers)
            labels, stocks = production_drawing_pack.drawing_materials(conn,scene,release)
            for key, material in (quote['snapshot'].get('materials') or {}).items() if quote else ():
                stocks[key] = material
                labels[key] = ' · '.join(str(material[field]) for field in ('manufacturer','article','name')
                                        if material.get(field)) or labels.get(key)
            laminated = any(it.get('blank_lamination')=='glued_18_18' for it in scene.get('items', ()))
            edge_book = wardrobe_estimate.rates_for_catalogue(conn,release)[0] if laminated else None
            glue_widths = quote['snapshot'].get('glue_widths') if quote else None
            rows = part_rows(source,labels,edge_book,glue_widths)
            native = native_source(conn,name,scene,release,quote)
            structural_checks(checks,source,rows,native)
            archive_source = (name,scene,numbers,labels,stocks,source,rows,native)
        except ValueError as exc:
            reason = str(exc)
            known = {
                'CONSTRUCTOR_MATERIAL_UNAVAILABLE':('article','Проверьте артикулы и материалы зафиксированной комплектации.'),
                'CONSTRUCTOR_EXPORT_FAILED':('manual','Сохранённая комплектация не формирует файл БАЗИС.'),
            }
            category, reason = known.get(reason,('manual',reason))
            checks.append(dict(code='package',category=category,item_id=None,reason=reason))
    data = readiness_row(quote,project,workspace,scene,numbers,checks)
    if quote and archive_source:
        native = align_native(archive_source[-1],archive_source[-2],scene,quote)
        data['native_url'] = f'/api/v2/3d-projects/{project["project_id"]}/sales/native?quote_id={quote["quote_id"]}'
        data['native_sha256'] = sha256(native).hexdigest()
        data['importer_version'] = json.loads(native)['minimum_importer']
        return data,archive_source,native
    return data,archive_source,None


def validate_drilling(body, native, parts):
    if body.native_report is None:
        if body.native_sha256:
            raise ValueError('Приложите карту присадки для контрольной суммы выгрузки.')
        return None
    checksum = sha256(native).hexdigest()
    if not body.native_sha256 or not compare_digest(body.native_sha256,checksum) or not compare_digest(
            body.native_report.export_sha256,checksum):
        raise ValueError('Присадка должна быть рассчитана из выгрузки выбранного КП.')
    report = body.native_report.model_dump(mode='json',by_alias=True)
    if len(json_bytes(report))>MAX_BYTES:
        raise ValueError('Карта присадки превышает допустимый размер.')
    by_mark = {part['position']:part for part in parts}
    if set(by_mark)!={panel['mark'] for panel in report['panels']}:
        raise ValueError('В карте присадки должны совпасть все позиции из комплектной деталировки.')
    for panel in report['panels']:
        part = by_mark[panel['mark']]
        actual = sorted(panel['size'][:2])+panel['size'][2:]
        expected = sorted(part['finished'][:2])+list(part['finished'][2:])
        if panel.get('item') not in (None,part['part_id'],part['native_item']) or any(
                abs(float(a)-float(b))>.1 for a,b in zip(actual,expected)):
            raise ValueError(f'Размеры или идентификатор позиции {panel["mark"]} в присадке отличаются от деталировки.')
        if not part['edge_review']:
            expected_edges = Counter((edge['side_name'],milling_gauge(edge['thick']),True)
                                     for edge in part['edges'] if edge)
            actual_edges = Counter((edge['side'],round(edge['thickness'],2),edge['clip']) for edge in panel['edges'])
            if expected_edges!=actual_edges:
                raise ValueError(f'Кромки позиции {panel["mark"]} в БАЗИС не совпадают с деталировкой.')
    return report


@lru_cache(maxsize=1)
def fragment_paths():
    paths = defaultdict(list)
    for path in sorted(ASSETS.parent.rglob('*.fr3d')):
        paths[path.name.casefold()].append(path)
    return paths


def pinned_fragments(document):
    fragments = {}
    candidates = fragment_paths()
    for item in document['items']:
        name = PureWindowsPath(item.get('source_file') or '').name
        digest = item.get('source_sha256')
        if not name or not digest or (name,digest) in fragments:
            continue
        content = None
        for path in candidates.get(name.casefold(), ()):
            data = path.read_bytes()
            if compare_digest(sha256(data).hexdigest(),digest):
                content = data
                break
        fragments[name,digest] = content
    return fragments


def release_archive(number, quote, data, native, report):
    name,scene,numbers,labels,stocks,source,parts,document = data
    fragments = pinned_fragments(document)
    manifest = {
        'release':number,'quote':quote['number'],'variant':quote['variant'],
        'project_version':quote['snapshot']['project_version'],'native_export_sha256':sha256(native).hexdigest(),
        'native_verified':bool(report),'parts':parts,
        'source_fragments':[{'name':name,'sha256':digest,
                             'path':f'Фрагменты_БАЗИС/{digest}/{name}' if content else None}
                            for (name,digest),content in fragments.items()],
        'level':('Позиции, габариты, проверяемые кромки и присадка сверены с приложенной картой из БАЗИС.' if report else
                 'Сформирована выгрузка из зафиксированной модели. Карта отверстий из БАЗИС не приложена.'),
    }
    result = BytesIO()
    with document_language('ru'):
        drawings = production_drawing_pack.render(name,scene,labels,stocks,order=f'Выпуск {number}',
            module_numbers=numbers, native_report=report, include_native_drilling=bool(report))
        with ZipFile(result,'w',ZIP_DEFLATED) as archive, ZipFile(BytesIO(drawings)) as pdfs:
            archive.writestr(NATIVE_FILE,native)
            archive.writestr('02_Деталировка.xlsx',cutlist(parts))
            archive.writestr('03_Ведомость_фурнитуры.xlsx',hardware_workbook(hardware_rows(source)))
            for filename in pdfs.namelist():
                archive.writestr(filename,pdfs.read(filename))
            archive.writestr('Состав_выпуска.json',json_bytes(manifest))
            if report:
                archive.writestr('Присадка.mf-drilling.json',json_bytes(report))
            for entry in manifest['source_fragments']:
                if entry['path']:
                    archive.writestr(entry['path'],fragments[entry['name'],entry['sha256']])
    content = result.getvalue()
    if len(content)>ARCHIVE_LIMIT:
        raise ValueError('Комплект превышает допустимый размер. Разделите проект на отдельные выпуски.')
    return content


def quote_row(conn, project_id, quote_id):
    row = conn.execute('''SELECT quote_id,number,variant,snapshot,created_at,is_final,accepted_at
        FROM mf_3d_sales_quotes WHERE project_id=%s AND quote_id=%s''',(project_id,quote_id)).fetchone()
    if not row:
        error(404,'SALES_QUOTE_NOT_FOUND')
    return row


def review_project(conn,settings,request,project_id):
    user = identity(conn,request)
    if user['roles'] != {'production'}:
        return managed_project(conn, settings, request, project_id)
    verified(user)
    from .three_d_api import normalized_project_scene
    row = conn.execute('''SELECT p.* FROM mf_3d_projects p
        JOIN mf_3d_sales_workspace w USING (project_id)
        WHERE p.project_id=%s AND p.archived_at IS NULL
          AND w.document->'card'->>'technologist_id'=%s''',(project_id,str(user['user_id']))).fetchone()
    if not row:
        error(404,'PROJECT_3D_NOT_FOUND')
    return user, {**row,'scene':normalized_project_scene(row['scene'])}


def recent_quotes(conn, project_id):
    return [quote_projection(row) for row in conn.execute('''
        SELECT quote_id,number,variant,is_final,accepted_at FROM mf_3d_sales_quotes
        WHERE project_id=%s ORDER BY number DESC LIMIT 50''',(project_id,)).fetchall()]


def release_rows(conn, project_id, release_id=None):
    clause = ' AND r.release_id=%s' if release_id else ''
    params = (project_id,release_id) if release_id else (project_id,)
    return conn.execute('''SELECT r.release_id,r.number,r.quote_id,r.created_at,r.native_verified,
        r.archive_sha256,q.variant,q.number AS quote_number FROM mf_3d_sales_releases r
        JOIN mf_3d_sales_quotes q USING(quote_id) WHERE r.project_id=%s'''
        +clause+' ORDER BY r.number DESC LIMIT 100',params).fetchall()


def release_projection(project_id, row):
    return {'id':row['release_id'],'number':row['number'],'quote_id':row['quote_id'],
            'quote_number':row['quote_number'],'variant':row['variant'],'created_at':row['created_at'],
            'native_verified':row['native_verified'],
            'download_url':f'/api/v2/3d-projects/{project_id}/sales/releases/{row["release_id"]}/download'}


def prepare_or_unavailable(conn, project, workspace, quote):
    try:
        return packages(conn,project,workspace,quote)
    except (OSError,subprocess.SubprocessError):
        error(503,'Не удалось подготовить геометрию. Повторите проверку выпуска.')


def router(settings):
    api = APIRouter(prefix='/api/v2')
    from .project_review_updates import register, latest_updates
    register(api,settings,review_project,module_id)
    from . import workshop_documents
    workshop_documents.register(api,settings,managed_project)

    @api.get(PROJECT+'/technologists')
    def technologists(project_id:UUID,request:Request):
        with transaction(settings) as conn:
            managed_project(conn,settings,request,project_id)
            rows = conn.execute('''SELECT u.user_id AS id,u.email AS name
                FROM mf_users u JOIN mf_user_roles r USING(user_id)
                WHERE r.role='production' AND u.account_status='active'
                ORDER BY lower(u.email),u.user_id LIMIT 200''').fetchall()
            return {'items':rows}

    @api.get('/production-reviews')
    def assigned_reviews(request:Request):
        with transaction(settings) as conn:
            user = identity(conn,request)
            if user['roles'].intersection(workshop_documents.DOCUMENT_TASKS):
                verified(user)
                return {'items':[], 'document_task':workshop_documents.DOCUMENT_TASKS[next(iter(user['roles']))]}
            if user['roles'] != {'production'}:
                error(403,'PRODUCTION_ACCOUNT_REQUIRED')
            verified(user)
            projects = conn.execute('''SELECT p.project_id AS id,p.name,p.version,
                latest.quote_id,latest.number AS quote_number,latest.accepted_at
                FROM mf_3d_projects p JOIN mf_3d_sales_workspace w USING(project_id)
                LEFT JOIN LATERAL (
                    SELECT quote_id,number,accepted_at FROM mf_3d_sales_quotes q
                    WHERE q.project_id=p.project_id AND q.is_final
                    ORDER BY q.number DESC LIMIT 1
                ) latest ON true
                WHERE p.archived_at IS NULL AND w.document->'card'->>'technologist_id'=%s
                ORDER BY w.updated_at DESC,p.project_id LIMIT 200''',(str(user['user_id']),)).fetchall()
            return {'items':projects}

    @api.get(PROJECT+'/readiness')
    def readiness(project_id:UUID,request:Request,quote_id:UUID|None=None):
        with transaction(settings) as conn:
            _,project = review_project(conn,settings,request,project_id)
            quote = quote_row(conn,project_id,quote_id) if quote_id else None
            data,_,_ = prepare_or_unavailable(conn,project,load_sales(conn,project_id),quote)
            data['quotes'] = recent_quotes(conn,project_id)
            data['since_release'] = latest_updates(conn,project)
            return data

    @api.get(PROJECT+'/native')
    def native_candidate(project_id:UUID,quote_id:UUID,request:Request):
        with transaction(settings) as conn:
            _,project = review_project(conn,settings,request,project_id)
            quote = quote_row(conn,project_id,quote_id)
            _,_,native = prepare_or_unavailable(conn,project,load_sales(conn,project_id),quote)
            if native is None:
                error(409,'Файл БАЗИС для этого КП ещё не сформирован. Проверьте готовность.')
        return Response(native,media_type='application/json',headers={'Cache-Control':'private, no-store',
            'Content-Disposition':f'attachment; filename=MF_Quote_{quote["number"]}.mf-bazis.json'})

    @api.get(PROJECT+'/releases')
    def list_releases(project_id:UUID,request:Request):
        with transaction(settings) as conn:
            review_project(conn,settings,request,project_id)
            return {'items':[release_projection(project_id,row) for row in release_rows(conn,project_id)]}

    @api.post(PROJECT+'/releases',status_code=201)
    def create_release(project_id:UUID,body:ReleaseRequest,request:Request):
        with transaction(settings) as conn:
            user,project = managed_project(conn,settings,request,project_id,lock=True)
            quote = quote_row(conn,project_id,body.quote_id)
            existing = conn.execute('''SELECT release_id FROM mf_3d_sales_releases
                WHERE quote_id=%s AND project_id=%s''',(body.quote_id,project_id)).fetchone()
            if existing:
                return release_projection(project_id,release_rows(conn,project_id,existing['release_id'])[0])
            data,source,native = prepare_or_unavailable(conn,project,load_sales(conn,project_id,lock=True),quote)
            if not data['ready'] or source is None or native is None:
                raise HTTPException(409,detail={'code':'SALES_RELEASE_NOT_READY',
                    'message':'Закройте замечания к выпуску.', 'issues':data['issues']})
            number = conn.execute('SELECT coalesce(max(number),0)+1 AS n FROM mf_3d_sales_releases WHERE project_id=%s',
                                  (project_id,)).fetchone()['n']
            try:
                report = validate_drilling(body,native,source[-2])
                archive = release_archive(number,quote,source,native,report)
            except ValueError as exc:
                error(422,str(exc))
            except (OSError,subprocess.SubprocessError):
                error(503,'Не удалось сформировать файлы выпуска. Повторите попытку.')
            release_id = uuid4()
            conn.execute('''INSERT INTO mf_3d_sales_releases
                (release_id, project_id, quote_id, number, created_by, native_verified, archive, archive_sha256)
                VALUES(%s,%s,%s,%s,%s,%s,%s,%s)''',
                (release_id,project_id,body.quote_id,number,user['user_id'],bool(report),archive,sha256(archive).hexdigest()))
            record_event(conn,settings,actor=user['user_id'],action='3d.sales.release.created',
                         object_type='3d_sales_release',object_id=release_id,reason='Зафиксирован производственный выпуск проекта')
            return release_projection(project_id,release_rows(conn,project_id,release_id)[0])

    @api.get(PROJECT+'/releases/{release_id}/download')
    def download_release(project_id:UUID,release_id:UUID,request:Request):
        with transaction(settings) as conn:
            review_project(conn,settings,request,project_id)
            row = conn.execute('''SELECT number,archive,archive_sha256 FROM mf_3d_sales_releases
                WHERE project_id=%s AND release_id=%s''',(project_id,release_id)).fetchone()
            if not row:
                error(404,'SALES_RELEASE_NOT_FOUND')
            content = bytes(row['archive'])
            if not compare_digest(sha256(content).hexdigest(),row['archive_sha256']):
                error(500,'SALES_RELEASE_INTEGRITY_ERROR')
        return Response(content,media_type='application/zip',headers={'Cache-Control':'private, no-store',
            'Content-Disposition':f'attachment; filename=MF_Release_{row["number"]}.zip'})

    ui = APIRouter()

    @ui.get('/production-reviews',include_in_schema=False)
    def staff_page(request:Request):
        with transaction(settings) as conn:
            user = identity(conn,request)
            if user['roles'] != {'production'} and not user['roles'].intersection(workshop_documents.DOCUMENT_TASKS):
                error(403,'PRODUCTION_ACCOUNT_REQUIRED')
            verified(user)
        return FileResponse(ASSETS/'production-reviews.html',headers={'Cache-Control':'no-store',
            'Content-Security-Policy':CSP})

    @ui.get('/production-reviews.js',include_in_schema=False)
    def staff_javascript():
        return FileResponse(ASSETS/'production-reviews.js',media_type='text/javascript')

    ui.include_router(api)
    return ui
