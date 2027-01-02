"""Bounded carcass plans. Geometry remains owned by the existing constructor."""
import json
import re
from math import ceil
from pathlib import Path
from typing import Literal, Annotated
from uuid import UUID
from pydantic import ConfigDict, Field, StrictBool, model_validator
from .auth_api import StrictModel
from .panel_grain import PanelGrain
from .panel_tapes import PanelTape
from . import modus_frames
from .upper_lift import validate_lift_settings, rod_lift_mounts
from .wall_dryer_fit import dryer_height_error, dryer_depth_error


def niche_slot(section, level, column=0):
    # Preserve the part IDs of all wardrobes saved with up to three sections.
    if column >= 2:
        return column * 44 + level * 4 + section
    return 66 + level + 11 * column if section == 3 else section + 3 * level + 33 * column


BANK_PAGE = 880  # 4 sections x 11 levels x 20 columns, matching wardrobe-layout.mjs
BANK_LIMIT = 10 * BANK_PAGE


def bank_in_opening(banks, section, level, column, opening):
    base = niche_slot(section, level, column or 0)
    return next((bank for i in range(base, len(banks), BANK_PAGE)
                 if (bank := banks[i]) and bank.columnOpening in (None, opening or 0)), None)


def niche_address(slot):
    slot %= BANK_PAGE
    if slot >= 88:
        return slot % 4, slot % 44 // 4, slot // 44
    if slot < 66:
        return slot % 3, (slot % 33) // 3, slot >= 33
    return 3, (slot - 66) % 11, slot >= 77


from .production_standards import EdgeGroups, WorkshopRules


class EdgingSettings(StrictModel):
    groups: EdgeGroups | None = Field(default=None, exclude_if=lambda v:v is None)
    mode: Literal['economy', 'standard', 'premium']
    adhesive: Literal['eva', 'pur']


