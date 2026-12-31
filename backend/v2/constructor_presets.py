"""Account-owned construction choices. No project, customer, scene or panel identities."""
import json
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Request
from pydantic import Field, StringConstraints, model_validator

from .assistant_model import (KitchenGaps, FacadeGaps, Assembly, CarcassJoints, EdgingSettings, KitchenCabinetOffsets, KitchenDrawerSeries,
                              KitchenHandlePreset, UpperKB, LowerKB, TallKB, PullGroup, RearMount, UpperHanger, WardrobeFeet, DOOR_HINGES, METAL_DRAWER_KITS)
from .assistant_model import DoorHingeSetting
from . import modus_frames
from .auth_api import StrictModel
from .db import transaction
from .security import error
from .wardrobe_library import Version, owner
from .production_standards import KitchenStandards, WorkshopRules

Product = Literal['wardrobe', 'coupe', 'dresser', 'bedside', 'desk', 'kitchen']
Part = Literal['case', 'joints', 'hardware', 'production', 'modus']
Row = Literal['lower','upper','tall']
Fit = Literal['inset','overlay']
Rear = Literal['module','overlay','sides','perimeter','quarter']


class FitSettings(StrictModel):
    topFit: Fit | None = None
    bottomFit: Fit | None = None


class Cabinet(StrictModel):
    workRules: WorkshopRules | None = None
    thickness: Literal[16,18,25]
    topFit: Fit = 'inset'
    bottomFit: Literal['inset','overlay','none'] = 'inset'
    back: bool
    backMount: RearMount | None = None
    backThickness: Literal[16,18,25] | None = None
    edgePolicy: Literal['front','all','none'] = 'front'
    edgeThickness: Literal[0.4,0.8,1,2,3] = 1
    edging: EdgingSettings | None = None
    braceOffset: int | None = Field(default=None,ge=0,le=3000)


class Fasteners(StrictModel):
    joints: CarcassJoints
    assembly: Assembly
    dividerJoints: list[CarcassJoints] = Field(default_factory=list,max_length=3)
    drawerFixing: Literal['cam_dowel','confirmat','confirmat_dowel'] = 'confirmat'


class Hardware(StrictModel):
    feet: WardrobeFeet | None = None
    handleGroups: dict[Literal['doors','upper','drawers'],PullGroup] = Field(default_factory=dict)
    hinges: dict[Literal['overlay','half','inset'],Annotated[str,Field(max_length=32)]] = Field(default_factory=dict)
    systems: dict[Literal['internal','external'],Annotated[str,Field(max_length=32)]] = Field(default_factory=dict)

    @model_validator(mode='after')
    def known(self):
        for kind, code in self.hinges.items():
            if code not in DOOR_HINGES or DOOR_HINGES[code]['kind'] != kind or DOOR_HINGES[code].get('frame'):
                raise ValueError('Проверьте петли.')
        for kind, code in self.systems.items():
            kit=METAL_DRAWER_KITS.get(code)
            if not kit or kit.get('hiddenOnly') or kit['inside']!=(kind=='internal'):
                raise ValueError('Проверьте систему шуфляд.')
        if any(group.manual for group in self.handleGroups.values()):
            raise ValueError('Вариант хранит общие назначения, без привязки к отдельным деталям.')
        return self


class KitchenCase(KitchenCabinetOffsets):
    back: Rear
    upperBack: Rear
    backOffset: float | None = Field(default=None,ge=0,le=1195,multiple_of=.5)
    upperBackOffset: float | None = Field(default=None,ge=0,le=1195,multiple_of=.5)
    lowerEdging: EdgingSettings | None = Field(default=None, exclude_if=lambda v:v is None)
    upperEdging: EdgingSettings | None = Field(default=None, exclude_if=lambda v:v is None)
    edging: EdgingSettings | None = None
    builds: dict[Row,FitSettings]


class KitchenEnd(Assembly, CarcassJoints):
    pass


class KitchenJoints(StrictModel):
    builds: dict[Row,KitchenEnd]


class KitchenHardware(StrictModel):
    lowerHinge: Literal['112595','71B3550'] | None = None
    lowerDrawers: KitchenDrawerSeries | None = None
    upperHanger: UpperHanger | None = None
    lowerHandle: KitchenHandlePreset | None = None
    upperHandle: KitchenHandlePreset | None = None
    lowerKB: LowerKB | None = Field(default=None,exclude_if=lambda v:v is None)
    tallKB: TallKB | None = Field(default=None,exclude_if=lambda v:v is None)
    upperKB: UpperKB | None = None
    tallHandle: KitchenHandlePreset | None = None
    penalLowerHandle: KitchenHandlePreset | None = None


