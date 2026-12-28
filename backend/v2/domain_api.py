"""Scoped domain security. Stage 4 submission delegates to immutable revision service."""
from uuid import UUID, uuid4
from typing import Literal
from pydantic import AwareDatetime, Field, StrictBool
from fastapi import APIRouter, Query, Request, Response
from psycopg.errors import UniqueViolation
from .auth_api import StrictModel, Credentials
from .db import transaction
from .events import record_event
from .security import DOCUMENT_TASKS, STAFF_ROLES, error, grant, identity, password_hash, verified
from .rbac import allowed
from .storage import VolumeStore
from .files import read_verified
from .calculation_models import SubmitRequest
from . import order_revisions
from .production_models import OrderApproval
from .constructor_access import (ASSEMBLY_PDF, B3D_DOWNLOAD, COMMERCIAL_CUT, DESIGN, EXCEL_EXPORT,
                                 can_design, customer_grants, require_commercial_cut, require_design)
from .constructor_orders import order_handoff

class Draft(StrictModel):
    business_name: str = Field(min_length=1,max_length=200)
    preparation_mode: Literal['manager_assisted','self_prepared'] = 'manager_assisted'
    commercial_cut: StrictBool = False

class Assignment(StrictModel):
    manager_id: UUID | None
    reason: str = Field(min_length=1,max_length=500)

class Staff(Credentials):
    role: Literal['manager','production','accounting','viewer','admin','service_agent','surveyor','fabricator','assembler','installer']

class Role(StrictModel):
    role: Literal['manager','production','accounting','viewer','admin','service_agent','surveyor','fabricator','assembler','installer']

class AccessGrant(StrictModel):
    permission: str = Field(min_length=1,max_length=80)
    scope_type: Literal['assigned','order','job','all']
    scope_id: str | None = Field(default=None,max_length=80)

class AccountState(StrictModel):
    status: Literal['active','blocked']


class CustomerAccess(StrictModel):
    constructor: StrictBool
    constructor_access_until: AwareDatetime | None = None
    commercial_cut: StrictBool | None = None
    excel_export: StrictBool | None = None
    assembly_pdf: StrictBool | None = None
    b3d_download: StrictBool | None = None
    bazis_export: Literal[False] | None = None


class StaffB3dAccess(StrictModel):
    b3d_download: StrictBool


def require(conn,user,permission,**scope):
    if not allowed(conn,user['user_id'],permission,**scope):
        error(403,'PERMISSION_DENIED')


def admin(conn,request,permission):
    user = identity(conn,request)
    require(conn,user,permission)
    verified(user)
    return user


def staff_target(conn,user_id):
    row = conn.execute('SELECT * FROM mf_users WHERE user_id=%s FOR UPDATE',(user_id,)).fetchone()
    roles = {r['role'] for r in conn.execute('SELECT role FROM mf_user_roles WHERE user_id=%s',(user_id,))}
    if not row or not roles or 'client' in roles:
        error(404,'STAFF_NOT_FOUND')
    return row, roles


def customer_target(conn, user_id):
    row = conn.execute('SELECT archived_at FROM mf_users WHERE user_id=%s FOR UPDATE', (user_id,)).fetchone()
    roles = {r['role'] for r in conn.execute('SELECT role FROM mf_user_roles WHERE user_id=%s', (user_id,))}
    if not row or roles != {'client'}:
        error(404, 'CUSTOMER_NOT_FOUND')
    return row


def set_constructor_access(conn, settings, actor, user_id, body):
    key = (user_id, DESIGN)
    active_grant = "user_id=%s AND permission=%s AND scope_type='own' AND revoked_at IS NULL"
    until = body.constructor_access_until
    if not body.constructor:
        action = 'revoked'
        changed = conn.execute(f'UPDATE mf_permission_grants SET revoked_at=now() WHERE {active_grant}',key).rowcount
    elif not conn.execute(f'SELECT 1 FROM mf_permission_grants WHERE {active_grant} LIMIT 1',key).fetchone():
        action = 'granted'
        changed = grant(conn,user_id=user_id,permission=DESIGN,scope='own',actor=actor,expires_at=until)
    elif 'constructor_access_until' in body.model_fields_set:
        action = 'expiry_updated'
        changed = conn.execute(f'''UPDATE mf_permission_grants SET expires_at=%s WHERE {active_grant}
            AND expires_at IS DISTINCT FROM %s''',(until,*key,until)).rowcount
    else:
        return
    if changed:
        reason = DESIGN + (' until '+until.isoformat() if body.constructor and until else '')
        record_event(conn,settings,actor=actor,action='customer.access.'+action,
                     object_type='user',object_id=user_id,reason=reason)


