"""Only files explicitly assigned by the project owner. No access to project data."""
from typing import Literal
from uuid import UUID,uuid4
from urllib.parse import quote

from fastapi import Request,Response
from pydantic import Field

from .auth_api import StrictModel
from .db import transaction
from .events import record_event
from .security import DOCUMENT_TASKS,identity,verified,error
from .project_card_files import Upload,validate_file,LIMIT


class Assignment(StrictModel):
    allow_measurement: bool = Field(default=False,strict=True)
    recipient: UUID
    file_id: UUID
    work_type: Literal['measure','factory','assembly','install']
    version: int = Field(strict=True,ge=1)


class Measurement(StrictModel):
    report_id: UUID
    version: int = Field(strict=True,ge=1)
    measured_size: str = Field(min_length=1,max_length=600)
    comment: str = Field(default='',max_length=1200)
    photo: Upload | None = None


PATH='/3d-projects/{project_id}/sales/workshop-files'
ELIGIBLE="""u.account_status='active' AND u.archived_at IS NULL AND u.email_verified_at IS NOT NULL
    AND r.role IN ('production','surveyor','fabricator','assembler','installer')
    AND NOT EXISTS (SELECT 1 FROM mf_user_roles x WHERE x.user_id=u.user_id AND x.role<>r.role)"""
VISIBLE=""" FROM mf_workshop_documents d JOIN mf_3d_projects p ON p.project_id=d.project_id
    JOIN mf_project_card_files f ON (f.project_id,f.file_id)=(d.project_id,d.file_id)
    JOIN mf_users u ON u.user_id=d.recipient_id
    JOIN mf_user_roles r ON r.user_id=u.user_id
    WHERE d.recipient_id=%s AND p.archived_at IS NULL AND f.removed_at IS NULL
    AND (r.role='production' OR (r.role,d.work_type) IN (('surveyor','measure'),
         ('fabricator','factory'),('assembler','assembly'),('installer','install')))
    AND d.project_version=p.version AND """+ELIGIBLE


def employee(c,request):
    actor=identity(c,request)
    verified(actor)
    if (len(actor['roles'])!=1 or not actor['roles'].intersection({'production',*DOCUMENT_TASKS})
            or actor['account_status']!='active'):
        error(403,'PRODUCTION_ACCOUNT_REQUIRED')
    return actor['user_id']


