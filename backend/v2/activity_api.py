"""Foreground usage estimates and an administrator's report."""
import asyncio
from datetime import datetime, time, timedelta, timezone
import logging
from pathlib import Path
from typing import Literal
from uuid import UUID, uuid4
from zoneinfo import ZoneInfo

from cryptography.fernet import Fernet, InvalidToken
from fastapi import APIRouter, Query, Request, Response
import psycopg

from .auth_api import StrictModel
from .constructor_access import can_export, require_design
from .db import transaction
from .domain_api import admin as authorized_admin
from .security import COOKIE, error, identity, network_bucket, rate_limit


GUEST_COOKIE = 'mf_visit'
GUEST_AGE = 8 * 60 * 60
ONLINE = timedelta(minutes=2)
MINSK = ZoneInfo('Europe/Minsk')
SECTIONS = Literal['site', 'account', 'constructor', 'staff']
LOG = logging.getLogger(__name__)
EMAIL_TRANSLITERATION = str.maketrans(dict(zip(
    'абвгдеёжзийклмнопрстуфхцчшщъыьэюяіїєў',
    'a|b|v|g|d|e|yo|zh|z|i|y|k|l|m|n|o|p|r|s|t|u|f|kh|ts|ch|sh|shch||y||e|yu|ya|i|yi|ye|u'.split('|'),
    strict=True,
)))


class Visit(StrictModel):
    section: SECTIONS


def visit_script(html, enabled):
    return html.replace('</head>', '<script defer src="/ui/visit.js"></script></head>', 1) if enabled else html


def guest_id(request, seal):
    token = request.cookies.get(GUEST_COOKIE, '')
    if not token or len(token) > 400:
        return None
    try:
        context, _, reference = seal.decrypt(token.encode(), ttl=GUEST_AGE).decode().partition(':')
        return UUID(reference) if context == 'visit' else None
    except (InvalidToken, ValueError):
        return None


def admin(conn, request):
    user = authorized_admin(conn, request, 'users.roles.write')
    if 'admin' not in user['roles'] or user['account_status'] != 'active':
        error(403, 'PERMISSION_DENIED')
    return user


def note(request, user, action, project_id, occurrence=None):
    request.state.visit_event = (user['user_id'], action, project_id, occurrence or uuid4())


def write_action(conn, user_id, action, project_id, occurrence):
    conn.execute('''INSERT INTO mf_activity_actions(user_id, project_id, action, occurrence)
        VALUES (%s, %s, %s, %s) ON CONFLICT DO NOTHING''', (user_id, project_id, action, occurrence))


def write_note(settings, event):
    try:
        with transaction(settings) as conn:
            write_action(conn, *event)
    except (psycopg.Error, ValueError):
        LOG.warning('Could not record a completed activity event')


def record_minute(conn, visitor, user_id, session_id, section):
    conn.execute('''INSERT INTO mf_activity_minutes(minute, visitor_id, user_id, session_id, section, last_seen_at)
        VALUES (date_trunc('minute', statement_timestamp()), %s, %s, %s, %s, statement_timestamp())
        ON CONFLICT (minute, visitor_id) DO UPDATE
        SET session_id=excluded.session_id, section=excluded.section, last_seen_at=excluded.last_seen_at
        WHERE mf_activity_minutes.last_seen_at < statement_timestamp() - interval '8 seconds'
           OR mf_activity_minutes.session_id IS DISTINCT FROM excluded.session_id''',
        (visitor, user_id, session_id, section))


def since(days):
    today = datetime.now(MINSK).date()
    return datetime.combine(today - timedelta(days=days - 1), time.min, tzinfo=MINSK)


ACTION_ROWS = '''
    SELECT at, user_id, project_id::text AS project, action FROM mf_activity_actions
      WHERE at >= %(begin)s {action_filter}
    UNION ALL
    SELECT created_at AS at, actor_user_id AS user_id, object_id AS project,
           CASE WHEN action='3d.project.updated' THEN 'project_saved' ELSE 'project_created' END AS action
      FROM mf_audit
      WHERE created_at >= %(begin)s
        AND action IN ('3d.project.created','3d.project.updated','3d.project.duplicated') {audit_filter}
'''


