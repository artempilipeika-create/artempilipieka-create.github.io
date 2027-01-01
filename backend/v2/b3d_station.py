"""Private B3D handoff. Only a paired workstation can process a browser request.

The native application runs on the owner's PC. No subprocess, path or URL
from the request is used here. The station cannot download finished files.
"""
import asyncio
import base64
import hashlib
import hmac
import json
import os
import re
import shutil
import threading
import time
import logging
from datetime import datetime, timezone
from urllib.parse import quote
from contextlib import contextmanager
from pathlib import Path
from uuid import UUID, uuid4

from fastapi import APIRouter, BackgroundTasks, HTTPException, Request
from fastapi.responses import FileResponse, Response

from . import b3d_archive, catalogue
from .constructor_access import B3D_DOWNLOAD, can_download_b3d, can_export
from .db import transaction
from .security import identity

SHA = re.compile('[a-f0-9]{64}')
KEY = re.compile('[a-f0-9]{32}')
CHUNK = 3 * 1024**2
MAX_FILE = 128 * 1024**2
LIFETIME = 72 * 3600
TIMEOUT = 15 * 60
LOCK = threading.Lock()
RENDER = threading.BoundedSemaphore(2)
REVIEW = threading.BoundedSemaphore(1)
COUNTERS = ('loaded', 'fragments', 'panels', 'hardware', 'holes', 'edges', 'cuts', 'notes')
STAGES = {'queued', 'checking', 'building', 'saving', 'reopening', 'uploading'}


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def require(condition, status=400):
    if not condition:
        raise HTTPException(status, detail={'code': 'B3D_UNAVAILABLE'})


def configuration():
    return (os.getenv('MF_B3D_OWNER_SHA256', ''), os.getenv('MF_B3D_STATION_SHA256', ''))


def owner_enabled(user):
    owner, station = configuration()
    return bool(SHA.fullmatch(owner) and SHA.fullmatch(station)
                and user['account_status'] == 'active' and user['roles'] == {'admin'}
                and hmac.compare_digest(owner, digest(user['email'].strip().lower().encode())))


def shared():
    return os.getenv('MF_B3D_USERS') == 'station' and all(SHA.fullmatch(v) for v in configuration())


def user_scope(uid):
    return digest(('mf-b3d-user/' + str(uid)).encode())


def permitted_scopes(settings, scopes):
    """Recheck queued work before it leaves the site. No account IDs in the spool."""
    return set(permitted_members(settings, scopes))


def permitted_members(settings, scopes):
    if not scopes or not shared():
        return {}
    permitted = {}
    with transaction(settings) as conn:
        rows = conn.execute("""SELECT u.user_id,u.account_status,u.email_verified_at,array_agg(r.role) AS roles
            FROM mf_users u JOIN mf_user_roles r USING(user_id)
            WHERE u.archived_at IS NULL AND u.account_status='active'
            AND EXISTS (SELECT 1 FROM mf_permission_grants g WHERE g.user_id=u.user_id
                AND g.permission=%s AND g.scope_type='own' AND g.revoked_at IS NULL
                AND (g.expires_at IS NULL OR g.expires_at>statement_timestamp()))
            GROUP BY u.user_id""", (B3D_DOWNLOAD,))
        for row in rows:
            scope = user_scope(row['user_id'])
            if scope in scopes and can_download_b3d(conn, dict(row, roles=set(row['roles']))):
                permitted[scope] = row['user_id']
    return permitted


def browser(settings, request):
    with transaction(settings) as conn:
        user = identity(conn, request)
        uid = str(user['user_id'])
        if owner_enabled(user) and can_export(conn, user):
            return uid, ''
        require(shared() and can_download_b3d(conn, user), 403)
        return None, user_scope(uid)


