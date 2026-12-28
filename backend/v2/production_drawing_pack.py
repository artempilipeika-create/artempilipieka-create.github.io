"""Export the three A3 workbooks for the same saved project version."""
from io import BytesIO
import logging
from subprocess import SubprocessError
from uuid import UUID
from zipfile import ZIP_DEFLATED, ZipFile

from fastapi import Response

from . import assembly_documents, catalogue, production_drawing_2d, production_drawing_assembly
from .kitchen_worktop import WORKTOP, WORKTOP_ID, with_default_worktops
from .production_cover_materials import project_finishes
from .localization import current_language
from .production_drawing_geometry import build_views
from .sales_album import client_title, fonts
from .security import error


FILES = ('01_2D_чертежи_A3.pdf', '02_Сборочные_чертежи_A3.pdf', '03_Обработка_деталей_A3.pdf')
LOCALIZED_FILES = {
    'en': ('01_2D_Drawings_A3.pdf', '02_Assembly_Drawings_A3.pdf', '03_Part_Machining_A3.pdf'),
    'lt': ('01_2D_Breziniai_A3.pdf', '02_Surinkimo_breziniai_A3.pdf', '03_Detaliu_apdirbimas_A3.pdf'),
    'pl': ('01_Rysunki_2D_A3.pdf', '02_Rysunki_montazowe_A3.pdf', '03_Obrobka_elementow_A3.pdf'),
}


def drawing_materials(conn, scene, release, *, uid=None):
    scene = with_default_worktops(scene)
    identities = scene.get('materialIdentities') or {}
    variants = set(identities)
    for item in scene.get('items') or []:
        variants.update(item.get(key) for key in ('body_variant_id', 'front_variant_id', 'back_variant_id','blank_backing_variant_id',
                                                  'countertopMaterialId', 'plinthMaterialId'))
        variants.update((item.get('part_materials') or {}).values())
        variants.update(s.get('material_variant_id') for s in item.get('shelves') or [])
    for panel in (scene.get('plinths') or []) + (scene.get('wallPanels') or []):
        variants.add(panel.get('material_id'))
    ids = [UUID(str(value)) for value in variants if value and str(value) != WORKTOP_ID]
    stocks = {key: value for key, (value, _) in
              catalogue.material_snapshots(conn, release, ids, include_archived=True).items()}
    if uid:
        from .personal_materials import project_cards
        stocks.update(project_cards(conn, uid, {str(v) for v in ids} - stocks.keys()))
    if WORKTOP_ID in identities:
        stocks[WORKTOP_ID] = WORKTOP
    labels = {}
    for key in identities.keys() | stocks.keys():
        pinned = identities.get(key, {})
        current = stocks.get(key, {})
        labels[key] = ' · '.join(str(v) for v in (
            pinned.get('manufacturer') or current.get('manufacturer'),
            pinned.get('article') or current.get('article'), pinned.get('name') or current.get('name')) if v)
    return labels, stocks


def render(name, scene, materials, stocks=None, *, version=None, order=None, native_report=None,
           legacy_module_order=False, module_numbers=None, include_native_drilling=False, book=None, edition=False):
    fonts()
    stocks = {WORKTOP_ID: WORKTOP, **(stocks or {})}
    source = assembly_documents.prepare(scene, native_report, production=True,
                                        legacy_module_order=legacy_module_order, module_numbers=module_numbers)
    views, owners = build_views(source)
    if not any(v.solids or v.fixtures for v in views):
        raise ValueError('Сохраните геометрию модулей перед скачиванием чертежей.')
    title = client_title(name)
    reference = order or (f'Версия {version}' if version is not None else 'Проект')
    display = source.scene.get('displaySettings') or {}
    finishes = project_finishes(stocks, display.get('materialAppearance') or {})

    def label(part):
        variant = str(part.get('variant') or '')
        title=materials.get(variant) or part.get('materialName') or 'Материал уточняется'
        if second:=part.get('backing_variant'):
            title+=' + '+(materials.get(str(second)) or 'Материал уточняется')+' · 18 + 18 мм'
        return title

    def assembly_label(part):
        if part.get('backing_variant'):
            return label(part)
        variant = str(part.get('variant') or '')
        material = stocks.get(variant, {})
        pinned = (source.scene.get('materialIdentities') or {}).get(variant, {})
        brand = pinned.get('manufacturer') or material.get('manufacturer')
        article = pinned.get('article') or material.get('article')
        return f'{brand} · {article}' if brand and article else label(part)

    if book or edition:
        from .album_r05 import title_info
        reference=order or title_info(scene,version)
        if book in ('manual', 'steps'):
            from .manual_assembly import render as manual_assembly
            return manual_assembly(title, reference, source, views, assembly_label, finishes, native_report,
                                   steps=book=='steps')
        if book == 'assembly':
            return production_drawing_assembly.render(title, reference, views, assembly_label, finishes, source=source)
        if book == 'xray':
            return production_drawing_2d.render(title, reference, source, views, owners, label, edition=True)
        if book:
            raise ValueError('Неизвестный документ.')
    documents = (
        production_drawing_2d.render(title, reference, source, views, owners, label, edition=edition),
        production_drawing_assembly.render(title, reference, views, assembly_label, finishes, source=source if edition else None),
        assembly_documents.render(name, scene, materials, version=version, order=order,
                                  prepared=source, machining=True, allow_empty=True,
                                  native_report=native_report if include_native_drilling else None,
                                  include_native_drilling=include_native_drilling),
    )
    out = BytesIO()
    with ZipFile(out, 'w', compression=ZIP_DEFLATED) as archive:
        for filename, document in zip(LOCALIZED_FILES.get(current_language.get(), FILES), documents):
            archive.writestr(filename, document)
    return out.getvalue()


def response(name, scene, materials, stocks, **context):
    try:
        data = render(name, scene, materials, stocks, **context)
    except ValueError as exc:
        error(422, str(exc))
    except (OSError, SubprocessError):
        logging.getLogger(__name__).exception('Production drawing pack build failed')
        error(503, 'Не удалось подготовить комплект чертежей. Повторите скачивание.')
    if book := context.get('book'):
        filename = {'assembly':'02_Assembly_A3', 'xray':'03_Xray_2D_A3', 'manual':'05_Manual_Assembly_A4',
                    'steps':'06_Step_by_step_A4'}[book]
        return Response(data, media_type='application/pdf',
                        headers={'Content-Disposition': 'attachment; filename=MF_'+filename+'.pdf',
                                 'Cache-Control':'private, no-store', 'Content-Language':current_language.get()})
    return Response(data, media_type='application/zip',
                    headers={'Content-Disposition': 'attachment; filename=Martin_Forest_Production_A3.zip',
                             'Cache-Control': 'private, no-store', 'Content-Language': current_language.get()})