def projection(conn,user,order):
    # Allow-list only: never forward revision.content, arbitrary JSON, manifest or legacy payload.
    result = {key:order[key] for key in ('order_id','workflow_status','optimistic_lock_version','created_at')}
    roles = user['roles']
    if roles & {'client','manager','admin'}:
        result.update({key:order[key] for key in ('business_name','preparation_mode','active_revision_id')})
        if order.get('commercial_cut'):
            result.update(commercial_cut=True,number=order['display_number'],cut_taken_at=order.get('cut_taken_at'),
                          cut_return_reason=order.get('cut_return_reason'))
        if order.get('project_production_route'):
            result.update(project_production_route=order['project_production_route'],number=order['display_number'],
                          cut_taken_at=order.get('cut_taken_at'),cut_return_reason=order.get('cut_return_reason'))
    if roles == {'production'}:
        result['projection'] = 'production'
        result['revision_id'] = order['active_revision_id']
    elif roles == {'accounting'}:
        result['projection'] = 'accounting'
        # No financial engine in Stage 2; do not invent prices or expose revision payloads.
        result['financial_state'] = 'not_available'
    elif roles == {'viewer'}:
        result['projection'] = 'viewer'
    if roles & {'manager','admin','client'} and allowed(conn,user['user_id'],'customers.pii.read',order_id=order['order_id']):
        owner = conn.execute('SELECT email FROM mf_users WHERE user_id=%s',(order['owner_user_id'],)).fetchone()
        result['customer'] = {'email':owner['email']}
    if roles & {'admin','manager'}:
        result['assigned_manager_id'] = order['assigned_manager_id']
    return result


def create_draft(conn,settings,owner,name,mode,*,commercial_cut=False,project_production_route=None):
    order_id = str(uuid4())
    order = conn.execute('''INSERT INTO mf_orders(order_id,business_name,owner_user_id,preparation_mode,commercial_cut,project_production_route)
        VALUES (%s,%s,%s,%s,%s,%s) RETURNING *''',(order_id,name,owner,mode,commercial_cut,project_production_route)).fetchone()
    record_event(conn,settings,actor=owner,action='order.draft.created',object_type='order',object_id=order_id,reason='Draft created')
    return order


