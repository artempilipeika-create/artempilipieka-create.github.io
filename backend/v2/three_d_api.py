"""Authenticated user-owned 3D furniture projects. No production side effects."""
from . import modus_frames, project_covers
from .modus_kitchen import KitchenModus
from typing import Literal,Annotated
from uuid import UUID,uuid4,uuid5
import base64,binascii,hashlib,secrets,json,logging,re,math
from subprocess import SubprocessError
from fastapi.encoders import jsonable_encoder
from pydantic import Field,field_validator,model_validator
from fastapi import APIRouter,Request,Response
from psycopg.types.json import Jsonb
from .kitchen_worktop import WORKTOP, WORKTOP_ID, WORKTOP_LABEL, with_default_worktops
from .auth_api import StrictModel
from .assistant_model import PanelOpenings
from .panel_grain import PanelGrain
from . import panel_tapes
from .activity_api import note as activity_note
from .assistant_model import KitchenRows, KitchenGaps, ModusMS161, AssistantCarcass, EdgingSettings, Z1_HINGES, DOOR_HARDWARE, InsetEdgeGrip, RearMount, KitchenCabinetOffsets, KitchenHandlePreset, UpperKB, LowerKB, TallKB, KitchenShelfFixing, PanelCutList, ShelfValue, shelf_valid
from .db import transaction
from .localization import document_language
from .security import identity,error
from .domain_api import require,create_draft
from .events import record_event
from . import catalogue
from .constructor_access import can_design, can_export, can_export_assembly, can_export_excel, require_commercial_cut, require_design
from .three_d_document import D1, D2, DRAWERS, render as render_spec
from .sales_album import render as render_sales, image_bytes as sales_image
from .photo_brand import account_brand, branded_photo, download_name
from . import sales_render, sales_render_store, kitchen_album, customer_hardware, customer_hardware_pdf
from .photo_glass import reeded_summary
from .photo_direction import RoomStyle, photo_scene
from . import wardrobe_estimate, wardrobe_estimate_api
from .material_prices import MaterialPriceValue, material_price_key, material_price_unit, without_private_prices
from .pricing_currency import Currency
from .material_visuals import visual_metadata
from .three_d_corner import corner_variant
from .three_d_tall import tall_variant, GOLA_VARIANTS as TALL_GOLA_VARIANTS
from .three_d_drawers import drawer_variant, drawer_configuration, BY_ID as DRAWER_BY_ID
from .three_d_vitrine import vitrine_variant, BY_ID as VITRINE_BY_ID
from .three_d_modern import modern_variant, modern_error, BY_ID as MODERN_BY_ID
from .three_d_upper import upper_variant, upper_error, BY_ID as UPPER_BY_ID
from .three_d_accessories import dishwasher, dishwasher_error, BY_ID as DISHWASHER_BY_ID
from .three_d_gola import gola_variant, gola_error, BY_ID as GOLA_BY_ID
from .three_d_room import Room
from .assistant_model import METAL_DRAWER_KITS, metal_drawer_kit, UpperHanger, KitchenDrawerSeries, kitchen_guide_depth
from .three_d_cargo import cargo_variant, cargo_error, BY_ID as CARGO_BY_ID
from .three_d_wall_special import wall_special_variant, wall_special_error, BY_ID as WALL_SPECIAL_BY_ID
from .three_d_open_tall import open_tall_variant, open_tall_error, BY_ID as OPEN_TALL_BY_ID
from .three_d_pullout_dryers import dryer_variant, dryer_error, BY_ID as PULLOUT_DRYER_BY_ID

class ShelfState(StrictModel):
    id: str=Field(min_length=1,max_length=80)
    enabled: bool=True
    offset_mm: float=Field(ge=0,le=3000,multiple_of=0.5)
    thickness: int=Field(default=18,ge=3,le=60)
    width_clearance: int=Field(default=36,ge=0,le=300)
    depth_clearance: int=Field(default=1,ge=0,le=300)
    source_component: str|None=Field(default=None,max_length=500)
    material_variant_id: UUID|None=None

class ApplianceReference(StrictModel):
    mode: Literal['standard','model']='standard'
    manufacturer: str=Field(default='',max_length=160)
    model: str=Field(default='',max_length=200)
    article: str=Field(default='',max_length=200)
    documentation_url: str=Field(default='',max_length=500)

class RefrigeratorDimensions(StrictModel):
    width: int=Field(ge=1,le=3000,strict=True)
    height: int=Field(ge=1,le=5000,strict=True)
    depth: int=Field(ge=1,le=3000,strict=True)

class ApplianceDetails(StrictModel):
    oven: ApplianceReference=Field(default_factory=ApplianceReference)
    microwave: ApplianceReference=Field(default_factory=ApplianceReference)
    remarks: str=Field(default='',max_length=1500)
    refrigerator: RefrigeratorDimensions|None=Field(default=None,exclude_if=lambda v:v is None)


def fitting_documentation_url(value):
    from urllib.parse import urlsplit

    try:
        parts = urlsplit(value)
    except ValueError:
        raise ValueError('Укажите ссылку на монтажную схему.') from None
    if value and (parts.scheme not in ('https', 'http') or not parts.hostname or parts.username or parts.password):
        raise ValueError('Укажите ссылку на монтажную схему.')
    return value


class NicheDimensions(StrictModel):
    width: int = Field(ge=1, le=3000, strict=True)
    height: int = Field(ge=1, le=5000, strict=True)
    depth: int = Field(ge=1, le=3000, strict=True)


class ApplianceMounting(StrictModel):
    model: str = Field(default='', max_length=200)
    documentation_url: str = Field(default='', max_length=500)
    required_niche: NicheDimensions | None = Field(default=None, exclude_if=lambda value: value is None)
    actual_niche: NicheDimensions | None = Field(default=None, exclude_if=lambda value: value is None)
    plinth_setback: int | None = Field(default=None, ge=0, le=500, strict=True, exclude_if=lambda value: value is None)
    plinth_max_height: int | None = Field(default=None, ge=0, le=300, strict=True, exclude_if=lambda value: value is None)

    validate_document = field_validator('documentation_url')(fitting_documentation_url)


class LiftMounting(StrictModel):
    article: str = Field(default='', max_length=100)
    documentation_url: str = Field(default='', max_length=500)
    front_mass_kg: float | None = Field(default=None, gt=0, le=100, allow_inf_nan=False, exclude_if=lambda value: value is None)
    min_mass_kg: float | None = Field(default=None, ge=0, le=100, allow_inf_nan=False, exclude_if=lambda value: value is None)
    max_mass_kg: float | None = Field(default=None, gt=0, le=100, allow_inf_nan=False, exclude_if=lambda value: value is None)

    validate_document = field_validator('documentation_url')(fitting_documentation_url)

    @model_validator(mode='after')
    def valid_mass_range(self):
        if self.min_mass_kg is not None and self.max_mass_kg is not None and self.min_mass_kg > self.max_mass_kg:
            raise ValueError('Нижний предел массы фасада выше верхнего.')
        return self


class InstallationChecks(StrictModel):
    appliances: dict[Literal['dishwasher', 'oven', 'microwave', 'refrigerator'], ApplianceMounting] = Field(default_factory=dict)
    lift: LiftMounting | None = Field(default=None, exclude_if=lambda value: value is None)


class KitchenSideTrim(StrictModel):
    appliance: Literal[True]|None=Field(default=None,exclude_if=lambda v:v is None)
    cabinet_id: str=Field(min_length=1,max_length=80)
    side: Literal['left','right']
    mount: Literal['overlay','wall']
    component: Literal['liner','post']|None=Field(default=None,exclude_if=lambda v:v is None)
    width_mm: int|float|None=Field(default=None,ge=40,le=1200)
    height_mm: int|None=Field(default=None,ge=100,le=3000,strict=True)
    projection_mm: int=Field(default=0,ge=0,le=300,strict=True)
    tier: Literal['body','mezzanine','tall']|None=Field(default=None,exclude_if=lambda v:v is None)
    start: Literal['floor','plinth']|None=Field(default=None,exclude_if=lambda v:v is None)
    joints_mm: list[Annotated[int,Field(ge=100,le=4900,strict=True)]]|None=Field(default=None,max_length=8,exclude_if=lambda v:v is None)
    part: int|None=Field(default=None,ge=-1,le=9,strict=True,exclude_if=lambda v:v is None)

class WorktopFixture(StrictModel):
    cut_location: Literal['review','site','shop'] | None = Field(default=None, exclude_if=lambda v:v is None)
    kind: Literal['sink','hob']
    width: int=Field(ge=300,le=1000,strict=True)
    depth: int=Field(ge=300,le=700,strict=True)
    offset_x: int=Field(default=0,ge=-1500,le=1500,strict=True)
    front_offset: int=Field(default=50,ge=20,le=880,strict=True)
    finish: Literal['steel','black']='steel'
    faucet: Literal['arch','angled','compact']='arch'
    faucet_finish: Literal['chrome','black']='chrome'
    hood: Literal['none','chimney']='none'
    hood_gap: int=Field(default=650,ge=400,le=1200,strict=True)
    hood_width: int=Field(default=600,ge=400,le=1200,strict=True)

    @model_validator(mode='after')
    def hood_requires_hob(self):
        if self.hood!='none' and self.kind!='hob':
            raise ValueError('Вытяжка доступна над варочной панелью.')
        return self

class BlankHook(StrictModel):
    count: int=Field(default=1,ge=1,le=4,strict=True)
    article: Literal['68416']
    face: Literal['positive','negative']
    along_mm: float|None=Field(default=None,ge=0,le=3000,multiple_of=0.5,allow_inf_nan=False)
    height_mm: float|None=Field(default=None,ge=0,le=3000,multiple_of=0.5,allow_inf_nan=False)

class BlankBinding(StrictModel):
    gola_flush: Literal[True]|None=Field(default=None,exclude_if=lambda v:v is None)
    gola_setback_mm: Literal[1,5]|None=Field(default=None,exclude_if=lambda v:v is None)
    mounting: Literal['sekura-95388','none']|None=None
    left_id: str=Field(min_length=1,max_length=80)
    right_id: str=Field(min_length=1,max_length=80)
    gap_left_mm: int=Field(default=0,ge=0,le=100,strict=True)
    gap_right_mm: int=Field(default=0,ge=0,le=100,strict=True)
    depth_offset_mm: float=Field(default=0,ge=-1200,le=1200,multiple_of=0.05,allow_inf_nan=False)

class PlinthJoint(StrictModel):
    start_mm: float=Field(ge=-3000,le=3000,multiple_of=0.25,allow_inf_nan=False)
    end_mm: float=Field(ge=-3000,le=3000,multiple_of=0.25,allow_inf_nan=False)

# Bounds include the existing cargo-150 and horizontal-250 catalogue templates.
class GolaCutLength(StrictModel):
    article: Literal['118124','118129']
    length_mm: float = Field(ge=94,le=2400,multiple_of=0.5,allow_inf_nan=False)

class KitchenFilling(StrictModel):
    kind: Literal['drawers-two','drawers-three','dryer','cargo']
    pull: str | None = Field(default=None,pattern=r'^[0-9]{5,6}$',exclude_if=lambda v:v is None)
    backMount: RearMount | None = Field(default=None,exclude_if=lambda v:v is None)
    plinthEnabled: Literal[False] | None = Field(default=None,exclude_if=lambda v:v is None)

    @field_validator('pull')
    @classmethod
    def compatible_pull(cls, value):
        product=DOOR_HARDWARE.get(value,{})
        if value is not None and product.get('mount')!='surface' and product.get('family')!='monblan':
            raise ValueError('Выберите накладную или торцевую ручку из каталога.')
        return value

class NativeZ1Hinge(StrictModel):
    article: Literal['71B950A','71T950A','71T950A-ONS','70T950A.TL']
    plate: Literal['175H3100','173H7100']='175H3100'


def sink_board(recipe, thickness, frame, shelf):
    return recipe == 'sink' and (thickness or 0) >= 10 and not frame and (not shelf or shelf.startswith('board/'))


class KitchenTopTrim(StrictModel):
    style: Literal['straight'] | None = Field(default=None, exclude_if=lambda value:value is None)
    height: int | None = Field(default=None,ge=40,le=600,exclude_if=lambda value:value is None)
    width: int = Field(ge=40, le=250)
    projection: int = Field(ge=0, le=232)

    @model_validator(mode='after')
    def supported_projection(self):
        if self.style == 'straight' and (self.projection or (self.height or 0) < 78):
            raise ValueError('Прямому карнизу нужны высота от 78 мм и нулевой выступ.')
        if self.width-self.projection<18:
            raise ValueError('На корпусе должно опираться не меньше 18 мм карниза.')
        return self


class KitchenMezzanine(StrictModel):
    height: int = Field(ge=150,le=1500,strict=True)
    projection: int = Field(ge=0,le=300,strict=True)


from .production_standards import KitchenStandards


class KitchenParameters(KitchenCabinetOffsets):
    standards: KitchenStandards | None = Field(default=None, exclude_if=lambda v:v is None)
    facadeGaps: KitchenGaps | None = Field(default=None,exclude_if=lambda v:v is None)
    builds: KitchenRows | None = Field(default=None,exclude_if=lambda v:v is None)
    lowerHinge: Literal['112595','71B3550'] | None = Field(default=None,exclude_if=lambda v:v is None)
    lowerDrawers: KitchenDrawerSeries | None = Field(default=None,exclude_if=lambda v:v is None)
    upperHanger: UpperHanger | None = Field(default=None,exclude_if=lambda v:v is None)
    back: Literal['module','overlay','sides','perimeter','quarter'] = 'module'
    backOffset: float | None = Field(default=None,ge=0,le=1195,multiple_of=0.5,exclude_if=lambda v:v is None)
    upperBackOffset: float | None = Field(default=None,ge=0,le=1195,multiple_of=0.5,exclude_if=lambda v:v is None)
    lowerEdging: EdgingSettings | None = Field(default=None, exclude_if=lambda v:v is None)
    upperEdging: EdgingSettings | None = Field(default=None, exclude_if=lambda v:v is None)
    edging: EdgingSettings | None = Field(default=None,exclude_if=lambda v:v is None)
    lowerHeight: int | None = Field(default=None,ge=600,le=1200,exclude_if=lambda v:v is None)
    plinthHeight: int | None = Field(default=None,ge=60,le=300,strict=True,exclude_if=lambda v:v is None)
    worktopThickness: int | None = Field(default=None,ge=12,le=100,strict=True,exclude_if=lambda v:v is None)
    apron: int | None = Field(default=None,ge=350,le=1000,exclude_if=lambda v:v is None)
    upperHeight: int | None = Field(default=None,ge=200,le=2000,exclude_if=lambda v:v is None)
    upperLevelMode: Literal['ceiling','height'] | None = Field(default=None,exclude_if=lambda v:v is None)
    upperLine: int | None = Field(default=None,ge=500,le=5000,exclude_if=lambda v:v is None)
    upperMezzanine: KitchenMezzanine | None = Field(default=None,exclude_if=lambda v:v is None)
    upperTop: Literal['open','ceiling','filler','trim'] | None = Field(default=None,exclude_if=lambda v:v is None)
    upperTrim: KitchenTopTrim | None = Field(default=None,exclude_if=lambda v:v is None)
    upperBack: Literal['module','overlay','sides','perimeter','quarter'] | None = Field(default=None,exclude_if=lambda v:v is None)
    lowerHandle: KitchenHandlePreset | None = Field(default=None,exclude_if=lambda v:v is None)
    lowerKB: LowerKB | None = Field(default=None,exclude_if=lambda v:v is None)
    tallKB: TallKB | None = Field(default=None,exclude_if=lambda v:v is None)
    upperKB: UpperKB | None = Field(default=None,exclude_if=lambda v:v is None)
    upperHandle: KitchenHandlePreset | None = Field(default=None,exclude_if=lambda v:v is None)
    tallHandle: KitchenHandlePreset | None = Field(default=None,exclude_if=lambda v:v is None)
    penalLowerHandle: KitchenHandlePreset | None = Field(default=None,exclude_if=lambda v:v is None)
    frontMaterialId: UUID | None = Field(default=None,exclude_if=lambda v:v is None)

class DrawerKitInstallation(StrictModel):
    system: str = Field(min_length=1,max_length=32)
    depth: float = Field(ge=250,le=1200)
    height: float = Field(ge=100,le=3000)

class SinkDrawerDraft(StrictModel):
    kind: Literal['sink-u-drawer']
    cutout_width: int = Field(ge=140, le=450)
    cutout_depth: int = Field(ge=120, le=350)
    cutout_offset: int = Field(ge=-200, le=200)
    guide_length: Literal[350,400,450,500,550,600] = 500


class CornerMechanismDraft(StrictModel):
    kind: Literal['corner-mechanism']
    side: Literal['left','right']
    article: Literal['10050033','10050034']
    facade_width: int = Field(ge=450, le=500)
    filler_width: int = Field(ge=40, le=100)
    opening_clearance: int = Field(ge=0, le=1800)

    @model_validator(mode='after')
    def matching_handedness(self):
        if self.article != ('10050033' if self.side == 'left' else '10050034'):
            raise ValueError('Артикул TITAN должен соответствовать стороне исполнения.')
        return self


class LaundryDraft(StrictModel):
    kind: Literal['laundry']
    machine_height: int = Field(ge=650, le=1000)
    machine_width: int = Field(default=598, ge=450, le=750)
    washer_closed_depth: int = Field(default=636, ge=450, le=800)
    dryer_closed_depth: int = Field(default=648, ge=450, le=800)
    washer_open_depth: int = Field(default=1073, ge=500, le=1450)
    dryer_open_depth: int = Field(default=1096, ge=500, le=1450)
    service_gap: int = Field(default=50, ge=0, le=180)

    @model_validator(mode='after')
    def open_dimensions(self):
        if self.washer_open_depth <= self.washer_closed_depth or self.dryer_open_depth <= self.dryer_closed_depth:
            raise ValueError('Глубина с открытым люком должна быть больше глубины с закрытым люком.')
        return self


DraftExecution = Annotated[SinkDrawerDraft | CornerMechanismDraft | LaundryDraft, Field(discriminator='kind')]


def kitchen_panel_grip(spec, key):
    """Match fittedPull in wardrobe-edge-pulls.mjs for non-hinged kitchen fronts."""
    models = {
        'base-dishwasher': ('dishwasher-face',),
        'tall-fridge': ('fridge-lower', 'fridge-upper'),
        'tall-cargo': ('tall-cargo-face',),
    }
    basket = spec.kitchenBasket
    if spec.workshop and key in models.get(spec.kitchenModel, ()):
        article = spec.workshop.pull
    elif (basket and re.fullmatch(r'basket-face-[1-3]', key)
          and int(key[-1]) <= basket.count):
        article = basket.pull
    else:
        return None
    if DOOR_HARDWARE.get(article,{}).get('family') not in ('insetL','insetC','insetTW'):
        return None
    position = spec.kitchenHandlePosition
    edge = position.edge if position and position.edge != 'free' else (
        'bottom' if key == 'fridge-upper' else 'top')
    return article, edge


class PlinthNotch(StrictModel):
    depth: float = Field(gt=5,lt=1200,multiple_of=.5,strict=True)
    height: int = Field(ge=40,le=300,strict=True)
    radius: Literal[5]


class CeilingStep(StrictModel):
    """Front projection of a one-piece post above the closed doors."""
    projection: float = Field(gt=0, le=100, multiple_of=0.1)
    height: int = Field(ge=40, le=1200, strict=True)


class VentCut(StrictModel):
    u: float = Field(ge=0,le=3000)
    v: float = Field(ge=0,le=3000)
    diameter: int = Field(ge=80,le=315,strict=True)


class ModusPartition(StrictModel):
    use: Literal['room', 'dressing']
    system: Literal['TS2', 'TS3', 'TSL', 'TS2W', 'TS3W', 'T911N', 'T911W', 'AIR', 'AIR_SOFT']
    park: Literal['left', 'right']
    profile: Literal['140', '150', '155', '160'] | None = Field(default=None, exclude_if=lambda v:v is None)
    finish: Literal['A21', 'A26', 'A00', 'A25']
    gap: int = Field(strict=True, ge=3, le=13)
    pull: Literal['RTS 03', 'RTS 04', 'none']
    center: int = Field(strict=True, ge=1, le=3000)
    leaves: list[Annotated[list[Literal['glass', 'mirror', 'wood']], Field(min_length=1, max_length=4)]] = Field(min_length=2, max_length=4)

    def validate_opening(self, width, height, depth):
        if width % 1 or height % 1 or not 500 <= height <= 3000:
            raise ValueError('Проверьте габариты перегородки.')
        if self.system in ('AIR', 'AIR_SOFT'):
            soft = self.system == 'AIR_SOFT'
            dims = {'140': (25,25), '150': (39,40), '155': (40,40), '160': (20,20 if soft else 30)}
            if (not self.profile or (self.profile == '155' and not soft)
                    or self.pull != 'none' or len(self.leaves) != 2 or not 3 <= self.gap <= 5
                    or self.finish != 'A00' and not (self.finish == 'A25' and soft and self.profile != '160')):
                raise ValueError('Проверьте профиль и комплектацию AIR.')
            side, overlap = dims[self.profile]
            if ((width+overlap)/2 < 2*side+(450 if soft else 90) or depth != math.ceil(79.2+self.gap)):
                raise ValueError('Проверьте проём для AIR.')
            return
        light = self.system == 'TSL'
        sync = self.system in ('T911N', 'T911W')
        wall = self.system.endswith('W')
        bays = 4 if self.system.startswith('TS3') or sync else 3
        count = bays - ((2 if sync else 1) if wall else 0)
        if (len(self.leaves) != count or self.profile is not None or self.gap < (5 if sync else 8)
                or self.finish not in ('A21', 'A26')
                or light and (self.finish != 'A26' or any('wood' in row for row in self.leaves))):
            raise ValueError('Проверьте створки, отделку и заполнения Modus.')
        leaf_width = (width+32)/4 if sync else (width+16*(bays-1))/bays
        lanes = (1 if wall else 2) if sync else count
        rail = 145.2 if light else 48 + (45+self.gap)*(lanes-1)
        if (not (500 if light else 600 if sync else 820) <= leaf_width <= 1200
                or sync and width < 2400 or depth != math.ceil(rail)):
            raise ValueError('Проверьте ширину, высоту и глубину перегородки.')
        sill, bar, h = (8, 35, height-48) if light else (10, 23, height-(70 if sync else 75))
        if self.pull != 'none' and not sill+bar+102 <= self.center <= sill+h-bar-102:
            raise ValueError('Проверьте высоту ручки RTS.')
        if self.pull == 'RTS 04':
            indices = ([0, 1] if wall else [1, 2]) if sync else [0 if self.park == 'right' else -1]
            for i in indices:
                panes = self.leaves[i]
                for j, kind in enumerate(panes):
                    end = 28 if light else 15 if kind == 'wood' else 16
                    gap = 0.5 if kind == 'wood' else 1.5
                    step = (h-2*bar)/len(panes)
                    a = bar+j*step+gap if j else end
                    b = bar+(j+1)*step-gap if j+1 < len(panes) else h-end
                    if a+108 <= self.center-sill <= b-108:
                        break
                else:
                    raise ValueError('Ручка RTS 04 пересекает профиль.')