def scene_document(settings, request, scope, data):
    """Public users supply a typed scene. Only site code chooses native operations."""
    from .three_d_api import Create, normalized_project_scene
    from .constructor_document import materials_for_scene, render_document
    require(set(data) <= {'name', 'scene', 'project_id'}, 400)
    try:
        body = Create.model_validate({'name': data.get('name'), 'scene': data.get('scene')})
        pid = UUID(str(data['project_id'])) if data.get('project_id') else None
        scene = normalized_project_scene(body.scene.model_dump(mode='json'))
    except (ValueError, KeyError, TypeError):
        require(False, 422)
    require(RENDER.acquire(blocking=False), 429)
    try:
        with transaction(settings) as conn:
            user = identity(conn, request)
            require(shared() and can_download_b3d(conn, user) and scope == user_scope(user['user_id']), 403)
            if pid:
                require(conn.execute('''SELECT 1 FROM mf_3d_projects
                        WHERE project_id=%s AND owner_user_id=%s AND archived_at IS NULL''',
                                     (pid, user['user_id'])).fetchone(), 404)
            materials = materials_for_scene(conn, scene, catalogue.active(conn), editable_b3d=True)
        row = dict(project_name=body.name, scene=scene, submitted_at=datetime.now(timezone.utc))
        return json.loads(render_document(row, materials, editable_b3d=True))
    except (ValueError, TypeError, KeyError):
        require(False, 422)
    finally:
        RENDER.release()


def machine(request):
    owner, station = configuration()
    auth = request.headers.get('authorization', '')
    require(SHA.fullmatch(owner) and SHA.fullmatch(station)
            and not request.headers.get('cookie') and not request.headers.get('sec-fetch-site')
            and re.fullmatch(r'Bearer [a-zA-Z0-9_-]{48}', auth)
            and hmac.compare_digest(digest(auth[7:].encode()), station), 403)


def paired_user(settings):
    # The initial local example must belong to exactly one existing, eligible account.
    with transaction(settings) as conn:
        rows = conn.execute("""SELECT u.user_id,u.email,u.account_status,
            array_agg(r.role) AS roles FROM mf_users u JOIN mf_user_roles r USING(user_id)
            WHERE u.archived_at IS NULL AND u.account_status='active'
            GROUP BY u.user_id,u.email,u.account_status HAVING bool_or(r.role='admin')""")
        users = [dict(row, roles=set(row['roles'])) for row in rows]
        matches = [u for u in users if owner_enabled(u) and can_export(conn, u)]
        require(len(matches) == 1, 409)
        return str(matches[0]['user_id'])


def write(target, data):
    tmp = target.with_suffix('.tmp')
    try:
        tmp.write_bytes(data if isinstance(data, bytes) else json.dumps(data, ensure_ascii=False).encode())
        os.replace(tmp, target)
    finally:
        tmp.unlink(missing_ok=True)


def read(path):
    return json.loads(path.read_bytes())


def save(root, job):
    write(root / (job['id'] + '.json'), job)


def path(root, key, suffix):
    require(KEY.fullmatch(key), 404)
    return root / (key + suffix)


def cleanup(root):
    now = time.time()
    for entry in root.glob('*.json'):
        if not KEY.fullmatch(entry.stem):
            continue
        job = read(entry)
        if job['expires'] <= now:
            if job['state'] in STAGES and ('queued_offline' in job or job.get('notification')):
                # Discard the input at the deadline. Keep the failed receipt for
                # the notification and a link back to its explanation.
                job['expires'] = int(now) + 86400
                fail(root, job, 'queue_expired' if not job.get('started') else 'expired')
                continue
            if job.get('archived') or job.get('archiving'):
                # Retry the private object deletion outside the queue lock.
                write(path(root, entry.stem, '.expired'), {'id': entry.stem})
            for ext in ('.part', '.input', '.b3d', '.json', '.review'):
                path(root, entry.stem, ext).unlink(missing_ok=True)
        elif job['state'] in STAGES and (job.get('started') or job['created']) + TIMEOUT <= now and (
                job.get('started') or not job.get('editable')):
            fail(root, job, 'expired')


@contextmanager
def locked(settings, uid=None):
    base = settings.storage_root.resolve()
    root = base / 'b3d-private-v1' / configuration()[0]
    require(root.resolve() == root and not {'public', 'static'} & set(root.parts), 503)
    root.mkdir(mode=0o700, parents=True, exist_ok=True)
    with LOCK, (root / '.lock').open('ab') as lock:
        if os.name == 'posix':
            import fcntl
            fcntl.flock(lock, fcntl.LOCK_EX)
        binding = root / 'owner'
        if uid is not None:
            if not binding.exists():
                write(binding, uid)
            require(read(binding) == uid, 403)
        cleanup(root)
        yield root