class ProductProfile(StrictModel):
    case: Cabinet
    joints: Fasteners
    hardware: Hardware
    facadeGaps: FacadeGaps | None = None


class KitchenProfile(StrictModel):
    standards: KitchenStandards | None = None
    case: KitchenCase
    joints: KitchenJoints
    hardware: KitchenHardware
    plinthHeight: int = Field(ge=60,le=300,strict=True)
    worktopThickness: int = Field(ge=12,le=100,strict=True)
    frontMaterialId: UUID
    facadeGaps: KitchenGaps

    @model_validator(mode='after')
    def complete(self):
        tiers={'lower','upper','tall'}
        if any(set(group)!=tiers for group in (self.facadeGaps,self.case.builds,self.joints.builds)):
            raise ValueError('Укажите все три ряда кухни.')
        if self.standards and self.standards.lower and self.standards.lower.height is not None:
            if not 600 <= self.standards.lower.height + self.plinthHeight + self.worktopThickness <= 1200:
                raise ValueError('Проверьте высоту тумбы с опорами и столешницей.')
        if self.case.back=='perimeter' and (self.case.backOffset or 0)>75.5:
            raise ValueError('Проверьте паз нижнего ряда.')
        return self


class FramePreset(StrictModel):
    # The reference dimensions validate the sample. Applying it never resizes the target.
    width: float = Field(gt=0, le=600, strict=True, allow_inf_nan=False)
    height: float = Field(gt=0, le=2750, strict=True, allow_inf_nan=False)
    hinge: DoorHingeSetting

    @model_validator(mode='after')
    def complete(self):
        fit = self.hinge
        if not fit.modusFrame or not fit.modusOptions:
            raise ValueError('Укажите профиль, отделку и стекло Modus.')
        handle = fit.modusHandle.model_dump(exclude_none=True) if fit.modusHandle else None
        modus_frames.hinge_count(fit.modusFrame, self.width, self.height, None, handle)
        return self


class Preset(StrictModel):
    product: Product
    part: Part
    name: Annotated[str,StringConstraints(strip_whitespace=True,min_length=1,max_length=80)]
    preferred: bool = Field(default=False, strict=True)
    settings: dict = Field(max_length=20)

    @model_validator(mode='after')
    def bounded(self):
        models = {'case': Cabinet, 'joints': Fasteners, 'hardware': Hardware}
        if self.product=='kitchen':
            models = {'case': KitchenCase, 'joints': KitchenJoints, 'hardware': KitchenHardware}
        models['production'] = KitchenProfile if self.product=='kitchen' else ProductProfile
        if self.part == 'modus':
            if self.product not in ('wardrobe', 'kitchen'):
                raise ValueError('Выберите кухню или распашной шкаф.')
            models['modus'] = FramePreset
        data = models[self.part].model_validate(self.settings)
        if self.part == 'modus' and self.product == 'kitchen' and data.hinge.modusOptions.mount not in ('overlay','inset'):
            raise ValueError('Для кухни выберите петли на наружной стойке.')
        self.settings = data.model_dump(mode='json',exclude_unset=True,by_alias=True)
        if not self.settings or '\x00' in self.name or '\\u0000' in json.dumps(self.settings):
            raise ValueError('Проверьте имя и настройки.')
        return self


def defaults(conn, uid):
    return conn.execute('''SELECT product, part, settings FROM mf_constructor_presets
        WHERE owner_user_id=%s AND preferred ORDER BY product,part''',(uid,)).fetchall()


def prepare(conn, uid, item, entry=None):
    # Serialize preference changes per account, including first use of a category.
    conn.execute('SELECT user_id FROM mf_users WHERE user_id=%s FOR UPDATE',(uid,))
    args=(uid,item.product,item.part)
    if entry is None and conn.execute('''SELECT count(*) AS n FROM mf_constructor_presets
        WHERE owner_user_id=%s AND product=%s AND part=%s''',args).fetchone()['n'] >= 100:
        error(409,'PRESET_LIMIT')
    if item.preferred:
        conn.execute('''UPDATE mf_constructor_presets SET preferred=false, version=version+1
            WHERE owner_user_id=%s AND product=%s AND part=%s AND preferred AND id<>%s''',
                     (*args,entry or UUID(int=0)))
    return (*args,item.name,json.dumps(item.settings,allow_nan=False),item.preferred)