def overview(conn, begin, query, offset):
    normalized = query.lower()
    email_query = normalized.translate(EMAIL_TRANSLITERATION)
    args = {'begin':begin,'online':ONLINE,'query':normalized,
            'email_query':email_query if email_query != normalized else '', 'offset':offset}
    live = conn.execute('''WITH last_visit AS (
        SELECT DISTINCT ON (visitor_id) visitor_id, user_id, session_id, section
        FROM mf_activity_minutes
        WHERE minute >= date_trunc('minute', statement_timestamp() - %(online)s)
          AND last_seen_at >= statement_timestamp() - %(online)s
        ORDER BY visitor_id, last_seen_at DESC
    )
    SELECT v.user_id, v.section FROM last_visit v
    LEFT JOIN mf_sessions s ON s.session_id=v.session_id
    LEFT JOIN mf_users u ON u.user_id=v.user_id
    WHERE v.user_id IS NULL OR (s.revoked_at IS NULL AND s.expires_at>now() AND
          u.account_status='active' AND u.archived_at IS NULL)''', args).fetchall()
    sections = {str(r['user_id']):r['section'] for r in live if r['user_id']}
    guest_count = sum(r['user_id'] is None for r in live)

    totals = conn.execute('''SELECT count(DISTINCT user_id) AS accounts,
        count(*) FILTER (WHERE user_id IS NOT NULL) AS minutes,
        count(*) FILTER (WHERE user_id IS NOT NULL AND section='constructor') AS constructor_minutes
        FROM mf_activity_minutes WHERE minute >= %(begin)s''', args).fetchone()
    action_rows = ACTION_ROWS.format(action_filter='', audit_filter='')
    totals['actions'] = {r['action']:r['n'] for r in conn.execute(
        'SELECT action,count(*) AS n FROM (' + action_rows + ') a GROUP BY action', args)}

    args['online_users'] = [UUID(user_id) for user_id in sections]
    people = conn.execute('''WITH minutes AS (
        SELECT user_id, count(*) AS minutes, count(*) FILTER (WHERE section='constructor') AS constructor_minutes,
            max(last_seen_at) AS seen FROM mf_activity_minutes
        WHERE user_id IS NOT NULL AND minute >= %(begin)s GROUP BY user_id
    ), actions AS (
        SELECT user_id, count(*) AS n, max(at) AS seen FROM (''' + action_rows + ''') a GROUP BY user_id
    )
    SELECT u.user_id, u.email, u.display_name, u.company_name,
        coalesce(m.minutes,0) AS minutes, coalesce(m.constructor_minutes,0) AS constructor_minutes,
        coalesce(a.n,0) AS actions, greatest(m.seen,a.seen) AS last_seen_at
    FROM mf_users u LEFT JOIN minutes m USING (user_id) LEFT JOIN actions a USING (user_id)
    WHERE (%(query)s='' AND (m.user_id IS NOT NULL OR a.user_id IS NOT NULL OR u.user_id=ANY(%(online_users)s::uuid[])))
       OR (%(query)s<>'' AND (
           position(%(query)s in lower(concat_ws(' ',u.email,u.display_name,u.company_name)))>0
           OR (%(email_query)s<>'' AND position(%(email_query)s in lower(u.email))>0)
       ))
    ORDER BY (u.user_id=ANY(%(online_users)s::uuid[])) DESC, last_seen_at DESC NULLS LAST, u.user_id
    LIMIT 101 OFFSET %(offset)s''',args).fetchall()
    for row in people:
        row['section_now'] = sections.get(str(row['user_id']))
    return {'totals':totals,'online':{'accounts':len(sections),'guests':guest_count,
                                    'constructor':sum(s=='constructor' for s in sections.values())},
            'items':people[:100], 'next_offset':offset+100 if len(people)>100 else None}


