"""Produce the same native document from the frozen scene on the server."""
from collections import defaultdict
from pathlib import Path
from uuid import UUID
import json
import os
import re
from shutil import which
import subprocess

from .bazis_rates import describe_edges
from .catalogue_model import safe_item
from .catalogue import material_snapshots
from .execution_drafts import require_complete_executions
from .kitchen_worktop import WORKTOP_ID, catalogue_worktop
from .wardrobe_lighting_kit import LIGHTING, lighting_quote

ROOT = Path(__file__).parent
MAX_DOCUMENT_BYTES = 48_000_000


def materials_for_scene(conn, scene, release, *, editable_b3d=False):
    ids = set()
    required = set()
    for item in scene.get('items', ()):
        values = {str(value) for value in (
            item.get('body_variant_id'), item.get('front_variant_id'), item.get('back_variant_id'),item.get('blank_backing_variant_id'),
            item.get('plinthMaterialId'), item.get('countertopMaterialId'),
            *item.get('part_materials', {}).values(),
            *(shelf.get('material_variant_id') for shelf in item.get('shelves') or ()),
        ) if value}
        ids.update(values)
        if item.get('bazis_file') or item.get('module_type') == 'blank':
            required.update(values)
    panels = {str(item['material_id']) for item in [*scene.get('plinths', ()), *scene.get('wallPanels', ())]
              if item.get('material_id')}
    required.update(panels)
    ids.update(panels)
    materials = {WORKTOP_ID: catalogue_worktop()} if WORKTOP_ID in ids else {}
    variant_ids = [UUID(ident) for ident in ids - {WORKTOP_ID}]
    rows = material_snapshots(conn, release, variant_ids, include_archived=True)
    materials.update((key, safe_item(*row)) for key,row in rows.items())
    describe_edges(conn, release, materials.values())
    if not editable_b3d and any(not (materials.get(ident, {}).get('name') or materials.get(ident, {}).get('article')) for ident in required):
        raise ValueError('CONSTRUCTOR_MATERIAL_UNAVAILABLE')
    return materials


def lighting_for_scene(scene):
    groups = defaultdict(list)
    for item in scene.get('items', ()):
        for cut in item.get('blank_machining') or ():
            system = cut.get('lightSystem')
            if system not in LIGHTING or not LIGHTING[system].get('profile'):
                continue
            group = (item.get('assistant_carcass') or {}).get('group_id') or item['item_id']
            length = item['blank_length_mm'] - (cut.get('start') or 0) - (cut.get('end') or 0)
            groups[group].append({'label': item['name'], 'system': system, 'length': length})
    return [lighting_quote(runs) for runs in groups.values()]


def _renderer_env():
    env = {'PATH': os.defpath, 'LANG': 'C.UTF-8'}
    if os.name == 'nt' and os.environ.get('SystemRoot'):
        env['SystemRoot'] = os.environ['SystemRoot']
    return env


def check_coupe_access(scene):
    items = [it for it in scene.get('items', ())
             if ((it.get('assistant_carcass') or {}).get('spec') or {}).get('coupeMS161')]
    if not items:
        return
    node = which('node')
    if not node:
        raise OSError('Node unavailable')
    run = subprocess.run([node, str(ROOT / 'constructor_native.mjs'), '--coupe-access'],
                         input=json.dumps(items, ensure_ascii=False, default=str).encode(),
                         env=_renderer_env(), capture_output=True, timeout=15, check=False)
    if run.returncode:
        reason = run.stderr.decode('utf-8', errors='replace')[:500]
        if run.returncode != 1 or '\n' in reason or not reason.strip():
            raise OSError('MS 161 check failed')
        raise ValueError('Проверка фурнитуры · ' + reason)


def check_manual_openings(scene):
    items = scene.get('items', ())
    targets = [p for p in items if p.get('blank_cutouts')]
    if not targets and not any(((p.get('assistant_carcass') or {}).get('spec') or {}).get('cutouts') for p in items):
        return
    if not targets or not all(p.get('blank_opening_review') for p in targets):
        raise ValueError('БАЗИС · подтвердите согласование вырезов с цехом в окне «Проверить проект».')
    node = which('node')
    if not node:
        raise OSError('Node unavailable')
    run = subprocess.run([node, str(ROOT / 'constructor_native.mjs'), '--check-openings'],
                         input=json.dumps(items, ensure_ascii=False, default=str).encode(),
                         env=_renderer_env(), capture_output=True, timeout=15, check=False)
    if run.returncode:
        reason = run.stderr.decode('utf-8', errors='replace')[:500]
        if run.returncode != 1 or not reason.startswith('БАЗИС · ') or '\n' in reason:
            raise ValueError('БАЗИС · не удалось проверить согласование вырезов.')
        raise ValueError(reason)


def render_document(row, materials, *, legacy_module_order=False, editable_b3d=False):
    check_manual_openings(row['scene'])
    if not editable_b3d:
        require_complete_executions(row['scene'])
    node = which('node')
    if not node:
        raise ValueError('CONSTRUCTOR_EXPORT_FAILED')
    payload = {
        'name': row['project_name'], 'scene': row['scene'], 'materials': materials,
        'exportedAt': row['submitted_at'].isoformat(timespec='milliseconds').replace('+00:00', 'Z'),
        'lightingQuotes': lighting_for_scene(row['scene']),
        'legacyModuleOrder': legacy_module_order,
        'editableB3d': editable_b3d,
    }
    run = subprocess.run([node, str(ROOT / 'constructor_native.mjs')],
                         input=json.dumps(payload, ensure_ascii=False, default=str).encode(),
                         env=_renderer_env(),
                         capture_output=True, timeout=20, check=False)
    if run.returncode and run.stderr.startswith('Проверка фурнитуры'.encode()):
        raise ValueError(run.stderr.decode('utf-8',errors='replace')[:500])
    if run.returncode or not 0 < len(run.stdout) <= MAX_DOCUMENT_BYTES:
        raise ValueError('CONSTRUCTOR_EXPORT_FAILED')
    document = json.loads(run.stdout)
    if not re.fullmatch(r'martin-forest-bazis-native-v\d+', document.get('format', '')) or not document.get('items'):
        raise ValueError('CONSTRUCTOR_EXPORT_FAILED')
    return run.stdout


def document_name(order_id, title):
    name = ''.join(c if c.isalnum() or c in '-_' else '_' for c in title).strip('_')[:60]
    number = ''.join(c for c in order_id if c.isalnum())[:10]
    return f'{number}_{name or "Martin_Forest"}.mf-bazis.json'
