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

from . import b3d_archive, b3d_station, label_library, label_machining, label_model, label_scene
from . import label_hardware, label_marks, label_guide, label_sheets
from . import label_route, label_room, label_preflight
from . import label_folio, label_worklog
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
    library = None
    if data.startswith(label_library.MAGIC):
        data, library = label_library.extract(data,request.headers.get('x-mf-model',''))
    try:
        visuals = {}
        parts = label_model.parse(data,visual=visuals)
    except (ValueError,TypeError,KeyError,AttributeError,IndexError,OverflowError,struct.error,zlib.error):
        error(422,'LABEL_BAD_MODEL')
    for p in parts:
        p['token'] = secrets.token_urlsafe(16)
    if library is not None:
        # The BLN profile names its library using %Z (order). Only the extracted
        # B3D is archived. This metadata never enters the public assembly view.
        library.update(order=name, eligible=len(label_library.print_rows(parts)))
        parts[0]['library'] = library
    if len(json.dumps(parts,ensure_ascii=False,allow_nan=False).encode()) > 10*1024**2:
        error(413,'LABEL_TOO_LARGE')
    rid = uuid4()
    checksum = hashlib.sha256(data).hexdigest()
    with transaction(settings) as conn:
        if uid != owner(conn, request):
            error(403,'LABEL_OWNER_ONLY')
        label_preflight.inherit(conn,uid,parts,visuals)
        store = archive(settings,rid,data,checksum)
        conn.execute('''INSERT INTO mf_label_releases(release_id,owner_id,name,sha256,source_bytes,store,parts,view_extras)
                        VALUES(%s,%s,%s,%s,%s,%s,%s,%s)''',(rid,uid,name,checksum,len(data),store,Jsonb(parts),Jsonb(visuals)))
        with conn.cursor() as cur:
            cur.executemany('INSERT INTO mf_label_links(digest,release_id,part_no) VALUES(%s,%s,%s)',
                            [(digest(p['token']),rid,p['no']) for p in parts])
    return {'release_id':str(rid),'count':len(parts)}


def public_view(parts, selected, grain=(), machining=None, *, assembly=None, cuts=None):
    """Only assembly geometry for this unit. Do not copy model names, material notes, paths or link tokens."""
    target = parts[selected-1]
    result = []
    group = []
    units = {}
    for part in parts:
        if part['group'] != target['group']:
            continue
        group.append(part)
        row = {key:part[key] for key in ('dim','rings','kind','matrix','drawer')}
        row.update(kind=label_sheets.role(part),copy=part['copy'],count=part['count'],pick=part['no'])
        if label_marks.guide(part):
            row['guide']=True
        row['finish'] = label_scene.coating(part)
        row['grain'] = grain[part['no']-1] if part['no']<=len(grain) else 0
        if part.get('frame') and (part['no']==selected or not target.get('frame') and part['frame']['selected']==0):
            row['frame']=part['frame']
        row['unit'] = units.setdefault(part['unit'],len(units)+1)
        row['pos'] = part['pos'] if re.fullmatch(r'[МMЦСТЗ]?\d{1,6}(?:[ .-]\d{1,5})?',part['pos']) else ''
        if part['no'] == selected:
            row.update({key:part[key] for key in ('edges','module','material')})
            panel=label_marks.prepare(part)
            row.update(holes=panel['holes'],technical=panel['technical'])
            sources={}
            for item in (assembly or {}).get('items',()):
                for n,i in item['refs']:
                    if n==selected and i<len(part['holes']) and label_marks.centre(part['holes'][i]):
                        sources[tuple(part['holes'][i])]=item['name']
            row['marks']=[sources.get(tuple(h),'Разметка') if label_marks.centre(h) else '' for h in row['holes']]
            # A native trajectory may run on the rear edge even when the
            # groove is well inside the board. Draw the finished footprint.
            row['cuts']=[]
            if not row.get('guide') and (machining or label_machining.needed(part)):
                row['machining']=machining or [dict(kind='check')]
                for op in row['machining']:
                    if 'box' in op:
                        (x,u),(y,v),_=op['box']
                        row['cuts'].append([[x,y],[u,y],[u,v],[x,v],[x,y]])
            row['selected'] = True
        result.append(row)
    # Centre coordinates on this product, never publish its placement in an apartment.
    base = [r[3] for r in target['matrix']]
    from .label_compass import directions
    for row in result:
        if row.get('selected'):
            row['compass']=directions(group,target,row['grain'])
        row['matrix'] = [r[:3]+[round(r[3]-offset,3)] for r,offset in zip(row['matrix'],base)]
    return {'parts':result,'guide':label_guide.guide(group,selected,assembly or {},cuts or {})}