class FavouriteKey(StrictModel):
    group: Literal['fix','hinge','handle','runner','profile','other','material','pattern']
    code: str=Field(min_length=1,max_length=255)


class Favourite(FavouriteKey):
    label: str=Field(max_length=200)


class FavouritePatch(StrictModel):
    account: UUID
    add: list[Favourite]=Field(max_length=1500)
    remove: list[FavouriteKey]=Field(max_length=1500)

    @model_validator(mode='after')
    def unique_keys(self):
        entries=[*self.add,*self.remove]
        if (len({(r.group,r.code) for r in entries}) != len(entries)
            or any(not r.code.strip() or '\x00' in r.code for r in entries)
            or any('\x00' in r.label for r in self.add)):
            raise ValueError('Проверьте список избранного.')
        return self


def router(settings):
    api=APIRouter(prefix='/api/v2/constructor-presets')
    from .fittings_directory import register
    register(api,settings)

    @api.post('/favourites')
    def favourites(patch:FavouritePatch,request:Request):
        with transaction(settings) as conn:
            uid=owner(conn,request)
            if str(uid)!=str(patch.account):
                error(409,'FAVOURITE_ACCOUNT_CHANGED')
            conn.execute('''INSERT INTO mf_constructor_favourites(owner_user_id) VALUES (%s)
                            ON CONFLICT (owner_user_id) DO NOTHING''',(uid,))
            prior=conn.execute('''SELECT entries FROM mf_constructor_favourites
                                 WHERE owner_user_id=%s FOR UPDATE''',(uid,)).fetchone()['entries']
            # Only send differences against this device's last successful sync.
            # An unchanged list from another browser cannot undo a removal.
            removed={(row.group,row.code) for row in patch.remove}
            result={(row.group,row.code):row.model_dump() for row in patch.add}
            for entry in prior:
                key=(entry['group'],entry['code'])
                if key not in removed:
                    result.setdefault(key,entry)
            if len(result)>1500:
                error(409,'FAVOURITE_LIMIT')
            items=list(result.values())
            if items!=prior:
                conn.execute('''UPDATE mf_constructor_favourites SET entries=%s::jsonb,updated_at=now()
                                WHERE owner_user_id=%s''',(json.dumps(items,ensure_ascii=False),uid))
            return {'items':items}

    @api.get('')
    def listing(request:Request,product:Product,part:Part):
        with transaction(settings) as conn:
            uid=owner(conn,request)
            rows=conn.execute('''SELECT id,product,part,name,settings,preferred,version FROM mf_constructor_presets
                WHERE owner_user_id=%s AND product=%s AND part=%s
                ORDER BY preferred DESC, updated_at DESC,id''',(uid,product,part)).fetchall()
            return {'items':rows}

    @api.post('',status_code=201)
    def create(item:Preset,request:Request):
        with transaction(settings) as conn:
            uid=owner(conn,request)
            values=prepare(conn,uid,item)
            return conn.execute('''INSERT INTO mf_constructor_presets
                (id,owner_user_id,product,part,name,settings,preferred) VALUES (%s,%s,%s,%s,%s,%s::jsonb,%s)
                RETURNING id,version''',(uuid4(),*values)).fetchone()

    @api.put('/{entry}')
    def replace(entry:UUID,version:Version,item:Preset,request:Request):
        with transaction(settings) as conn:
            uid=owner(conn,request)
            _,_,_,name,data,preferred=prepare(conn,uid,item,entry)
            row=conn.execute('''UPDATE mf_constructor_presets SET name=%s,settings=%s::jsonb,preferred=%s,
                updated_at=now(),version=version+1 WHERE id=%s AND owner_user_id=%s AND product=%s
                AND part=%s AND version=%s RETURNING id,version''',
                (name,data,preferred,entry,uid,item.product,item.part,version)).fetchone()
            if not row:
                error(409,'PRESET_CHANGED')
            return row

    @api.delete('/{entry}')
    def delete(entry:UUID,version:Version,request:Request):
        with transaction(settings) as conn:
            uid=owner(conn,request)
            row=conn.execute('''DELETE FROM mf_constructor_presets WHERE id=%s AND owner_user_id=%s
                AND version=%s RETURNING id''',(entry,uid,version)).fetchone()
            if not row:
                error(409,'PRESET_CHANGED')
            return row
    return api