class PA02Board(StrictModel):
    id: str = Field(min_length=1, max_length=80)
    name: str = Field(min_length=1, max_length=170)
    sku: str = Field(min_length=1, max_length=80)
    color: str = Field(pattern=r'^#[a-fA-F0-9]{6}$')
    t: Literal[16, 18]


class PA02Element(StrictModel):
    kind: Literal['board','glass','frame','shoe','oval','rect','box','trousers','lift','basket','shoePull']
    y: int = Field(strict=True, ge=0, le=3000)
    t: Literal[6,8,16,18] | None = Field(default=None, exclude_if=lambda v:v is None)
    material: PA02Board | None = Field(default=None, exclude_if=lambda v:v is None)
    rail: Literal['ball','soft','push'] | None = Field(default=None, exclude_if=lambda v:v is None)
    handle: Literal['79080','RT 200 A26','push'] | None = Field(default=None, exclude_if=lambda v:v is None)
    drawers: int | None = Field(default=None, strict=True, ge=1, le=4, exclude_if=lambda v:v is None)
    drop: Literal[0,950,1400] | None = Field(default=None, exclude_if=lambda v:v is None)


class PA02Bay(StrictModel):
    fill: list[PA02Element] = Field(default_factory=list, max_length=24, exclude_if=lambda v:not v)
    clear: int = Field(strict=True, ge=20, le=5731)
    depth: int = Field(strict=True, ge=400, le=600)


class PA02Frame(StrictModel):
    shape: Literal['straight','left','right','u','parallel']
    mount: Literal['ceiling','adjust','wall']
    finish: Literal['A26','A00','A21']
    rows: list[list[PA02Bay]] = Field(min_length=1, max_length=3)

    def validate_opening(self, w, h, d):
        if not (89 <= w <= 5800 and 250 <= h <= 3000 and 400 <= d <= 5800 and all(int(v)==v for v in (w,h,d))):
            raise ValueError('Проверьте габариты каркаса PA 02.')
        if len(self.rows) != {'straight':1,'u':3}.get(self.shape,2) or any(not 1 <= len(r) <= 12 for r in self.rows):
            raise ValueError('Проверьте число рядов и секций.')
        if sum(len(b.fill) for row in self.rows for b in row) > 120:
            raise ValueError('Не более 120 элементов наполнения PA 02.')
        depths = [max(b.depth for b in row) for row in self.rows]
        for i, row in enumerate(self.rows):
            length = w if not i or self.shape == 'parallel' else d-depths[0]
            if 44+sum(25+b.clear for b in row) != length:
                raise ValueError('Проверьте просветы, стойки и опоры PA 02.')
        if ((self.shape == 'straight' and depths[0] != d)
                or (self.shape == 'parallel' and sum(depths) >= d)
                or (self.shape == 'u' and depths[1]+depths[2] >= w)
                or (self.shape in ('left','right') and depths[1] > w)):
            raise ValueError('Глубины рядов PA 02 не помещаются в габарит.')

    def validate_room(self, item, room):
        i = item.rotation//90
        c, s = (1,0,-1,0)[i], (0,1,0,-1)[i]
        x, z = item.x*c+item.z*s, item.z*c-item.x*s
        w, d = (room.depth, room.width) if i%2 else (room.width, room.depth)
        dw, dd = (w-item.width)/2, (d-item.depth)/2
        if abs(x) > dw+.5 or abs(z) > dd+.5:
            raise ValueError('Гардеробная выходит за границы комнаты.')
        if self.mount != 'wall':
            if item.height != room.height:
                raise ValueError('Опора PA 02 должна опираться на потолок.')
        elif (abs(dd+z) > .5 or (self.shape == 'parallel' and abs(dd-z) > .5)
              or (self.shape in ('left','u') and abs(dw+x) > .5)
              or (self.shape in ('right','u') and abs(dw-x) > .5)):
            raise ValueError('Крепления KPP 02 должны примыкать к стенам.')


class SiteTrim(StrictModel):
    """Extra stock only. Installed panel dimensions and all coordinates stay unchanged."""
    length_mm: int = Field(strict=True,ge=0,le=1000)
    width_mm: int = Field(strict=True,ge=0,le=1000)


class InstallationBoard(StrictModel):
    kind: Literal['rail','strip','block','support']
    wall: Literal['a','b','c','d']


class AssemblyShare(StrictModel):
    row: int = Field(strict=True,ge=1,le=500)
    step: int = Field(strict=True,ge=1,le=100)
    quantity: float = Field(strict=True,gt=0,le=1000000,allow_inf_nan=False)


class AssemblyDistribution(StrictModel):
    stamp: str = Field(pattern=r'^[a-f0-9]{64}$',max_length=64)
    shares: list[AssemblyShare] = Field(min_length=1,max_length=1500)

    @model_validator(mode='after')
    def unique(self):
        if len({(s.row,s.step) for s in self.shares})!=len(self.shares):
            raise ValueError('Повторная позиция крепежа на шаге.')
        return self


class BlumGeometry(StrictModel):
    key: Literal['79B9454-00b709','79B9454-3dd0f5','79B9555-4f3c2c','79B9556-382419','79B9556-5ae3ea','79B3558-f6c487','79B3453-0a7e96','79B3451-48f9fe','79B9454-d77aef','79B9458-5be28f','79B9555-277d0c','79B9458-b99341','79B3453-f28ff3','79B9556-87a48e','79B9454-55b592','79B9555-09f9cd','79B9555-c62ee5','79B9556-9d5b7b','79B9556-d21eb4','79B9458-31c22b','79B3558-0eb55c','79B3558-236b19','79B3453-d8c809','79B9555-22d0d5','79B9556-51cb7e','79B9658-f9bae6','79B9658-7be049','79B3450-f8876a','79B3450-58f663','79B3450-8f420e','79B3451-4851af','79B3451-11769d','79B3453-e6ec59','79B3453-8ff2d5','79B9454-17cd0f','79B9454-9c460b','79B9456-ade276','79B9456-336fd2','79B9456-96b9d0','79B9458-f696ee','79B9555-24f5d4','79B9556-4634db','79B9556-19a23a','79B9658-615dd6','79B9658-55ef69','79B9458-86d9f5','79A4108.T-346800','71B4500C-0b2a13','71B9550-17c480','71T0550-c19a17','71B4500C-c6a9f7','75T4200-fd8be7','71B9650-e58084','71B9750-2d188d','71B9550-001a98','71B9650-f392ac','75T4100-970662','75T4100-6aac9d','79A4108.T-96c55f','75T4300-f7ae18','79A4108.T-ce91f2','79A4108.T-84bc47','79A4108.T-bd2d4f','71T0550-5246fd','71T0650-2cf1cb','71T0650-c55bf2','71T0650-0f8a16','71T0750-f91967','71B4500C-98d55f','71B4500C-ad6742','71B4500C-0a8d6e','71B4500C-dcd87e','71B4500C-944fea','71B4500C-1999d8','79B9555-f8077e','79B9555-1bbe09','79B9556-1f22af','79B9556-2d3108','79B9556-88c6dc','79B9658-98e8bf','79B9658-4bcab2','79B9458-e246d7','79B3453-72f572','79B3451-9ae28b']
    side: Literal['left','right']
    span: int = Field(strict=True,ge=180,le=580)
    height: int = Field(strict=True,ge=360,le=1500)
    depth: int = Field(strict=True,ge=120,le=800)


class BlumCase(BlumGeometry):
    shelf: bool=Field(strict=True)


class BlumAngle(BlumGeometry):
    body: str = Field(min_length=1,max_length=96)
    face: str = Field(min_length=1,max_length=96)


