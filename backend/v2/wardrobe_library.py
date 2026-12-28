"""Private, editable wardrobe templates. Never store scene positions, orders or exports."""
import json
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Query, Request
from pydantic import Field, StringConstraints, model_validator

from .assistant_model import (
    CarcassDesign, DrawerBank, Gap, LightingLine, LockIndex, NicheSplit, PanelCutKey,
    PanelCutList, PanelOpenings, ShelfLevel, ShelfValue, WardrobeFitting, WardrobeRod,
    SurroundUpper, WardrobeFitKey, WardrobePartFit,
)
from .auth_api import StrictModel
from .constructor_access import require_design
from .db import transaction
from .security import error, identity, verified
from .panel_tapes import PanelTape
from .panel_grain import PanelGrain

Kind = Literal['wardrobe', 'section', 'kitchen', 'dresser', 'desk', 'mezzanine', 'module']
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Version = Annotated[int, Field(ge=1, le=2147483647)]
Level = Annotated[int, Field(ge=0, le=10, strict=True)]


class PanelFinish(StrictModel):
    # Only manual differences from the generated panel. Bindings use new part IDs.
    thickness: float = Field(ge=3, le=40, allow_inf_nan=False)
    role: Literal['body', 'back', 'front', 'drawer', 'metal']
    material: UUID | None = None
    name: str | None = Field(default=None, min_length=1, max_length=160)
    production_note: str | None = Field(default=None, max_length=2000)
    edges: str | None = Field(default=None, pattern=r'^[01-]{4}$')
    edge_mm: Literal[0.4, 0.8, 1, 2, 3] | None = None
    mounting: Literal['sekura-95388', 'none'] | None = None
    tapes: list[PanelTape | None] | None = Field(default=None,min_length=4,max_length=4)
    grain: PanelGrain | None = None


class Product(StrictModel):
    name: Name
    spec: CarcassDesign
    materials: dict[Literal['body', 'back', 'front', 'drawer', 'metal', 'plinth'], UUID]
    finishes: dict[PanelCutKey, PanelFinish] = Field(default_factory=dict, max_length=100)


class Wardrobe(Product):
    kind: Literal['wardrobe']

    @model_validator(mode='after')
    def wardrobe_only(self):
        spec = self.spec
        if spec.recipe not in ('shelves', 'divided') or spec.desk or spec.dresser or spec.workshop or any(
                k.startswith('kitchen') for k in spec.model_fields_set):
            raise ValueError('Нужен распашной шкаф.')
        if 'body' not in self.materials or spec.back and 'back' not in self.materials:
            raise ValueError('Проверьте материалы шкафа.')
        return self


class Furniture(Product):
    kind: Literal['desk','dresser']

    @model_validator(mode='after')
    def matching_design(self):
        spec = self.spec
        if (spec.workshop or spec.kitchenModel or not getattr(spec, self.kind)
                or bool(spec.desk) == bool(spec.dresser)):
            raise ValueError('Выберите соответствующий тип изделия.')
        if 'body' not in self.materials or spec.back and 'back' not in self.materials:
            raise ValueError('Проверьте материалы изделия.')
        return self


LightRuns = Annotated[list[LightingLine], Field(min_length=1,max_length=32)]


class Mezzanine(StrictModel):
    kind: Literal['mezzanine']
    name: Name
    width: int = Field(ge=100,le=5800,strict=True)
    depth: int = Field(ge=100,le=1200,strict=True)
    upper: SurroundUpper
    machining: dict[PanelCutKey,PanelCutList] = Field(default_factory=dict,max_length=100)
    lighting: dict[PanelCutKey,LightRuns] = Field(default_factory=dict,max_length=100)
    cutouts: dict[PanelCutKey,PanelOpenings] = Field(default_factory=dict,max_length=100)

    @model_validator(mode='after')
    def upper_parts_only(self):
        if any(not key.startswith('mezz-') for parts in (self.machining,self.lighting,self.cutouts) for key in parts):
            raise ValueError('В шаблоне допустима только обработка деталей антресоли.')
        return self


class SectionBank(StrictModel):
    level: Level
    column: Literal[0, 1]
    bank: DrawerBank


class Section(StrictModel):
    kind: Literal['section']
    name: Name
    width: int = Field(ge=100, le=2400, strict=True)
    height: int = Field(ge=200, le=3000, strict=True)
    depth: int = Field(ge=200, le=1200, strict=True)
    count: Level
    choices: list[ShelfValue] = Field(max_length=10)
    levels: list[ShelfLevel | None] = Field(max_length=10)
    locks: list[LockIndex] = Field(max_length=11)
    topGap: Gap | None
    splits: list[NicheSplit] = Field(max_length=11)
    rods: list[WardrobeRod] = Field(max_length=128)
    fittings: list[WardrobeFitting] = Field(max_length=128)
    banks: list[SectionBank] = Field(max_length=22)
    machining: dict[PanelCutKey, PanelCutList] = Field(max_length=100)
    cutouts: dict[PanelCutKey, PanelOpenings] = Field(default_factory=dict,max_length=100)
    partFits: dict[WardrobeFitKey,WardrobePartFit] = Field(default_factory=dict,max_length=200)
    sideLights: dict[Literal['left','right'],LightRuns] = Field(default_factory=dict,max_length=2)
    lighting: dict[PanelCutKey, Annotated[list[LightingLine], Field(min_length=1, max_length=32)]] = Field(max_length=100)

    @model_validator(mode='after')
    def single_section(self):
        if not (self.count or self.splits or self.rods or self.fittings or self.banks):
            raise ValueError('В секции нет наполнения.')
        if len(self.choices) != self.count or len(self.levels) != self.count or any(i > self.count for i in self.locks):
            raise ValueError('Проверьте полки.')
        if any(x.section != 0 or x.level > self.count for x in self.splits + self.rods + self.fittings):
            raise ValueError('Проверьте привязки к нишам.')
        if len({(x.level, x.column) for x in self.banks}) != len(self.banks) or any(
                x.level > self.count or not x.bank.layout for x in self.banks):
            raise ValueError('Проверьте привязки шуфляд.')
        return self


