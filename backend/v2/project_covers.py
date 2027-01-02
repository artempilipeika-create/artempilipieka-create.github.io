"""Owner-only desk metadata. Snapshots never become part of scene JSON or a sales release."""
import base64
import binascii
from io import BytesIO
from typing import Literal
from uuid import UUID

from fastapi import Request, Response
from PIL import Image
from pydantic import Field

from .auth_api import StrictModel
from .constructor_access import require_design
from .db import transaction
from .security import error, identity


Kind = Literal['kitchen', 'wardrobe', 'coupe', 'dressing', 'other']
Preset = Literal['auto', 'kitchen', 'wardrobe', 'coupe', 'dressing', 'other']


class DeskStart(StrictModel):
    product_kind: Kind
    preset: Preset = 'auto'
    client_name: str = Field(default='', max_length=160)
    order_reference: str = Field(default='', max_length=80)


class Preference(StrictModel):
    preset: Preset | None = None
    favorite: bool | None = Field(default=None, strict=True)


class Snapshot(StrictModel):
    version: int = Field(ge=1)
    preview: str = Field(min_length=8, max_length=327680)
    alternate: str | None = Field(default=None, min_length=8, max_length=327680)


def start(conn, user, pid, desk):
    conn.execute('''INSERT INTO mf_3d_project_covers(project_id, product_kind, preset)
                    VALUES(%s,%s,%s)''', (pid, desk.product_kind, desk.preset))
    if desk.client_name or desk.order_reference:
        from .project_sales import can_price, load_sales, save_sales
        if not (set(user['roles']) & {'manager', 'admin'} and can_price(user)):
            error(403, 'MANAGER_ESTIMATE_REQUIRED')
        document = load_sales(conn, pid)
        document['card'].update(client_name=desk.client_name.strip(),
                                order_reference=desk.order_reference.strip())
        save_sales(conn, pid, document)


def copy_cover(conn, source, pid, version):
    conn.execute('''INSERT INTO mf_3d_project_covers(project_id, product_kind, preset, scene_version, preview, alternate)
        SELECT %s, product_kind, preset, CASE WHEN scene_version=%s THEN %s END,
            CASE WHEN scene_version=%s THEN preview END, CASE WHEN scene_version=%s THEN alternate END
        FROM mf_3d_project_covers WHERE project_id=%s''',
        (pid, source['version'], version, source['version'], source['version'], source['project_id']))


def clean_image(encoded):
    # Bound decoded pixel count before loading. Drop metadata and trailing bytes.
    try:
        data = base64.b64decode(encoded, validate=True)
        with Image.open(BytesIO(data), formats=['JPEG']) as image:
            if not (256 <= image.width <= 1024 and 160 <= image.height <= 768):
                raise ValueError()
            rgb = image.convert('RGB')
            rgb.info.clear()
            for quality in (87, 72, 50):
                buf = BytesIO()
                rgb.save(buf, format='JPEG', quality=quality)
                if buf.tell() <= 245760:
                    return buf.getvalue()
    except (ValueError, OSError, binascii.Error, Image.DecompressionBombError):
        pass
    error(400, 'INVALID_3D_PREVIEW')


def owned(conn, request, project_id, *, lock=False):
    user = identity(conn, request)
    require_design(conn, user)
    row = conn.execute('''SELECT version, (scene->'items'->0 IS NOT NULL) AS has_items
        FROM mf_3d_projects WHERE project_id=%s AND owner_user_id=%s AND archived_at IS NULL'''
        + (' FOR UPDATE' if lock else ''), (project_id, user['user_id'])).fetchone()
    if not row:
        error(404, 'PROJECT_3D_NOT_FOUND')
    return row


def register(api, settings):
    @api.patch('/3d-projects/{project_id}/cover')
    def preference(project_id: UUID, body: Preference, request: Request):
        with transaction(settings) as conn:
            owned(conn, request, project_id, lock=True)
            return conn.execute('''INSERT INTO mf_3d_project_covers(project_id, preset, favorite)
                VALUES(%s,COALESCE(%s,'auto'),COALESCE(%s,false))
                ON CONFLICT(project_id) DO UPDATE SET
                    preset=COALESCE(%s,mf_3d_project_covers.preset),
                    favorite=COALESCE(%s,mf_3d_project_covers.favorite)
                RETURNING preset, favorite''',
                (project_id, body.preset, body.favorite, body.preset, body.favorite)).fetchone()

    @api.post('/3d-projects/{project_id}/cover', status_code=204)
    def snapshot(project_id: UUID, body: Snapshot, request: Request):
        with transaction(settings) as conn:
            row = owned(conn, request, project_id)
            if row['version'] != body.version or not row['has_items']:
                error(409, 'PROJECT_3D_VERSION_CONFLICT')
            preview = clean_image(body.preview)
            alternate = clean_image(body.alternate) if body.alternate else None
            # Recheck under the same row lock as save/archive, after decoding.
            if owned(conn, request, project_id, lock=True)['version'] != body.version:
                error(409, 'PROJECT_3D_VERSION_CONFLICT')
            conn.execute('''INSERT INTO mf_3d_project_covers(project_id,scene_version,preview,alternate)
                VALUES(%s,%s,%s,%s) ON CONFLICT(project_id) DO UPDATE SET
                scene_version=EXCLUDED.scene_version,preview=EXCLUDED.preview,alternate=EXCLUDED.alternate''',
                (project_id, body.version, preview, alternate))
        return Response(status_code=204)

    @api.get('/3d-projects/{project_id}/cover')
    def picture(project_id: UUID, version: int, request: Request, alternate: bool=False):
        with transaction(settings) as conn:
            user = identity(conn, request)
            require_design(conn, user)
            row = conn.execute('''SELECT CASE WHEN %s THEN c.alternate ELSE c.preview END AS image
                FROM mf_3d_projects p JOIN mf_3d_project_covers c USING(project_id)
                WHERE p.project_id=%s AND p.owner_user_id=%s AND p.archived_at IS NULL
                    AND c.scene_version=p.version AND p.version=%s''',
                (alternate, project_id, user['user_id'], version)).fetchone()
            if not row or not row['image']:
                error(404, 'PROJECT_3D_COVER_NOT_FOUND')
            return Response(bytes(row['image']), media_type='image/jpeg',
                            headers={'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'})