class FurnitureItem(StrictModel):
    blum_case: BlumCase | None = Field(default=None, exclude_if=lambda v:v is None)
    # Opt in only when the user has applied the row editor to a native kitchen.
    kitchenRowBands: Literal[True] | None = Field(default=None, exclude_if=lambda v:v is None)
    assembly_distribution: AssemblyDistribution | None = Field(default=None,exclude_if=lambda v:v is None)
    modus_pa02: PA02Frame | None = Field(default=None, exclude_if=lambda v:v is None)
    modus_partition: ModusPartition | None = Field(default=None, exclude_if=lambda v:v is None)
    modus_ms161: ModusMS161 | None = Field(default=None, exclude_if=lambda v:v is None)
    kitchenOffsets: KitchenCabinetOffsets | None = Field(default=None,exclude_if=lambda v:v is None)
    edging: EdgingSettings | None = Field(default=None,exclude_if=lambda v:v is None)
    item_id: str=Field(min_length=1,max_length=80)
    module_type: Literal['chest','base_cabinet','wall_cabinet','tall_cabinet','wardrobe','vanity','blank','modus_ms161','modus_partition','modus_pa02','blum_case']='chest'
    template_id: str|None=Field(default=None,max_length=80)
    bazis_id: str|None=Field(default=None,max_length=80)
    bazis_file: str|None=Field(default=None,max_length=240)
    bazis_sha256: str|None=Field(default=None,min_length=64,max_length=64)
    bazis_resize: bool=False
    name: str=Field(min_length=1,max_length=160)
    draft_execution: DraftExecution | None = Field(default=None, exclude_if=lambda value: value is None)
    x: float=Field(default=0,ge=-12000,le=12000,allow_inf_nan=False)
    z: float=Field(default=0,ge=-12000,le=12000,allow_inf_nan=False)
    upper_mount_offset_mm: int|None=Field(default=None,ge=-5000,le=5000,strict=True,exclude_if=lambda v:v is None)
    elevation_mm: Annotated[int,Field(strict=True)]|Annotated[float,Field(strict=True)]|None=Field(default=None,ge=0,le=5000)
    rotation: Literal[0,90,180,270]=0
    width: int|float=Field(ge=1,le=5800,multiple_of=0.25)
    height: int|float=Field(ge=1,le=3000)
    body_height: int|float|None=Field(default=None,ge=1,le=3000)
    base_height: int|None=Field(default=None,ge=0,le=300)
    worktop_thickness: int|None=Field(default=None,ge=0,le=100)
    legHeightMm: int | None = Field(default=None,ge=60,le=300,strict=True)
    rearServiceGapMm: float|None=Field(default=None,ge=-1200,le=1200,multiple_of=0.5,allow_inf_nan=False)
    plinthMaterialId: UUID|None=None
    countertopDepthMm: int|None=Field(default=None,ge=200,le=1200)
    countertopStockLengthMm: int|None=Field(default=None,ge=100,le=12000)
    countertopThicknessMm: int|None=Field(default=None,ge=12,le=100)
    countertopMaterialId: UUID|None=None
    countertopEnabled: bool=True
    countertopJoint: Literal['standard','euro']='standard'
    depth: int|float=Field(ge=1,le=5800,allow_inf_nan=False)
    layout: Literal['drawers','doors','combo','niche']='doors'
    drawers: int=Field(default=2,ge=0,le=8)
    base: Literal['plinth','legs','wall']='plinth'
    handles: Literal['handles','handleless']='handles'
    body_variant_id: UUID|None=None
    front_variant_id: UUID|None=None
    back_variant_id: UUID|None=None
    # Individual rectangular board; no inferred cabinet or fabricated BAZIS geometry.
    blank_length_mm: int|float|None=Field(default=None,ge=18,le=3000)
    blank_width_mm: int|float|None=Field(default=None,ge=10,le=3000)
    blank_front_material: Literal['glass','mirror','mdf']|None=Field(default=None,exclude_if=lambda v:v is None)
    blank_front_frame: str|None=Field(default=None,min_length=2,max_length=8,exclude_if=lambda v:v is None)
    blank_thickness_mm: int|float|None=Field(default=None,ge=3,le=48)
    blank_lamination: Literal['glued_18_18'] | None = Field(default=None,exclude_if=lambda v:v is None)
    blank_backing_variant_id: UUID|None = Field(default=None,exclude_if=lambda v:v is None)
    blank_edge_thickness_mm: float=Field(default=1,ge=0.4,le=3,allow_inf_nan=False)
    blank_axis: Literal['horizontal','side','back','front']|None=None
    blank_edge_code: str|None=Field(default=None,pattern=r'^[01]{4}$')
    blank_edge_overrides: str|None=Field(default=None,pattern=r'^[01-]{4}$',exclude_if=lambda v:v is None)
    blank_edge_materials: list[panel_tapes.PanelTape | None] | None = Field(default=None,min_length=4,max_length=4,exclude_if=lambda v:v is None)
    blank_plinth_notch: PlinthNotch|None=Field(default=None,exclude_if=lambda v:v is None)
    blank_ceiling_step: CeilingStep|None=Field(default=None,exclude_if=lambda v:v is None)
    blank_vent: VentCut|None=Field(default=None,exclude_if=lambda v:v is None)
    blank_machining: PanelCutList|None=Field(default=None,exclude_if=lambda v:v is None)
    blank_opening_review: str|None=Field(default=None,min_length=1,max_length=65536,exclude_if=lambda v:v is None)
    blank_cutouts: PanelOpenings|None=Field(default=None,exclude_if=lambda v:v is None)
    blank_site_trim: SiteTrim|None=Field(default=None,exclude_if=lambda v:v is None)
    blank_install: InstallationBoard|None=Field(default=None,exclude_if=lambda v:v is None)
    blank_grain: PanelGrain|None=Field(default=None,exclude_if=lambda v:v is None)
    blank_edge_pull: InsetEdgeGrip|None=Field(default=None,exclude_if=lambda v:v is None)
    blank_binding: BlankBinding|None=None
    blank_hook: BlankHook|None=None
    drawer_kit: DrawerKitInstallation|None=Field(default=None,exclude_if=lambda v:v is None)
    blank_shelf: ShelfValue|None=None
    blank_gola_runs: list[GolaCutLength]|None=Field(default=None,min_length=1,max_length=4096,exclude_if=lambda v:v is None)
    blank_plinth_run: list[UUID]|None=Field(default=None,min_length=2,max_length=100,exclude_if=lambda v:v is None)
    blank_cap_run: list[UUID]|None=Field(default=None,min_length=2,max_length=100,exclude_if=lambda v:v is None)
    blank_plinth_joint: PlinthJoint|None=Field(default=None,exclude_if=lambda v:v is None)
    kitchenGolaReview: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    kitchenVitrineHinge: NativeZ1Hinge | None = Field(default=None,exclude_if=lambda v:v is None)
    kitchenBackMount: RearMount | None = Field(default=None,exclude_if=lambda v:v is None)
    kitchenFilling: KitchenFilling | None = Field(default=None,exclude_if=lambda v:v is None)
    kitchen_trim: KitchenSideTrim|None=Field(default=None,exclude_if=lambda v:v is None)
    kitchenMezzanine: KitchenMezzanine|None=Field(default=None,exclude_if=lambda v:v is None)
    assistant_carcass: AssistantCarcass|None=None
    part_materials: dict[str,UUID]=Field(default_factory=dict,max_length=32)
    shelves: list[ShelfState]=Field(default_factory=list,max_length=16)
    doors_open: bool=False
    glass_shelf_count: int|None=Field(default=None,ge=0,le=8,strict=True)
    upper_shelf_count: int|None=Field(default=None,ge=0,le=8,strict=True)
    production_note: str=Field(default='',max_length=2000)
    appliance_details: ApplianceDetails|None=None
    installation_checks: InstallationChecks | None = Field(default=None, exclude_if=lambda value: value is None)
    worktop_fixture: WorktopFixture|None=None

    @model_validator(mode='after')
    def separated_heights(self):
        if (self.module_type=='blum_case') != bool(self.blum_case):
            raise ValueError('Нужны параметры углового шкафа Blum.')
        if self.blum_case:
            if (self.shelves or self.drawers or self.base!='wall' or self.base_height not in (0,None)
                or self.body_height!=self.height or self.height!=self.blum_case.height or self.depth>1200
                or self.depth<200 or self.bazis_file or self.bazis_id or self.bazis_sha256 or self.template_id
                or self.modus_pa02 or self.modus_partition or self.modus_ms161 or self.assistant_carcass
                or self.worktop_fixture or self.layout!='doors' or self.countertopEnabled or self.worktop_thickness
                or self.handles!='handleless' or (self.elevation_mm or 0)%1 or not self.body_variant_id
                or self.x*4%1 or self.z*4%1 or ':' in self.item_id or len(self.item_id)>62
                or any(getattr(self,k,None) for k in type(self).model_fields if k.startswith('blank_') and k!='blank_edge_thickness_mm')):
                raise ValueError('Проверьте параметры корпуса Blum и назначение материалов.')
            return self
        if self.blank_site_trim or self.blank_install:
            if (self.module_type!='blank' or not self.blank_length_mm or not self.blank_width_mm
                    or (self.blank_thickness_mm or 0)<10 or self.blank_front_material or self.blank_front_frame
                    or self.blank_shelf and not self.blank_shelf.startswith('board/')):
                raise ValueError('Монтажная планка и подрезка предназначены для плитных деталей.')
            if self.blank_install and (self.assistant_carcass or self.kitchen_trim or self.blank_binding):
                raise ValueError('Монтажная планка должна быть отдельной деталью.')
            if self.blank_site_trim:
                extra=self.blank_site_trim
                if (not (extra.length_mm or extra.width_mm)
                        or self.blank_length_mm+extra.length_mm>3000 or self.blank_width_mm+extra.width_mm>3000):
                    raise ValueError('Укажите припуск. Размер заготовки с припуском не больше 3000 мм.')
        if self.kitchenGolaReview:
            src={'bazis_id':self.bazis_id,'bazis_sha256':self.bazis_sha256}
            oven=self.bazis_id=='bazis.9e77f4333545' and self.bazis_sha256=='7de5d86b28ad697749e0e47f5f313da2df667817910500dfe4fd569641680206'
            if self.module_type!='base_cabinet' or not (oven or corner_variant(src)):
                raise ValueError('Запрос Gola относится к угловой тумбе или шкафу под духовку.')
        if self.kitchenVitrineHinge:
            identity={'bazis_id':self.bazis_id,'bazis_sha256':self.bazis_sha256}
            source=vitrine_variant(identity) or wall_special_variant(identity) or {}
            if not any((row.get('article') or '').startswith('70T950A.TL') for row in source.get('hardware_items',[])):
                raise ValueError('Выберите накладную петлю для подтверждённого источника Z1.')
        if o:=self.kitchenFilling:
            source={'bazis_id':self.bazis_id,'bazis_sha256':self.bazis_sha256}
            dryer=dryer_variant(source);cargo=cargo_variant(source);drawer=drawer_variant(source) or gola_variant(source)
            # The two original ball-bearing presets predate the variant manifest.
            ball={'bazis.39f282e08f0c':('f5f5c16f716ba2716f829ba6860768ce09667e540a7135265dc6f182a7fc24b2',2),
                  'bazis.5f5697e39e27':('f1db2bfd1400b00c073ec4fc3598412fbf4532bde75d11968ae1beabda6e1ac0',3)}.get(self.bazis_id)
            count=ball[1] if ball and ball[0]==self.bazis_sha256 else None
            if drawer and drawer.get('kind','drawers')=='drawers' and drawer.get('layout') in ('two','three'):count=2 if drawer['layout']=='two' else 3
            kind='dryer' if dryer else 'cargo' if cargo and not cargo.get('waste') else {2:'drawers-two',3:'drawers-three'}.get(count)
            version=dryer or cargo or drawer or {}
            if self.module_type!='base_cabinet' or kind!=o.kind:raise ValueError('Выберите исходный нижний модуль с этим наполнением.')
            if o.pull and (version.get('execution')=='gola' or version.get('opening')=='push' or DOOR_HARDWARE[o.pull]['length']>self.width-3):
                raise ValueError('Ручка должна помещаться на фасаде с открыванием за ручку.')
        if self.kitchenBackMount:
            donor={'bazis_id':self.bazis_id,'bazis_sha256':self.bazis_sha256}
            variant=gola_variant(donor) or corner_variant(donor)
            has_back=(self.bazis_id in D1 or self.bazis_id in D2 or self.bazis_id in DRAWERS or
                      cargo_variant(donor) or dryer_variant(donor) or drawer_variant(donor) or
                      variant and variant.get('purpose')!='sink')
            upper_back=upper_variant(donor) if self.module_type=='wall_cabinet' else None
            supported=(self.module_type=='base_cabinet' and has_back) or (upper_back and upper_back['filling']=='shelves')
            if not self.bazis_sha256 or self.kitchenFilling or not supported:
                raise ValueError('Исполнение ХДФ доступно для нижнего корпуса с задней стенкой и верхнего шкафа с полками.')
        if b:=(self.kitchenFilling.backMount if self.kitchenFilling else self.kitchenBackMount):
            if b.layout not in (('sides','perimeter') if b.kind=='groove' else ('left','both','right')) or b.depth>=18 or b.width<3 or (b.offset or 0)+b.width>=self.depth or (b.kind=='groove' and b.offset is None) or (b.kind=='rabbet' and b.offset) or (self.module_type=='base_cabinet' and b.layout=='perimeter' and b.offset+b.width>=80):
                raise ValueError('Проверьте посадку задней стенки модуля.')
        group=self.assistant_carcass
        key=self.item_id.removeprefix(str(group.group_id)+':') if group else ''
        if step:=self.blank_ceiling_step:
            if (self.module_type!='blank' or self.blank_axis!='side' or self.blank_thickness_mm!=18
                    or step.height>=self.height or self.depth<40 or self.blank_vent or self.blank_shelf):
                raise ValueError('Проверьте верхний выступ боковины.')
            if group:
                surround=group.spec.surround
                cap=surround and surround.cap
                prefix='mezz-' if surround and surround.upper else ''
                if (not cap or cap.fit!='visible' or cap.height!=step.height
                        or key not in (prefix+'left',prefix+'right')):
                    raise ValueError('Верхний выступ стойки не совпадает с потолочной закладной.')
        if (self.blank_lamination and (self.module_type!='blank' or self.blank_thickness_mm!=36 or self.blank_axis not in ('horizontal','side'))
                or group and bool(self.blank_lamination)!=(group.spec.panel_thickness(key)==36 and bool(group.spec.gluedPanels))):
            raise ValueError('Проверьте склейку детали из двух плит ЛДСП 18 мм.')
        if self.blank_backing_variant_id and (not self.blank_lamination or not self.body_variant_id):
            raise ValueError('Для второго декора укажите лицевую плиту и склейку 18 + 18 мм.')
        if group and self.blank_lamination:
            role='bottom' if group.spec.desk and re.fullmatch(r'shelf-base-\d+',key) else key
            layers=(group.spec.glueLayers or {}).get(role)
            if (layers and layers.face and self.body_variant_id!=layers.face or
                    self.blank_backing_variant_id!=(layers.backing if layers else None)):
                raise ValueError('Декоры слоёв склейки расходятся с назначением в анкете.')
        if self.drawer_kit:
            m=re.fullmatch(r'drawer-(\d+)-(\d+)-bottom',key)
            banks=group.spec.drawerBanks or [] if group else []
            expected_stock=8 if self.drawer_kit.system.startswith('av-77') else METAL_DRAWER_KITS.get(self.drawer_kit.system,{}).get('stock',16)
            if not m or self.blank_axis!='horizontal' or self.blank_thickness_mm!=expected_stock:
                raise ValueError(f'Комплект привязывается к дну шуфляды ЛДСП {expected_stock} мм.')
            slot,index=map(int,m.groups())
            bank=banks[slot] if slot<len(banks) else None
            install=self.drawer_kit
            kit=metal_drawer_kit(install.system,install.depth,install.height)
            hidden=bank and bank.hidden if index==2 and slot==0 else None
            expected=hidden or (bank.faces[index] if bank and index<len(bank.faces) else None)
            if hidden:
                spec=group.spec
                available=spec.depth-spec.rear_clearance-(0 if hidden.system.startswith('aq-') else 3)
                depth=kitchen_guide_depth(hidden.system,available,install.height,hidden.guideLength)
                if abs(install.depth-depth)>.001 or not kit or abs(self.width+kit['boards']['bottom']['deduction']-(spec.width-2*spec.thickness))>.11:
                    raise ValueError('Проверьте глубину и ширину скрытой шуфляды.')
            elif expected and expected.guideLength and bank.layout and (not group.spec.kitchenModel or group.spec.kitchenSample in ('pantry','drawer-doors')):
                available=group.spec.depth-group.spec.rear_clearance-((bank.hingeInsetMm or 3)+18 if bank.kind=='internal' else 0)
                if not kit or kit['length']!=expected.guideLength or abs(install.depth-kitchen_guide_depth(
                        expected.system,available,install.height,expected.guideLength))>.001:
                    raise ValueError('Длина направляющей не соответствует выбранной системе шуфляды.')
            elif expected and (expected.guideLength or expected.boxHeight or bank.series):
                available=group.spec.depth-group.spec.rear_clearance-(4 if expected.system=='slimbox-push' else 0)
                selector=expected.boxHeight or expected.height
                if selector is None or abs(install.height-selector)>.001 or abs(install.depth-kitchen_guide_depth(
                        expected.system,available,selector,expected.guideLength))>.001:
                    raise ValueError('Длина направляющей или высота короба не соответствует параметрам шуфляды.')
            if not expected or expected.system!=install.system or not kit or abs(self.depth-kit['boards']['bottom']['d'])>.11:
                raise ValueError('Выберите подходящую систему шуфляды из БАЗИС.')
        trim=re.fullmatch(r'trim-(left|right)(?:-([2-9]|[1-9][0-9]+))?-(face|return|end)',key)
        trim_side=getattr(group.spec.surround,trim[1],None) if trim and group and self.item_id.startswith(str(group.group_id)+':') else None
        split_trim=bool(trim_side and trim_side.split and self.module_type=='blank' and self.blank_thickness_mm==18 and (
            trim_side.kind=='filler' and (trim[3],self.blank_axis) in (('face','back'),('return','side')) or
            trim_side.kind=='end' and (trim[3],self.blank_axis)==('end','side')))
        if trim and (trim[2] or trim_side and trim_side.split) and not split_trim:
            raise ValueError('Часть боковой планки должна соответствовать делению выбранной стороны.')
        # In the back orientation the board's local width is its installed vertical length.
        # A custom start, height or finished external drawer can put either end on a thousandth.
        split_scale=1000
        def on_grid(value,scale):
            scaled=(value or 0)*scale
            return abs(scaled-round(scaled))<1e-6 if scale==1000 else scaled%1==0
        kb_bottom=group and group.spec.kitchenKB and key=='bottom'
        if kb_bottom:
            spec=group.spec
            rear=spec.backMount
            trim=(rear.offset or 0)+rear.width if rear and rear.layout and rear.layout!='perimeter' else 0
            depth=spec.depth-trim-spec.kitchenKB.setback
            if (self.blank_axis!='horizontal' or self.blank_thickness_mm!=spec.thickness
                    or abs((self.blank_width_mm or 0)-depth)>.0001):
                raise ValueError('Проверьте вычет профиля KB из глубины дна.')
        if not kb_bottom and not on_grid(self.blank_width_mm,10 if self.blank_ceiling_step else split_scale if split_trim and self.blank_axis=='back' else 2):
            raise ValueError('Проверьте точность ширины заготовки.')
        if split_trim and (not 100<=self.height<=2780 or any(not on_grid(v,split_scale) for v in (self.height,self.body_height,self.blank_length_mm,self.elevation_mm))):
            raise ValueError('Проверьте точность раскроя и высоту каждой части боковой планки от 100 до 2780 мм.')
        mount=group.spec.backMount if group else None
        fit=group.spec.partFits.get(key) if group and group.spec.partFits else None
        if group and key.startswith('custom-'):
            custom=next((p for p in group.spec.nichePanels or [] if 'custom-'+p.id==key),None)
            if custom and custom.fixing and (custom.axis!='horizontal' or custom.left or not self.blank_binding
                    or self.blank_shelf!='board/'+custom.fixing or self.blank_binding.gap_left_mm
                    or self.blank_binding.gap_right_mm or custom.length!=self.blank_length_mm):
                raise ValueError('Проверьте крепёж собственной детали между стойками.')
            if fit and (not custom or fit.depth is not None or fit.stock and (
                    fit.stock!=self.blank_thickness_mm or fit.stock!=group.spec.thickness
                    or str(fit.material)!=str(self.body_variant_id))):
                raise ValueError('Проверьте отделку собственной детали.')
        if fit and fit.stock and fit.stock!=group.spec.thickness and key in ('left','right','top','bottom') and (
                self.blank_thickness_mm!=fit.stock or str(self.body_variant_id)!=str(fit.material)):
            raise ValueError('Проверьте материал и толщину выбранной детали шкафа.')
        if fit and fit.depth is not None:
            if self.blank_axis not in ('side','horizontal') or self.depth!=fit.depth or self.blank_width_mm!=fit.depth:
                raise ValueError('Глубина панели не совпадает с индивидуальной настройкой детали.')
            if group.spec.coupeMS161 or group.spec.desk or group.spec.dresser or group.spec.kitchenModel:
                raise ValueError('Индивидуальная глубина доступна в обычном шкафу.')
        if group and key.startswith('mezz-') and group.spec.surround and group.spec.surround.upper:
            mount=group.spec.surround.upper.groove or mount
        preset=bool(mount and mount.layout)
        back_key=key.removeprefix('mezz-') if group and group.spec.surround and group.spec.surround.upper else key
        split_back=group and group.spec.backDivider is not None and key in ('back','back-right')
        if key=='back-right' and group and not split_back:
            raise ValueError('Вторая часть ХДФ требует выбора стойки для стыка.')
        grid_back=bool(group and group.spec.backGrid and re.fullmatch(r'back-grid-[0-5]-[0-5]',key))
        if grid_back:
            row,col=map(int,key.split('-')[-2:])
            spec=group.spec
            xs=[0,*spec.backGrid.x,spec.width-2]
            ys=[0,*spec.backGrid.y,spec.height-2]
            if (self.blank_axis!='back' or self.blank_thickness_mm not in (3,4) or self.blank_edge_code!='0000'
                    or col+1>=len(xs) or row+1>=len(ys) or self.blank_length_mm!=xs[col+1]-xs[col]
                    or self.blank_width_mm!=ys[row+1]-ys[row]):
                raise ValueError('Размеры части ХДФ не совпадают с разрезами задней стенки.')
        hdf=bool((preset and back_key=='back' or split_back or grid_back) and self.blank_axis=='back')
        if self.blank_binding and not kb_bottom and not on_grid(self.blank_binding.depth_offset_mm,4 if preset else 2):
            raise ValueError('Для этой привязки допустим шаг 0,5 мм.')
        face=re.fullmatch(r'drawer-(\d+)-(\d+)-face',key)
        banks=group.spec.drawerBanks if group and face else None
        slot,index=map(int,face.groups()) if face else (-1,-1)
        handles = (group.spec.front.handles or {}).values() if group and group.spec.front else ()
        individual = bool(group) and (bool(group.spec.front and group.spec.front.edgeProfiles) or any(h.article in ('118124','118129') for h in handles) or
                    any(f.handle and f.handle.article in ('118124','118129') for b in group.spec.drawerBanks or [] if b for f in b.faces))
        if self.blank_gola_runs and (key!='top' or not individual or self.blank_axis!='horizontal' or any(r.length_mm>group.spec.width for r in self.blank_gola_runs)):
            raise ValueError('Проверьте длины профилей Gola этого шкафа.')
        if individual and key=='top' and not self.blank_gola_runs:raise ValueError('В раскрое шкафа отсутствует выбранный профиль Gola.')
        if self.blank_vent:
            hole=self.blank_vent
            hood=group and group.spec.kitchenHood
            route=group and group.spec.kitchenVent
            allowed={r.diameter for r in route.runs} if route else {hood.diameter} if hood else set()
            if (self.module_type!='blank' or hole.diameter not in allowed or not self.blank_width_mm or not self.blank_length_mm
                    or self.blank_axis not in ('horizontal','side','back')
                    or not re.fullmatch(r'(?:(?:mezz-)?(?:top|bottom|back|left|right)|shelf-vent-(?:hood-cap|(?:mezz-)?floor|fixed-[0-3])|vent-(?:mezz-)?turn-[lr])',key)
                    or min(hole.u,hole.v,self.blank_width_mm-hole.u,self.blank_length_mm-hole.v)<hole.diameter/2+3):
                raise ValueError('Проверьте вырез под воздуховод и его привязку к модулю.')
        if self.blank_grain and (self.module_type!='blank' or self.blank_lamination or
                self.blank_front_material or self.blank_front_frame or
                self.blank_shelf and not self.blank_shelf.startswith('board/') or
                self.blank_grain.grid and self.blank_axis!='front'):
            raise ValueError('Проверьте направление текстуры и тип детали.')
        if group and (group.spec.cutouts or {}).get(key) != self.blank_cutouts:
            raise ValueError('Вырезы на детали должны совпадать с анкетой шкафа.')
        if self.blank_cutouts:
            if (self.module_type != 'blank' or not self.blank_width_mm or not self.blank_length_mm
                    or ((self.blank_thickness_mm or 0) < 10 and not (group and self.blank_axis=='back'
                        and self.blank_thickness_mm in (3,4) and self.blank_edge_code=='0000'
                        and (key in ('back','back-right') or grid_back or re.fullmatch(r'back-section-[0-3]',key))
                        and not any(op.bands for op in self.blank_cutouts)))
                    or self.blank_front_material or self.blank_front_frame
                    or self.blank_shelf and not self.blank_shelf.startswith('board/')):
                raise ValueError('Сквозной вырез требует детали из плиты.')
            zones = []
            if self.blank_vent:
                vent = self.blank_vent
                r = vent.diameter / 2
                zones.append((vent.u-r, vent.v-r, vent.u+r, vent.v+r))
            for cut in self.blank_cutouts:
                x, y, a, b = cut.bounds(self.blank_width_mm, self.blank_length_mm)
                if any(x<=i and a>=u and y<=j and b>=v for u,v,i,j in zones):
                    raise ValueError('Зоны сквозных вырезов пересекаются.')
                zones.append((x, y, a, b))
        if self.blank_machining:
            if self.module_type!='blank' or (self.blank_thickness_mm or 0)<10 or not self.blank_length_mm or not self.blank_width_mm or self.blank_shelf and not self.blank_shelf.startswith('board/'):
                raise ValueError('Обработка требует плиты с заданными размерами.')
            for op in self.blank_machining:
                op.check_board(self.blank_width_mm,self.blank_length_mm,self.blank_thickness_mm)
        if group and mount and mount.edges and key in mount.edges:
            seat=mount.edges[key]
            groove=next(iter(self.blank_machining or []),None)
            if (not groove or groove.kind!=mount.kind or groove.edge!='x0' or groove.lightSystem or
                    groove.face!=int(key in ('right','bottom')) or groove.width!=seat.width or
                    groove.depth!=seat.depth or groove.offset!=seat.offset):
                raise ValueError('Выборка под ХДФ не совпадает с размерами выбранной детали.')
        if group and (group.spec.lighting or any(c.lightSystem for c in self.blank_machining or ())):
            lines=(group.spec.lighting or {}).get(key,[])
            lit=[c for c in self.blank_machining or () if c.lightSystem]
            if len(lines)!=len(lit):
                raise ValueError('Количество пазов подсветки должно совпадать с анкетой шкафа.')
            for setting,cut in zip(lines,lit):
                edge='x0' if setting.anchor=='back' else 'x1'
                offset=(self.blank_width_mm-cut.width)/2 if setting.anchor=='center' else setting.offset
                if (setting.system!=cut.lightSystem or setting.face!=cut.face or cut.edge!=edge or
                    cut.offset is None or abs(cut.offset-offset)>.00001 or setting.fullPanel and
                    ((cut.start or 0)!=(setting.start or 0) or (cut.end or 0)!=(setting.end or 0))):
                    raise ValueError('Положение паза подсветки должно совпадать с анкетой шкафа.')
        if group and key.startswith('mezz-door-') and group.spec.surround and group.spec.surround.upper and group.spec.surround.upper.handle:
            if group.spec.kitchenModel:
                raise ValueError('Для антресоли кухни сохраните штатное открывание.')
            group.spec.surround.upper.handle.check_size(self.width,self.height,self.elevation_mm)
        grip=self.blank_edge_pull
        edging=self.edging or (group.spec.edging if group else None)
        economy=edging is not None and edging.mode=='economy'
        required_edges=set()
        if (self.module_type == 'modus_pa02') != (self.modus_pa02 is not None):
            raise ValueError('Проверьте параметры каркаса PA 02.')
        if not self.modus_pa02 and self.depth > 1200:
            raise ValueError('Глубина модуля до 1200 мм.')
        if (self.module_type == 'modus_partition') != (self.modus_partition is not None):
            raise ValueError('Для перегородки требуется самостоятельная схема.')
        if self.module_type != 'modus_ms161' and ((self.width > 3000 and not self.modus_partition and not self.modus_pa02) or self.modus_ms161):
            raise ValueError('Проверьте ширину и тип модуля.')
        if self.module_type=='blank' and group and not edging and not (group.spec.sinkDrawer and key.startswith('sink-')) and sink_board(group.spec.recipe, self.blank_thickness_mm, self.blank_front_frame, self.blank_shelf):
            self.blank_edge_code='1111'
        if self.module_type=='blank' and self.blank_edge_code is not None:
            if not economy and self.blank_axis=='horizontal' and self.blank_binding:
                holder = self.blank_shelf or self.blank_binding.mounting
                if holder is None and not re.search(r':(bottom|top|rail-[^:]+)$',self.item_id):
                    holder='sekura-95388'
                if holder=='sekura-95388' or holder and re.fullmatch(r'board/\d+',holder):
                    required_edges.update(range(4))
            if grip:
                required_edges.add({'right':0,'left':1,'bottom':2,'top':3}[grip.edge])
            for op in self.blank_machining or ():
                if op.kind=='rabbet' or op.kind=='groove' and (not economy or op.edge!='x0'):
                    required_edges.add({'x1':0,'x0':1,'y0':2,'y1':3}[op.edge])
            self.blank_edge_code=''.join('1' if i in required_edges else bit for i,bit in enumerate(self.blank_edge_code))
        panel_tapes.validate(self)
        drawer_face=banks[slot].faces[index] if banks and slot<len(banks) and banks[slot] and index<len(banks[slot].faces) else None
        saved_handle=drawer_face.handle if drawer_face else (group.spec.front.handles or {}).get(key) if group and group.spec.front else None
        # A workshop/basket stores the article and edge separately. Any custom
        # groove belongs to this part and still passes the grip geometry checks.
        kitchen_grip = kitchen_panel_grip(group.spec, key) if group else None
        if kitchen_grip:
            if (not self.item_id.startswith(str(group.group_id) + ':') or not grip
                    or (grip.article, grip.edge) != kitchen_grip
                    or grip.install != getattr(group.spec.kitchenHandlePosition, 'install', None)):
                raise ValueError('Врезная ручка детали должна совпадать с ручкой этого фасада в анкете.')
        elif group and (grip is not None or isinstance(saved_handle,InsetEdgeGrip)) and (
                not self.item_id.startswith(str(group.group_id)+':') or grip!=saved_handle):
            raise ValueError('Врезная ручка детали должна совпадать с ручкой этого фасада в анкете.')
        if grip and self.blank_axis!='front':
            raise ValueError('Врезная ручка устанавливается в торец фасада.')
        workshop_datum=group and group.spec.workshop and (group.spec.workshop.alignment or group.spec.kitchenStandard in (7,8))
        fitted=bool(self.blank_axis=='front' and drawer_face and (banks[slot].layout or individual or grip or workshop_datum) or grip and not group)
        vertical=[self.height,self.body_height or 0,self.blank_length_mm or 0,self.elevation_mm or 0]
        if fitted and any(abs(v-round(v,3))>1e-8 for v in vertical):
            raise ValueError('Для фасада шуфляды допустима точность до 0,001 мм.')
        door=bool(self.blank_axis=='front' and group and group.spec.front and re.fullmatch(r'door-(?:(?:lower|upper|section-[0-3])-)?(?:left|right)',key))
        aligned_door=bool(door and group.spec.workshop and group.spec.workshop.alignment and key.startswith(('door-upper-','door-lower-')))
        inner_match=re.fullmatch(r'drawer-(\d+)-(\d+)-front',key)
        inner_panel=False
        if inner_match and group:
            slot,index=map(int,inner_match.groups())
            banks=group.spec.drawerBanks or []
            faces=banks[slot].faces if slot<len(banks) and banks[slot] else []
            inner_panel=index<len(faces) and METAL_DRAWER_KITS.get(faces[index].system,{}).get('innerBoard',False)
        metal_board=self.blank_thickness_mm==16 and bool(inner_panel or re.fullmatch(r'drawer-\d+-\d+-(bottom|rear)',key)
            or group and group.spec.sinkDrawer and re.fullmatch(r'sink-(base|bridge|(left|right)-(bottom|rear))',key))
        upper_turn=bool(group and group.spec.kitchenModel=='wall-corner' and group.spec.workshop and group.spec.workshop.cornerFinish=='vmud' and key in ('back','corner-strip-edge-body','corner-strip-edge-face','corner-strip-edge-end','corner-insert-bottom','corner-insert-top'))
        appliance_back=bool(group and group.spec.kitchenModel=='tall-appliance' and key in ('appliance-back-upper','appliance-back-lower','appliance-insert'))
        hettich_wall=quadro_strip=False
        if group and self.blank_thickness_mm==16 and (match:=re.fullmatch(r'drawer-(\d+)-(\d+)-(side-left|side-right|front)',key)):
            slot,index=map(int,match.groups()[:2])
            banks=group.spec.drawerBanks or []
            faces=banks[slot].faces if slot<len(banks) and banks[slot] else []
            hettich_wall=index<len(faces) and METAL_DRAWER_KITS.get(faces[index].system,{}).get('wooden',False)
            quadro_strip=bool(hettich_wall and match[3]=='front' and self.blank_axis=='back'
                and self.item_id.startswith(str(group.group_id)+':') and banks[slot].kind=='internal'
                and faces[index].system in ('ht-q25-shelf-i','ht-q25hd-shelf-i')
                and self.blank_width_mm==self.height==38 and self.depth==16
                and self.width==self.blank_length_mm and 560<=self.width<=760)
        thin_av=self.blank_thickness_mm==8 and self.drawer_kit and self.drawer_kit.system.startswith('av-77')
        precise_part=metal_board or hettich_wall or thin_av or key in ('oven-support','micro-support','appliance-cap') or aligned_door or appliance_back
        if precise_part and any(not on_grid(v,1000) for v in vertical):
            raise ValueError('Точность этой детали до 0,001 мм.')
        basket_face=bool(self.blank_axis=='front' and group and (group.spec.kitchenBasket or group.spec.sinkDrawer) and re.fullmatch(r'basket-face-[1-3]',key))
        workshop_face=bool(group and group.spec.workshop and self.blank_axis=='front' and key in ('oven-fixed','dishwasher-face','fridge-lower','fridge-upper','corner-blind','corner-filler','tall-cargo-face'))
        if (door and not aligned_door or basket_face or workshop_face) and any(v*2%1 for v in vertical):raise ValueError('Шаг размеров створки 0,5 мм.')
        post=bool(self.blank_axis=='side' and group and re.fullmatch(r'(?:niche-\d+-\d+(?:-\d+)?-divider|fold-return-door-(?:left|right))',key))
        flush=bool(self.blank_binding and self.blank_binding.gola_flush)
        if self.blank_binding and self.blank_binding.gola_setback_mm is not None and not flush:
            raise ValueError('Уточните привязку полки к профилю Gola.')
        if flush and (not key.startswith('shelf-') or not (individual or group.spec.front and (group.spec.front.topProfile or group.spec.front.division and group.spec.front.division.gola))):
            raise ValueError('Вынос полки относится к выбранному профилю Gola.')
        if post and any(v*2%1 for v in vertical):raise ValueError('Шаг размеров стойки 0,5 мм.')
        if hdf and any(v*2%1 for v in vertical):
            raise ValueError('Шаг размеров задней стенки 0,5 мм.')
        if upper_turn and any(not on_grid(v,2) for v in vertical):
            raise ValueError('Шаг размеров планок ВМУД 0,5 мм.')
        # Loose parts and drawer spacers are sized independently of the
        # whole-millimetre cabinet. Do not quantize thickness, XYZ or boring.
        half_board=self.module_type=='blank' and (
            not group and not self.kitchen_trim or
            group and (drawer_face is not None or key.startswith('drawer-') and '-spacer-' in key or
                       key in ('plinth-return-left','plinth-return-right')))
        panel_step=2 if half_board else 1
        length_step=4 if self.blank_plinth_joint else panel_step
        if not upper_turn and not precise_part and not fitted and not door and not basket_face and not workshop_face and not post and not hdf and not split_trim and (self.height*panel_step%1 or (self.body_height or 0)*panel_step%1 or (self.blank_length_mm or 0)*length_step%1 or ((self.elevation_mm or 0)*2)%1):
            raise ValueError('Проверьте точность размеров детали.')
        if self.upper_mount_offset_mm is not None and self.module_type!='wall_cabinet':
            raise ValueError('Отметка навески относится к верхнему шкафу.')
        upper=group.spec.surround.upper if group and group.spec.surround else None
        setup=(group.spec.front.hinges or {}).get(key) if door else None
        raw=setup.special if setup and setup.special and setup.special.production and setup.special.kind!='fold' else None
        if self.blank_front_material!=(raw.material if raw else None) or raw and (
                self.module_type!='blank' or self.blank_thickness_mm!=raw.thickness or self.blank_edge_code!='0000'
                or self.body_variant_id or self.blank_machining or self.blank_shelf or grip or self.blank_lamination):
            raise ValueError('Специальный фасад должен соответствовать материалу петли и не иметь ПВХ.')
        profile=setup.modusFrame if setup else None
        z1=setup and setup.article in Z1_HINGES or upper and upper.frame and re.fullmatch(r'mezz-door-(left|right)',key)
        framed=profile or ('Z1' if z1 else None)
        depth=modus_frames.ALL_FRAMES[profile]['depth'] if profile else 20.5
        if self.blank_front_frame!=framed or framed and (
                self.module_type!='blank' or self.blank_axis!='front' or self.blank_thickness_mm!=depth or self.blank_edge_code!='0000'
                or self.body_variant_id or self.blank_machining or self.blank_lamination or self.blank_shelf or grip):
            raise ValueError('Фасад витрины должен соответствовать рамке и петлям в анкете.')
        cap_part=bool(group and group.spec.surround and group.spec.surround.cap and (
            key in ('trim-cap-face','trim-cap-base','trim-cap-upright') or group.spec.surround.cap.shape and
            re.fullmatch(r'trim-cap-(?:strip-top|(?:decor|board)-[01]-(?:vertical|flat|upper|strip))',key)))
        if group and group.spec.surround and group.spec.surround.lower and key in ('trim-lower-board','trim-lower-decor'):
            cap_part=True
            lower=group.spec.surround.lower
            if (self.blank_axis!='back' or self.blank_thickness_mm!=18 or self.height!=lower.height
                    or not self.blank_cap_run and self.width!=group.spec.width-(lower.gapLeft or 0)-(lower.gapRight or 0)):
                raise ValueError('Размеры нижней фальшпланки не совпадают с анкетой шкафа.')
        if profile:
            if any(abs(v*20-round(v*20))>1e-6 for v in (self.x,self.z)):
                raise ValueError('Координаты рамки Modus задаются с шагом 0,05 мм.')
            if group.spec.thickness!=18:
                raise ValueError('Для рамки Modus нужна боковина 18 мм.')
            modus_frames.hinge_count(profile,self.width,self.height,group.spec.front.massKg,
                                     setup.modusHandle and setup.modusHandle.model_dump())
        elif cap_part:
            if key.startswith(('trim-cap-board-', 'trim-cap-decor-')):
                setting=group.spec.surround.cap
                if setting.panel and (str(setting.panel)!=str(self.body_variant_id) or self.blank_thickness_mm!=setting.stock):
                    raise ValueError('Декор или толщина закладной не совпадают с анкетой.')
            if self.depth*2%1 or any(abs(v*20-round(v*20))>1e-6 for v in (self.x,self.z)):
                raise ValueError('Проверьте координаты потолочной закладной.')
        elif kb_bottom:
            if not all(on_grid(v,20) for v in (self.x,self.z,self.depth)):
                raise ValueError('Проверьте координаты установки KB.')
        elif self.depth*2%1 or self.x*8%1 or self.z*8%1:
            raise ValueError('Проверьте точность координат и глубину детали.')
        elif (self.blank_thickness_mm or 0)>40:
            raise ValueError('Толщина плиты не должна превышать 40 мм.')
        if self.blank_thickness_mm is not None and not framed and self.blank_thickness_mm%1:
            raise ValueError('Укажите толщину плиты в целых миллиметрах.')
        if self.blank_axis=='front':
            corner_trim=bool(group and group.spec.kitchenModel=='base-corner' and group.spec.kitchenStandard in (5,6) and key in ('corner-strip-edge-end','corner-strip-edge-face'))
            tw=bool(door and key in ('door-left','door-right') and group.spec.kitchenModusFit and group.spec.kitchenModusFit.sku in ('TW 08','TW 09'))
            if tw and (self.blank_thickness_mm!=16 or self.blank_edge_code!='1111' or self.blank_edge_thickness_mm!=1 or grip or framed or raw):
                raise ValueError('Для TW 08 и 09 требуется основа 16 мм и ПВХ 1 мм.')
            if not tw and not framed and not raw and not self.kitchen_trim and (self.module_type!='blank' or self.blank_edge_code!='1111' or self.blank_edge_thickness_mm not in ((1,) if corner_trim else (1,2)) or self.blank_thickness_mm!=18):
                raise ValueError('Для фасада нужна плита 18 мм и кромка ПВХ по всем четырём торцам. На новых фасадах ПВХ 1 мм.')
            if grip:
                grip.check_size(self.width,self.height,group.spec.front.hinge_side(key) if door else None)
        else:
            fitted_width=appliance_back or (group and group.spec.kitchenModel=='base-corner' and key=='corner-strip-edge-face' and self.blank_axis=='side') or (preset and back_key in ('left','right','bottom','top','back','back-right')) or (back_key=='right' and mount and mount.kind=='rabbet')
            av_rear=metal_board and group and re.fullmatch(r'drawer-(\d+)-(\d+)-rear',key)
            if av_rear:
                slot,index=map(int,av_rear.groups())
                banks=group.spec.drawerBanks or []
                faces=banks[slot].faces if slot<len(banks) and banks[slot] else []
                system=faces[index].system if index<len(faces) else None
                if system in METAL_DRAWER_KITS and system.startswith('av-'):
                    expected_height=METAL_DRAWER_KITS[system]['sizes'][0]['kits'][0]['boards']['rear']['h']
                    if self.blank_axis!='back' or self.blank_width_mm!=expected_height:
                        raise ValueError('Высота задней стенки не соответствует комплекту AvanTech YOU.')
                    half_board=True
            width_step=split_scale if kb_bottom else split_scale if split_trim and self.blank_axis=='back' else 10 if self.blank_ceiling_step else 2 if fitted_width or grid_back or (av_rear and half_board) else panel_step
            mv_board=False
            if group and self.blank_thickness_mm==18 and (mv:=re.fullmatch(r'drawer-(\d+)-(\d+)-(side-left|side-right|rear|bottom)',key)):
                slot,index=map(int,mv.groups()[:2])
                banks=group.spec.drawerBanks or []
                faces=banks[slot].faces if slot<len(banks) and banks[slot] else []
                mv_board=index<len(faces) and METAL_DRAWER_KITS.get(faces[index].system,{}).get('stock')==18
            elevation_step=1000 if precise_part else split_scale if split_trim else 2 if post or flush or hdf or upper_turn or mv_board else 1
            if self.width*(4 if self.blank_plinth_joint else 2 if hdf or upper_turn else panel_step)%1 or not on_grid(self.blank_width_mm,width_step) or not on_grid(self.elevation_mm,elevation_step):
                raise ValueError('Проверьте точность размеров детали корпуса.')
        if self.assistant_carcass and self.assistant_carcass.spec.backThickness and self.item_id==str(self.assistant_carcass.group_id)+':back':
            expected_edges='1111' if edging and edging.mode=='premium' else ''.join('1' if i in required_edges else '0' for i in range(4))
            if self.blank_axis!='back' or self.blank_edge_code!=expected_edges or self.blank_thickness_mm!=self.assistant_carcass.spec.backThickness:
                raise ValueError('Проверьте толщину вкладной задней стенки и кромку вдоль выборки.')
        if group and key in ('plinth','plinth-left','plinth-right','plinth-rear'):
            if self.blank_axis!='back' or self.blank_edge_code!='1111':
                raise ValueError('Цоколь шкафа должен иметь ПВХ по четырём торцам.')
        if self.blank_plinth_run and (not self.assistant_carcass or self.blank_plinth_run[0]!=self.assistant_carcass.group_id or
                                     self.item_id!=str(self.assistant_carcass.group_id)+':plinth' or len(set(self.blank_plinth_run))!=len(self.blank_plinth_run)):
            raise ValueError('Общий цоколь должен ссылаться на шкафы своего ряда.')
        if self.blank_plinth_joint:
            model=(group.spec.kitchenModel or '') if group else ''
            joint=self.blank_plinth_joint
            # A tower only extends outwards under the fillers. Inner corner cuts remain base-only.
            tower=model.startswith('tall-') and 0<=joint.start_mm<=1200 and -1200<=joint.end_mm<=0
            if not (model.startswith('base-') or tower) or key!='plinth' or self.blank_axis!='back':
                raise ValueError('Проверьте стык цоколя нижней кухонной тумбы или добор пенала.')
        elif (not profile and not kb_bottom and not cap_part and (self.x*4%1 or self.z*4%1)) or self.width*2%1:
            raise ValueError('Координаты модуля имеют шаг 0,25 мм, ширина — 0,5 мм.')
        if self.blank_hook:
            if self.module_type!='blank' or self.blank_axis not in ('back','side'):
                raise ValueError('Крючок доступен на вертикальной заготовке.')
            span=self.width if self.blank_axis=='back' else self.depth
            along=self.blank_hook.along_mm if self.blank_hook.along_mm is not None else span/2
            height=self.blank_hook.height_mm if self.blank_hook.height_mm is not None else self.height/2
            count=self.blank_hook.count
            half_row=(count-1)*span/(2*count)
            if along-half_row<15 or along+half_row+15>span or (count>1 and span/count<30) or height<27.592 or height+98.148>self.height:
                raise ValueError('Крючок выходит за край заготовки.')
        if self.blank_shelf and (self.module_type!='blank' or self.blank_axis!='horizontal'
                                 or not shelf_valid(self.blank_shelf,18 if self.blank_lamination else self.blank_thickness_mm)):
            raise ValueError('Проверьте фурнитуру полки.')
        if self.kitchen_trim:
            trim_setup=self.kitchen_trim
            toe=trim_setup.part==-1
            post=trim_setup.component=='post'
            if (self.module_type!='blank' or self.assistant_carcass or self.blank_binding or self.blank_shelf
                or trim_setup.component and (trim_setup.mount!='wall' or toe)
                or post and self.blank_width_mm!=80 and not 100<=self.blank_width_mm<=1200
                or trim_setup.appliance and (trim_setup.mount!='overlay' or trim_setup.start!='floor' or self.blank_edge_code!='1111')
                or self.blank_axis!=('side' if post or trim_setup.mount=='overlay' and not toe else 'front')
                or self.blank_thickness_mm is None or self.blank_thickness_mm<10
                or trim_setup.width_mm is not None and (trim_setup.mount!='wall' or not post and trim_setup.width_mm!=self.blank_width_mm)
                or trim_setup.part is not None and trim_setup.tier!='tall'
                or toe and (trim_setup.start!='plinth' or not self.item_id.endswith(':kitchen-toe'))
                or trim_setup.tier!='tall' and trim_setup.height_mm is not None and trim_setup.height_mm!=self.blank_length_mm):
                raise ValueError('Проверьте габариты, материал и привязку кухонной планки.')
        if self.kitchenMezzanine and self.module_type!='wall_cabinet':
            raise ValueError('Антресоль кухни монтируется над навесным шкафом.')
        if self.assistant_carcass and self.module_type!='blank':
            raise ValueError('Параметры корпуса помощника доступны только заготовкам.')
        if self.blank_binding and (self.module_type!='blank' or self.blank_axis!='horizontal'):
            raise ValueError('Привязка доступна только горизонтальной полке.')
        if self.module_type=='blank':
            if self.bazis_id or self.template_id or any(v is None for v in (
                self.blank_length_mm,self.blank_width_mm,self.blank_thickness_mm,self.blank_axis,self.blank_edge_code
            )):
                raise ValueError('У заготовки должны быть длина, ширина, толщина, ориентация и код ПВХ')
            l,w,t=self.blank_length_mm,self.blank_width_mm,self.blank_thickness_mm
            drawer=drawer_face=None
            if group and key.startswith('hutch:'):
                drawer=re.fullmatch(r'hutch:drawer-(0)-(0)-(side-left|side-right|front|rear|face|bottom)',key)
                if not group.spec.deskHutch or not drawer and key not in ('hutch:left','hutch:right','hutch:top','hutch:bottom','hutch:back'):
                    raise ValueError('Деталь надстройки отсутствует в анкете стола.')
            elif self.assistant_carcass and self.assistant_carcass.spec.drawerBanks:
                group_prefix=str(self.assistant_carcass.group_id)+':'
                drawer=re.fullmatch(r'drawer-(\d+)-(\d+)-(side-left|side-right|front|rear|face|bottom)',self.item_id[len(group_prefix):]) if self.item_id.startswith(group_prefix) else None
                if drawer:
                    section,index=map(int,drawer.group(1,2))
                    banks=self.assistant_carcass.spec.drawerBanks
                    hidden=section==0 and index==2 and banks[0] and banks[0].hidden
                    if hidden:
                        if (t!=16 or drawer[3] not in ('bottom','rear') or
                                drawer[3]=='bottom' and not self.drawer_kit or drawer[3]=='rear' and self.blank_axis!='back'):
                            raise ValueError('У скрытой шуфляды только дно и задняя стенка ЛДСП 16 мм.')
                    elif section>=len(banks) or not banks[section] or index>=len(banks[section].faces):
                        raise ValueError('Деталь шуфляды отсутствует в анкете шкафа.')
                    wood=not hidden and not banks[section].faces[index].system
                    guide = (banks[section].faces[index].guide or banks[section]) if wood else None
                    rear_stock = banks[section].faces[index].rearStock if wood else None
                    drawer_face = banks[section].faces[index] if wood else None
                    if wood and drawer_face.wood16 and drawer[3] in ('side-left','side-right','front'):
                        expected_stock=drawer_face.wall_stock(drawer[3])
                        expected_axis='back' if drawer[3]=='front' else 'side'
                        chosen=drawer_face.wall_material(drawer[3])
                        if t!=expected_stock or self.blank_axis!=expected_axis or chosen and self.body_variant_id!=chosen:
                            raise ValueError('Проверьте материал и толщину стенок шуфляды.')
                    if wood and drawer[3]=='bottom' and drawer_face.floorStock:
                        if (t!=4 or self.blank_axis!='horizontal' or self.blank_edge_code!='0000'
                                or self.body_variant_id!=drawer_face.panels['bottom'].material):
                            raise ValueError('Для дна ХДФ 4 мм нужен выбранный материал без кромок.')
                    if rear_stock and drawer[3]=='rear' and (t!=rear_stock or self.blank_axis!='back'
                            or self.body_variant_id!=banks[section].faces[index].panels['rear'].material):
                        raise ValueError('Проверьте толщину и материал задней стенки шуфляды.')
                    if wood and guide.railLength and drawer[3] in ('side-left','side-right','bottom'):
                        deduction=10 if guide.railFamily=='concealed' else 4 if drawer[3]=='bottom' else 0
                        groove=banks[section].faces[index].floorGroove
                        if drawer[3]=='bottom' and groove:
                            deduction=drawer_face.wall_stock('front')+(rear_stock or 18)-2*(groove.depth-(1 if groove.clearance is None else groove.clearance))
                        if w!=guide.railLength-deduction:
                            raise ValueError('Глубина детали не соответствует зафиксированной направляющей.')
                    if wood and guide.railFamily=='concealed' and t!=18:
                        raise ValueError('Для шуфляды PRIME нужна плита 18 мм.')
                    if wood and guide.railFamily=='concealed' and drawer[3] in ('bottom','side-left','side-right') and w not in (290,340,390,440,490,540):
                        raise ValueError('Глубина детали PRIME должна соответствовать выбранной длине направляющей.')
            trim_face=group and group.spec.surround and (key in ('trim-left-face','trim-right-face') or split_trim and trim[3]=='face') and self.blank_axis=='back'
            cap_upright=group and group.spec.surround and group.spec.surround.cap and key=='trim-cap-upright' and self.blank_axis=='back'
            duct_side=group and group.spec.kitchenVent and self.blank_axis=='side' and re.fullmatch(r'vent-(?:mezz-)?[lr][0-4]',key)
            hood_shelf=group and group.spec.kitchenHood and self.blank_axis=='horizontal' and re.fullmatch(r'shelf-(?:hood-floor|vent)-(?:left|right)(?:-[0-3])?',key)
            short_toe=self.kitchen_trim and self.kitchen_trim.part==-1 and self.item_id.endswith(':kitchen-toe')
            short_box_back=False
            if group and self.blank_axis=='back' and w==55-self.blank_thickness_mm and (rear:=re.fullmatch(r'drawer-(\d+)-(\d+)-rear',key)):
                slot,index=map(int,rear.groups())
                banks=group.spec.drawerBanks or []
                faces=banks[slot].faces if slot<len(banks) and banks[slot] else []
                short_box_back=index<len(faces) and (faces[index].system or '').startswith(('lb-n-','mb-n-'))
            if w<(10 if short_toe else 40) and not cap_upright and not quadro_strip and not short_box_back:
                raise ValueError('Ширина заготовки от 40 мм.')
            bay_shelf=group and group.spec.kitchenDryer and group.spec.kitchenDryer.side and self.blank_axis=='horizontal' and re.fullmatch(r'shelf-dryer-(?:floor|[0-4])', key)
            pad = group and group.spec.coupeMS161 and re.fullmatch(r'drawer-(\d+)-spacer-(left|right)-(nose|heel)', key)
            if pad:
                banks = group.spec.drawerBanks or []
                slot = int(pad[1])
                bank = banks[slot] if slot < len(banks) else None
                width = getattr(bank, 'coupe'+pad[2].capitalize(), None)
                if bank and getattr(bank.coupeReturn,pad[2],None):
                    if pad[3]!='nose' or self.blank_axis!='front' or t!=18 or l!=bank.height or w!=width:
                        raise ValueError('Проверьте лицевую планку Г-образной проставки купе.')
                elif width != 50 or self.blank_axis != 'back' or l != 50 or t != 18:
                    raise ValueError('Проверьте планку проставки купе 50 × 18 мм.')
            swing_nose = group and not group.spec.coupeMS161 and re.fullmatch(r'drawer-(\d+)-spacer-(left|right)-nose',key)
            if swing_nose:
                banks = group.spec.drawerBanks or []
                slot = int(swing_nose[1])
                bank = banks[slot] if slot < len(banks) else None
                if (not bank or bank.swingReturn is None or self.blank_axis!='front' or t!=18 or l!=bank.height or
                        w!=getattr(bank,'spacer'+swing_nose[2].capitalize()+'Mm')):
                    raise ValueError('Проверьте лицевую планку Г-образной проставки.')
            toe_end = group and key in ('plinth-left','plinth-right')
            toe_return = group and key in ('plinth-return-left','plinth-return-right')
            if group and key=='plinth-rear':
                spec=group.spec
                leg=spec.feet
                if (not leg or not leg.toeRear or t!=spec.thickness or w!=leg.height-(leg.toeGap or 3)
                        or l!=spec.width-sum(spec.panel_thickness(k) for k in ('left','right') if getattr(leg,k))):
                    raise ValueError('Проверьте высоту и размер заднего цоколя.')
            if group and group.spec.feet and (key=='plinth' or key.startswith('plinth-section-') or toe_end):
                leg=group.spec.feet
                if leg.toeSkipFront or leg.toeGap and w!=leg.height-leg.toeGap:
                    raise ValueError('Проверьте высоту и расположение переднего цоколя.')
            if toe_return:
                spec = group.spec
                leg = spec.feet
                end = key.split('-')[-1]
                if (not leg or leg.toeReturns not in ('both',end) or self.blank_axis!='side' or
                        self.blank_edge_code!='1111' or t!=spec.thickness or l!=leg.height-(leg.toeGap or 3) or
                        w!=spec.depth-(t if leg.toeRear else 0)-(0 if leg.toeSkipFront else leg.front-30-(t if leg.toeJoint=='sides' else 0))):
                    raise ValueError('Проверьте стык, кромку и размер бокового цоколя.')
            if toe_end:
                side = key.split('-')[1]
                spec = group.spec
                trim = spec.surround and getattr(spec.surround, side)
                if (not trim or trim.start != 'plinth' or not spec.feet or getattr(spec.feet,side) != 'side'
                        or l != (18 if trim.kind == 'end' else trim.width) or t != 18 or w != spec.feet.height-(spec.feet.toeGap or 3)):
                    raise ValueError('Проверьте дополнительную секцию цоколя под боковой планкой.')
            if l<40 and not toe_end:
                raise ValueError('Длина заготовки от 40 мм.')
            tb_rear = (group and group.spec.sinkDrawer and group.spec.sinkDrawer.model.startswith('tb')
                       and key in ('sink-left-rear', 'sink-right-rear') and self.blank_axis=='back' and w==84
                       and t in (16,18) and self.blank_edge_code=='0000' and l==88+(group.spec.width-600)/4)
            if l<(88 if tb_rear else 18 if toe_end else 57 if toe_return else 40 if short_toe or duct_side or (workshop_face and key=='oven-fixed' and group.spec.kitchenModel=='base-oven') else 50 if pad else 80 if bay_shelf or hood_shelf else 100) and not (group and group.spec.kitchenModel=='base-oven' and drawer and drawer[3]=='face' and l>=75) and not trim_face and not grip and not (drawer and drawer[3].startswith('side-') and self.blank_axis=='side' and (t==18 or t==16 and ((drawer_face and drawer_face.wood16) or hettich_wall))):
                raise ValueError('Длина заготовки от 100 мм.')
            thin_bottom=drawer and drawer[3]=='bottom' and self.blank_axis=='horizontal' and self.blank_edge_code=='0000' and (t==3 or thin_av or t==4 and drawer_face and drawer_face.floorStock==4)
            if w>1200 and self.blank_axis!='back':
                raise ValueError('Ширина заготовки больше 1200 мм допустима только для задней панели')
            glass=bool(self.blank_shelf and not self.blank_shelf.startswith('board/'))
            if glass and (self.blank_edge_code!='0000' or self.body_variant_id or int(self.blank_shelf.split('/')[0])!=t):
                raise ValueError('Неверная толщина или материал стеклянной полки.')
            if t<10 and not raw and not glass and not thin_bottom and not (t in (3,4) and self.blank_axis=='back' and self.blank_edge_code=='0000'):
                raise ValueError('ХДФ 3/4 мм допустим только для задней панели без ПВХ')
            body_depth=w-(self.blank_ceiling_step.projection if self.blank_ceiling_step else 0)
            expected={'horizontal':(l,t,w),'side':(t,l,body_depth),'back':(l,w,t),'front':(w,l,t)}[self.blank_axis]
            if (self.width,self.height,self.depth)!=expected:
                raise ValueError('Габариты заготовки не соответствуют ориентации')
            if self.base!='wall' or self.base_height not in (None,0) or self.worktop_thickness not in (None,0):
                raise ValueError('Заготовка не имеет цоколя и столешницы')
            if self.body_height not in (None,self.height):
                raise ValueError('Высота заготовки должна соответствовать её геометрии')
            if f:=self.worktop_fixture:
                if not group or (group.spec.kitchenModel,f.kind) not in (('base-sink','sink'),('base-corner','sink'),('base-oven','hob'),('base-drawer-unit','hob')) or key!='bottom' or abs(f.offset_x)+f.width/2>self.width/2 or f.front_offset+f.depth>(self.countertopDepthMm or (group.spec.kitchenWorktop.depth if group.spec.kitchenWorktop else 600))-20:
                    raise ValueError('Проверьте мойку и её положение на столешнице.')
            if self.shelves or self.drawers or self.plinthMaterialId:
                raise ValueError('У отдельной детали нет корпусного наполнения')
            return self
        if self.modus_partition or self.modus_pa02:
            if self.modus_pa02 and self.base != 'plinth':
                raise ValueError('Установите стойки PA 02 на пол.')
            if (self.drawers or self.shelves or self.base_height not in (0, None) or self.elevation_mm not in (None, 0)
                    or self.body_height not in (None, self.height) or self.bazis_file or self.bazis_id or self.bazis_sha256
                    or self.worktop_fixture or self.layout != 'doors' or self.countertopEnabled or self.worktop_thickness
                    or self.assistant_carcass or self.template_id or self.handles != 'handleless'):
                raise ValueError('Перегородка устанавливается в проём без корпуса.')
            (self.modus_partition or self.modus_pa02).validate_opening(self.width, self.height, self.depth)
            return self
        if self.module_type=='modus_ms161':
            kit = self.modus_ms161
            if (not kit or len(kit.pattern) != len(kit.leaves) or self.depth != (100 if kit.returns else 80) or
                    self.width-kit.setback('left')-kit.setback('right') < 500 or
                    self.height-kit.setback('top')-kit.setback('bottom') < 500 or
                    self.height < 500 or self.height % 1 or self.width % 1 or self.drawers or self.shelves or
                    self.base_height not in (0, None) or self.elevation_mm not in (None, 0) or
                    self.body_height not in (None, self.height) or self.bazis_file or self.bazis_id or self.bazis_sha256 or
                    self.worktop_fixture or self.layout != 'doors' or self.countertopEnabled or self.worktop_thickness):
                raise ValueError('Проверьте проём, число створок и состав комплекта Modus.')
            return self
        if self.countertopDepthMm is not None and self.countertopDepthMm<300:
            raise ValueError('Для этого модуля глубина столешницы от 300 мм.')
        if self.width<150 or self.height<250 or self.depth<200 or (self.body_height is not None and self.body_height<150):
            raise ValueError('Размер меньше допустимого для модуля')
        if self.module_type!='wall_cabinet' and self.elevation_mm not in (None,0):
            raise ValueError('Высота навески доступна только для верхнего шкафа')
        if f:=self.worktop_fixture:
            if self.module_type!='base_cabinet' or not self.countertopEnabled:
                raise ValueError('Worktop fixture requires a lower cabinet with a worktop')
            if abs(f.offset_x)+f.width/2>self.width/2:
                raise ValueError('Worktop fixture exceeds cabinet width')
            if f.front_offset+f.depth>(self.countertopDepthMm or 600)-20:
                raise ValueError('Worktop fixture requires 20 mm front and rear margins')
        if self.module_type!='tall_cabinet' and (self.depth%1 or self.x%0.5 or self.z%0.5):
            raise ValueError('Дробная глубина с шагом 0,5 мм и координаты 0,25 мм доступны только пеналам')
        source={'bazis_id':self.bazis_id,'bazis_sha256':self.bazis_sha256,'bazis_file':self.bazis_file}
        v=gola_variant(source) or dryer_variant(source) or cargo_variant(source)
        dish=dishwasher(source)
        is_gola=(v and v.get('execution')=='gola') or (dish and dish.get('variant')=='gola')
        expected_gap=(self.countertopDepthMm or 600)-self.depth-18.5 if is_gola else 50
        if self.kitchenOffsets:
            if self.module_type!='base_cabinet' or self.rearServiceGapMm is None or not 0<=self.rearServiceGapMm<=300:
                raise ValueError('Проверьте отступ фасада от столешницы и положение корпуса относительно стены.')
        elif self.rearServiceGapMm is not None and self.rearServiceGapMm!=expected_gap:
            raise ValueError('Gola: от фасада до края столешницы должно быть 0,5 мм' if is_gola else 'Задний зазор обычного нижнего шкафа — 50 мм')
        if any(not key or len(key)>80 or not all(c.isalnum() or c in '-_' for c in key) for key in self.part_materials):
            raise ValueError('Invalid production part material key')
        if self.legHeightMm is not None:
            if self.module_type!='base_cabinet' or self.base=='wall':
                raise ValueError('Kitchen legs require a lower cabinet')
            if self.base_height is not None and self.base_height!=self.legHeightMm:
                raise ValueError('Leg height and legacy base height must agree')
            self.base_height=self.legHeightMm
        if self.countertopThicknessMm is not None:
            if self.worktop_thickness is not None and self.worktop_thickness!=self.countertopThicknessMm:
                raise ValueError('Countertop thickness aliases must agree')
            self.worktop_thickness=self.countertopThicknessMm
        if self.countertopStockLengthMm not in (None,4100) and self.countertopMaterialId is None:
            raise ValueError('Choose a catalogue worktop to change the stock length')
        # Additive JSON fields; no database migration or mass rewrite of projects.
        base=0 if self.base=='wall' else self.base_height if self.base_height is not None else 80 if self.base=='plinth' else 60
        if self.base=='wall' and self.base_height not in (None,0):
            raise ValueError('Suspended modules have no floor base')
        if self.height-base<150 or (self.body_height is not None and self.body_height+base!=self.height):
            raise ValueError('Module height must equal base plus body; worktop is separate')
        if self.worktop_thickness and (self.module_type!='base_cabinet' or self.depth>750):
            raise ValueError('Worktop is supported only for compatible lower modules')
        body=self.height-base
        single_door_ids={'bazis.0211e4f77fc4','bazis.784bf9af84f8','bazis.facfa0cd038b','bazis.b226370aab54',
                         'bazis.858266606bc5','bazis.2175c60e84a6','bazis.b89bf9852860','bazis.60f79b573cd1','bazis.460987c9a8e8'}
        if (self.bazis_id in single_door_ids or (not self.bazis_id and self.template_id in {'base.one_door','wall.one_door','tall.one_door','base.drawer_door','base.drawers2_door','wall.horizontal'})) and self.width>600:
            raise ValueError('Ширина модуля с одной дверью не должна превышать 600 мм')
        if self.bazis_id=='bazis.9e77f4333545':
            if self.width!=600:
                raise ValueError('Ширина НШД-600 всегда 600 мм')
            if self.bazis_sha256=='7de5d86b28ad697749e0e47f5f313da2df667817910500dfe4fd569641680206' and body<720:
                raise ValueError('Высота корпуса НШД с нишей 595 мм должна быть не меньше 720 мм')
        if self.bazis_id=='bazis.b4420a0b4bbc' and self.bazis_sha256=='e5145e6878304cde87b0344685ac309ed92302216394e01c6bb2fbdebb5b7b60':
            if not 800<=self.width<=1231:
                raise ValueError('Установочная ширина углового модуля 800–1231 мм; дверца не больше 600 мм')
            if not 450<=self.depth<=700 or not 600<=body<=1000:
                raise ValueError('Проверьте глубину и высоту корпуса углового модуля')
        corner=corner_variant({'bazis_id':self.bazis_id,'bazis_sha256':self.bazis_sha256})
        if corner:
            maximum=1231 if corner['door_count']==1 else 1834
            if not 800<=self.width<=maximum:
                raise ValueError(f'Установочная ширина углового модуля 800–{maximum} мм; каждая дверца не больше 600 мм')
            if not 450<=self.depth<=700 or not 600<=body<=1000:
                raise ValueError('Проверьте глубину и высоту корпуса углового модуля')
        upper=upper_variant({'bazis_id':self.bazis_id,'bazis_sha256':self.bazis_sha256})
        if self.bazis_id in UPPER_BY_ID:
            if not upper:raise ValueError('Фрагмент верхнего шкафа не совпадает с проверенным исходником')
            if self.module_type!='wall_cabinet' or self.base!='wall' or base!=0:
                raise ValueError('Верхний шкаф — навесной, без основания')
            error=upper_error(dict(width=self.width,height=self.height,depth=self.depth),upper)
            if error:raise ValueError(error)
            self.bazis_file=self.bazis_file or upper['source_file'];self.bazis_resize=True
            self.layout='doors';self.drawers=0
            if upper['execution']!='handles':self.handles='handleless'
        if self.bazis_id in DISHWASHER_BY_ID:
            error=dishwasher_error(self.model_dump())
            if error:raise ValueError(error)
            v=dishwasher(self.model_dump());self.bazis_file=self.bazis_file or v['source_file'];self.bazis_resize=True
            self.layout='doors';self.drawers=0;self.handles='handleless' if v['variant']=='gola' else self.handles
        if self.bazis_id in MODERN_BY_ID:
            error=modern_error(self.model_dump())
            if error:raise ValueError(error)
            v=modern_variant(self.model_dump());self.bazis_file=self.bazis_file or v['source_file'];self.bazis_resize=True
            self.layout='doors';self.drawers=0;self.shelves=[];self.handles='handles' if v['execution']=='handles' else 'handleless'
        if self.bazis_id in WALL_SPECIAL_BY_ID:
            error=wall_special_error(self.model_dump())
            if error:raise ValueError(error)
            v=wall_special_variant(self.model_dump());self.bazis_file=self.bazis_file or v['source_file'];self.bazis_resize=not v.get('fixed_native')
            self.layout='doors';self.drawers=0;self.shelves=[];self.handles='handles' if v['execution']=='handles' else 'handleless'
            if v['family'].startswith('vitrine'):self.front_variant_id=None
        if self.bazis_id in OPEN_TALL_BY_ID:
            error=open_tall_error(self.model_dump())
            if error:raise ValueError(error)
            v=open_tall_variant(self.model_dump());self.bazis_file=self.bazis_file or v['source_file'];self.bazis_resize=True
            self.layout='niche';self.drawers=0;self.shelves=[];self.handles='handleless';self.front_variant_id=None;self.doors_open=False
        if self.bazis_id in CARGO_BY_ID:
            error=cargo_error(self.model_dump())
            if error:raise ValueError(error)
            v=cargo_variant(self.model_dump());self.bazis_file=self.bazis_file or v['source_file'];self.bazis_resize=True
            self.layout='drawers';self.drawers=1;self.shelves=[]
            self.handles='handleless' if v['execution']=='gola' else 'handles'
        if self.bazis_id in PULLOUT_DRYER_BY_ID:
            error=dryer_error(self.model_dump())
            if error:raise ValueError(error)
            v=dryer_variant(self.model_dump());self.bazis_file=self.bazis_file or v['source_file'];self.bazis_resize=True
            self.layout='drawers';self.drawers=2;self.handles='handleless' if v['execution']=='gola' else 'handles'
        if self.bazis_id in GOLA_BY_ID:
            data=self.model_dump();error=gola_error(data)
            if error:raise ValueError(error)
            gola=gola_variant(data);self.bazis_file=self.bazis_file or gola['source_file'];self.bazis_resize=True;self.handles='handleless'
            self.layout=gola['kind'];self.drawers=gola['drawer_count']
        drawer=drawer_variant({'bazis_id':self.bazis_id,'bazis_sha256':self.bazis_sha256})
        if self.bazis_id in DRAWER_BY_ID:
            if not drawer:raise ValueError('Фрагмент ящиков не совпадает с проверенным исходником')
            if self.module_type!='base_cabinet' or self.base=='wall' or base not in (80,100,150):
                raise ValueError('Ящики: нижний модуль на ножках 80, 100 или 150 мм')
            if not 350<=self.width<=1200 or not 600<=body<=1000 or not 300<=self.depth<=700:
                raise ValueError('Размеры шкафа: корпус 600–1000 мм, глубина 300–700 мм, ширина 350–1200 мм.')
            _,error=drawer_configuration(dict(bazis_id=self.bazis_id,bazis_sha256=self.bazis_sha256,height=self.height,base_height=base,depth=self.depth))
            if error:raise ValueError(error)
            self.bazis_file=self.bazis_file or drawer['source_file'];self.bazis_resize=True
            self.layout='drawers';self.drawers=drawer['drawer_count']
            if drawer['opening']=='push':self.handles='handleless'
        vitrine=vitrine_variant({'bazis_id':self.bazis_id,'bazis_sha256':self.bazis_sha256})
        if self.bazis_id in VITRINE_BY_ID and not vitrine:
            raise ValueError('Исходный файл витрины не совпадает с проверенной моделью')
        if self.glass_shelf_count is not None and not vitrine:
            raise ValueError('Стеклянные полки доступны только для проверенной витрины')
        if vitrine:
            if self.module_type!='tall_cabinet' or base!=100 or self.base=='wall':
                raise ValueError('Витрина устанавливается на опоры 100 мм')
            if not 300<=self.width<=600 or not 1800<=self.height<=2800 or not 450<=self.depth<=700:
                raise ValueError('Проверьте размеры витрины: 300–600 × 1800–2800 × 450–700 мм')
            if not vitrine['global_elastic_defined'] and (self.width,self.height,self.depth)!=(600,2000,600):
                raise ValueError('Две стороны + L: исходная витрина имеет фиксированный размер 600 × 2000 × 600 мм')
            self.bazis_resize=vitrine['global_elastic_defined']
            self.bazis_file=self.bazis_file or vitrine['source_file']
            self.handles='handleless'
            self.front_variant_id=None
        tall=tall_variant({'bazis_id':self.bazis_id,'bazis_sha256':self.bazis_sha256})
        if self.bazis_id in {v['id'] for v in TALL_GOLA_VARIANTS} and not tall:
            raise ValueError('Пенал Gola не совпадает с проверенным исходником')
        if self.upper_shelf_count is not None and not tall and not open_tall_variant(self.model_dump()):
            raise ValueError('Количество верхних полок доступно только для проверенного пенала')
        if tall:
            if tall.get('execution')=='gola':
                self.handles='handleless'
                self.bazis_file=self.bazis_file or tall['source_file']
                self.bazis_resize=True
            if self.module_type!='tall_cabinet' or base!=100 or self.base=='wall':
                raise ValueError('Пенал устанавливается на цоколь 100 мм')
            if not 300<=self.width<=600*tall['doors_per_section'] or not 1800<=self.height<=2800 or not 300<=self.depth<=700:
                raise ValueError('Проверьте размеры пенала: глубина 300–700 мм, высота 1800–2800 мм; ширина одной створки не больше 600 мм')
            if tall.get('family')=='appliance':
                if self.width!=600 or not 500<=self.depth<=700 or self.height<tall['min_height']:
                    raise ValueError(f"Пенал под технику: ширина 600 мм, глубина 500–700 мм, высота от {tall['min_height']} мм")
                count=self.upper_shelf_count if self.upper_shelf_count is not None else len(tall['upper_shelves'])
                if self.height-18-tall['upper_bottom']-count*18<=0:
                    raise ValueError('Полки не помещаются в верхнем отделении')
        for shelf in self.shelves:
            if corner and corner['purpose']=='sink':continue
            if shelf.enabled and (shelf.offset_mm-shelf.thickness/2<0 or shelf.offset_mm+shelf.thickness/2>body):
                raise ValueError('Shelf position must stay inside the cabinet body')
        return self