def jobs(root):
    return sorted((read(f) for f in root.glob('*.json') if KEY.fullmatch(f.stem)),
                  key=lambda j: j['created'], reverse=True)


def find(root, key):
    f = path(root, key, '.json')
    require(f.is_file(), 404)
    return read(f)


def public(job):
    return {k: v for k, v in job.items() if k in (
        'name', 'id', 'created', 'expires', 'state', 'stats', 'hash', 'bytes', 'reason',
        'warnings', 'partial', 'version', 'sample', 'queued_offline', 'audit')}


def station_status(root, scope):
    """Use exactly the same server-side heartbeat for the dialog and for admission."""
    pulse = root / 'pulse'
    if scope and not (root / 'direct').exists():
        return 'off'
    if not pulse.exists() or time.time() - pulse.stat().st_mtime >= 45:
        return 'off'
    return read(pulse)


def new_job(root, name, sha, count, sample=False, scope=''):
    all_jobs = jobs(root)
    current = [j for j in all_jobs if j.get('scope', '') == scope]
    if sample:
        previous = next((j for j in current if j['sample'] and j['state'] in STAGES | {'ready'}), None)
        if previous:
            require(previous['digest'] == sha, 409)
            return previous
    require(len([j for j in current if j['state'] in STAGES]) < 2, 429)
    require(len(current) < 30 and sum(j['state'] == 'ready' for j in current) < 10, 429)
    require(len(all_jobs) < 2000 and sum(j['state'] in STAGES for j in all_jobs) < 80, 429)
    require(shutil.disk_usage(root).free > MAX_FILE * 2 + 100_000_000, 507)
    now = int(time.time())
    return {'id': uuid4().hex, 'name': name, 'digest': sha, 'created': now,
            'expires': now + LIFETIME, 'state': 'queued', 'expected': count, 'sample': sample,
            'scope': scope, 'version': 2025}


def fail(root, job, reason):
    for suffix in ('.input', '.part', '.review'):
        path(root, job['id'], suffix).unlink(missing_ok=True)
    job.update(state='failed', reason=reason)
    save(root, job)


async def body(request, limit):
    data = bytearray()
    async for chunk in request.stream():
        require(len(data) + len(chunk) <= limit, 413)
        data.extend(chunk)
    try:
        obj = json.loads(data)
        require(isinstance(obj, dict))
        return obj
    except (ValueError, RecursionError):
        require(False)


def project(data):
    require(re.fullmatch(r'martin-forest-bazis-native-v[1-9]\d*', str(data.get('format'))))
    require(not any(data.get(k) for k in ('assembly_delivery', 'production_release', 'skipped_non_bazis')))
    items = data.get('items')
    require(isinstance(items, list) and 1 <= len(items) <= 2400)
    for it in items:
        require(isinstance(it, dict) and isinstance(it.get('source_file'), str)
                and re.fullmatch(r'[^\x00-\x1f\\/:*?"<>|]{1,240}\.fr3d', it['source_file'], re.I)
                and SHA.fullmatch(str(it.get('source_sha256'))))
        blank = it.get('blank')
        if isinstance(blank, dict) and ('openings' in blank or blank.get('schema') == 3):
            require(blank.get('schema') == 3 and blank.get('openings_confirmed') is True
                    and isinstance(blank.get('openings'), list) and 1 <= len(blank['openings']) <= 16
                    and data.get('minimum_importer') == '9.9.104', 422)
    try:
        raw = json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(',', ':')).encode()
    except (ValueError, RecursionError):
        require(False)
    require(0 < len(raw) <= 24_000_000, 413)
    return raw


def hash_file(source):
    with source.open('rb') as handle:
        return hashlib.file_digest(handle, 'sha256').hexdigest()


def archive_tick(settings):
    """Keep local results readable until their private upload is confirmed."""
    if not b3d_archive.configured() or not all(SHA.fullmatch(v) for v in configuration()):
        return
    with locked(settings) as root:
        expired = [f for f in root.glob('*.expired') if KEY.fullmatch(f.stem)]
        waiting = [j for j in jobs(root) if j['state'] == 'ready' and not j.get('archived')]
        job = waiting[-1] if waiting else None
        if job:
            job['archiving'] = True
            save(root, job)
    for marker in expired:
        b3d_archive.remove({'id': marker.stem})
        marker.unlink(missing_ok=True)
    if not job:
        return
    file = path(root, job['id'], '.b3d')
    require(file.is_file() and not file.is_symlink() and hash_file(file) == job['hash'], 409)
    b3d_archive.store(job, file)
    with locked(settings) as root:
        if not path(root, job['id'], '.json').exists():
            return
        latest = find(root, job['id'])
        if latest['state'] == 'ready' and latest['hash'] == job['hash']:
            latest.update(archived=True, archiving=False)
            save(root, latest)
            file.unlink(missing_ok=True)


