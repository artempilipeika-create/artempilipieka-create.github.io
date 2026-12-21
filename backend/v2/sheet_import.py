"""Append-only board batches. No price, mapping or existing variant can be edited here."""
import base64
import hashlib
import io
import re
from uuid import UUID

from PIL import Image
from pydantic import Field, model_validator

from . import catalogue
from .auth_api import StrictModel
from .bazis_catalogue import Snapshot, PROFILE
from .files import save_private_file
from .material_visuals import visual_manufacturer, visual_metadata
from .security import error
from .storage import VolumeStore


def key(value):
    return re.sub(r'\s+', '', str(value or '')).upper().translate(str.maketrans('АКНЕСТУМВРОХ', 'AKHECTYMBPOX'))


def decor_key(item):
    brand = visual_manufacturer(item) or key(item.get('manufacturer'))
    raw = item.get('decor') or re.sub(r'\s*\(\s*(?:10|16|18)\s*(?:мм)?\s*\)$', '', str(item.get('article') or ''), flags=re.I)
    code = key(raw)
    return brand, code.lstrip('0') if brand == 'ULTRADECOR' else code


class BoardBatch(StrictModel):
    snapshot: Snapshot
    images: dict[str, str] = Field(default_factory=dict, max_length=100)
    expected: UUID | None = None

    @model_validator(mode='after')
    def unpriced(self):
        cards = self.snapshot.cards
        if (len(cards)>200 or set(self.images)-{str(c.bazis_id) for c in cards}
                or sum(map(len, self.images.values()))>8*1024*1024):
            raise ValueError('Некорректный пакет текстур')
        for c in cards:
            if (c.family!='board' or not c.decor or not c.article or not c.name.startswith('ЛДСП ')
                    or key(c.manufacturer) not in {'BYSPAN','EGGER','ULTRADECOR','EXTRAVERT'}
                    or c.thickness not in (10,16) or c.amount is not None or c.unit!='m2'
                    or (c.length,c.width)!=(2800,2070) or c.classes!=['M1'] or c.decor_matches):
                raise ValueError('Только ЛДСП 10 и 16 мм без цен')
        return self


def inspect_image(encoded):
    try:
        if len(encoded)>700000:
            raise ValueError
        data = base64.b64decode(encoded, validate=True)
        with Image.open(io.BytesIO(data), formats=('JPEG','PNG')) as im:
            if im.width*im.height>16000000 or getattr(im,'n_frames',1)!=1:
                raise ValueError
            ext = {'JPEG':'jpg','PNG':'png'}[im.format]
            im.verify()
        return data, ext
    except (ValueError, KeyError, OSError, Image.DecompressionBombError, SyntaxError):
        error(422,'INVALID_BOARD_IMAGE')


def additions(cards, current):
    ids, articles, sizes, sources = set(), set(), set(), {}
    for item in current:
        if item.get('bazis_id'):
            ids.add(str(item['bazis_id']))
        if item.get('article'):
            articles.add(key(item['article']))
        if item.get('family')!='board':
            continue
        d = decor_key(item)
        sizes.add((d, float(item.get('thickness') or 0)))
        if item.get('thickness') and float(item['thickness'])==18 and d not in sources:
            visual = visual_metadata(item)
            if visual:
                sources[d] = visual
    create, skipped, visuals = [], [], {}
    for c in cards:
        d = decor_key(c.model_dump())
        identity = d, int(c.thickness)
        if str(c.bazis_id) in ids or key(c.article) in articles or identity in sizes:
            skipped.append(c.article)
            continue
        create.append(c)
        ids.add(str(c.bazis_id))
        articles.add(key(c.article))
        sizes.add(identity)
        if d in sources:
            visuals[c.bazis_id] = sources[d]
    return create, skipped, visuals


def apply(conn, settings, actor, body):
    conn.execute('SELECT pg_advisory_xact_lock(%s)',(catalogue.CATALOGUE_LOCK,))
    base = catalogue.active(conn)
    if not base or body.expected and body.expected!=base:
        error(409,'CATALOGUE_BASE_CHANGED')
    current = catalogue.items(conn,base)
    cards, skipped, visuals = additions(body.snapshot.cards,current)
    images = {c.bazis_id:inspect_image(body.images[str(c.bazis_id)]) for c in cards if str(c.bazis_id) in body.images}
    result = dict(release=base, add=[c.article for c in cards], skip=skipped, written=0,
                  visual=sum(bool(c.swatch or c.bazis_id in visuals or c.bazis_id in images) for c in cards))
    if not cards or not body.expected:
        return result
    snapshot = body.snapshot.model_copy(update={'cards':cards})
    data = snapshot.model_dump_json(exclude_none=True).encode()
    digest = hashlib.sha256(data).hexdigest()
    namespace = 'sheets_'+digest[:32]
    if any(item.get('source_namespace')==namespace for item in current):
        error(409,'BOARD_NAMESPACE_CONFLICT')
    store = VolumeStore(settings.storage_root)
    def save(raw, name, mime):
        return save_private_file(settings,store,actor=actor,data=raw,name=name,kind='internal',mime=mime)
    saved = {}
    for mid, (raw, ext) in images.items():
        if raw not in saved:
            saved[raw] = save(raw,'sheet-visual.'+ext,'image/jpeg' if ext=='jpg' else 'image/png')
        url = f'/api/v2/catalogue/board-texture/{saved[raw]}.{ext}'
        visuals[mid] = dict(texture_url=url,preview_url=url,visual_status='USER_TEXTURE',
                            texture_size_mm=[2800,2070],scale_confirmed=False,source_kind='board_import')
    source = save(data,'boards.json','application/json')
    workbook = {'sha256':digest,'snapshot':snapshot,'board_visuals':visuals}
    batch = catalogue.ingest(conn,settings,actor,source,workbook,namespace,{'mode':PROFILE})
    if batch['report']['dispositions']['published']!=len(cards):
        error(409,'BOARD_IMPORT_CONFLICT')
    release = catalogue.publish(conn,settings,actor,batch['import_id'],'ЛДСП 10 и 16 мм · только новые артикулы',False,base)
    new = catalogue.items(conn,release['release_id'])
    by_id = {i.get('variant_id') or i.get('edge_id'):i for i in new}
    if len(new)!=len(current)+len(cards) or any(by_id.get(i.get('variant_id') or i.get('edge_id'))!=i for i in current):
        error(409,'BOARD_CATALOGUE_CONFLICT')
    return {**result, 'release':release['release_id'],'written':len(cards)}