def router(settings, policy):
    api = APIRouter()
    assets = Path(__file__).with_name('cabinet_assets')
    seal = Fernet(policy.email_seal_key) if policy else None

    @api.get('/ui/visit.js', include_in_schema=False)
    def script():
        return Response((assets / 'visit.js').read_bytes(), media_type='application/javascript')

    @api.post('/api/v2/activity/presence', status_code=204)
    def presence(body:Visit, request:Request, response:Response):
        guest = guest_id(request, seal)
        with transaction(settings) as conn:
            if request.cookies.get(COOKIE):
                user = identity(conn, request)
                if user['account_status'] != 'active':
                    return
                if body.section == 'constructor':
                    require_design(conn, user)
                if body.section == 'staff' and 'client' in user['roles']:
                    error(403, 'PERMISSION_DENIED')
                user_id = user['user_id']
                if guest:
                    conn.execute('''DELETE FROM mf_activity_minutes
                        WHERE user_id IS NULL AND visitor_id=%s AND minute >= date_trunc('minute',now()-%s)''',
                        (guest, ONLINE))
                    response.delete_cookie(GUEST_COOKIE,path='/',secure=True,httponly=True,samesite='lax')
                record_minute(conn, user_id, user_id, user['session_id'], body.section)
                return
            if body.section not in ('site','account'):
                return
            if guest is None:
                rate_limit(conn, 'guest-presence:'+network_bucket(request), maximum=240, seconds=600)
                guest = uuid4()
                response.set_cookie(GUEST_COOKIE,seal.encrypt(f'visit:{guest}'.encode()).decode(),
                                    path='/',max_age=GUEST_AGE,secure=True,httponly=True,samesite='lax')
            record_minute(conn, guest, None, None, 'site')

    @api.post('/api/v2/activity/bazis/{project_id}', status_code=204)
    def bazis(project_id:UUID, request:Request):
        with transaction(settings) as conn:
            user = identity(conn, request)
            if not can_export(conn, user):
                error(403,'PERMISSION_DENIED')
            own = conn.execute('''SELECT 1 FROM mf_3d_projects
                WHERE project_id=%s AND owner_user_id=%s AND archived_at IS NULL''',
                (project_id,user['user_id'])).fetchone()
            if not own:
                error(404,'PROJECT_NOT_FOUND')
            write_action(conn,user['user_id'],'bazis',project_id,uuid4())

    @api.get('/api/v2/admin/activity')
    def report(request:Request, days:int=Query(7,ge=1,le=30), q:str=Query('',max_length=254),
               offset:int=Query(0,ge=0,le=10000)):
        with transaction(settings) as conn:
            admin(conn, request)
            return overview(conn, since(days), q.strip(), offset)

    @api.get('/api/v2/admin/activity/{user_id}')
    def person(user_id:UUID, request:Request, days:int=Query(7,ge=1,le=30)):
        args = {'user_id':user_id,'begin':since(days)}
        actions = ACTION_ROWS.format(action_filter='AND user_id=%(user_id)s',
                                     audit_filter='AND actor_user_id=%(user_id)s')
        with transaction(settings) as conn:
            admin(conn, request)
            account = conn.execute('''SELECT u.email, u.display_name,
                    (SELECT s.created_at FROM mf_sessions s WHERE s.user_id=u.user_id
                     ORDER BY s.created_at DESC LIMIT 1) AS last_login_at
                FROM mf_users u WHERE u.user_id=%(user_id)s''', args).fetchone()
            if not account:
                error(404,'Пользователь не найден.')
            rows = conn.execute('''WITH history AS (''' + actions + ''')
                SELECT a.at, a.action, p.name AS project FROM history a
                LEFT JOIN mf_3d_projects p ON p.project_id::text=a.project AND p.owner_user_id=a.user_id
                ORDER BY a.at DESC LIMIT 100''',args).fetchall()
            minutes = conn.execute('''SELECT section,count(*) AS minutes FROM mf_activity_minutes
                WHERE user_id=%(user_id)s AND minute>=%(begin)s GROUP BY section''',args).fetchall()
            return {'account':account,'items':rows,'sections':{r['section']:r['minutes'] for r in minutes}}

    return api


def prune(settings):
    cutoff = datetime.now(timezone.utc) - timedelta(days=35)
    with transaction(settings) as conn:
        conn.execute('DELETE FROM mf_activity_minutes WHERE minute < %s',(cutoff,))
        conn.execute('DELETE FROM mf_activity_actions WHERE at < %s',(cutoff,))
        conn.execute('DELETE FROM mf_rate_events WHERE created_at < %s AND bucket LIKE %s',
                     (cutoff, 'guest-presence:%'))


async def maintain(settings):
    while True:
        try:
            await asyncio.to_thread(prune, settings)
        except (psycopg.Error, ValueError):
            LOG.warning('Could not prune old activity samples')
        await asyncio.sleep(24 * 60 * 60)