class MaterialAppearance(StrictModel):
    scale: float=Field(default=1,ge=.25,le=4,allow_inf_nan=False)
    rotation: Literal[0,90,180,270]=0
    finish: Literal['auto','matte','satin','gloss']='auto'

class PresentationFinish(StrictModel):
    texture: Literal['matte','oak','plaster']
    color: str=Field(pattern=r'^#[0-9a-fA-F]{6}$')


class ForestLight(StrictModel):
    mode: Literal['day','studio','dusk']
    shadow: int = Field(ge=0,le=100,strict=True)
    power: int = Field(ge=0,le=100,strict=True)
    kelvin: Literal[2700,3500,4000]
    exposure: int = Field(ge=70,le=140,strict=True)


class DisplaySettings(StrictModel):
    forestLight: ForestLight | None=Field(default=None,exclude_if=lambda v:v is None)
    floorTint: str | None=Field(default=None,pattern=r'^#[0-9a-fA-F]{6}$',exclude_if=lambda v:v is None)
    ceilingFinish: PresentationFinish | None=Field(default=None,exclude_if=lambda v:v is None)
    doorFinish: PresentationFinish | None=Field(default=None,exclude_if=lambda v:v is None)
    renderRoomId: int | None=Field(default=None,ge=1,le=15,strict=True)
    environmentPreset: Literal['graphite','warm-oak','classic','studio','warm','showroom']='graphite'
    wallColor: str=Field(default='#878e90',pattern=r'^#[0-9a-fA-F]{6}$')
    floorMaterial: Literal['oak','marble','light-stone','concrete']='oak'
    lightingPreset: Literal['daylight','warm','neutral']='neutral'
    usePaletteFloor: bool=False
    usePaletteLight: bool=False
    wallFinishes: dict[Literal['a','b','c','d'],Literal['porcelain','chalk','pearl','linen','limestone','sand','mushroom','sage','clay','sageDark','slate','graphite','basalt']]=Field(default_factory=dict,max_length=4)
    materialAppearance: dict[UUID,MaterialAppearance]=Field(default_factory=dict,max_length=500)

    @model_validator(mode='before')
    @classmethod
    def complete_room_preset(cls,value):
        if not isinstance(value,dict) or not isinstance(value.get('environmentPreset'),str):
            return value
        defaults={
            'graphite':('#878e90','oak','neutral'),'warm-oak':('#c9c1b1','oak','neutral'),
            'classic':('#bbc1bb','oak','neutral'),'studio':('#f0ede6','light-stone','daylight'),
            'warm':('#e5dccf','oak','warm'),'showroom':('#d3ddd4','oak','neutral'),
        }
        preset=defaults.get(value['environmentPreset'])
        if preset is None:return value
        return dict(zip(('wallColor','floorMaterial','lightingPreset'),preset))|value