def instructions(parts,panel,grain,cuts,assemblies):
    group=parts[panel-1]['group']
    return public_view(parts,panel,grain or (),cuts.get(str(panel)),assembly=assemblies.get(group),cuts=cuts)


class Scan(BaseModel):
    model_config = ConfigDict(extra='forbid')
    token: str = Field(pattern=r'^[A-Za-z0-9_-]{22}$',min_length=22,max_length=22)


class CustomerView(BaseModel):
    model_config = ConfigDict(extra='forbid')
    token: str = Field(pattern=r'^[A-Za-z0-9_-]{32}$',min_length=32,max_length=32)


def archived_model(settings,row):
    rid=row['release_id'].hex
    label_model.check(16<row['source_bytes']<=label_model.MAX_INPUT)
    if row['store']=='s3':
        client,bucket=b3d_archive.storage()
        obj=client.get_object(Bucket=bucket,Key='workshop/v1/'+rid+'.b3d')
        try:
            b3d_archive.check({'bytes':row['source_bytes'],'hash':row['sha256']},obj)
            data=obj['Body'].read(row['source_bytes']+1)
        finally:
            obj['Body'].close()
    else:
        data=VolumeStore(settings.storage_root).read('objects/'+rid[:2]+'/'+rid)
    label_model.check(len(data)==row['source_bytes'] and hashlib.sha256(data).hexdigest()==row['sha256'])
    return data


def visual_data(settings, row, *, machining=False):
    """Recover old print runs from their own immutable archive, never the active order."""
    def complete(data):
        return data is not None and (not machining or
                (label_machining.CACHE in data and label_hardware.CACHE in data))
    if complete(row['view_extras']):
        return row['view_extras']
    if not LOCK.acquire(timeout=3):
        return row['view_extras'] or {}
    try:
        with transaction(settings) as conn:
            current=conn.execute('SELECT view_extras FROM mf_label_releases WHERE release_id=%s',
                                 (row['release_id'],)).fetchone()
            if current and complete(current['view_extras']):
                return current['view_extras']
        try:
            tree=label_model.Reader(archived_model(settings,row)).tree()
            result=label_scene.extras(tree,row['parts'])
        except Exception:
            # Geometry already stored with the release remains available even
            # during an object-store outage. Never cache an incomplete read.
            return row['view_extras'] or {}
        with transaction(settings) as conn:
            if current and current['view_extras'] is not None:
                # Preserve even caches upgraded concurrently by another worker.
                addition={k:result[k] for k in (label_machining.CACHE,label_hardware.CACHE)
                          if k not in current['view_extras']}
                conn.execute('''UPDATE mf_label_releases SET view_extras=%s::jsonb || view_extras
                                WHERE release_id=%s''',(Jsonb(addition),row['release_id']))
                return current['view_extras'] | addition
            conn.execute('UPDATE mf_label_releases SET view_extras=%s WHERE release_id=%s AND view_extras IS NULL',
                         (Jsonb(result),row['release_id']))
        return result
    finally:
        LOCK.release()


def view_record(settings, *, request=None, rid=None, qr=None, review=None, machining=False):
    fields='r.release_id,r.parts,r.store,r.source_bytes,r.sha256,r.view_extras'
    with transaction(settings) as conn:
        if qr is not None:
            row=conn.execute('SELECT '+fields+''',l.part_no FROM mf_label_links l
                    JOIN mf_label_releases r USING(release_id) WHERE l.digest=%s
                    AND r.published_at IS NOT NULL AND r.revoked_at IS NULL''',(digest(qr),)).fetchone()
        elif review is not None:
            row=conn.execute('SELECT '+fields+''' FROM mf_label_releases r
                    WHERE r.review_key=%s AND r.revoked_at IS NULL''',(review,)).fetchone()
        else:
            uid=owner(conn,request)
            row=conn.execute('SELECT '+fields+''' FROM mf_label_releases r
                    WHERE r.release_id=%s AND r.owner_id=%s''',(rid,uid)).fetchone()
    if not row:
        error(404,'LABEL_UNAVAILABLE')
    return row,visual_data(settings,row,machining=machining)