def register(api,settings,managed):
    @api.get(PATH)
    def assigned(project_id:UUID,request:Request):
        with transaction(settings) as c:
            _,p=managed(c,settings,request,project_id)
            records=c.execute("""SELECT d.assignment_id AS id,d.file_id,d.work_type,d.project_version AS version,
                          d.allow_measurement,u.email AS recipient FROM mf_workshop_documents d JOIN mf_users u ON u.user_id=d.recipient_id
                          WHERE d.project_id=%s ORDER BY d.assigned_at DESC""",(project_id,)).fetchall()
            workers=c.execute("""SELECT u.user_id AS id,u.email AS name,r.role
                  FROM mf_users u JOIN mf_user_roles r USING(user_id) WHERE """+ELIGIBLE+
                  """ ORDER BY lower(u.email),u.user_id LIMIT 500""").fetchall()
            return dict(version=p['version'],items=records,workers=[
                dict(id=w['id'],name=w['name'],task=DOCUMENT_TASKS.get(w['role'])) for w in workers])

    @api.post(PATH,status_code=201)
    def assign(project_id:UUID,body:Assignment,request:Request):
        with transaction(settings) as c:
            actor,p=managed(c,settings,request,project_id,lock=True)
            if p['version']!=body.version:
                error(409,'PROJECT_CHANGED')
            staff=c.execute('SELECT u.email,r.role FROM mf_users u JOIN mf_user_roles r USING(user_id) WHERE u.user_id=%s AND '+ELIGIBLE+' FOR SHARE OF u,r',
                            (body.recipient,)).fetchone()
            file=c.execute("""SELECT media FROM mf_project_card_files
                    WHERE project_id=%s AND file_id=%s AND removed_at IS NULL""",(project_id,body.file_id)).fetchone()
            if not staff or not file or (staff['role']!='production' and DOCUMENT_TASKS.get(staff['role'])!=body.work_type):
                error(404,'WORKSHOP_DOCUMENT_NOT_FOUND')
            if body.work_type!='measure' and file['media']!='application/pdf':
                error(422,'WORKSHOP_PDF_REQUIRED')
            if body.allow_measurement and body.work_type!='measure':
                error(422,'MEASUREMENT_TASK_REQUIRED')
            saved=c.execute("""INSERT INTO mf_workshop_documents
                    (assignment_id,project_id,file_id,recipient_id,work_type,project_version,allow_measurement)
                    VALUES(%s,%s,%s,%s,%s,%s,%s)
                    ON CONFLICT(project_id,file_id,recipient_id,work_type) DO NOTHING
                    RETURNING assignment_id AS id,file_id,work_type,project_version AS version,allow_measurement""",
                    (uuid4(),project_id,body.file_id,body.recipient,body.work_type,p['version'],body.allow_measurement)).fetchone()
            if not saved:
                error(409,'WORKSHOP_FILE_ALREADY_ASSIGNED')
            record_event(c,settings,actor=actor['user_id'],action='3d.sales.file.assigned',
                         object_type='3d_project',object_id=project_id,version=body.version,
                         reason='Staff document assigned: '+body.work_type+(' with measurement submission' if body.allow_measurement else ''))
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
                           d.allow_measurement,d.assigned_at,f.name,f.media,octet_length(f.content) AS size"""+VISIBLE+
                           ' ORDER BY d.assigned_at DESC,d.assignment_id',(uid,)).fetchall()
            for row in rows:
                if not row['allow_measurement']:
                    del row['allow_measurement']
            return {'items':rows}

    @api.get('/3d-projects/{project_id}/sales/measurements')
    def received(project_id:UUID,request:Request):
        with transaction(settings) as c:
            _,p=managed(c,settings,request,project_id)
            records=c.execute("""SELECT m.report_id AS id,m.measured_size,m.comment,m.created_at,
                   m.project_version AS version,u.email AS author,f.name AS document,
                   CASE WHEN pic.removed_at IS NULL THEN m.photo_id END AS photo_id
                   FROM mf_workshop_measurements m JOIN mf_users u ON u.user_id=m.author_id
                   JOIN mf_project_card_files f ON (f.project_id,f.file_id)=(m.project_id,m.source_file)
                   LEFT JOIN mf_project_card_files pic ON (pic.project_id,pic.file_id)=(m.project_id,m.photo_id)
                   WHERE m.project_id=%s ORDER BY m.created_at DESC,m.report_id""",(project_id,)).fetchall()
            return {'version':p['version'],'items':records}

    @api.post('/workshop-files/{assignment_id}/measurements',status_code=201)
    def submit(assignment_id:UUID,body:Measurement,request:Request):
        query="""SELECT d.project_id,d.file_id,d.project_version"""+VISIBLE+"""
                 AND d.assignment_id=%s AND d.work_type='measure' AND d.allow_measurement
                 AND d.project_version=%s"""
        with transaction(settings) as c:
            uid=employee(c,request)
            if not c.execute(query,(uid,assignment_id,body.version)).fetchone():
                error(404,'WORKSHOP_DOCUMENT_NOT_FOUND')
        size=body.measured_size.strip()
        note=body.comment.strip()
        if not size or not any(ch.isdecimal() for ch in size) or '\x00' in size+note:
            error(422,'MEASUREMENT_INVALID')
        photo=validate_file(body.photo) if body.photo else None
        if photo and not photo[1].startswith('image/'):
            error(422,'MEASUREMENT_PHOTO_REQUIRED')
        with transaction(settings) as c:
            # A revocation, project edit or archived file invalidates an in-flight response.
            if employee(c,request)!=uid:
                error(403,'PRODUCTION_ACCOUNT_REQUIRED')
            task=c.execute(query+' FOR UPDATE OF p,d,f',(uid,assignment_id,body.version)).fetchone()
            if not task:
                error(404,'WORKSHOP_DOCUMENT_NOT_FOUND')
            pid=task['project_id']
            previous=c.execute("""SELECT m.author_id,m.assignment_id,m.measured_size,m.comment,m.photo_id,
                     f.name,f.media,f.content FROM mf_workshop_measurements m
                     LEFT JOIN mf_project_card_files f ON (f.project_id,f.file_id)=(m.project_id,m.photo_id)
                     WHERE m.project_id=%s AND m.report_id=%s""",(pid,body.report_id)).fetchone()
            if previous:
                prior_photo=(previous['name'],previous['media'],bytes(previous['content'])) if previous['photo_id'] else None
                if (previous['author_id'],previous['assignment_id'],previous['measured_size'],previous['comment'],prior_photo)!=(uid,assignment_id,size,note,photo):
                    error(409,'MEASUREMENT_CHANGED')
                return {'id':body.report_id}
            total=c.execute('SELECT count(*) AS n FROM mf_workshop_measurements WHERE project_id=%s',(pid,)).fetchone()
            if total['n']>=250:
                error(422,'MEASUREMENT_LIMIT')
            photo_id=None
            if photo:
                usage=c.execute("""SELECT coalesce(sum(octet_length(content)),0) AS size,count(*) AS n
                                   FROM mf_project_card_files WHERE project_id=%s""",(pid,)).fetchone()
                if usage['size']+len(photo[2])>LIMIT or usage['n']>=80:
                    error(422,'CARD_FILE_LIMIT')
                photo_id=uuid4()
                c.execute("""INSERT INTO mf_project_card_files(project_id,file_id,uploaded_by,name,media,content)
                             VALUES(%s,%s,%s,%s,%s,%s)""",(pid,photo_id,uid,*photo))
            c.execute("""INSERT INTO mf_workshop_measurements(project_id,report_id,assignment_id,source_file,
                         author_id,project_version,measured_size,comment,photo_id)
                         VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                      (pid,body.report_id,assignment_id,task['file_id'],uid,body.version,size,note,photo_id))
            record_event(c,settings,actor=uid,action='3d.sales.measurement.received',object_type='3d_project',
                         object_id=pid,version=body.version,reason='Measurement delivered to owner')
            return {'id':body.report_id}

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