class KitchenModule(StrictModel):
    kind: Literal['kitchen']
    name: Name
    spec: CarcassDesign

    @model_validator(mode='after')
    def module_only(self):
        if not self.spec.kitchenModel or not self.spec.kitchenMaterials or self.spec.desk or self.spec.dresser:
            raise ValueError('Нужен кухонный модуль с материалами.')
        return self


class LooseModule(StrictModel):
    kind: Literal['module']
    name: Name
    item: dict

    @model_validator(mode='after')
    def standalone(self):
        from .three_d_api import FurnitureItem
        excluded = {'item_id','x','z','rotation','elevation_mm','draft_execution','assistant_carcass',
                    'blank_binding','kitchen_trim','blank_plinth_notch','blank_gola_runs','blank_plinth_run',
                    'blank_cap_run','blank_plinth_joint','drawer_kit','installation_checks'}
        if excluded.intersection(self.item):
            raise ValueError('Выберите отдельный модуль без привязок к соседним деталям.')
        part = FurnitureItem.model_validate(dict(self.item,item_id='library'))
        if part.blank_grain and part.blank_grain.grid:
            raise ValueError('Непрерывный рисунок сохраняется вместе с изделием.')
        self.item = part.model_dump(mode='json',exclude_unset=True,exclude=excluded)
        return self


Template = Annotated[Wardrobe | Section | KitchenModule | Furniture | Mezzanine | LooseModule, Field(discriminator='kind')]
PAGE_SIZE = 12


def owner(conn, request):
    user = identity(conn, request)
    require_design(conn, user)
    verified(user)
    return user['user_id']


def encode(item):
    data = item.model_dump(mode='json', exclude={'name', 'kind'}, exclude_unset=True)
    payload = json.dumps(data, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
    if len(payload.encode()) > 256 * 1024:
        error(413, 'WARDROBE_TOO_LARGE')
    if '\\u0000' in payload or '\x00' in item.name:
        error(422, 'VALIDATION_ERROR')
    return payload


def router(settings):
    api = APIRouter(prefix='/api/v2/wardrobe-library')

    @api.get('')
    def library(request: Request, kind: Kind, offset: int = Query(0, ge=0, le=1000000),
                q: str = Query('', max_length=100)):
        with transaction(settings) as conn:
            uid = owner(conn, request)
            rows = conn.execute('''SELECT id, name, kind, version, design FROM mf_wardrobe_library
                WHERE owner_user_id=%s AND kind=%s AND strpos(lower(name), lower(%s)) > 0
                ORDER BY updated_at DESC, id LIMIT %s OFFSET %s''',
                (uid, kind, q.strip(), PAGE_SIZE + 1, offset)).fetchall()
        return {'items': [dict(id=r['id'], name=r['name'], kind=r['kind'], version=r['version'],
                               **r['design']) for r in rows[:PAGE_SIZE]], 'more': len(rows) > PAGE_SIZE}

    @api.post('', status_code=201)
    def create(item: Template, request: Request):
        with transaction(settings) as conn:
            uid = owner(conn, request)
            return conn.execute('''INSERT INTO mf_wardrobe_library (id, owner_user_id, kind, name, design)
                VALUES (%s, %s, %s, %s, %s::jsonb) RETURNING id, version''',
                (uuid4(), uid, item.kind, item.name, encode(item))).fetchone()

    @api.put('/{entry_id}')
    def replace(entry_id: UUID, version: Version, item: Template, request: Request):
        with transaction(settings) as conn:
            uid = owner(conn, request)
            row = conn.execute('''UPDATE mf_wardrobe_library SET name=%s, design=%s::jsonb,
                updated_at=now(), version=version+1
                WHERE id=%s AND owner_user_id=%s AND kind=%s AND version=%s RETURNING id, version''',
                (item.name, encode(item), entry_id, uid, item.kind, version)).fetchone()
            if not row:
                error(409, 'WARDROBE_CHANGED')
            return row

    @api.delete('/{entry_id}')
    def remove(entry_id: UUID, version: Version, request: Request):
        with transaction(settings) as conn:
            uid = owner(conn, request)
            row = conn.execute('''DELETE FROM mf_wardrobe_library
                WHERE id=%s AND owner_user_id=%s AND version=%s RETURNING id''',
                (entry_id, uid, version)).fetchone()
            if not row:
                error(409, 'WARDROBE_CHANGED')
            return row

    return api