def router(settings, policy):
    api = APIRouter(prefix='/api/v2')

    @api.post('/orders',status_code=201)
    def create_order(body: Draft, request: Request):
        with transaction(settings) as conn:
            user = identity(conn,request)
            require(conn,user,'orders.draft.write')
            require_commercial_cut(conn, user)
            if body.commercial_cut and body.preparation_mode!='self_prepared':
                error(422,'COMMERCIAL_CUT_SELF_PREPARED_REQUIRED')
            order = create_draft(conn,settings,user['user_id'],body.business_name,body.preparation_mode,
                                 commercial_cut=body.commercial_cut)
            return projection(conn,user,order)

    @api.get('/orders')
    def orders(request: Request):
        with transaction(settings) as conn:
            user = identity(conn,request)
            # Iterate a server cursor until a page of AUTHORIZED rows is filled. A foreign row must
            # neither become a public cursor nor make a user's later orders unreachable.
            cursor = request.query_params.get('after','')
            visible = []
            with conn.cursor(name='visible_orders') as rows:
                rows.execute('SELECT * FROM mf_orders WHERE order_id>%s ORDER BY order_id',(cursor,))
                for item in rows:
                    if allowed(conn,user['user_id'],'orders.read',order_id=item['order_id']):
                        visible.append(projection(conn,user,item))
                    if len(visible)==101:
                        break
            return {'items':visible[:100], 'next':visible[99]['order_id'] if len(visible)>100 else None}

    @api.get('/orders/{order_id}')
    def order(order_id: str, request: Request):
        with transaction(settings) as conn:
            user = identity(conn,request)
            require(conn,user,'orders.read',order_id=order_id)
            result = projection(conn,user,conn.execute('SELECT * FROM mf_orders WHERE order_id=%s',(order_id,)).fetchone())
            if user['roles'] & {'client','manager','admin'}:
                handoff = order_handoff(conn, order_id)
                if handoff:
                    result['constructor_handoff'] = handoff['status']
            return result

    @api.patch('/orders/{order_id}/draft')
    def save_draft(order_id: str, body: Draft, request: Request):
        with transaction(settings) as conn:
            user = identity(conn,request)
            conn.execute('SELECT order_id FROM mf_orders WHERE order_id=%s FOR UPDATE',(order_id,))
            require(conn,user,'orders.draft.write',order_id=order_id)
            version = request.headers.get('if-match','').strip('"')
            if not version.isdigit():
                error(428,'VERSION_REQUIRED')
            order = conn.execute('''UPDATE mf_orders SET business_name=%s,preparation_mode=%s,
                optimistic_lock_version=optimistic_lock_version+1,updated_at=now()
                WHERE order_id=%s AND optimistic_lock_version=%s
                    AND (NOT commercial_cut OR %s='self_prepared') RETURNING *''',
                (body.business_name,body.preparation_mode,order_id,int(version),body.preparation_mode)).fetchone()
            if not order:
                error(412,'REVISION_CONFLICT')
            record_event(conn,settings,actor=user['user_id'],action='order.draft.saved',object_type='order',object_id=order_id,
                         reason='Draft metadata saved',version=order['optimistic_lock_version'])
            return projection(conn,user,order)

    @api.post('/orders/{order_id}/submit')
    def submit(order_id: str, request: Request, body: SubmitRequest):
        with transaction(settings) as conn:
            user = identity(conn,request)
            require(conn,user,'orders.submit',order_id=order_id)
            require_commercial_cut(conn, user)
            verified(user)
            handoff = order_handoff(conn, order_id)
            if handoff and handoff['status']=='draft':
                require_design(conn,user)
            return order_revisions.submit(conn,settings,user['user_id'],order_id,body,request.headers.get('idempotency-key'),request.headers.get('if-match'))

    @api.post('/orders/{order_id}/approve')
    def approve(order_id: str, request: Request, body: OrderApproval):
        with transaction(settings) as conn:
            user = identity(conn,request)
            require(conn,user,'orders.approve',order_id=order_id)
            verified(user)
            from .production_final import approve as approve_exact
            return approve_exact(conn,settings,user,order_id,body)

    @api.get('/orders/{order_id}/history')
    def history(order_id: str, request: Request):
        with transaction(settings) as conn:
            user = identity(conn,request)
            require(conn,user,'orders.read',order_id=order_id)
            # Client history contains public event names/timestamps, never raw audit details or actor PII.
            rows = conn.execute('''SELECT action,created_at,object_version FROM mf_audit WHERE object_type='order'
                AND object_id=%s AND action IN ('order.draft.created','order.draft.saved') ORDER BY created_at''',(order_id,)).fetchall()
            return {'items':rows}

    @api.post('/orders/{order_id}/assign-manager')
    def assign(order_id: str, body: Assignment, request: Request):
        with transaction(settings) as conn:
            user = identity(conn,request)
            require(conn,user,'orders.assign_manager',order_id=order_id)
            verified(user)
            order = conn.execute('SELECT * FROM mf_orders WHERE order_id=%s FOR UPDATE',(order_id,)).fetchone()
            if body.manager_id:
                target, roles = staff_target(conn,body.manager_id)
                if roles != {'manager'} or target['account_status'] != 'active':
                    error(422,'ACTIVE_MANAGER_REQUIRED')
            assignment_id = uuid4()
            conn.execute('''INSERT INTO mf_manager_assignments(assignment_id,order_id,from_manager_id,to_manager_id,created_by,reason)
                VALUES (%s,%s,%s,%s,%s,%s)''',(assignment_id,order_id,order['assigned_manager_id'],body.manager_id,user['user_id'],body.reason))
            conn.execute('''UPDATE mf_orders SET assigned_manager_id=%s,optimistic_lock_version=optimistic_lock_version+1,
                updated_at=now() WHERE order_id=%s''',(body.manager_id,order_id))
            record_event(conn,settings,actor=user['user_id'],action='manager.reassigned' if order['assigned_manager_id'] else 'manager.assigned',
                         object_type='order',object_id=order_id,reason='Assignment history recorded')
            return {'assignment_id':assignment_id,'assigned_manager_id':body.manager_id}

    @api.get('/orders/{order_id}/assignments')
    def assignments(order_id: str, request: Request):
        with transaction(settings) as conn:
            user = identity(conn,request)
            require(conn,user,'orders.assign_manager',order_id=order_id)
            verified(user)
            return {'items':conn.execute('SELECT * FROM mf_manager_assignments WHERE order_id=%s ORDER BY created_at,assignment_id',(order_id,)).fetchall()}

    @api.get('/admin/customers')
    def customers(request: Request, q: str = Query(default='', max_length=254), before: UUID | None = None,
                  archived: bool = False):
        with transaction(settings) as conn:
            admin(conn, request, 'users.roles.write')
            rows = conn.execute('''SELECT u.user_id,u.email,u.account_status,u.archived_at,
                    u.email_verified_at IS NOT NULL AS email_verified,
                    %s=ANY(access.permissions) AS constructor,
                    access.constructor_configured,access.constructor_access_until,
                    %s=ANY(access.permissions) AS commercial_cut,
                    %s=ANY(access.permissions) AS excel_export,
                    %s=ANY(access.permissions) AS assembly_pdf,
                    %s=ANY(access.permissions) AS b3d_download, false AS bazis_export
                FROM mf_users u JOIN mf_user_roles r ON r.user_id=u.user_id AND r.role='client'
                CROSS JOIN LATERAL (
                    SELECT coalesce(array_agg(permission) FILTER (
                        WHERE expires_at IS NULL OR expires_at>statement_timestamp()), ARRAY[]::text[]) AS permissions,
                        count(*) FILTER (WHERE permission=%s)>0 AS constructor_configured,
                        CASE WHEN count(*) FILTER (WHERE permission=%s AND expires_at IS NULL)=0
                            THEN max(expires_at) FILTER (WHERE permission=%s) END AS constructor_access_until
                    FROM mf_permission_grants WHERE user_id=u.user_id AND scope_type='own'
                        AND permission IN (%s,%s,%s,%s,%s) AND revoked_at IS NULL
                ) access
                WHERE strpos(lower(u.email),lower(%s))>0 AND (u.archived_at IS NOT NULL)=%s
                    AND (%s::uuid IS NULL OR (u.created_at,u.user_id) <
                        (SELECT created_at,user_id FROM mf_users WHERE user_id=%s))
                ORDER BY u.created_at DESC,u.user_id DESC LIMIT 51''',
                (DESIGN, COMMERCIAL_CUT, EXCEL_EXPORT, ASSEMBLY_PDF, B3D_DOWNLOAD,
                 DESIGN, DESIGN, DESIGN,
                 DESIGN, COMMERCIAL_CUT, EXCEL_EXPORT, ASSEMBLY_PDF, B3D_DOWNLOAD,
                 q.strip(), archived, before, before)).fetchall()
            return {'items': rows[:50], 'next': rows[49]['user_id'] if len(rows) == 51 else None}

    @api.put('/admin/customers/{user_id}/access')
    def customer_access(user_id: UUID, body: CustomerAccess, request: Request):
        with transaction(settings) as conn:
            user = admin(conn, request, 'users.roles.write')
            if customer_target(conn, user_id)['archived_at']:
                error(404, 'CUSTOMER_NOT_FOUND')
            current = customer_grants(conn, user_id)
            if body.assembly_pdf is True and not body.constructor:
                error(422, 'ASSEMBLY_PDF_REQUIRES_CONSTRUCTOR')
            if body.b3d_download is True and not body.constructor:
                error(422, 'B3D_REQUIRES_CONSTRUCTOR')
            set_constructor_access(conn, settings, user['user_id'], user_id, body)
            for permission, enabled in ((COMMERCIAL_CUT, body.commercial_cut),
                                        (EXCEL_EXPORT, body.excel_export), (ASSEMBLY_PDF, body.assembly_pdf),
                                        (B3D_DOWNLOAD, body.b3d_download if body.constructor else False)):
                if enabled is None or enabled == (permission in current):
                    continue
                if enabled:
                    grant(conn, user_id=user_id, permission=permission, scope='own', actor=user['user_id'])
                else:
                    conn.execute('''UPDATE mf_permission_grants SET revoked_at=now()
                        WHERE user_id=%s AND permission=%s AND scope_type='own' AND revoked_at IS NULL''',
                        (user_id, permission))
                record_event(conn, settings, actor=user['user_id'],
                             action='customer.access.granted' if enabled else 'customer.access.revoked',
                             object_type='user', object_id=user_id, reason=permission)
            return body.model_dump()

    @api.delete('/admin/customers/{user_id}', status_code=204)
    def archive_customer(user_id: UUID, request: Request):
        with transaction(settings) as conn:
            user = admin(conn, request, 'users.roles.write')
            if customer_target(conn, user_id)['archived_at'] is not None:
                return Response(status_code=204)
            conn.execute('UPDATE mf_users SET archived_at=now(),updated_at=now() WHERE user_id=%s', (user_id,))
            conn.execute('UPDATE mf_sessions SET revoked_at=now() WHERE user_id=%s AND revoked_at IS NULL', (user_id,))
            conn.execute('''UPDATE mf_email_verifications SET revoked_at=now()
                WHERE user_id=%s AND revoked_at IS NULL AND consumed_at IS NULL''', (user_id,))
            record_event(conn, settings, actor=user['user_id'], action='customer.archived',
                         object_type='user', object_id=user_id, reason='Moved customer to trash')
        return Response(status_code=204)

    @api.post('/admin/customers/{user_id}/restore', status_code=204)
    def restore_customer(user_id: UUID, request: Request):
        try:
            with transaction(settings) as conn:
                user = admin(conn, request, 'users.roles.write')
                if customer_target(conn, user_id)['archived_at'] is None:
                    return Response(status_code=204)
                conn.execute('UPDATE mf_users SET archived_at=NULL,updated_at=now() WHERE user_id=%s', (user_id,))
                record_event(conn, settings, actor=user['user_id'], action='customer.restored',
                             object_type='user', object_id=user_id, reason='Restored customer from trash')
        except UniqueViolation as exc:
            if exc.diag.constraint_name != 'mf_users_email_unique':
                raise
            error(409, 'CUSTOMER_EMAIL_IN_USE')
        return Response(status_code=204)

    @api.post('/admin/staff',status_code=201)
    def create_staff(body: Staff, request: Request):
        encoded = password_hash(body.password)
        try:
            with transaction(settings) as conn:
                user = admin(conn,request,'users.staff.create')
                uid = uuid4()
                conn.execute('INSERT INTO mf_users(user_id,email,password_hash) VALUES (%s,%s,%s)',(uid,body.email,encoded))
                conn.execute('INSERT INTO mf_user_roles VALUES (%s,%s)',(uid,body.role))
                record_event(conn,settings,actor=user['user_id'],action='staff.created',object_type='user',object_id=uid,reason='Staff created without implicit grants')
                return {'user_id':uid,'role':body.role,'email_verified':False}
        except UniqueViolation:
            error(409,'STAFF_UNAVAILABLE')

    @api.get('/admin/staff')
    def staff(request: Request):
        from .b3d_station import owner_enabled
        with transaction(settings) as conn:
            admin(conn,request,'users.staff.create')
            items = conn.execute('''SELECT u.user_id,u.email,u.account_status,r.role,
                EXISTS (SELECT 1 FROM mf_permission_grants g WHERE g.user_id=u.user_id AND g.permission=%s
                    AND g.scope_type='own' AND g.revoked_at IS NULL
                    AND (g.expires_at IS NULL OR g.expires_at>statement_timestamp())) AS b3d_download
                FROM mf_users u JOIN mf_user_roles r USING(user_id)
                WHERE r.role<>'client' ORDER BY u.created_at LIMIT 200''',(B3D_DOWNLOAD,)).fetchall()
            for item in items:
                item['b3d_owner'] = owner_enabled(dict(item, roles={item['role']}))
            return {'items':items}

    @api.put('/admin/staff/{user_id}/b3d')
    def staff_b3d(user_id: UUID, body: StaffB3dAccess, request: Request):
        from .b3d_station import owner_enabled
        with transaction(settings) as conn:
            actor = admin(conn,request,'users.roles.write')
            row, roles = staff_target(conn,user_id)
            target = dict(row, roles=roles)
            if roles not in ({'admin'}, {'manager'}) or owner_enabled(target) or row['archived_at']:
                error(422,'INVALID_SCOPE')
            if body.b3d_download and (row['account_status']!='active' or not can_design(conn,target)):
                error(422,'B3D_REQUIRES_CONSTRUCTOR')
            if body.b3d_download != (B3D_DOWNLOAD in customer_grants(conn,user_id)):
                if body.b3d_download:
                    grant(conn,user_id=user_id,permission=B3D_DOWNLOAD,scope='own',actor=actor['user_id'])
                else:
                    conn.execute("""UPDATE mf_permission_grants SET revoked_at=now() WHERE user_id=%s
                        AND permission=%s AND scope_type='own' AND revoked_at IS NULL""",(user_id,B3D_DOWNLOAD))
                record_event(conn,settings,actor=actor['user_id'],object_type='user',object_id=user_id,
                             action='permission.granted' if body.b3d_download else 'permission.revoked',
                             reason=B3D_DOWNLOAD)
            return body.model_dump()

    @api.put('/admin/staff/{user_id}/role')
    def set_role(user_id: UUID, body: Role, request: Request):
        with transaction(settings) as conn:
            user = admin(conn,request,'users.roles.write')
            _, old_roles = staff_target(conn,user_id)
            if old_roles!={body.role} and (old_roles.intersection(DOCUMENT_TASKS) or body.role in DOCUMENT_TASKS or 'production' in old_roles):
                conn.execute('DELETE FROM mf_workshop_documents WHERE recipient_id=%s',(user_id,))
            conn.execute('DELETE FROM mf_user_roles WHERE user_id=%s',(user_id,))
            conn.execute('INSERT INTO mf_user_roles VALUES (%s,%s)',(user_id,body.role))
            # A role change must not carry old grants into a more privileged scope.
            conn.execute('UPDATE mf_permission_grants SET revoked_at=now() WHERE user_id=%s AND revoked_at IS NULL',(user_id,))
            record_event(conn,settings,actor=user['user_id'],action='staff.role.changed',object_type='user',object_id=user_id,reason='Role '+','.join(sorted(old_roles))+' -> '+body.role+'; previous grants revoked')
            return {'role':body.role}

    @api.post('/admin/staff/{user_id}/grants',status_code=201)
    def add_grant(user_id: UUID, body: AccessGrant, request: Request):
        with transaction(settings) as conn:
            user = admin(conn,request,'users.roles.write')
            _, roles = staff_target(conn,user_id)
            if body.permission == B3D_DOWNLOAD:
                error(422,'INVALID_SCOPE')
            if '*' in body.permission or not conn.execute('SELECT 1 FROM mf_permissions WHERE permission=%s',(body.permission,)).fetchone():
                error(422,'UNKNOWN_PERMISSION')
            if (body.scope_type=='all' and roles != {'admin'}) or ('service_agent' in roles) or roles.intersection(DOCUMENT_TASKS):
                error(422,'INVALID_SCOPE')
            if (body.scope_type in {'order','job'}) != (body.scope_id is not None):
                error(422,'INVALID_SCOPE')
            if body.scope_type=='assigned' and roles != {'manager'}:
                error(422,'INVALID_SCOPE')
            if body.scope_type=='order' and not conn.execute('SELECT 1 FROM mf_orders WHERE order_id=%s',(body.scope_id,)).fetchone():
                error(422,'INVALID_SCOPE')
            if body.scope_type=='job':
                try:
                    job_id=UUID(body.scope_id)
                except ValueError:
                    error(422,'INVALID_SCOPE')
                if roles != {'production'} or not conn.execute('SELECT 1 FROM mf_production_jobs WHERE job_id=%s',(job_id,)).fetchone():
                    error(422,'INVALID_SCOPE')
            gid = grant(conn,user_id=user_id,permission=body.permission,scope=body.scope_type,scope_id=body.scope_id,actor=user['user_id'])
            record_event(conn,settings,actor=user['user_id'],action='permission.granted',object_type='grant',object_id=gid,reason='Explicit permission and scope')
            return {'grant_id':gid}

    @api.delete('/admin/staff/{user_id}/grants/{grant_id}',status_code=204)
    def revoke_grant(user_id: UUID, grant_id: UUID, request: Request):
        with transaction(settings) as conn:
            user = admin(conn,request,'users.roles.write')
            staff_target(conn,user_id)
            if not conn.execute('''UPDATE mf_permission_grants SET revoked_at=now() WHERE user_id=%s AND grant_id=%s
                AND revoked_at IS NULL RETURNING grant_id''',(user_id,grant_id)).fetchone():
                error(404,'GRANT_NOT_FOUND')
            record_event(conn,settings,actor=user['user_id'],action='permission.revoked',object_type='grant',object_id=grant_id,reason='Grant revoked')

    @api.put('/admin/staff/{user_id}/state')
    def state(user_id: UUID, body: AccountState, request: Request):
        with transaction(settings) as conn:
            user = admin(conn,request,'users.roles.write')
            staff_target(conn,user_id)
            conn.execute('UPDATE mf_users SET account_status=%s,updated_at=now() WHERE user_id=%s',(body.status,user_id))
            if body.status=='blocked':
                conn.execute('UPDATE mf_sessions SET revoked_at=now() WHERE user_id=%s AND revoked_at IS NULL',(user_id,))
            record_event(conn,settings,actor=user['user_id'],action='staff.blocked' if body.status=='blocked' else 'staff.unblocked',
                         object_type='user',object_id=user_id,reason='Account state changed')
            return {'account_status':body.status}

    @api.get('/admin/audit')
    def audit(request: Request):
        with transaction(settings) as conn:
            admin(conn,request,'audit.read')
            return {'items':conn.execute('SELECT * FROM mf_audit ORDER BY created_at DESC LIMIT 200').fetchall()}

    def download(conn,user,file_id,head):
        row = conn.execute('SELECT * FROM mf_files WHERE file_id=%s',(file_id,)).fetchone()
        if not row:
            error(404,'FILE_NOT_FOUND')
        from .attachment_api import attachment,download as attachment_download
        if row['kind']=='attachment' or attachment(conn,file_id):
            return attachment_download(conn,settings,user,file_id,head)
        # Internal is a server-controlled classification, independent of name/MIME/URL query.
        if row['classification']=='internal' and 'client' in user['roles']:
            error(403,'PERMISSION_DENIED')
        permission = {'oblx':'orders.oblx.read','source':'files.source.read','preliminary_pdf':'files.preliminary_pdf.read'}.get(row['kind'])
        if not permission or row['status']!='ready' or not row['order_id']:
            error(403,'PERMISSION_DENIED')
        require(conn,user,permission,order_id=row['order_id'],job_id=row['job_id'],file_kind=row['kind'])
        if user['roles']=={'client'} and row['kind']=='source' and (row['created_by']!=user['user_id'] or row['job_id']):
            error(403,'PERMISSION_DENIED')
        if row['kind']=='preliminary_pdf':
            from .document_service import download as document_download
            # No legacy alias can bypass document binding or the current role/scope policy.
            return document_download(conn,settings,user,file_id,head)
        if row['kind']=='oblx':
            verified(user)
        data = read_verified(conn,VolumeStore(settings.storage_root),file_id)
        record_event(conn,settings,actor=user['user_id'],action='file.accessed',object_type='file',object_id=file_id,reason='Authorized private download')
        # Never inline active HTML/SVG or honor user-supplied MIME. Range returns full 200 after authorization.
        return Response(b'' if head else data,media_type='application/octet-stream',
                        headers={'Content-Disposition':'attachment; filename="private-artifact.bin"',
                                 'Content-Length':str(len(data)),'Accept-Ranges':'none'})

    @api.api_route('/files/{file_id}',methods=['GET','HEAD'])
    @api.api_route('/files/{file_id}/download',methods=['GET','HEAD'])
    @api.api_route('/files/{file_id}/preview',methods=['GET','HEAD'])
    def file(file_id: UUID, request: Request):
        with transaction(settings) as conn:
            return download(conn,identity(conn,request),file_id,request.method=='HEAD')

    @api.api_route('/orders/{order_id}/oblx',methods=['GET','HEAD'])
    def oblx(order_id: str, request: Request):
        with transaction(settings) as conn:
            user = identity(conn,request)
            if 'client' in user['roles']:
                error(403,'PERMISSION_DENIED')
            row = conn.execute("SELECT f.file_id FROM mf_files f WHERE f.order_id=%s AND f.kind='oblx' AND f.status='ready' AND NOT EXISTS (SELECT 1 FROM mf_order_attachments a WHERE a.file_id=f.file_id) ORDER BY f.created_at DESC LIMIT 1",(order_id,)).fetchone()
            if not row:
                error(404,'FILE_NOT_FOUND')
            return download(conn,user,row['file_id'],request.method=='HEAD')
    return api