class LinkChoice(BaseModel):
    model_config=ConfigDict(extra='forbid')
    a:int=Field(gt=0)
    b:int=Field(gt=0)
    method:str=Field(max_length=32)
    reuse:bool=False


class RoomBase(BaseModel):
    model_config=ConfigDict(extra='forbid',allow_inf_nan=False)
    offsets:tuple[float,float,float]|None


class StationReceipt(BaseModel):
    model_config = ConfigDict(extra='forbid')
    installed: str = Field(default='',max_length=96,pattern=r'^[0-9a-f.:-]*$')


def current_print(conn,uid):
    # Keep only one active library per owner. A revoked release must never
    # silently fall back to an older version of the same order.
    return conn.execute("""SELECT release_id,revoked_at,parts->0->'library' AS meta
        FROM mf_label_releases WHERE owner_id=%s AND published_at IS NOT NULL
        AND parts->0->'library'->>'requested' IS NOT NULL
        ORDER BY (parts->0->'library'->>'requested')::bigint DESC,release_id DESC LIMIT 1""",(uid,)).fetchone()


def request_print(conn,uid,rid):
    conn.execute("""UPDATE mf_label_releases SET parts=jsonb_set(parts,'{0,library,requested}',
              to_jsonb((extract(epoch from clock_timestamp())*1000000)::bigint))
          WHERE release_id=%s AND owner_id=%s AND published_at IS NOT NULL AND revoked_at IS NULL
          AND parts->0->'library' IS NOT NULL""",(rid,uid))


def version(row):
    return row['release_id'].hex+'.'+str(row['meta']['requested'])


