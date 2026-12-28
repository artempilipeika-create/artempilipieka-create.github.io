"""Private, owner-scoped documents, outside sales and production snapshots."""
import base64
import binascii
from io import BytesIO
from urllib.parse import quote
from uuid import UUID

from fastapi import Request, Response
from PIL import Image, UnidentifiedImageError
from pydantic import Field

from .auth_api import StrictModel
from .db import transaction
from .events import record_event
from .security import error

MAX = 8 * 1024 * 1024
LIMIT = 48 * 1024 * 1024
COLUMNS = 'file_id,name,media,octet_length(content) AS size,created_at,removed_at'


class Upload(StrictModel):
    file_id: UUID
    name: str = Field(min_length=1,max_length=160)
    data: str = Field(min_length=1,max_length=4*((MAX+2)//3))


def validate_file(body):
    name = body.name.strip()
    if not name or any(ord(c) < 32 or c in '/\\' for c in name):
        error(422,'CARD_FILE_INVALID')
    try:
        data = base64.b64decode(body.data,validate=True)
    except (ValueError,binascii.Error):
        error(422,'CARD_FILE_INVALID')
    if not data or len(data)>MAX:
        error(422,'CARD_FILE_INVALID')
    ext = name.rsplit('.',1)[-1].lower()
    if ext=='pdf' and data.startswith(b'%PDF-') and b'%%EOF' in data[-2048:]:
        return name,'application/pdf',data
    try:
        with Image.open(BytesIO(data),formats=['JPEG','PNG','WEBP']) as picture:
            if picture.width*picture.height>40_000_000 or getattr(picture,'is_animated',False):
                error(422,'CARD_FILE_INVALID')
            if picture.format != {'jpg':'JPEG','jpeg':'JPEG','png':'PNG','webp':'WEBP'}.get(ext):
                error(422,'CARD_FILE_INVALID')
            media = 'image/'+picture.format.lower()
            picture.verify()
    except (OSError,ValueError,SyntaxError,Image.DecompressionBombError,UnidentifiedImageError):
        error(422,'CARD_FILE_INVALID')
    return name,media,data


def register(api, settings, managed):
    @api.get('/attachments')
    def files(project_id:UUID,request:Request):
        with transaction(settings) as conn:
            managed(conn,settings,request,project_id)
            return {'items':conn.execute(f"""SELECT {COLUMNS} FROM mf_project_card_files WHERE project_id=%s
                        ORDER BY created_at DESC,file_id""",(project_id,)).fetchall()}

    @api.post('/attachments',status_code=201)
    def upload(project_id:UUID,body:Upload,request:Request):
        with transaction(settings) as conn:
            managed(conn,settings,request,project_id)
        name,media,data=validate_file(body)
        with transaction(settings) as conn:
            user,_=managed(conn,settings,request,project_id,lock=True)
            prior=conn.execute(f"""SELECT {COLUMNS},content FROM mf_project_card_files
                                 WHERE project_id=%s AND file_id=%s""",(project_id,body.file_id)).fetchone()
            if prior:
                if prior['name']!=name or bytes(prior.pop('content'))!=data or prior['removed_at']:
                    error(409,'CARD_FILE_CHANGED')
                return prior
            usage=conn.execute("""SELECT coalesce(sum(octet_length(content)),0) AS size,count(*) AS n
                              FROM mf_project_card_files WHERE project_id=%s""",(project_id,)).fetchone()
            if usage['size']+len(data)>LIMIT or usage['n']>=80:
                error(422,'CARD_FILE_LIMIT')
            item=conn.execute(f"""INSERT INTO mf_project_card_files(project_id,file_id,uploaded_by,name,media,content)
                   VALUES(%s,%s,%s,%s,%s,%s) RETURNING {COLUMNS}""",
                   (project_id,body.file_id,user['user_id'],name,media,data)).fetchone()
            record_event(conn,settings,actor=user['user_id'],action='3d.sales.attachment.added',object_type='3d_project',
                         object_id=project_id,reason='Private project file attached')
            return item

    @api.get('/attachments/{file_id}')
    def download(project_id:UUID,file_id:UUID,request:Request):
        with transaction(settings) as conn:
            managed(conn,settings,request,project_id)
            item=conn.execute("""SELECT name,media,content FROM mf_project_card_files
                WHERE project_id=%s AND file_id=%s AND removed_at IS NULL""",(project_id,file_id)).fetchone()
            if not item:
                error(404,'CARD_FILE_NOT_FOUND')
        return Response(bytes(item['content']),media_type=item['media'],headers={
            'Content-Disposition':"attachment; filename*=UTF-8''"+quote(item['name'],safe=''),
            'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
            'Content-Security-Policy':"sandbox; default-src 'none'"})

    @api.post('/attachments/{file_id}/{action}')
    def archive_file(project_id:UUID,file_id:UUID,action:str,request:Request):
        if action not in ('archive','restore'):
            error(404,'CARD_FILE_NOT_FOUND')
        with transaction(settings) as conn:
            user,_=managed(conn,settings,request,project_id,lock=True)
            row=conn.execute(f"""UPDATE mf_project_card_files SET removed_at=CASE
                     WHEN %s THEN coalesce(removed_at,now()) ELSE NULL END WHERE project_id=%s AND file_id=%s
                     RETURNING {COLUMNS}""",(action=='archive',project_id,file_id)).fetchone()
            if not row:
                error(404,'CARD_FILE_NOT_FOUND')
            if action=='archive':
                conn.execute('DELETE FROM mf_workshop_documents WHERE project_id=%s AND file_id=%s',(project_id,file_id))
            record_event(conn,settings,actor=user['user_id'],action='3d.sales.attachment.'+action,
                         object_type='3d_project',object_id=project_id,reason='Private project file '+action)
            return row
