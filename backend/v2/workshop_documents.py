"""Only files explicitly assigned by the project owner. No access to project data."""
from typing import Literal
from uuid import UUID,uuid4
from urllib.parse import quote

from fastapi import Request,Response
from pydantic import Field

from .auth_api import StrictModel
from .db import transaction
from .events import record_event
from .security import identity,verified,error


class Assignment(StrictModel):
    recipient: UUID
    file_id: UUID
    work_type: Literal['measure','factory','assembly','install']
    version: int = Field(strict=True,ge=1)


PATH='/3d-projects/{project_id}/sales/workshop-files'
ELIGIBLE="""u.account_status='active' AND u.archived_at IS NULL AND u.email_verified_at IS NOT NULL
    AND EXISTS (SELECT 1 FROM mf_user_roles r WHERE r.user_id=u.user_id AND r.role='production')
    AND NOT EXISTS (SELECT 1 FROM mf_user_roles r WHERE r.user_id=u.user_id AND r.role<>'production')"""
VISIBLE=""" FROM mf_workshop_documents d JOIN mf_3d_projects p ON p.project_id=d.project_id
    JOIN mf_project_card_files f ON (f.project_id,f.file_id)=(d.project_id,d.file_id)
    JOIN mf_users u ON u.user_id=d.recipient_id
    WHERE d.recipient_id=%s AND p.archived_at IS NULL AND f.removed_at IS NULL
    AND d.project_version=p.version AND """+ELIGIBLE


def employee(c,request):
    actor=identity(c,request)
    verified(actor)
    if actor['roles']!={'production'} or actor['account_status']!='active':
        error(403,'PRODUCTION_ACCOUNT_REQUIRED')
    return actor['user_id']


def register(api,settings,managed):
    @api.get(PATH)
    def assigned(project_id:UUID,request:Request):
        with transaction(settings) as c:
            _,p=managed(c,settings,request,project_id)
            records=c.execute("""SELECT d.assignment_id AS id,d.file_id,d.work_type,d.project_version AS version,
                          u.email AS recipient FROM mf_workshop_documents d JOIN mf_users u ON u.user_id=d.recipient_id
                          WHERE d.project_id=%s ORDER BY d.assigned_at DESC""",(project_id,)).fetchall()
            return dict(version=p['version'],items=records)

    @api.post(PATH,status_code=201)
    def assign(project_id:UUID,body:Assignment,request:Request):
        with transaction(settings) as c:
            actor,p=managed(c,settings,request,project_id,lock=True)
            if p['version']!=body.version:
                error(409,'PROJECT_CHANGED')
            staff=c.execute('SELECT u.email FROM mf_users u WHERE u.user_id=%s AND '+ELIGIBLE,
                            (body.recipient,)).fetchone()
            file=c.execute("""SELECT media FROM mf_project_card_files
                    WHERE project_id=%s AND file_id=%s AND removed_at IS NULL""",(project_id,body.file_id)).fetchone()
            if not staff or not file:
                error(404,'WORKSHOP_DOCUMENT_NOT_FOUND')
            if body.work_type!='measure' and file['media']!='application/pdf':
                error(422,'WORKSHOP_PDF_REQUIRED')
            saved=c.execute("""INSERT INTO mf_workshop_documents
                    (assignment_id,project_id,file_id,recipient_id,work_type,project_version)
                    VALUES(%s,%s,%s,%s,%s,%s)
                    ON CONFLICT(project_id,file_id,recipient_id,work_type) DO NOTHING
                    RETURNING assignment_id AS id,file_id,work_type,project_version AS version""",
                    (uuid4(),project_id,body.file_id,body.recipient,body.work_type,p['version'])).fetchone()
            if not saved:
                error(409,'WORKSHOP_FILE_ALREADY_ASSIGNED')
            record_event(c,settings,actor=actor['user_id'],action='3d.sales.file.assigned',
                         object_type='3d_project',object_id=project_id,version=body.version,
                         reason='Staff document assigned: '+body.work_type)
            return {**saved,'recipient':staff['email']}

    @api.post(PATH+'/{assignment_id}/revoke')
    def revoke(project_id:UUID,assignment_id:UUID,request:Request):
        with transaction(settings) as c:
            actor,p=managed(c,settings,request,project_id,lock=True)
            if not c.execute("""DELETE FROM mf_workshop_documents WHERE project_id=%s AND assignment_id=%s
                               RETURNING assignment_id""",(project_id,assignment_id)).fetchone():
                error(404,'WORKSHOP_DOCUMENT_NOT_FOUND')
            record_event(c,settings,actor=actor['user_id'],action='3d.sales.file.revoked',
                         object_type='3d_project',object_id=project_id,version=p['version'],
                         reason='Staff document withdrawn')
            return {'id':assignment_id}

    @api.get('/workshop-files')
    def documents(request:Request):
        with transaction(settings) as c:
            uid=employee(c,request)
            rows=c.execute("""SELECT d.assignment_id AS id,d.work_type,d.project_version AS version,
                           d.assigned_at,f.name,f.media,octet_length(f.content) AS size"""+VISIBLE+
                           ' ORDER BY d.assigned_at DESC,d.assignment_id',(uid,)).fetchall()
            return {'items':rows}

    @api.get('/workshop-files/{assignment_id}')
    def download(assignment_id:UUID,request:Request):
        with transaction(settings) as c:
            uid=employee(c,request)
            item=c.execute('SELECT f.name,f.media,f.content'+VISIBLE+' AND d.assignment_id=%s',
                           (uid,assignment_id)).fetchone()
            if not item:
                error(404,'WORKSHOP_DOCUMENT_NOT_FOUND')
        return Response(bytes(item['content']),media_type=item['media'],headers={
            'Content-Disposition':"attachment; filename*=UTF-8''"+quote(item['name'],safe=''),
            'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
            'Content-Security-Policy':"sandbox; default-src 'none'"})