class MaterialIdentity(StrictModel):
    materialId: UUID|None=None
    article: str|None=Field(default=None,max_length=500)
    manufacturer: str|None=Field(default=None,max_length=200)

class CountertopSettings(StrictModel):
    joint: Literal['standard','euro']='standard'

class RowPlinth(StrictModel):
    id: str=Field(min_length=1,max_length=80)
    members: list[str]=Field(default_factory=list,max_length=100)
    automatic: bool=False
    excluded_members: list[str]=Field(default_factory=list,max_length=100)
    shape: Literal['straight','left','right','u']='straight'
    width: int|None=Field(default=None,ge=100,le=6000)
    height: int|None=Field(default=None,ge=40,le=300)
    depth: int|None=Field(default=None,ge=40,le=1200)
    inset: int=Field(default=40,ge=0,le=300)
    material_id: UUID|None=None

    @model_validator(mode='after')
    def manual_members(self):
        if not self.automatic and not self.members:
            raise ValueError('Manual plinth requires row members')
        return self

class WallPanel(StrictModel):
    automatic: bool=False
    excluded_members: list[str]=Field(default_factory=list,max_length=100)
    id: str=Field(min_length=1,max_length=80)
    kind: Literal['skinali','ldsp','tile']='skinali'
    shape: Literal['straight','left','right','u']='straight'
    wall: Literal['a','b','c','d']='a'
    offset: int=Field(default=0,ge=0,le=12000)
    width: int=Field(default=2000,ge=100,le=6000)
    height: int=Field(default=600,ge=100,le=2000)
    elevation: int=Field(default=858,ge=0,le=4900)
    depth: int=Field(default=400,ge=50,le=6000)
    thickness: int=Field(default=6,ge=3,le=40)
    color: str=Field(default='#e7e3da',pattern=r'^#[0-9a-fA-F]{6}$')
    material_id: UUID|None=None
    tile_width: int=Field(default=600,ge=100,le=1200)
    tile_height: int=Field(default=300,ge=100,le=1200)
    grout: int=Field(default=2,ge=1,le=10)
    grout_color: str=Field(default='#bcb8af',pattern=r'^#[0-9a-fA-F]{6}$')

    @model_validator(mode='after')
    def finish_thickness(self):
        supported={'skinali':(6,8,10,12) if self.material_id else (6,),
                   'ldsp':(16,18),'tile':(8,10,12)}
        if self.thickness not in supported[self.kind]:
            raise ValueError('Thickness does not match wall panel kind')
        if self.kind=='tile' and self.material_id is not None:
            raise ValueError('Tiles do not use catalogue sheet materials')
        return self

class WallLight(StrictModel):
    id: str=Field(min_length=1,max_length=80)
    wall: Literal['a','b','c','d']='a'
    offset: int=Field(default=0,ge=0,le=12000)
    width: int=Field(default=2000,ge=100,le=6000)
    elevation: int=Field(default=1444,ge=30,le=4900)
    enabled: bool=True
    brightness: int=Field(default=80,ge=0,le=100)
    temperature: Literal[2700,3000,4000]=3000
    finish: Literal['aluminium','black']='aluminium'

CameraNumber=Annotated[float,Field(ge=-1000,le=1000,allow_inf_nan=False)]
class PresentationView(StrictModel):
    aspect: float | None=Field(default=None,gt=0,allow_inf_nan=False)
    id: str=Field(min_length=1,max_length=80)
    name: str=Field(min_length=1,max_length=60)
    mode: Literal['3d','top','front','left','right']='3d'
    position: tuple[CameraNumber,CameraNumber,CameraNumber]
    target: tuple[CameraNumber,CameraNumber,CameraNumber]
    up: tuple[CameraNumber,CameraNumber,CameraNumber]=(0,1,0)
    zoom: float=Field(default=1,ge=.01,le=100,allow_inf_nan=False)
    orthoSpan: float=Field(default=3,gt=0,le=1000,allow_inf_nan=False)
    fov: float=Field(default=32,ge=10,le=100,allow_inf_nan=False)
    viewOffset: tuple[Annotated[float,Field(ge=-2,le=2,allow_inf_nan=False)],Annotated[float,Field(ge=-2,le=2,allow_inf_nan=False)]]=(0,0)

    @model_validator(mode='after')
    def valid_camera(self):
        if sum((a-b)**2 for a,b in zip(self.position,self.target))<.0001 or not .99<=sum(v*v for v in self.up)<=1.01:
            raise ValueError('Camera needs a direction and a unit up vector')
        return self

class AlbumSettings(StrictModel):
    hide_prices: bool = Field(default=False,strict=True,exclude_if=lambda v:not v)
    order_number: str=Field(default='',max_length=60)

def _validate_back_seams(items):
    from .blank_bindings import local_point

    groups={}
    for part in items:
        meta=part.assistant_carcass
        if meta and meta.spec.backDivider is not None:
            groups.setdefault((meta.group_id,meta.spec.backDivider),{})[part.item_id]=part
    for (group,index),parts in groups.items():
        first,second,post=(parts.get(f'{group}:{key}') for key in ('back','back-right',f'divider-{index}'))
        if not first or not second or not post or post.blank_axis!='side':
            raise ValueError('Для стыка нужны обе части ХДФ и выбранная стойка.')
        if (any(p.blank_axis!='back' or p.blank_thickness_mm!=3 or p.blank_edge_code!='0000'
                or p.rotation!=post.rotation for p in (first,second))
                or first.height!=second.height or first.elevation_mm!=second.elevation_mm
                or first.body_variant_id!=second.body_variant_id):
            raise ValueError('Обе части задней стенки должны быть из одного ХДФ 3 мм на общей высоте.')
        x,z=local_point(post,post.rotation)
        for part,side in ((first,1),(second,-1)):
            px,pz=local_point(part,post.rotation)
            if abs(px+side*part.width/2-x)>.001 or abs(pz+1.5-(z-post.depth/2))>.001:
                raise ValueError('Стык ХДФ должен прилегать к оси выбранной стойки.')