class CarcassSpec(StrictModel):
    recipe: Literal['shelves', 'divided', 'wall', 'base', 'sink', 'cap']
    width: int = Field(ge=200, le=2400, strict=True)
    height: int = Field(ge=150, le=3000, strict=True)
    depth: int = Field(ge=200, le=1200, strict=True)
    thickness: int = Field(ge=10, le=40, strict=True)
    shelves: int = Field(ge=0, le=10, strict=True)
    sections: int = Field(ge=1, le=4, strict=True)
    back: bool
    elevation: int = Field(ge=0, le=5000, strict=True)
    shelfSetback: int = Field(ge=0, le=100, strict=True)
    shelfGap: int = Field(ge=0, le=10, strict=True)
    edgeThickness: Literal[0.4, 0.8, 1, 2, 3]
    edgePolicy: Literal['front', 'all', 'none']
    edging: EdgingSettings | None = Field(default=None, exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def construction(self):
        if self.width < 200 and getattr(self, 'kitchenModel', None) != 'base-cargo':
            raise ValueError('Ширина меньше 200 мм предусмотрена только для узкого карго.')
        if self.height < 200 and getattr(self, 'kitchenModel', None) != 'wall-loft':
            raise ValueError('Высота корпуса должна быть не меньше 200 мм.')
        if self.recipe == 'sink' and (self.back or self.shelves or self.sections != 1):
            raise ValueError('Invalid sink construction')
        if self.recipe in ('base', 'cap') and self.sections != 1:
            raise ValueError('Single section required')
        if (self.width-(self.sections+1)*self.thickness)//self.sections-2*self.shelfGap < 100:
            raise ValueError('Sections too narrow')
        top = self.height-(80 if self.recipe == 'sink' else self.thickness)
        if top-self.thickness-self.shelves*self.thickness < (self.shelves+1)*60:
            raise ValueError('Shelves too close')
        return self


class CarcassPosition(StrictModel):
    x: float = Field(ge=-12000, le=12000, multiple_of=0.25, allow_inf_nan=False)
    z: float = Field(ge=-12000, le=12000, multiple_of=0.25, allow_inf_nan=False)
    elevation_mm: int = Field(ge=0, le=5000, strict=True)
    rotation: Literal[0, 90, 180, 270]


# Keys correspond to the shelf fragments available in the questionnaire.
GLASS_SUPPORTS = {
    **dict.fromkeys(('1 61200 10 YA','1 61200 10 KB','1 61200 10 YQ','1 61200 30 YA','1 61200 30 KB','1 61200 30 YQ'), (6,)),
    **dict.fromkeys(('1 61210 10 YA','1 61210 10 KB','1 61210 10 YQ','16121030YA','1 61210 30 KB','1 61210 30 YQ'), (8,)),
    **dict.fromkeys(('39543','48862','39544','48846','48848'), (4,6,8)),
    **dict.fromkeys(('80936','103819','103816','103817','103814'), (6,8)),
    **dict.fromkeys(('64145','103818'), (8,)),
}
def shelf_valid(value, thickness):
    size, sep, article = value.partition('/')
    if size == 'board':
        if article in ('cam_dowel','confirmat','confirmat_dowel'): return thickness in (16,18,25)
        if article == '95388': return True
        if article == '134286': return thickness in (16,18)
        return article in ('60714','70245','134762','134763') and thickness in (16,18,25)
    return size in ('4','6','8') and int(size) in GLASS_SUPPORTS.get(article, ())

ShelfValue = Annotated[str, Field(max_length=len('board/confirmat_dowel'))]
KitchenShelfFixing = Literal['95388', 'confirmat', 'cam_dowel']
JointMethod = Literal['none','confirmat','confirmat_dowel','cam','cam_dowel']


class CarcassJoints(StrictModel):
    top: JointMethod
    bottom: JointMethod


class Assembly(StrictModel):
    visibleLeft: bool = Field(default=False, strict=True)
    visibleRight: bool = Field(default=False, strict=True)
    fixed: Literal['confirmat','cam_dowel','confirmat_dowel','cam'] | None = Field(default=None, exclude_if=lambda v:v is None)
    dividerTop: JointMethod | None = Field(default=None, exclude_if=lambda v:v is None)
    dividerBottom: JointMethod | None = Field(default=None, exclude_if=lambda v:v is None)
    front: int | None = Field(default=None, ge=20, le=500, strict=True, exclude_if=lambda v:v is None)
    rear: int | None = Field(default=None, ge=20, le=500, strict=True, exclude_if=lambda v:v is None)
    count: int | None = Field(default=None, ge=2, le=6, strict=True, exclude_if=lambda v:v is None)


class KitchenBuild(Assembly):
    top: JointMethod = 'confirmat'
    bottom: JointMethod = 'confirmat'
    topFit: Literal['inset','overlay'] | None = Field(default=None, exclude_if=lambda v:v is None)
    bottomFit: Literal['inset','overlay'] | None = Field(default=None, exclude_if=lambda v:v is None)


KitchenRows = dict[Literal['upper','lower','tall'], KitchenBuild]


PLINTH_FEET = {row['article']: row for row in json.loads(
    (Path(__file__).parent/'cabinet_assets/planner/plinth-feet.json').read_text()
)}

ASSETS=Path(__file__).parent/'cabinet_assets/planner'
LOWER_DRYERS=json.loads((ASSETS/'lower-dryers.json').read_text(encoding='utf-8'))
KITCHEN_BASKETS=json.loads((ASSETS/'kitchen-baskets.json').read_text(encoding='utf-8'))
KITCHEN_PULLOUTS=json.loads((ASSETS/'kitchen-pullouts.json').read_text(encoding='utf-8'))
HANGERS=json.loads((ASSETS/'cabinet-hangers.json').read_text(encoding='utf-8'))
UpperHanger=Literal['auto','123813','123814','126030','126032','126028','126029','63467','66754','105590','117919','73641','84457']

def hanger_article(spec):
    code=spec.get('hanger')
    if code!='auto':
        return code
    mount=spec.get('backMount') or {}
    return '63467' if mount.get('kind')=='groove' and mount['offset']>=18 else '123813'

WALL_DRYERS=json.loads((ASSETS/'wall-dryers.json').read_text(encoding='utf-8'))
DECOR_FEET={row['article']:row for row in json.loads((ASSETS/'decor-feet.json').read_text()) if not row.get('issue')}
DECOR_CENTRES=json.loads((ASSETS/'decor-centres.json').read_text())

FootKey = Annotated[str, Field(pattern=r'^(?:[lrm][fr]|c|extra(?:[1-9]|[12]\d|3[0-2]))$')]

class FootPosition(StrictModel):
    axis: Literal['l','r','m'] | None = Field(default=None, exclude_if=lambda v:v is None)
    x: float | None = Field(default=None, ge=0, le=2400, multiple_of=.5, strict=True, exclude_if=lambda v:v is None)
    z: float | None = Field(default=None, ge=0, le=1200, multiple_of=.5, strict=True, exclude_if=lambda v:v is None)

class WardrobeFeet(StrictModel):
    toeGap: int | None = Field(default=None,ge=3,le=260,strict=True,exclude_if=lambda v:v is None)
    toeRear: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    toeSkipFront: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    positions: dict[FootKey, FootPosition] | None = Field(default=None, min_length=1, max_length=38, exclude_if=lambda v:v is None)
    toeReturns: Literal['left','right','both'] | None = Field(default=None, exclude_if=lambda v:v is None)
    toeJoint: Literal['sides'] | None = Field(default=None, exclude_if=lambda v:v is None)
    toeMode: Literal['sections','none','whole'] | None = Field(default=None, exclude_if=lambda v:v is None)
    floorGap: int | None = Field(default=None,ge=1,le=300,strict=True,exclude_if=lambda v:v is None)
    plinthMaterial: Literal['front'] | UUID | None = Field(default=None,exclude_if=lambda v:v is None)
    layout: Literal['width'] | None = Field(default=None,exclude_if=lambda v:v is None)
    article: str
    heightMm: int | None = Field(default=None,ge=60,le=300,strict=True,exclude_if=lambda v:v is None)
    left: Literal['side'] | None = Field(default=None,exclude_if=lambda v:v is None)
    right: Literal['side'] | None = Field(default=None,exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def supported(self):
        if self.article not in PLINTH_FEET and ((self.article!='118779' and self.article not in DECOR_FEET) or self.left or self.right):
            raise ValueError('Неизвестная опора или тип цоколя.')
        if self.toeReturns and (self.article not in PLINTH_FEET or self.toeMode=='none' or
                any(getattr(self, side) and self.toeReturns in (side,'both') for side in ('left','right'))):
            raise ValueError('Боковой цоколь не должен пересекать стойку в пол.')
        if self.toeJoint and not self.toeReturns:
            raise ValueError('Сначала добавьте боковой цоколь.')
        if self.toeGap or self.toeRear or self.toeSkipFront:
            if self.article not in PLINTH_FEET or self.heightMm is not None or self.toeMode=='none':
                raise ValueError('Для независимых цоколей выберите накладные опоры.')
            if self.toeSkipFront and (self.toeJoint or not (self.toeRear or self.toeReturns)):
                raise ValueError('Проверьте выбранные планки и стык переднего цоколя.')
            if self.height-(self.toeGap or 3)<(57 if self.toeReturns else 40):
                raise ValueError('Уменьшите зазор над цоколем или выберите опоры выше.')
        if self.heightMm is not None and self.article not in PLINTH_FEET:
            raise ValueError('Своя высота доступна для опор под цоколь.')
        if self.positions:
            if self.layout!='width' or self.heightMm is not None:
                raise ValueError('Для координат опор выберите расстановку по ширине.')
            for key,point in self.positions.items():
                if (point.x is None and point.z is None or
                        point.axis and (not key.startswith('extra') or self.article!='118779') or
                        key.startswith('extra') and (point.z is None or (not point.axis if self.article=='118779' else point.x is None)) or
                        self.article=='118779' and point.x is not None or
                        (key=='c' or key.startswith('m')) and (self.article in DECOR_FEET)!=(key=='c')):
                    raise ValueError('Проверьте координаты и тип опоры.')
        if (self.plinthMaterial or self.toeMode) and self.article not in PLINTH_FEET:
            raise ValueError('Материал цоколя доступен для накладных опор.')
        if self.floorGap is not None and (self.floorGap>self.height or self.article in DECOR_FEET):
            raise ValueError('Проверьте высоту опор и зазор фасада от пола.')
        return self

    @property
    def height(self):
        return self.heightMm if self.heightMm is not None else (PLINTH_FEET.get(self.article) or DECOR_FEET.get(self.article) or {'height':10})['height']
    front: float = Field(ge=10,le=1200,multiple_of=0.5,strict=True)
    rear: float = Field(ge=10,le=1200,multiple_of=0.5,strict=True)

def inner_foot_pairs(width, sections, layout):
    if layout == 'width':
        return int(width > 800)
    return sections - 1 or int(width > 900)


def manual_foot_boxes(s):
    """Mounting rectangles in local cabinet coordinates, including the rear trim."""
    from math import atan2, cos, degrees, floor, radians, sin
    feet=s.feet
    if s.kitchenModel or s.desk or s.dresser or s.coupeMS161:
        raise ValueError('Индивидуальные отступы опор доступны для распашного шкафа.')
    w,d=s.width,s.depth
    trim=s.backMount.board_trim if s.backMount else 0
    stocks={side:s.panel_thickness(side) for side in ('left','right')}
    margins={side:0 if s.bottomFit=='overlay' else t for side,t in stocks.items()}
    mixed=any(s.panel_thickness(key)!=s.thickness for key in ('left','right','bottom','top'))
    plinth=PLINTH_FEET.get(feet.article)
    decor=DECOR_FEET.get(feet.article)
    clip=plinth and feet.toeMode!='none' and not feet.toeSkipFront
    keys=['lf','lr','rf','rr']
    if w>800:
        keys.extend(['c'] if decor else ['mf','mr'])
    keys.extend(k for k in feet.positions if k.startswith('extra'))
    boxes={}
    origins={}
    for key in keys:
        p=feet.positions.get(key)
        corner=key in ('lf','lr','rf','rr')
        axis=p.axis if p else None
        if axis=='m' and (w<=800 or s.bottomFit=='none'):
            raise ValueError('У этой конструкции нет оси для дополнительного регулятора по центру дна.')
        right=corner and key.startswith('r') or axis=='r'
        side='right' if right else 'left'
        margin=margins[side]
        front=key in ('lf','mf','rf')
        rear=key in ('lr','mr','rr')
        sx,sz=(1 if right else -1),(-1 if rear else 1)
        dx=p.x if p else None
        dz=p.z if p else None
        x=0
        z=d/2-feet.front if front else -d/2+trim+feet.rear if rear else trim/2
        edge=0
        host='bottom'
        if decor and corner:
            # Match the native catalogue's installed yaw before measuring its outside edges.
            heading=floor(degrees(atan2(decor['toe'][1],decor['toe'][0]))/45+.5)*45
            diagonal=decor['name'] in ('DELI','FLASH','HELLY','MIRAGE','OLYMPIA','STATE','STELLAR','TRIADA')
            yaw=radians((degrees(atan2(sz,sx)) if diagonal else sz*90)-heading)
            a,b=cos(yaw),sin(yaw)
            xs,zs=zip(*((u*a-v*b,u*b+v*a) for u,v in decor['hull']))
            x0,x1,z0,z1=min(xs),max(xs),min(zs),max(zs)
            x=sx*(w/2-(margin+5 if dx is None else dx))-(x1 if right else x0)
            z=(z if dz is None else sz*(d/2-dz))-(z0 if rear else z1)
            edge=10
        else:
            radius=plinth['radius'] if plinth else DECOR_CENTRES[str(decor['height'])].get('radius',40) if decor else 10
            x0,x1=-radius,radius
            dz_limit=max(30,radius) if plinth else radius
            z0,z1=-dz_limit,dz_limit
            if corner or axis in ('l','r'):
                default=margin+radius if plinth else stocks[side]/2
                x=sx*(w/2-default)
                if not plinth and s.bottomFit!='overlay':
                    host='right' if right else 'left'
                if feet.toeReturns in ('both','right' if right else 'left') and dx is not None and dx!=default:
                    raise ValueError('Опора закреплена на боковом цоколе.')
            if dx is not None:
                x=sx*(w/2-dx)
            if dz is not None:
                z=sz*(d/2-dz)
        fit=(s.partFits or {}).get(host)
        if any((table or {}).get(host) for table in (s.cutouts,s.machining)) or fit and (not mixed or fit.depth is not None):
            raise ValueError('Для ручной установки опоры нужна целая панель.')
        l,r,b,f=x+x0,x+x1,z+z0,z+z1
        left_limit=w/2-margins['left'] if plinth or decor else w/2+10
        right_limit=w/2-margins['right'] if plinth or decor else w/2+10
        if (l< -left_limit-.001 or r>right_limit+.001 or b< -d/2+trim+edge-.001 or f>d/2-edge+.001 or
                feet.toeRear and b< -d/2+s.thickness-.001 or
                plinth and d/2-z<(feet.front if clip else 30+s.thickness) or clip and front and d/2-z!=feet.front):
            raise ValueError('Опора заходит на цоколь или выходит за край панели.')
        if (corner and (l<0 if right else r>0) or front and b<trim/2 or rear and f>trim/2):
            raise ValueError('Проверьте положение передних и задних опор.')
        if any(l<r1-.001 and r>l1+.001 and b<f1-.001 and f>b1+.001 for l1,r1,b1,f1 in boxes.values()):
            raise ValueError('Монтажные площадки опор пересекаются.')
        boxes[key]=(l,r,b,f)
        origins[key]=(x,z)
    for key in ('c','mf','mr'):
        if key not in origins:
            continue
        x,z=origins[key]
        if (x<=max(origins['lf'][0],origins['lr'][0]) or x>=min(origins['rf'][0],origins['rr'][0]) or
                key=='c' and (z>=min(origins['lf'][1],origins['rf'][1]) or z<=max(origins['lr'][1],origins['rr'][1]))):
            raise ValueError('Центральная опора должна находиться между крайними опорами.')
    return boxes


MODUS_PULLS = json.loads((ASSETS/'modus-pulls.json').read_text('utf8'))
DOOR_HARDWARE = {**json.loads((ASSETS/'wardrobe-handle-catalogue.json').read_text()), **MODUS_PULLS}
PRIME_HINGES = {p['article']:p for p in json.loads((ASSETS/'wardrobe-prime-hinges.json').read_text())}
Z1_DATA = json.loads((ASSETS/'wardrobe-z1-data.json').read_text())
Z1_HINGES = {p['article']:p for p in Z1_DATA['hinges']}
BLUM_APPLICATIONS = json.loads((ASSETS/'blum-applications.json').read_text())
BLUM_BOARD_HINGES = {p['article']:p for p in Z1_DATA['boardHinges']+BLUM_APPLICATIONS['hinges']}
BLUM_PLATES = {(p['sku'],p['finish']):p for p in Z1_DATA['plates']+BLUM_APPLICATIONS['plates']}
CORNER_HINGES = {p['article']: p for p in json.loads((ASSETS/'kitchen-corner-hinges.json').read_text())}
FACTORY_HINGES = {p['article']: dict(kind='overlay', brand='Modus', closing='soft', angle=p['angle'])
                  for p in modus_frames.FACTORY.values()}
DOOR_HINGES = PRIME_HINGES | BLUM_BOARD_HINGES | Z1_HINGES | CORNER_HINGES | FACTORY_HINGES


def z1_hinge_count(width,height,mass=None):
    weight=mass if mass is not None else (width-27.5)*(height-27.5)*.00001+2*(width+height)*Z1_DATA['front']['estimatedKgPerMetre']/1000
    for count,(limit,kg) in enumerate(((750,6),(1500,12),(2000,17),(2500,22)),2):
        if width<=600 and height<=limit and 0<weight<=kg:
            return count
    raise ValueError('Размеры или масса створки выходят за диапазон петель Blum для рамки Z1.')

LeafKey = Annotated[str, Field(pattern=r'^door-(?:(?:lower|upper|section-[0-3])-)?(?:left|right)$')]
Swing = Literal['left','right','pair','open']
ROW_FRONT_KEYS = {
    'triple': ('door-section-0-left','door-section-0-right','door-section-1-right'),
    'four': ('door-section-0-left','door-section-0-right','door-section-1-left','door-section-1-right'),
}

_MODUS_ITEMS=json.loads((ASSETS/'modus-kitchen.json').read_text('utf8'))['items']


class RTPitch(StrictModel):
    kind: Literal['pitch']
    pitch: int = Field(strict=True,ge=1,le=1000)


class RPCut(StrictModel):
    kind: Literal['cut']
    length: float = Field(strict=True,ge=60,le=3100,multiple_of=.5)
    end: float = Field(strict=True,ge=8,le=200,multiple_of=.5)
    step: float = Field(strict=True,ge=32,le=500,multiple_of=.5)

    @model_validator(mode='after')
    def space_for_fixings(self):
        if self.length-2*self.end<16:
            raise ValueError('RP · увеличьте длину или уменьшите отступ до крайних осей.')
        return self


class TWNotch(StrictModel):
    kind: Literal['inner']
    length: float = Field(strict=True,ge=40,le=5000,multiple_of=.5)
    offset: float = Field(strict=True,ge=1,le=5000,multiple_of=.5)


class TWOuter(StrictModel):
    kind: Literal['outer']


PullInstallation = Annotated[RTPitch | RPCut | TWNotch | TWOuter,Field(discriminator='kind')]


def installed_pull(article,install):
    product=DOOR_HARDWARE.get(article,{})
    if not install:
        return product
    series=product.get('series','')
    if series=='RT' and isinstance(install,RTPitch) and install.pitch in _MODUS_ITEMS[product['modus']]['pitch']:
        return {**product,'pitch':install.pitch}
    if series.startswith('RP ') and isinstance(install,RPCut):
        return {**product,'length':install.length}
    if series=='TW 06' and isinstance(install,(TWNotch,TWOuter)):
        return product
    raise ValueError('Установка не подходит выбранной ручке Modus.')


class FacadeHandle(StrictModel):
    install: PullInstallation | None = Field(default=None, exclude_if=lambda v:v is None)
    model_config = ConfigDict(serialize_by_alias=True)
    article: str = Field(min_length=5,max_length=32)
    floorHeight: float | None = Field(default=None,ge=0,le=8000,allow_inf_nan=False,exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def pull_type(self):
        p = installed_pull(self.article,self.install)
        if p.get('mount')!='surface' and p.get('family')!='monblan':
            raise ValueError('Проверьте артикул ручки фасада.')
        if self.floorHeight is not None and (self.centerHeight or p.get('family')=='monblan' and self.edge in ('top','bottom')):
            raise ValueError('Выберите один способ задания высоты ручки.')
        return self
    edge: Literal['left','right','top','bottom']
    along: Literal['center','start','end'] = Field(alias='from')
    offset: float = Field(ge=0,le=3000)
    inset: float = Field(ge=0,le=3000)

    centerHeight: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)

    def check_size(self,width,height,base=0):
        product=installed_pull(self.article,self.install)
        pull=product.get('mount')=='surface'
        if not pull and product.get('family')!='monblan':
            raise ValueError('Проверьте артикул ручки фасада.')
        vertical=self.edge in ('left','right')
        span,other=(height,width) if vertical else (width,height)
        half=(product['pitch'] if pull else product['length'])/2
        center=span/2 if self.along=='center' else self.offset+half
        if self.centerHeight and (vertical or not pull):
            raise ValueError('Центр по высоте задан для другой ориентации ручки.')
        inset=other/2 if self.centerHeight else self.inset
        if self.floorHeight is not None:
            if vertical:
                center=self.floorHeight-base
            else:
                inset=self.floorHeight-base
        margin=max(6, max(abs(point[1]) for point in product['bounds'])) if pull else 0
        if center<product['length']/2-.001 or center+product['length']/2>span+.001 or pull and not margin<=inset<=other-margin:
            raise ValueError('Ручка выходит за край фасада.')

    def bounds(self,left,bottom,width,height,floor=0):
        product=installed_pull(self.article,self.install)
        vertical=self.edge in ('left','right')
        pull=product.get('mount')=='surface'
        span=height if vertical else width
        along=span/2 if self.along=='center' else self.offset+(product['pitch'] if pull else product['length'])/2
        if self.along=='end':along=span-along
        inset=(height/2 if self.centerHeight else self.inset) if pull else 0
        x=left+(inset if self.edge=='left' else width-inset) if vertical else left+along
        y=bottom+along if vertical else bottom+(inset if self.edge=='bottom' else height-inset)
        if self.floorHeight is not None:y=self.floorHeight-floor
        half=product['length']/2
        cross=max(abs(point[1]) for point in product['bounds']) if pull else 16.9
        dx,dy=(cross,half) if vertical else (half,cross)
        return x-dx,x+dx,y-dy,y+dy

class FacadeProfile(StrictModel):
    article: Literal['118124','118129']
    edge: Literal['top','bottom']
    cutHeight: Literal[73,74] | None = Field(default=None,exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def mounting_edge(self):
        if self.article=='118124' and (self.edge!='top' or self.cutHeight is not None):
            raise ValueError('У верхнего профиля Gola L один монтажный вырез 27 × 57 мм.')
        return self

class InsetEdgeGrip(StrictModel):
    install: PullInstallation | None = Field(default=None, exclude_if=lambda v:v is None)
    article: str = Field(min_length=5,max_length=32)
    edge: Literal['left','right','top','bottom']
    grooveWidth: float | None = Field(default=None,gt=0,lt=18,strict=True,allow_inf_nan=False,exclude_if=lambda v:v is None)
    grooveDepth: float | None = Field(default=None,gt=0,strict=True,allow_inf_nan=False,exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def groove(self):
        p=installed_pull(self.article,self.install)
        if p.get('family') not in ('insetL','insetC','insetTW'):
            raise ValueError('Проверьте артикул врезной ручки.')
        if p.get('modus') and self.grooveWidth is not None and (self.grooveWidth,self.grooveDepth)!=(p['trialGrooveWidth'],11 if isinstance(self.install,TWNotch) else p['trialGrooveDepth']):
            raise ValueError('Паз должен соответствовать профилю Modus.')
        if (self.grooveWidth is None) != (self.grooveDepth is None):
            raise ValueError('Для фрезеровки укажите и ширину, и глубину паза.')
        if self.grooveDepth is not None and self.grooveDepth < DOOR_HARDWARE[self.article]['shankDepth']:
            raise ValueError('Глубина паза меньше длины шипа выбранной ручки.')
        return self

    def check_size(self,width,height,hinge_side=None,*,finished=False):
        product=installed_pull(self.article,self.install)
        if self.edge==hinge_side:
            raise ValueError('На этом торце установлены петли. Выберите свободный торец фасада.')
        span,across=(height,width) if self.edge in ('left','right') else (width,height)
        if isinstance(self.install,TWNotch):
            if self.install.offset+self.install.length>=span or across<68:
                raise ValueError('TW 06 · оставьте материал с двух сторон выреза и место под паз.')
        elif finished:
            across-=product['edgeRise']
        # The opposite edge retains its 2 mm PVC. The groove must end inside the board.
        if across<40 or span>product['usableLength'] or self.grooveDepth is not None and self.grooveDepth>=across-2:
            raise ValueError('Проверьте длину врезной ручки и глубину паза в плите фасада.')

FacadeFitting = InsetEdgeGrip | FacadeProfile | FacadeHandle

class FacadeDivision(StrictModel):
    section: int | None = Field(default=None,ge=0,le=3,strict=True,exclude_if=lambda v:v is None)
    shelf: int | None = Field(default=None,ge=0,le=9,strict=True,exclude_if=lambda v:v is None)
    axisMm: float | None = Field(default=None,gt=0,le=5000,multiple_of=.5,strict=True,exclude_if=lambda v:v is None)
    scope: Literal['all','left','right']
    above: Swing
    below: Swing
    cutHeight: Literal[73,74] | None = Field(default=None,exclude_if=lambda v:v is None)
    gola: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def reference(self):
        if self.axisMm is None:
            if self.section is None or self.shelf is None:
                raise ValueError('Выберите полку на стыке фасадов.')
        elif self.section is not None or self.shelf is not None or self.gola or self.cutHeight:
            raise ValueError('Свободный стык задаётся без полки и среднего профиля.')
        return self

AKS_PUSH = json.loads((ASSETS / 'wardrobe-aks-push.json').read_text())

class DoorPushSetting(StrictModel):
    article: str
    mount: Literal['auto','bored','surface'] = 'auto'
    support: Literal['auto','side','shelf','bottom'] = 'auto'
    heightMm: int = Field(default=1050,ge=0,le=5000,strict=True)

    @model_validator(mode='after')
    def supported_mount(self):
        product = AKS_PUSH.get(self.article)
        if not product or self.mount!='auto' and self.mount not in product['mounts']:
            raise ValueError('Выберите доступное исполнение типона AKS.')
        return self

class SpecialFront(StrictModel):
    kind: Literal['glass','mirror','thin','fold']
    thickness: int = Field(ge=1,le=40,strict=True)
    material: Literal['mdf','chipboard','compact','glass','mirror','other']
    main: Literal['71B7550','170'] = '71B7550'
    reversePlate: Literal['175M4C20N','175M4C20'] | None = Field(default=None, exclude_if=lambda v:v is None)
    glassArticle: Literal['75T4100','75T4200','75T4300'] | None = Field(default=None, exclude_if=lambda v:v is None)
    glassPlate: Literal['175H3100','175H3130'] | None = Field(default=None, exclude_if=lambda v:v is None)
    thinArticle: Literal['71B453T','71B453T-ONS','70T453T.TLMB'] | None = Field(default=None, exclude_if=lambda v:v is None)
    production: Literal[True] | None = Field(default=None, exclude_if=lambda v:v is None)
    returnWidth: int | None = Field(default=None, ge=160, le=600, strict=True, exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def approved_stock(self):
        if self.reversePlate and (self.kind not in ('glass','mirror') or self.glassArticle or self.glassPlate or not self.production):
            raise ValueError('Клеевая планка подходит только для обратной установки 71B9750 на стекло или зеркало.')
        if (self.glassPlate and not self.glassArticle or self.glassArticle and (self.kind!='glass' or not self.production)
                or self.glassArticle=='75T4300' and self.glassPlate=='175H3130'):
            raise ValueError('Для стеклянной двери Ø26 выберите совместимую планку и стекло 6 мм.')
        if self.thinArticle and self.kind!='thin':
            raise ValueError('EXPANDO T подходит только для тонкого фасада.')
        if bool(self.returnWidth) != bool(self.production and self.kind=='fold'):
            raise ValueError('Ширину второй створки задают для складной пары.')
        if self.production and (self.material,self.thickness)!={
                'glass':('glass',6), 'mirror':('mirror',6), 'thin':('mdf',12), 'fold':('chipboard',18)}[self.kind]:
            raise ValueError('Проверьте материал и толщину специального фасада.')
        return self


class ModusOptions(StrictModel):
    finish: str = Field(pattern=r'^A[0-9]{2}$')
    mount: Literal['overlay','half','inset','inner']
    glass: list[str] = Field(min_length=1,max_length=13)


class ModusHandle(StrictModel):
    style: Literal['MZR 01','MZR 02','MZ 13-01','MZS']
    even: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    divs: list[Annotated[float, Field(gt=0,lt=2500,strict=True,allow_inf_nan=False)]] | None = Field(
        default=None,min_length=1,max_length=12,exclude_if=lambda v:v is None)
    row: int | None = Field(default=None,ge=1,le=12,strict=True,exclude_if=lambda v:v is None)
    center: float | None = Field(default=None,gt=0,lt=2500,strict=True,allow_inf_nan=False,exclude_if=lambda v:v is None)


class DoorHingeSetting(StrictModel):
    lockedAxes: list[Annotated[float, Field(gt=0,lt=3000,strict=True,allow_inf_nan=False)] | None] | None = Field(
        default=None,min_length=1,max_length=12,exclude_if=lambda v:v is None)
    modusOptions: ModusOptions | None = Field(default=None,exclude_if=lambda v:v is None)
    modusHandle: ModusHandle | None = Field(default=None,exclude_if=lambda v:v is None)
    modusFrame: str | None = Field(default=None,min_length=5,max_length=8,exclude_if=lambda v:v is None)
    article: str
    automatic: Literal[True] | None = Field(default=None, exclude_if=lambda v:v is None)
    manual: Literal[True] | None = Field(default=None, exclude_if=lambda v:v is None)
    special: SpecialFront | None = Field(default=None, exclude_if=lambda v:v is None)
    railWidth: int | None = Field(default=None,ge=1,le=600,strict=True,exclude_if=lambda v:v is None)
    cover: Literal[True] | None = Field(default=None, exclude_if=lambda v:v is None)
    limiter: Literal[True] | None = Field(default=None, exclude_if=lambda v:v is None)
    plate: str | None = Field(default=None,min_length=5,max_length=24,exclude_if=lambda v:v is None)
    recess: int | None = Field(default=None,ge=0,le=1140,strict=True,exclude_if=lambda v:v is None)
    central: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    push: DoorPushSetting | Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def match_article(self):
        if self.modusHandle:
            modus_frames.check_option(self.modusFrame,self.modusHandle.model_dump())
        if self.modusFrame or self.modusOptions:
            sku=modus_frames.choose_hinge(self.modusFrame,self.modusHandle.model_dump() if self.modusHandle else {},
                                         self.modusOptions and self.modusOptions.model_dump())
            if (sku!=self.article or self.plate!=(None if self.modusFrame in modus_frames.FACTORY else '175H3100')
                    or bool(self.central)!=bool(self.modusOptions and self.modusOptions.mount=='inner')
                    or set(self.model_dump(exclude_none=True))-{'article','plate','modusFrame','modusHandle','modusOptions','central'}):
                raise ValueError('Проверьте комплект петли и планки для Modus.')
        if self.article in FACTORY_HINGES and self.modusFrame not in modus_frames.FACTORY:
            raise ValueError('Для специальной петли выберите её рамку Modus.')
        product=DOOR_HINGES.get(self.article)
        if not product:raise ValueError('Выберите петлю из каталога для этого фасада.')
        if self.special and (self.article!='71B3550' or self.push or self.plate or self.cover or self.limiter):
            raise ValueError('Специальный фасад требует отдельной схемы петель.')
        if self.railWidth and self.article not in ('71T0550','71T0650','71T0750'):
            raise ValueError('Ширина рамки задаётся для MINI.')
        if self.cover and self.article not in ('71B3550','71B7550') or self.limiter and self.article!='71B7550':
            raise ValueError('Аксессуары не подходят к петле.')
        if self.plate and (self.plate=='173L6100') != (self.article in ('71T0550','71T0650','71T0750')):
            raise ValueError('Проверьте планку для MINI.')
        if self.plate in ('174H7100E','177H3100E') and (product.get('sku') not in
                ('71B3550','71B3650','71B3750','71B3590','71B3690','71B3790') or self.special or self.modusFrame):
            raise ValueError('Планки EXPANDO H0 проверены с CLIP top BLUMOTION 110° для плитного фасада.')
        if self.plate and self.plate not in BLUM_APPLICATIONS['mounts'].get(self.article, ('175H3100','173H7100')):
            raise ValueError('Планка не подходит к выбранной петле по серии, наложению или отделке.')
        if self.plate and (product['kind']=='blind' or (self.plate,product.get('finish')) not in BLUM_PLATES):
            raise ValueError('Выберите ответную планку Blum в отделке петли.')
        if (self.recess is not None or self.central) and product['kind']!='inset':
            raise ValueError('Утопление и выбор стойки задаются для вкладной двери.')
        if self.push and product['closing']=='reverse':
            # Earlier questionnaires offered reverse-spring hinges with AKS push latches.
            matches=(p for p in PRIME_HINGES.values() if p['kind']==product['kind'] and p['closing']=='springless')
            self.article=min(matches,key=lambda p:(p['fixing']!=product['fixing'],p['series']!=product['series'],p['article']))['article']
        elif self.push and product['closing']!='springless':
            raise ValueError('Для открывания нажатием выберите петлю без пружины.')
        return self

    @property
    def on_divider(self):
        return self.central or DOOR_HINGES[self.article]['kind']=='half' or bool(self.special and self.special.glassArticle=='75T4200')


class LeafReveal(StrictModel):
    # Distances from the corresponding joint centre or outside edge. Zero
    # on floorGap explicitly restores the body datum for just this leaf.
    left: float | None = Field(default=None,ge=1,le=10,multiple_of=.5,strict=True,exclude_if=lambda v:v is None)
    right: float | None = Field(default=None,ge=1,le=10,multiple_of=.5,strict=True,exclude_if=lambda v:v is None)
    top: float | None = Field(default=None,ge=1,le=10,multiple_of=.5,strict=True,exclude_if=lambda v:v is None)
    bottom: float | None = Field(default=None,ge=1,le=10,multiple_of=.5,strict=True,exclude_if=lambda v:v is None)
    floorGap: int | None = Field(default=None,ge=0,le=300,strict=True,exclude_if=lambda v:v is None)


class FacadeCoverage(StrictModel):
    supportDivider: int | None = Field(default=None, strict=True, ge=0, le=2, exclude_if=lambda v:v is None)
    followSections: int | None = Field(default=None, strict=True, ge=1, le=4, exclude_if=lambda v:v is None)
    followLevel: int | None = Field(default=None, strict=True, ge=0, le=20, exclude_if=lambda v:v is None)
    span: float = Field(strict=True, gt=0, le=630, multiple_of=.5)
    low: float = Field(strict=True, ge=0, le=3000, multiple_of=.5)
    high: float = Field(strict=True, gt=0, le=3000, multiple_of=.5)


class OverlayFront(StrictModel):
    leafGrain: dict[LeafKey,Literal['length','width']] | None = Field(default=None,min_length=1,max_length=8,exclude_if=lambda v:v is None)
    leafMaterials: dict[LeafKey,UUID] | None = Field(default=None,min_length=1,max_length=8,exclude_if=lambda v:v is None)
    coverage: FacadeCoverage | None = Field(default=None, exclude_if=lambda v:v is None)
    reveals: dict[LeafKey,LeafReveal] | None = Field(default=None,max_length=8,exclude_if=lambda v:v is None)
    widthMode: Literal['equal','manual'] | None = Field(default=None,exclude_if=lambda v:v is None)
    leafWidths: dict[LeafKey,Annotated[float,Field(strict=True,gt=0,le=600,multiple_of=.5)]] | None = Field(
        default=None,max_length=3,exclude_if=lambda v:v is None)
    hinges: dict[LeafKey,DoorHingeSetting] | None = Field(default=None,max_length=8,exclude_if=lambda v:v is None)
    hingeDivider: int | None = Field(default=None,ge=0,le=2,strict=True,exclude_if=lambda v:v is None)
    pairSide: Literal['left','right'] | None = Field(default=None,exclude_if=lambda v:v is None)
    rowOpenings: dict[LeafKey,Literal['left','right']] | None = Field(default=None,max_length=4,exclude_if=lambda v:v is None)

    def row_keys(self):
        if self.swing=='triple' and self.pairSide=='right':
            return ('door-section-0-left','door-section-1-left','door-section-1-right')
        return ROW_FRONT_KEYS[self.swing]

    def hinge_side(self,key):
        side=key.rsplit('-',1)[1]
        if self.swing in ROW_FRONT_KEYS:
            return (self.rowOpenings or {}).get(key,side)
        if key.startswith('door-section-'):
            return side
        setting=(self.hinges or {}).get(key)
        return ('right' if side=='left' else 'left') if setting and setting.on_divider else side
    division: FacadeDivision | None = Field(default=None,exclude_if=lambda v:v is None)
    edgeProfiles: dict[LeafKey,Annotated[list[FacadeProfile],Field(min_length=1,max_length=2)]] | None = Field(default=None,max_length=5,exclude_if=lambda v:v is None)
    handles: dict[LeafKey,FacadeFitting] | None = Field(default=None,max_length=8,exclude_if=lambda v:v is None)
    topProfile: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    swing: Literal['left','right','pair','triple','four']
    offset: Literal[90,120,130]
    autoHinges: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    fitInternalHinges: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    massKg: float | None = Field(default=None,gt=0,le=22,exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def check_row_options(self):
        half=self.coverage and self.coverage.supportDivider is not None
        if half and (self.hingeDivider!=self.coverage.supportDivider or 'door-'+self.swing not in (self.hinges or {})):
            raise ValueError('Укажите совпадающие опоры для двери и полунакладной петли.')
        if self.coverage and (self.swing not in ('left','right') or self.division or self.widthMode or
                self.topProfile or self.edgeProfiles or any(isinstance(v,FacadeProfile) for v in (self.handles or {}).values())
                or any(h.special or h.modusFrame or h.article in Z1_HINGES or DOOR_HINGES[h.article]['kind']!=('half' if half else 'overlay')
                       for h in (self.hinges or {}).values())):
            raise ValueError('Для выбранной области нужна одна накладная дверь без профиля Gola.')
        if self.widthMode or self.leafWidths is not None:
            d=self.division
            if self.swing in ROW_FRONT_KEYS:
                editable=set(self.row_keys()[:-1])
            elif d:
                editable={'door-'+row+'-left' for row,mode in [('lower',d.below),('upper',d.above)]
                          if mode=='pair' and d.scope=='all'}
            else:
                editable={'door-left'} if self.swing=='pair' else set()
            if not self.widthMode or not editable or (set(self.leafWidths or {})!=editable
                    if self.widthMode=='manual' else self.leafWidths is not None):
                raise ValueError('Задайте ширины всех створок, кроме последней в каждом ряду.')
        if self.pairSide is not None and self.swing!='triple' or self.rowOpenings and (
                self.swing not in ROW_FRONT_KEYS or self.rowOpenings.keys()-set(self.row_keys())):
            raise ValueError('Выбор секции и стороны открывания должен относиться к фасадам в ряду.')
        return self


class ShelfLevel(StrictModel):
    mode: Literal['floor','gap']
    mm: int = Field(ge=0, le=5000, strict=True)


StrictMillimetres = Annotated[int, Field(strict=True)] | Annotated[float, Field(strict=True)]
METAL_DRAWER_KITS = json.loads((ASSETS/'workshop-drawer-kits.json').read_text())

def _profile_drawers(filename):
    table=json.loads((ASSETS/filename).read_text(encoding='utf-8'))
    for system,profile in table['products'].items():
        variants=[]
        for entry in profile['kits']:
            fragment=entry['fragment'].copy()
            if profile.get('box'):
                fragment['original']=fragment['sha']
            if 'guide' in fragment:
                fragment['guide']=table['guides'][fragment['guide']]
            variants.append(dict(entry,fragment=fragment,boards=table['boards'][entry['boards']],
                                 hardware=[table['hardware'][i] for i in entry['hardware']]))
        sizes=[dict(range=[0,3000],nativeHeight=variants[0]['height'],kits=variants)]
        yield system,dict({k:v for k,v in profile.items() if k!='kits'},sizes=sizes,
                          photoSource=table['photos'][profile['photo']])


METAL_DRAWER_KITS.update(_profile_drawers('hettich-drawers.json'))
METAL_DRAWER_KITS.update(_profile_drawers('blum-boxes.json'))
METAL_DRAWER_KITS.update(json.loads((ASSETS/'blum-movento.json').read_text(encoding='utf-8')))


def metal_drawer_kit(system, depth, height):
    profile=next((x for x in METAL_DRAWER_KITS.get(system,{}).get('sizes',[]) if x['range'][0]<height<=x['range'][1]),None)
    if not profile:
        return None
    return next((x for x in profile['kits'] if x['range'][0]<depth<=x['range'][1] and not x.get('missing')),None)

KitchenDrawerSeries = Literal['legrabox','aq','slimbox','slimbox-push']
GuideLength = Literal[250,260,270,280,285,300,310,320,335,350,360,380,385,400,410,420,450,460,480,500,510,520,550,560,580,600,650,700,750]


def kitchen_guide_depth(system, available, height, length):
    # BAZIS uses (min, max] for selecting the nominal length. For a pinned
    # runner resize only the donor. The cabinet always retains its actual depth.
    sizes=METAL_DRAWER_KITS.get(system,{}).get('sizes',[])
    size=next((x for x in sizes if x['range'][0]<height<=x['range'][1]),None)
    kits=[k for k in (size or {}).get('kits',[]) if not k.get('missing')]
    if not length:
        return min(available,max((k['range'][1] for k in kits),default=available))
    kit=next((k for k in kits if k['length']==length),None)
    if not kit or available<=kit['range'][0]:
        raise ValueError('Выбранная направляющая не подходит для этого короба или глубины.')
    return min(available,int(kit['range'][0])+1)


def divided_panel_lengths(total, count):
    """Match divideParts in part-size.mjs, including ties at a quarter millimetre."""
    units = round(total * 2)
    if abs(total * 2 - units) > 1e-7:
        # Legacy gaps can use thousandths. Reading an older scene is lossless.
        return [int(total * 1000 / count + 1e-6) / 1000] * count
    boundaries = [(2 * units * i + count) // (2 * count) for i in range(count + 1)]
    return [(b - a) / 2 for a, b in zip(boundaries, boundaries[1:])]


class WoodenDrawerBox(StrictModel):
    height: int | None = Field(default=None,ge=63,le=3000,strict=True,exclude_if=lambda v:v is None)
    top: int | None = Field(default=None,ge=10,le=3000,strict=True,exclude_if=lambda v:v is None)
    bottom: float | None = Field(default=None,ge=0,le=3000,multiple_of=.5,strict=True,exclude_if=lambda v:v is None)


class DrawerPanelFinish(StrictModel):
    thickness: Literal[3,4,16,18]
    material: UUID | None = Field(default=None,exclude_if=lambda v:v is None)
    edges: str | None = Field(default=None,pattern=r'^[01]{4}$',exclude_if=lambda v:v is None)


class DrawerFloorGroove(StrictModel):
    clearance: int | None = Field(default=None,ge=0,le=16,strict=True,exclude_if=lambda v:v is None)
    width: int = Field(strict=True,ge=3,le=16)
    depth: int = Field(strict=True,ge=2,le=17)
    offset: int = Field(strict=True,ge=1,le=14)


class WoodenDrawerGuide(StrictModel):
    railFamily: Literal['ball', 'concealed']
    opening: Literal['soft', 'push'] | None = Field(default=None, exclude_if=lambda v:v is None)
    faceFixing: Literal['cam', 'plank'] | None = Field(default=None, exclude_if=lambda v:v is None)
    railLength: Literal[250,300,350,400,450,500,550,600] | None = Field(default=None, exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def matching_guide(self):
        if self.railFamily == 'ball':
            if self.opening or self.faceFixing:
                raise ValueError('Крепление фасада и открывание задаются для скрытых направляющих.')
        elif not self.opening or not self.faceFixing or self.railLength and not 300 <= self.railLength <= 550:
            raise ValueError('Проверьте длину, открывание и крепление PRIME для этой шуфляды.')
        return self


def _check_pinned_runner(system, length):
    if length is None:
        return
    sizes=METAL_DRAWER_KITS.get(system,{}).get('sizes',[])
    if not any(k.get('length')==length and not k.get('missing')
               for size in sizes for k in size.get('kits',[])):
        raise ValueError('У выбранной системы нет такого комплекта направляющих.')


class DrawerFace(StrictModel):
    grain: Literal['length','width'] | None = Field(default=None,exclude_if=lambda v:v is None)
    guide: WoodenDrawerGuide | None = Field(default=None, exclude_if=lambda v:v is None)
    panels: dict[Literal['sides','side-left','side-right','front','rear','bottom'],DrawerPanelFinish] | None = Field(default=None,max_length=6,exclude_if=lambda v:v is None)
    rearStock: Literal[16] | None = Field(default=None,exclude_if=lambda v:v is None)
    wood16: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    floorStock: Literal[4] | None = Field(default=None,exclude_if=lambda v:v is None)
    floorGroove: DrawerFloorGroove | None = Field(default=None,exclude_if=lambda v:v is None)
    box: WoodenDrawerBox | None = Field(default=None,exclude_if=lambda v:v is None)
    gapAfter: float | None = Field(default=None,ge=0,le=3000,multiple_of=.5,strict=True,exclude_if=lambda v:v is None)
    guideLength: GuideLength | None = Field(default=None,exclude_if=lambda v:v is None)
    boxHeight: Literal[116,151,202,230] | None = Field(default=None,exclude_if=lambda v:v is None)
    manualBox: StrictBool | None = Field(default=None,exclude_if=lambda v:v is None)
    dryer: str | None=Field(default=None,pattern=r'^[0-9]{5,6}$',exclude_if=lambda v:v is None)
    system: str | None = Field(default=None,max_length=32,exclude_if=lambda v:v is None)
    handle: FacadeFitting | None = Field(default=None,exclude_if=lambda v:v is None)
    height: StrictMillimetres | None = Field(ge=75,le=3000)
    width: float | None = Field(default=None,ge=40,le=1200,multiple_of=.5,exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def matching_runner(self):
        _check_pinned_runner(self.system,self.guideLength)
        return self

    def wall_stock(self, role):
        if role=='rear':
            return self.rearStock or 18
        panels=self.panels or {}
        panel=panels.get(role) or (panels.get('sides') if role.startswith('side-') else None)
        return panel.thickness if self.wood16 and panel else 18

    def wall_material(self, role):
        panels=self.panels or {}
        own=panels.get(role)
        common=panels.get('sides') if role.startswith('side-') else None
        if own and own.material:
            return own.material
        if common and common.thickness==self.wall_stock(role):
            return common.material


class HiddenDrawer(StrictModel):
    autoPosition: StrictBool | None = Field(default=None,exclude_if=lambda v:v is None)
    autoBox: StrictBool | None = Field(default=None,exclude_if=lambda v:v is None)
    guideLength: GuideLength | None = Field(default=None,exclude_if=lambda v:v is None)
    behind: int = Field(strict=True,ge=0,le=1)
    system: Literal['legrabox-inner-m','legrabox-inner-c','aq-inner-88','aq-inner-88-graphite',
                    'aq-inner-203','aq-inner-203-graphite','slimbox-inner']


    @model_validator(mode='after')
    def matching_runner(self):
        _check_pinned_runner(self.system,self.guideLength)
        return self


class SwingReturn(StrictModel):
    # Optional manual widths. The installed dimensions are stored separately.
    left: int | None = Field(default=None,ge=50,le=1200,strict=True,exclude_if=lambda v:v is None)
    right: int | None = Field(default=None,ge=50,le=1200,strict=True,exclude_if=lambda v:v is None)


ReturnWidth = Annotated[int, Field(strict=True,ge=50,le=1200)]


class CoupeReturn(StrictModel):
    left: Literal['auto'] | ReturnWidth | None = Field(default=None,exclude_if=lambda v:v is None)
    right: Literal['auto'] | ReturnWidth | None = Field(default=None,exclude_if=lambda v:v is None)


class SwingPads(StrictModel):
    extraLeft: StrictBool | None = Field(default=None,exclude_if=lambda v:v is None)
    extraRight: StrictBool | None = Field(default=None,exclude_if=lambda v:v is None)
    # Stored user choices. The installed L widths are separately verified
    # against the real hinge supports after section and door layout.
    left: Literal['straight','return'] | None = Field(default=None,exclude_if=lambda v:v is None)
    right: Literal['straight','return'] | None = Field(default=None,exclude_if=lambda v:v is None)
    mirror: StrictBool | None = Field(default=None,exclude_if=lambda v:v is None)
    leftWidth: ReturnWidth | None = Field(default=None,exclude_if=lambda v:v is None)
    rightWidth: ReturnWidth | None = Field(default=None,exclude_if=lambda v:v is None)
    leftDepth: int | None = Field(default=None,ge=200,le=1200,strict=True,exclude_if=lambda v:v is None)
    rightDepth: int | None = Field(default=None,ge=200,le=1200,strict=True,exclude_if=lambda v:v is None)
    inset: int | None = Field(default=None,ge=65,le=300,strict=True,exclude_if=lambda v:v is None)


DrawerEdgeGap = Annotated[float, Field(ge=0,le=100,multiple_of=.5,strict=True)]


class DrawerPerimeter(StrictModel):
    left: DrawerEdgeGap | None = Field(default=None,exclude_if=lambda v:v is None)
    right: DrawerEdgeGap | None = Field(default=None,exclude_if=lambda v:v is None)
    top: DrawerEdgeGap | None = Field(default=None,exclude_if=lambda v:v is None)
    bottom: DrawerEdgeGap | None = Field(default=None,exclude_if=lambda v:v is None)


class DrawerBankBase(StrictModel):
    perimeter: DrawerPerimeter | None = Field(default=None,exclude_if=lambda v:v is None)
    swingPads: SwingPads | None = Field(default=None,exclude_if=lambda v:v is None)
    railLength: Literal[250,300,350,400,450,500,550,600] | None = Field(default=None,exclude_if=lambda v:v is None)
    swingReturn: SwingReturn | None = Field(default=None,exclude_if=lambda v:v is None)
    hingeInsetMm: int | None = Field(default=None,ge=65,le=300,strict=True,exclude_if=lambda v:v is None)
    coupeReturn: CoupeReturn | None = Field(default=None,exclude_if=lambda v:v is None)
    coupeLeft: Literal[18] | ReturnWidth | None = Field(default=None,exclude_if=lambda v:v is None)
    coupeRight: Literal[18] | ReturnWidth | None = Field(default=None,exclude_if=lambda v:v is None)
    series: KitchenDrawerSeries | None = Field(default=None,exclude_if=lambda v:v is None)
    hidden: HiddenDrawer | None = Field(default=None,exclude_if=lambda v:v is None)
    columnOpening: int | None = Field(default=None,ge=0,le=9,strict=True,exclude_if=lambda v:v is None)
    hingeClearanceMm: Literal[5] | None = Field(default=None,exclude_if=lambda v:v is None)
    hingeDepthFit: Literal['recessed'] | None = Field(default=None,exclude_if=lambda v:v is None)
    spacerLeftMm: int | None = Field(default=None,ge=36,le=1200,strict=True,exclude_if=lambda v:v is None)
    spacerRightMm: int | None = Field(default=None,ge=36,le=1200,strict=True,exclude_if=lambda v:v is None)
    railFamily: Literal['ball','concealed'] | None = Field(default=None,exclude_if=lambda v:v is None)
    opening: Literal['soft','push'] | None = Field(default=None,exclude_if=lambda v:v is None)
    faceFixing: Literal['cam','plank'] | None = Field(default=None,exclude_if=lambda v:v is None)
    layout: Literal['equal','manual'] | None = Field(default=None,exclude_if=lambda v:v is None)
    gap: StrictMillimetres | None = Field(default=None,ge=0,le=3000,exclude_if=lambda v:v is None)
    coverFixing: Literal['cam_dowel','confirmat','confirmat_dowel'] | None = Field(default=None,exclude_if=lambda v:v is None)
    shelvesBelow: int | None = Field(default=None,ge=0,le=10,strict=True,exclude_if=lambda v:v is None)
    bottomOffset: int | None = Field(default=None,ge=0,le=3000,strict=True,exclude_if=lambda v:v is None)
    kind: Literal['internal','external']
    faces: list[DrawerFace] = Field(min_length=1,max_length=24)
    height: int | None = Field(default=None,ge=103,le=3000,strict=True,exclude_if=lambda v:v is None)

    def clearance(self, reveals=None):
        if reveals is None:
            return 3 * len(self.faces)
        return reveals.bottom + reveals.top + reveals.between * (len(self.faces)-1)

    def gaps_height(self):
        return sum(f.gapAfter if f.gapAfter is not None else self.gap for f in self.faces[:-1])

    def reveal(self,edge):
        manual=getattr(self.perimeter,edge,None)
        if manual is not None:
            return manual
        return 30 if edge=='top' and self.coverFixing else 1.5

    def face_space(self,total):
        return round(total-self.reveal('bottom')-self.reveal('top')-self.gaps_height(),3)

    def span(self, aligned=False, reveals=None):
        for face in self.faces:
            if face.guide and (not self.layout or face.system or face.dryer):
                raise ValueError('Отдельные направляющие выбирают для деревянного короба в нише шкафа.')
            if (face.floorGroove or face.panels) and not self.layout:
                raise ValueError('Привяжите блок к нише перед настройкой деталей короба.')
            if face.rearStock:
                rear = (face.panels or {}).get('rear')
                if (not self.layout or face.dryer or face.system or (face.guide or self).railFamily=='concealed'
                        or not rear or not rear.material or rear.thickness!=face.rearStock):
                    raise ValueError('Выберите материал задней стенки 16 мм для деревянного короба на шариковых направляющих.')
                if face.floorGroove and face.floorGroove.depth>=face.rearStock:
                    raise ValueError('Глубина паза должна быть меньше толщины задней стенки.')
            if face.wood16 or face.floorStock:
                if not self.layout or face.dryer or face.system or (face.guide or self).railFamily=='concealed':
                    raise ValueError('Своя толщина доступна для деревянного короба на шариковых направляющих.')
            if face.wood16:
                roles=('sides','side-left','side-right','front')
                if not any(face.wall_stock(k)==16 for k in roles):
                    raise ValueError('Не выбрана стенка 16 мм.')
                for k in roles:
                    stock=face.wall_stock(k)
                    if stock not in (16,18) or stock==16 and (not face.wall_material(k) or face.floorGroove and face.floorGroove.depth>=stock):
                        raise ValueError('Проверьте материал стенки 16 мм и глубину паза.')
            elif any(k.startswith('side-') and v.thickness!=18 for k,v in (face.panels or {}).items()):
                raise ValueError('Для боковин деревянного короба нужна плита 18 мм.')
            if any(v.thickness==4 and (k!='bottom' or not face.floorStock) for k,v in (face.panels or {}).items()):
                raise ValueError('ХДФ 4 мм предназначена для дна в пазу.')
            if face.floorStock:
                floor=(face.panels or {}).get('bottom')
                if (not floor or floor.thickness!=4 or not floor.material or not face.floorGroove or face.floorGroove.width<4):
                    raise ValueError('Для дна ХДФ 4 мм выберите материал и паз от 4 мм.')
            if face.floorGroove:
                if face.floorGroove.clearance is not None and face.floorGroove.clearance>=face.floorGroove.depth:
                    raise ValueError('Монтажный зазор должен быть меньше глубины паза.')
                if face.system or (face.guide or self).railFamily=='concealed' or face.floorGroove.offset+face.floorGroove.width>17:
                    raise ValueError('Для дна в пазу нужен деревянный короб с шариковыми направляющими и свободное место под ними.')
            if any(p.thickness in (3,4) and p.edges is not None for p in (face.panels or {}).values()):
                raise ValueError('Для дна ЛХДФ 3 мм кромление недоступно.')
        if any(f.box and (f.system or f.dryer or not self.layout or
                f.box.height is not None and (f.box.top is not None or f.box.bottom is not None)) or
                f.gapAfter is not None and not self.layout for f in self.faces):
            raise ValueError('Проверьте зазоры и высоты коробов шуфляд.')
        if self.railLength and (all(f.system for f in self.faces) or
                self.railFamily=='concealed' and not 300<=self.railLength<=550):
            raise ValueError('Выберите длину из каталога направляющих этой серии.')
        if self.swingPads and (self.kind!='internal' or not self.layout or self.coupeReturn
                            or self.coupeLeft or self.coupeRight or self.hingeDepthFit):
            raise ValueError('Проставки распашного шкафа предусмотрены для внутренних шуфляд.')
        if self.railFamily!='concealed' and (self.opening or self.faceFixing):
            raise ValueError('Выберите скрытый монтаж для этих параметров шуфляд.')
        if any(f.system and (f.system not in METAL_DRAWER_KITS or METAL_DRAWER_KITS[f.system].get('hiddenOnly')
                            or METAL_DRAWER_KITS[f.system]['inside']!=(self.kind=='internal')) for f in self.faces):
            raise ValueError('Система шуфляды должна соответствовать типу фасада.')
        widths=(self.spacerLeftMm,self.spacerRightMm)
        returns=self.coupeReturn
        if returns and (not (returns.left or returns.right) or self.kind!='internal' or not self.layout
                        or self.swingReturn or any(widths) or self.hingeDepthFit or self.hingeClearanceMm):
            raise ValueError('Г-образная проставка купе предусмотрена для внутренней ниши шуфляд.')
        for side,installed in [('left',self.coupeLeft),('right',self.coupeRight)]:
            request=getattr(returns,side,None)
            if (request is None and installed not in (None,18,50) or
                    request is not None and (not installed or installed<50 or request not in ('auto',installed))):
                raise ValueError('Проверьте ширину Г-образной проставки купе.')
        if self.swingReturn is not None:
            if (self.kind!='internal' or not self.layout or self.coupeLeft or self.coupeRight or self.hingeDepthFit
                    or self.hingeClearanceMm or bool(self.hingeInsetMm)!=any(widths)):
                raise ValueError('Г-образная проставка предусмотрена для внутренней ниши за распашной дверью.')
            for installed,manual in zip(widths,(self.swingReturn.left,self.swingReturn.right)):
                if installed and (installed<50 or manual is not None and manual!=installed):
                    raise ValueError('Проверьте ширину лицевой планки Г-образной проставки.')
        elif self.hingeInsetMm or any(w not in (None,36,54,72) for w in widths):
            raise ValueError('Проверьте толщину слоёв проставки.')
        count = sum(f.height is None for f in self.faces)
        if self.coverFixing and (self.kind != 'internal' or not self.layout):
            raise ValueError('Крепление верхней полки относится к внутренней нише шуфляд.')
        if self.layout:
            if self.height is None or self.gap is None or self.shelvesBelow is not None:
                raise ValueError('Проверьте границы ниши и зазор шуфляд.')
            if any(abs(v-round(v,3))>1e-8 for v in [self.gap,*[f.height for f in self.faces if f.height is not None]]):
                raise ValueError('Допустима точность до 0,001 мм.')
            available = self.face_space(self.height)
            if self.layout=='equal':
                valid=count==len(self.faces) and available>=100*count
            else:
                valid=count==1 and 100<=round(available-sum(f.height or 0 for f in self.faces),3)<=3000
            if not valid:
                raise ValueError('Высоты фасадов с заданными зазорами не помещаются в нише.')
            return self.height
        if self.columnOpening is not None or self.gap is not None or not aligned and any(f.height is not None and f.height*2%1 for f in self.faces):
            raise ValueError('Проверьте размеры свободного блока шуфляд.')
        fixed = sum(f.height or 0 for f in self.faces) + self.clearance(reveals)
        if count:
            if count != 1 or self.height is None or not 100 <= self.height-fixed <= 3000:
                raise ValueError('Проверьте общую высоту и фасад по остатку.')
            return self.height
        return fixed


Gap = Annotated[int, Field(ge=60, le=3000, strict=True)]

LockIndex = Annotated[int, Field(ge=0,le=10,strict=True)]

class ShelfColumn(StrictModel):
    locks: list[LockIndex] | None = Field(default=None,max_length=11,exclude_if=lambda v:v is None)
    choices: list[ShelfValue] | None = Field(default=None,max_length=10,exclude_if=lambda v:v is None)
    gaps: list[Gap | None] = Field(min_length=1,max_length=11)

    def openings(self, low, high, thickness):
        choices=self.choices or ['board/95388']*(len(self.gaps)-1)
        boards=[thickness if c.startswith('board/') else int(c.split('/')[0]) for c in choices]
        remaining=high-low-sum(boards)-sum(v or 0 for v in self.gaps)
        free=self.gaps.count(None)
        index=0
        bounds=[]
        for i, gap in enumerate(self.gaps):
            if gap is None:
                gap=int((index+1)*remaining/free+.5)-int(index*remaining/free+.5)
                index+=1
            bounds.append((low,low+gap))
            if i<len(boards):
                low+=gap+boards[i]
        return bounds

ColumnSize = Annotated[int, Field(ge=100,le=2300,strict=True)]
ColumnIndex = Annotated[int, Field(ge=0,le=19,strict=True)]
PostFixing = Literal['cam_dowel','confirmat','cam','confirmat_dowel']

def column_widths(width, count, sizes, left, post=18):
    if count==2:
        first=left if left is not None else (width-post+1)//2
        return [first,width-post-first]
    sizes=sizes or [None]*count
    available=width-post*(count-1)-sum(v or 0 for v in sizes)
    remaining=sizes.count(None)
    if len(sizes)!=count or not remaining and available or available<remaining*100:
        raise ValueError('Проверьте ширину колонок с перегородками.')
    free,extra=divmod(available,remaining or 1)
    spans=[]
    for v in sizes:
        spans.append(v if v is not None else free+int(extra>0))
        if v is None:
            extra-=1
    return spans

class PostRange(StrictModel):
    aboveGaps: list[Gap] | None = Field(default=None,min_length=1,max_length=10,exclude_if=lambda v:v is None)
    belowGaps: list[Gap] | None = Field(default=None,min_length=1,max_length=10,exclude_if=lambda v:v is None)
    topFixing: Literal['cam_dowel','confirmat','confirmat_dowel'] | None = Field(default=None,exclude_if=lambda v:v is None)
    bottomFixing: Literal['cam_dowel','confirmat','confirmat_dowel'] | None = Field(default=None,exclude_if=lambda v:v is None)
    bottom: int | None = Field(default=None,ge=1,le=3000,strict=True,exclude_if=lambda v:v is None)
    top: int | None = Field(default=None,ge=100,le=3000,strict=True,exclude_if=lambda v:v is None)
    above: int | None = Field(default=None,ge=1,le=10,strict=True,exclude_if=lambda v:v is None)
    below: int | None = Field(default=None,ge=1,le=10,strict=True,exclude_if=lambda v:v is None)

class NestedPost(StrictModel):
    id: int = Field(ge=0,le=9999,strict=True)
    autoEnds: list[Literal['bottom','top']] | None = Field(default=None,min_length=1,max_length=2,exclude_if=lambda v:v is None)
    parent: int | None = Field(default=None,ge=0,le=9999,strict=True,exclude_if=lambda v:v is None)
    column: ColumnIndex
    opening: LockIndex
    leftWidth: ColumnSize | None = Field(default=None,exclude_if=lambda v:v is None)
    fixing: PostFixing
    columns: list[ShelfColumn] = Field(min_length=2,max_length=2)

class NicheSplit(StrictModel):
    # Old projects deliberately keep an 18 mm local partition on a 16 mm carcass.
    postStock: Literal[16] | None = Field(default=None,exclude_if=lambda v:v is None)
    branches: list[NestedPost] | None = Field(default=None,min_length=1,max_length=128,exclude_if=lambda v:v is None)
    postRanges: list[PostRange | None] | None = Field(default=None,min_length=1,max_length=19,exclude_if=lambda v:v is None)
    emptySide: Literal['left','right'] | None = Field(default=None,exclude_if=lambda v:v is None)
    lockedLeft: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    lockedRight: int | None = Field(default=None,ge=100,le=2300,strict=True,exclude_if=lambda v:v is None)
    fixing: Literal['cam_dowel','confirmat','cam','confirmat_dowel'] | None = Field(default=None,exclude_if=lambda v:v is None)
    autoEnds: list[Literal['bottom','top']] | None = Field(default=None,min_length=1,max_length=2,exclude_if=lambda v:v is None)
    section: int = Field(ge=0,le=3,strict=True)
    level: int = Field(ge=0,le=10,strict=True)
    kind: Literal['drawers','shelves']
    leftWidth: int | None = Field(default=None,ge=100,le=2200,strict=True,exclude_if=lambda v:v is None)
    edge: Literal['open','overlay'] | None = Field(default=None,exclude_if=lambda v:v is None)
    # 2400 mm is the widest cabinet. A 21st clear opening would require
    # 21x100 + 20x18 mm before even accounting for the carcass sides.
    columns: list[ShelfColumn] | None = Field(default=None,min_length=2,max_length=20,exclude_if=lambda v:v is None)
    columnSizes: list[ColumnSize | None] | None = Field(default=None,min_length=3,max_length=20,exclude_if=lambda v:v is None)
    columnLocks: list[ColumnIndex] | None = Field(default=None,min_length=1,max_length=20,exclude_if=lambda v:v is None)
    postFixings: list[PostFixing] | None = Field(default=None,min_length=2,max_length=19,exclude_if=lambda v:v is None)

    def spans(self, width):
        return column_widths(width,len(self.columns or []) or 2,self.columnSizes,self.leftWidth,self.postStock or 18)

    def nested_layout(self, width, low, high, thickness):
        sides=[(low,high),*(self.post_layout(low,high,thickness)[0] if self.postRanges
                          else [(low,high)]*(len(self.columns)-1)),(low,high)]
        cells={}
        x=0
        for i,(w,col) in enumerate(zip(self.spans(width),self.columns)):
            floor=max(sides[i][0],sides[i+1][0])
            ceiling=min(sides[i][1],sides[i+1][1])
            cells[i]=(x,w,col,col.openings(floor,ceiling,thickness))
            x+=w+(self.postStock or 18)
        nodes={}
        used=set()
        anchors={}
        for branch in self.branches:
            c,j=branch.column,branch.opening
            slot=c if branch.parent is None else 100+2*branch.parent+c
            if (branch.id in nodes or slot not in cells or (slot,j) in used or
                    branch.parent is not None and c>1):
                raise ValueError('Укажите свободный проём для вложенной перегородки.')
            x,w,col,rooms=cells[slot]
            if j>=len(rooms) or rooms[j][1]-rooms[j][0]<100:
                raise ValueError('Вложенной перегородке нужен проём высотой от 100 мм.')
            if branch.autoEnds and (len(set(branch.autoEnds))!=len(branch.autoEnds) or
                    'bottom' in branch.autoEnds and j==0 or 'top' in branch.autoEnds and j==len(rooms)-1):
                raise ValueError('Нет полки у указанного края вложенной перегородки.')
            floor,ceiling=rooms[j]
            left,right=column_widths(w,2,None,branch.leftWidth,self.postStock or 18)
            if min(left,right)<100:
                raise ValueError('Вложенной перегородке нужны два проёма от 100 мм.')
            axis=x+left+(self.postStock or 18)//2
            for k in (j-1,j):
                if 0<=k<len(rooms)-1:
                    if (col.choices and not col.choices[k].startswith('board/') or
                            (slot,k) in anchors and abs(anchors[slot,k]-axis)<64):
                        raise ValueError('Проверьте материал и крепёж опорной полки.')
                    anchors[slot,k]=axis
            used.add((slot,j))
            nodes[branch.id]=(slot,axis,floor,ceiling)
            for i,sub in enumerate(branch.columns):
                if (sub.choices is not None and (len(sub.choices)!=len(sub.gaps)-1 or
                    any(not shelf_valid(value,thickness) for value in sub.choices)) or sub.locks):
                    raise ValueError('Проверьте полки во вложенной нише.')
                bounds=sub.openings(floor,ceiling,thickness)
                if bounds[-1][1]!=ceiling or any(b-a<60 for a,b in bounds):
                    raise ValueError('Проверьте высоты проёмов во вложенной нише.')
                cells[100+2*branch.id+i]=(axis+(self.postStock or 18)//2 if i else x,right if i else left,sub,bounds)
        return nodes,cells,anchors

    def post_layout(self, low, high, thickness):
        """Return upright limits and the fixed shelf and removable shelf supports."""
        posts=[]
        for r in self.postRanges:
            a=low+(r.bottom if r and r.bottom else 0)
            b=low+r.top if r and r.top else high
            if (b-a<100 or r and r.bottom and a-low<60+thickness or
                    r and r.top and high-b<60+thickness):
                raise ValueError('Проверьте высоту перегородки и место под опорную полку.')
            posts.append((a,b))
        # A continuous upright prevents all fixed shelves from crossing it.
        first,last=low,high
        for a,b in posts:
            if (a,b)==(low,high):
                first,last=low,high
                continue
            first,last=max(first,a),min(last,b)
            if last-first<60:
                raise ValueError('До следующей целой перегородки нужен общий проём от 60 мм.')
        supports=[(low,high),*posts,(low,high)]
        shelves={}
        for i,r in enumerate(self.postRanges):
            if r is None:
                continue
            for upper,stop,count in ((True,r.top,r.above or 0),(False,r.bottom,r.below or 0)):
                own_fixing=r.topFixing if upper else r.bottomFixing
                gaps=r.aboveGaps if upper else r.belowGaps
                if gaps is not None and len(gaps)!=count:
                    raise ValueError('Укажите высоту проёма под каждой дополнительной полкой.')
                if stop is None:
                    if own_fixing:
                        raise ValueError('Крепёж выбран для отсутствующей опорной полки.')
                    if count:
                        raise ValueError('Нужна опорная полка под дополнительными полками.')
                    continue
                y=low+stop
                def passes(pair):
                    return pair[1]>y if upper else pair[0]<y
                left=max(j for j in range(i+1) if passes(supports[j]))
                right=next(j for j in range(i+2,len(supports)) if passes(supports[j]))
                if any(p[int(upper)]==y for p in posts[left:i]):
                    if count or own_fixing:
                        raise ValueError('У совпадающих перегородок должна быть общая опорная полка.')
                    continue
                start=y+thickness if upper else max(supports[left][0],supports[right][0])
                end=min(supports[left][1],supports[right][1]) if upper else y-thickness
                free=end-start-count*thickness
                if free<(count+1)*60:
                    raise ValueError('Между опорными полками нужны проёмы от 60 мм.')
                name=f'shelf-niche-{self.section}-{self.level}-cap-{i}-'+('top' if upper else 'bottom')
                shelves[name]=(left,right,y if upper else y-thickness)
                if gaps and free-sum(gaps)<60:
                    raise ValueError('Оставьте над последней полкой не менее 60 мм.')
                for j in range(count):
                    offset=sum(gaps[:j+1]) if gaps else int((j+1)*free/(count+1)+.5)
                    shelves[name+'-'+str(j)]=(left,right,start+offset+j*thickness)
        return posts,shelves

    def hardware_space(self, room, thickness, width, part):
        """Return the physical opening, including shelves above or below a short post."""
        column, opening = part.column, part.opening
        if (self.kind != 'shelves' or column is None or opening is None
                or column >= len(self.columns or [])):
            raise ValueError('Укажите свободный проём для штанги или механизма.')
        spans = self.spans(width)
        low, high = room
        if part.nested is not None:
            if part.bridge or not self.branches:
                raise ValueError('Проверьте вложенную нишу для штанги или механизма.')
            nodes,cells,_=self.nested_layout(width,low,high,thickness)
            index=part.nested
            if index not in cells:
                raise ValueError('У этой штанги или механизма нет вложенной перегородки.')
            root=index
            while root>=100:
                root=nodes[(root-100)//2][0]
            _,w,col,rooms=cells[index]
            if root!=column or opening>=len(rooms) or any(
                    b.parent is not None and 100+2*b.parent+b.column==index and b.opening==opening
                    for b in self.branches):
                raise ValueError('Выберите свободный проём вложенной ниши.')
            if hasattr(part,'variant'):
                mount=(WARDROBE_FITTINGS.get(part.variant) or {}).get('mount')
                k=opening if mount in ('spanTop','top') else opening-1 if mount=='bottom' else -1
                if 0<=k<len(rooms)-1 and col.choices and not col.choices[k].startswith('board/'):
                    raise ValueError('Для крепления нужна полка из плиты.')
            return *rooms[opening],w
        if not part.bridge and any(b.parent is None and b.column==column and b.opening==opening for b in self.branches or ()):
            raise ValueError('Этот проём разделён вложенной перегородкой.')
        if self.postRanges:
            posts, shelves = self.post_layout(low, high, thickness)
            sides = [(low, high), *posts, (low, high)]
            if part.bridge:
                key = f'shelf-niche-{self.section}-{self.level}-cap-{column}-{part.bridge}'
                if key not in shelves:
                    raise ValueError('Для механизма нужна опорная полка у перегородки.')
                left, right, y = shelves[key]
                if part.bridge == 'top':
                    low, high = y + thickness, min(sides[left][1], sides[right][1])
                else:
                    low, high = max(sides[left][0], sides[right][0]), y
                inner = sorted(value[2] for k, value in shelves.items() if k.startswith(key+'-'))
                if opening > len(inner):
                    raise ValueError('Проверьте проём у опорной полки.')
                if opening:
                    low = inner[opening-1] + thickness
                if opening < len(inner):
                    high = inner[opening]
                return low, high, sum(spans[left:right]) + (self.postStock or 18) * (right-left-1)
            low = max(sides[column][0], sides[column+1][0])
            high = min(sides[column][1], sides[column+1][1])
        elif part.bridge:
            raise ValueError('Нет опорной полки перегородки.')
        col = self.columns[column]
        if opening >= len(col.gaps):
            raise ValueError('Проверьте проём штанги или механизма.')
        floor, ceiling = col.openings(low, high, thickness)[opening]
        return floor, ceiling, spans[column]

    @model_validator(mode='after')
    def validate_columns(self):
        n=len(self.columns or [])
        if self.branches and (self.kind!='shelves' or n<2):
            raise ValueError('Вложенные перегородки устанавливаются в колонки с полками.')
        if self.postRanges and (self.kind!='shelves' or n<2 or len(self.postRanges)!=n-1 or
                 not any(r and (r.top or r.bottom) for r in self.postRanges)):
            raise ValueError('Укажите границы ряда из нескольких перегородок.')
        if n>2:
            if self.kind!='shelves' or self.leftWidth or self.lockedLeft or self.lockedRight:
                raise ValueError('Для нескольких перегородок задайте ширины всех колонок.')
            if self.columnSizes and len(self.columnSizes)!=n or self.postFixings and len(self.postFixings)!=n-1:
                raise ValueError('Количество ширин или схем крепежа не совпадает с перегородками.')
            if self.columnLocks and (len(set(self.columnLocks))!=len(self.columnLocks) or
                  any(i>=n or not self.columnSizes or self.columnSizes[i] is None for i in self.columnLocks)):
                raise ValueError('Зафиксируйте ширину существующей колонки.')
        elif self.columnSizes or self.columnLocks or self.postFixings:
            raise ValueError('Для одной перегородки укажите левую или правую ширину.')
        return self


ROD_CATALOGUE = json.loads((ASSETS/'wardrobe-rods.json').read_text())


WARDROBE_FITTINGS = json.loads((ASSETS/'wardrobe-fittings.json').read_text())


LightCircuitKey = Annotated[str, Field(pattern=r'^g[1-8]$')]


class WardrobeFitting(StrictModel):
    nested: int | None = Field(default=None,ge=100,le=20099,strict=True,exclude_if=lambda v:v is None)
    bridge: Literal['top','bottom'] | None = Field(default=None, exclude_if=lambda v:v is None)
    axisX: int | None = Field(default=None,ge=0,le=8000,strict=True,exclude_if=lambda v:v is None)
    travelMm: int | None = Field(default=None,ge=1,le=3000,strict=True,exclude_if=lambda v:v is None)
    id: str = Field(pattern=r'^[A-Za-z0-9_-]{1,64}$')
    variant: str = Field(min_length=1,max_length=24)
    section: int = Field(ge=0,le=3,strict=True)
    level: LockIndex
    column: ColumnIndex | None = Field(default=None,exclude_if=lambda v:v is None)
    opening: LockIndex | None = Field(default=None,exclude_if=lambda v:v is None)
    offset: StrictMillimetres = Field(default=0,ge=0,le=3000,multiple_of=.5)
    frontInset: int | None = Field(default=None,ge=0,le=1200,strict=True,exclude_if=lambda v:v is None)
    circuit: LightCircuitKey | None = Field(default=None,exclude_if=lambda v:v is None)
    lockHeight: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    lockDepth: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def offset_precision(self):
        # A whole-mm FAME axis with side holders needs a half-mm anchor (13.5 mm drop).
        if isinstance(self.offset, float):
            product = WARDROBE_FITTINGS.get(self.variant, {})
            if product.get('mount') != 'spanSide' or product.get('series') != 'FAME':
                raise ValueError('Укажите отступ механизма в целых миллиметрах.')
        return self


class DoorStraightener(StrictModel):
    variant: Literal['111049','83332']
    quantity: Literal[1,2] = 1


class WardrobeRod(StrictModel):
    nested: int | None = Field(default=None,ge=100,le=20099,strict=True,exclude_if=lambda v:v is None)
    bridge: Literal['top','bottom'] | None = Field(default=None, exclude_if=lambda v:v is None)
    id: str = Field(pattern=r'^[A-Za-z0-9_-]{1,64}$')
    article: str = Field(min_length=1,max_length=12)
    section: int = Field(ge=0,le=3,strict=True)
    level: LockIndex
    column: ColumnIndex | None = Field(default=None,exclude_if=lambda v:v is None)
    opening: LockIndex | None = Field(default=None,exclude_if=lambda v:v is None)
    anchor: Literal['top','bottom']
    offset: int = Field(ge=0,le=3000,strict=True)
    fromBack: int | None = Field(default=None,ge=0,le=1200,strict=True,exclude_if=lambda v:v is None)
    lockHeight: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    lockDepth: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    floorMm: int | None = Field(default=None,ge=0,le=10000,strict=True,exclude_if=lambda v:v is None)
    roofMm: int | None = Field(default=None,ge=0,le=3000,strict=True,exclude_if=lambda v:v is None)
    frontMm: int | None = Field(default=None,ge=0,le=1200,strict=True,exclude_if=lambda v:v is None)
    circuit: LightCircuitKey | None = Field(default=None,exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def axis_reference(self):
        if self.floorMm is not None and (self.anchor != 'bottom' or self.roofMm is not None):
            raise ValueError('Укажите один отсчёт высоты оси штанги.')
        if self.roofMm is not None and self.anchor != 'top':
            raise ValueError('Выберите отсчёт от крыши шкафа.')
        return self


MachiningSize = Annotated[float, Field(strict=True,ge=0,le=3000,allow_inf_nan=False)]
LightSystem = Literal['aq-4x8','lira-17.5x6.5','lira-1708']
LIGHTING = json.loads((ASSETS/'vitrine-lighting.json').read_text())
LIGHTING['lira-1708'] = json.loads((ASSETS/'wardrobe-lira-1708.json').read_text())
LightPoint = tuple[Annotated[float, Field(strict=True,ge=-10000,le=10000,allow_inf_nan=False)],
                   Annotated[float, Field(strict=True,ge=-10000,le=10000,allow_inf_nan=False)],
                   Annotated[float, Field(strict=True,ge=-10000,le=10000,allow_inf_nan=False)]]

class LightingCircuit(StrictModel):
    control: Literal['touch','wave','motion','door','external']
    place: Literal['roof','upper','back','niche','external'] | None = Field(default=None,exclude_if=lambda v:v is None)
    supply: str | None = Field(default=None,pattern=r'^[0-9.]{1,12}$',exclude_if=lambda v:v is None)
    sensor: LightPoint | None = Field(default=None,exclude_if=lambda v:v is None)
    power: LightPoint | None = Field(default=None,exclude_if=lambda v:v is None)

class LightingKit(StrictModel):
    circuits: dict[LightCircuitKey, LightingCircuit] | None = Field(default=None,max_length=8,exclude_if=lambda v:v is None)
    control: Literal['touch', 'wave', 'motion', 'door', 'external'] = 'touch'
    holders: int | None = Field(default=None, ge=0, le=32000, strict=True, exclude_if=lambda v: v is None)
    holders1708: int | None = Field(default=None, ge=0, le=32000, strict=True, exclude_if=lambda v: v is None)
    prices: dict[Annotated[str, Field(pattern=r'^[0-9.]{1,12}$')],
                 Annotated[float, Field(strict=True, ge=0, le=100000, multiple_of=.01, allow_inf_nan=False)]] = Field(default_factory=dict, max_length=32, exclude_if=lambda v: not v)


class LightingLine(StrictModel):
    circuit: LightCircuitKey | None = Field(default=None,exclude_if=lambda v:v is None)
    exitEnd: bool | None = Field(default=None,strict=True,exclude_if=lambda v:v is None)
    route: list[LightPoint] | None = Field(default=None,max_length=24,exclude_if=lambda v:v is None)
    dragLocks: list[Literal['start','end','offset']] | None = Field(default=None,min_length=1,max_length=3,exclude_if=lambda v:v is None)
    fullPanel: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    pairId: UUID | None = Field(default=None,exclude_if=lambda v:v is None)
    system: LightSystem
    anchor: Literal['front','center','back']
    face: Literal[0,1]
    offset: MachiningSize | None = Field(default=None,exclude_if=lambda v:v is None)
    start: MachiningSize | None = Field(default=None,exclude_if=lambda v:v is None)
    end: MachiningSize | None = Field(default=None,exclude_if=lambda v:v is None)
    niche: str | None = Field(default=None,pattern=r'^(top|shelf-[a-z0-9-]{1,59}|mezz-shelf-[0-9]+-[0-9]+)$',max_length=65,exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def depth_anchor(self):
        if self.anchor!='center' and self.offset is None:
            raise ValueError('Укажите расстояние до ближнего края паза подсветки.')
        return self

class PanelCut(StrictModel):
    lightSystem: LightSystem | None = Field(default=None,exclude_if=lambda v:v is None)
    kind: Literal['groove','rabbet','miter']
    edge: Literal['x0','x1','y0','y1']
    face: Literal[0,1]
    width: MachiningSize | None = Field(default=None,exclude_if=lambda v:v is None)
    depth: MachiningSize | None = Field(default=None,exclude_if=lambda v:v is None)
    offset: MachiningSize | None = Field(default=None,exclude_if=lambda v:v is None)
    land: MachiningSize | None = Field(default=None,exclude_if=lambda v:v is None)
    start: MachiningSize | None = Field(default=None,exclude_if=lambda v:v is None)
    end: MachiningSize | None = Field(default=None,exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def section(self):
        if self.lightSystem:
            model=LIGHTING[self.lightSystem]
            if self.kind!='groove' or self.edge not in ('x0','x1') or self.width!=model['groove_width_mm'] or self.depth!=model['groove_depth_mm']:
                raise ValueError('Посадка подсветки должна соответствовать выбранной модели.')
        if self.kind=='miter':
            if self.land is None or any(v is not None for v in (self.width,self.depth,self.offset)):
                raise ValueError('Проверьте остаток у края запила.')
        elif not self.width or not self.depth or self.land is not None or self.kind=='rabbet' and self.offset:
            raise ValueError('Проверьте ширину, глубину и отступ выборки.')
        return self

    def check_board(self,width,length,thickness):
        across,span=(width,length) if self.edge.startswith('x') else (length,width)
        if (self.start or 0)+(self.end or 0)>=span:
            raise ValueError('Обработка выходит за длину торца.')
        if self.kind=='miter':
            if self.land>=thickness or thickness-self.land>=across:
                raise ValueError('Запил выходит за сечение детали.')
        elif self.depth>=thickness or (self.offset or 0)+self.width>=across:
            raise ValueError('Выборка выходит за сечение детали.')

class RearGrid(StrictModel):
    x: list[MachiningSize] = Field(max_length=5)
    y: list[MachiningSize] = Field(max_length=5)


class RearSeat(StrictModel):
    width: float=Field(ge=3,lt=1200,multiple_of=.5,strict=True,allow_inf_nan=False)
    depth: float=Field(gt=1,lt=40,multiple_of=.5,strict=True,allow_inf_nan=False)
    offset: float | None=Field(default=None,ge=0,lt=1200,multiple_of=.5,strict=True,allow_inf_nan=False,exclude_if=lambda v:v is None)

class RearMount(StrictModel):
    edges: dict[Literal['left','right','top','bottom'],RearSeat] | None=Field(default=None,min_length=1,max_length=4,exclude_if=lambda v:v is None)
    kind: Literal['groove','rabbet']
    layout: Literal['sides','perimeter','left','right','both'] | None=Field(default=None,exclude_if=lambda v:v is None)
    width: float=Field(ge=3,lt=1200,multiple_of=.5,strict=True,allow_inf_nan=False)
    depth: float=Field(gt=1,lt=40,multiple_of=.5,strict=True,allow_inf_nan=False)
    offset: float | None=Field(default=None,ge=0,lt=1200,multiple_of=.5,strict=True,allow_inf_nan=False,exclude_if=lambda v:v is None)

    @property
    def board_trim(self):
        return (self.offset or 0)+self.width if self.layout in ('sides','left','right','both') else 0

PanelCutList=Annotated[list[PanelCut],Field(min_length=1,max_length=32)]


OpeningSegment = Annotated[str,Field(pattern=r'^(?:X[01](?:Y[01])?|Y[01]|loop|slope|round|[PA](?:[1-9]|1\d|2[0-4]))$')]
OpeningTape = Annotated[float, Field(strict=True, ge=0, le=3, allow_inf_nan=False)]


def _validate_contour(points,w,h):
    n=len(points)
    if any(min(p[i] for p in points)!=0 or abs(max(p[i] for p in points)-extent)>.00001 for i,extent in enumerate((w,h))):
        raise ValueError('Габарит не совпадает с координатами вершин.')
    def turn(a,b,c):
        u=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
        return (u>0)-(u<0)
    for i,a in enumerate(points):
        b=points[(i+1)%n]
        if not turn(a,b,points[(i+2)%n]):
            raise ValueError('Вырез содержит повтор или прямую вместо угла.')
        for j in range(i+2,n):
            if i==0 and j==n-1:
                continue
            c,d=points[j],points[(j+1)%n]
            if (all(max(min(a[k],b[k]),min(c[k],d[k]))<=min(max(a[k],b[k]),max(c[k],d[k])) for k in (0,1))
                    and turn(a,b,c)*turn(a,b,d)<=0 and turn(c,d,a)*turn(c,d,b)<=0):
                raise ValueError('Контур выреза пересекает сам себя.')


def _rounded_contour_lengths(points, radius):
    """Lengths of the tangent spans and internal arcs in the original vertex order."""
    from math import atan2, hypot, tan
    n = len(points)
    area = sum(x*points[(i+1)%n][1]-y*points[(i+1)%n][0] for i,(x,y) in enumerate(points))
    turns, setbacks, edges = [], [], []
    for i,(x,y) in enumerate(points):
        a,b = points[i-1]
        c,d = points[(i+1)%n]
        length, span = hypot(x-a,y-b), hypot(c-x,d-y)
        u,v = (x-a)/length,(y-b)/length
        p,q = (c-x)/span,(d-y)/span
        angle = atan2(u*q-v*p,u*p+v*q)
        turn = abs(angle) if angle*area>0 else 0
        turns.append(turn)
        setbacks.append(radius*tan(turn/2))
        edges.append((x,y,p,q,span))
    spans = {}
    for i,(x,y,_,_,span) in enumerate(edges):
        straight = span-setbacks[i]-setbacks[(i+1)%n]
        if straight < -1e-8:
            raise ValueError('Уменьшите радиус. Дуги соседних вершин пересекаются.')
        if straight>1e-8:
            spans[f'P{i+1}'] = straight
        if not turns[i]:
            continue
        for j,(a,b,p,q,length) in enumerate(edges):
            if i in (j,(j+1)%n):
                continue
            t = max(0,min(length,(x-a)*p+(y-b)*q))
            if hypot(x-a-t*p,y-b-t*q)<setbacks[i]-1e-8:
                raise ValueError('Уменьшите радиус. Дуга слишком близко к другому участку контура.')
        spans[f'A{i+1}'] = turns[i]*radius
    return spans


class PanelOpening(StrictModel):
    kind: Literal['rect', 'circle', 'oval', 'corner', 'notch', 'slope','round','polygon']
    cutterDiameter: MachiningSize | None = Field(default=None,exclude_if=lambda v:v is None)
    vertices: list[Annotated[list[MachiningSize],Field(min_length=2,max_length=2)]] | None = Field(
        default=None,min_length=3,max_length=24,exclude_if=lambda v:v is None)
    x: MachiningSize
    y: MachiningSize
    w: MachiningSize
    h: MachiningSize
    fromX: bool = Field(strict=True)
    fromY: bool = Field(strict=True)
    r: MachiningSize = Field(default=0, exclude_if=lambda v:v == 0)
    # Missing means unspecified. Zero explicitly leaves this segment unbanded.
    bands: dict[OpeningSegment,OpeningTape] | None = Field(default=None,min_length=1,max_length=48,
                                                        exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def profile(self):
        if (not self.w or not self.h or self.kind in ('circle','round') and self.w != self.h or
                self.r and self.kind!='polygon' and (self.kind not in ('rect','corner','notch') or self.r > min(self.w/(2 if self.x else 1), self.h/(2 if self.y else 1))) or
                (self.kind=='polygon')!=(self.vertices is not None) or
                (self.x==0)+(self.y==0) != {'corner':2,'slope':2,'round':2,'notch':1}.get(self.kind,0)):
            raise ValueError('Проверьте форму, радиус и отступы выреза.')
        if self.cutterDiameter is not None and not 0<self.cutterDiameter<=self.r*2:
            raise ValueError('Диаметр фрезы должен быть положительным и не больше двойного радиуса угла.')
        if self.vertices:
            _validate_contour(self.vertices,self.w,self.h)
            if self.r:
                _rounded_contour_lengths(self.vertices,self.r)
        if self.bands:
            available={'loop'} if self.kind in ('circle','oval') else self.segment_lengths().keys()
            if self.bands.keys()-available:
                raise ValueError('Кромка назначена отсутствующему участку контура выреза.')
            if any(mm not in (0,.4,.8,1,2,3) for mm in self.bands.values()):
                raise ValueError('Для выреза выберите ПВХ 0,4, 0,8, 1, 2 или 3 мм либо оставьте участок без кромки.')
        return self

    def segment_lengths(self):
        """Nominal lengths in millimetres. Use the actual curves, not render tessellation."""
        from math import cos, hypot, pi, sin
        if self.kind=='slope':
            return {'slope':hypot(self.w,self.h)}
        if self.kind=='round':
            return {'round':pi*self.w/2}
        if self.kind=='polygon':
            if self.r:
                return _rounded_contour_lengths(self.vertices,self.r)
            return {f'P{i+1}':hypot(a[0]-b[0],a[1]-b[1])
                    for i,(a,b) in enumerate(zip(self.vertices,self.vertices[1:]+self.vertices[:1]))}
        if self.kind=='circle':
            return {'loop':pi*self.w}
        if self.kind=='oval':
            # Midpoint quadrature over a quarter of the ellipse, reflected four times.
            step=pi/512
            return {'loop':2*step*sum(hypot(self.w*sin((i+.5)*step),self.h*cos((i+.5)*step)) for i in range(256))}
        spans={}
        for axis,offset,flip,span,other in (('X',self.x,self.fromX,self.h,self.y),('Y',self.y,self.fromY,self.w,self.x)):
            straight=span-(2 if other else 1)*self.r
            for end in (0,1):
                if (offset>0 or end!=int(flip)) and straight>1e-8:
                    spans[f'{axis}{end}']=straight
        if self.r:
            spans.update({f'X{i}Y{j}':pi*self.r/2 for i in (0,1) for j in (0,1)
                          if (self.x or i!=int(self.fromX)) and (self.y or j!=int(self.fromY))})
        return spans

    def bounds(self, width, length):
        if (self.w > width or self.h > length or self.w == width and self.h == length
                if self.kind == 'slope' else self.x+self.w >= width or self.y+self.h >= length):
            raise ValueError('Сквозной вырез выходит за деталь.')
        x = width-self.x-self.w if self.fromX else self.x
        y = length-self.y-self.h if self.fromY else self.y
        return x, y, x+self.w, y+self.h


PanelOpenings = Annotated[list[PanelOpening], Field(min_length=1, max_length=16)]
PanelCutKey=Annotated[str,Field(pattern=r'^[a-z][a-z0-9-]{0,64}$')]
class TrimFastener(StrictModel):
    kind: Literal['confirmat','bracket','dowel','cam_dowel','screw','manual']
    count: int | None = Field(default=None,ge=1,le=100,strict=True,exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def check_count(self):
        if self.kind=='manual' and self.count is not None:
            raise ValueError('Укажите вид крепежа для количества.')
        return self


class LowerTrim(StrictModel):
    height: int = Field(ge=40,le=1200,strict=True)
    gap: int | None = Field(default=None,ge=0,le=1200,strict=True,exclude_if=lambda v:v is None)
    gapLeft: int | None = Field(default=None,ge=0,le=2400,strict=True,exclude_if=lambda v:v is None)
    gapRight: int | None = Field(default=None,ge=0,le=2400,strict=True,exclude_if=lambda v:v is None)
    projection: int | None = Field(default=None,ge=0,le=300,strict=True,exclude_if=lambda v:v is None)
    finish: Literal['body'] | None = Field(default=None,exclude_if=lambda v:v is None)
    edge: Literal['none','front'] | None = Field(default=None,exclude_if=lambda v:v is None)
    fixing: TrimFastener | None = Field(default=None,exclude_if=lambda v:v is None)


class SurroundSide(StrictModel):
    kind: Literal['filler','end']
    lap: Literal['return'] | None = Field(default=None,exclude_if=lambda v:v is None)
    faceFinish: Literal['body'] | None = Field(default=None,exclude_if=lambda v:v is None)
    returnFinish: Literal['front'] | None = Field(default=None,exclude_if=lambda v:v is None)
    fixing: TrimFastener | None = Field(default=None,exclude_if=lambda v:v is None)
    faceOffset: int | None = Field(default=None, ge=-300, le=300, strict=True, exclude_if=lambda v:v is None)
    returnDepth: int | None = Field(default=None, ge=40, le=1182, strict=True, exclude_if=lambda v:v is None)
    width: int | None = Field(default=None, ge=40, le=1200, strict=True, exclude_if=lambda v:v is None)
    depth: int | None = Field(default=None, ge=40, le=1200, strict=True, exclude_if=lambda v:v is None)
    projection: int | None = Field(default=None, ge=0, le=300, strict=True, exclude_if=lambda v:v is None)
    heightMode: Literal['custom','body','full','assembly']
    start: Literal['floor','plinth','plinthEdge','facade','custom'] | None = Field(default=None, exclude_if=lambda v:v is None)
    split: Literal['auto','joint','equal'] | None = Field(default=None, exclude_if=lambda v:v is None)
    height: StrictMillimetres | None = Field(default=None, ge=100, le=5000, allow_inf_nan=False, exclude_if=lambda v:v is None)
    bottom: StrictMillimetres = Field(ge=0, le=4900, allow_inf_nan=False)

    @model_validator(mode='after')
    def fit(self):
        if self.kind=='end' and (self.faceOffset is not None or self.returnDepth is not None):
            raise ValueError('Глубина возврата и отступ лица относятся к Г-образной планке.')
        if self.kind=='end' and (self.lap or self.faceFinish or self.returnFinish or self.fixing):
            raise ValueError('Выбор соединения и крепежа относится к Г-образной планке.')
        if self.lap and (not self.width or self.width<58):
            raise ValueError('Для лицевой планки встык к возврату оставьте не менее 58 мм.')
        if self.kind=='end' and (self.depth is None or self.projection is None or self.width is not None):
            raise ValueError('Задайте глубину и выступ торцевой стойки от боковины.')
        if self.kind=='filler' and (self.width is None or self.depth is not None or self.projection is not None):
            raise ValueError('Задайте ширину лица Г-образной фальшпланки.')
        if (self.heightMode=='custom') != (self.height is not None):
            raise ValueError('Задайте высоту боковой детали или привяжите её к крыше.')
        if not self.split and (type(self.bottom) is not int or self.height is not None and type(self.height) is not int):
            raise ValueError('Для боковой детали без деления задайте целые размеры.')
        if any(abs(v-round(v,3))>1e-8 for v in (self.bottom,self.height or 0)):
            raise ValueError('Низ и высоту боковой детали задавайте с точностью до 0,001 мм.')
        if self.height is not None and self.height>3000 and not self.split:
            raise ValueError('Для боковой детали длиннее 3000 мм выберите деление.')
        return self

class LiftMass(StrictModel):
    """Mass of one finished leaf, with measured components counted once."""
    density: int | None = Field(default=None, ge=1, le=5000, strict=True, exclude_if=lambda v:v is None)
    panelG: int | None = Field(default=None, ge=0, le=22000, strict=True, exclude_if=lambda v:v is None)
    glassG: int = Field(ge=0, le=22000, strict=True)
    profileG: int = Field(ge=0, le=22000, strict=True)
    handleG: int = Field(ge=0, le=22000, strict=True)
    extraG: int = Field(ge=0, le=22000, strict=True)

    @model_validator(mode='after')
    def single_source(self):
        if (self.density is None) == (self.panelG is None):
            raise ValueError('Укажите плотность полотна или его массу.')
        return self


class UpperRod(WardrobeRod):
    section: int = Field(ge=0,le=6,strict=True)

    @model_validator(mode='after')
    def upper_room(self):
        if any(value is not None for value in (self.nested,self.bridge,self.column,self.opening,
                                               self.floorMm,self.roofMm,self.frontMm)):
            raise ValueError('Штангу антресоли привяжите к выбранному проёму между полками.')
        return self


class SurroundUpper(StrictModel):
    rods: list[UpperRod] | None = Field(default=None,min_length=1,max_length=32,exclude_if=lambda v:v is None)
    sharedFront: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    height: int = Field(ge=150, le=1500, strict=True)
    heightLock: Literal['body','upper'] | None = Field(default=None,exclude_if=lambda v:v is None)
    sharedSides: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    openFront: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    bodyDepth: int | None = Field(default=None,ge=100,le=1200,strict=True,exclude_if=lambda v:v is None)
    followDividers: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    postOffsets: list[Annotated[int,Field(ge=1,le=2400,strict=True)]] | None = Field(default=None,min_length=1,max_length=3,exclude_if=lambda v:v is None)
    shelfCounts: list[Annotated[int,Field(ge=0,le=8,strict=True)]] | None = Field(default=None,min_length=1,max_length=7,exclude_if=lambda v:v is None)
    shelfHeights: dict[Annotated[str, Field(pattern=r'^[0-6]$')], Annotated[list[Annotated[int, Field(ge=40, le=1406, strict=True)]], Field(min_length=1, max_length=8)]] | None = Field(default=None, min_length=1, max_length=7, exclude_if=lambda v:v is None)
    groove: RearMount | None = Field(default=None,exclude_if=lambda v:v is None)
    divider: bool
    leaves: Literal[1,2,3,4]
    spring: Literal['118034','115816','115818','115812','115813','115817'] | None = Field(default=None, exclude_if=lambda v:v is None)
    springSide: Literal['left','right','both'] | None = Field(default=None, exclude_if=lambda v:v is None)
    liftMass: LiftMass | None = Field(default=None, exclude_if=lambda v:v is None)
    liftAngle: int | None = Field(default=None, ge=1, le=90, strict=True, exclude_if=lambda v:v is None)
    massKg: float | None = Field(default=None,ge=0.1,le=22,allow_inf_nan=False,exclude_if=lambda v:v is None)
    side: Literal['left','right']
    opening: Literal['swing','lift']
    projection: int | None = Field(default=None,ge=0,le=300,strict=True,exclude_if=lambda v:v is None)
    plate: Literal['175H3100','173H7100'] | None = Field(default=None,exclude_if=lambda v:v is None)
    frame: Literal['Z1'] | None = Field(default=None,exclude_if=lambda v:v is None)
    push: DoorPushSetting | None = Field(default=None,exclude_if=lambda v:v is None)
    handle: FacadeHandle | None = Field(default=None,exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def matching_hinges(self):
        for key, levels in (self.shelfHeights or {}).items():
            idx = int(key)
            if (not self.shelfCounts or idx >= len(self.shelfCounts) or len(levels) != self.shelfCounts[idx]
                    or any(b - a < 58 for a, b in zip(levels, levels[1:])) or levels[-1] + 58 > self.height - 36):
                raise ValueError('В антресоли оставьте не меньше 40 мм в свету между полками, крышей и дном.')
        if self.followDividers and self.postOffsets:
            raise ValueError('Задайте собственные стойки или привязку к нижнему шкафу.')
        if self.sharedSides and (self.bodyDepth is not None or self.groove or self.projection is not None):
            raise ValueError('Общие боковины требуют одинаковой глубины и обработки задней стенки.')
        if self.groove and (self.groove.kind!='groove' or self.groove.layout not in ('sides','perimeter')
                            or self.groove.offset is None or self.groove.depth >= 18):
            raise ValueError('Проверьте паз антресоли.')
        if bool(self.handle)==bool(self.push) or self.handle and (
            self.frame or self.opening!='swing' or self.handle.edge!='bottom'
            or DOOR_HARDWARE[self.handle.article].get('mount')!='surface'):
            raise ValueError('Выберите открывание антресоли или накладную ручку на распашной створке.')
        if self.leaves>2 and self.frame:
            raise ValueError('Для антресоли с рамками Z1 выберите одну или две створки.')
        if self.liftMass and self.massKg is not None:
            raise ValueError('Выберите один способ расчёта массы створки.')
        if (self.spring or self.massKg or self.springSide or self.liftMass or self.liftAngle) and self.opening!='lift':
            raise ValueError('Газлифт относится к подъёмному фасаду.')
        if self.plate and not self.frame:
            raise ValueError('Ответная планка Blum антресоли требует рамочного фасада.')
        if self.frame and self.opening!='swing':
            raise ValueError('Для петель рамки Z1 выберите распашную антресоль.')
        return self

class UprightSheet(StrictModel):
    length: float = Field(gt=20, le=20000, strict=True)
    width: float = Field(gt=20, le=20000, strict=True)
    grain: Literal['length','width','none']
    rotation: bool = Field(strict=True)


class StripSettings(StrictModel):
    finish: Literal['front'] | None = Field(default=None, exclude_if=lambda v:v is None)
    edge: Literal['none','front'] | None = Field(default=None, exclude_if=lambda v:v is None)
    fixing: TrimFastener | None = Field(default=None,exclude_if=lambda v:v is None)


class SurroundCap(StrictModel):
    height: int = Field(ge=16, le=1200, strict=True)
    panel: UUID | None = Field(default=None, exclude_if=lambda v:v is None)
    stock: Literal[16,18,25] | None = Field(default=None, exclude_if=lambda v:v is None)
    shape: Literal['flat','double','vertical','angle','strip'] | None = Field(default=None, exclude_if=lambda v:v is None)
    fixing: TrimFastener | None = Field(default=None,exclude_if=lambda v:v is None)
    depth: int | None = Field(default=None, ge=40, le=1200, strict=True, exclude_if=lambda v:v is None)
    inset: int | None = Field(default=None, ge=0, le=1200, strict=True, exclude_if=lambda v:v is None)
    gapLeft: int | None = Field(default=None, ge=0, le=2400, strict=True, exclude_if=lambda v:v is None)
    gapRight: int | None = Field(default=None, ge=0, le=2400, strict=True, exclude_if=lambda v:v is None)
    finish: Literal['front'] | None = Field(default=None, exclude_if=lambda v:v is None)
    edge: Literal['none','front'] | None = Field(default=None, exclude_if=lambda v:v is None)
    stripHeight: int | None = Field(default=None, ge=40, le=1200, strict=True, exclude_if=lambda v:v is None)
    stripSettings: StripSettings | None = Field(default=None,exclude_if=lambda v:v is None)
    stripInset: int | None = Field(default=None, ge=0, le=1200, strict=True, exclude_if=lambda v:v is None)
    seam: int | None = Field(default=None, ge=100, le=2900, strict=True, exclude_if=lambda v:v is None)
    length: int | None = Field(default=None, ge=100, le=3000, strict=True, exclude_if=lambda v:v is None)
    fit: Literal['over','body','visible'] | None = Field(default=None, exclude_if=lambda v:v is None)
    sheets: dict[Literal['left','right'], UprightSheet] | None = Field(default=None, exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def ceiling_parts(self):
        if bool(self.panel)!=bool(self.stock) or self.panel and (self.finish or self.shape in (None,'strip') or self.shape=='double' and self.stock!=18):
            raise ValueError('Выберите отдельный материал закладной с подходящей толщиной.')
        if self.stripSettings is not None and not self.stripHeight:
            raise ValueError('Укажите высоту верхней планки для её настроек.')
        if not self.shape:
            if self.height < 40 or any(v is not None for v in (self.depth,self.inset,self.gapLeft,self.gapRight,
                    self.finish,self.edge,self.stripHeight,self.stripInset,self.seam,self.fixing)):
                raise ValueError('Проверьте параметры потолочной закладной.')
            return self
        if self.fit not in ('body','over') or self.length is not None or self.sheets:
            raise ValueError('Проверьте примыкание планок.')
        if self.shape=='strip' and (self.stripHeight is not None or self.stripInset is not None or self.seam is not None
                                    or self.gapLeft or self.gapRight):
            raise ValueError('Верхняя фальшпланка идёт между боковыми планками или поверх них.')
        if self.shape in ('vertical','strip') and self.depth is not None or self.shape not in ('vertical','strip') and not self.depth:
            raise ValueError('Проверьте глубину закладной.')
        if self.shape=='angle' and self.depth < 40+(self.stock or 18):
            raise ValueError('Оставьте не менее 40 мм на горизонтальную планку.')
        flat_height = {'flat':self.stock or 18,'double':36}.get(self.shape)
        if flat_height and self.height!=max(flat_height,self.stripHeight or 0) or not flat_height and self.height<40:
            raise ValueError('Проверьте высоту закладной.')
        if self.stripHeight:
            inset, offset, depth = self.inset or 0,self.stripInset or 0,self.depth or self.stock or 18
            if self.stripHeight>self.height or inset < offset+18 and offset < inset+depth:
                raise ValueError('Верхняя фальшпланка пересекает закладную или выше шкафа.')
        elif self.stripInset is not None:
            raise ValueError('Отступ относится к верхней фальшпланке.')
        return self

class WardrobeSurround(StrictModel):
    lower: LowerTrim | None = Field(default=None, exclude_if=lambda v:v is None)
    left: SurroundSide | None = Field(default=None, exclude_if=lambda v:v is None)
    right: SurroundSide | None = Field(default=None, exclude_if=lambda v:v is None)
    upper: SurroundUpper | None = Field(default=None, exclude_if=lambda v:v is None)
    cap: SurroundCap | None = Field(default=None, exclude_if=lambda v:v is None)

class DuctOpenings(StrictModel):
    gaps: list[Annotated[int,Field(strict=True,ge=100,le=5000)] | None] = Field(min_length=2,max_length=5)
    locks: list[Annotated[int,Field(strict=True,ge=0,le=4)]] = Field(max_length=5)


ShieldMount = Literal['magnet2','magnet4','magnet6','cam']
ShieldKey = Annotated[str, Field(pattern=r'^vent-(?:mezz-)?(?:face[0-4]|screen)$')]


class DuctFixing(StrictModel):
    shieldMount: ShieldMount | None = Field(default=None, exclude_if=lambda v:v is None)
    shieldOverrides: dict[ShieldKey, ShieldMount] | None = Field(default=None, max_length=12, exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def require_mount(self):
        if self.shieldOverrides and not self.shieldMount:
            raise ValueError('Выберите основное крепление щитов.')
        return self


class KitchenHood(DuctFixing):
    construction: Literal['split','through'] | None = Field(default=None,exclude_if=lambda v:v is None)
    independent: bool | None = Field(default=None,strict=True,exclude_if=lambda v:v is None)
    openings: dict[Literal['left','right','above'],DuctOpenings] | None = Field(default=None,exclude_if=lambda v:v is None)
    deviceDepth: int | None = Field(default=None,strict=True,ge=100,le=1200,exclude_if=lambda v:v is None)
    kind: Literal['builtIn','telescopic','custom']
    bay: int = Field(strict=True,ge=300,le=1200)
    align: Literal['left','center','right','custom']
    offset: int = Field(strict=True,ge=0,le=1200)
    rise: int = Field(strict=True,ge=120,le=2200)
    diameter: int = Field(strict=True,ge=80,le=315)
    channel: int = Field(strict=True,ge=90,le=1200)
    coverDepth: int = Field(strict=True,ge=100,le=1200)
    levels: int = Field(strict=True,ge=0,le=4)
    fullShelves: bool = Field(strict=True)
    symmetric: bool = Field(strict=True)


class DuctSegment(StrictModel):
    tier: Literal['body','mezz']
    entry: Literal['hood','bottom','left','right']
    exit: Literal['top','left','right','back']
    cover: Literal['box','horizon']
    diameter: int = Field(strict=True,ge=80,le=315)
    channel: int = Field(strict=True,ge=90,le=1200)
    coverDepth: float = Field(ge=100,le=1200)
    x: float = Field(ge=0,le=1200)
    y: float = Field(ge=0,le=3000)
    z: float = Field(ge=0,le=1200)
    outlet: float | None = Field(default=None,ge=0,le=1200,exclude_if=lambda v:v is None)


class KitchenVent(DuctFixing):
    insertMount: bool | None = Field(default=None,strict=True,exclude_if=lambda v:v is None)
    owner: str = Field(min_length=1,max_length=80)
    target: str = Field(max_length=80)
    cover: Literal['box','horizon']
    height: int = Field(strict=True,ge=0,le=5000)
    runs: list[DuctSegment] = Field(min_length=1,max_length=2)


class DryerOpenings(StrictModel):
    gaps: list[Annotated[int,Field(strict=True,ge=60,le=3000)] | None] = Field(min_length=2,max_length=6)
    locks: list[Annotated[int,Field(strict=True,ge=0,le=5)]] = Field(max_length=6)


class KitchenDryer(StrictModel):
    openings: DryerOpenings | None = Field(default=None,exclude_if=lambda v:v is None)
    lift: int | None=Field(default=None,ge=0,le=2400,strict=True,exclude_if=lambda v:v is None)
    setback: int | None=Field(default=None,ge=0,le=1200,strict=True,exclude_if=lambda v:v is None)
    fixings: list[KitchenShelfFixing] | None=Field(default=None,min_length=1,max_length=5,exclude_if=lambda v:v is None)
    side: Literal['left','right'] | None=Field(default=None,exclude_if=lambda v:v is None)
    full: bool | None=Field(default=None,strict=True,exclude_if=lambda v:v is None)
    count: int | None=Field(default=None,strict=True,ge=1,le=5,exclude_if=lambda v:v is None)
    article: str
    gap: int=Field(ge=200,le=3000,strict=True)


class SinkDrawer(StrictModel):
    model: Literal['strip','c','m','tbc16','tbc18','tbct','tbd16','tbd18','tbdt']
    finish: Literal['grey','white','black','silver']
    guide: int = Field(ge=0,le=550,strict=True)
    bowl: int = Field(ge=1,le=2000,strict=True)
    pipesWidth: int = Field(ge=1,le=1200,strict=True)
    pipesDepth: int = Field(ge=1,le=1200,strict=True)
    offset: int = Field(ge=-600,le=600,strict=True)
    gap: int = Field(ge=1,le=100,strict=True)
    left: int = Field(ge=0,le=155,strict=True)
    right: int = Field(ge=0,le=155,strict=True)
    measured: bool = Field(strict=True)


class KitchenBasket(StrictModel):
    article: str=Field(pattern=r'^[0-9]{5,6}$')
    variant: str | None=Field(default=None,max_length=20,exclude_if=lambda v:v is None)
    sinkDrop: int | None=Field(default=None,ge=1,le=3000,strict=True,exclude_if=lambda v:v is None)
    count: int=Field(ge=1,le=3,strict=True)
    pull: str | None=Field(default=None,exclude_if=lambda v:v is None)


class KitchenMaterials(StrictModel):
    body: UUID
    front: UUID
    drawer: UUID | None = Field(default=None,exclude_if=lambda v:v is None)
    parts: dict[Annotated[str,Field(pattern=(
        r'^(left|right|back|bottom|top|plinth|rail-(front|rear|rear-lower)|'
        r'door-((upper|lower)-)?(left|right)|shelf-0-[0-9]|drawer-0-[0-2]-(face|bottom|front|rear|side-left|side-right)|'
        r'corner-(blind|filler|return|insert-(top|bottom)|batten-lower|batten-upper|strip-(inner|end|edge-body|edge-end|edge-face))|oven-(support|fixed|batten)|micro-support|appliance-cap|appliance-back-(upper|lower)|appliance-insert|'
        r'sink-(base|bridge|(left|right)-(bottom|rear))|dishwasher-face|fridge-(lower|upper)|basket-face-[0-2]|tall-cargo-face)$'
    ))],UUID] = Field(default_factory=dict,max_length=64)


class DresserBay(StrictModel):
    kind: Literal['drawers','shelves','mixed','open','media']
    drawers: int | None = Field(default=None,ge=1,le=24,strict=True,exclude_if=lambda v:v is None)
    shelves: int | None = Field(default=None,ge=0,le=10,strict=True,exclude_if=lambda v:v is None)
    swing: Literal['auto','left','right','pair'] | None = Field(default=None,exclude_if=lambda v:v is None)
    shelfGaps: list[Annotated[int,Field(ge=60,le=2900)] | None] | None = Field(default=None,max_length=10,exclude_if=lambda v:v is None)
    clearHeight: int | None = Field(default=None,ge=60,le=2900,strict=True,exclude_if=lambda v:v is None)
    heights: list[Annotated[StrictMillimetres,Field(ge=100,le=3000,multiple_of=.5)] | None] | None = Field(default=None,max_length=24,exclude_if=lambda v:v is None)
    gap: float | None = Field(default=None,ge=0,le=100,exclude_if=lambda v:v is None)
    fixing: Literal['board/95388','board/confirmat','board/cam_dowel'] | None = Field(default=None,exclude_if=lambda v:v is None)
    partitionFixing: Literal['confirmat','cam_dowel'] | None = Field(default=None,exclude_if=lambda v:v is None)
    rail: Literal['ball','soft','push'] | None = Field(default=None,exclude_if=lambda v:v is None)
    drawerSystem: str | None = Field(default=None,max_length=32,exclude_if=lambda v:v is None)
    drawerPull: str | None = Field(default=None,pattern=r'^\d{5,6}$',exclude_if=lambda v:v is None)
    doorPull: str | None = Field(default=None,pattern=r'^\d{5,6}$',exclude_if=lambda v:v is None)
    cable: Literal['left','center','right'] | None = Field(default=None,exclude_if=lambda v:v is None)

class DresserLayout(StrictModel):
    installation: Literal['floor','wall']
    bays: list[DresserBay] = Field(min_length=1,max_length=4)
    topOverhang: int | None = Field(default=None,ge=1,le=200,strict=True,exclude_if=lambda v:v is None)


class DeskPedestal(StrictModel):
    width: int = Field(ge=200,le=1164,strict=True)
    heights: list[Annotated[int,Field(ge=100,le=800,strict=True)] | None] = Field(min_length=1,max_length=6)

    def fitted_heights(self, height, top_thickness=18):
        automatic = self.heights.count(None)
        remaining = height - top_thickness - 118 - 3*len(self.heights) - sum(h or 0 for h in self.heights)
        if remaining < automatic*100:
            raise ValueError('Фасады не помещаются под столешницей.')
        if not automatic:
            return self.heights
        common,extra = divmod(remaining,automatic)
        sizes = iter([common+int(i<extra) for i in range(automatic)])
        return [next(sizes) if h is None else h for h in self.heights]


class DeskHutch(StrictModel):
    width: int = Field(ge=300,le=800,strict=True)
    height: int = Field(ge=200,le=400,strict=True)
    depth: int = Field(ge=280,le=450,strict=True)
    handle: FacadeHandle | None = Field(default=None,exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def handle_fits(self):
        if self.handle:
            self.handle.check_size(self.width-3, self.height-21)
        return self


WORKSHOP_KITCHEN = {'base-corner','wall-corner','base-oven','base-dishwasher','base-drawer-unit','tall-appliance','tall-storage','tall-open','tall-vitrine','tall-fridge','tall-cargo'}
TALL_CARGO_KITS = json.loads((ASSETS/'tall-cargo-kits.json').read_text())

class KitchenTallAlignment(StrictModel):
    top: str | None = Field(default=None,min_length=1,max_length=128,exclude_if=lambda v:v is None)
    front: str | None = Field(default=None,min_length=1,max_length=128,exclude_if=lambda v:v is None)


class PenalAlignment(StrictModel):
    lower: str | None = Field(default=None,min_length=1,max_length=128,exclude_if=lambda v:v is None)
    upper: str | None = Field(default=None,min_length=1,max_length=128,exclude_if=lambda v:v is None)
    index: int | None = Field(default=None,ge=0,le=24,strict=True,exclude_if=lambda v:v is None)
    lowerFaces: list[tuple[float,float]] | None = Field(default=None,min_length=1,max_length=2,exclude_if=lambda v:v is None)
    upperTop: float | None = Field(default=None,ge=200,le=3000,exclude_if=lambda v:v is None)

class ApplianceMount(StrictModel):
    model: str = Field(max_length=80,pattern=r'^[^\x00-\x1f]*$')
    width: int = Field(strict=True,ge=300,le=1164)
    depth: int = Field(strict=True,ge=100,le=1200)
    oven: int | None = Field(default=None,strict=True,ge=300,le=1000,exclude_if=lambda v:v is None)
    microHand: Literal['left','right','down'] | None = Field(default=None,exclude_if=lambda v:v is None)
    micro: int | None = Field(default=None,strict=True,ge=200,le=800,exclude_if=lambda v:v is None)
    fridge: int | None = Field(default=None,strict=True,ge=764,le=2364,exclude_if=lambda v:v is None)
    hand: Literal['left','right'] | None = Field(default=None,exclude_if=lambda v:v is None)


class KitchenWorkshop(StrictModel):
    mount: ApplianceMount | None = Field(default=None,exclude_if=lambda v:v is None)
    ovenLayout: Literal['oven-top','drawer-top','closed-top'] | None = Field(default=None, exclude_if=lambda v:v is None)
    alignment: PenalAlignment | None = Field(default=None,exclude_if=lambda v:v is None)
    cargoMode: Literal['center','shelf','upper'] | None = Field(default=None,exclude_if=lambda v:v is None)
    cargoFloor: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    cargoAuto: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    cargoAlign: str | None = Field(default=None,min_length=1,max_length=128,exclude_if=lambda v:v is None)
    cargoReference: str | None = Field(default=None,min_length=1,max_length=128,exclude_if=lambda v:v is None)
    cargo: Literal['114070','114071','115608','115609'] | None = Field(default=None,exclude_if=lambda v:v is None)
    wallReference: str | None=Field(default=None,min_length=1,max_length=128,exclude_if=lambda v:v is None)
    returnReference: str | None=Field(default=None,min_length=1,max_length=128,exclude_if=lambda v:v is None)
    returnDepth: int | None = Field(default=None,ge=138,le=1200,strict=True,exclude_if=lambda v:v is None)
    returnProjection: float | None = Field(default=None,ge=0,le=100,strict=True,exclude_if=lambda v:v is None)
    magicCorner: Literal['114073','112515'] | None = Field(default=None,exclude_if=lambda v:v is None)
    cornerLayout: Literal['auto','profile','handles'] | None = Field(default=None,exclude_if=lambda v:v is None)
    blindMode: Literal['auto','manual'] | None = Field(default=None,exclude_if=lambda v:v is None)
    cornerFinish: Literal['edge','applied','vmud'] | None = Field(default=None,exclude_if=lambda v:v is None)
    edgeDepth: int | None = Field(default=None,strict=True,ge=1,le=1200,exclude_if=lambda v:v is None)
    blind: float | None = Field(default=None,ge=150,le=900,multiple_of=0.5,strict=True,exclude_if=lambda v:v is None)
    drawers: int | None = Field(default=None,ge=0,le=3,strict=True,exclude_if=lambda v:v is None)
    microwave: bool | None = Field(default=None,exclude_if=lambda v:v is None)
    upperVitrine: bool | None = Field(default=None,strict=True,exclude_if=lambda v:v is None)
    upperBack: Literal['auto','board','hdf'] | None = Field(default=None,exclude_if=lambda v:v is None)
    lowerBack: bool | None = Field(default=None,strict=True,exclude_if=lambda v:v is None)
    sink: bool | None = Field(default=None,exclude_if=lambda v:v is None)
    ovenLevel: float | None = Field(default=None,ge=300,le=1050,strict=True,exclude_if=lambda v:v is None)
    split: int | None = Field(default=None,ge=400,le=2000,strict=True,exclude_if=lambda v:v is None)
    pull: str | None = Field(default=None,max_length=32,exclude_if=lambda v:v is None)

class KitchenCabinetOffsets(StrictModel):
    profile: float = Field(default=0.5,ge=0,le=200,multiple_of=0.5)
    surface: float = Field(default=20,ge=0,le=200,multiple_of=0.5)
    plinth: float = Field(default=50,ge=0,le=300,multiple_of=0.5)


class KitchenWorktop(StrictModel):
    offsets: KitchenCabinetOffsets | None = Field(default=None,exclude_if=lambda v:v is None)
    fixedRear: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    depth: int = Field(ge=200,le=1200,strict=True)
    thickness: int | None = Field(default=None,ge=12,le=100,strict=True,exclude_if=lambda v:v is None)
    rearGap: float = Field(ge=0,le=300,multiple_of=0.5,strict=True)

class InstalledProfile(StrictModel):
    feed: Literal['left','right'] | None = Field(default=None, exclude_if=lambda v:v is None)
    sku: Literal['KB 92','KB 96','KB 81','KB 82','TW 08','TW 09']
    color: Literal['A25','A26','A00','A16','A11','A18','A04','A21']
    side: Literal['left','right'] | None = Field(default=None, exclude_if=lambda v:v is None)
    compensator: Literal['A00','A26'] | None = Field(default=None, exclude_if=lambda v:v is None)
    light: bool = Field(default=False, strict=True, exclude_if=lambda v:not v)
    ends: list[Literal['plain','capInside','capOutside','cornerInside','cornerOutside']] | None = Field(
        default=None, min_length=2, max_length=2, exclude_if=lambda v:v is None)

    def check_fit(self, spec):
        from .modus_kitchen import CATALOG
        p = CATALOG[self.sku]
        lower, tall = p['group']=='lower', p['group']=='vertical'
        model = spec.kitchenModel or ''
        front = spec.front
        if (self.feed and not self.light or self.color not in p['colors'] or self.light and self.sku!='KB 96'
                or spec.kitchenKB or spec.kitchenPullMap or spec.kitchenPenalLowerHandle or spec.kitchenHandlePosition
                or front and (front.handles or any(h.push or h.modusHandle or h.modusFrame for h in (front.hinges or {}).values()))
                or bool(front and front.topProfile)!=lower or (self.side is not None)!=tall
                or self.ends and not lower or self.compensator and model!='tall-appliance'
                or lower and (not model.startswith('base-') or model=='base-vitrine')
                or tall and model not in ('tall-fridge','tall-appliance','tall-storage','tall-cargo')
                or p['group']=='tw' and (not front or model not in ('base-swing','wall-swing'))):
            raise ValueError('Проверьте модель, сторону, отделку и совместимость профиля Modus.')


class LowerKB(StrictModel):
    sku: Literal['KB 92','KB 96']
    color: Literal['A25','A00','A21','A16','A11','A18','A04']
    light: StrictBool = False
    feed: Literal['left','right'] | None = Field(default=None, exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def catalogue(self):
        from .modus_kitchen import CATALOG
        if self.color not in CATALOG[self.sku]['colors'] or self.light and self.sku!='KB 96' or self.feed and not self.light:
            raise ValueError('Проверьте отделку и подсветку профиля нижнего ряда.')
        return self


class TallKB(StrictModel):
    sku: Literal['KB 81','KB 82']
    color: Literal['A25','A00','A21','A16','A11','A18','A04']
    side: Literal['left','right']


class UpperKB(StrictModel):
    feed: Literal['left','right'] | None = Field(default=None, exclude_if=lambda v:v is None)
    sku: Literal['KB 93','KB 94','KB 97']
    mount: Literal['false','bottom']
    color: Literal['A25','A00','A16','A11','A18','A04','A21']
    light: bool = Field(default=False,strict=True)

    @model_validator(mode='after')
    def catalogue(self):
        if self.feed and not self.light or self.sku=='KB 97' and self.color in ('A16','A18') or self.sku=='KB 93' and self.light:
            raise ValueError('Проверьте отделку и канал подсветки профиля KB.')
        return self

    @property
    def setback(self):
        return {'KB 93':24.5,'KB 94':36.8,'KB 97':29.8}[self.sku] if self.mount=='bottom' else 0


class KitchenPullPosition(StrictModel):
    install: PullInstallation | None = Field(default=None, exclude_if=lambda v:v is None)
    floorHeight: float | None = Field(default=None,ge=0,le=8000,allow_inf_nan=False,exclude_if=lambda v:v is None)
    model_config = ConfigDict(serialize_by_alias=True)
    edge: Literal['free','top','bottom','left','right']
    from_: Literal['start','center','end'] = Field(alias='from')
    offset: float = Field(ge=0,le=2500,multiple_of=0.5)
    inset: float = Field(ge=0,le=2500,multiple_of=0.5)


class KitchenHandlePreset(KitchenPullPosition):
    article: str = Field(min_length=1,max_length=32)

    @model_validator(mode='after')
    def known_pull(self):
        installed_pull(self.article,self.install)
        if self.article!='none' and self.article not in DOOR_HARDWARE:
            raise ValueError('Выберите ручку из каталога.')
        return self


class ModusPanel(StrictModel):
    kind: Literal['wood', 'glass', 'mirror', 'board']
    mm: float | None = Field(default=None, ge=50, le=3000, allow_inf_nan=False, strict=True)


class AppliedRTS(StrictModel):
    sku: Literal['RTS 01', 'RTS 02']
    color: Literal['A00','A21','A26']
    side: Literal['left','right']
    height: int = Field(strict=True,ge=1,le=3000)
    offset: int = Field(strict=True,ge=1,le=3000)

    @model_validator(mode='after')
    def approved(self):
        if self.sku=='RTS 02' and self.color=='A00':
            raise ValueError('RTS 02 выпускается в A21 и A26.')
        return self


class ModusMS161(StrictModel):
    returns: dict[Literal['left','right','top','bottom'], Literal['strip','angle']] | None = Field(default=None,min_length=1,exclude_if=lambda v:v is None)
    pulls: list[AppliedRTS | None] | None = Field(default=None,min_length=2,max_length=5,exclude_if=lambda v:v is None)

    def setback(self, side):
        return {'angle':100,'strip':18,None:0}[(self.returns or {}).get(side)]

    # Keep both the original field names and the original JSON for older MS 161 projects.
    profile: Literal['110','120','128','130','140','145','150','155','160','161','162','163','164','165','165N'] | None = Field(default=None, exclude_if=lambda v:v is None)
    crossbar: Literal['210','238','213','215','215N'] | None = Field(default=None, exclude_if=lambda v:v is None)
    travel: list[tuple[Annotated[int,Field(strict=True,ge=0,le=5800)] | None,
                       Annotated[int,Field(strict=True,ge=0,le=5800)] | None]] | None = Field(default=None,min_length=2,max_length=5,exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def travel_count(self):
        if self.pulls and len(self.pulls)!=len(self.leaves):
            raise ValueError('Для каждой створки укажите ручку или её отсутствие.')
        if self.travel is not None and len(self.travel)!=len(self.leaves):
            raise ValueError('Для каждой двери требуется своя пара ограничений хода.')
        sku=self.profile or '161'
        wide=sku=='128'
        narrow=sku.startswith('16') and sku!='160'
        rails=('238',) if wide else ('210',) if not narrow else (
            ('215','215N') if sku in ('161','162') else ('215','213','215N'))
        if self.crossbar is not None and self.crossbar not in rails:
            raise ValueError(f'Поперечина не подходит для MS {sku}.')
        if any((p.kind=='board')!=wide for leaf in self.leaves for p in leaf):
            raise ValueError('Плита 18 мм применяется только с профилем MS 128.')
        if sku in ('128','165N') and self.closer!='off':
            raise ValueError(f'Для MS {sku} совместимость доводчика не подтверждена.')
        tones={'128':('A00',),'160':('A00',),'165':('A00','A21','A25'),'165N':('A00','A21','A25')}
        if (sku in tones and self.finish not in tones[sku] or
                sku in ('110','140','145','150','155') and self.finish not in ('A00','A25') or
                sku=='120' and self.finish in ('A18','A51') or sku=='130' and self.finish in ('A11','A18') or
                sku=='163' and self.finish=='A51'):
            raise ValueError(f'Проверьте отделку MS {sku}.')
        return self

    pattern: Literal['01', '10', '010', '101', '0110', '1001', '0101', '1010', '01010', '10101']
    finish: Literal['A25','A00','A06','A11','A16','A18','A19','A21','A29','A51','A59']
    seal: Literal['BK','CL']
    rollers: Literal['R3+','R4']
    closer: Literal['off','auto','D1','D2','D3','D4']
    leaves: list[Annotated[list[ModusPanel], Field(min_length=1, max_length=12)]] = Field(min_length=2, max_length=5)


class PullGroup(StrictModel):
    install: PullInstallation | None = Field(default=None, exclude_if=lambda v:v is None)
    article: str = Field(min_length=1,max_length=32)
    floorHeight: float | None = Field(default=None,ge=0,le=8000,allow_inf_nan=False,exclude_if=lambda v:v is None)
    manual: list[Annotated[str,Field(pattern=r'^(door-[a-z0-9-]+|drawer-[0-9]+-[0-9]+-face)$',max_length=48)]] = Field(default_factory=list,max_length=100)

    @model_validator(mode='after')
    def known(self):
        installed_pull(self.article,self.install)
        if self.article!='none' and self.article not in DOOR_HARDWARE:
            raise ValueError('Проверьте модель ручки в группе.')
        return self


class FacadeGaps(StrictModel):
    side: float = Field(ge=1,le=10,multiple_of=0.5,strict=True)
    top: float = Field(ge=1,le=10,multiple_of=0.5,strict=True)
    bottom: float = Field(ge=1,le=10,multiple_of=0.5,strict=True)
    between: int = Field(ge=2,le=12,strict=True)


KitchenGaps = dict[Literal['upper','lower','tall'], FacadeGaps]


class NichePanel(StrictModel):
    positionLocked: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    fixing: Literal['cam_dowel','confirmat','confirmat_dowel'] | None = Field(default=None,exclude_if=lambda v:v is None)
    id: str=Field(pattern=r'^[a-f0-9]{10}$')
    name: str=Field(min_length=1,max_length=70)
    section: int=Field(ge=0,le=3,strict=True)
    level: int=Field(ge=0,le=10,strict=True)
    column: int|None=Field(default=None,ge=0,le=32,strict=True,exclude_if=lambda v:v is None)
    opening: int=Field(ge=0,le=10,strict=True)
    axis: Literal['horizontal','side','back']
    left: int=Field(ge=0,le=2400,strict=True)
    floor: int=Field(ge=0,le=3000,strict=True)
    front: int=Field(ge=0,le=1200,strict=True)
    length: int=Field(ge=1,le=3000,strict=True)
    width: int=Field(ge=1,le=3000,strict=True)


class WardrobePartFit(StrictModel):
    shelfFixing: Literal['cam_dowel','confirmat','confirmat_dowel'] | None = Field(default=None,exclude_if=lambda v:v is None)
    depth: int | None = Field(default=None,ge=100,le=1200,strict=True,exclude_if=lambda v:v is None)
    anchor: Literal['front','back','center','offset'] | None = Field(default=None,exclude_if=lambda v:v is None)
    offset: float | None = Field(default=None,ge=0,le=1200,multiple_of=.5,strict=True,exclude_if=lambda v:v is None)
    material: UUID | None = Field(default=None,exclude_if=lambda v:v is None)
    stock: int | None = Field(default=None,ge=10,le=36,strict=True,exclude_if=lambda v:v is None)
    edges: str | None = Field(default=None,pattern=r'^[01]{4}$',exclude_if=lambda v:v is None)
    grain: Literal['length','width'] | None = Field(default=None,exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def checked(self):
        if (self.depth is None)!=(self.anchor is None) or (self.anchor=='offset')!=(self.offset is not None):
            raise ValueError('Уточните способ выравнивания глубины детали.')
        if (self.material is None)!=(self.stock is None):
            raise ValueError('Уточните толщину материала детали.')
        return self


WardrobeFitKey=Annotated[str,Field(pattern=r'^(custom-[a-f0-9]{10}|left|right|top|bottom|divider-[0-2]|shelf-[0-3]-[0-9]|shelf-niche-[0-3]-([0-9]|10)-([0-9]+-[0-9]|cap-([0-9]|1[0-8])-(top|bottom))|niche-[0-3]-([0-9]|10)(-[0-9]+)?-divider)$',max_length=64)]


class GlueLayers(StrictModel):
    face: UUID | None = Field(default=None,exclude_if=lambda v:v is None)
    backing: UUID | None = Field(default=None,exclude_if=lambda v:v is None)
    edges: str | None = Field(default=None,pattern=r'^[01]{4}$',exclude_if=lambda v:v is None)


class BuiltInFrame(StrictModel):
    omit: list[Literal['left','right','top','bottom']] = Field(min_length=1,max_length=4)
    mount: Literal['manual','bracket','rail']
    frontOffsets: list[Annotated[float, Field(gt=0,le=1200,strict=True,multiple_of=.5)]] | None = Field(
        default=None,min_length=1,max_length=8,exclude_if=lambda v:v is None)


# Only the data affected by a divider join. No recursive project / carcass
# inside the return record, and no new hardware in the active bill of parts.
class ReturnedShelf(StrictModel):
    production_note: str | None = Field(default=None,max_length=2000,exclude_if=lambda v:v is None)
    name: str | None = Field(default=None,min_length=1,max_length=160,exclude_if=lambda v:v is None)
    body_variant_id: UUID | None = Field(default=None,exclude_if=lambda v:v is None)
    blank_edge_code: str | None = Field(default=None,pattern=r'^[01]{4}$',exclude_if=lambda v:v is None)
    blank_edge_overrides: str | None = Field(default=None,pattern=r'^[01-]{4}$',exclude_if=lambda v:v is None)
    blank_edge_thickness_mm: float | None = Field(default=None,ge=.4,le=3,exclude_if=lambda v:v is None)
    blank_edge_materials: list[PanelTape | None] | None = Field(default=None,min_length=4,max_length=4,exclude_if=lambda v:v is None)
    blank_grain: PanelGrain | None = Field(default=None,exclude_if=lambda v:v is None)


class CoverLight(StrictModel):
    host: PanelCutKey
    position: int = Field(strict=True,ge=0,le=31)
    line: LightingLine


class AttachedCover(StrictModel):
    # Only the removed support and the row relationship are stored. No
    # recursive carcass, active parts, hardware quantities or project IDs.
    mode: Literal['cover','merge','row']
    row: int = Field(strict=True,ge=0,le=23)
    gap: int = Field(strict=True,ge=60,le=3000)
    before: DrawerBankBase
    own: ShelfValue
    upper: ShelfValue
    joined: ShelfValue
    upperOverride: bool = False
    depth: int = Field(default=0,strict=True,ge=0,le=10)
    receiverLayout: Literal['manual','equal'] | None = Field(default=None,exclude_if=lambda v:v is None)
    receiverHeights: list[StrictMillimetres | None] | None = Field(default=None,min_length=1,max_length=23,exclude_if=lambda v:v is None)
    panel: ReturnedShelf | None = Field(default=None,exclude_if=lambda v:v is None)
    bounded: list[CoverLight] | None = Field(default=None,min_length=1,max_length=64,exclude_if=lambda v:v is None)
    lighting: list[LightingLine] | None = Field(default=None,min_length=1,max_length=32,exclude_if=lambda v:v is None)
    machining: PanelCutList | None = Field(default=None,exclude_if=lambda v:v is None)
    cutouts: PanelOpenings | None = Field(default=None,exclude_if=lambda v:v is None)
    partFits: WardrobePartFit | None = Field(default=None,exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def cover_reference(self):
        if (self.before.layout is None or self.row>=len(self.before.faces) or
                self.mode=='cover' and self.row!=len(self.before.faces)-1 or
                self.mode=='merge' and len(self.before.faces)!=1 or
                self.mode=='row' and len(self.before.faces)<2 or
                (self.receiverLayout is not None)!=(self.mode!='cover') or
                (self.receiverHeights is not None)!=(self.mode!='cover') or
                any(not v.startswith('board/') for v in (self.own,self.upper,self.joined))):
            raise ValueError('Проверьте привязку шуфляды к верхней полке.')
        return self


class DrawerBank(DrawerBankBase):
    coverTrail: list[AttachedCover] | None = Field(default=None,min_length=1,max_length=10,exclude_if=lambda v:v is None)


class DrawerReturnLayout(StrictModel):
    sections: int = Field(strict=True,ge=1,le=4)
    sectionShelves: list[Annotated[int, Field(ge=0, le=10, strict=True)]] = Field(min_length=1,max_length=4)
    shelfLevels: list[Annotated[list[ShelfLevel | None], Field(max_length=10)]] | None = Field(default=None, max_length=4, exclude_if=lambda v:v is None)
    dividerPositions: list[Annotated[int, Field(ge=0,le=2400,strict=True)]] | None = Field(default=None,min_length=1,max_length=3,exclude_if=lambda v:v is None)
    nicheSplits: list[NicheSplit] | None = Field(default=None,min_length=1,max_length=44,exclude_if=lambda v:v is None)
    nichePanels: list[NichePanel] | None = Field(default=None,min_length=1,max_length=32,exclude_if=lambda v:v is None)
    topGaps: list[Gap | None] | None = Field(default=None,min_length=1,max_length=4,exclude_if=lambda v:v is None)
    gapLocks: list[Annotated[list[LockIndex],Field(max_length=11)]] | None = Field(default=None,max_length=4,exclude_if=lambda v:v is None)
    widthLocks: list[Annotated[int,Field(ge=100,le=2300,strict=True)] | None] | None = Field(default=None,min_length=2,max_length=4,exclude_if=lambda v:v is None)
    drawerBanks: list[DrawerBank | None] = Field(min_length=1,max_length=BANK_LIMIT)
    shelfChoices: list[Annotated[list[ShelfValue], Field(max_length=10)]] | None = Field(default=None,max_length=4,exclude_if=lambda v:v is None)
    dividerJoints: list[CarcassJoints] | None = Field(default=None,min_length=1,max_length=3,exclude_if=lambda v:v is None)
    drawerFixing: Literal['cam_dowel','confirmat','confirmat_dowel'] | None = Field(default=None,exclude_if=lambda v:v is None)
    rods: list[WardrobeRod] | None = Field(default=None,min_length=1,max_length=128,exclude_if=lambda v:v is None)
    fittings: list[WardrobeFitting] | None = Field(default=None,min_length=1,max_length=128,exclude_if=lambda v:v is None)
    backDivider: int | None=Field(default=None,ge=0,le=2,strict=True,exclude_if=lambda v:v is None)
    handleGroups: dict[Literal['doors','upper','drawers'],PullGroup] | None = Field(default=None,exclude_if=lambda v:v is None)
    lighting: dict[PanelCutKey,Annotated[list[LightingLine],Field(min_length=1,max_length=32)]] | None=Field(default=None,max_length=100,exclude_if=lambda v:v is None)
    partFits: dict[WardrobeFitKey,WardrobePartFit] | None=Field(default=None,max_length=200,exclude_if=lambda v:v is None)
    machining: dict[PanelCutKey,PanelCutList] | None=Field(default=None,max_length=100,exclude_if=lambda v:v is None)
    cutouts: dict[PanelCutKey,PanelOpenings] | None=Field(default=None,max_length=100,exclude_if=lambda v:v is None)


ReturnPartKey=Annotated[str,Field(pattern=r'^[a-zA-Z0-9][a-zA-Z0-9_-]*$',max_length=128)]


class DrawerReturn(StrictModel):
    slot: int = Field(strict=True,ge=0,le=BANK_LIMIT-1)
    origin: int = Field(strict=True,ge=0,le=BANK_LIMIT-1)
    row: int = Field(strict=True,ge=0,le=23)
    width: float = Field(ge=40,le=2400,multiple_of=.5)
    before: DrawerReturnLayout
    joined: DrawerReturnLayout
    links: dict[ReturnPartKey,ReturnPartKey] | None = Field(default=None,max_length=1000,exclude_if=lambda v:v is None)
    released: list[ReturnPartKey] | None = Field(default=None,max_length=1000,exclude_if=lambda v:v is None)
    panels: dict[WardrobeFitKey,ReturnedShelf] | None = Field(default=None,max_length=80,exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def addresses(self):
        for state,slot,row in ((self.before,self.origin,self.row),(self.joined,self.slot,0)):
            if (len(state.sectionShelves)!=state.sections or slot>=len(state.drawerBanks) or
                    not (bank:=state.drawerBanks[slot]) or row>=len(bank.faces)):
                raise ValueError('Проверьте исходную нишу шуфляды.')
        if len(self.joined.drawerBanks[self.slot].faces)!=1:
            raise ValueError('Возврат перегородки относится к одной шуфляде.')
        return self


class KitchenSingleLift(StrictModel):
    family: Literal['HS','HL','HK-S','HK-XS','HKi']
    side: Literal['auto','left','right','both'] | None = Field(default=None, exclude_if=lambda v:v is None)
    choice: Literal['auto','22S2201','22S2501','22S2801','22L3201','22L3501','22L3801','22L3901','20K2A01.02','20K2C01.02','20K2E01.02','20K1101','20K1301','20K1501','24K2300','24K2500','24K2700','24K2800']
    gramsM2: int = Field(strict=True,ge=1000,le=50000)
    handleG: int = Field(strict=True,ge=0,le=3000)


def compact_lift_parts(w,h,family,choice,gramsM2,handleG,side=None):
    if side not in (None,'auto') and family!='HK-XS':
        raise ValueError('Выбор стороны допустим только для HK-XS.')
    levels={
        'HK-S':[('20K2A01.02',220,500),('20K2C01.02',400,1000),('20K2E01.02',960,2215)],
        'HK-XS':[('20K1101',200,1000),('20K1301',500,1500),('20K1501',800,1800)],
        'HKi':[('24K2300',420,1610),('24K2500',930,2800),('24K2700',1730,5200),('24K2800',2600,7800)]}
    lf=h*((w-3)*(h-4)*gramsM2/1_000_000_000 + handleG/1000 + handleG/1000)
    xs=family=='HK-XS'
    pair=not xs or side=='both' or (side in (None,'auto') and lf>=1800)
    k=2 if xs and pair else 1
    fits=[sku for sku,a,b in levels[family] if a*k<=lf<=b*k and choice in ('auto',sku)]
    if not fits or not (240 if xs else 200)<=h<=600 or lf/h-handleG/1000>18:
        raise ValueError('Проверьте высоту и массу фасада для выбранного подъёмника.')
    n=4 if w>=1200 or lf>=2700 else 3 if w>=900 or lf>=1800 else 2
    return fits[-1],2 if pair else 1,n if xs else 0


def single_lift_parts(w,h,family,choice,gramsM2,handleG,side=None):
    if family in ('HK-S','HK-XS','HKi'):
        return compact_lift_parts(w,h,family,choice,gramsM2,handleG,side)[:2]
    if side:
        raise ValueError('У механизма нет выбора стороны.')
    mass=(w-3)*(h-4)*gramsM2/1_000_000_000 + handleG/1000
    limits=([('22S2201',350,450,2,11.50),('22S2201',450,540,2.50,12.50),('22S2501',480,660,2.75,15.25),('22S2801',650,800,3.50,18.50)]
            if family=='HS' else [('22L3201',300,339,1.50,9),('22L3501',340,389,1.75,10),('22L3801',390,540,2,12.25),('22L3901',480,580,2.5,14)])
    selected=[sku for sku,a,b,lo,hi in limits if a<=h<=b and lo<=mass<=hi and choice in ('auto',sku)]
    if not selected:
        raise ValueError('Проверьте высоту и массу фасада Blum AVENTOS.')
    if family=='HS':
        return selected[-1],'22S3501'
    return ('22L2201' if h<390 else '22L2501'),selected[-1]


class KitchenHF(StrictModel):
    choice: Literal['auto','22F2201','22F2501','22F2801']
    gramsM2: int = Field(strict=True,ge=1000,le=50000)
    handleG: int = Field(strict=True,ge=0,le=3000)


def hf_top_parts(w,h,grams,handle):
    # Blum TD-142/3 EN 06.26, symmetrical pair, fixing with chipboard screws.
    mass=(w-3)*(h-8)*grams/1_000_000_000 + handle/1000
    lf=h*mass
    if not 1350<=lf<=19300:
        raise ValueError('Коэффициент мощности вне диапазона доступных HF top.')
    return ('22F2801' if lf>=10000 else '22F2501' if lf>=2700 else '22F2201',
            '22F3201' if h<600 else '22F3501' if h<840 else '22F3901',
            4 if mass>=20 else 3 if w>=1200 or mass>=12 else 2)


class KitchenHK(StrictModel):
    choice: Literal['auto','22K2301','22K2501','22K2701','22K2901']
    gramsM2: int = Field(strict=True,ge=1000,le=50000)
    handleG: int = Field(strict=True,ge=0,le=3000)


def hk_top_article(width,height,grams,handle,kh):
    mass=width*height*grams/1_000_000_000 + 2*handle/1000
    lf=kh*mass
    if mass<=18 and 420<=lf<=9000:
        for low,article in [(3200,'22K2901'),(1730,'22K2701'),(930,'22K2501'),(420,'22K2301')]:
            if lf>=low:
                return article
    raise ValueError('Масса или коэффициент мощности HK top вне допустимого диапазона.')


class CarcassDesign(CarcassSpec):
    kitchenSingle: KitchenSingleLift | None = Field(default=None, exclude_if=lambda v:v is None)
    kitchenHF: KitchenHF | None = Field(default=None, exclude_if=lambda v:v is None)
    kitchenHK: KitchenHK | None = Field(default=None, exclude_if=lambda v:v is None)
    drawerReturns: list[DrawerReturn] | None = Field(default=None,min_length=1,max_length=44,exclude_if=lambda v:v is None)
    builtIn: BuiltInFrame | None = Field(default=None,exclude_if=lambda v:v is None)
    glueLayers: dict[Literal['left','right','top','bottom'],GlueLayers] | None = Field(
        default=None,min_length=1,max_length=4,exclude_if=lambda v:v is None)
    partFits: dict[WardrobeFitKey,WardrobePartFit] | None=Field(default=None,max_length=200,exclude_if=lambda v:v is None)
    workRules: WorkshopRules | None = Field(default=None, exclude_if=lambda v:v is None)
    facadeGaps: FacadeGaps | None = Field(default=None,exclude_if=lambda v:v is None)
    handleGroups: dict[Literal['doors','upper','drawers'],PullGroup] | None = Field(default=None,exclude_if=lambda v:v is None)
    coupeMS161: ModusMS161 | None = Field(default=None, exclude_if=lambda v:v is None)
    desk: Literal['straight','left','right','both','center'] | None = Field(default=None,exclude_if=lambda v:v is None)
    deskOverhang: int | None = Field(default=None, ge=0, le=200, strict=True, exclude_if=lambda v:v is None)
    deskPedestal: DeskPedestal | None = Field(default=None,exclude_if=lambda v:v is None)
    deskHutch: DeskHutch | None = Field(default=None,exclude_if=lambda v:v is None)
    gluedPanels: list[Literal['top','bottom','left','right']] | None = Field(default=None,min_length=1,max_length=4,exclude_if=lambda v:v is None)
    kitchenWorktop: KitchenWorktop | None = Field(default=None,exclude_if=lambda v:v is None)
    width: int = Field(ge=150,le=2400,strict=True)
    depth: int = Field(ge=138,le=1200,strict=True)
    workshop: KitchenWorkshop | None = Field(default=None,exclude_if=lambda v:v is None)
    dresser: DresserLayout | None = Field(default=None,exclude_if=lambda v:v is None)
    kitchenStandard: Literal[2,3,4,5,6,7,8,9] | None = Field(default=None, exclude_if=lambda v:v is None)
    kitchenAutoShelves: StrictBool | None = Field(default=None, exclude_if=lambda v:v is None)
    kitchenLiftArticle: Literal['115816','115818','115812','115813','115817','118034'] | None = Field(default=None, exclude_if=lambda v:v is None)
    kitchenShelfFixing: KitchenShelfFixing | None = Field(default=None, exclude_if=lambda v:v is None)
    kitchenMaterials: KitchenMaterials | None = Field(default=None, exclude_if=lambda v:v is None)
    kitchenOverrides: list[Literal['height','elevation','back','handle','position','top','front','body','edging','feet','hanger','hinge','drawers','construction','gaps','depth','shelf','lift','worktopDepth','drawerRule']] | None = Field(default=None,max_length=20,exclude_if=lambda v:v is None)
    kitchenPullMap: dict[Annotated[str,Field(pattern=r'^(door-(left|right)|drawer-0-[0-9]-face)$')],KitchenHandlePreset] | None = Field(default=None,max_length=10,exclude_if=lambda v:v is None)
    kitchenBasePull: str | None = Field(default=None,max_length=32,exclude_if=lambda v:v is None)
    kitchenModusFit: InstalledProfile | None = Field(default=None,exclude_if=lambda v:v is None)
    kitchenKB: UpperKB | None = Field(default=None,exclude_if=lambda v:v is None)
    kitchenHandlePosition: KitchenPullPosition | None = Field(default=None,exclude_if=lambda v:v is None)
    kitchenPenalLowerHandle: KitchenHandlePreset | None = Field(default=None,exclude_if=lambda v:v is None)
    kitchenUpperTop: Literal['open','ceiling','filler','trim'] | None = Field(default=None,exclude_if=lambda v:v is None)
    kitchenWallFlush: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    kitchenTallAlignment: KitchenTallAlignment | None = Field(default=None,exclude_if=lambda v:v is None)
    hanger: UpperHanger | Literal['116404'] | None=Field(default=None,exclude_if=lambda v:v is None)
    kitchenHood: KitchenHood | None = Field(default=None,exclude_if=lambda v:v is None)
    kitchenVent: KitchenVent | None = Field(default=None,exclude_if=lambda v:v is None)
    kitchenDryer: KitchenDryer | None=Field(default=None,exclude_if=lambda v:v is None)
    sinkDrawer: SinkDrawer | None=Field(default=None,exclude_if=lambda v:v is None)
    kitchenBasket: KitchenBasket | None=Field(default=None,exclude_if=lambda v:v is None)
    kitchenSample: Literal['drawer-doors','microwave','pantry'] | None = Field(default=None, exclude_if=lambda value: value is None)
    kitchenModel: Literal['base-cargo','base-geo','base-basket','base-swing','base-sink','base-vitrine','wall-swing','wall-dryer','wall-vitrine','wall-loft','base-corner','wall-corner','base-oven','base-dishwasher','base-drawer-unit','tall-appliance','tall-storage','tall-open','tall-vitrine','tall-fridge','tall-cargo'] | None = Field(default=None, exclude_if=lambda value: value is None)

    overallHeight: int | None = Field(default=None, ge=200, le=5000, strict=True, exclude_if=lambda v:v is None)
    overallWidth: int | None = Field(default=None, ge=200, le=4800, strict=True, exclude_if=lambda v:v is None)
    surround: WardrobeSurround | None = Field(default=None, exclude_if=lambda v:v is None)
    liftFront: SurroundUpper | None = Field(default=None, exclude_if=lambda v:v is None)
    lightKit: LightingKit | None = Field(default=None, exclude_if=lambda v: v is None)
    lighting: dict[PanelCutKey,Annotated[list[LightingLine],Field(min_length=1,max_length=32)]] | None=Field(default=None,max_length=100,exclude_if=lambda v:v is None)
    machining: dict[PanelCutKey,PanelCutList] | None=Field(default=None,max_length=100,exclude_if=lambda v:v is None)
    cutouts: dict[PanelCutKey,PanelOpenings] | None=Field(default=None,max_length=100,exclude_if=lambda v:v is None)
    backMount: RearMount | None=Field(default=None,exclude_if=lambda v:v is None)
    backDivider: int | None=Field(default=None,ge=0,le=2,strict=True,exclude_if=lambda v:v is None)
    backGrid: RearGrid | None=Field(default=None,exclude_if=lambda v:v is None)
    backPanels: list[Literal['hdf','body','open']] | None=Field(default=None,min_length=2,max_length=4,exclude_if=lambda v:v is None)

    @property
    def body_floor(self):
        return self.elevation+(self.feet.height if self.feet else 0)

    @property
    def assembly_top(self):
        a=self.surround
        return (self.body_floor+self.height+(a.upper.height if a and a.upper else 0)
                +(a.cap.height if a and a.cap else 0)+(self.deskHutch.height if self.deskHutch else 0))

    def cap_overlaps_side(self,side):
        cap=self.surround.cap
        if not cap or cap.fit!='over' and (cap.length or self.width)<=self.width:
            return False
        if side.kind=='filler':
            return True
        front=self.front
        projection=max((22 if any((f.guide or bank).railFamily=='concealed' and (f.guide or bank).opening=='push'
                                 and not f.system for f in bank.faces) else 18
                        for bank in self.drawerBanks or [] if bank and bank.kind=='external'),default=0)
        if front:
            def band(row,swing):
                sides=[] if swing=='open' else ('left','right') if swing=='pair' else (swing,)
                return ['door-'+row+hand for hand in sides]
            d=front.division
            keys=band('',front.swing) if not d else band('lower-',d.below)+band('upper-',d.above)
            if front.swing in ROW_FRONT_KEYS:keys=front.row_keys()
            if d and d.scope!='all':
                keys+=band('','right' if d.scope=='left' else 'left')
            for key in keys:
                hinge=(front.hinges or {}).get(key)
                if not hinge or DOOR_HINGES[hinge.article]['kind']!='inset':
                    if hinge and hinge.modusFrame:
                        frame=modus_frames.ALL_FRAMES[hinge.modusFrame]
                        projection=max(projection,frame['depth']+frame['gap'])
                        continue
                    projection=max(projection,(20.5 if hinge and hinge.article in Z1_HINGES else 18)+(2 if hinge and hinge.push else 0))
        cap_plane=(22.5 if self.surround.upper.frame else 20) if self.surround.upper else projection if front or projection else 18
        return side.projection>cap_plane-100 and side.projection-side.depth<cap_plane

    def side_limits(self,side,facade_floor=None):
        a=self.surround
        if side.start=='facade' and facade_floor is None:
            return None  # The manufactured door or external drawer face establishes this level.
        if side.start=='plinthEdge' and (not self.feet or self.feet.article not in PLINTH_FEET or self.feet.toeSkipFront):
            raise ValueError('Для отсчёта от верхней кромки цоколя выберите опоры с цокольной планкой.')
        starts={None:self.elevation+side.bottom,'floor':0,'custom':side.bottom,'plinth':self.body_floor,
                'plinthEdge':self.body_floor-((self.feet.toeGap if self.feet else None) or 3),'facade':facade_floor}
        low=starts[side.start]
        body_top=self.body_floor+self.height
        upper_top=body_top+(a.upper.height if a.upper else 0)
        cap_covers=a.cap and (a.cap.fit=='over' or self.cap_overlaps_side(side))
        top={'body':body_top,'full':upper_top,'assembly':upper_top if cap_covers else self.assembly_top,
             'custom':low+(side.height or 0)}[side.heightMode]
        return low,top

    def check_side_limits(self,side,low,top):
        height=round(top-low,3)
        if height<100 or not side.split and (height>3000 or height%1):
            raise ValueError('Проверьте высоту и нижнюю отметку боковой детали.')
        if side.split=='equal' and height<200:
            raise ValueError('Для двух равных частей боковой детали нужны минимум 200 мм.')
        if self.overallHeight is not None and top>self.overallHeight+.00001:
            raise ValueError('Боковая деталь выходит выше заданной общей высоты шкафа.')
        joint=self.body_floor+self.height
        if side.split=='joint' and (joint-low<100-.00001 or top-joint<100-.00001):
            raise ValueError('По обе стороны стыка антресоли нужно по 100 мм или больше.')
        cap=self.surround.cap
        if self.overallWidth is not None and cap:
            underside=self.assembly_top-cap.height
            at_roof=cap.fit in (None,'visible') and not cap.length and abs(top-underside)<.001
            if not at_roof and top < (underside if self.cap_overlaps_side(side) else self.assembly_top)-.001:
                raise ValueError('Зазор у потолочной закладной. Проверьте высоту боковой детали.')
        if cap and (self.overallHeight is not None or side.start or side.split or cap.fit) and self.cap_overlaps_side(side):
            underside=self.assembly_top-cap.height
            if low<self.assembly_top and top>underside+.00001:
                raise ValueError('Закладная пересекает боковую деталь. Проверьте высоту планки или длину закладной.')

    @property
    def installed_top(self):
        top=self.assembly_top
        if self.surround:
            for side in (self.surround.left,self.surround.right):
                if side and (limits:=self.side_limits(side)):
                    top=max(top,limits[1])
        return top

    @property
    def installed_height(self):
        return self.installed_top-self.elevation

    @property
    def rear_clearance(self):
        if self.kitchenModel=='tall-appliance' and self.workshop and self.workshop.lowerBack:
            return 54
        b=self.backMount
        if b and b.layout in ('left','right','both'):
            return ceil(b.width)
        return ceil((b.offset or 0)+b.width) if b and b.kind=='groove' else self.backThickness or 0

    fittings: list[WardrobeFitting] | None = Field(default=None,min_length=1,max_length=128,exclude_if=lambda v:v is None)
    doorFittings: dict[Annotated[str,Field(pattern=r'^door-(?:(?:lower|upper)-)?(?:left|right)$')],DoorStraightener] | None = Field(default=None,min_length=1,max_length=6,exclude_if=lambda v:v is None)
    rods: list[WardrobeRod] | None = Field(default=None,min_length=1,max_length=128,exclude_if=lambda v:v is None)
    gapLocks: list[Annotated[list[LockIndex],Field(max_length=11)]] | None = Field(default=None,max_length=4,exclude_if=lambda v:v is None)
    clearLayout: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    drawerFixing: Literal['cam_dowel','confirmat','confirmat_dowel'] | None = Field(default=None,exclude_if=lambda v:v is None)
    braceOffset: int | None = Field(default=None,ge=0,le=2900,strict=True,exclude_if=lambda v:v is None)
    topGaps: list[Gap | None] | None = Field(default=None,min_length=1,max_length=4,exclude_if=lambda v:v is None)
    nicheSplits: list[NicheSplit] | None = Field(default=None,min_length=1,max_length=44,exclude_if=lambda v:v is None)
    nichePanels: list[NichePanel] | None = Field(default=None,min_length=1,max_length=32,exclude_if=lambda v:v is None)
    drawerBanks: list[DrawerBank | None] | None = Field(default=None,min_length=1,max_length=BANK_LIMIT,exclude_if=lambda v:v is None)
    shelfLevels: list[Annotated[list[ShelfLevel | None], Field(max_length=10)]] | None = Field(default=None, max_length=4, exclude_if=lambda v:v is None)
    front: OverlayFront | None = Field(default=None,exclude_if=lambda v:v is None)
    backThickness: Literal[16,18] | None = Field(default=None,exclude_if=lambda v:v is None)
    topFit: Literal['overlay'] | None = Field(default=None,exclude_if=lambda v:v is None)
    bottomFit: Literal['overlay','inset','none'] | None = Field(default=None,exclude_if=lambda v:v is None)
    feet: WardrobeFeet | None = Field(default=None,exclude_if=lambda v:v is None)
    assembly: Assembly | None = Field(default=None,exclude_if=lambda v:v is None)
    joints: CarcassJoints | None = Field(default=None,exclude_if=lambda v:v is None)
    dividerSetback: Literal[1] | None = Field(default=None,exclude_if=lambda v:v is None)
    dividerPositions: list[Annotated[int, Field(ge=0,le=2400,strict=True)]] | None = Field(default=None,min_length=1,max_length=3,exclude_if=lambda v:v is None)
    widthLocks: list[Annotated[int,Field(ge=100,le=2300,strict=True)] | None] | None = Field(default=None,min_length=2,max_length=4,exclude_if=lambda v:v is None)
    dividerJoints: list[CarcassJoints] | None = Field(default=None,min_length=1,max_length=3,exclude_if=lambda v:v is None)
    shelfChoices: list[Annotated[list[ShelfValue], Field(max_length=10)]] | None = Field(default=None,max_length=4,exclude_if=lambda v:v is None)

    sectionShelves: list[Annotated[int, Field(ge=0, le=10, strict=True)]] | None = Field(default=None, min_length=1, max_length=4)

    def panel_thickness(self, key):
        if self.builtIn and key in self.builtIn.omit:
            return 0
        if self.desk and re.fullmatch(r'shelf-base-\d+',key):
            key='bottom'
        if key in (self.gluedPanels or ()):
            return 36
        fit=(self.partFits or {}).get(key)
        if key in ('left','right','top','bottom') and fit and fit.stock:
            return fit.stock
        return self.thickness

    def clear_widths(self):
        inner=self.width-self.panel_thickness('left')-self.panel_thickness('right')
        if self.dividerPositions:
            starts=[0,*[x+self.thickness for x in self.dividerPositions]]
            return [end-start for start,end in zip(starts,[*self.dividerPositions,inner])]
        if self.sections==2 and self.front and self.front.swing=='triple':
            wide=int(self.width*2/3-1.5*self.thickness+.5)
            narrow=inner-self.thickness-wide
            return [narrow,wide] if self.front.pairSide=='right' else [wide,narrow]
        width,extra=divmod(inner-self.thickness*(self.sections-1),self.sections)
        return [width+int(i<extra) for i in range(self.sections)]

    def niche_bounds(self, section, inside):
        count=self.sectionShelves[section] if self.sectionShelves and section<len(self.sectionShelves) else self.shelves
        t=self.thickness
        choices=self.shelfChoices[section] if self.shelfChoices and section<len(self.shelfChoices) else ['board/95388']*count
        levels=self.shelfLevels[section] if self.shelfLevels and section<len(self.shelfLevels) else [None]*count
        if len(choices)!=count or len(levels)!=count or any(not shelf_valid(c,t) for c in choices):
            raise ValueError('Проверьте настройки полок выбранной секции.')
        sizes=[t if c.startswith('board/') else int(c.split('/')[0]) for c in choices]
        floor=self.elevation+(self.feet.height if self.feet else 0)
        top_thickness=self.panel_thickness('top')
        bottom_thickness=t if self.bottomFit=='none' else self.panel_thickness('bottom')
        ceiling=self.height-top_thickness
        # Match the positive-position rounding and anchored runs in shelf-levels.mjs.
        nearest=lambda value: int(value+.5)
        base=bottom_thickness
        if self.bottomFit=='none':
            banks=self.drawerBanks or []
            supported=any(banks[i] for i in range(niche_slot(section,0),len(banks),BANK_PAGE))
            base=100+(self.braceOffset or 0)+t if supported else 0
        if not any(levels) and not self.clearLayout:
            free=ceiling-bottom_thickness-count*t
            if free<(count+1)*60: raise ValueError('Для полок недостаточно высоты.')
            ys=[bottom_thickness+nearest((i+1)*free/(count+1))+(i+1)*t-sizes[i] for i in range(count)]
        else:
            ys=[]; top=base; i=0
            while i<count:
                if levels[i] and levels[i].mode=='floor':
                    y=levels[i].mm-floor
                    if y-top<60 or y+sizes[i]>ceiling-60: raise ValueError('Проверьте высоту полки.')
                    ys.append(y); top=y+sizes[i]; i+=1
                    continue
                end=i
                while end<count and (not levels[end] or levels[end].mode!='floor'): end+=1
                boundary=levels[end].mm-floor if end<count else ceiling
                free=boundary-top-sum(sizes[i:end])-sum(v.mm for v in levels[i:end] if v)
                slots=1+sum(v is None for v in levels[i:end])
                tail=self.topGaps[section] if end==count and self.topGaps and section<len(self.topGaps) else None
                if tail is not None: free-=tail; slots-=1
                if slots==0 and free!=0: raise ValueError('Освободите один проём для остатка.')
                if free<60*slots: raise ValueError('Для заданных полок недостаточно высоты.')
                used=0
                while i<end:
                    gap=levels[i].mm if levels[i] else nearest((used+1)*free/slots)-nearest(used*free/slots)
                    if levels[i] is None: used+=1
                    if gap<60: raise ValueError('Проверьте проём под полкой.')
                    y=top+gap; ys.append(y); top=y+sizes[i]; i+=1
        if self.topGaps and section<len(self.topGaps) and self.topGaps[section] is not None and ceiling-(ys[-1]+sizes[-1] if ys else base)!=self.topGaps[section]:
            raise ValueError('Проверьте верхний проём.')
        if inside:
            return list(zip([base,*[y+h for y,h in zip(ys,sizes)]],[*ys,ceiling]))
        centres=[nearest(y+h/2) for y,h in zip(ys,sizes)]
        ceiling=self.height-top_thickness if self.dresser and self.dresser.topOverhang is not None else self.height
        return list(zip([max(0,base-bottom_thickness),*centres],[*centres,ceiling]))

    def facade_anchor(self):
        d=self.front.division
        if d.section is not None and d.section>=self.sections:
            raise ValueError('Перегородка для фасадов отсутствует.')
        widths=self.clear_widths()
        middle=self.door_seam()
        left=middle if d.scope=='right' else 0
        right=middle if d.scope=='left' else self.width
        if d.axisMm is not None:
            if (self.kitchenModel or self.dresser or self.desk or self.coupeMS161 or self.front.topProfile
                    or self.front.edgeProfiles or any(isinstance(v,FacadeProfile) for v in (self.front.handles or {}).values())
                    or any(h.special or h.modusFrame or h.article in Z1_HINGES or DOOR_HINGES[h.article]['kind']!='overlay'
                           for h in (self.front.hinges or {}).values())):
                raise ValueError('Для свободного стыка нужны накладные двери с боковыми петлями без профиля Gola.')
            if (d.axisMm<30 or d.axisMm>self.height-30 or d.above==d.below=='open'
                    or d.scope!='all' and any(v not in (d.scope,'open') for v in (d.above,d.below))):
                raise ValueError('Проверьте высоту и стороны свободного стыка фасадов.')
            return left,right,d.axisMm-self.thickness/2
        rooms=self.niche_bounds(d.section,True)
        if d.shelf>=len(rooms)-1: raise ValueError('Выберите перегородку для фасадов.')
        y=rooms[d.shelf][1]
        x=0
        divider_axes=[]
        for sec,w in enumerate(widths):
            start=x
            x+=w+self.thickness*(1+.5*(sec==0)+.5*(sec==self.sections-1))
            if sec<self.sections-1:divider_axes.append(x)
            if sec==d.section and (start>=right or x<=left):raise ValueError('Перегородка находится за границей выбранных дверей.')
            if start>=right or x<=left:continue
            row=self.shelfChoices[sec] if self.shelfChoices and sec<len(self.shelfChoices) else []
            if not any(high==y and i<len(row) and row[i] in ('board/confirmat','board/cam_dowel','board/confirmat_dowel') for i,(_,high) in enumerate(self.niche_bounds(sec,True)[:-1])):
                raise ValueError('Закрепите перегородку на стыке фасадов в каждой секции.')
        if d.above==d.below=='open' and d.scope=='all' or d.scope!='all' and any(m not in (d.scope,'open') for m in (d.below,d.above)):
            raise ValueError('Проверьте створки по обе стороны перегородки.')
        if d.gola and ('open' in (d.below,d.above) or d.scope!='all' and middle not in divider_axes):
            raise ValueError('Для среднего профиля S нужны фасады и две опоры.')
        return left,right,y

    def door_divider_axes(self):
        start=self.panel_thickness('left')
        axes=[]
        for w in self.clear_widths()[:-1]:
            start+=w+self.thickness
            axes.append(start-self.thickness/2)
        return axes

    def door_seam(self):
        f=self.front
        if f and (f.swing in ROW_FRONT_KEYS or any(h.on_divider for h in (f.hinges or {}).values())):
            axes=self.door_divider_axes()
            if not axes or f.hingeDivider is not None and f.hingeDivider>=len(axes):
                raise ValueError('Для полунакладных петель нужна общая перегородка.')
            target=self.width*((1/3 if f.pairSide=='right' else 2/3) if f.swing=='triple' else .5)
            return axes[f.hingeDivider] if f.hingeDivider is not None else min(axes,key=lambda x:abs(x-target))
        return self.clear_widths()[0]+1.5*self.thickness if self.sections==2 else self.width/2

    def width_seams(self,keys):
        """Match the planner's finished sizes and the whole-mm divider datum."""
        f=self.front
        hinges=f.hinges or {}
        handles=f.handles or {}
        def torc(key,edge):
            h=handles.get(key)
            return h and h.edge==edge and DOOR_HARDWARE.get(h.article,{}).get('family')=='monblan'
        def inset(key):
            return key in hinges and DOOR_HINGES[hinges[key].article]['kind']=='inset'
        n=len(keys)
        if n>2:
            pivot=1 if f.swing=='triple' and f.pairSide=='right' else 2
        else:
            pivot=int(any(k in hinges and hinges[k].on_divider or self.sections==2 and inset(k) for k in keys))
        def reveal(key,j):
            if j in (0,n):
                return 1.5+(self.thickness if inset(key) else 0)
            if j==pivot and inset(key):
                return 1.5+self.thickness/2
            return 2 if torc(keys[j-1],'right') and torc(keys[j],'left') else 1.5
        offsets=[(reveal(k,i),reveal(k,i+1)) for i,k in enumerate(keys)]
        total=self.width-sum(a+b for a,b in offsets)
        base=self.panel_thickness('left')+self.thickness/2
        seams=[0]
        used=0
        for i,(a,b) in enumerate(offsets):
            start=seams[-1]+a
            if i==n-1:
                end=self.width
            elif f.widthMode=='manual':
                end=start+f.leafWidths[keys[i]]+b
            else:
                target=start+total*(i+1)/n-used+b
                end=base+int(target-base+.5) if i+1==pivot else int(target*2+.5)/2
            width=end-start-b
            if not 0<width<=600:
                raise ValueError('Проверьте ширину фасада и остаток в ряду. Допустимо до 600 мм.')
            used+=width
            seams.append(end)
        if pivot and seams[pivot]!=self.door_seam():
            raise ValueError('Стык фасадов не совпадает с опорной стойкой.')
        return seams

    def row_door_spans(self):
        keys=self.front.row_keys()
        if self.front.widthMode:
            seams=self.width_seams(keys)
            return list(zip(keys,seams,seams[1:]))
        middle=self.door_seam()
        seams=[0]
        if 'door-section-0-right' in keys:seams.append(int(middle+.5)/2)
        seams.append(middle)
        if 'door-section-1-left' in keys:seams.append(int(self.width+middle+.5)/2)
        seams.append(self.width)
        return list(zip(keys,seams,seams[1:]))

    def allowed_caps(self, usual):
        if self.topFit and self.kitchenModel not in ('wall-swing','wall-vitrine','tall-appliance','tall-cargo','tall-fridge'):
            return False
        if self.bottomFit == usual:
            return True
        if self.kitchenModel in ('base-swing','base-vitrine','base-drawer-unit','tall-appliance','tall-cargo','tall-fridge'):
            return self.bottomFit == 'inset'
        return self.kitchenModel in ('wall-swing','wall-vitrine') and self.bottomFit == 'overlay'

    def validate_kitchen_sample(self):
        key = self.kitchenSample
        if not key:
            return
        model = {'pantry': 'tall-storage', 'drawer-doors': 'base-swing', 'microwave': 'wall-swing'}[key]
        pantry, micro = key == 'pantry', key == 'microwave'
        count = 3 if pantry else 1
        if (self.kitchenModel != model or self.thickness != 18 or self.shelves != count
                or self.sectionShelves != [count] or self.backThickness or self.backMount
                or self.kitchenHood or self.kitchenVent or self.kitchenKB or self.kitchenModusFit
                or self.kitchenBasket or self.kitchenDryer or self.kitchenAutoShelves or self.nicheSplits
                or not self.shelfChoices or not self.shelfChoices[0] or self.shelfChoices[0][0] != 'board/confirmat'):
            raise ValueError('Проверьте корпус и крепление опорной полки образца кухни.')
        gap = 364 if micro else 600 if pantry else self.height - 207
        rows = self.shelfLevels or []
        if (len(rows)!=1 or len(rows[0])!=count or not rows[0][0] or rows[0][0].mode!='gap'
                or rows[0][0].mm!=gap or any(rows[0][1:]) or self.topGaps):
            raise ValueError('Не совпадает высота ниши кухонного образца.')
        front = self.front
        articles = ('71B7550',) if pantry else ('112595','71B3550')
        if (not front or front.topProfile or front.division or front.coverage
                or front.swing not in (('pair',) if key=='drawer-doors' else ('left','right'))
                or not front.hinges or any(h.article not in articles for h in front.hinges.values())
                or set(front.handles or {}) != set(front.hinges)
                or any(getattr(h,'article',None)!='79080' for h in front.handles.values())):
            raise ValueError('Проверьте навеску и ручки кухонного образца.')
        if micro:
            if self.width!=600 or self.depth<300 or self.height<650 or self.drawerBanks or self.shelfSetback:
                raise ValueError('Проверьте нишу Bosch BFL524MS0.')
            return
        if self.depth<500 or self.width<450 or pantry and self.width>600 or self.height<(1600 if pantry else 600):
            raise ValueError('Проверьте габариты образца с шуфлядами.')
        banks = self.drawerBanks or []
        if len(banks)!=(1 if pantry else 4) or any(banks[:-1]) or not banks[-1]:
            raise ValueError('Блок шуфляд должен быть в своей нише.')
        bank = banks[-1]
        allowed = (('legrabox-inner-m', 'aq-inner-88', 'aq-inner-88-graphite', 'slimbox-inner')
                   if pantry else ('legrabox-m', 'aq-88', 'slimbox'))
        system = bank.faces[0].system if bank.faces else None
        if (system not in allowed or bank.kind!=('internal' if pantry else 'external') or bank.layout!='equal' or bank.series
                or bank.gap!=(20 if pantry else 3) or bank.perimeter or len(bank.faces)!=count
                or any(face.system!=system or face.guideLength!=450 or face.height is not None
                       or face.manualBox or face.boxHeight or face.dryer
                       or getattr(face.handle,'article',None)!=(None if pantry else '79080')
                       for face in bank.faces)):
            raise ValueError('Проверьте систему шуфляд, направляющие 450 мм и фасады.')

    def validate_workshop(self):
        kind, o = self.kitchenModel, self.workshop
        corner = kind in ('base-corner','wall-corner')
        appliance = kind in ('base-oven','base-dishwasher','tall-fridge','tall-appliance')
        sink = kind == 'base-corner' and o.sink
        floor = not kind.startswith('wall-')
        recipe = 'sink' if sink else 'base' if kind.startswith('base-') else 'shelves' if kind.startswith('tall-') else 'wall'
        if (self.recipe != recipe or self.thickness not in ((16, 18) if kind in ('tall-storage','tall-open') else (18,)) or self.width > 1200 or self.sections != 1 or
                self.back != (not sink and not appliance) or bool(self.feet) != floor or not self.allowed_caps('overlay' if floor else None)):
            raise ValueError('Проверьте корпус, установку и заднюю стенку модуля.')
        fields = {'base-corner': {'blind','sink'}, 'wall-corner': {'blind'}, 'tall-appliance': {'ovenLevel','microwave','drawers'},
                  'tall-fridge': {'split'}, 'base-drawer-unit': {'drawers'}, 'tall-cargo': {'cargo'}}.get(kind,set())
        if kind=='base-corner' and self.kitchenStandard in (4,5,6):
            fields=fields | {'cornerFinish','edgeDepth'}
            if o.edgeDepth is None or o.edgeDepth>self.depth or not o.cornerFinish:
                raise ValueError('Проверьте глубину бленды угла.')
        optional = {'pull'}
        oven, micro = 595, 380
        if m:=o.mount:
            optional.add('mount')
            if (kind not in ('base-oven','tall-appliance','tall-fridge') or
                    self.width!=m.width+2*self.thickness or self.depth<m.depth or
                    kind=='tall-appliance' and self.width>600):
                raise ValueError('Проверьте ширину и глубину ниши по монтажной карте.')
            if kind=='tall-fridge':
                if not m.hand or m.microHand or m.fridge!=self.height-2*self.thickness or m.oven or m.micro:
                    raise ValueError('Проверьте нишу холодильника и сторону петель.')
            else:
                if not m.oven or m.fridge or m.hand or m.microHand and not o.microwave or bool(m.micro)!=bool(o.microwave):
                    raise ValueError('Проверьте состав и размеры ниш техники.')
                oven, micro = m.oven, m.micro or 380
        if kind == 'base-oven':
            optional.add('ovenLayout')
        vmud=kind=='wall-corner' and o.cornerFinish=='vmud'
        if o.cornerFinish=='vmud' and not vmud:
            raise ValueError('Исполнение ВМУД предусмотрено только для верхнего угла.')
        if vmud and (o.blindMode!='auto' or o.returnDepth is None or o.returnDepth<200):
            raise ValueError('Укажите глубину следующего верхнего модуля.')
        if kind=='wall-corner' and o.cornerFinish:
            optional |= {'wallReference','returnReference','returnDepth','returnProjection','cornerFinish','blindMode'}
            if o.blindMode=='auto':
                expected=(o.returnDepth or self.depth)+(o.returnProjection if o.returnProjection is not None else 18)+(50 if vmud else 65)
                if abs(expected-o.blind)>.251:
                    raise ValueError('Глухая часть угла не совпадает с глубиной второго ряда.')
        if kind=='tall-cargo':
            optional |= {'cargoMode','cargoFloor','cargoAuto','cargoAlign','cargoReference'}
            if o.cargoReference and o.cargoAlign!='auto':
                raise ValueError('Автоматическая привязка требует выравнивания по соседнему шкафу.')
        if kind=='tall-appliance':
            optional |= {'alignment','upperBack','upperVitrine','lowerBack'}
            if o.upperVitrine and o.upperBack is None:
                raise ValueError('Выберите заднюю стенку витрины над техникой.')
        if kind=='base-corner' and self.kitchenStandard in (4,5,6):
            optional |= {'cornerLayout','blindMode','magicCorner'}
            if o.magicCorner:
                required_width=755 if o.magicCorner=='112515' else 750
                required_opening=450
                if o.magicCorner=='112515' and self.front and self.front.swing=='right':
                    hinge=(self.front.hinges or {}).get('door-right')
                    required_opening=453 if hinge and DOOR_HINGES[hinge.article].get('blindPlate') else 452
                if (o.sink or self.shelves or self.thickness!=18 or self.width-2*self.thickness<required_width or
                        self.width-o.blind-self.thickness<required_opening or self.height-2*self.thickness<650 or
                        self.depth-self.rear_clearance<530):
                    raise ValueError(f'Магическому углу нужен свободный корпус с проёмом от {required_opening} мм, глубиной от 530 мм и высотой внутри от 650 мм.')
        if kind=='base-corner' and self.kitchenStandard in (5,6):
            optional |= {'returnDepth','returnProjection'}
        if o.model_fields_set - optional != fields or o.pull and o.pull not in DOOR_HARDWARE:
            raise ValueError('Проверьте выбранное наполнение и ручки модуля.')
        if corner and (not 300 <= self.width-o.blind <= (629 if vmud else 600) or not self.front or self.front.swing not in ('left','right')):
            raise ValueError('Проверьте проём и открывание углового шкафа.')
        if appliance and (self.depth < 550 or not o.mount and self.width not in ((450,600) if kind=='base-dishwasher' else (600,))):
            raise ValueError('Проверьте размеры модуля под технику.')
        decorative_gola = kind=='base-oven' and self.kitchenStandard==3 and self.front and self.front.topProfile
        min_oven_body = oven+57+2*self.thickness if decorative_gola else oven+120
        if o.ovenLayout:
            min_oven_body = oven+self.thickness+44+(57 if decorative_gola else 0)
        if kind=='base-oven' and self.height<min_oven_body or kind=='tall-appliance' and (o.drawers>2 or o.ovenLevel+oven+(self.thickness+micro if o.microwave else 0)+168>self.height):
            raise ValueError(f'Ниша духовки {oven} мм и секции должны помещаться в корпусе.')
        if kind=='tall-fridge' and o.split>self.height-400 or kind=='base-drawer-unit' and o.drawers not in (2,3):
            raise ValueError('Проверьте разделение фасадов.')
        if kind=='tall-cargo':
            cargo=TALL_CARGO_KITS.get(o.cargo)
            t=self.thickness
            height=self.height-2*t
            upper=self.surround.upper if self.surround else None
            if (not cargo or self.shelves or self.width!=cargo['width'] or
                self.depth-(self.rear_clearance if o.cargoMode else 0)<cargo['depthMin'] or
                height<cargo['openMin'] or not o.cargoMode and height>cargo['openMax']):
                raise ValueError('Проверьте размеры проёма под выдвижную колонну.')
            if o.cargoMode:
                total=self.height+(upper.height if upper else 0)
                above=(height+(upper.height if upper else 0)-cargo['openMin'])/2-t
                if o.cargoFloor:
                    above=total-cargo['openMin']-(4 if o.cargoMode=='upper' else 3)*t
                    if o.cargoMode!='shelf' and height>cargo['openMax']:
                        raise ValueError('Высота монтажа направляющих превышает диапазон колонны.')
                if o.cargoMode in ('shelf','upper') and (above<=200 if o.cargoFloor else above<200):
                    raise ValueError('Проверьте свободную высоту над колонной.')
                if o.cargoAuto and (not o.cargoFloor or o.cargoMode!=('shelf' if above>200 else 'center')):
                    raise ValueError('Проверьте автоматическую полку над колонной.')
                if bool(upper)!=(o.cargoMode=='upper') or upper and (
                    upper.height!=int(above)+2*t or upper.divider or upper.leaves!=1 or upper.frame or upper.opening!='swing'
                ):
                    raise ValueError('Проверьте высоту и фасад верхнего модуля.')
        count=1 if kind=='base-oven' else o.drawers or 0
        if o.ovenLayout:
            upper = o.ovenLayout != 'oven-top'
            start = self.thickness+oven if upper else 0
            limit = self.height-(57 if decorative_gola else 0)-(0 if upper else oven)
            face_height = limit-start-3+(27 if decorative_gola and upper else 0)
            grip = DOOR_HARDWARE.get(o.pull) or {}
            rise = grip.get('edgeRise') or (16.9 if grip.get('family')=='monblan' else 0)
            ceiling = min(limit-(0 if upper else self.thickness),start+1.5+face_height-rise if rise else limit)
            count = int(o.ovenLayout!='closed-top' and face_height-rise>=75 and
                        start+self.thickness+13+40+22.5+3<=ceiling)
            if count and self.drawerBanks and (b:=self.drawerBanks[0]):
                if (b.bottomOffset or 0)!=start or not b.faces or b.faces[0].height!=face_height:
                    raise ValueError('Пересоберите шуфляду по высоте ниши духовки.')
        elif decorative_gola:
            platform = self.height-57-oven
            # Bottom, slide centre and half the slide height, plus the clearance under the oven shelf.
            count = int(platform-3>=75 and self.thickness+13+40+22.5+3<=platform-self.thickness)
        if self.kitchenSample=='pantry':
            if not self.drawerBanks or len(self.drawerBanks)!=1 or not self.drawerBanks[0] or self.drawerBanks[0].kind!='internal':
                raise ValueError('Для пенала нужен один блок внутренних шуфляд.')
        elif len(self.drawerBanks or []) != int(count>0) or count and (not self.drawerBanks[0] or len(self.drawerBanks[0].faces)!=count or self.drawerBanks[0].kind!='external'):
            raise ValueError('Число шуфляд должно соответствовать выбранному модулю.')
        if self.kitchenStandard==9:
            bank=self.drawerBanks[0]
            # Bottom reveal, one C profile, an ordinary joint, then the upper L.
            reserved=(bank.bottomOffset or 0)+1.5+30+3+30
            if (bank.layout or any(f.height is None for f in bank.faces)
                    or sum(f.height for f in bank.faces)+reserved!=self.height):
                raise ValueError('Проверьте высоты трёх фасадов Gola с зазорами 30 и 3 мм.')
        if a:=o.alignment:
            if bool(a.lower)!=bool(a.lowerFaces) or bool(a.upper)!=(a.upperTop is not None) or not (a.lower or a.upper):
                raise ValueError('Выберите опорные фасады пенала.')
            if a.upperTop is not None and not 1.5<=self.height-a.upperTop<2.500001:
                raise ValueError('Верхний фасад пенала должен совпасть с выбранной линией.')
            if a.lowerFaces:
                gola=bool(self.front and self.front.topProfile)
                expected_gap=30 if gola else 3
                oven_gap={7:0,8:self.thickness+30 if gola else 1.5}.get(self.kitchenStandard,(30 if gola else 1.5)+18)
                if (len(a.lowerFaces)!=max(1,count) or
                    any(not 0<=low<high<=o.ovenLevel for low,high in a.lowerFaces) or
                    any(abs(low-prev[1]-expected_gap)>1 for prev,(low,_) in zip(a.lowerFaces,a.lowerFaces[1:])) or
                    abs(a.lowerFaces[-1][1]+oven_gap-o.ovenLevel)>.001 or
                    count and any(abs(b-a-face.height)>.001 for (a,b),face in zip(a.lowerFaces,self.drawerBanks[0].faces))):
                    raise ValueError('Наружные фасады и профиль пенала должны совпадать с выбранной разбивкой.')
        cargo_shelf=kind=='tall-cargo' and o.cargoMode=='shelf'
        if kind in ('tall-open','base-oven','base-dishwasher','base-drawer-unit','tall-fridge','tall-cargo') and not cargo_shelf:
            if self.front and self.front.hinges: raise ValueError('Этому модулю мебельные петли не требуются.')
        else:
            if not self.front or not self.front.hinges: raise ValueError('Выберите петли для распашных створок.')
            side=self.front.swing
            expected=({'door-upper-'+side}|({'door-lower-'+side} if not o.drawers else set()) if kind=='tall-appliance' else
                      {'door-upper-'+side} if cargo_shelf else {'door-left','door-right'} if side=='pair' else {'door-'+side})
            if cargo_shelf and (side not in ('left','right') or any(h.article!='112595' or h.push for h in self.front.hinges.values())):
                raise ValueError('Для верхней полки выберите сторону накладных петель.')
            frames=expected if kind=='tall-vitrine' else {'door-upper-'+side} if kind=='tall-appliance' and o.upperVitrine else set()
            if set(self.front.hinges)!=expected or any(bool(h.modusFrame or h.article in Z1_HINGES)!=(key in frames) or DOOR_HINGES[h.article]['kind']=='half'
                                                      for key,h in self.front.hinges.items()):
                raise ValueError('Выберите совместимые петли для каждой створки.')

    def validate_door_layout(self,zones,drawer_pulls):
        f=self.front;d=f.division;handles=f.handles or {}
        if not self.kitchenModel and self.recipe not in ('shelves','divided'):raise ValueError('Фасады задаются для шкафа.')
        def torc(key,edge):
            h=handles.get(key)
            return h and h.edge==edge and (DOOR_HARDWARE.get(h.article,{}).get('family')=='monblan'
                                          or self.dresser and isinstance(h,InsetEdgeGrip))
        middle=self.width/2
        if f.hinges or self.sections==2 and (d or any(not z[2] for z in zones)):middle=self.door_seam()
        def band(row,mode,a,b,low,high):
            if mode=='open':return []
            prefix='door-'+(row+'-' if row else '')
            if mode!='pair':return [[prefix+mode,a,b,low,high]]
            gap=4 if torc(prefix+'left','right') and torc(prefix+'right','left') else 3
            seam=self.width_seams([prefix+'left',prefix+'right'])[1] if f.widthMode else middle
            return [[prefix+'left',a,seam-gap/2,low,high],[prefix+'right',seam+gap/2,b,low,high]]
        roof=self.height-(30 if f.topProfile else 1.5)
        if self.surround and self.surround.upper and self.surround.upper.sharedFront:
            roof+=self.surround.upper.height
        if f.coverage:
            region=f.coverage
            bounds=[0,*self.door_divider_axes(),self.width]
            inner=region.supportDivider is not None
            if inner and (region.supportDivider>=self.sections-1 or self.thickness!=18):
                raise ValueError('Для выбранной области нужна существующая перегородка 18 мм.')
            left_hinge=(f.swing=='left')!=inner
            pivot=region.supportDivider+1 if inner else (0 if left_hinge else self.sections)
            a=bounds[pivot] if left_hinge else bounds[pivot]-region.span
            if a<0 or a+region.span>self.width:
                raise ValueError('Область двери выходит за границы шкафа.')
            if region.followSections is not None:
                n=region.followSections
                opposite=pivot+(n if left_hinge else -n)
                if opposite<0 or opposite>self.sections:
                    raise ValueError('У двери нет выбранной секции. Перепривяжите её или задайте размеры вручную.')
                span=abs(bounds[opposite]-bounds[pivot])
                if region.span!=span or region.followLevel is None and (region.high!=self.height or region.low):
                    raise ValueError('Проверьте границы двери относительно секций.')
            if region.followLevel is not None and region.followSections!=1:
                raise ValueError('Привязка к нише доступна в одной секции.')
            if region.followLevel is not None:
                bays=self.niche_bounds(pivot if left_hinge else pivot-1,False)
                if region.followLevel>=len(bays) or bays[region.followLevel]!=(region.low,region.high):
                    raise ValueError('Проверьте границы двери относительно полок.')
            if (self.kitchenModel or self.dresser or self.desk or self.coupeMS161 or zones or self.feet and self.feet.floorGap
                    or region.high>self.height or region.span>self.width or region.low>=region.high or
                    region.span<103 or region.span>603 or region.low and region.low<30 or
                    region.high!=self.height and region.high>self.height-30):
                raise ValueError('Проверьте границы выбранной области распашного фасада.')
            leaves=band('',f.swing,a+1.5,a+region.span-1.5,region.low+1.5,region.high-1.5)
        elif f.swing in ROW_FRONT_KEYS:
            if d or self.dresser or self.kitchenModel:raise ValueError('Раскладка в ряд относится к шкафу с распашными дверями.')
            spans=self.row_door_spans()
            axes=self.door_divider_axes()
            keys=f.row_keys()
            gaps=[1.5]+[2 if torc(a,'right') and torc(b,'left') else 1.5 for a,b in zip(keys,keys[1:])]+[1.5]
            row_edges={}
            leaves=[]
            for i,(key,a,b) in enumerate(spans):
                edge=a if f.hinge_side(key)=='left' else b
                if edge not in (0,self.width) and edge not in axes:
                    raise ValueError('Для петель у выбранного края фасада нужна стойка.')
                row_edges[key]=(a,b,edge in axes)
                leaves.append([key,a+gaps[i],b-gaps[i+1],1.5,roof])
        elif d:
            left,right,y=self.facade_anchor();mid=y+self.thickness/2
            lo=band('lower',d.below,left+1.5,right-1.5,1.5,mid)
            hi=band('upper',d.above,left+1.5,right-1.5,mid,roof)
            for group,other,edge,opposite in ((lo,hi,'top','bottom'),(hi,lo,'bottom','top')):
                for leaf in group:
                    matches=[q for q in other if leaf[1]<q[2] and q[1]<leaf[2]]
                    both=torc(leaf[0],edge) and any(torc(q[0],opposite) for q in matches)
                    gap=15 if d.gola else (2 if both else 1.5) if matches or d.axisMm is not None else 1.5-self.thickness/2
                    if edge=='top':leaf[4]=mid-gap
                    else:leaf[3]=mid+gap
            leaves=lo+hi
            if d.scope!='all':
                side='right' if d.scope=='left' else 'left'
                tall=band('',side,1.5 if side=='left' else middle+1.5,middle-1.5 if side=='left' else self.width-1.5,1.5,roof)[0]
                if torc(tall[0],d.scope) and any(torc(p[0],side) for p in leaves):
                    if side=='left':tall[2]-=.5
                    else:tall[1]+=.5
                    for leaf in leaves:
                        if side=='left':leaf[1]+=.5
                        else:leaf[2]-=.5
                leaves.append(tall)
        else:leaves=band('',f.swing,1.5,self.width-1.5,1.5,roof)
        if self.dresser:
            leaves=[]
            left=0
            roof=self.height-1.5-(self.panel_thickness('top') if self.dresser.topOverhang is not None else 0)
            for i,(bay,width) in enumerate(zip(self.dresser.bays,self.clear_widths())):
                end=left+width+(self.panel_thickness('left') if i==0 else self.thickness/2)+(
                    self.panel_thickness('right') if i==self.sections-1 else self.thickness/2)
                if bay.kind in ('shelves','mixed'):
                    swing=bay.swing
                    if swing in (None,'auto'):
                        swing='pair' if end-left-3>600 else 'left' if i<self.sections/2 else 'right'
                    sides=('left','right') if swing=='pair' else (swing,)
                    gap=4 if swing=='pair' and torc(f'door-section-{i}-left','right') and torc(f'door-section-{i}-right','left') else 3
                    leaf_width=(end-left-3-gap*(len(sides)-1))/len(sides)
                    for j,side in enumerate(sides):
                        start=left+j*(leaf_width+gap)+1.5
                        leaves.append([f'door-section-{i}-{side}',start,start+leaf_width,1.5,roof])
                left=end
        configured=f.hinges or {}
        for key in self.doorFittings or {}:
            if key not in {p[0] for p in leaves} or key in configured and (configured[key].modusFrame or configured[key].article in Z1_HINGES):
                raise ValueError('Выравниватель FLAT требует глухую створку.')
        if configured.keys()-{p[0] for p in leaves}:raise ValueError('Петля относится к отсутствующей створке.')
        if f.leafGrain and (self.kitchenModel or self.dresser or self.desk or self.coupeMS161 or
                f.leafGrain.keys()-{p[0] for p in leaves} or
                any(h.modusFrame or h.article in Z1_HINGES or h.special for k,h in configured.items() if k in f.leafGrain)):
            raise ValueError('Направление текстуры можно задать для глухой створки шкафа.')
        if f.leafMaterials and (self.kitchenModel or self.dresser or self.desk or self.coupeMS161 or
                f.leafMaterials.keys()-{p[0] for p in leaves} or
                any(h.modusFrame or h.article in Z1_HINGES or h.special for k,h in configured.items() if k in f.leafMaterials)):
            raise ValueError('Выберите отдельный материал для глухой створки шкафа.')
        if f.reveals and (f.reveals.keys()-{p[0] for p in leaves} or self.kitchenModel or self.coupeMS161 or
                          self.desk or self.dresser or f.topProfile or d and d.gola):
            raise ValueError('Проверьте индивидуальные отступы накладных створок.')
        floor_gap=self.feet.floorGap if self.feet else None
        extended=False
        for key,left,right,bottom,top in leaves:
            setup=configured.get(key)
            if setup and setup.special and setup.special.production:
                if (self.kitchenModel or key in handles or key in (f.edgeProfiles or {}) or f.topProfile or
                        d and d.gola or key in (self.doorFittings or {})):
                    raise ValueError('Для специального фасада уберите ручку, профиль и выравниватель.')
                if setup.special.kind=='fold' and (self.thickness!=18 or f.swing not in ('left','right') or
                        d or self.dresser or self.desk or self.width-3+50>600 or
                        self.surround and getattr(self.surround,'right' if f.swing=='left' else 'left')):
                    raise ValueError('Для складной пары выберите одну дверь корпуса 18 мм шириной до 553 мм без планки у сгиба.')
            if setup and isinstance(setup.push,DoorPushSetting) and (key in handles or key in (f.edgeProfiles or {}) or f.topProfile and not key.startswith('door-lower-') or d and d.gola and key.startswith(('door-upper-','door-lower-'))):
                raise ValueError('Для этой створки выбран типон. Уберите ручку или профиль.')
            if setup and f.swing in ROW_FRONT_KEYS:
                inner=row_edges[key][2]
                if DOOR_HINGES[setup.article]['kind'] not in ('inset','half' if inner else 'overlay'):
                    raise ValueError('Петля должна соответствовать стойке выбранной двери.')
            if setup and setup.on_divider and not self.dresser and f.swing not in ROW_FRONT_KEYS:
                prefix=key.rsplit('-',1)[0]+'-'
                reveal=2 if DOOR_HINGES[setup.article]['kind']=='half' and torc(prefix+'left','right') and torc(prefix+'right','left') else 1.5
                if key.endswith('left'):right=middle-reveal
                else:left=middle+reveal
            if setup and DOOR_HINGES[setup.article]['kind']=='inset':
                if (setup.recess or 0)>self.depth-60:raise ValueError('Недостаточно глубины для вкладной петли.')
                if f.swing in ROW_FRONT_KEYS:
                    a,b,_=row_edges[key]
                    if a==0:left+=self.thickness
                    elif a in axes:left=a+self.thickness/2+1.5
                    if b==self.width:right-=self.thickness
                    elif b in axes:right=b-self.thickness/2-1.5
                else:
                    axes=self.door_divider_axes()
                    if left==1.5:left+=self.thickness
                    elif any(left-x in (1.5,2) for x in axes):left=middle+self.thickness/2+1.5
                    if right==self.width-1.5:right-=self.thickness
                    elif any(x-right in (1.5,2) for x in axes):right=middle-self.thickness/2-1.5
                if bottom==1.5 and self.bottomFit!='none':bottom+=self.thickness
                if top==self.height-1.5:top-=self.thickness
                if d and key.startswith('door-upper-'):bottom=max(bottom,y+self.thickness+1.5)
                if d and key.startswith('door-lower-'):top=min(top,y-1.5)
            for a,b,inside,end,start in zones:
                if d and d.axisMm is not None and a<right and b>left and key.startswith(('door-upper-','door-lower-')):
                    if start<d.axisMm<end or not inside and end>d.axisMm and d.above!='open':
                        raise ValueError('Перенесите свободный стык за пределы блока шуфляд.')
                if not inside and a<right and b>left and start<top and end>bottom:bottom=max(bottom,end+1.5)
            individual=(f.reveals or {}).get(key)
            distance=floor_gap
            if individual:
                if key in (f.edgeProfiles or {}) or setup and (setup.special or setup.modusFrame or
                        setup.article in Z1_HINGES or DOOR_HINGES[setup.article]['kind']=='inset'):
                    raise ValueError('Для рамки, профиля или вкладной двери нужны штатные отступы.')
                if individual.floorGap is not None:
                    distance=individual.floorGap
                    if (not self.feet or self.feet.article in DECOR_FEET or distance>self.feet.height or
                            self.feet.article=='118779' and distance and floor_gap is None or
                            key.startswith('door-upper-') or bottom>10):
                        raise ValueError('Проверьте отступ двери от пола и высоту опор.')
                left+=(individual.left or 1.5)-1.5
                right-=(individual.right or 1.5)-1.5
                top-=(individual.top or 1.5)-1.5
                bottom+=(individual.bottom or 1.5)-1.5
            if distance==0:
                extended=True
            if distance and not key.startswith('door-upper-') and bottom<=10+self.thickness:
                if setup and (DOOR_HINGES[setup.article]['kind']=='inset' or
                              modus_frames.FACTORY.get(setup.modusFrame,{}).get('factory') in ('MF 10','MF 20')):
                    raise ValueError('Для фасада в пол нужна накладная дверь с боковым креплением.')
                if bottom<=10:
                    bottom=distance-self.feet.height
                    extended=True
            h=top-bottom
            if h<=0 and (f.coverage or d and d.axisMm is not None):
                raise ValueError('Для фасада нет места. Перенесите свободный стык.')
            if h<=0:continue
            framed=setup and (setup.modusFrame or setup.article in Z1_HINGES)
            if setup and setup.modusFrame:
                if self.thickness!=18 or key in handles or setup.on_divider and (self.sections<2 or self.kitchenModel):
                    raise ValueError('Для рамки Modus нужна совместимая стойка 18 мм и открывание за рамку.')
                modus_frames.hinge_count(setup.modusFrame,right-left,h,f.massKg,setup.modusHandle and setup.modusHandle.model_dump())
            elif framed:
                z1_hinge_count(right-left,h,f.massKg)
            if right-left>600 or not (126 if f.autoHinges or framed else 2*f.offset+64)<=h<=(modus_frames.ALL_FRAMES[setup.modusFrame]['maxH'] if setup and setup.modusFrame else 2500 if framed else 2400):
                if f.swing in ROW_FRONT_KEYS and right-left>600:
                    raise ValueError('Фасад в ряду шире 600 мм. Поставьте два фасада на широкую секцию или измените положение стойки.')
                raise ValueError('Проверьте размеры выбранной створки и отступ петель.')
            if key in handles:
                handle=handles[key]
                if framed and not isinstance(handle,FacadeProfile):
                    raise ValueError('Для рамки Z1 выберите профиль корпуса или открывание за рамку.')
                if isinstance(handle,InsetEdgeGrip):
                    handle.check_size(right-left,h,f.hinge_side(key),finished=True)
                    profiles=(f.edgeProfiles or {}).get(key) or []
                    shared=any(p.edge==handle.edge for p in profiles)
                    if (shared or f.topProfile and not key.startswith('door-lower-') and handle.edge=='top' or
                            d and d.gola and (key.startswith('door-lower-') and handle.edge=='top' or
                                              key.startswith('door-upper-') and handle.edge=='bottom')):
                        raise ValueError('Врезную ручку и профиль Gola на одном торце совместить нельзя.')
                if (f.topProfile and not key.startswith('door-lower-') and torc(key,'top') or
                        d and d.gola and (key.startswith('door-lower-') and torc(key,'top') or key.startswith('door-upper-') and torc(key,'bottom'))):
                    raise ValueError('Кромку с профилем Gola оставьте свободной от торцевой ручки.')
                if isinstance(handle,FacadeHandle):handle.check_size(right-left,h,self.body_floor+bottom)
            if any(a<right and b>left and lo<top and hi>bottom for a,b,lo,hi in drawer_pulls):
                raise ValueError('Ручка внутренней шуфляды упирается в закрытую дверь.')

        if floor_gap is not None and not extended:
            raise ValueError('Нет нижней распашной двери для фасада в пол.')

    def has_grip_at_shelf(self):
        front=self.front
        return bool(front and (front.edgeProfiles or front.division and front.division.gola or
                               any(isinstance(h,FacadeProfile) for h in (front.handles or {}).values())) or
                    any(isinstance(f.handle,FacadeProfile) for b in self.drawerBanks or [] if b for f in b.faces))

    def validate_fittings(self,zones):
        if self.doorFittings and not self.front:
            raise ValueError('Выравниватель требует фасад.')
        if not self.fittings:
            return
        if self.kitchenModel or self.recipe not in ('shelves','divided') or len({f.id for f in self.fittings})!=len(self.fittings):
            raise ValueError('Проверьте список наполнения шкафа.')
        widths=self.clear_widths()
        for f in self.fittings:
            p=WARDROBE_FITTINGS.get(f.variant)
            if not p or p['mount']=='door' or f.section>=self.sections:
                raise ValueError('Проверьте артикул и секцию фурнитуры AKS.')
            bounds=self.niche_bounds(f.section,True)
            slot=niche_slot(f.section,f.level)
            banks=self.drawerBanks or []
            bank=bank_in_opening(banks,f.section,f.level,f.column,f.opening)
            if f.level>=len(bounds) or bank:
                raise ValueError('Для механизма AKS нужна свободная ниша.')
            z=zones.get(slot)
            width=widths[f.section]
            if z:
                low,high,width=z.hardware_space(bounds[f.level],self.thickness,width,f)
                if z.postRanges or z.branches:
                    y=low+f.offset if p['mount'] in ('bottom','tray') else high-f.offset
                    if y+p['bounds'][0][1]-p['anchor'][1]<low-.05 or y+p['bounds'][1][1]-p['anchor'][1]>high+.05:
                        raise ValueError('Механизм AKS выходит за высоту проёма у перегородки.')
            elif f.column is not None or f.opening is not None or f.bridge or f.nested is not None:
                raise ValueError('Для механизма указана отсутствующая колонка.')
            if p.get('span') and not p['span'][0]<=width<=p['span'][1]:
                raise ValueError('Ширина ниши вне диапазона '+p['name']+'.')
            lo,hi=p['bounds']
            if f.axisX is not None:
                if (p['mount'] not in ('top','bottom') or p.get('span')
                        or f.axisX+lo[0]-p['anchor'][0]<-.05 or f.axisX+hi[0]-p['anchor'][0]>width+.05):
                    raise ValueError('Проверьте установочную ось механизма слева.')
            if f.travelMm is not None and p['category'] not in ('hangers','ties','trousers','trays'):
                raise ValueError('Укажите прямой ход только у выдвижных механизмов.')
            if not p.get('span') and hi[0]-lo[0]>width+.05 or hi[2]-lo[2]>self.depth+.05:
                raise ValueError('Механизм AKS выходит за границы ниши.')
            if f.offset and p['mount'] in ('bottom','top','spanTop'):
                raise ValueError('Высота механизма задана монтажной плоскостью.')
            if f.lockHeight and p['mount'] in ('bottom','top','spanTop'):
                raise ValueError('Высота крепления уже зафиксирована опорной панелью.')
            if f.lockDepth and f.frontInset is None:
                raise ValueError('Укажите отступ для фиксации глубины механизма.')
            if f.circuit and (p.get('category') != 'rods' or p.get('lightSystem') not in LIGHTING):
                raise ValueError('Для этой модели не подтверждён комплект подсветки.')

    def upper_rod_posts(self):
        """Real supports measured from the left outside edge of the cabinet."""
        u=self.surround.upper
        posts={}
        if not u.openFront:
            if u.opening=='lift':
                for _,_,host,x,_,_,_ in rod_lift_mounts(u,self.width):
                    if 0<x<self.width:
                        posts[host]=x
            elif u.leaves==3:
                posts['mezz-divider-1']=(self.width+1)//3
            elif u.leaves==4:
                posts['mezz-divider']=(self.width+1)//2
        if u.followDividers:
            offsets=self.door_divider_axes()
        elif u.postOffsets:
            offsets=u.postOffsets
        else:
            offsets=[]
            if u.divider and (u.openFront or u.leaves!=3):
                posts['mezz-divider']=self.width/2
        for i,x in enumerate(offsets):
            if x not in posts.values():
                posts['mezz-divider-own-'+str(i)]=x
        prefix='' if u.sharedSides else 'mezz-'
        return [(prefix+'left',9),*sorted(posts.items(),key=lambda row:row[1]),(prefix+'right',self.width-9)]

    def upper_rod_widths(self):
        marks=[x for _,x in self.upper_rod_posts()]
        return [b-a-18 for a,b in zip(marks,marks[1:])]

    def validate_upper_rods(self):
        u=self.surround and self.surround.upper
        if not u or not u.rods:
            return
        if self.gluedPanels or any(k in (self.partFits or {}) for k in ('left','right','top')):
            raise ValueError('Штанга антресоли требует штатных боковин и крыши.')
        if self.kitchenModel or not u.openFront and u.projection is not None:
            raise ValueError('Для штанги выберите открытую антресоль или фасад без выноса.')
        widths=self.upper_rod_widths()
        if min(widths)<100 or any((u.shelfCounts or [])[len(widths):]):
            raise ValueError('Проверьте стойки и полки антресоли.')
        rear=ceil(u.groove.offset+u.groove.width) if u.groove else self.rear_clearance if self.back else 18
        depth=(u.bodyDepth or self.depth)-rear
        front=120 if not u.openFront or u.sharedFront else 0
        ids={r.id for r in self.rods or []}
        installed=[]
        for r in u.rods:
            product=ROD_CATALOGUE.get(r.article)
            n=u.shelfCounts[r.section] if r.section<len(u.shelfCounts or []) else 0
            if not product or r.id in ids or r.section>=len(widths) or widths[r.section]%1 or r.level>n:
                raise ValueError('Проверьте модель и проём штанги антресоли.')
            if r.circuit and product.get('lightSystem') not in LIGHTING:
                raise ValueError('Для этой штанги антресоли подсветка в каталоге не указана.')
            ids.add(r.id)
            free=u.height-36-18*n
            shelves=(u.shelfHeights or {}).get(str(r.section)) or [
                18*j+int(free*(j+1)/(n+1)+0.5) for j in range(n)]
            low=shelves[r.level-1]+18 if r.level else 0
            high=shelves[r.level] if r.level<n else u.height-36
            y=high-r.offset if r.anchor=='top' else low+r.offset
            z=r.fromBack if r.fromBack is not None else depth/2
            y0,y1,z0,z1=product['bounds']
            if y+y0<low or y+y1>high or z+z0<0 or z+z1>depth-front:
                raise ValueError('Штанга антресоли выходит за пределы проёма.')
            for other,oy,oz,p in installed:
                if abs(other.section-r.section)>1:
                    continue
                if any((oy+dy-y-ey)**2+(oz+dz-z-ez)**2<3.5**2
                       for dy,dz in p['holes'] for ey,ez in product['holes']):
                    raise ValueError('Отверстия держателей штанг антресоли совпадают.')
                a,b=(v['family']=='round' for v in (p,product))
                if other.section==r.section and abs(oy-y)<(12.5 if a else 15)+(12.5 if b else 15) and abs(oz-z)<(12.5 if a else 7.5)+(12.5 if b else 7.5):
                    raise ValueError('Штанги антресоли пересекаются.')
            installed.append((r,y,z,product))

    def validate_rods(self,zones):
        self.validate_upper_rods()
        if not self.rods:
            return
        if self.recipe not in ('shelves','divided') or len({r.id for r in self.rods})!=len(self.rods):
            raise ValueError('Проверьте штанги в шкафу.')
        banks=self.drawerBanks or []
        for r in self.rods:
            profile=ROD_CATALOGUE.get(r.article)
            if not profile or r.section>=self.sections:
                raise ValueError('Проверьте артикул и секцию штанги.')
            if r.circuit and profile.get('lightSystem') not in LIGHTING:
                raise ValueError('Для этой штанги не подтверждён комплект подсветки.')
            rooms=self.niche_bounds(r.section,True)
            slot=niche_slot(r.section,r.level)
            old=banks[niche_slot(r.section,0)] if len(banks)>niche_slot(r.section,0) else None
            bank=bank_in_opening(banks,r.section,r.level,r.column,r.opening)
            if r.level>=len(rooms) or bank or (old and not old.layout):
                raise ValueError('Для штанги нужна свободная ниша.')
            low,high=rooms[r.level]
            zone=zones.get(slot)
            if zone:
                low,high,_=zone.hardware_space(rooms[r.level],self.thickness,self.clear_widths()[r.section],r)
                height=high-low
            else:
                if r.column is not None or r.opening is not None or r.bridge or r.nested is not None:
                    raise ValueError('Для штанги указан отсутствующий проём.')
                height=high-low
            # A grip can raise the upper boundary by at most one extrusion height.
            # The saved scene below checks the actual room between the installed panels.
            if self.has_grip_at_shelf():
                height+=73
            y=height-r.offset if r.anchor=='top' else r.offset
            min_y,max_y,min_z,max_z=profile['bounds']
            back=self.rear_clearance+(self.thickness if self.bottomFit=='none' and self.sections>1 else 0)
            front=(self.dividerSetback or self.shelfSetback) if zone else (self.dividerSetback or 1) if self.sections>1 else 0
            usable=self.depth-back-(100 if self.coupeMS161 else front)
            z=usable/2 if r.fromBack is None else r.fromBack
            if y+min_y<0 or y+max_y>height or z+min_z<0 or z+max_z>usable:
                raise ValueError('Держатель штанги выходит за внутренние границы ниши.')

    @model_validator(mode='after')
    def section_layout(self):
        if self.builtIn:
            removed=set(self.builtIn.omit)
            wall=bool({'left','right'} & removed)
            if self.front and (wall or self.front.topProfile or self.front.edgeProfiles or self.front.division and self.front.division.gola):
                raise ValueError('Для фасадов встроенного шкафа оставьте обе боковины и проверьте профиль.')
            if self.feet and (wall or 'bottom' in removed):
                raise ValueError('Для опор оставьте дно и обе боковины.')
            if any(r.section==0 and 'left' in removed or r.section==self.sections-1 and 'right' in removed for r in self.rods or []):
                raise ValueError('Для штанги нужны две стойки.')
            if (self.recipe not in ('shelves','divided') or len(removed)!=len(self.builtIn.omit)
                    or self.kitchenModel or self.desk or self.dresser or self.coupeMS161
                    or self.workshop or self.surround or self.liftFront or self.hanger
                    or self.gluedPanels or self.back or self.backMount or self.backThickness or self.backGrid or self.backPanels
                    or self.topFit or self.bottomFit in ('none','overlay') or self.fittings
                    or any(self.drawerBanks or []) or self.nichePanels or self.nicheSplits):
                raise ValueError('Проверьте заднюю стенку, механизмы и обрамление встроенного шкафа.')
            if len(removed)==4 and self.sections==1 and not self.shelves:
                raise ValueError('Для встроенного изделия добавьте полку или перегородку.')
            if any(removed.intersection(data or {}) for data in (self.partFits,self.lighting,self.cutouts,self.machining)):
                raise ValueError('У исключаемой детали есть индивидуальные настройки.')
            for section,row in enumerate(self.shelfChoices or []):
                if ((section==0 and 'left' in removed or section==self.sections-1 and 'right' in removed)
                        and any(k!='board/95388' for k in row)):
                    raise ValueError('Для полок возле стены выберите плиту со стандартным зазором.')
            offsets=self.builtIn.frontOffsets or []
            if offsets and (not removed.intersection(('left','right')) or offsets!=sorted(set(offsets))
                    or offsets[-1]>=self.depth-self.shelfSetback):
                raise ValueError('Проверьте отметки опор от переднего края полки.')
        if self.coupeMS161:
            kit=self.coupeMS161
            if kit.returns:
                raise ValueError('Отбойники применяются только в отдельном проёме.')
            if (self.front or self.kitchenModel or self.desk or self.dresser or self.recipe not in ('shelves','divided')
                    or len(kit.pattern)!=len(kit.leaves) or any(b and b.kind!='internal' for b in self.drawerBanks or [])):
                raise ValueError('У шкафа-купе нет распашных дверей и наружных шуфляд.')
            if self.bottomFit=='none' and (self.feet or self.elevation):
                raise ValueError('Без дна нижняя направляющая должна опираться на пол.')
            if (self.depth<300 or self.width-2*self.thickness<500 or
                    self.height-self.thickness*(1 if self.bottomFit=='none' else 2)<500):
                raise ValueError('Проверьте размеры проёма Modus.')
        if self.front and self.front.widthMode:
            vitrine_pair = (self.kitchenModel in ('base-vitrine','wall-vitrine','tall-vitrine')
                            and self.front.swing == 'pair' and not self.front.division)
            wardrobe = not self.kitchenModel and self.recipe in ('shelves','divided')
            if self.dresser or self.desk or not (wardrobe or vitrine_pair):
                raise ValueError('Ширину створок можно задать для распашного шкафа или двухдверной витрины.')
        if self.partFits and any(fit.stock and fit.stock!=self.thickness and key in ('left','right','top','bottom') for key,fit in self.partFits.items()):
            roof_only=all(not fit.stock or fit.stock==self.thickness for key,fit in self.partFits.items() if key in ('left','right','bottom'))
            if self.feet and self.feet.toeMode!='none' and any(
                    self.feet.toeReturns in ('both',side) and self.panel_thickness(side)!=self.thickness
                    for side in ('left','right')):
                raise ValueError('Для клипсы бокового цоколя нужна боковина толщиной основной плиты.')
            if (self.kitchenModel or self.desk or self.dresser or self.coupeMS161 or self.gluedPanels
                    or self.hanger or self.surround or self.liftFront
                    or any(b and (not roof_only or not b.layout or b.kind!='internal')
                           for b in self.drawerBanks or []) or self.nichePanels
                    or self.front and (self.front.topProfile or self.front.edgeProfiles or self.front.division and self.front.division.gola)
                    or any(self.panel_thickness(key) not in (16,18,25) for key in ('left','right','top','bottom')
                           if not self.builtIn or key not in self.builtIn.omit)):
                raise ValueError('Разная толщина боковин, крыши и дна поддерживается для обычного шкафа без дополнительных механизмов.')
        if self.glueLayers and any(key not in (self.gluedPanels or []) for key in self.glueLayers):
            raise ValueError('Выберите склейку 18 + 18 мм для детали с двумя декорами.')
        if self.gluedPanels and (not (self.desk or self.dresser) or self.thickness!=18
                or len(set(self.gluedPanels))!=len(self.gluedPanels) or self.desk=='straight' and 'bottom' in self.gluedPanels):
            raise ValueError('Проверьте детали для склейки ЛДСП 18 + 18 мм.')
        if self.deskHutch and (not self.desk or self.deskHutch.width>self.width or self.deskHutch.depth>self.depth-140):
            raise ValueError('Надстройка должна помещаться на столешнице и оставлять 140 мм рабочего места перед собой.')
        if self.desk=='both':
            widths=self.clear_widths()
            banks=self.drawerBanks or []
            if (len(widths)!=3 or widths[0]!=380 or widths[2]!=380 or widths[1]<600 or len(banks)!=3 or banks[1]
                    or any(not bank or bank.kind!='external' or len(bank.faces)!=3 for bank in (banks[0],banks[2]))):
                raise ValueError('Для двух тумб нужен проём не менее 600 мм и по три шуфляды с каждой стороны.')
        pedestal=self.deskPedestal
        if (self.desk=='center')!=bool(pedestal):
            raise ValueError('Укажите настройки центральной тумбы стола.')
        if pedestal:
            widths=self.clear_widths()
            banks=self.drawerBanks or []
            if (self.thickness!=18 or not 1036<=self.width<=2000 or not 720<=self.height<=800 or not 450<=self.depth<=750
                    or len(widths)!=3 or min(widths[0],widths[2])<400 or widths[2]-widths[0] not in (0,1)
                    or widths[1]+36!=pedestal.width or len(banks)!=3 or banks[0] or banks[2] or not banks[1]):
                raise ValueError('Центральной тумбе нужны два боковых проёма от 400 мм.')
            top_thickness=self.panel_thickness('top')
            heights=pedestal.fitted_heights(self.height,top_thickness)
            bank=banks[1]
            if (bank.kind!='external' or bank.layout or [f.height for f in bank.faces]!=heights
                    or bank.bottomOffset!=self.height-top_thickness-sum(h+3 for h in heights)):
                raise ValueError('Фасады должны соответствовать настройкам центральной тумбы.')
        if self.dresser:
            bays=self.dresser.bays
            if self.kitchenModel or self.sections!=len(bays) or self.rods or self.fittings or self.doorFittings or self.nicheSplits or self.surround:
                raise ValueError('Проверьте секции и наполнение комода.')
            if self.dresser.topOverhang is not None and self.topFit!='overlay':
                raise ValueError('Крышка комода с выступом накладывается на корпус.')
            if (self.dresser.installation=='wall' and self.feet) or (self.dresser.installation=='floor' and self.elevation):
                raise ValueError('Проверьте опоры и высоту установки комода.')
            for i,bay in enumerate(bays):
                slot=niche_slot(i,0)
                bank=self.drawerBanks[slot] if self.drawerBanks and slot<len(self.drawerBanks) else None
                count=(bay.shelves or 0)+int(bay.kind=='mixed' or bay.kind=='media' and bay.clearHeight is not None)
                if self.sectionShelves is None or len(self.sectionShelves)!=len(bays) or self.sectionShelves[i]!=count:
                    raise ValueError('Количество полок не совпадает с анкетой комода.')
                if (bay.kind in ('drawers','mixed'))!=bool(bank) or bank and (bank.kind!='external' or len(bank.faces)!=bay.drawers):
                    raise ValueError('Количество наружных шуфляд не совпадает с анкетой комода.')
                if bank and any(f.system!=bay.drawerSystem for f in bank.faces):
                    raise ValueError('Система шуфляд не совпадает с наполнением комода.')
                if bay.cable and (bay.kind!='media' or not self.back):
                    raise ValueError('Для вывода кабелей нужна задняя стенка за открытой нишей.')
            if bool(self.front)!=any(b.kind in ('shelves','mixed') for b in bays):
                raise ValueError('Для секции с полками нужны дверцы.')
        if self.hanger:
            dresser=self.dresser and self.dresser.installation=='wall'
            upper=(self.kitchenModel or '').startswith('wall-')
            if not self.back or self.backThickness or not (dresser if self.hanger=='116404' else upper):
                raise ValueError('Навес не соответствует типу корпуса.')
            if dresser and self.thickness<18:
                raise ValueError('Для VOLAT INSIDE нужна боковина от 18 мм.')
            groove=self.backMount and self.backMount.kind=='groove'
            code='63467' if self.hanger=='auto' and groove and self.backMount.offset>=18 else self.hanger
            if code in ('63467','66754') and (not groove or self.backMount.offset<(16 if code=='66754' else 18)):
                raise ValueError('Проверьте отступ паза под выбранный навес.')
            if code=='84457' and self.backMount:
                raise ValueError('ПКМ-01 подходит для накладной ХДФ.')
        hood=self.kitchenHood
        if hood:
            if hood.independent and hood.construction=='through':
                raise ValueError('У цельной полки единая высота.')
            for side,plan in (hood.openings or {}).items():
                if (len(plan.gaps)>hood.levels+1 or side=='right' and not hood.independent
                        or len(set(plan.locks))!=len(plan.locks) or any(i>=len(plan.gaps) or plan.gaps[i] is None for i in plan.locks)):
                    raise ValueError('Проверьте зафиксированные проёмы у вытяжки.')
            space=self.width-hood.bay
            offset={'left':0,'right':space,'center':space//2,'custom':hood.offset}[hood.align]
            rear=(self.backMount.offset or 0)+self.backMount.width if self.backMount and self.backMount.kind=='groove' else 0
            if (self.kitchenModel!='wall-swing' or self.sections!=1 or self.shelves or self.kitchenKB or self.kitchenModusFit
                    or self.bottomFit=='overlay' or (self.lighting or {}).get('bottom')
                    or any(v and v<80+self.thickness for v in (offset,space-offset))
                    or not hood.diameter+10<=hood.channel<=hood.bay-4*self.thickness
                    or not rear+hood.diameter+self.thickness+10<=hood.coverDepth<=self.depth-5
                    or hood.rise>self.height-2*self.thickness-100
                    or hood.deviceDepth is not None and (hood.kind!='custom' or hood.deviceDepth>self.depth-self.thickness-18
                        or hood.deviceDepth+5<(hood.coverDepth-self.thickness+self.rear_clearance+1)//2+hood.diameter/2)):
                raise ValueError('Проверьте нишу вытяжки, размер канала и боковые отделения.')
        if self.kitchenVent:
            runs=self.kitchenVent.runs
            if (self.kitchenModel not in ('wall-swing','wall-loft','wall-dryer','wall-vitrine')
                    or len({r.tier for r in runs})!=len(runs)
                    or bool(hood)!=any(r.entry=='hood' for r in runs)):
                raise ValueError('Проверьте состав шкафов на пути вентиляции.')
            for r in runs:
                upper=self.surround and self.surround.upper if r.tier=='mezz' else None
                if (r.tier=='mezz' and not upper or r.entry==r.exit or r.x>self.width
                        or r.entry=='hood' and (not hood or upper or r.diameter!=hood.diameter or r.x!=offset+hood.bay/2)
                        or r.exit=='top' and (r.y!=0 or r.entry not in ('hood','bottom'))
                        or r.exit!='top' and not r.diameter/2<r.y<(upper.height if upper else self.height)-r.diameter/2
                        or r.z<r.diameter/2+3 or r.z+r.diameter/2+self.thickness+3>r.coverDepth
                        or r.outlet is not None and (r.exit!='back' or r.outlet>self.width)):
                    raise ValueError('Вырез воздуховода выходит за пределы корпуса.')
        dryer=self.kitchenDryer
        if bool(dryer)!=(self.kitchenModel=='wall-dryer'):
            raise ValueError('Укажите комплект сушки для верхнего шкафа.')
        kit=WALL_DRYERS.get(dryer.article) if dryer else None
        if dryer:
            if not kit or not self.front or self.front.offset!=130:
                raise ValueError('Проверьте размер шкафа, артикул сушки и отступ петель 130 мм.')
            if dryer.fixings is not None and (not dryer.side or len(dryer.fixings)!=dryer.count):
                raise ValueError('Укажите одно крепление для каждой боковой полки сушки.')
            extra=self.width-kit['width']
            if dryer.side:
                top=self.height-18 if dryer.full else self.height-36-dryer.gap
                if (extra<100 or dryer.full is None or not dryer.count or not dryer.full and not self.shelves
                        or top-18<78*(dryer.count+1) or self.drawerFixing=='confirmat'):
                    raise ValueError('Проверьте ширину отделения, стойку на эксцентриках и количество боковых полок.')
                if dryer.openings:
                    gaps,locks=dryer.openings.gaps,dryer.openings.locks
                    free=top-18*(dryer.count+1)-sum(v or 0 for v in gaps)
                    if (len(gaps)!=dryer.count+1 or len(set(locks))!=len(locks)
                            or any(i>=len(gaps) or gaps[i] is None for i in locks)
                            or free<60*gaps.count(None) or None not in gaps and free):
                        raise ValueError('Проверьте размеры боковых проёмов у сушки.')
            elif extra or dryer.full is not None or dryer.count is not None or dryer.openings:
                raise ValueError('При другой ширине шкафа выберите отделение с полками.')
            if (self.shelves!=int(self.height>850) or self.sectionShelves!=[self.shelves] or
                self.topGaps!=([dryer.gap] if self.shelves else None) or self.kitchenAutoShelves or
                self.shelfLevels!=([[None]] if self.shelves else None)):
                raise ValueError('Над сушкой при высоте корпуса больше 850 мм нужна одна полка с проёмом от 200 мм по высоте сушки.')
            inset=max((ceil(18+(2 if h.recess is None else h.recess)+(2 if h.push else 1))
                       for h in (self.front.hinges or {}).values() if DOOR_HINGES[h.article]['kind']=='inset'),default=0)
            free=self.depth-self.rear_clearance-inset
            lift=dryer.lift or 0
            if lift and kit['profile']:
                raise ValueError('Нижняя рама сушки должна стоять вместо дна.')
            depth=free if kit['series']=='NORWIG' else kit['depth']
            if dryer.setback is not None and not inset<=dryer.setback<=inset+free-depth:
                raise ValueError('Сушка выходит за границы полезной глубины.')
            levels=[row[0]+(0 if kit['profile'] else self.thickness)+lift for row in kit['holes']]
            upper=max(levels)
            lower=131.5+(18 if inset else 0)
            for i,h in enumerate((min(levels),upper)):
                lo=h-(15 if kit['series']=='MOUNT' else 42)
                hi=h+{'MOUNT':12,'INOX':24,'GRIDLI':45 if i else 48}.get(kit['series'],45)
                if lift and lo-25<lower<hi+25:
                    raise ValueError('Сушка пересекает нижнюю петлю.')

            issue=dryer_height_error(kit['series'], upper, self.height, inset=bool(inset),
                                     top_profile=self.front.topProfile,
                                     shelf_drop=(dryer.gap+self.thickness) if self.shelves else 0)
            if not issue:
                issue=dryer_depth_error(kit['series'],self.depth,free,kit['minDepth'],kit['maxDepth'])
            if issue:
                raise ValueError(issue)
            if kit['profile'] and self.lighting and self.lighting.get('bottom'):
                raise ValueError('Для подсветки под шкафом нужно дно из ЛДСП.')
        for slot,bank in enumerate(self.drawerBanks or []):
            if bank and bank.layout and not self.kitchenModel and not bank.series and not any(f.boxHeight or f.manualBox for f in bank.faces):
                if any(f.guideLength and not f.system for f in bank.faces):
                    raise ValueError('Для зафиксированной направляющей выберите систему шуфляды.')
            elif bank and not self.kitchenSample and (bank.series or any(f.guideLength or f.boxHeight or f.manualBox for f in bank.faces)):
                if self.kitchenModel not in ('base-drawer-unit','tall-appliance') or slot or bank.kind!='external':
                    raise ValueError('Автоподбор доступен для наружных шуфляд кухни.')
                for face in bank.faces:
                    if face.boxHeight and face.system not in ('slimbox','slimbox-push'):
                        raise ValueError('Выберите высоту борта Slimbox Evolution.')
                    if face.guideLength:
                        available=self.depth-self.rear_clearance-(4 if face.system=='slimbox-push' else 0)
                        kitchen_guide_depth(face.system,available,face.boxHeight or face.height or 0,face.guideLength)
                    if bank.series and not face.manualBox and not face.dryer:
                        if not face.system or not (face.system==bank.series or
                                bank.series in ('aq','legrabox') and face.system.startswith(bank.series+'-')):
                            raise ValueError('Проверьте серию шуфляд и ручной выбор короба.')
            if bank and bank.hidden:
                hidden=bank.hidden
                if (self.kitchenModel!='base-drawer-unit' or slot or len(bank.faces)!=2 or bank.kind!='external'
                        or bank.faces[hidden.behind].dryer or not bank.faces[hidden.behind].height):
                    raise ValueError('Скрытая шуфляда требует двух наружных фасадов и отдельного короба без сушки.')
                available=self.depth-self.rear_clearance-(0 if hidden.system.startswith('aq-') else 3)
                selector=131 if hidden.system=='slimbox-inner' else 300
                depth=kitchen_guide_depth(hidden.system,available,selector,hidden.guideLength)
                kit=metal_drawer_kit(hidden.system,depth,selector)
                if (not kit or kit['minWidth']>self.width-2*self.thickness or
                        kit['height']+3>bank.faces[hidden.behind].height):
                    raise ValueError('Недостаточно места для скрытой шуфляды.')
            if not bank or not any(f.dryer for f in bank.faces):
                continue
            if (self.kitchenModel!='base-drawer-unit' or slot or self.thickness!=18 or len(bank.faces)!=2
                    or bank.layout or bank.kind!='external' or bank.opening=='push'):
                raise ValueError('Выдвижная сушка ставится в тумбу с двумя наружными шуфлядами.')
            gola=bool(self.front and self.front.topProfile)
            reveals = self.facadeGaps if not gola else None
            low=(reveals.bottom if reveals else 1.5)+(bank.bottomOffset or 0)
            for i,face in enumerate(bank.faces):
                if not face.height:
                    raise ValueError('Проверьте высоту фасада сушки.')
                high=low+face.height
                if face.dryer:
                    kit=LOWER_DRYERS.get(face.dryer)
                    bottom=ceil(max(18,low+(25 if gola and i else 0)))
                    clearance=25 if gola and not i else 39 if getattr(face.handle,'edge',None)=='top' else 3
                    ceiling=min(self.height-(60 if gola else 21),high-clearance)
                    if (not kit or kit['width']!=self.width or face.system or face.width not in (None,self.width-(2*reveals.side if reveals else 3))
                            or self.depth-self.rear_clearance<kit['depth'] or bottom+kit['height']>ceiling):
                        raise ValueError('Проверьте артикул, размеры и свободное место для выдвижной сушки.')
                low=high+(30 if gola else reveals.between if reveals else 3)
        if self.sinkDrawer:
            from .sink_drawers import sink_plan
            if (self.kitchenModel!='base-sink' or self.kitchenBasket or self.drawerBanks or self.shelves or
                    not self.front or self.front.swing!='pair' or not self.front.topProfile or self.front.division
                    or self.front.offset!=90 or self.front.handles):
                raise ValueError('Для ящика Blum нужна тумба под мойку с парой дверей и профилем Gola.')
            sink_plan(self.width,self.height,self.depth,self.sinkDrawer.model_dump())
        basket=self.kitchenBasket
        attached=bool(basket and basket.article!='115611')
        if not basket and self.kitchenModel in ('base-basket','base-cargo','base-geo'):
            raise ValueError('Выберите комплект для выдвижного фасада.')
        if basket:
            sink=self.kitchenModel=='base-sink'
            if basket.variant:
                part=KITCHEN_PULLOUTS.get(basket.variant)
                if (not part or part['article']!=basket.article or basket.count!=1 or
                        (self.kitchenModel not in ('base-geo','base-sink') if part['series']=='GEO X' else self.kitchenModel!='base-cargo')):
                    raise ValueError('Проверьте исполнение карго или контейнеров.')
                if sink!=(basket.sinkDrop is not None):
                    raise ValueError('Для контейнеров под мойкой укажите габарит чаши с сифоном.')
                overhead=max(basket.sinkDrop or 0,117 if self.front and self.front.topProfile else 80) if sink else (
                    57 if self.front and self.front.topProfile else self.thickness)
                available=self.depth-(self.thickness if sink else self.rear_clearance)
                if self.shelves or self.width!=part['width'] or available<part['depth'] or self.height-self.thickness-overhead<part['height']:
                    raise ValueError('Не хватает места для выбранного карго или контейнеров. Проверьте ширину, глубину и высоту.')
            else:
                part=KITCHEN_BASKETS.get(basket.article)
                if self.kitchenModel!='base-basket' or not part or basket.sinkDrop is not None:
                    raise ValueError('Выберите корзину для соответствующего корпуса.')
                need=max(part['height'],part['bounds'][1][1])+(36.5 if attached and self.front and self.front.topProfile else 0)
                if (self.width!=part['width'] or self.shelves or self.depth-self.rear_clearance<part['depth'] or
                        (self.height-2*self.thickness)//basket.count<ceil(need)):
                    raise ValueError('Проверьте ширину и свободное место для выбранных корзин.')
            if attached and (not self.front or self.front.hinges or self.front.handles or self.front.autoHinges or
                    (self.front.topProfile and basket.pull) or (not self.front.topProfile and DOOR_HARDWARE.get(basket.pull,{}).get('mount')!='surface' and DOOR_HARDWARE.get(basket.pull,{}).get('family')!='monblan' and DOOR_HARDWARE.get(basket.pull,{}).get('family') not in ('insetL','insetC','insetTW'))):
                raise ValueError('Для фасада корзины выберите профиль Gola или ручку.')
            if not attached and basket.pull:raise ValueError('Для внутренней корзины ручку устанавливают на дверь.')
        if self.kitchenModusFit:
            self.kitchenModusFit.check_fit(self)
        kb=self.kitchenKB
        if kb:
            if (self.kitchenModel not in ('wall-swing','wall-vitrine','wall-dryer') or self.bottomFit=='none'
                    or self.elevation<20 or not self.front or self.front.handles or self.kitchenHandlePosition
                    or self.kitchenPullMap or self.front.topProfile or (self.lighting or {}).get('bottom')
                    or any(h.push or h.modusHandle or DOOR_HINGES[h.article]['kind']=='inset'
                           for h in (self.front.hinges or {}).values())):
                raise ValueError('Профиль KB ставится в дно верхнего шкафа вместо ручки фасада.')
            if self.thickness!=(16 if kb.sku=='KB 94' else 18) or self.thickness==16 and self.kitchenModel!='wall-swing':
                raise ValueError('KB 94 требует прямой корпус 16 мм, KB 93 и KB 97 — 18 мм.')
        self.validate_kitchen_sample()
        own = self.kitchenModel in WORKSHOP_KITCHEN
        if own != (self.workshop is not None):
            raise ValueError('Проверьте исполнение кухонного модуля.')
        if self.depth<200 and self.kitchenModel!='base-swing':
            raise ValueError('Уменьшенная глубина предусмотрена для распашной нижней тумбы.')
        if self.kitchenTallAlignment and not (self.kitchenModel or '').startswith('tall-'):
            raise ValueError('Выбор шкафа для выравнивания доступен только для кухонного пенала.')
        if self.kitchenWorktop and not (self.kitchenModel or '').startswith('base-'):
            raise ValueError('Столешница относится к нижней кухонной тумбе.')
        blind_corner=self.kitchenModel=='base-corner' and self.kitchenStandard in (4,5,6)
        if self.kitchenStandard in (4,5,6) and not blind_corner:
            raise ValueError('Это исполнение задано для угловой тумбы.')
        if self.kitchenStandard in (7,8) and self.kitchenModel!='tall-appliance':
            raise ValueError('Это исполнение задано для пенала под технику.')
        if self.kitchenStandard==9 and (self.kitchenModel!='base-drawer-unit' or not self.front
                or not self.front.topProfile or not self.workshop or self.workshop.drawers!=3):
            raise ValueError('Это исполнение задано для нижней тумбы Gola с тремя наружными шуфлядами.')
        blind_corner=blind_corner or (self.kitchenModel=='wall-corner' and self.workshop and self.workshop.cornerFinish=='vmud')
        if self.front and any((h.article in CORNER_HINGES)!=bool(blind_corner) for h in (self.front.hinges or {}).values()):
            raise ValueError('Фальшпетли устанавливаются на фальшпланку угловой тумбы.')
        if self.workshop is not None:
            self.validate_workshop()
        if single:=self.kitchenSingle:
            g=self.facadeGaps
            if (self.kitchenModel!='wall-loft' or self.kitchenLiftArticle or self.kitchenHK or self.kitchenHF or not self.front
                    or self.front.swing!='left' or self.front.division or self.shelves or self.kitchenHood
                    or self.kitchenVent or self.kitchenModusFit or self.thickness!=18 or self.surround
                    or not 336<=self.width<=1200 or self.depth<{'HK-S':200,'HK-XS':125,'HKi':271}.get(single.family,264) or not g or (g.top,g.bottom,g.side)!=(2,2,1.5)):
                raise ValueError('Проверьте корпус и зазоры одного фасада HS / HL top.')
            single_lift_parts(self.width,self.height,**single.model_dump())
        if hf:=self.kitchenHF:
            g=self.facadeGaps
            if (self.kitchenModel!='wall-loft' or self.kitchenLiftArticle or self.kitchenHK or not self.front
                    or self.front.swing!='left' or self.front.division or self.shelves or self.kitchenHood
                    or self.kitchenVent or self.kitchenModusFit or self.thickness!=18 or self.surround
                    or not 480<=self.height<=1200 or not 300<=self.width<=1200 or self.depth<264 or not g
                    or (g.top,g.bottom,g.side,g.between)!=(2,2,1.5,4)):
                raise ValueError('Проверьте корпус и зазоры двух фасадов HF top.')
            selected,_,_=hf_top_parts(self.width,self.height,hf.gramsM2,hf.handleG)
            if hf.choice not in ('auto',selected):
                raise ValueError('Уточните механизм HF top по массе двух фасадов.')
        if hk:=self.kitchenHK:
            g=self.facadeGaps
            if (self.kitchenModel!='wall-loft' or self.kitchenLiftArticle or not self.front or self.front.swing!='left'
                    or any(getattr(self.front,key,None) for key in ('hinges','handles','topProfile'))
                    or self.shelves or self.kitchenHood or self.kitchenVent or self.kitchenModusFit or self.thickness!=18
                    or not 209<=self.height<=600 or not 200<=self.width<=1200 or self.depth<261 or not g or g.top<2):
                raise ValueError('Проверьте корпус и зазоры под один фасад HK top.')
            selected=hk_top_article(self.width-2*g.side,self.height-g.top-g.bottom,hk.gramsM2,hk.handleG,self.height)
            if hk.choice not in ('auto',selected):
                raise ValueError('Уточните механизм HK top по массе фасада.')
        if self.kitchenLiftArticle and self.kitchenModel!='wall-loft':
            raise ValueError('Газлифт относится к отдельной кухонной антресоли.')
        if self.kitchenModel and not own:
            lower = self.kitchenModel.startswith('base-')
            sink = self.kitchenModel == 'base-sink'
            loft=self.kitchenModel=='wall-loft'
            if self.recipe != ('sink' if sink else 'base' if lower else 'wall') or self.sections != 1 or not self.front or not (loft or attached or self.front.hinges) or self.back == sink:
                raise ValueError('Проверьте корпус, фасады и петли кухонного модуля ИИ.')
            if loft and (self.front.hinges or self.front.handles or self.front.topProfile or self.surround):
                raise ValueError('Антресоль проектируется отдельным корпусом с подъёмным фасадом.')
            allowed_boards = (16,18) if (self.kitchenModel in ('base-swing','base-sink','wall-swing') and not kb
                              and not self.sinkDrawer and not self.kitchenBasket and not self.kitchenModusFit and not self.surround) else (16 if kb and kb.sku=='KB 94' else 18,)
            if self.thickness not in allowed_boards or self.shelves > 3 or self.width > 1200 or self.width > 600 and self.front.swing != 'pair' and not attached and not self.kitchenHK and not self.kitchenHF and not self.kitchenSingle:
                raise ValueError('Проверьте толщину корпуса, допустимы до трёх полок и до 600 мм на одну дверь.')
            if bool(self.feet) != lower or not self.allowed_caps('overlay' if lower else 'none' if dryer and kit['profile'] else None):
                raise ValueError('Проверьте дно, царги и опоры кухонного модуля ИИ.')
            if lower and (not self.joints or self.joints.top == 'none'):
                raise ValueError('Выберите крепёж царг нижнего модуля.')
            want_glass = self.kitchenModel.endswith('-vitrine')
            active = ('left','right') if self.front.swing == 'pair' else (self.front.swing,)
            for side in (() if loft or attached else active):
                fitting = self.front.hinges.get('door-'+side)
                if not fitting or bool(fitting.modusFrame or fitting.article in Z1_HINGES) != want_glass or DOOR_HINGES[fitting.article]['kind'] == 'half':
                    raise ValueError('Выберите подходящие к фасаду и боковине петли.')
            if not want_glass and any(not value.startswith('board/') for row in self.shelfChoices or [] for value in row):
                raise ValueError('Для распашного шкафа выберите полки из ЛДСП.')
        if self.overallWidth is not None:
            a = self.surround
            left, right = (18 if t and t.kind=='end' else t.width if t else 0
                           for t in ((a.left, a.right) if a else (None, None)))
            if self.width + left + right != self.overallWidth:
                raise ValueError('Ширина корпуса и боковых планок не совпадает с общей шириной шкафа.')
            if a and a.cap and a.cap.length and a.cap.length != self.width:
                if left != right or a.cap.length != self.overallWidth:
                    raise ValueError('Закладная не стыкуется с боковыми деталями. Проверьте её длину.')
        if self.overallHeight is not None and self.overallHeight!=self.assembly_top:
            raise ValueError('Общая высота от пола должна включать отметку установки, опоры, корпус, антресоль и закладную.')
        if self.surround:
            a=self.surround
            kitchen_upper=self.kitchenModel and self.kitchenModel.startswith('wall-') and not (a.left or a.right)
            if a.lower:
                lower=a.lower
                if self.kitchenModel or self.desk or self.dresser or self.coupeMS161:
                    raise ValueError('Нижняя фальшпланка относится к распашному шкафу.')
                if lower.height+(lower.gap or 0)>self.body_floor:
                    raise ValueError('Нижняя фальшпланка выходит за уровень пола.')
                if self.width-(lower.gapLeft or 0)-(lower.gapRight or 0)<100:
                    raise ValueError('Длина нижней фальшпланки должна быть не менее 100 мм.')
            if a.cap and a.cap.shape:
                cap=a.cap
                span=self.width+(sum(18 if t.kind=='end' else t.width for t in (a.left,a.right) if t) if cap.fit=='over' else 0)
                length=span-(cap.gapLeft or 0)-(cap.gapRight or 0)
                roof=a.upper.bodyDepth if a.upper and a.upper.bodyDepth else self.depth
                if self.kitchenModel or length<100 or cap.seam and cap.seam>length-100 or (cap.inset or 0)+(cap.depth or cap.stock or 18)>roof:
                    raise ValueError('Проверьте размеры и стык планок над крышей шкафа.')
            if self.thickness!=18 or self.recipe not in ('shelves','divided') and not kitchen_upper:
                raise ValueError('Фальшпланки и антресоль предназначены для шкафа из плиты 18 мм.')
            if a.upper:
                upper = a.upper
                if upper.sharedFront and (not upper.sharedSides or not upper.openFront or not self.front or
                        self.front.swing not in ('pair','left','right') or self.front.coverage or self.front.division or
                        self.front.topProfile or self.liftFront or self.dresser or self.desk or self.coupeMS161 or
                        any(h.special or h.on_divider or DOOR_HINGES[h.article]['kind']!='overlay' for h in (self.front.hinges or {}).values())):
                    raise ValueError('Для общего фасада нужны общие боковины и одна или две накладные двери на внешних стойках.')
                if self.kitchenModel and (upper.sharedSides or upper.openFront or upper.bodyDepth or upper.followDividers or upper.postOffsets or upper.shelfCounts or upper.groove):
                    raise ValueError('Индивидуальная антресоль относится к шкафу.')
                if upper.sharedSides and (self.topFit=='overlay' or self.gluedPanels or self.height+upper.height>3000):
                    raise ValueError('Для общих боковин нужна вкладная крыша и цельная плита 18 мм.')
                if upper.groove and (not self.back or self.backThickness or upper.groove.offset+upper.groove.width >= (upper.bodyDepth or self.depth)):
                    raise ValueError('Паз антресоли требует задней стенки ХДФ и достаточной глубины.')
                if upper.postOffsets:
                    edges = [9,*upper.postOffsets,self.width-9]
                    if any(b-a<118 for a,b in zip(edges,edges[1:])):
                        raise ValueError('Оставьте в каждой секции антресоли минимум 100 мм.')
                if upper.shelfCounts and any((n+1)*40+n*18>upper.height-36 for n in upper.shelfCounts if n):
                    raise ValueError('Для полок антресоли недостаточно высоты.')
            if a.upper and not a.upper.openFront and a.upper.leaves>2 and (self.kitchenModel or self.width//a.upper.leaves-3<160):
                raise ValueError('Три или четыре створки доступны для шкафа при ширине створки от 160 мм.')
            if a.upper and not a.upper.openFront and self.width/a.upper.leaves-3>(600 if a.upper.opening=='swing' else 1200):
                raise ValueError('Проверьте ширину створки антресоли.')
            if a.cap and a.cap.fit=='over':
                cap_length=self.width+sum(18 if side.kind=='end' else side.width for side in (a.left,a.right) if side)
                if cap_length>3000:
                    raise ValueError('Длина общей закладной над боковыми деталями превышает 3000 мм.')
            for side in (a.left,a.right):
                if not side:
                    continue
                if side.start=='facade' and not self.front and not any(b and b.kind=='external' for b in self.drawerBanks or []):
                    raise ValueError('Для отсчёта от фасада добавьте наружный фасад нижнего корпуса.')
                if side.split=='joint' and not a.upper:
                    raise ValueError('Для деления по стыку нужна антресоль.')
                if limits:=self.side_limits(side):
                    self.check_side_limits(side,*limits)
        if self.braceOffset is not None and (self.bottomFit!='none' or self.braceOffset+100>self.height-self.thickness):
            raise ValueError('Проверьте положение заднего ребра.')
        if self.gapLocks and (len(self.gapLocks)!=self.sections or not self.sectionShelves or any(i>self.sectionShelves[j] for j,row in enumerate(self.gapLocks) for i in row)):
            raise ValueError('Проверьте закреплённые проёмы секции.')
        if self.topGaps and len(self.topGaps)!=self.sections:
            raise ValueError('Проверьте верхние проёмы секций.')
        if self.sectionShelves and len(self.sectionShelves)!=self.sections:
            raise ValueError('Проверьте число секций.')
        if self.bottomFit=='none' and self.feet and (self.feet.article!='118779' or self.width>800 and self.width/2 not in [
                self.panel_thickness('left')+x+self.thickness/2 for x in (self.dividerPositions or [sum(self.clear_widths()[:i+1])+i*self.thickness for i in range(self.sections-1)])]):
            raise ValueError('Для выбранных опор требуется дно.')
        zones_by_slot={}
        widths=self.clear_widths()
        if self.widthLocks and (len(self.widthLocks)!=self.sections or not self.dividerPositions or
                any(n is not None and widths[i]!=n for i,n in enumerate(self.widthLocks))):
            raise ValueError('Ширина секций расходится с зафиксированными размерами.')
        for zone in self.nicheSplits or []:
            slot=niche_slot(zone.section,zone.level)
            right_slot=niche_slot(zone.section,zone.level,1)
            if slot in zones_by_slot or zone.section>=self.sections or not self.sectionShelves or zone.level>self.sectionShelves[zone.section]:
                raise ValueError('Неверная или повторяющаяся перегородка.')
            zones_by_slot[slot]=zone
            if zone.emptySide and zone.kind!='drawers':
                raise ValueError('Свободная половина предусмотрена только для ряда шуфляд.')
            if zone.kind!='shelves' and (zone.autoEnds or zone.fixing):
                raise ValueError('Крепёж перегородки полок не относится к блоку шуфляд.')
            if zone.autoEnds and (len(set(zone.autoEnds))!=len(zone.autoEnds) or
                'bottom' in zone.autoEnds and zone.level==0 or
                'top' in zone.autoEnds and zone.level==self.sectionShelves[zone.section]):
                raise ValueError('Нет полки в месте Т-образного соединения.')
            post_width=zone.postStock or 18
            if zone.postStock and (self.thickness!=16 or zone.kind!='shelves' or self.kitchenModel or
                    self.desk or self.dresser or self.coupeMS161 or self.front and (
                    self.front.topProfile or self.front.division and self.front.division.gola)):
                raise ValueError('Перегородки ниш 16 мм требуют корпуса 16 мм без профиля Gola.')
            left=zone.leftWidth or (widths[zone.section]-post_width+1)//2
            if (zone.lockedLeft and (zone.leftWidth is None or zone.lockedRight is not None) or
                    zone.lockedRight is not None and widths[zone.section]-post_width-left!=zone.lockedRight):
                raise ValueError('Ширина ниши расходится с зафиксированным размером.')
            if min(left,widths[zone.section]-post_width-left)<100: raise ValueError('Проверьте чистые ширины ниш.')
            low,high=self.niche_bounds(zone.section,True)[zone.level]
            if zone.kind=='shelves':
                banks=self.drawerBanks or []
                if len(zone.columns or [])>2 and min(zone.spans(widths[zone.section]))<100:
                    raise ValueError('Проверьте ширину колонок.')
                if not zone.columns or zone.edge or any(
                        i<len(banks) and banks[i] and banks[i].columnOpening is None for i in (slot,right_slot)):
                    raise ValueError('Проверьте полки в разделённой нише.')
                limits=[(low,high)]*len(zone.columns)
                if zone.postRanges:
                    if (self.kitchenModel or self.desk or self.dresser or
                            self.front and (self.front.topProfile or self.front.division and self.front.division.gola) or
                            any(r.section==zone.section and r.level==zone.level
                                for r in (self.nichePanels or []))):
                        raise ValueError('Проверьте привязки механизмов и профилей при разных высотах перегородок.')
                    posts,_=zone.post_layout(low,high,self.thickness)
                    sides=[(low,high),*posts,(low,high)]
                    limits=[(max(a[0],b[0]),min(a[1],b[1])) for a,b in zip(sides,sides[1:])]
                for col,(floor,ceiling) in zip(zone.columns,limits):
                    choices=col.choices if col.choices is not None else ['board/95388']*(len(col.gaps)-1)
                    if len(choices)!=len(col.gaps)-1 or any(not shelf_valid(v,self.thickness) for v in choices):
                        raise ValueError('Проверьте материал полок колонки.')
                    if any(i>=len(col.gaps) for i in col.locks or []):raise ValueError('Проверьте закреплённые проёмы колонки.')
                    total=sum(self.thickness if v.startswith('board/') else int(v.split('/')[0]) for v in choices)
                    free=ceiling-floor-total-sum(g or 0 for g in col.gaps)
                    n=col.gaps.count(None)
                    if free<60*n or not n and free!=0:raise ValueError('Проверьте чистую высоту полок в колонке.')
                if zone.branches:
                    if (self.kitchenModel or self.desk or self.dresser or self.bottomFit=='none'
                            or self.front and (self.front.topProfile or self.front.division and self.front.division.gola)
                            or any(b.parent is None and bank_in_opening(banks,zone.section,zone.level,b.column,b.opening)
                                   for b in zone.branches)
                            or any(r.section==zone.section and r.level==zone.level
                                   for r in self.nichePanels or [])):
                        raise ValueError('Проверьте конструкцию шкафа с вложенными нишами.')
                    zone.nested_layout(widths[zone.section],low,high,self.thickness)
            elif zone.emptySide:
                banks=self.drawerBanks or []
                empty,full=(slot,right_slot) if zone.emptySide=='left' else (right_slot,slot)
                if (zone.columns or full>=len(banks) or not banks[full] or not banks[full].layout
                        or empty<len(banks) and banks[empty] or zone.emptySide=='left' and self.bottomFit=='none' and zone.level==0):
                    raise ValueError('Проверьте выбранную свободную половину ряда шуфляд.')
            elif zone.columns or not self.drawerBanks or len(self.drawerBanks)<=right_slot or not self.drawerBanks[slot] or not self.drawerBanks[right_slot]:
                raise ValueError('Для общей стойки нужны два блока шуфляд.')
        if self.clearLayout:
            for section in range(self.sections):self.niche_bounds(section,True)
        self.validate_fittings(zones_by_slot)
        self.validate_rods(zones_by_slot)
        if (self.kitchenModel or self.desk or self.dresser) and any(
                face.wood16 or face.floorStock for bank in self.drawerBanks or [] if bank for face in bank.faces):
            raise ValueError('Индивидуальная толщина стенок и дна доступна в шкафу.')
        zones=[]
        drawer_pulls=[]
        if self.drawerBanks:
            if self.recipe not in ('shelves','divided') and not own and self.kitchenSample!='drawer-doors' or len(self.drawerBanks)<self.sections:
                raise ValueError('Проверьте секции с шуфлядами.')
            occupied_banks=set()
            for slot,bank in enumerate(self.drawerBanks):
                if bank is None: continue
                address=(slot % BANK_PAGE,bank.columnOpening or 0)
                if address in occupied_banks:
                    raise ValueError('В этом проёме уже установлен блок шуфляд.')
                occupied_banks.add(address)
                if slot>=BANK_PAGE and bank.columnOpening is None:
                    raise ValueError('Для дополнительного блока нужен отдельный проём колонки.')
                if self.kitchenModel!='base-oven' and any(f.height is not None and f.height<100 for f in bank.faces):raise ValueError('Высота фасада шуфляды от 100 мм.')
                i,level,right_bank=niche_address(slot)
                if i>=self.sections or i>=len(widths):
                    raise ValueError('Ниша с шуфлядами выходит за секции шкафа.')
                w=widths[i]
                start=sum(widths[:i])+(i+1)*self.thickness
                end=start+w
                if bank:
                    zone=zones_by_slot.get(niche_slot(i,level))
                    nested=bank.columnOpening is not None
                    if nested and zone and zone.postStock:
                        raise ValueError('Для шуфляд выберите перегородки ниши 18 мм.')
                    if nested and (not zone or zone.kind!='shelves' or not bank.layout):
                        raise ValueError('Укажите проём для шуфляд внутри разделённой ниши.')
                    shared=zone is not None and (zone.kind=='drawers' or nested)
                    if right_bank and not shared:raise ValueError('Для правого блока нужна перегородка.')
                    on_right=not shared or bool(right_bank)
                    if shared and len(zone.columns or [])>2:
                        if (not nested or int(right_bank)>=len(zone.columns)
                                or self.kitchenModel or self.desk or self.dresser or self.bottomFit=='none'
                                or bank.kind!='internal' or self.front and (self.front.topProfile or self.front.edgeProfiles
                                or self.front.division and self.front.division.gola)):
                            raise ValueError('Проверьте колонку для внутренних шуфляд между целыми перегородками.')
                        spans=zone.spans(w)
                        start+=sum(spans[:int(right_bank)])+(zone.postStock or 18)*int(right_bank)
                        w=spans[int(right_bank)]
                        end=start+w
                        on_right=int(right_bank)==len(spans)-1
                    elif int(right_bank)>1:
                        raise ValueError('Для шуфляд нужна подходящая колонка.')
                    elif shared:
                        left_width=zone.leftWidth or (w-(zone.postStock or 18)+1)//2
                        if right_bank:start+=left_width+(zone.postStock or 18)
                        else:end=start+left_width
                        w=end-start
                    if level and (not bank.layout or self.drawerBanks[niche_slot(i,0)] and not self.drawerBanks[niche_slot(i,0)].layout):
                        raise ValueError('Свободное положение блока несовместимо с дополнительной нишей.')
                    if bank.layout:
                        bounds=self.niche_bounds(i,nested or bank.kind=='internal')
                        if level>=len(bounds):
                            raise ValueError('Выбранная ниша отсутствует.')
                        low,high=bounds[level]
                        if nested:
                            column=zone.columns[int(right_bank)]
                            if zone.postRanges:
                                posts,_=zone.post_layout(low,high,self.thickness)
                                edges=[(low,high),*posts,(low,high)]
                                a,b=edges[int(right_bank):int(right_bank)+2]
                                low,high=max(a[0],b[0]),min(a[1],b[1])
                            common=bank.columnOpening==len(column.gaps)-1
                            if bank.columnOpening>=len(column.gaps) or common and (level+1>=len(bounds) or high!=bounds[level][1]):
                                raise ValueError('Над шуфлядами в колонке нужна закреплённая полка.')
                            low,high=column.openings(low,high,self.thickness)[bank.columnOpening]
                            row=(self.shelfChoices[i] if self.shelfChoices else []) if common else column.choices or []
                            shelf_index=level if common else bank.columnOpening
                        else:
                            row=self.shelfChoices[i] if self.shelfChoices and i<len(self.shelfChoices) else []
                            shelf_index=level
                        if bank.coverFixing:
                            if shelf_index>=len(row) or row[shelf_index]!='board/'+bank.coverFixing:
                                raise ValueError('Над шуфлядами нужна закреплённая полка с выбранной присадкой.')
                        if bank.height!=high-low or (bank.bottomOffset or 0)!=low-(self.thickness if bank.kind=='internal' else 0):
                            raise ValueError('Размеры блока не совпадают с геометрией ниши.')
                    if (bank.shelvesBelow or 0)>(self.sectionShelves[i] if self.sectionShelves and i<len(self.sectionShelves) else self.shelves):
                        raise ValueError('Полок под блоком больше, чем полок в секции.')
                    inside=bank.kind=='internal'
                    swing=self.front.swing if self.front else None
                    left_swing=right_swing=swing
                    if self.front and self.front.division:
                        d=self.front.division
                        y=self.facade_anchor()[2]
                        mode=d.above if (self.thickness if inside else 0)+(bank.bottomOffset or 0)>=y else d.below
                        if d.scope in ('all','left'):left_swing=mode
                        if d.scope in ('all','right'):right_swing=mode
                    left=18 if inside and not right_bank and i==0 and left_swing in ('left','pair') else 0
                    right=18 if inside and on_right and i==self.sections-1 and right_swing in ('right','pair') else 0
                    if swing in ROW_FRONT_KEYS:
                        axes=[0,*self.door_divider_axes(),self.width]
                        spans=self.row_door_spans()
                        left=18 if inside and not right_bank and any(a==axes[i] and self.front.hinge_side(key)=='left' for key,a,b in spans) else 0
                        right=18 if inside and on_right and any(b==axes[i+1] and self.front.hinge_side(key)=='right' for key,a,b in spans) else 0
                    if self.front and self.front.hinges:
                        for side in ('left','right'):
                            band=''
                            if self.front.division and self.front.division.scope in ('all',side):
                                band='upper-' if (self.thickness if inside else 0)+(bank.bottomOffset or 0)>=y else 'lower-'
                            setup=self.front.hinges.get('door-'+band+side)
                            if setup and setup.on_divider:
                                if side=='left':left=0
                                else:right=0
                                mode=left_swing if side=='left' else right_swing
                                if inside and self.front.fitInternalHinges and mode in (side,'pair'):
                                    post=self.door_divider_axes().index(self.door_seam())
                                    if side=='left' and i==post and on_right:right=18
                                    if side=='right' and i==post+1 and not right_bank:left=18
                    if bank.swingPads:
                        if self.kitchenModel or self.coupeMS161 or self.desk or self.dresser:
                            raise ValueError('Выберите проставки для выбранного типа корпуса.')
                        for hand in ('Left','Right'):
                            if not getattr(bank.swingPads,'extra'+hand):
                                continue
                            side=hand.lower()
                            width=getattr(bank.swingPads,side+'Width')
                            if (bank.swingPads.mirror or getattr(bank.swingPads,side)!='return' or
                                    not width or width!=getattr(bank,'spacer'+hand+'Mm')):
                                raise ValueError('Проверьте выбранную вручную проставку и её ширину.')
                            if hand=='Left':left=18
                            else:right=18
                        mirror=bank.swingPads.mirror and bool(left)!=bool(right)
                        if mirror:
                            if bank.spacerLeftMm!=bank.spacerRightMm:
                                raise ValueError('Зеркальные проставки должны совпадать.')
                            left=right=18
                        for side,seat,installed in [('left',left,bank.spacerLeftMm),('right',right,bank.spacerRightMm)]:
                            mode=getattr(bank.swingPads,side)
                            request=getattr(bank.swingPads,side+'Width')
                            if (getattr(bank.swingReturn,side,None)!=installed or
                                seat and not mirror and (mode=='straight' and installed or mode=='return' and not installed or
                                                        installed and request and request!=installed)):
                                raise ValueError('Проверьте выбранный тип и ширину планки проставки.')
                        if bank.hingeInsetMm and bank.swingPads.inset and bank.hingeInsetMm!=bank.swingPads.inset:
                            raise ValueError('Проверьте заданный отступ за петлями.')
                    elif bank.swingReturn is not None:
                        if (self.kitchenModel or self.coupeMS161 or self.desk or self.dresser or
                                bool(left)!=bool(bank.spacerLeftMm) or bool(right)!=bool(bank.spacerRightMm)):
                            raise ValueError('Г-образные проставки должны стоять со стороны петель.')
                    if bank.spacerLeftMm or bank.spacerRightMm:
                        if (not inside or self.coupeMS161 or
                                not self.front and not (bank.swingPads and (bank.swingPads.extraLeft or bank.swingPads.extraRight)) or
                                bank.spacerLeftMm and not left or bank.spacerRightMm and not right):
                            raise ValueError('Проставки нужны только со стороны петель внутренних шуфляд.')
                        left, right = bank.spacerLeftMm or left, bank.spacerRightMm or right
                    pads=(bank.coupeLeft,bank.coupeRight)
                    heel_left=bank.coupeLeft==50 and not getattr(bank.coupeReturn,'left',None)
                    heel_right=bank.coupeRight==50 and not getattr(bank.coupeReturn,'right',None)
                    if any(pads):
                        if not self.coupeMS161 or not inside or ((heel_left or heel_right) and self.thickness!=18):
                            raise ValueError('Проверьте проставки и толщину стоек шкафа-купе.')
                        left,right=bank.coupeLeft or 0,bank.coupeRight or 0
                        if ((heel_left and i==0 and not right_bank and self.panel_thickness('left')!=18)
                                or (heel_right and i==len(widths)-1 and (not shared or right_bank)
                                    and self.panel_thickness('right')!=18)):
                            raise ValueError('Для проставки в торец нужна боковина 18 мм.')
                        if w-left-right<163:
                            raise ValueError('После установки проставок недостаточно места для направляющих.')
                    coverage_left=self.panel_thickness('left') if i==0 else self.thickness/2
                    coverage_right=self.panel_thickness('right') if i==self.sections-1 else self.thickness/2
                    max_width=(w-left-right if inside else w+coverage_left+coverage_right)-3
                    if shared:
                        outer=0 if inside else self.thickness*(1 if (not right_bank and i==0 or right_bank and i==self.sections-1) else .5)
                        max_width=w-left-right+(0 if nested else outer+(9 if zone.edge=='overlay' else 0))-3
                    if self.drawerFixing and bank.layout:
                        for index in [shelf_index,*([shelf_index-1] if shelf_index else [])]:
                            part_key=f'shelf-niche-{i}-{level}-{int(right_bank)}-{index}' if nested else f'shelf-{i}-{index}'
                            fit=(self.partFits or {}).get(part_key)
                            fastening=(fit.shelfFixing if fit else None) or self.drawerFixing
                            if index>=len(row) or row[index]!='board/'+fastening:raise ValueError('Закрепите ограничивающие полки шуфляд.')
                    depth=self.depth-self.rear_clearance-((bank.hingeInsetMm or 3)+18 if inside else 0)-(100 if self.coupeMS161 else 0)-(18 if heel_left or heel_right else 0)
                    aligned=self.workshop and self.workshop.alignment and self.workshop.alignment.lowerFaces
                    reveals = (self.facadeGaps if self.kitchenModel=='base-drawer-unit' and not inside
                               and not bank.layout and not aligned and not (self.front and self.front.topProfile) else None)
                    if reveals:
                        max_width += 3 - 2*reveals.side
                    if bank.perimeter:
                        if not bank.layout or self.kitchenModel or self.dresser or self.desk:
                            raise ValueError('Зазоры по контуру доступны для блоков в нишах шкафа.')
                        max_width+=3-bank.reveal('left')-bank.reveal('right')
                        if max_width<40:
                            raise ValueError('Слишком большие боковые зазоры шуфляд.')
                    span=bank.span(bool(aligned) or self.kitchenStandard in (7,8), reveals)
                    individual = any(f.guide for f in bank.faces)
                    if individual and (self.kitchenModel or self.dresser or self.desk):
                        raise ValueError('Индивидуальные направляющие предусмотрены для ниш шкафа.')
                    guides = [(f.guide or bank) for f in bank.faces if not f.system] if individual else [bank]
                    for guide in guides:
                        if guide.railLength:
                            required=guide.railLength+(3 if guide.railFamily=='concealed' else 5)+(4 if inside and guide.opening=='push' else 0)
                            if depth<required:
                                raise ValueError(f'Секция {i+1} · не хватает глубины для зафиксированной направляющей {guide.railLength} мм.')
                        if guide.railFamily=='concealed':
                            push=guide.opening=='push'
                            if depth-(4 if inside and push else 0)<303 or w-left-right<(226 if push else 200) or push and w-left-right>1206:
                                raise ValueError(f'Секция {i+1}: недостаточно места для выбранной направляющей PRIME.')
                    if bank.swingPads:
                        for side,pad in [('left',left),('right',right)]:
                            post=getattr(bank.swingPads,side+'Depth')
                            if pad and post and not mirror and (post>depth or any(g.railLength and post<g.railLength for g in guides)):
                                raise ValueError('Проверьте глубину опоры направляющей.')
                    top=(bank.bottomOffset or 0)+span+(self.thickness if inside else 0)
                    ceiling=self.height-(self.panel_thickness('top') if inside or self.desk and self.gluedPanels else 0)
                    if top>ceiling or w-left-right<163 or depth<255:
                        raise ValueError(f'Секция {i+1}: блоку AKS недостаточно места.')
                    if any(f.width is not None and f.width>max_width for f in bank.faces):
                        raise ValueError(f'Секция {i+1}: фасад шире проёма.')
                    if any(face.handle for face in bank.faces):
                        total=span
                        if bank.layout:
                            remaining=bank.face_space(total)
                            automatic=round(remaining-sum(face.height or 0 for face in bank.faces),3)
                        else:
                            automatic=total-bank.clearance(reveals)-sum(face.height or 0 for face in bank.faces)
                        heights=(divided_panel_lengths(remaining,len(bank.faces)) if bank.layout=='equal' else
                                 [face.height if face.height is not None else automatic for face in bank.faces])
                        rounding=round(remaining-sum(heights),3) if bank.coverFixing else 0
                        y=top-total+(reveals.bottom if reveals else bank.reveal('bottom'))+rounding
                        for face,height in zip(bank.faces,heights):
                            if isinstance(face.handle,InsetEdgeGrip):
                                face.handle.check_size(face.width or max_width,height,finished=True)
                            if isinstance(face.handle,FacadeHandle):
                                face_width=face.width or max_width
                                face.handle.check_size(face_width,height,self.body_floor+y)
                                if inside and self.front:
                                    cx=(start+left+end-right+bank.reveal('left')-bank.reveal('right'))/2
                                    if shared:cx+=(9 if zone.edge=='overlay' else 0)*(-.5 if right_bank else .5)
                                    drawer_pulls.append(face.handle.bounds(cx-face_width/2,y,face_width,height,self.body_floor))
                            y+=height+((face.gapAfter if face.gapAfter is not None else bank.gap) if bank.layout else reveals.between if reveals else 3)
                    zones.append((start,end,inside,top,top-span))
            if not own and self.front and self.front.swing not in ROW_FRONT_KEYS and not self.front.division and not self.front.hinges and not self.front.widthMode and any(not z[2] for z in zones):
                pair=self.front.swing=='pair'
                seam=(self.thickness*1.5+widths[0] if pair and self.sections==2 else self.width/2)
                spans=[(1.5,seam-1.5),(seam+1.5,self.width-1.5)] if pair else [(1.5,self.width-1.5)]
                for left,right in spans:
                    covered=[z for z in zones if min(right,z[1])>max(left,z[0])]
                    bottom=max((z[3] for z in covered if not z[2]),default=0)
                    height=self.height-3-bottom
                    if bottom and any(z[2] and z[4]<bottom for z in covered):
                        raise ValueError('Разделите створки по секциям шуфляд.')
                    if height>0 and (right-left>600 or not (126 if self.front.autoHinges else 2*self.front.offset+64)<=height<=2400):
                        raise ValueError('Проверьте размеры створки над блоком шуфляд.')
        floor_gap=self.feet.floorGap if self.feet else None
        if floor_gap is not None and (not self.front or self.kitchenModel or self.coupeMS161 or self.dresser or self.desk):
            raise ValueError('Фасад в пол доступен для распашного шкафа на опорах.')
        if self.feet and (self.feet.toeMode or self.feet.toeReturns) and (self.kitchenModel or self.coupeMS161 or self.desk):
            raise ValueError('Режим планок относится к шкафам и комодам.')
        if self.feet and self.feet.plinthMaterial=='front' and self.thickness!=18:
            raise ValueError('Материал фасадов для цоколя должен совпадать по толщине с корпусом.')
        if attached or own or self.kitchenModel=='wall-loft':
            pass  # These modules define the front geometry independently of the standard swing doors.
        elif self.front and (floor_gap is not None or self.front.coverage or self.front.leafMaterials or self.front.leafGrain or self.front.reveals or self.front.widthMode or self.front.swing in ROW_FRONT_KEYS or self.front.division or self.front.topProfile or self.front.handles or self.front.hinges or drawer_pulls or
                             self.surround and self.surround.upper and self.surround.upper.sharedFront):
            self.validate_door_layout(zones,drawer_pulls)
        elif self.front and not any(b and b.kind=='external' for b in self.drawerBanks or []):
            count = 2 if self.front.swing=='pair' else 1
            width = (self.width-3*count)/count
            if self.recipe not in ('shelves','divided') or width>600 or self.height-3>2400 or self.height-3<(126 if self.front.autoHinges else 2*self.front.offset+64):
                raise ValueError('Проверьте габариты створки и отступ петель.')
        if self.backMount:
            b=self.backMount
            if b.layout and (b.kind=='groove')!=(b.layout in ('sides','perimeter')):
                raise ValueError('Выбранная обработка не соответствует посадке задней стенки.')
            kitchen_back = own or self.kitchenModel in ('base-cargo','base-geo','base-basket','base-swing','base-vitrine','wall-swing','wall-dryer','wall-vitrine','wall-loft')
            if kitchen_back and self.recipe=='base' and b.layout=='perimeter' and (b.offset or 0)+b.width>=80:
                raise ValueError('Паз выходит за глубину задней царги 80 мм.')
            if not self.back or self.backThickness or (self.recipe not in ('shelves','divided') and not kitchen_back) or b.depth>=self.thickness or (b.offset or 0)+b.width>=self.depth or (b.kind=='rabbet' and b.offset) or (b.kind=='groove' and b.offset is None):
                raise ValueError('Проверьте параметры посадки ХДФ 3 мм.')
            if b.edges:
                if (not b.layout or self.kitchenModel or self.desk or self.dresser or self.coupeMS161 or self.hanger or
                        self.surround and self.surround.upper and self.surround.upper.sharedSides):
                    raise ValueError('Отдельные размеры выборок недоступны для этой посадки ХДФ.')
                sheet=4 if self.workRules and self.workRules.rear and self.workRules.rear.thickness==4 else 3
                plane=(b.offset or 0)+b.width
                keys={'left','right'} if b.layout in ('perimeter','sides','both') else {b.layout}
                if b.layout=='perimeter':
                    keys.add('top')
                    if self.bottomFit!='none':
                        keys.add('bottom')
                for key,cut in b.edges.items():
                    start=cut.offset or 0
                    if (key not in keys or cut.depth>=self.panel_thickness(key) or (cut.offset is not None)!=(b.kind=='groove') or
                            b.width<sheet or start>plane-sheet or start+cut.width<plane or start+cut.width>=self.depth):
                        raise ValueError('Выборка должна вмещать ХДФ на общей плоскости установки.')
        if self.backGrid is not None:
            if (not self.back or self.backThickness or self.backMount or self.backDivider is not None
                    or self.backPanels or self.kitchenModel or self.desk or self.dresser or self.coupeMS161
                    or not (self.backGrid.x or self.backGrid.y)):
                raise ValueError('Выберите накладную заднюю стенку ХДФ для разрезов.')
            for seams,extent in ((self.backGrid.x,self.width-2),(self.backGrid.y,self.height-2)):
                limits=[0,*seams,extent]
                if any((v*2)%1 for v in seams) or any(b-a<100 for a,b in zip(limits,limits[1:])):
                    raise ValueError('Размер части ХДФ от 100 мм, шаг 0,5 мм.')
        if self.backPanels is not None:
            if (self.recipe!='divided' or not self.back or self.backThickness or self.backMount or
                    self.backDivider is not None or self.kitchenModel or self.desk or self.dresser or self.coupeMS161 or
                    len(self.backPanels)!=self.sections or all(x=='open' for x in self.backPanels) or
                    'body' in self.backPanels and self.thickness not in (16,18)):
                raise ValueError('Проверьте накладные задние стенки по секциям.')
        if self.backDivider is not None:
            if (not self.back or self.backThickness or self.recipe!='divided' or self.kitchenModel
                    or self.desk or self.dresser or self.backDivider>=self.sections-1):
                raise ValueError('Стык ХДФ возможен только на внутренней стойке распашного шкафа.')
            b=self.backMount
            if b:
                face=((b.offset or 0)+b.width if b.layout else
                      b.offset+(b.width+3)/2 if b.kind=='groove' else 0)
                if self.rear_clearance!=face:
                    raise ValueError('Для крепления стыка ХДФ стенка должна прилегать к стойке.')
        base_back = self.recipe=='base' and self.kitchenModel=='base-swing' and self.backThickness==18 and self.topFit is None
        if self.backThickness and (not self.back or (self.recipe not in ('shelves','divided') and not base_back) or self.thickness<16):
            raise ValueError('Проверьте конструкцию и толщины панелей вкладной задней стенки.')
        if (self.feet or self.topFit or self.bottomFit) and not self.kitchenModel and self.recipe not in ('shelves','divided'):
            raise ValueError('Опоры и конструкция панелей задаются для шкафа.')
        cap_depth=self.depth-(self.backMount.board_trim if self.backMount else 0)
        if self.feet:
            if self.feet.toeRear or self.feet.toeSkipFront or self.feet.toeGap:
                if self.kitchenModel or self.coupeMS161 or self.desk or self.dresser:
                    raise ValueError('Независимые планки доступны для шкафа на опорах.')
                if self.feet.toeReturns and self.bottomFit=='overlay':
                    raise ValueError('Для бокового цоколя выберите дно между стойками.')
                if self.feet.toeRear and not self.feet.positions:
                    radius=max(30,PLINTH_FEET[self.feet.article]['radius'])
                    if (self.depth-cap_depth+self.feet.rear<self.thickness+radius or
                            cap_depth-self.feet.front-self.feet.rear<2*radius):
                        raise ValueError('Проверьте отступ задних опор и диаметр монтажной площадки.')
            if cap_depth-self.feet.front-self.feet.rear<20:
                raise ValueError('Не помещаются два ряда опор.')
            if (self.feet.article=='118779' and self.bottomFit=='none'
                    and inner_foot_pairs(self.width,self.sections,self.feet.layout)
                    and any(self.panel_thickness(side)!=self.thickness for side in ('left','right'))):
                # Automatic rows start at the cut-back bottom edge. Manual
                # offsets always start at the corresponding outer case edge.
                positions=self.feet.positions or {}
                rear=positions.get('mr')
                front=positions.get('mf')
                rear_mm=rear.z if rear and rear.z is not None else self.depth-cap_depth+self.feet.rear
                front_mm=front.z if front and front.z is not None else self.feet.front
                low=self.rear_clearance+self.thickness+10
                high=self.depth-(self.dividerSetback or 0)-10
                if not (low<=rear_mm<=high and low<=self.depth-front_mm<=high):
                    raise ValueError('От оси опоры М6 до каждого торца перегородки нужно не менее 10 мм.')
            if self.feet.article in PLINTH_FEET:
                if (self.feet.front<30+self.thickness or self.feet.rear<30 or cap_depth-self.feet.front-self.feet.rear<60 or
                    (self.bottomFit and (self.feet.left or self.feet.right))):
                    raise ValueError('Проверьте отступы, дно и примыкания цоколя.')
            elif (self.feet.article=='118779' and self.bottomFit!='none'
                  and (self.bottomFit=='overlay' or inner_foot_pairs(self.width,self.sections,self.feet.layout))
                  and self.panel_thickness('bottom')<=16):
                raise ValueError('Дно должно быть толще 16 мм для выбранной муфты.')
            if self.feet.positions:
                manual_foot_boxes(self)
        divider_cam_depth=216 if self.kitchenModel else 176
        if self.joints:
            if self.thickness not in (16,18,25) or self.kitchenModel and self.thickness!=18 and not (self.thickness==16 and self.kitchenModel in ('base-swing','base-sink','wall-swing','tall-storage','tall-open')) or not self.kitchenModel and self.recipe not in ('shelves','divided'):
                raise ValueError('Проверьте толщину деталей корпуса для выбранного крепежа.')
            for level in ('top','bottom'):
                minimum=divider_cam_depth if self.dresser and level=='top' else 276
                if self.kitchenModel and level=='top' and self.recipe in ('base','sink'):
                    continue
                method=getattr(self.joints,level)
                if self.assembly and method!='none':
                    paired=method.endswith('_dowel') or self.assembly.visibleLeft or self.assembly.visibleRight
                    inset=100 if method.startswith('cam') or self.assembly.visibleLeft or self.assembly.visibleRight else 70
                    if self.dresser and level=='top' and cap_depth<276:
                        inset=min(70,(cap_depth-12)//2-32)
                    span=cap_depth-(self.assembly.front or inset)-(self.assembly.rear or inset)
                    if span < (76+44*((self.assembly.count or 2)-2) if paired else 12*((self.assembly.count or 2)-1)):
                        raise ValueError('Крепёж не помещается на торце. Измените отступ или количество точек.')
                elif getattr(self.joints,level)=='cam_dowel' and cap_depth<minimum:
                    raise ValueError(f'Глубина для эксцентриков со шкантами от {minimum} мм.')
        validate_lift_settings(self.liftFront or (self.surround and self.surround.upper), self.width)
        if self.liftFront:
            lift = self.liftFront
            if (self.kitchenModel or self.desk or self.dresser or self.coupeMS161 or self.front or self.feet
                    or self.surround and self.surround.upper or self.recipe not in ('shelves', 'divided')
                    or self.thickness != 18 or self.bottomFit == 'none' or any(self.drawerBanks or [])
                    or self.elevation <= 0 or self.height != lift.height or self.shelfSetback < 52
                    or lift.opening != 'lift' or lift.leaves not in (1, 2) or not lift.push
                    or lift.openFront or lift.sharedSides or lift.frame or lift.bodyDepth or lift.postOffsets
                    or lift.followDividers or lift.shelfCounts or lift.groove or lift.projection is not None
                    or not 160 <= self.width / lift.leaves - 3 <= 1200 or self.height < 221):
                raise ValueError('Проверьте корпус, размеры и подъёмные фасады отдельной антресоли.')
        if self.dividerSetback is not None and (self.shelfSetback not in (1,5) and not self.liftFront and not (self.workRules and self.workRules.shelf) or self.recipe not in ('shelves','divided')):
            raise ValueError('Отступ полки шкафа 5 мм, внутренней стойки 1 мм. Для прежних моделей допустим отступ полки 1 мм.')
        if self.dividerPositions is not None:
            if self.recipe!='divided' or len(self.dividerPositions)!=self.sections-1:
                raise ValueError('Задайте положение каждой внутренней стойки.')
            start=0
            for end in [*self.dividerPositions,self.width-self.panel_thickness('left')-self.panel_thickness('right')]:
                if end-start-2*self.shelfGap < 100:
                    raise ValueError('Секция слишком узкая. Измените положение стойки.')
                start=end+self.thickness
        if self.dividerJoints is not None:
            if self.thickness not in (16,18,25) or self.kitchenModel and self.thickness!=18 or self.recipe != 'divided' or len(self.dividerJoints) != self.sections - 1:
                raise ValueError('Проверьте количество и толщину внутренних стоек.')
            if self.depth-self.rear_clearance-(100 if self.coupeMS161 else self.dividerSetback or 0) < divider_cam_depth and any('cam_dowel' in (row.top,row.bottom) for row in self.dividerJoints):
                raise ValueError(f'Для эксцентрика со шкантом в стойке нужна глубина от {divider_cam_depth} мм.')
        if self.shelfLevels is not None:
            if not self.sectionShelves or [len(row) for row in self.shelfLevels] != self.sectionShelves:
                raise ValueError('Проверьте число высот полок по секциям.')
            for row in self.shelfLevels:
                if any(level and level.mode=='gap' and level.mm<60 for level in row):
                    raise ValueError('Чистый проём под полкой должен быть от 60 мм.')
        if self.shelfChoices is not None:
            if not self.sectionShelves or [len(row) for row in self.shelfChoices] != self.sectionShelves:
                raise ValueError('Проверьте выбор полок по секциям.')
            if any(not shelf_valid(value,self.thickness) for row in self.shelfChoices for value in row):
                raise ValueError('Держатель не подходит к полке.')
            depth = self.depth - self.shelfSetback - self.rear_clearance - (100 if self.coupeMS161 else 0)
            for row in self.shelfChoices:
                if (('board/cam_dowel' in row or 'board/confirmat_dowel' in row) and depth < divider_cam_depth) or ('board/confirmat' in row and depth < (112 if self.kitchenModel=='base-swing' and self.depth<200 else 152)):
                    raise ValueError('Для крепежа недостаточно глубины самой полки.')
        if self.sectionShelves is not None:
            if (not self.kitchenModel and self.recipe not in ('shelves', 'divided')) or len(self.sectionShelves) != self.sections or max(self.sectionShelves) != self.shelves:
                raise ValueError('Invalid section layout')
        return self


class WardrobeRowSheet(StrictModel):
    length: int = Field(ge=1,le=12000,strict=True)
    width: int = Field(ge=1,le=12000,strict=True)
    trim: int = Field(ge=10,le=1000,strict=True)

    def contains(self,board,limit):
        length,width=self.length-2*self.trim,self.width-2*self.trim
        if board.blank_grain and board.blank_grain.axis=='width':
            length,width=width,length
        return board.blank_length_mm<=limit<=length and board.blank_width_mm<=width


class WardrobeTrimRun(StrictModel):
    limit: int = Field(ge=100,le=2780,strict=True)
    breakAfter: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)


class WardrobeRow(StrictModel):
    sheets: dict[Literal['upper','lower','cap','toe'],WardrobeRowSheet] | None = Field(default=None,min_length=1,max_length=4,exclude_if=lambda v:v is None)
    trimRuns: dict[Literal['upper','lower'],WardrobeTrimRun] | None = Field(default=None,min_length=1,max_length=2,exclude_if=lambda v:v is None)
    capGroup: UUID | None = Field(default=None, exclude_if=lambda v:v is None)
    capLimit: int | None = Field(default=None, ge=100, le=2780, strict=True, exclude_if=lambda v:v is None)
    capBreakAfter: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    plinth: Literal['shared','separate'] | None = Field(default=None, exclude_if=lambda v:v is None)
    plinthGroup: UUID | None = Field(default=None, exclude_if=lambda v:v is None)
    arranged: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    breakAfter: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    plinthLimit: int | None = Field(default=None, ge=100, le=2780, strict=True, exclude_if=lambda v:v is None)

    @model_validator(mode='after')
    def plinth_selection(self):
        for role,sheet in (self.sheets or {}).items():
            active=self.plinthLimit if role=='toe' else self.capLimit if role=='cap' else (self.trimRuns or {}).get(role)
            if not active or min(sheet.length,sheet.width)<=2*sheet.trim:
                raise ValueError('Проверьте размер листа и обрезку для общих планок ряда.')
        if bool(self.capGroup)!=bool(self.capLimit or self.trimRuns) or (self.capBreakAfter and not self.capLimit):
            raise ValueError('Укажите группу и доступную длину общей закладной.')
        if (self.plinth=='shared') != (self.plinthGroup is not None) or ((self.plinthLimit is not None or self.breakAfter) and not self.plinthGroup):
            raise ValueError('Укажите группу общего цоколя ряда.')
        return self

    wall: Literal['A','B','C','D']
    autoFront: Literal[True] | None = Field(default=None,exclude_if=lambda v:v is None)
    left: int = Field(ge=0,le=12000,strict=True)
    right: int = Field(ge=0,le=12000,strict=True)

class AssistantCarcass(StrictModel):
    placementGroup: UUID | None = Field(default=None, exclude_if=lambda v: v is None)
    row: WardrobeRow | None = Field(default=None,exclude_if=lambda v:v is None)
    name: str | None = Field(default=None,min_length=1,max_length=120,exclude_if=lambda v:v is None)
    group_id: UUID
    spec: CarcassDesign
    position: CarcassPosition


class AssistantPlan(StrictModel):
    action: Literal['create', 'update', 'clarify']
    message: str = Field(min_length=1, max_length=1200)
    spec: CarcassSpec | None

    @model_validator(mode='after')
    def complete(self):
        if (self.action == 'clarify') != (self.spec is None):
            raise ValueError('Incomplete plan')
        return self