async def maintain(settings):
    while True:
        try:
            await asyncio.to_thread(archive_tick, settings)
        except Exception as exc:
            logging.getLogger(__name__).warning('Private B3D storage retry (%s)', type(exc).__name__)
        await asyncio.sleep(25)


def warnings(messages):
    require(isinstance(messages, list))
    return list(dict.fromkeys(' '.join(t.split())[:200] for t in messages[:60] if isinstance(t, str) and t.strip()))


def editable_input(data):
    """Missing native objects are explicitly reported. Never relax path or source checks."""
    notes = warnings(data.pop('b3d_warnings', []))
    skipped = data.pop('skipped_non_bazis', [])
    require(isinstance(skipped, list) and isinstance(data.get('items'), list))
    for obj in skipped:
        require(isinstance(obj, dict))
        notes.append('Нет фрагмента для «' + str(obj.get('name') or 'модуль')[:140] + '».')
    kept = []
    for item in data['items']:
        require(isinstance(item, dict))
        if not item.get('source_file') or not item.get('source_sha256'):
            blank = item.get('blank')
            require(not isinstance(blank, dict) or ('openings' not in blank and blank.get('schema') != 3), 422)
            notes.append('Без исходного фрагмента — ' + str(item.get('name') or 'деталь')[:140])
        else:
            kept.append(item)
    require(kept, 422)
    data.update(skipped_non_bazis=[], items=kept)
    return warnings(notes)


def prepared_job(settings, request, scope, data):
    from . import wardrobe_model_audit as audit
    from .three_d_api import Scene, normalized_project_scene

    reference = None
    if scope:
        scene = data.get('scene')
        data = scene_document(settings, request, scope, data)
        require(data.get('editable_b3d') is True, 422)
    else:
        scene = data.pop('inspection_scene', None)
    if scene is not None and data.get('editable_b3d') is True:
        try:
            checked = normalized_project_scene(Scene.model_validate(scene).model_dump(mode='json'))
            reference = audit.snapshot(checked, data)
        except (ValueError, KeyError, TypeError):
            reference = {'unavailable': True}
    if reference is None and data.get('wardrobe_ids'):
        reference = {'unavailable': True}
    return data, reference


def finish_review(settings, key, sha):
    # Parse outside the queue lock. A corrupt or older BZ85 must never take down the transfer.
    from .wardrobe_model_audit import inspect
    with locked(settings) as root:
        job = find(root, key)
        if job.get('state') != 'ready' or job.get('hash') != sha or not job.get('audit'):
            return
        reference = path(root, key, '.review')
        file = path(root, key, '.b3d')
    try:
        report = inspect(file.read_bytes(), read(reference))
    except Exception:
        report = inspect(b'', None)
    with locked(settings) as root:
        job = find(root, key)
        if job.get('state') == 'ready' and job.get('hash') == sha:
            job['audit'] = report
            save(root, job)
            reference.unlink(missing_ok=True)


async def compare_body(request):
    # One length-prefixed UTF-8 snapshot and one binary BZ85 file. No filenames or storage.
    limit, file_limit = 24_000_000, 96 * 1024**2
    raw = bytearray()
    async for chunk in request.stream():
        require(len(raw)+len(chunk) <= limit + file_limit + 4, 413)
        raw.extend(chunk)
    length = int.from_bytes(raw[:4], 'big')
    require(0 < length <= limit and 0 < len(raw)-length-4 <= file_limit, 413)
    try:
        payload = json.loads(raw[4:4+length])
        require(isinstance(payload, dict) and raw[4+length:8+length] == b'BZ85')
        del raw[:4+length]
        return payload, raw
    except (ValueError, RecursionError):
        require(False)


