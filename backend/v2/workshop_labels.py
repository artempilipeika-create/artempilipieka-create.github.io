"""Checked B3D uploads and unguessable links to individual assembly views."""
import asyncio
import hashlib
import io
import json
from pathlib import Path
import re
import secrets
import struct
import threading
from urllib.parse import unquote
from uuid import UUID, uuid4
import zlib

from fastapi import APIRouter, HTTPException, Request, Response
from psycopg.types.json import Jsonb
from pydantic import BaseModel, ConfigDict, Field
import segno

from . import b3d_archive, label_model
from .b3d_station import owner_enabled
from .cabinet_ui import CSP
from .constructor_access import can_export
from .db import transaction
from .security import digest, error, identity, rate_limit
from .storage import VolumeStore

UPLOAD = '/api/v2/birki'
LOCK = threading.BoundedSemaphore(1)
ASSETS = Path(__file__).with_name('cabinet_assets')
SUMMARY = '''release_id,name,sha256,source_bytes,created_at,published_at,revoked_at,
             jsonb_array_length(parts) AS count'''


def owner(conn, request):
    user = identity(conn, request)
    if not owner_enabled(user) or not can_export(conn, user):
        error(403,'LABEL_OWNER_ONLY')
    return user['user_id']


def archive(settings, rid, data, checksum):
    if b3d_archive.configured():
        client, bucket = b3d_archive.storage()
        path = dict(Bucket=bucket, Key='workshop/v1/'+rid.hex+'.b3d')
        try:
            client.put_object(**path, Body=data, ContentLength=len(data),
                              ContentType='application/octet-stream', CacheControl='private, no-store',
                              Metadata={'sha256':checksum})
            b3d_archive.check({'bytes':len(data),'hash':checksum},client.head_object(**path))
        except Exception as exc:
            raise HTTPException(503,detail={'code':'LABEL_ARCHIVE'}) from exc
        return 's3'
    VolumeStore(settings.storage_root).put('objects/'+rid.hex[:2]+'/'+rid.hex,data)
    return 'volume'


def save(settings, request, uid, name, data):
    try:
        parts = label_model.parse(data)
    except (ValueError,TypeError,KeyError,AttributeError,IndexError,OverflowError,struct.error,zlib.error):
        error(422,'LABEL_BAD_MODEL')
    for p in parts:
        p['token'] = secrets.token_urlsafe(16)
    if len(json.dumps(parts,ensure_ascii=False,allow_nan=False).encode()) > 10*1024**2:
        error(413,'LABEL_TOO_LARGE')
    rid = uuid4()
    checksum = hashlib.sha256(data).hexdigest()
    with transaction(settings) as conn:
        if uid != owner(conn, request):
            error(403,'LABEL_OWNER_ONLY')
        store = archive(settings,rid,data,checksum)
        conn.execute('''INSERT INTO mf_label_releases(release_id,owner_id,name,sha256,source_bytes,store,parts)
                        VALUES(%s,%s,%s,%s,%s,%s,%s)''',(rid,uid,name,checksum,len(data),store,Jsonb(parts)))
        with conn.cursor() as cur:
            cur.executemany('INSERT INTO mf_label_links(digest,release_id,part_no) VALUES(%s,%s,%s)',
                            [(digest(p['token']),rid,p['no']) for p in parts])
    return {'release_id':str(rid),'count':len(parts)}


def public_view(parts, selected):
    """Only assembly geometry for this unit. Do not copy model names, material notes, paths or link tokens."""
    target = parts[selected-1]
    result = []
    units = {}
    for part in parts:
        if part['group'] != target['group']:
            continue
        row = {key:part[key] for key in ('dim','rings','kind','matrix','drawer')}
        row['unit'] = units.setdefault(part['unit'],len(units)+1)
        row['pos'] = part['pos'] if re.fullmatch(r'[МMЦСТ]?\d{1,6}(?:[ .-]\d{1,5})?',part['pos']) else ''
        if part['no'] == selected:
            row.update({key:part[key] for key in ('holes','edges','cuts','module','material','copy','count')})
            row['selected'] = True
        result.append(row)
    # Centre coordinates on this product, never publish its placement in an apartment.
    base = [r[3] for r in target['matrix']]
    for row in result:
        row['matrix'] = [r[:3]+[round(r[3]-offset,3)] for r,offset in zip(row['matrix'],base)]
    return {'parts':result}


class Scan(BaseModel):
    model_config = ConfigDict(extra='forbid')
    token: str = Field(pattern=r'^[A-Za-z0-9_-]{22}$',min_length=22,max_length=22)