def _validate_trim_facade_levels(items):
    """The first side segment must reach the lowest finished exterior front on that side."""
    from .blank_bindings import local_point
    groups={}
    for panel in items:
        meta=panel.assistant_carcass
        surround=meta and meta.spec.surround
        if not surround or not any(s and s.start=='facade' for s in (surround.left,surround.right)):
            continue
        prefix=str(meta.group_id)+':'
        if panel.item_id.startswith(prefix):
            groups.setdefault(meta.group_id,{})[panel.item_id[len(prefix):]]=panel
    for parts in groups.values():
        meta=next(iter(parts.values())).assistant_carcass
        spec=meta.spec
        widths=spec.clear_widths()
        fronts=[]
        for key,panel in parts.items():
            if panel.blank_axis!='front':
                continue
            drawer=re.fullmatch(r'drawer-(\d+)-\d+-face',key)
            if drawer:
                banks=spec.drawerBanks or []
                slot=int(drawer[1])
                if slot>=len(banks) or not banks[slot] or banks[slot].kind!='external':
                    continue
            elif not re.fullmatch(r'door-(?:(?:lower|upper|section-[0-3])-)?(?:left|right)',key):
                continue
            x,_=local_point(panel,panel.rotation)
            grip=panel.blank_edge_pull
            rise=DOOR_HARDWARE[grip.article]['edgeRise'] if grip and getattr(grip.install,'kind',None)!='inner' else 0
            edge=grip.edge if grip else None
            fronts.append((x-panel.width/2-(rise if edge=='left' else 0),
                           x+panel.width/2+(rise if edge=='right' else 0),
                           (panel.elevation_mm or 0)-(rise if edge=='bottom' else 0)))
        for side,sign,span in [('left',1,widths[0]),('right',-1,widths[-1])]:
            setting=getattr(spec.surround,side)
            if not setting or setting.start!='facade' or side not in parts:
                continue
            outer=parts[side]
            first=parts.get(f'trim-{side}-'+('end' if setting.kind=='end' else 'face'))
            if not first:
                continue
            x,_=local_point(outer,outer.rotation)
            probe=x+sign*(outer.width/2+span/4)
            floors=[y for lo,hi,y in fronts if lo<=probe<=hi]
            if not floors:
                raise ValueError('У выбранной боковины отсутствует наружный фасад нижнего корпуса.')
            floor=min(floors)
            if abs((first.elevation_mm or 0)-floor)>.00001:
                raise ValueError('Низ боковой детали должен совпадать с готовым фасадом у выбранной боковины.')
            spec.check_side_limits(setting,*spec.side_limits(setting,facade_floor=floor))


class KitchenRowMargins(StrictModel):
    left: int=Field(ge=0,le=12000)
    right: int=Field(ge=0,le=12000)
    equalFacades: bool|None=Field(default=None,exclude_if=lambda v:v is None)


MAX_SCENE_ITEMS = 400


class EstimateDecision(StrictModel):
    currency: Currency
    amountCents: int = Field(ge=0, le=999999999, strict=True)
    included: bool = Field(default=False, strict=True)

    @model_validator(mode='after')
    def explicit_zero(self):
        if self.included != (self.amountCents == 0):
            raise ValueError('Укажите сумму или подтвердите, что она уже учтена.')
        return self


class VerifiedSheetCount(StrictModel):
    planHash: str = Field(pattern=r'^[a-f0-9]{64}$')
    count: int = Field(strict=True,ge=1,le=10000)


class EstimateOffcut(StrictModel):
    length: float = Field(ge=1,le=20000,multiple_of=.1,allow_inf_nan=False,strict=True)
    width: float = Field(ge=1,le=20000,multiple_of=.1,allow_inf_nan=False,strict=True)


OffcutKey = Annotated[str, Field(pattern=r'^sheet:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}:[0-9]{1,3}(\.[0-9]{1,6})?$')]
OffcutList = Annotated[list[EstimateOffcut], Field(min_length=1,max_length=100)]


class HardwareBrands(StrictModel):
    hinges: Literal['Hettich','BOYARD','GTV','Grass','AKS','Blum'] | None = Field(default=None, exclude_if=lambda v:v is None)
    drawers: Literal['Hettich','AKS','Blum','Westline'] | None = Field(default=None, exclude_if=lambda v:v is None)
    glass: Literal['Italiana Ferramenta','AKS'] | None = Field(default=None, exclude_if=lambda v:v is None)


class Scene(StrictModel):
    blumAngle: BlumAngle | None = Field(default=None, exclude_if=lambda v:v is None)
    hardwareBrands: HardwareBrands | None = Field(default=None,exclude_if=lambda v:v is None)
    rtsSchedule: dict[Literal['RTS 01 A00','RTS 01 A21','RTS 01 A26','RTS 02 A21','RTS 02 A26','RTS 03 A26','RTS 04 A26'],
                      Annotated[int,Field(strict=True,ge=1,le=100)]] | None = Field(default=None,min_length=1,exclude_if=lambda v:v is None)
    kitchenModus: list[KitchenModus] | None = Field(default=None,min_length=1,max_length=150,exclude_if=lambda v:v is None)
    kitchenParameters: KitchenParameters | None = Field(default=None,exclude_if=lambda v:v is None)
    kitchenRowMargins: dict[Literal['A-base','A-wall','B-base','B-wall','C-base','C-wall','D-base','D-wall',
                                    'A-mezzanine','B-mezzanine','C-mezzanine','D-mezzanine'],KitchenRowMargins] | None = Field(default=None,exclude_if=lambda v:v is None)
    # Legacy single-module fields stay accepted so previously saved projects remain readable.
    module_type: Literal['chest','base_cabinet','wall_cabinet','tall_cabinet','wardrobe','vanity','blank','modus_ms161','modus_partition','modus_pa02','blum_case']='chest'
    width: int|float=Field(multiple_of=.5,allow_inf_nan=False,default=1000,ge=1,le=5800)
    height: int|float=Field(multiple_of=.5,allow_inf_nan=False,default=850,ge=1,le=3000)
    depth: int|float=Field(multiple_of=.5,allow_inf_nan=False,default=450,ge=1,le=5800)
    layout: Literal['drawers','doors','combo','niche']='combo'
    drawers: int=Field(default=3,ge=0,le=8)
    base: Literal['plinth','legs','wall']='plinth'
    handles: Literal['handles','handleless']='handles'
    body_variant_id: UUID|None=None
    front_variant_id: UUID|None=None
    view_mode: Literal['2d','3d']='3d'
    schema_version: Literal[1,2]=2
    room: Room=Field(default_factory=Room)
    displaySettings: DisplaySettings=Field(default_factory=DisplaySettings)
    materialIdentities: dict[UUID,MaterialIdentity]=Field(default_factory=dict,max_length=500)
    estimateCurrency: Currency | None = Field(default=None, exclude_if=lambda value: value is None)
    estimateDecisions: dict[str, EstimateDecision] = Field(default_factory=dict, max_length=1000,
                                                            exclude_if=lambda value: not value)
    materialPriceOverrides: dict[str, MaterialPriceValue] = Field(default_factory=dict, max_length=500,
                                                                 exclude_if=lambda value: not value)
    items: list[FurnitureItem]=Field(default_factory=list,max_length=MAX_SCENE_ITEMS)
    selected_item_id: str|None=Field(default=None,max_length=80)
    production_note: str=Field(default='',max_length=2500)
    installationCents: int = Field(default=0, ge=0, le=99999999, strict=True, exclude_if=lambda v: v == 0)
    assemblyCents: int = Field(default=0, ge=0, le=99999999, strict=True, exclude_if=lambda v: v == 0)
    deliveryCents: int = Field(default=0, ge=0, le=99999999, strict=True, exclude_if=lambda v: v == 0)
    estimateOffcuts: dict[OffcutKey, OffcutList] = Field(default_factory=dict,max_length=100,exclude_if=lambda v:not v)
    estimateSheetCounts: dict[OffcutKey, VerifiedSheetCount] = Field(default_factory=dict,max_length=100,exclude_if=lambda v:not v)
    countertopSettings: CountertopSettings=Field(default_factory=CountertopSettings)
    kitchenShelfFixing: KitchenShelfFixing | None = Field(default=None, exclude_if=lambda v:v is None)
    plinths: list[RowPlinth]=Field(default_factory=list,max_length=100)
    wallPanels: list[WallPanel]=Field(default_factory=list,max_length=16)
    wallLights: list[WallLight]=Field(default_factory=list,max_length=4)
    presentationViews: list[PresentationView]=Field(default_factory=list,max_length=6)
    albumSettings: AlbumSettings=Field(default_factory=AlbumSettings)
    upperMountingRule: Literal['worktop600']|None=None

    @field_validator('estimateOffcuts')
    @classmethod
    def offcut_count(cls, value):
        if sum(map(len, value.values())) > 1000:
            raise ValueError('В одном проекте можно указать до 1000 остатков плит.')
        return value

    @field_validator('estimateDecisions')
    @classmethod
    def estimate_decision_keys(cls, values):
        if any(len(key) != 64 or any(c not in '0123456789abcdef' for c in key) for key in values):
            raise ValueError('Неверный идентификатор позиции сметы.')
        return values

    @field_validator('materialPriceOverrides')
    @classmethod
    def price_override_keys(cls, values):
        for key, value in values.items():
            material_price_unit(material_price_key(key), value.unit)
        return values

    @model_validator(mode='after')
    def check_hettich_boards(self):
        items={it.item_id:it for it in self.items}
        for floor in self.items:
            if not (install:=floor.drawer_kit) or not (install.system.startswith(('ht-','av-','tb-','lb-','mb-')) or METAL_DRAWER_KITS.get(install.system,{}).get('stock')==18):
                continue
            kit=metal_drawer_kit(install.system,install.depth,install.height)
            opening=floor.width+kit['boards']['bottom']['deduction']
            stock=METAL_DRAWER_KITS[install.system].get('stock',16)
            blum_box=METAL_DRAWER_KITS[install.system].get('box')
            if blum_box and (opening%1 or not kit['minWidth']<=opening<=kit['maxWidth']):
                raise ValueError('Проверьте ширину проёма для выбранного ящика Blum.')
            if stock==18 and (opening%1 or not kit['minWidth']<=opening<=kit['maxWidth']):
                raise ValueError('MOVENTO · нужен проём от 364 до 964 мм с шагом 1 мм.')
            if opening<kit['minWidth']:
                raise ValueError('Увеличьте монтажный проём для ящика Hettich.')
            for role,p in kit['boards'].items():
                panel=items.get(floor.item_id.removesuffix('bottom')+role)
                side=role.startswith('side-')
                axis='side' if side else 'horizontal' if role=='bottom' else 'back'
                if (not panel or panel.blank_axis!=axis or panel.blank_thickness_mm!=(p['h'] if role=='bottom' else stock)
                        or panel.width!=(stock if side else opening-p['deduction']) or panel.height!=p['h'] or panel.depth!=p['d']):
                    raise ValueError('Размеры деталей ящика не соответствуют артикулу. Пересоберите ящик.')
                if blum_box and role=='front' and (panel.blank_edge_code!='1111' or panel.blank_edge_thickness_mm!=1 or panel.body_variant_id!=floor.body_variant_id):
                    raise ValueError('Для внутренней панели METABOX нужна кромка 1 мм и тот же материал, что у дна.')
                if blum_box and panel.blank_machining:
                    raise ValueError('Обработка короба Blum уже задана фрагментом БАЗИС.')
                if stock==18 and not blum_box:
                    cuts=panel.blank_machining or []
                    if (len(cuts)!=int(side) or side and (cuts[0].kind!='rabbet' or cuts[0].edge!='y0'
                            or cuts[0].width!=9 or cuts[0].depth!=2 or cuts[0].face!=int(role=='side-right'))
                            or panel.blank_edge_code!=p['edges'] or panel.blank_edge_thickness_mm!=1
                            or panel.body_variant_id!=floor.body_variant_id):
                        raise ValueError('Проверьте материал, кромку и четверти ящика Blum по образцу Martin Forest.')
        return self

    @model_validator(mode='after')
    def first_item_dimensions(self):
        # scenePayload mirrors the first item for legacy readers. Fractional
        # fields may only describe a real board with the same dimensions.
        for key in ('width', 'height', 'depth'):
            dimension = getattr(self, key)
            if dimension % 1 and (self.module_type != 'blank' or not self.items
                    or self.items[0].module_type != 'blank' or getattr(self.items[0], key) != dimension):
                raise ValueError('Дробный размер проекта должен совпадать с первой деталью.')
        return self

    @model_validator(mode='after')
    def wall_finish_placement(self):
        if len(self.items)>100:
            cabinets={it.assistant_carcass.group_id for it in self.items if it.assistant_carcass}
            singles=sum(1 for it in self.items if not it.assistant_carcass)
            if singles+len(cabinets)>100:raise ValueError('В одном проекте поддерживается до 100 модулей.')
        from .blank_bindings import validate_bindings
        validate_bindings(self.items)
        sliding={}
        for part in self.items:
            c=part.assistant_carcass
            if c and c.spec.coupeMS161:
                initial,keys=sliding.setdefault(c.group_id,(c.spec,set()))
                if c.spec!=initial or not part.item_id.startswith(str(c.group_id)+':'):
                    raise ValueError('Параметры деталей шкафа-купе различаются.')
                key=part.item_id.split(':',1)[1]
                keys.add(key)
                if key=='top' and (part.blank_axis!='horizontal' or part.height!=c.spec.thickness):
                    raise ValueError('Для купе Modus нужна крыша шкафа.')
        for spec,keys in sliding.values():
            if not {'left','right','top'}<=keys or spec.bottomFit!='none' and 'bottom' not in keys:
                raise ValueError('Проверьте границы проёма шкафа-купе.')
        from .wardrobe_plinth import validate_row_plinths
        validate_row_plinths(self.items)
        for panel in self.items:
            owner=panel.assistant_carcass
            if not owner or not owner.spec.builtIn:
                continue
            removed=owner.spec.builtIn.omit
            key=panel.item_id.split(':')[-1]
            if key in removed or key=='back':
                raise ValueError('В проекте присутствует исключённая деталь встроенного шкафа.')
            if shelf:=re.fullmatch(r'shelf-(\d+)-\d+',key):
                section=int(shelf[1])
                if ((section==0 and 'left' in removed or section==owner.spec.sections-1 and 'right' in removed)
                        and (panel.blank_binding or panel.blank_shelf)):
                    raise ValueError('Для полки возле стены не предусмотрена автоматическая присадка в боковины.')
                marks=owner.spec.builtIn.frontOffsets
                if marks and not panel.blank_binding and marks[-1]>=panel.depth:
                    raise ValueError('Отметка опоры выходит за фактическую глубину полки у стены.')
        from .wardrobe_caps import validate_row_caps
        validate_row_caps(self.items)
        _validate_back_seams(self.items)
        _validate_trim_facade_levels(self.items)
        cabinet_ids={str(i.assistant_carcass.group_id) for i in self.items
                     if i.assistant_carcass and i.assistant_carcass.spec.kitchenModel}
        cabinet_ids.update(i.item_id for i in self.items if i.module_type in ('base_cabinet','wall_cabinet','tall_cabinet'))
        trim_keys=set()
        for item in self.items:
            if trim:=item.kitchen_trim:
                if trim.appliance or trim.component=='post' and item.blank_width_mm!=80:
                    owner = next((p for p in self.items if p.item_id==trim.cabinet_id+':dishwasher-face'
                                  or p.item_id==trim.cabinet_id and p.module_type=='base_cabinet'),None)
                    if owner is None or not (owner.assistant_carcass and owner.assistant_carcass.spec.kitchenModel=='base-dishwasher'
                                            or dishwasher(owner.model_dump())):
                        raise ValueError('Боковина до пола должна быть привязана к посудомойке.')
                key=(trim.cabinet_id,trim.side,trim.tier=='mezzanine',trim.part or 0,trim.component)
                if key[0] not in cabinet_ids or key in trim_keys:
                    raise ValueError('У кухонной планки должен быть модуль, по одной планке на торец.')
                trim_keys.add(key)
        for key in trim_keys:
            if key[-1] and any((*key[:-1],component) not in trim_keys for component in (None,'liner','post')):
                raise ValueError('У двойного добора должны быть лицевая планка, вторая планка и стойка.')
        if self.module_type != 'modus_pa02' and self.depth > 1200:
            raise ValueError('Глубина модуля до 1200 мм.')
        if self.module_type in ('modus_partition','modus_pa02'):
            if (not self.items or self.items[0].module_type != self.module_type or self.width != self.items[0].width
                    or self.height != self.items[0].height or self.depth != self.items[0].depth):
                raise ValueError('Размер проёма должен совпадать с параметрами перегородки.')
        elif self.module_type=='modus_ms161':
            if not self.items or self.items[0].module_type!='modus_ms161' or self.width!=self.items[0].width or self.depth!=self.items[0].depth:
                raise ValueError('Размер проёма должен совпадать с параметрами купе.')
        elif self.width>3000 or (self.module_type!='blank' and (self.width<150 or self.height<250 or self.depth<200)):
            raise ValueError('Размер меньше допустимого для модуля')
        if self.upperMountingRule == 'worktop600':
            from .upper_mounting import mounted_items
            mounted = mounted_items([it.model_dump() for it in self.items])
            for item, placed in zip(self.items, mounted):
                if item.module_type == 'wall_cabinet': item.elevation_mm = placed['elevation_mm']
        cases=[it.model_dump(mode='json',exclude_none=True) for it in self.items if it.blum_case]
        if cases:
            from .kitchen_estimate import geometry
            try:
                result=geometry(json.dumps(dict(blumCases=cases),allow_nan=False).encode())
            except SubprocessError as exc:
                raise ValueError('Не удалось проверить угловой шкаф Blum.') from exc
            if isinstance(result,dict):
                raise ValueError(result.get('error','Ошибка корпуса Blum.'))
        if self.module_type=='blum_case' and (not self.items or not self.items[0].blum_case):
            raise ValueError('Проверьте тип проекта.')
        if any(it.modus_pa02 and any(b.fill for r in it.modus_pa02.rows for b in r) for it in self.items):
            # Replay the browser's actual clearances, hardware choices and travel
            # against the entire room, including a moved neighbouring cabinet.
            from .kitchen_estimate import geometry
            data = dict(paCheck=True, room=self.room.model_dump(mode='json'),
                        items=[it.model_dump(mode='json') for it in self.items])
            try:
                issue = geometry(json.dumps(data, allow_nan=False).encode())
            except SubprocessError as exc:
                raise ValueError('Не удалось проверить наполнение PA 02.') from exc
            if issue:
                raise ValueError(issue)
        for item in self.items:
            if item.modus_pa02:
                item.modus_pa02.validate_room(item, self.room)
            if item.module_type in ('blank','modus_ms161','modus_partition','modus_pa02','blum_case') and (item.elevation_mm or 0)+item.height>self.room.height:
                raise ValueError('Верх заготовки выходит выше потолка.')
            if item.module_type=='wall_cabinet' and item.elevation_mm is not None and item.elevation_mm+item.height+(item.kitchenMezzanine.height if item.kitchenMezzanine else 0)>self.room.height:
                raise ValueError('Верх шкафа выходит выше потолка. Уменьшите высоту шкафа.')
        if len({v.id for v in self.presentationViews})!=len(self.presentationViews):
            raise ValueError('Presentation view IDs must be unique')
        for collection in (self.plinths,self.wallPanels):
            if sum(p.automatic for p in collection)>1:
                raise ValueError('Only one automatic finish per kind')
        for collection in (self.wallPanels,self.wallLights):
            if len({p.id for p in collection})!=len(collection):
                raise ValueError('Wall finish IDs must be unique')
            for p in collection:
                if isinstance(p,WallPanel) and p.automatic:continue
                length=self.room.width if p.wall in ('a','c') else self.room.depth
                if p.offset+p.width>length or p.elevation+(p.height if isinstance(p,WallPanel) else 14)>self.room.height:
                    raise ValueError('Wall finish extends outside room')
                if isinstance(p,WallPanel) and p.shape!='straight' and p.depth>(self.room.depth if p.wall in ('a','c') else self.room.width):
                    raise ValueError('Wall panel return extends outside room')
        return self

class Create(StrictModel):
    name: str=Field(min_length=1,max_length=200)
    scene: Scene
    request_id: UUID|None=None

class NewProject(Create):
    desk: project_covers.DeskStart | None = Field(default=None, exclude_if=lambda v:v is None)

class Update(Create):
    version: int=Field(ge=1)

class Checkpoint(StrictModel):
    label: str=Field(min_length=1,max_length=120,pattern=r'\S')
    version: int=Field(ge=1)
    request_id: UUID

class HardwareDraft(StrictModel):
    version: int=Field(ge=1)
    comment: str=Field(default='',max_length=4000)

class RestoreCheckpoint(StrictModel):
    version: int=Field(ge=1)
    request_id: UUID

def request_receipt(conn,user,body,operation):
    if not body.request_id:return None,None
    digest=hashlib.sha256(json.dumps([operation,body.model_dump(mode='json')],sort_keys=True,separators=(',',':')).encode()).hexdigest()
    # Same lock order for all mutations; lock is released with the transaction.
    conn.execute('SELECT pg_advisory_xact_lock(hashtextextended(%s,0))',(str(user['user_id'])+str(body.request_id),))
    found=conn.execute('SELECT * FROM mf_3d_project_requests WHERE owner_user_id=%s AND request_id=%s',
                       (user['user_id'],body.request_id)).fetchone()
    if found and found['request_hash']!=digest:error(409,'PROJECT_3D_REQUEST_REUSED')
    return digest,found['result'] if found else None

def save_receipt(conn,user,body,digest,result):
    if digest:
        metadata={k:v for k,v in result.items() if k!='scene'}
        conn.execute('INSERT INTO mf_3d_project_requests(owner_user_id,request_id,request_hash,result) VALUES(%s,%s,%s,%s)',
                     (user['user_id'],body.request_id,digest,Jsonb(jsonable_encoder(metadata))))
    return result

def checkpoint_projection(row):
    return {k:row[k] for k in ('version_id','label','kind','project_version','name','created_at')}

class SpecificationRender(StrictModel):
    preview_data_url: str|None=Field(default=None,max_length=6_000_000)
    module_preview_data_urls: dict[str,str]=Field(default_factory=dict,max_length=40)

