"""Synchronise individual assembly decisions. Notes are workshop data only."""
import re
from uuid import UUID

from psycopg.types.json import Jsonb
from pydantic import BaseModel, ConfigDict, Field

from . import label_folio as folio, label_route, label_hardware as hw, label_marks
from .db import transaction
from .security import digest, error, rate_limit


class Edit(BaseModel):
    model_config=ConfigDict(extra='forbid')
    op:UUID
    target:str=Field(max_length=80,pattern=r'^(m:\d+|p:\d+|h:\d+:[a-f0-9]{20}|n:\d+:[a-f0-9-]{36})$')
    base:UUID|None=None
    value:int=Field(strict=True,ge=0,le=100000)
    text:str=Field(default='',max_length=600)
    pick:int|None=Field(default=None,strict=True,ge=1)


class Batch(BaseModel):
    model_config=ConfigDict(extra='forbid')
    job:str=Field(pattern='^[a-f0-9]{32}$')
    changes:list[Edit]=Field(default_factory=list,max_length=40)


class ScanBatch(Batch):
    token:str=Field(pattern='^[A-Za-z0-9_-]{22}$')


def latest(conn,rid):
    rows=conn.execute('''SELECT DISTINCT ON (target) target,entry,operation_id,created_at,serial
        FROM mf_label_worklog WHERE release_id=%s ORDER BY target,serial DESC''',(rid,))
    return {row['target']:dict(row['entry'],target=row['target'],op=str(row['operation_id']),
                               at=row['created_at'].isoformat(),serial=str(row['serial'])) for row in rows}


def targets(ps,hardware):
    limit={}
    parent={}
    for group,parts in label_route.grouped(ps).items():
        real=[p['no'] for p in parts if not label_marks.guide(p)]
        if not real:
            continue
        n=real[0]
        limit[f'm:{n}']=1
        for num in real:
            limit[f'p:{num}']=1
            parent[num]=n
        for item in folio.fittings(hardware.get(group,{})):
            limit[f"h:{n}:{item['id']}"]=item['qty']
    return limit,parent


def entry(edit,current,limit,parent):
    if not edit.target.startswith('n:'):
        if edit.target not in limit or edit.value>limit[edit.target] or edit.text or edit.pick is not None:
            error(422,'LABEL_BAD_MARK')
        return dict(value=edit.value)
    _,unit,uid=edit.target.split(':')
    if 'm:'+unit not in limit or edit.value>1:
        error(422,'LABEL_BAD_MARK')
    if current:
        if edit.text or edit.pick is not None:
            error(422,'LABEL_BAD_MARK')
        return dict(value=edit.value,text=current['text'],pick=current.get('pick'))
    note=edit.text.strip()
    if (str(edit.op)!=uid or edit.value!=1 or not note or re.search(r'[\x00-\x08\x0b-\x1f\x7f]',note)
            or edit.pick is not None and parent.get(edit.pick)!=int(unit)):
        error(422,'LABEL_BAD_MARK')
    return dict(value=1,text=note,pick=edit.pick)


def sync(settings,body,*,owner=None,request=None,rid=None):
    """Lock the release when writing, re-checking its permissions with the same snapshot."""
    with transaction(settings) as conn:
        suffix=' FOR UPDATE OF r' if body.changes else ''
        if rid is None:
            row=conn.execute('''SELECT r.release_id FROM mf_label_links l JOIN mf_label_releases r USING(release_id)
                WHERE l.digest=%s AND r.published_at IS NOT NULL AND r.revoked_at IS NULL'''+suffix,
                (digest(body.token),)).fetchone()
        else:
            row=conn.execute('''SELECT r.release_id FROM mf_label_releases r
                WHERE r.owner_id=%s AND r.release_id=%s AND r.revoked_at IS NULL'''+suffix,
                (owner(conn,request),rid)).fetchone()
        if not row or body.job!=folio.reference(row['release_id']):
            error(404,'LABEL_UNAVAILABLE')
        rid=row['release_id']
        state=latest(conn,rid)
        accepted=[]
        conflicts=[]
        if body.changes:
            rate_limit(conn,'label-work:'+str(rid),maximum=180,seconds=60)
            info=conn.execute('''SELECT parts,view_extras->(%s::text) AS hardware
                          FROM mf_label_releases WHERE release_id=%s''',(hw.CACHE,rid)).fetchone()
            limit,parent=targets(info['parts'],info['hardware'] or {})
            seen={str(x['operation_id']):x['target'] for x in conn.execute(
                'SELECT operation_id,target FROM mf_label_worklog WHERE release_id=%s AND operation_id=ANY(%s)',
                (rid,[e.op for e in body.changes]))}
            for edit in body.changes:
                key=edit.target
                op=str(edit.op)
                if op in seen:
                    if seen[op]!=key:
                        error(422,'LABEL_BAD_MARK')
                    accepted.append(op)
                    continue
                prev=state.get(key)
                if (prev and str(edit.base)!=prev['op']) or (not prev and edit.base):
                    conflicts.append(op)
                    continue
                record=entry(edit,prev,limit,parent)
                if not prev and key.startswith('n:') and sum(t.startswith('n:') for t in state)>=2000:
                    error(413,'LABEL_NOTE_LIMIT')
                meta=conn.execute('''INSERT INTO mf_label_worklog(release_id,operation_id,target,entry)
                    VALUES(%s,%s,%s,%s) RETURNING created_at,serial''',(rid,edit.op,key,Jsonb(record))).fetchone()
                state[key]=dict(record,target=key,op=op,at=meta['created_at'].isoformat(),serial=str(meta['serial']))
                accepted.append(op)
                seen[op]=key
        return dict(entries=list(state.values()),accepted=accepted,conflicts=conflicts)