def router(settings):
    api = APIRouter()

    @api.get('/birki')
    @api.get('/b')
    def page():
        return Response((ASSETS/'birki.html').read_bytes(),media_type='text/html',
                        headers={'Content-Security-Policy':CSP,'Permissions-Policy':'camera=(), microphone=()'})

    @api.get('/b/offline.js')
    def offline_script():
        return Response((ASSETS/'planner'/'birki-worker.js').read_bytes(),media_type='application/javascript',
                        headers={'Content-Security-Policy':CSP,'Service-Worker-Allowed':'/b'})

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
                if len(data)>=4 and data[:4] not in (b'BZ85',label_library.MAGIC[:4]):
                    error(422,'LABEL_BAD_MODEL')
            return await asyncio.to_thread(save,settings,request,uid,name,bytes(data))
        finally:
            LOCK.release()

    @api.post(UPLOAD+'/station')
    def station(body:StationReceipt,request:Request):
        b3d_station.machine(request)
        uid=b3d_station.paired_user(settings)
        with transaction(settings) as conn:
            row=current_print(conn,uid)
            if not row or row['revoked_at']:
                return {'version':''}
            current=version(row)
            rid=row['release_id']
            if body.installed==current:
                if row['meta'].get('installed')!=current:
                    conn.execute("""UPDATE mf_label_releases SET parts=jsonb_set(parts,'{0,library,installed}',to_jsonb(%s::text))
                      WHERE owner_id=%s AND release_id=%s AND revoked_at IS NULL
                      AND parts->0->'library'->>'requested'=%s""",
                      (current,uid,rid,str(row['meta']['requested'])))
                return {'version':current}
            entry=conn.execute("""SELECT parts FROM mf_label_releases WHERE owner_id=%s
                  AND release_id=%s AND published_at IS NOT NULL AND revoked_at IS NULL
                  AND parts->0->'library'->>'requested'=%s""",
                  (uid,rid,str(row['meta']['requested']))).fetchone()
            if not entry:
                return {'version':''}
            return {'version':current,'order':row['meta']['order'],'rows':label_library.print_rows(entry['parts'])}

    @api.post(UPLOAD+'/scan')
    def scan(body:Scan,pick:int|None=None):
        with transaction(settings) as conn:
            row = conn.execute('''SELECT r.parts,l.part_no,r.view_extras->'grain' AS grain,
                     r.view_extras->(%s::text) AS cuts,
                     r.view_extras->(%s::text) AS assemblies FROM mf_label_links l
                     JOIN mf_label_releases r USING(release_id)
                     WHERE l.digest=%s AND r.published_at IS NOT NULL AND r.revoked_at IS NULL''',
                     (label_machining.CACHE,label_hardware.CACHE,digest(body.token))).fetchone()
        if not row:
            error(404,'LABEL_UNAVAILABLE')
        cuts,assemblies=row['cuts'],row['assemblies']
        if cuts is None or assemblies is None:
            _,extra=view_record(settings,qr=body.token,machining=True)
            cuts=extra.get(label_machining.CACHE,{})
            assemblies=extra.get(label_hardware.CACHE,{})
        number=row['part_no'] if pick is None else label_route.choose(row['parts'],pick)['no']
        return instructions(row['parts'],number,row['grain'],cuts,assemblies)

    @api.post(UPLOAD+'/units')
    def units(body:Scan,pick:int|None=None):
        row,_=view_record(settings,qr=body.token)
        n=row['part_no'] if pick is None else label_route.choose(row['parts'],pick)['no']
        return label_route.listing(row['parts'],n)

    @api.post(UPLOAD+'/kit')
    def public_kit(body:Scan):
        row,extra=view_record(settings,qr=body.token,machining=True)
        return label_folio.catalog(row['release_id'],row['parts'],extra)

    @api.get(UPLOAD+'/{rid}/kit')
    def owner_kit(rid:UUID,request:Request):
        row,extra=view_record(settings,rid=rid,request=request,machining=True)
        return label_folio.catalog(row['release_id'],row['parts'],extra)

    @api.post(UPLOAD+'/worklog')
    def assembly_log(body:label_worklog.ScanBatch):
        return label_worklog.sync(settings,body)

    @api.post(UPLOAD+'/{rid}/worklog')
    def owner_log(rid:UUID,request:Request,body:label_worklog.Batch):
        return label_worklog.sync(settings,body,owner=owner,request=request,rid=rid)

    @api.get(UPLOAD+'/{rid}/slips')
    def package_slips(request:Request,rid:UUID,panel:int|None=None):
        row,_=view_record(settings,rid=rid,request=request)
        with transaction(settings) as conn:
            if not conn.execute('''SELECT 1 FROM mf_label_releases WHERE release_id=%s AND owner_id=%s
                                 AND published_at IS NOT NULL AND revoked_at IS NULL''',(rid,owner(conn,request))).fetchone():
                error(404,'LABEL_UNAVAILABLE')
        origin=request.app.state.policy.public_origin or request.app.state.policy.origin
        return label_route.slips(row['parts'],origin,panel)

    @api.get(UPLOAD+'/{rid}/check')
    def preflight(request:Request,rid:UUID):
        row,extra=view_record(settings,rid=rid,request=request,machining=True)
        return label_preflight.inspect(row['parts'],extra)

    def change(request,rid,choice=None,base=None):
        view_record(settings,rid=rid,request=request,machining=True)
        with transaction(settings) as conn:
            uid=owner(conn,request)
            row=conn.execute('''SELECT parts,view_extras FROM mf_label_releases
                WHERE release_id=%s AND owner_id=%s AND revoked_at IS NULL FOR UPDATE''',(rid,uid)).fetchone()
            if not row:
                error(404,'LABEL_UNAVAILABLE')
            extra=row['view_extras'] or {}
            if choice:
                label_preflight.edit(row['parts'],extra,choice.a,choice.b,choice.method,choice.reuse)
            elif base.offsets is not None and not all(0<=d<=100000 for d in base.offsets):
                error(422,'LABEL_BAD_BASE')
            else:
                extra['room_base']=base.offsets
            fields={k:extra[k] for k in ('room_base','link_templates',label_hardware.CACHE) if k in extra}
            conn.execute('''UPDATE mf_label_releases SET view_extras=coalesce(view_extras,'{}'::jsonb) || %s::jsonb
                WHERE release_id=%s AND owner_id=%s''',(Jsonb(fields),rid,uid))
        return label_preflight.inspect(row['parts'],extra)

    @api.post(UPLOAD+'/{rid}/joint')
    def confirm_joint(request:Request,rid:UUID,body:LinkChoice):
        return change(request,rid,choice=body)

    @api.post(UPLOAD+'/{rid}/datum')
    def room_base(request:Request,rid:UUID,body:RoomBase):
        return change(request,rid,base=body)

    @api.post(UPLOAD+'/room')
    def room(body:Scan):
        row,extra=view_record(settings,qr=body.token,machining=True)
        return label_room.build(row['parts'],extra)

    @api.get(UPLOAD+'/{rid}/room')
    def owner_room(request:Request,rid:UUID):
        row,extra=view_record(settings,rid=rid,request=request,machining=True)
        return label_room.build(row['parts'],extra)

    @api.get(UPLOAD+'/{rid}/guide/{panel}')
    def owner_guide(request:Request,rid:UUID,panel:int):
        row,extra=view_record(settings,rid=rid,request=request,machining=True)
        if not 1<=panel<=len(row['parts']):
            error(404,'LABEL_UNAVAILABLE')
        return instructions(row['parts'],panel,extra.get('grain'),extra.get(label_machining.CACHE,{}),
                            extra.get(label_hardware.CACHE,{}))

    @api.post(UPLOAD+'/model')
    def qr_model(body:Scan,module:bool=False,pick:int|None=None,nav:bool=False,unit:bool=False):
        row,extra=view_record(settings,qr=body.token,machining=nav)
        n=row['part_no'] if pick is None else label_route.choose(row['parts'],pick)['no']
        model=label_scene.whole(row['parts'],extra,n,single=module)
        return label_route.navigation(model,row['parts'],extra,n,single=module,unit=unit) if nav else model

    @api.post(UPLOAD+'/review')
    def for_customer(body:CustomerView):
        row,extra=view_record(settings,review=body.token)
        return label_scene.whole(row['parts'],extra)

    @api.get(UPLOAD+'/{rid}/model')
    def for_owner(rid:UUID,request:Request,panel:int=0,nav:bool=False):
        row,extra=view_record(settings,rid=rid,request=request,machining=nav)
        if not 0<=panel<=len(row['parts']):
            error(404,'LABEL_UNAVAILABLE')
        model=label_scene.whole(row['parts'],extra,panel or None,single=bool(panel))
        return label_route.navigation(model,row['parts'],extra,panel or 1,single=bool(panel)) if nav else model

    @api.post(UPLOAD+'/{rid}/review')
    def create_review(rid:UUID,request:Request):
        with transaction(settings) as conn:
            uid=owner(conn,request)
            row=conn.execute('''UPDATE mf_label_releases SET review_key=coalesce(review_key,%s)
                      WHERE release_id=%s AND owner_id=%s AND revoked_at IS NULL RETURNING review_key''',
                      (secrets.token_urlsafe(24),rid,uid)).fetchone()
        if not row:
            error(404,'LABEL_UNAVAILABLE')
        return row

    @api.delete(UPLOAD+'/{rid}/review',status_code=204)
    def unshare(rid:UUID,request:Request):
        with transaction(settings) as conn:
            uid=owner(conn,request)
            if not conn.execute('''UPDATE mf_label_releases SET review_key=NULL
                  WHERE release_id=%s AND owner_id=%s RETURNING release_id''',(rid,uid)).fetchone():
                error(404,'LABEL_UNAVAILABLE')

    @api.post(UPLOAD+'/sheets/{kind}')
    def sheets_qr(kind:str,body:Scan,detail:int|None=None,pick:int|None=None):
        from .label_sheets import document
        row,extra=view_record(settings,qr=body.token,machining=kind in ('assembly','unit','room','kit'))
        if kind=='kit':
            return label_folio.document(row['release_id'],row['parts'],extra)
        if pick is not None:
            row['part_no']=label_route.choose(row['parts'],pick)['no']
        if kind=='room':
            return label_room.document(label_room.build(row['parts'],extra))
        if kind=='unit':
            return document('assembly',row['parts'],extra,row['part_no'],unit=True)
        if detail is not None:
            from .label_mount_pdf import document as installation
            return installation(kind,row['parts'],extra,row['part_no'],detail)
        return document(kind,row['parts'],extra,row['part_no'])

    @api.get(UPLOAD+'/{rid}/sheets/{kind}')
    def sheets_owner(rid:UUID,kind:str,request:Request,detail:int|None=None,panel:int|None=None):
        from .label_sheets import document
        row,extra=view_record(settings,rid=rid,request=request,machining=kind in ('assembly','unit','room','kit'))
        if kind=='kit':
            return label_folio.document(row['release_id'],row['parts'],extra)
        if kind=='room':
            return label_room.document(label_room.build(row['parts'],extra))
        if kind=='unit':
            return document('assembly',row['parts'],extra,label_route.choose(row['parts'],panel)['no'],unit=True)
        if detail is not None:
            from .label_mount_pdf import document as installation
            return installation(kind,row['parts'],extra,panel,detail)
        return document(kind,row['parts'],extra)

    @api.get(UPLOAD+'/{rid}')
    def detail(rid:UUID,request:Request):
        with transaction(settings) as conn:
            uid = owner(conn,request)
            row = conn.execute('SELECT '+SUMMARY+''',parts,review_key,view_extras->'grain' AS grain
                FROM mf_label_releases WHERE release_id=%s AND owner_id=%s''',
                               (rid,uid)).fetchone()
        if not row:
            error(404,'LABEL_UNAVAILABLE')
        row['origin'] = request.app.state.policy.public_origin or request.app.state.policy.origin
        grain=row.pop('grain') or []
        for i,p in enumerate(row['parts']):
            p['finish']=label_scene.coating(p)
            p['grain']=grain[i] if i<len(grain) else 0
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
            request_print(conn,uid,rid)
            return row

    @api.get(UPLOAD+'/{rid}/print')
    def print_status(rid:UUID,request:Request):
        with transaction(settings) as conn:
            uid=owner(conn,request)
            row=current_print(conn,uid)
            if not row or row['release_id']!=rid or row['revoked_at']:
                return {'state':'inactive'}
            return {'state':'installed' if row['meta'].get('installed')==version(row) else 'waiting'}

    @api.post(UPLOAD+'/{rid}/print')
    def switch_print(rid:UUID,request:Request):
        with transaction(settings) as conn:
            uid=owner(conn,request)
            request_print(conn,uid,rid)
            row=current_print(conn,uid)
            if not row or row['release_id']!=rid or row['revoked_at']:
                error(404,'LABEL_UNAVAILABLE')
            return {'state':'waiting'}

    @api.delete(UPLOAD+'/{rid}',status_code=204)
    def revoke(rid:UUID,request:Request):
        with transaction(settings) as conn:
            uid = owner(conn,request)
            if not conn.execute('''UPDATE mf_label_releases SET revoked_at=coalesce(revoked_at,now()),review_key=NULL
                 WHERE release_id=%s AND owner_id=%s RETURNING release_id''',(rid,uid)).fetchone():
                error(404,'LABEL_UNAVAILABLE')
            conn.execute('DELETE FROM mf_label_links WHERE release_id=%s',(rid,))

    @api.delete(UPLOAD+'/{rid}/project',status_code=204)
    def delete_project(rid:UUID,request:Request):
        with transaction(settings) as conn:
            uid=owner(conn,request)
            # Links and the assembly log belong to this release (ON DELETE CASCADE).
            row=conn.execute("""DELETE FROM mf_label_releases WHERE release_id=%s AND owner_id=%s
                RETURNING store,(parts->0->'library'->>'requested')::bigint AS requested""",
                (rid,uid)).fetchone()
            if not row:
                error(404,'LABEL_UNAVAILABLE')
            previous=current_print(conn,uid) if row['requested'] is not None else None
            if previous and (previous['meta']['requested'],previous['release_id']) < (row['requested'],rid):
                # Never reactivate an older print order when its successor disappears.
                conn.execute("""UPDATE mf_label_releases SET parts=parts #- '{0,library,requested}'
                    WHERE owner_id=%s AND published_at IS NOT NULL
                    AND ((parts->0->'library'->>'requested')::bigint,release_id)<(%s,%s)""",
                    (uid,row['requested'],rid))
            try:
                if row['store']=='s3':
                    client,bucket=b3d_archive.storage()
                    client.delete_object(Bucket=bucket,Key='workshop/v1/'+rid.hex+'.b3d')
                else:
                    VolumeStore(settings.storage_root).path('objects/'+rid.hex[:2]+'/'+rid.hex).unlink(missing_ok=True)
            except Exception as exc:
                raise HTTPException(503,detail={'code':'LABEL_DELETE_FAILED'}) from exc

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