class AlbumShape(StrictModel):
    x: float=Field(ge=-6000,le=6000,allow_inf_nan=False)
    y: float=Field(ge=-100,le=6000,allow_inf_nan=False)
    w: float=Field(gt=0,le=6000,allow_inf_nan=False)
    h: float=Field(gt=0,le=6000,allow_inf_nan=False)
    role: Literal['panel','front','hardware','counter','appliance','label']='panel'
    label: Literal['','Сушка','ДШ','СВЧ','ПММ','ХОЛ.']=''

class AlbumModuleGeometry(StrictModel):
    item_id: str=Field(min_length=1,max_length=80)
    width: float=Field(gt=0,le=6000,allow_inf_nan=False)
    height: float=Field(gt=0,le=6000,allow_inf_nan=False)
    depth: float=Field(gt=0,le=6000,allow_inf_nan=False)
    source_sha256: str|None=Field(default=None,max_length=64)
    detail: Literal['native','parametric','outline']
    shapes: list[AlbumShape]=Field(max_length=600)

class SalesAlbumPreflight(StrictModel):
    edition: Literal['legacy','r05']='legacy'
    include_hardware: bool=True
    version: int=Field(ge=1)
    elevation_geometry: list[AlbumModuleGeometry]|None=Field(default=None,max_length=MAX_SCENE_ITEMS)

class SalesAlbumRender(SalesAlbumPreflight):
    hero_data_url: str=Field(max_length=11_000_000)
    detail_data_url: str|None=Field(default=None,max_length=11_000_000)
    module_preview_data_urls: dict[str,str]=Field(default_factory=dict,max_length=40)
    photo: bool=True
    layout: Literal['technical','client']='technical'

class SalesPhotoRender(StrictModel):
    version: int=Field(ge=1)
    preview_data_url: str=Field(max_length=11_000_000)
    request_id: UUID
    paid_confirmed: Literal[True]
    render_style: Literal['catalog','lived_in','premium','evening']='catalog'
    room_style: RoomStyle='project'

class SalesPhotoLookup(StrictModel):
    version: int=Field(ge=1)
    preview_data_url: str=Field(max_length=11_000_000)
    room_style: RoomStyle='project'

def _preview_png(value,max_bytes=4_000_000):
    if not value:return None
    prefix='data:image/png;base64,'
    if not value.startswith(prefix):error(400,'INVALID_3D_PREVIEW')
    try:data=base64.b64decode(value[len(prefix):],validate=True)
    except (binascii.Error,ValueError):error(400,'INVALID_3D_PREVIEW')
    if not data or len(data)>max_bytes or not data.startswith(b'\x89PNG\r\n\x1a\n'):error(400,'INVALID_3D_PREVIEW')
    return data

def _module_previews(scene,values):
    allowed={str(x.get('item_id')) for x in scene.get('items',[]) if x.get('item_id')}
    result={};total=0
    for key,value in (values or {}).items():
        if key not in allowed:continue
        data=_preview_png(value,800_000)
        if data is None:error(400,'INVALID_3D_PREVIEW')
        total+=len(data)
        if total>12_000_000:error(400,'INVALID_3D_PREVIEW')
        result[key]=data
    return result

def normalized_project_scene(scene):
    scene = with_default_worktops(scene)
    items = scene.get('items') or []
    kept = []
    selected_group = None
    updated_edges = False
    for item in items:
        group = item.get('assistant_carcass') or {}
        group_id = group.get('group_id')
        spec = group.get('spec') or {}
        model = spec.get('kitchenModel')
        if (item.get('module_type') == 'blank' and item.get('blank_edge_code') != '1111' and not (item.get('edging') or spec.get('edging'))
                and not (spec.get('sinkDrawer') and ':sink-' in item.get('item_id',''))
                and sink_board(spec.get('recipe'), item.get('blank_thickness_mm'), item.get('blank_front_frame'), item.get('blank_shelf'))):
            item = {**item, 'blank_edge_code': '1111'}
            updated_edges = True
        if (group_id and model in ('base-corner', 'wall-corner')
                and item.get('module_type') == 'blank' and item.get('blank_axis') == 'back'
                and item.get('item_id') in (group_id + ':corner-batten-lower', group_id + ':corner-batten-upper')):
            if item['item_id'] == scene.get('selected_item_id'):
                selected_group = group_id
        else:
            kept.append(item)
    if len(kept) == len(items) and not updated_edges:
        return scene
    clean = {**scene, 'items': kept}
    if selected_group:
        clean['selected_item_id'] = next((it['item_id'] for it in kept
            if (it.get('assistant_carcass') or {}).get('group_id') == selected_group), kept[0]['item_id'] if kept else None)
    return clean


def projection(row):
    result={k:row[k] for k in ('project_id','name','module_type','version','created_at','updated_at')}
    if 'scene' in row:
        result['scene']=row['scene']
    else:
        result['has_items']=row['has_items']
    if 'product_kind' in row:
        result['product_kind']=row['product_kind']
    if row.get('cover') is not None:
        result['cover']=row['cover']
        if not result.get('has_items'):
            result['product_kind']=row['cover']['kind']
    if 'sales_card' in row:
        result['sales_card']=row['sales_card'] or {}
    if row.get('project_prices') is not None:
        result['project_prices']=row['project_prices']
    if row.get('production_order') is not None:
        result['production_order']=row['production_order']
    return result