def compare_upload(settings, request, scope, data, model):
    from .wardrobe_model_audit import inspect
    document, reference = prepared_job(settings, request, scope, data)
    require(reference and document.get('editable_b3d') is True, 422)
    notes = editable_input(document)
    if notes and reference.get('panels'):
        reference['warnings'].extend(notes)
    project(document)
    return inspect(model, reference)


def studio_document(data):
    return _design_document(data, wing=False)


def _design_document(data, *, wing):
    """Build a bounded Studio design on the server. No client-supplied native operations."""
    import subprocess
    from .constructor_document import _renderer_env

    key = 'wingline' if wing else 'studio'
    require(set(data) == {key} and isinstance(data[key], dict), 422)
    try:
        raw = json.dumps(data[key], ensure_ascii=False, allow_nan=False, separators=(',', ':')).encode()
    except (ValueError, RecursionError):
        require(False, 422)
    require(0 < len(raw) <= 16_384, 413)
    node = shutil.which('node')
    require(node, 503)
    require(RENDER.acquire(blocking=False), 429)
    try:
        entry = Path(__file__).with_name('wingline_native.mjs' if wing else 'studio_native.mjs')
        run = subprocess.run([node, str(entry)], input=raw, env=_renderer_env(),
                             capture_output=True, timeout=15, check=False)
        require(not run.returncode and 0 < len(run.stdout) <= 2_000_000, 422)
        model = json.loads(run.stdout)
        if wing:
            require('editable_b3d' not in model and model.get('wingline_l') == data[key]
                    and model.get('minimum_importer') == '9.9.117', 422)
        else:
            require(model.get('editable_b3d') is True, 422)
        project(model)
        return model
    except (OSError, subprocess.TimeoutExpired, ValueError):
        require(False, 503)
    finally:
        RENDER.release()


def enqueue(settings, request, uid, scope, data):
    studio = 'studio' in data
    if studio or 'wingline' in data:
        # Same per-user grants, worker and spool limits as the constructor.
        if scope:
            require(scope in permitted_scopes(settings, {scope}), 403)
        data, reference = _design_document(data, wing=not studio), None
    else:
        data, reference = prepared_job(settings, request, scope, data)
    editable = data.get('editable_b3d') is True
    notes = editable_input(data) if editable else []
    raw = project(data)
    name = str(data.get('project_name') or 'Мебель')[:100]
    key = {k: v for k, v in data.items() if k != 'exported_at'}
    if reference:
        key['inspection_191'] = reference
    fingerprint = digest(json.dumps([key, notes], sort_keys=True, ensure_ascii=False).encode())
    with locked(settings, uid) as root:
        if editable:
            for existing in jobs(root):
                if (existing.get('scope', '') == scope and existing.get('fingerprint') == fingerprint
                        and (existing['state'] in STAGES or existing['state'] == 'ready' and not existing.get('partial'))):
                    return public(existing)
        job = new_job(root, name, digest(raw), len(data['items']), scope=scope)
        job.update(editable=editable, warnings=notes, partial=bool(notes), fingerprint=fingerprint,
                   submitted=time.time_ns(), queued_offline=station_status(root, scope) == 'off')
        # Provenance is set only for server-rendered Studio items, never native uploads.
        if studio and all(i.get('cabinet_block', {}).get('id') == 'studio-slide-1' for i in data['items']):
            job['studio_block'] = 'studio-slide-1'
        # A busy station is online. Bind the choice to the original request,
        # even if the machine changes state before the next mail worker tick.
        if job['queued_offline']:
            job.update(queue_notification={'status': 'pending'}, notification={'status': 'pending'})
        if reference:
            write(path(root, job['id'], '.review'), reference)
            job['audit'] = {'status': 'pending'}
        write(path(root, job['id'], '.input'), raw)
        save(root, job)
        return public(job)


# Exact advisories from studio_native.mjs that the verified R03 assembly supersedes.
COUPE_PREVIEW_NOTES = frozenset({
    'Эскиз для редактирования. Без присадки, крепежа, петель и направляющих ящиков. Перед изготовлением проверьте материалы и кромки.',
    'Без фрагмента БАЗИС «Штанга» (3 шт.).',
    'Без фрагмента БАЗИС «Вертикальный профиль» (6 шт.).',
    'Без фрагмента БАЗИС «Горизонтальный профиль» (6 шт.).',
    'Двери купе закрыты. Направляющие показаны по габаритам профиля. Ролики и механизмы не установлены.',
})


