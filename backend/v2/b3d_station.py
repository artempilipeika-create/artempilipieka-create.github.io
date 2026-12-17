"""Private B3D handoff. Only a paired workstation can process a browser request.

The native application runs on the owner's PC. No subprocess, path or URL
from the request is used here. The station cannot download finished files.
"""
import base64
import hashlib
import hmac
import json
import os
import re
import shutil
import threading
import time
from contextlib import contextmanager
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import FileResponse

from .constructor_access import can_export
from .db import transaction
from .security import identity

SHA = re.compile('[a-f0-9]{64}')
KEY = re.compile('[a-f0-9]{32}')
CHUNK = 3 * 1024**2
MAX_FILE = 128 * 1024**2
LIFETIME = 72 * 3600
TIMEOUT = 15 * 60
LOCK = threading.Lock()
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


def browser(settings, request):
    with transaction(settings) as conn:
        user = identity(conn, request)
        require(owner_enabled(user) and can_export(conn, user), 403)
        return str(user['user_id'])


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
            for ext in ('.part', '.input', '.b3d', '.json'):
                path(root, entry.stem, ext).unlink(missing_ok=True)
        elif job['state'] in STAGES and job['created'] + TIMEOUT <= now:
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
    return {k: v for k, v in job.items() if k not in ('digest', 'expected', 'sample')}


def new_job(root, name, sha, count, sample=False):
    current = jobs(root)
    if sample:
        previous = next((j for j in current if j['sample'] and j['state'] in STAGES | {'ready'}), None)
        if previous:
            require(previous['digest'] == sha, 409)
            return previous
    require(len([j for j in current if j['state'] in STAGES]) < 2, 429)
    require(len(current) < 30 and sum(j['state'] == 'ready' for j in current) < 10, 429)
    require(shutil.disk_usage(root).free > MAX_FILE * 2 + 100_000_000, 507)
    now = int(time.time())
    return {'id': uuid4().hex, 'name': name, 'digest': sha, 'created': now,
            'expires': now + LIFETIME, 'state': 'queued', 'expected': count, 'sample': sample}


def fail(root, job, reason):
    for suffix in ('.input', '.part'):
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
    try:
        raw = json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(',', ':')).encode()
    except (ValueError, RecursionError):
        require(False)
    require(0 < len(raw) <= 24_000_000, 413)
    return raw


def hash_file(source):
    with source.open('rb') as handle:
        return hashlib.file_digest(handle, 'sha256').hexdigest()


def accept(root, job, data):
    require(job['state'] in STAGES and job['digest'] == data.get('digest'), 409)
    key = job['id']
    part = path(root, key, '.part')
    size, offset, sha = data.get('bytes'), data.get('offset'), data.get('hash')
    require(type(size) is int and 2048 < size <= MAX_FILE and type(offset) is int
            and 0 <= offset < size and isinstance(sha, str) and SHA.fullmatch(sha))
    stats = {k: data.get(k) for k in COUNTERS}
    require(all(type(v) is int and 0 <= v < 10_000_000 for v in stats.values())
            and stats['loaded'] == job['expected'] and stats['panels'] and stats['fragments'])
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
        job.update(state='ready', expires=int(time.time()) + LIFETIME)
    save(root, job)
    return {'state': job['state'], 'offset': offset + len(block), 'hash': sha}


def router(settings):
    api = APIRouter(prefix='/api/v2/b3d')

    @api.get('/jobs')
    def history(request: Request):
        uid = browser(settings, request)
        with locked(settings, uid) as root:
            pulse = root / 'pulse'
            status = read(pulse) if pulse.exists() and time.time() - pulse.stat().st_mtime < 45 else 'off'
            return {'station': status, 'jobs': [public(j) for j in jobs(root)]}

    @api.post('/jobs', status_code=202)
    async def create(request: Request):
        uid = browser(settings, request)
        data = await body(request, 24_000_000)
        raw = project(data)
        name = str(data.get('project_name') or 'Мебель')[:100]
        with locked(settings, uid) as root:
            job = new_job(root, name, digest(raw), len(data['items']))
            key = job['id']
            write(path(root, key, '.input'), raw)
            save(root, job)
            return public(job)

    @api.get('/jobs/{key}/file')
    def download(key: str, request: Request):
        uid = browser(settings, request)
        with locked(settings, uid) as root:
            job = find(root, key)
            require(job['state'] == 'ready', 409)
            file = path(root, key, '.b3d')
            require(file.is_file() and not file.is_symlink() and file.stat().st_size == job['bytes']
                    and hash_file(file) == job['hash'], 409)
            name = 'Martin-Forest-25' if job['sample'] else re.sub(r'[^\w .-]', '', job['name']).strip(' .')[:70]
            if not job['sample']:
                name = 'MF-' + (name or 'project') + '-' + key[:8]
            return FileResponse(file, filename=name + '.b3d', media_type='application/octet-stream',
                                headers={'Cache-Control': 'private, no-store', 'X-B3D-SHA256': job['hash']})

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
            active = [j for j in jobs(root) if j['state'] in STAGES]
            if not active:
                return {'job': None}
            job = active[-1]
            if job['id'] == data.get('id'):
                state = data.get('state')
                if state == 'failed':
                    fail(root, job, 'verification')
                    return {'job': None}
                if state in STAGES and job['state'] != state:
                    job.update(state=state)
                    save(root, job)
            return {'job': job}

    @api.post('/worker/{key}/project')
    def source(key: str, request: Request):
        machine(request)
        with locked(settings) as root:
            job = find(root, key)
            require(not job['sample'] and job['state'] in STAGES, 409)
            return FileResponse(path(root, key, '.input'), media_type='application/json')

    @api.post('/worker/{key}/part')
    async def upload(key: str, request: Request):
        machine(request)
        data = await body(request, CHUNK * 4 // 3 + 2048)
        with locked(settings) as root:
            return accept(root, find(root, key), data)

    return api