def router(settings):
    api = APIRouter()

    @api.get('/birki')
    @api.get('/b')
    def page():
        return Response((ASSETS/'birki.html').read_bytes(),media_type='text/html',
                        headers={'Content-Security-Policy':CSP,'Permissions-Policy':'camera=(), microphone=()'})

    @api.get(UPLOAD)
    def listing(request:Request):
        with transaction(settings) as conn:
            uid = owner(conn,request)
            rows = conn.execute('SELECT '+SUMMARY+' FROM mf_label_releases WHERE owner_id=%s ORDER BY created_at DESC',
                                (uid,)).fetchall()
        return {'releases':rows}

    @api.post(UPLOAD,status_code=201)
    async def upload(request:Request):
        if request.headers.get('content-type','').split(';')[0] != 'application/octet-stream':
            error(415,'LABEL_BINARY')
        name = unquote(request.headers.get('x-mf-name','')).strip()
        if not 1 <= len(name) <= 120 or any(ord(c)<32 for c in name):
            error(422,'LABEL_NAME')
        def check_access():
            with transaction(settings) as conn:
                uid = owner(conn,request)
                rate_limit(conn,'label-upload:'+str(uid),maximum=80,seconds=3600)
                return uid
        uid = await asyncio.to_thread(check_access)
        if not LOCK.acquire(blocking=False):
            error(429,'LABEL_BUSY')
        try:
            data = bytearray()
            async for chunk in request.stream():
                if len(data)+len(chunk)>label_model.MAX_INPUT:
                    error(413,'LABEL_TOO_LARGE')
                data.extend(chunk)
                if len(data)>=4 and data[:4] != b'BZ85':
                    error(422,'LABEL_BAD_MODEL')
            return await asyncio.to_thread(save,settings,request,uid,name,bytes(data))
        finally:
            LOCK.release()

    @api.post(UPLOAD+'/scan')
    def scan(body:Scan):
        with transaction(settings) as conn:
            row = conn.execute('''SELECT r.parts,l.part_no FROM mf_label_links l
                     JOIN mf_label_releases r USING(release_id)
                     WHERE l.digest=%s AND r.published_at IS NOT NULL AND r.revoked_at IS NULL''',
                     (digest(body.token),)).fetchone()
        if not row:
            error(404,'LABEL_UNAVAILABLE')
        return public_view(row['parts'],row['part_no'])

    @api.get(UPLOAD+'/{rid}')
    def detail(rid:UUID,request:Request):
        with transaction(settings) as conn:
            uid = owner(conn,request)
            row = conn.execute('SELECT '+SUMMARY+',parts FROM mf_label_releases WHERE release_id=%s AND owner_id=%s',
                               (rid,uid)).fetchone()
        if not row:
            error(404,'LABEL_UNAVAILABLE')
        row['origin'] = request.app.state.policy.public_origin or request.app.state.policy.origin
        return row

    @api.post(UPLOAD+'/{rid}/publish')
    def publish(rid:UUID,request:Request):
        with transaction(settings) as conn:
            uid = owner(conn,request)
            row = conn.execute('''UPDATE mf_label_releases SET published_at=coalesce(published_at,now())
                WHERE release_id=%s AND owner_id=%s AND revoked_at IS NULL
                RETURNING published_at''',(rid,uid)).fetchone()
            if not row:
                error(404,'LABEL_UNAVAILABLE')
            return row

    @api.delete(UPLOAD+'/{rid}',status_code=204)
    def revoke(rid:UUID,request:Request):
        with transaction(settings) as conn:
            uid = owner(conn,request)
            if not conn.execute('''UPDATE mf_label_releases SET revoked_at=coalesce(revoked_at,now())
                 WHERE release_id=%s AND owner_id=%s RETURNING release_id''',(rid,uid)).fetchone():
                error(404,'LABEL_UNAVAILABLE')
            conn.execute('DELETE FROM mf_label_links WHERE release_id=%s',(rid,))

    @api.get(UPLOAD+'/{rid}/qr/{num}')
    def graphic(rid:UUID,num:int,request:Request):
        with transaction(settings) as conn:
            uid = owner(conn,request)
            if not 1 <= num <= label_model.MAX_PARTS:
                error(404,'LABEL_UNAVAILABLE')
            row = conn.execute('''SELECT parts->%s->>'token' AS token FROM mf_label_releases
                WHERE release_id=%s AND owner_id=%s AND revoked_at IS NULL AND published_at IS NOT NULL''',
                (num-1,rid,uid)).fetchone()
        if not row or not row['token']:
            error(404,'LABEL_UNAVAILABLE')
        origin = request.app.state.policy.public_origin or request.app.state.policy.origin
        qr = segno.make(origin+'/b#'+row['token'],error='m',micro=False)
        buf = io.BytesIO()
        qr.save(buf,kind='png',scale=10,border=4)
        return Response(buf.getvalue(),media_type='image/png')

    return api