def accept(root, job, data):
    require(job['state'] in STAGES and job['digest'] == data.get('digest'), 409)
    key = job['id']
    part = path(root, key, '.part')
    size, offset, sha = data.get('bytes'), data.get('offset'), data.get('hash')
    require(type(size) is int and 2048 < size <= MAX_FILE and type(offset) is int
            and 0 <= offset < size and isinstance(sha, str) and SHA.fullmatch(sha))
    stats = {k: data.get(k) for k in COUNTERS}
    require(all(type(v) is int and 0 <= v < 10_000_000 for v in stats.values()) and stats['fragments'])
    extra = warnings(data.get('warnings', []))
    if job.get('editable'):
        require(0 < stats['loaded'] <= job['expected'])
        if stats['loaded'] != job['expected']:
            extra.insert(0, f"Перенесено {stats['loaded']} из {job['expected']} элементов.")
        if offset == 0:
            job['warnings'] = warnings(extra + job.get('warnings', []))
            job['partial'] = bool(job['warnings'])
    else:
        require(stats['loaded'] == job['expected'] and stats['panels'] and not extra)
    try:
        block = base64.b64decode(data.get('data', ''), validate=True)
    except (ValueError, TypeError):
        require(False)
    require(len(block) == min(CHUNK, size - offset))
    if offset == 0:
        require(block.startswith(b'BZ85'))
    else:
        require(part.exists() and part.stat().st_size == offset and job.get('hash') == sha
                and job.get('bytes') == size and job.get('stats') == stats, 409)
    with part.open('ab' if offset else 'wb') as f:
        f.write(block)
    job.update(state='uploading', hash=sha, bytes=size, stats=stats)
    if offset + len(block) == size:
        if hash_file(part) != sha:
            part.unlink()
            require(False, 409)
        os.replace(part, path(root, key, '.b3d'))
        path(root, key, '.input').unlink(missing_ok=True)
        # The paired worker repeats its notes on each chunk. Only reconcile a
        # complete, verified file. Keep all other notes, including drawer access.
        if (job.get('editable') and job.get('studio_block') == 'studio-slide-1'
                and stats['loaded'] == job['expected'] == 46 and stats['panels'] == 47
                and any(t.startswith('Купе R03 · Modus MS 161') and t in job['warnings'] for t in extra)):
            job['warnings'] = [t for t in job['warnings'] if t not in COUPE_PREVIEW_NOTES]
            job['partial'] = True
        job.update(state='ready', expires=int(time.time()) + LIFETIME)
    save(root, job)
    return {'state': job['state'], 'offset': offset + len(block), 'hash': sha}