def router(settings):
    api=APIRouter(prefix='/api/v2')

    def own(conn,user,project_id,lock=False):
        require_design(conn,user)
        row=conn.execute('SELECT * FROM mf_3d_projects WHERE project_id=%s AND owner_user_id=%s AND archived_at IS NULL'+(' FOR UPDATE' if lock else ''),
                         (project_id,user['user_id'])).fetchone()
        if not row: error(404,'PROJECT_3D_NOT_FOUND')
        return {**row,'scene':normalized_project_scene(row['scene'])}

    wardrobe_estimate_api.register(api,settings,own)
    from .project_production import register as register_production
    register_production(api,settings,own)
    project_covers.register(api,settings)

    @api.get('/3d-bazis-export/access', status_code=204)
    def bazis_export_access(request: Request):
        with transaction(settings) as conn:
            if not can_export(conn, identity(conn, request)):
                error(403, 'BAZIS_EXPORT_DENIED')
        return Response(status_code=204)

    @api.get('/3d-projects')
    def list_projects(request:Request,summary:bool=False,desk:bool=False):
        # Only the list views opt in. Keep full scenes for existing integrations.
        columns = ("p.project_id,p.name,p.module_type,p.version,p.created_at,p.updated_at,"
                   " (p.scene->'items'->0 IS NOT NULL) AS has_items") if summary else "p.*"
        with transaction(settings) as conn:
            user=identity(conn,request);require_design(conn,user)
            if summary and desk:
                # The legacy module_type on the project is always chest. Project only
                # the dominant product, never the full scene or a customer's contact data.
                columns += """,COALESCE((SELECT CASE MIN(CASE
                    WHEN i->>'module_type' IN ('base_cabinet','wall_cabinet','tall_cabinet')
                        OR i#>>'{assistant_carcass,spec,kitchenModel}' IS NOT NULL THEN 1
                    WHEN i->>'module_type'='modus_pa02' OR i#>>'{modus_partition,use}'='dressing' THEN 2
                    WHEN i->>'module_type'='modus_ms161' OR i#>>'{assistant_carcass,spec,coupeMS161}' IS NOT NULL THEN 3
                    WHEN i->>'module_type'='wardrobe' OR (i#>>'{assistant_carcass,spec,recipe}' IN ('shelves','divided')
                        AND i#>>'{assistant_carcass,spec,desk}' IS NULL AND i#>>'{assistant_carcass,spec,dresser}' IS NULL) THEN 4
                    ELSE 5 END)
                    WHEN 1 THEN 'kitchen' WHEN 2 THEN 'dressing' WHEN 3 THEN 'coupe'
                    WHEN 4 THEN 'wardrobe' END FROM jsonb_array_elements(p.scene->'items') AS x(i)), 'other') AS product_kind"""
                columns += """,(SELECT jsonb_build_object(
                    'kind',c.product_kind,'preset',c.preset,'favorite',c.favorite,
                    'ready',COALESCE(c.scene_version=p.version,false),
                    'alternate',COALESCE(c.scene_version=p.version AND c.alternate IS NOT NULL,false))
                    FROM mf_3d_project_covers c WHERE c.project_id=p.project_id) AS cover"""
                # Same authorization and ownership boundary as managed_project().
                if set(user['roles']) & {'manager','admin'} and wardrobe_estimate_api.can_price(user):
                    columns += """,(SELECT jsonb_build_object(
                        'client_name',w.document#>>'{card,client_name}', 'responsible',w.document#>>'{card,responsible}',
                        'order_reference',w.document#>>'{card,order_reference}', 'project_stage',w.document#>>'{card,project_stage}',
                        'contact_at',w.document#>>'{card,contact_at}', 'contact_done',w.document#>'{card,contact_done}',
                        'contact_note',w.document#>>'{card,contact_note}')
                        FROM mf_3d_sales_workspace w WHERE w.project_id=p.project_id) AS sales_card"""
            rows=conn.execute(f'''SELECT {columns}, pricing.selling_snapshot->'project_prices' AS project_prices,
                production.order_summary AS production_order
                FROM mf_3d_projects p LEFT JOIN LATERAL (
                    SELECT selling_snapshot FROM mf_3d_estimates e
                    WHERE e.project_id=p.project_id AND e.project_version=p.version AND e.selling_snapshot IS NOT NULL
                    ORDER BY e.created_at DESC,e.estimate_id DESC LIMIT 1
                ) pricing ON true
                LEFT JOIN LATERAL (
                    SELECT jsonb_build_object('order_id',o.order_id,'number',o.display_number,'version',h.project_version,
                        'route',o.project_production_route,'workflow_status',o.workflow_status,
                        'cut_taken_at',o.cut_taken_at,'cut_return_reason',o.cut_return_reason) AS order_summary
                    FROM mf_constructor_order_handoffs h JOIN mf_orders o USING(order_id)
                    WHERE h.project_id=p.project_id AND h.submitted_at IS NOT NULL AND o.project_production_route IS NOT NULL
                    ORDER BY h.submitted_at DESC,h.order_id DESC LIMIT 1
                ) production ON true
                WHERE p.owner_user_id=%s AND p.archived_at IS NULL ORDER BY p.updated_at DESC,p.project_id''',
                              (user['user_id'],)).fetchall()
            from .constructor_presets import defaults
            preferred=defaults(conn,user['user_id']) if user['email_verified_at'] else []
            return {'items':[projection(r) for r in rows], **({'constructorDefaults':preferred} if preferred else {})}

    # mf_3d_projects.module_type is a legacy storage discriminator (chest only).
    # Actual furniture types are preserved, unchanged, in the scene JSON.
    @api.post('/3d-projects',status_code=201)
    def create_project(body:NewProject,request:Request):
        with transaction(settings) as conn:
            user=identity(conn,request);require_design(conn,user);pid=uuid4()
            digest,replayed=request_receipt(conn,user,body,'create')
            if replayed:
                own(conn,user,replayed['project_id'])
                return {**replayed,'scene':normalized_project_scene(body.scene.model_dump(mode='json'))}
            row=conn.execute('''INSERT INTO mf_3d_projects(project_id,owner_user_id,name,module_type,scene)
                VALUES(%s,%s,%s,%s,%s) RETURNING *''',
                (pid,user['user_id'],body.name,'chest',Jsonb(normalized_project_scene(body.scene.model_dump(mode='json'))))).fetchone()
            if body.desk:
                project_covers.start(conn,user,pid,body.desk)
            record_event(conn,settings,actor=user['user_id'],action='3d.project.created',object_type='3d_project',object_id=pid,reason='User created 3D project')
            return save_receipt(conn,user,body,digest,projection(row))

    @api.get('/3d-projects/{project_id}')
    def read_project(project_id:UUID,request:Request):
        with transaction(settings) as conn:
            user = identity(conn, request)
            row = own(conn, user, project_id)
        activity_note(request, user, 'project_opened', project_id)
        return projection(row)

    @api.patch('/3d-projects/{project_id}')
    def update_project(project_id:UUID,body:Update,request:Request):
        with transaction(settings) as conn:
            user=identity(conn,request);require_design(conn,user)
            digest,replayed=request_receipt(conn,user,body,'update:'+str(project_id))
            row=own(conn,user,project_id,True)
            if replayed:return {**replayed,'scene':normalized_project_scene(body.scene.model_dump(mode='json'))}
            if row['version']!=body.version: error(409,'PROJECT_3D_VERSION_CONFLICT')
            from .project_desk import edit_note
            prior=row
            row=conn.execute('''UPDATE mf_3d_projects SET name=%s,module_type=%s,scene=%s,version=version+1,updated_at=now()
                WHERE project_id=%s RETURNING *''',
                (body.name,'chest',Jsonb(normalized_project_scene(body.scene.model_dump(mode='json'))),project_id)).fetchone()
            from .project_timeline import track
            from .project_desk import PREFIX
            note=edit_note(prior['scene'],row['scene'],prior['name']!=row['name'])
            track(conn,user['user_id'],prior,row,note.removeprefix(PREFIX))
            record_event(conn,settings,actor=user['user_id'],action='3d.project.updated',object_type='3d_project',object_id=project_id,reason=note,version=row['version'])
            return save_receipt(conn,user,body,digest,projection(row))

    @api.get('/3d-projects/{project_id}/timeline')
    def timeline(project_id:UUID,request:Request,before:int=2147483647):
        from .project_timeline import page
        with transaction(settings) as conn:
            user=identity(conn,request);own(conn,user,project_id)
            return page(conn,project_id,before)

    @api.get('/3d-projects/{project_id}/versions')
    def list_versions(project_id:UUID,request:Request):
        with transaction(settings) as conn:
            user=identity(conn,request);own(conn,user,project_id)
            rows=conn.execute("""SELECT v.version_id,v.label,v.kind,v.project_version,v.name,v.created_at,
                    e.language AS assembly_language
                FROM mf_3d_project_versions v LEFT JOIN mf_project_assembly_editions e USING(project_id,version_id)
                WHERE v.project_id=%s ORDER BY v.created_at DESC,v.version_id""", (project_id,)).fetchall()
            for entry in rows:
                if entry['assembly_language'] is None:
                    entry.pop('assembly_language')
            from .project_timeline import page
            return {'items':rows,'timeline':page(conn,project_id,2147483647)}

    @api.post('/3d-projects/{project_id}/versions',status_code=201)
    def create_version(project_id:UUID,body:Checkpoint,request:Request):
        with transaction(settings) as conn:
            user=identity(conn,request);require_design(conn,user)
            digest,replayed=request_receipt(conn,user,body,'checkpoint:'+str(project_id))
            row=own(conn,user,project_id,True)
            if replayed:return replayed
            if row['version']!=body.version:error(409,'PROJECT_3D_VERSION_CONFLICT')
            saved=conn.execute('''INSERT INTO mf_3d_project_versions(version_id,project_id,label,kind,project_version,name,scene)
                VALUES(%s,%s,%s,'named',%s,%s,%s) RETURNING *''',
                (uuid4(),project_id,body.label.strip(),row['version'],row['name'],Jsonb(row['scene']))).fetchone()
            record_event(conn,settings,actor=user['user_id'],action='3d.project.version.created',object_type='3d_project',object_id=project_id,reason='User saved named project version',version=row['version'])
            return save_receipt(conn,user,body,digest,checkpoint_projection(saved))

    @api.post('/3d-projects/{project_id}/versions/{version_id}/restore')
    def restore_version(project_id:UUID,version_id:UUID,body:RestoreCheckpoint,request:Request):
        with transaction(settings) as conn:
            user=identity(conn,request);require_design(conn,user)
            digest,replayed=request_receipt(conn,user,body,'restore:'+str(project_id)+':'+str(version_id))
            row=own(conn,user,project_id,True)
            target=conn.execute('SELECT * FROM mf_3d_project_versions WHERE project_id=%s AND version_id=%s',(project_id,version_id)).fetchone()
            if not target:
                from .project_timeline import saved
                target=saved(conn,project_id,version_id)
            if not target:error(404,'PROJECT_3D_VERSION_NOT_FOUND')
            if replayed:return {**replayed,'scene':normalized_project_scene(target['scene'])}
            if row['version']!=body.version:error(409,'PROJECT_3D_VERSION_CONFLICT')
            conn.execute('''INSERT INTO mf_3d_project_versions(version_id,project_id,label,kind,project_version,name,scene)
                VALUES(%s,%s,%s,'before_restore',%s,%s,%s)''',
                (uuid4(),project_id,'Перед восстановлением · '+target['label'][:90],row['version'],row['name'],Jsonb(row['scene'])))
            restored=conn.execute('''UPDATE mf_3d_projects SET name=%s,scene=%s,version=version+1,updated_at=now()
                WHERE project_id=%s RETURNING *''',(target['name'],Jsonb(normalized_project_scene(target['scene'])),project_id)).fetchone()
            from .project_timeline import track
            source=target.get('project_version',target.get('version'))
            track(conn,user['user_id'],row,restored,'Восстановлена версия '+str(source))
            record_event(conn,settings,actor=user['user_id'],action='3d.project.version.restored',object_type='3d_project',object_id=project_id,reason='User restored version; previous state checkpointed',version=restored['version'])
            return save_receipt(conn,user,body,digest,projection(restored))

    @api.post('/3d-projects/{project_id}/duplicate',status_code=201)
    def duplicate_project(project_id:UUID,request:Request):
        with transaction(settings) as conn:
            user=identity(conn,request);source=own(conn,user,project_id)
            pid=uuid4();name=(source['name']+' — копия')[:200]
            row=conn.execute('''INSERT INTO mf_3d_projects(project_id,owner_user_id,name,module_type,scene)
                VALUES(%s,%s,%s,%s,%s) RETURNING *''',(pid,user['user_id'],name,source['module_type'],Jsonb(source['scene']))).fetchone()
            project_covers.copy_cover(conn,source,pid,row['version'])
            record_event(conn,settings,actor=user['user_id'],action='3d.project.duplicated',object_type='3d_project',object_id=pid,reason='User duplicated 3D project')
            return projection(row)

    def project_materials(conn,scene,visuals=None,*,uid=None):
        release=catalogue.active(conn);materials={}
        ids=set()
        if scene.get('items'):
            for item in scene['items']:
                if item.get('blank_backing_variant_id'):
                    ids.add(str(item['blank_backing_variant_id']))
                ids.update(str(x) for x in (item.get('body_variant_id'),item.get('front_variant_id'),item.get('back_variant_id'),item.get('countertopMaterialId'),*item.get('part_materials',{}).values(),*(s.get('material_variant_id') for s in item.get('shelves') or [])) if x)
        else:
            ids.update(str(x) for x in (scene.get('body_variant_id'),scene.get('front_variant_id')) if x)
        ids.update(str(p['material_id']) for p in scene.get('plinths',[])+scene.get('wallPanels',[]) if p.get('material_id'))
        ids.update(str(it['plinthMaterialId']) for it in scene.get('items',[]) if it.get('plinthMaterialId'))
        kitchen=scene.get('kitchenParameters') or {}
        if kitchen.get('upperTop')=='trim' and kitchen.get('frontMaterialId'):
            ids.add(str(kitchen['frontMaterialId']))
        if WORKTOP_ID in ids:
            materials[WORKTOP_ID]=WORKTOP_LABEL
            if visuals is not None:visuals[WORKTOP_ID]=visual_metadata(WORKTOP)
            ids.remove(WORKTOP_ID)
        if release:
            for ident,(m,_) in catalogue.material_snapshots(conn,release,[UUID(i) for i in ids],include_archived=True).items():
                materials[ident]=' · '.join(str(x) for x in (m.get('manufacturer'),m.get('article'),m.get('name')) if x)
                if visuals is not None:visuals[ident]=visual_metadata(m)
        if uid and ids - materials.keys():
            from .personal_materials import project_cards
            private = project_cards(conn, uid, ids - materials.keys(), previews=visuals is not None)
            for ident,m in private.items():
                materials[ident]=' · '.join((m['manufacturer'], m['article'], m['name']))
                if visuals is not None:visuals[ident]=m['visual']
        return materials

    from .project_desk import register as register_desk
    register_desk(api,settings,own,project_materials)

    @api.get('/3d-projects/{project_id}/detalization.xlsx')
    def detalization(project_id:UUID, version:int, request:Request):
        from .constructor_cutlist import render
        from .project_sales import load_sales
        with transaction(settings) as conn:
            user=identity(conn,request)
            if not can_export_excel(conn,user):
                error(403,'EXCEL_EXPORT_ACCESS_REQUIRED')
            row=own(conn,user,project_id)
            if row['version']!=version:
                error(409,'Проект изменился. Откройте деталировку заново.')
            materials=project_materials(conn,row['scene'],uid=user['user_id'])
            numbers=load_sales(conn,project_id)['module_numbers']
            laminated=any(item.get('blank_lamination')=='glued_18_18' for item in row['scene'].get('items', ()))
            from .personal_materials import with_rates
            edge_book=with_rates(conn,user['user_id'],wardrobe_estimate.rates_for_catalogue(conn))[0] if laminated else None
        try:
            with document_language(user.get('language')):
                data=render(row['name'],row['scene'],materials,user.get('phone') or '',
                            edge_book=edge_book,module_numbers=numbers or None)
        except ValueError as exc:
            error(422,str(exc))
        except (SubprocessError, OSError):
            logging.getLogger(__name__).exception('Failed to build constructor cut list')
            error(503,'Не удалось подготовить деталировку. Повторите скачивание.')
        activity_note(request, user, 'excel', project_id)
        return Response(data,media_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                        headers={'Content-Disposition':'attachment; filename=Martin_Forest_Detalizatsiya.xlsx',
                                 'Cache-Control':'private, no-store'})

    def specification_bytes(conn,row,preview_png=None,module_previews=None):
        return render_spec(row['name'],row['scene'],project_materials(conn,row['scene'],uid=row.get('owner_user_id')),preview_png,module_previews or {})

    def specification_response(data):
        filename='Martin_Forest_3D_Project.pdf'
        return Response(data,media_type='application/pdf',headers={'Content-Disposition':'attachment; filename='+filename})

    @api.get('/3d-projects/{project_id}/specification.pdf')
    def specification(project_id:UUID,request:Request):
        with transaction(settings) as conn:
            user=identity(conn,request);require(conn,user,'orders.draft.write');row=own(conn,user,project_id)
            with document_language(user.get('language')):
                activity_note(request, user, 'pdf', project_id)
                return specification_response(specification_bytes(conn,row))

    @api.post('/3d-projects/{project_id}/specification.pdf')
    def specification_with_preview(project_id:UUID,body:SpecificationRender,request:Request):
        with transaction(settings) as conn:
            user=identity(conn,request);require(conn,user,'orders.draft.write');row=own(conn,user,project_id)
            preview=_preview_png(body.preview_data_url)
            module_previews=_module_previews(row['scene'],body.module_preview_data_urls)
            with document_language(user.get('language')):
                activity_note(request, user, 'pdf', project_id)
                return specification_response(specification_bytes(conn,row,preview,module_previews))

    @api.get('/3d-projects/{project_id}/hardware.pdf')
    def project_hardware(project_id:UUID,version:int,request:Request):
        with transaction(settings) as conn:
            user=identity(conn,request);require(conn,user,'orders.draft.write');row=own(conn,user,project_id)
            if row['version']!=version:error(409,'Проект изменился. Откройте комплектацию ещё раз.')
        try:
            with document_language(user.get('language')):
                data=customer_hardware_pdf.render(customer_hardware.build(row['name'],row['scene']))
        except ValueError as exc:
            error(422,str(exc))
        activity_note(request, user, 'pdf', project_id)
        return Response(data,media_type='application/pdf',headers={'Content-Disposition':'attachment; filename=Martin_Forest_Komplektaciya.pdf','Cache-Control':'no-store'})

    @api.get('/3d-projects/{project_id}/purchase.pdf')
    def project_purchase(project_id:UUID,version:int,request:Request):
        from .album_r05 import purchase
        try:
            visuals={}
            with transaction(settings) as conn:
                user=identity(conn,request)
                require_design(conn,user)
                row=own(conn,user,project_id)
                if row['version']!=version:
                    error(409,'Проект изменился. Откройте закупку заново.')
                materials=project_materials(conn,row['scene'],visuals,uid=user['user_id'])
                quote=None
                if wardrobe_estimate_api.can_price(user):
                    quote=wardrobe_estimate_api.calculate_for_user(conn,user,row['scene'])
            with document_language(user.get('language')):
                data=purchase(row['name'],row['scene'],materials,visuals,quote,
                              account_brand(user.get('company_name')),version)
        except ValueError as exc:
            error(422,str(exc))
        except (SubprocessError,OSError):
            logging.getLogger(__name__).exception('Failed to build purchase document')
            error(503,'Не удалось подготовить ведомость закупки.')
        activity_note(request,user,'pdf',project_id)
        return Response(data,media_type='application/pdf',headers={
            'Content-Disposition':'attachment; filename=MF_04_Purchase_A3.pdf','Cache-Control':'private, no-store'})

    @api.post('/3d-projects/assembly-distribution/preview')
    def assembly_distribution_preview(request:Request,body:Scene,item_id:str):
        from .assembly_distribution import preview
        with transaction(settings) as conn:
            user=identity(conn,request)
            require_design(conn,user)
            if not can_export_assembly(conn,user):
                error(403,'ASSEMBLY_PDF_ACCESS_REQUIRED')
        try:
            return preview(body.model_dump(mode='json',exclude_none=True),item_id)
        except ValueError as exc:
            error(422,str(exc))
        except (OSError, SubprocessError):
            error(503,'Не удалось подготовить ведомость. Попробуйте ещё раз.')

    @api.get('/3d-projects/{project_id}/versions/{version_id}/assembly-original.pdf')
    def original_assembly(project_id:UUID,version_id:UUID,request:Request):
        with transaction(settings) as conn:
            user=identity(conn,request)
            if not can_export_assembly(conn,user):
                error(403,'ASSEMBLY_PDF_ACCESS_REQUIRED')
            own(conn,user,project_id)
            row=conn.execute("""SELECT language,pdf FROM mf_project_assembly_editions
                            WHERE project_id=%s AND version_id=%s""",(project_id,version_id)).fetchone()
            if not row:
                error(404,'ASSEMBLY_EDITION_NOT_FOUND')
        return Response(bytes(row['pdf']),media_type='application/pdf',headers={
            'Content-Disposition':'attachment; filename=MF_Assembly_Original_A4.pdf',
            'Content-Language':row['language'],'Cache-Control':'private, no-store'})

    @api.post('/3d-projects/{project_id}/assembly-steps.pdf')
    @api.get('/3d-projects/{project_id}/assembly-book.pdf')
    @api.get('/3d-projects/{project_id}/manual-assembly.pdf')
    @api.get('/3d-projects/{project_id}/assembly-steps.pdf')
    @api.get('/3d-projects/{project_id}/panel-a4.pdf')
    @api.get('/3d-projects/{project_id}/xray-2d.pdf')
    @api.get('/3d-projects/{project_id}/assembly.pdf')
    @api.get('/3d-projects/{project_id}/machining.pdf')
    @api.get('/3d-projects/{project_id}/drawing-package.zip')
    def project_assembly(project_id:UUID,version:int,request:Request,checkpoint:UUID|None=None):
        from .assembly_documents import response
        from . import production_drawing_pack
        book={'assembly-book.pdf':'assembly','xray-2d.pdf':'xray',
              'manual-assembly.pdf':'manual','assembly-steps.pdf':'steps'}.get(request.url.path.rsplit('/',1)[-1])
        package=bool(book) or request.url.path.endswith('/drawing-package.zip')
        issue=request.method=='POST'
        if issue and checkpoint is not None:
            error(422,'Выберите текущую редакцию для выпуска.')
        with transaction(settings) as conn:
            user=identity(conn,request)
            if not can_export_assembly(conn,user):
                error(403,'ASSEMBLY_PDF_ACCESS_REQUIRED')
            row=own(conn,user,project_id)
            if checkpoint is not None:
                if book != 'steps':
                    error(422,'Выберите сборочные чертежи по шагам.')
                saved=conn.execute('''SELECT project_version AS version,name,scene FROM mf_3d_project_versions
                                      WHERE project_id=%s AND version_id=%s''',(project_id,checkpoint)).fetchone()
                if not saved:
                    from .project_timeline import saved as historical
                    saved=historical(conn,project_id,checkpoint)
                if not saved:
                    error(404,'PROJECT_VERSION_NOT_FOUND')
                row={**saved,'scene':normalized_project_scene(saved['scene'])}
            if row['version']!=version:
                error(409,'Проект изменился. Скачайте чертежи заново.')
            if package:
                materials,stocks=production_drawing_pack.drawing_materials(conn,row['scene'],catalogue.active(conn),uid=user['user_id'])
            else:
                materials=project_materials(conn,row['scene'],uid=user['user_id'])
        activity_note(request, user, 'pdf', project_id)
        with document_language(user.get('language')):
            if request.url.path.endswith('/panel-a4.pdf'):
                from .panel_a4 import response as panel_response
                return panel_response(row['name'],row['scene'],materials,row['version'],
                                      item_id=request.query_params.get('item',''))
            if package:
                output=production_drawing_pack.response(row['name'],row['scene'],materials,stocks,version=row['version'],book=book,edition=True)
                if issue:
                    language=output.headers['Content-Language']
                    # The calculation runs outside the project lock. Recheck both
                    # the permission and the revision before saving the exact PDF.
                    with transaction(settings) as conn:
                        actor=identity(conn,request)
                        if not can_export_assembly(conn,actor):
                            error(403,'ASSEMBLY_PDF_ACCESS_REQUIRED')
                        current=own(conn,actor,project_id,True)
                        if current['version']!=version:
                            error(409,'Проект изменился. Выпустите чертежи заново.')
                        previous=conn.execute("""SELECT pdf FROM mf_project_assembly_editions
                            WHERE project_id=%s AND project_version=%s AND language=%s""",
                            (project_id,version,language)).fetchone()
                        if previous:
                            return Response(bytes(previous['pdf']),media_type='application/pdf',
                                            headers={k:v for k,v in output.headers.items() if k!='content-length'})
                        vid=uuid4()
                        label=f'Сборка А4 · версия {version} · {language.upper()}'
                        conn.execute("""INSERT INTO mf_3d_project_versions(version_id,project_id,label,kind,project_version,name,scene)
                           VALUES(%s,%s,%s,'named',%s,%s,%s)""",(vid,project_id,label,version,row['name'],Jsonb(row['scene'])))
                        conn.execute("""INSERT INTO mf_project_assembly_editions
                            (version_id,project_id,project_version,language,pdf) VALUES(%s,%s,%s,%s,%s)""",
                            (vid,project_id,version,language,output.body))
                        record_event(conn,settings,actor=actor['user_id'],action='3d.project.version.created',
                            object_type='3d_project',object_id=project_id,reason='Released assembly PDF',version=version)
                return output
            return response(row['name'],row['scene'],materials,version=row['version'],
                            machining=request.url.path.endswith('/machining.pdf'))

    @api.post('/3d-projects/{project_id}/hardware-draft',status_code=201)
    def hardware_draft(project_id:UUID,body:HardwareDraft,request:Request):
        from .calculation_models import ConstructorSource,RevisionRequest
        from .order_revisions import create as create_revision
        with transaction(settings) as conn:
            user=identity(conn,request);require(conn,user,'orders.draft.write')
            require_commercial_cut(conn,user)
            receipt=RestoreCheckpoint(version=body.version,request_id=uuid5(project_id,f'hardware-draft:{body.version}'))
            digest,found=request_receipt(conn,user,receipt,'hardware-draft:'+str(project_id)+':'+body.comment)
            row=own(conn,user,project_id,True)
            if found:
                require(conn,user,'orders.read',order_id=found['order_id'])
                return found
            if row['version']!=body.version:error(409,'Проект изменился. Откройте подготовку заказа заново.')
            if not row['scene'].get('items'):error(422,'Добавьте мебель в проект.')
            order=create_draft(conn,settings,user['user_id'],row['name'],'manager_assisted')
            require(conn,user,'orders.revision.create',order_id=order['order_id'])
            revision=RevisionRequest(reason='Комплектация из конструктора',comment=body.comment,details=[],
                                     constructor_source=ConstructorSource(project_id=project_id,version=body.version))
            result=create_revision(conn,settings,user['user_id'],order,revision)
            return save_receipt(conn,user,receipt,digest,{'order_id':order['order_id'],'revision_id':result['revision_id']})

    @api.get('/3d-sales-capabilities')
    def sales_capabilities(request:Request):
        with transaction(settings) as conn:
            user=identity(conn,request);require_design(conn,user)
        return {'automatic_render':sales_render.available(),'max_pages':5,'client_pages':4,'images_per_request':1}

    def client_album(project_id, body, request):
        from io import BytesIO
        from PIL import Image

        try:
            visuals = {}
            with transaction(settings) as conn:
                user = identity(conn, request)
                row = own(conn, user, project_id)
                if row['version'] != body.version:
                    error(409, 'Проект изменился. Откройте альбом заново.')
                materials = project_materials(conn, row['scene'], visuals, uid=user['user_id'])
                price = None
                hidden = (row['scene'].get('albumSettings') or {}).get('hide_prices') is True
                priced = not hidden and wardrobe_estimate_api.can_price(user)
                if not hidden and ('client' in user['roles'] or not priced):
                    price = wardrobe_estimate_api.issued_album_price(conn, project_id, row['version'])
                offer = wardrobe_estimate_api.calculate_for_user(conn,user,row['scene']) if price is None and priced else None
            if offer is not None:
                price = wardrobe_estimate.customer_totals(offer)
            if isinstance(body, SalesAlbumRender):
                hero = sales_image(body.hero_data_url)
                detail = sales_image(body.detail_data_url)
                _module_previews(row['scene'], body.module_preview_data_urls)
                photo = body.photo
            else:
                # Exercise the same layout locally before offering a paid photo.
                probe = BytesIO()
                Image.new('RGB', (8, 6), '#f6f3ed').save(probe, 'JPEG')
                hero, detail, photo = probe.getvalue(), None, False
            geometry = None if body.elevation_geometry is None else [g.model_dump() for g in body.elevation_geometry]
            summary = {'hidden':True} if hidden else kitchen_album.price_summary(price)
            with document_language(user.get('language')):
                if body.edition=='r05':
                    from .album_r05 import client as render_r05
                    data=render_r05(row['name'],row['scene'],materials,visuals,hero,photo,price,offer,
                                    summary,account_brand(user.get('company_name')),body.version)
                else:
                    data = kitchen_album.render(row['name'], row['scene'], materials, hero, detail, photo,
                                               material_visuals=visuals, elevation_geometry=geometry,
                                               include_hardware=body.include_hardware, price=price, page_info=summary,
                                               brand=account_brand(user.get('company_name')))
            if offer is not None and isinstance(body, SalesAlbumRender):
                from .wardrobe_estimate_pdf import render as render_estimate

                with document_language(user.get('language')):
                    estimate = render_estimate(row['name'], row['scene'], offer)
                with transaction(settings) as conn:
                    saved=own(conn,identity(conn,request),project_id,True)
                    if saved['version']!=body.version:
                        error(409,'Проект изменился. Откройте альбом заново.')
                    wardrobe_estimate_api.save_offer(conn, saved, offer, estimate, user.get('language'))
            return data, summary, user, row['scene']
        except ValueError as exc:
            logging.getLogger(__name__).warning('Client album rejected: %s', str(exc))
            error(400, str(exc))
        except (SubprocessError, OSError):
            logging.getLogger(__name__).exception('Failed to build constructor client album')
            error(503,'Не удалось подготовить альбом. Повторите скачивание.')

    @api.post('/3d-projects/{project_id}/sales-album/preflight')
    def sales_album_preflight(project_id:UUID,body:SalesAlbumPreflight,request:Request):
        _, summary, _, scene = client_album(project_id, body, request)
        if body.edition != 'r05':
            return {'ok': True}
        glass = reeded_summary(scene)
        return {'ok': True, 'preview': summary, **({'reeded_glass': glass} if glass else {})}

    @api.post('/3d-projects/{project_id}/sales-album.pdf')
    def sales_album(project_id:UUID,body:SalesAlbumRender,request:Request):
        headers = {'Content-Disposition':'attachment; filename=Martin_Forest_Sales_Album.pdf','Cache-Control':'no-store'}
        if body.layout == 'client':
            data, summary, user, _ = client_album(project_id, body, request)
            headers['X-MF-Album-Price'] = json.dumps(summary, separators=(',', ':'))
        else:
            with transaction(settings) as conn:
                user=identity(conn,request);require(conn,user,'orders.draft.write');row=own(conn,user,project_id)
                if row['version']!=body.version:error(409,'Проект изменился. Откройте альбом заново.')
                materials=project_materials(conn,row['scene'],uid=user['user_id'])
            try:
                hero=sales_image(body.hero_data_url);detail=sales_image(body.detail_data_url)
                previews=_module_previews(row['scene'],body.module_preview_data_urls)
                previews={key:sales_image('data:image/png;base64,'+base64.b64encode(value).decode()) for key,value in previews.items()}
                with document_language(user.get('language')):
                    data=render_sales(row['name'],row['scene'],materials,hero,detail,previews,body.photo,body.version,
                                      brand=account_brand(user.get('company_name')))
            except ValueError as exc:
                logging.getLogger(__name__).warning('Sales album PDF rejected: %s',str(exc))
                error(400,str(exc))
        activity_note(request, user, 'pdf', project_id)
        return Response(data,media_type='application/pdf',headers=headers)

    @api.post('/3d-projects/{project_id}/sales-photo')
    def sales_photo(project_id:UUID,body:SalesPhotoRender,request:Request):
        with transaction(settings) as conn:
            user=identity(conn,request);row=own(conn,user,project_id)
            if row['version']!=body.version:error(409,'Проект изменился. Откройте альбом заново.')
            materials=project_materials(conn,row['scene'])
        try:
            sales_render.validate_render_scene(row['scene'],materials)
            if not sales_image(body.preview_data_url):raise ValueError('Не удалось получить вид кухни.')
            with transaction(settings) as conn:
                ready=own(conn,identity(conn,request),project_id)
                if ready['version']!=body.version:error(409,'Проект изменился. Откройте альбом заново.')
            scene=photo_scene(row['scene'],body.room_style)
            result=sales_render_store.for_scene(settings.storage_root,user['user_id'],project_id,body.request_id,
                body.version,scene,body.preview_data_url,
                lambda:sales_render.generate(str(user['user_id']),scene,materials,body.preview_data_url,body.render_style),
                render_style=body.render_style)
        except ValueError as exc:error(400,str(exc))
        with transaction(settings) as conn:
            current=own(conn,user,project_id)
            if current['version']!=body.version:error(409,'Проект изменился во время рендера. Сформируйте новый вид.')
        action = {'ready':'photo_ready','failed':'photo_failed','pending':'photo_requested','uncertain':'photo_failed'}
        if result['state'] in action:
            activity_note(request, user, action[result['state']], project_id, UUID(result.get('request_id') or str(body.request_id)))
        return photo_view(result, user)

    def photo_view(result, user):
        return {**(result or {'state':'none'}), 'brand_name':account_brand(user.get('company_name'))}

    @api.post('/3d-projects/{project_id}/sales-photo/reuse')
    def sales_photo_reuse(project_id:UUID,body:SalesPhotoLookup,request:Request):
        with transaction(settings) as conn:
            user=identity(conn,request);row=own(conn,user,project_id)
            if row['version']!=body.version:error(409,'Проект изменился. Откройте альбом заново.')
        result = sales_render_store.current(settings.storage_root,user['user_id'],project_id,
                                            photo_scene(row['scene'],body.room_style),row['version'],body.preview_data_url)
        return photo_view(result, user)

    @api.get('/3d-projects/{project_id}/sales-photo')
    def sales_photo_current(project_id:UUID,request:Request,room_style:RoomStyle='project'):
        with transaction(settings) as conn:
            user=identity(conn,request);row=own(conn,user,project_id)
        result = sales_render_store.current(settings.storage_root,user['user_id'],project_id,
                                            photo_scene(row['scene'],room_style),row['version'])
        return photo_view(result, user)

    def saved_photo(project_id, request_id, request):
        with transaction(settings) as conn:
            user=identity(conn,request);row=own(conn,user,project_id)
        result=sales_render_store.read(settings.storage_root,user['user_id'],project_id,request_id)
        if result is None:error(404,'Запуск не найден.')
        if result.get('version',row['version'])!=row['version']:
            scene=photo_scene(row['scene'],result.get('room_style','project'))
            current=sales_render_store.current(settings.storage_root,user['user_id'],project_id,scene,row['version'])
            if not current or current.get('request_id')!=str(request_id):error(409,'Проект изменился. Откройте альбом заново.')
        return result, user

    @api.get('/3d-projects/{project_id}/sales-photo/{request_id}')
    def sales_photo_status(project_id:UUID,request_id:UUID,request:Request):
        result, user = saved_photo(project_id, request_id, request)
        return photo_view({**result, 'request_id':str(request_id)}, user)

    @api.get('/3d-projects/{project_id}/sales-photo/{request_id}/image')
    def sales_photo_image(project_id:UUID,request_id:UUID,request:Request):
        result, user = saved_photo(project_id, request_id, request)
        if result['state'] != 'ready':
            error(409, 'Фоторендер ещё не готов.')
        label = account_brand(user.get('company_name'))
        try:
            data = branded_photo(sales_image(result['image_data_url']), label)
        except (ValueError, OSError):
            error(422, 'Не удалось прочитать изображение')
        activity_note(request, user, 'photo_downloaded', project_id)
        return Response(data, media_type='image/jpeg',
                        headers={'Content-Disposition':download_name(label), 'Cache-Control':'private, no-store'})

    @api.post('/3d-projects/{project_id}/shares',status_code=201)
    def create_share(project_id:UUID,request:Request):
        with transaction(settings) as conn:
            user=identity(conn,request);require(conn,user,'orders.draft.write');own(conn,user,project_id)
            token=secrets.token_urlsafe(32);digest=hashlib.sha256(token.encode()).hexdigest();sid=uuid4()
            conn.execute('INSERT INTO mf_3d_project_shares(share_id,project_id,token_hash,created_by) VALUES(%s,%s,%s,%s)',
                         (sid,project_id,digest,user['user_id']))
            record_event(conn,settings,actor=user['user_id'],action='3d.project.share.created',object_type='3d_project',object_id=project_id,reason='User created read-only 3D share')
            return {'share_id':sid,'url':'/3d-view?token='+token}

    @api.get('/3d-projects/{project_id}/shares')
    def list_shares(project_id:UUID,request:Request):
        with transaction(settings) as conn:
            user=identity(conn,request);require(conn,user,'orders.draft.write');own(conn,user,project_id)
            return {'items':conn.execute('SELECT share_id,created_at,revoked_at FROM mf_3d_project_shares WHERE project_id=%s ORDER BY created_at DESC',(project_id,)).fetchall()}

    @api.delete('/3d-projects/{project_id}/shares/{share_id}',status_code=204)
    def revoke_share(project_id:UUID,share_id:UUID,request:Request):
        with transaction(settings) as conn:
            user=identity(conn,request);require(conn,user,'orders.draft.write');own(conn,user,project_id)
            row=conn.execute('SELECT share_id FROM mf_3d_project_shares WHERE share_id=%s AND project_id=%s AND revoked_at IS NULL FOR UPDATE',(share_id,project_id)).fetchone()
            if not row: error(404,'PROJECT_3D_SHARE_NOT_FOUND')
            conn.execute('UPDATE mf_3d_project_shares SET revoked_at=now() WHERE share_id=%s',(share_id,))
            record_event(conn,settings,actor=user['user_id'],action='3d.project.share.revoked',object_type='3d_project',object_id=project_id,reason='User revoked read-only 3D share')

    @api.get('/3d-shares/{token}')
    def public_share(token:str):
        if len(token)<32 or len(token)>100: error(404,'PROJECT_3D_SHARE_NOT_FOUND')
        digest=hashlib.sha256(token.encode()).hexdigest()
        with transaction(settings) as conn:
            row=conn.execute('''SELECT p.name,p.scene,p.version,p.updated_at,u.user_id,u.account_status,
                    u.email_verified_at,ARRAY(SELECT role FROM mf_user_roles WHERE user_id=u.user_id) AS roles
                FROM mf_3d_project_shares s
                JOIN mf_3d_projects p ON p.project_id=s.project_id
                JOIN mf_users u ON u.user_id=p.owner_user_id
                WHERE s.token_hash=%s AND s.revoked_at IS NULL
                    AND p.archived_at IS NULL AND u.archived_at IS NULL''',(digest,)).fetchone()
            if not row or not can_design(conn,{**row,'roles':set(row['roles'])}):
                error(404,'PROJECT_3D_SHARE_NOT_FOUND')
            scene = without_private_prices(row['scene'])
            if (room := scene.get('room')) and 'measurements' in room:
                scene = {**scene, 'room': {key: value for key, value in room.items() if key != 'measurements'}}
            return {'name':row['name'],'scene':scene,'version':row['version'],'updated_at':row['updated_at'],'read_only':True}

    @api.delete('/3d-projects/{project_id}',status_code=204)
    def archive_project(project_id:UUID,request:Request):
        with transaction(settings) as conn:
            user=identity(conn,request);own(conn,user,project_id,True)
            conn.execute('UPDATE mf_3d_projects SET archived_at=now(),updated_at=now() WHERE project_id=%s',(project_id,))
            conn.execute('DELETE FROM mf_workshop_documents WHERE project_id=%s',(project_id,))
            record_event(conn,settings,actor=user['user_id'],action='3d.project.archived',object_type='3d_project',object_id=project_id,reason='User archived 3D project')
    return api