def router(settings):
    api = APIRouter(prefix='/api/v2/b3d')

    @api.get('/jobs')
    def history(request: Request):
        uid, scope = browser(settings, request)
        with locked(settings, uid) as root:
            status = station_status(root, scope)
            return {'station': status, 'jobs': [public(j) for j in jobs(root) if j.get('scope', '') == scope]}

    @api.post('/jobs', status_code=202)
    async def create(request: Request):
        uid, scope = browser(settings, request)
        data = await body(request, 24_000_000)
        return await asyncio.to_thread(enqueue, settings, request, uid, scope, data)

    @api.post('/studio-import')
    async def download_studio_import(request: Request):
        # The editable JSON is restricted to native export account holders.
        with transaction(settings) as conn:
            require(can_export(conn, identity(conn, request)), 403)
        data = await body(request, 16_384)
        model = await asyncio.to_thread(studio_document, data)
        return Response(json.dumps(model, ensure_ascii=False).encode(), media_type='application/json',
                        headers={'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'})

    @api.post('/inspect')
    async def compare(request: Request):
        _, scope = browser(settings, request)
        require(REVIEW.acquire(blocking=False), 429)
        try:
            data, model = await compare_body(request)
            return await asyncio.to_thread(compare_upload, settings, request, scope, data, model)
        finally:
            REVIEW.release()

    @api.get('/jobs/{key}/file')
    def download(key: str, request: Request):
        uid, scope = browser(settings, request)
        with locked(settings, uid) as root:
            job = find(root, key)
            require(job.get('scope', '') == scope, 404)
            require(job['state'] == 'ready', 409)
            file = path(root, key, '.b3d')
            name = 'Martin-Forest-25' if job['sample'] else re.sub(r'[^\w .-]', '', job['name']).strip(' .')[:70]
            if not job['sample']:
                name = 'MF-' + (name or 'project') + '-' + key[:8]
            if job.get('partial'):
                name += '-partial'
            if not job.get('archived'):
                require(file.is_file() and not file.is_symlink() and file.stat().st_size == job['bytes'], 409)
                raw = file.read_bytes()
        if job.get('archived'):
            try:
                raw = b3d_archive.download(job)
            except Exception:
                require(False, 503)
        require(len(raw) == job['bytes'] and digest(raw) == job['hash'], 409)
        return Response(raw, media_type='application/octet-stream', headers={
            'Cache-Control': 'private, no-store', 'X-B3D-SHA256': job['hash'],
            'Content-Disposition': "attachment; filename*=UTF-8''" + quote(name + '.b3d')})

    @api.post('/worker/sample')
    async def sample(request: Request):
        machine(request)
        data = await body(request, 256)
        require(SHA.fullmatch(str(data.get('digest'))) and data.get('loaded') == 276)
        uid = paired_user(settings)
        with locked(settings, uid) as root:
            job = new_job(root, 'Кухня №25', data['digest'], 276, sample=True)
            save(root, job)
            return job

    @api.post('/worker/next')
    async def next_job(request: Request):
        machine(request)
        data = await body(request, 512)
        status = data.get('station')
        require(status in ('waiting', 'busy', 'off'))
        with locked(settings) as root:
            pulse = root / 'pulse'
            if not pulse.exists() or pulse.stat().st_mtime < time.time() - 12 or read(pulse) != status:
                write(pulse, status)
            direct = data.get('reader') == 4
            ready = root / 'direct'
            if direct and not ready.exists():
                write(ready, True)
            if not direct:
                ready.unlink(missing_ok=True)
            active = [j for j in jobs(root) if j['state'] in STAGES
                      and (not j.get('scope') or (shared() and direct))]
            # Never send queued input to a workstation after a revocation. A build
            # already in progress may finish but remains private behind browser().
            pending = {j['scope'] for j in active if j.get('scope') and j['state'] == 'queued'}
            if pending:
                allowed = permitted_scopes(settings, pending) if status != 'off' else set()
                active = [j for j in active if not j.get('scope') or j['state'] != 'queued' or j['scope'] in allowed]
            if not active:
                return {'job': None}
            job = min(active, key=lambda j: (not j.get('started'), j.get('submitted', j['created'] * 10**9)))
            if status == 'off' and not job.get('started') and job.get('editable'):
                return {'job': None}
            if status != 'off' and not job.get('started'):
                job['started'] = int(time.time())
                job['expires'] = max(job['expires'], job['started'] + TIMEOUT)
                save(root, job)
            if job['id'] == data.get('id'):
                state = data.get('state')
                if state == 'failed':
                    fail(root, job, 'verification')
                    return {'job': None}
                if state in STAGES and job['state'] != state:
                    job.update(state=state)
                    save(root, job)
            return {'job': {**{k: job[k] for k in ('id', 'sample', 'digest', 'expected', 'state')},
                            'temporary': bool(job.get('scope'))}}

    @api.post('/worker/{key}/project')
    def source(key: str, request: Request):
        machine(request)
        with locked(settings) as root:
            job = find(root, key)
            require(not job['sample'] and job['state'] in STAGES and (not job.get('scope') or shared()), 409)
            if job.get('scope'):
                require(job.get('started') and job['scope'] in permitted_scopes(settings, {job['scope']}), 409)
            return FileResponse(path(root, key, '.input'), media_type='application/json')

    @api.post('/worker/{key}/part')
    async def upload(key: str, request: Request, background_tasks: BackgroundTasks):
        machine(request)
        data = await body(request, CHUNK * 4 // 3 + 200_000)
        with locked(settings) as root:
            job = find(root, key)
            require(not job.get('scope') or shared(), 403)
            response = accept(root, job, data)
            if job['state'] == 'ready' and job.get('audit'):
                background_tasks.add_task(finish_review, settings, key, job['hash'])
            return response

    return api
