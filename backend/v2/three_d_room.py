"""Measured room envelope and survey, saved with the project; no production geometry."""
import base64
import binascii
from datetime import date
from io import BytesIO
from typing import Annotated, Literal

from PIL import Image
from pydantic import Field, field_validator, model_validator
from .auth_api import StrictModel

Wall = Literal['a', 'b', 'c', 'd']
FridgeKind = Literal['fridge-freestanding-single','fridge-freestanding-double','fridge-integrated-single','fridge-integrated-double','fridge-freestanding-side-by-side']
ROOM_APPLIANCES = {'radiator','gas_cooker','gas_boiler','water_heater',*FridgeKind.__args__}
FLOOR_EQUIPMENT = {'gas_cooker', *(kind for kind in FridgeKind.__args__ if kind.startswith('fridge-freestanding-'))}

class RoomDoorLeaf(StrictModel):
    hinge: Literal['start','end']
    angle: int=Field(ge=0,le=180,strict=True)
    thickness: int=Field(ge=1,le=300,strict=True)


class RoomFeature(StrictModel):
    id: str=Field(min_length=1,max_length=80)
    kind: Literal['window','door','socket','switch','water','sewer','gas','ventilation','meter','radiator','column','shaft','gas_cooker','gas_boiler','water_heater',
                  'sill','power_panel','pipe','beam','baseboard','coving','stretch_ceiling','curtain_rail','curtain'] | FridgeKind
    wall: Wall
    label: str=Field(default='',max_length=100)
    offset: int=Field(ge=0,le=12000)
    elevation: int=Field(ge=0,le=5000)
    width: int=Field(ge=1,le=12000)
    height: int=Field(ge=1,le=5000)
    projection: int=Field(default=0,ge=0,le=12000)
    wall_gap: int=Field(default=0,ge=0,le=12000)
    notes: str=Field(default='',max_length=500)
    socket_count: int=Field(default=1,ge=1,le=4,strict=True)
    mount_id: str|None=Field(default=None,min_length=1,max_length=80)
    mount_face: Literal['front','start','end']='front'
    door_leaf: RoomDoorLeaf|None=Field(default=None,exclude_if=lambda v:v is None)


class SurveyLevel(StrictModel):
    offset_mm: int = Field(ge=0, le=12000, strict=True)
    floor_delta_mm: int = Field(ge=-1000, le=1000, strict=True)
    ceiling_delta_mm: int = Field(ge=-1000, le=1000, strict=True)


OpeningWidth = Annotated[int, Field(ge=1, le=12000, strict=True)]
OpeningHeight = Annotated[int, Field(ge=1, le=5000, strict=True)]


class SurveyOpening(StrictModel):
    feature_id: str = Field(min_length=1, max_length=80)
    # Top, middle and bottom width. Left, middle and right height.
    widths_mm: tuple[OpeningWidth, OpeningWidth, OpeningWidth]
    heights_mm: tuple[OpeningHeight, OpeningHeight, OpeningHeight]


class NicheGaps(StrictModel):
    left: int = Field(ge=0, le=1000, strict=True)
    right: int = Field(ge=0, le=1000, strict=True)
    top: int = Field(ge=0, le=1000, strict=True)
    bottom: int = Field(ge=0, le=1000, strict=True)
    rear: int = Field(ge=0, le=1000, strict=True)


class SurveyNiche(StrictModel):
    # Offset to the widest envelope, from the same corner as the survey points.
    offset_mm: int = Field(ge=0, le=12000, strict=True)
    widths_mm: tuple[OpeningWidth, OpeningWidth, OpeningWidth]  # bottom, middle, top
    heights_mm: tuple[OpeningHeight, OpeningHeight, OpeningHeight]  # left, middle, right
    lean_side: Literal['left', 'right']
    gaps: NicheGaps
    assembly: Literal['upright', 'lift', 'sections', 'in_place']


class SurveyWall(StrictModel):
    wall: Wall
    levels: list[SurveyLevel] = Field(default_factory=list, max_length=8)
    openings: list[SurveyOpening] = Field(default_factory=list, max_length=24)
    niche: SurveyNiche | None = Field(default=None, exclude_if=lambda value: value is None)
    photo: str | None = Field(default=None, max_length=120000, exclude_if=lambda value: value is None)

    @field_validator('photo')
    @classmethod
    def valid_photo(cls, photo):
        if photo is None:
            return None
        prefix = 'data:image/jpeg;base64,'
        error = 'Фотография замера должна быть в JPEG и помещаться в 960 × 960 пикселей.'
        if not photo.startswith(prefix):
            raise ValueError(error)
        try:
            data = base64.b64decode(photo[len(prefix):], validate=True)
            with Image.open(BytesIO(data), formats=['JPEG']) as image:
                if max(image.size) > 960:
                    raise ValueError(error)
                image.load()
        except (binascii.Error, OSError, Image.DecompressionBombError) as exc:
            raise ValueError(error) from exc
        return photo


class SurveyConfirmation(StrictModel):
    measurer: str = Field(min_length=1, max_length=120)
    measured_on: date

    @field_validator('measurer')
    @classmethod
    def nonempty_name(cls, name):
        if not name.strip():
            raise ValueError('Укажите замерщика.')
        return name.strip()


PlanCoordinate = Annotated[float, Field(strict=True, ge=0, le=12000, allow_inf_nan=False)]


class WallContour(StrictModel):
    """Top view in mm, measured right/down from the A–D corner."""
    points: list[tuple[PlanCoordinate, PlanCoordinate]] = Field(min_length=2, max_length=64)
    closed: bool = Field(strict=True)

    @model_validator(mode='after')
    def validate_path(self):
        points = self.points
        if self.closed and len(points) < 3:
            raise ValueError('Для контура нужны три точки.')
        segments = list(zip(points, points[1:] + (points[:1] if self.closed else [])))

        def cross(a, b, c):
            return (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0])

        def meet(a, b, c, d):
            for k in (0, 1):
                if max(min(a[k], b[k]), min(c[k], d[k])) > min(max(a[k], b[k]), max(c[k], d[k])):
                    return False
            return cross(a,b,c)*cross(a,b,d) <= 0 and cross(c,d,a)*cross(c,d,b) <= 0

        for i, (a,b) in enumerate(segments):
            if (a[0]-b[0])**2 + (a[1]-b[1])**2 < 1:
                raise ValueError('Минимальная длина стены 1 мм.')
            if i or self.closed:
                prev = segments[i-1][0]
                if abs(cross(prev,a,b)) < 1e-6 and sum((prev[k]-a[k])*(b[k]-a[k]) for k in (0,1)) > 0:
                    raise ValueError('Соседние стены наложились друг на друга.')
            for j in range(i-1):
                if self.closed and i == len(segments)-1 and j == 0:
                    continue
                if meet(a,b,*segments[j]):
                    raise ValueError('Стены пересекаются.')
        if self.closed and abs(sum(a[0]*b[1]-b[0]*a[1] for a,b in segments)) < 2:
            raise ValueError('Проверьте площадь помещения.')
        return self


class MountingPoint(StrictModel):
    """A surveyed wall datum only. No tooling or drilling prescription."""
    origin: tuple[PlanCoordinate, PlanCoordinate]
    end: tuple[PlanCoordinate, PlanCoordinate]
    offset_mm: float = Field(strict=True,ge=0,le=17000,allow_inf_nan=False)
    elevation_mm: float = Field(strict=True,ge=0,le=5000,allow_inf_nan=False)
    label: str = Field(default='',max_length=60,pattern=r'^[^\x00-\x1f]*$')


class DetailedRoomSurvey(StrictModel):
    mounts: list[MountingPoint] = Field(default_factory=list,max_length=128,exclude_if=lambda v:not v)
    walls: list[SurveyWall] = Field(default_factory=list, max_length=4)
    contour: WallContour | None = Field(default=None, exclude_if=lambda value: value is None)
    confirmation: SurveyConfirmation | None = Field(default=None, exclude_if=lambda value: value is None)


def feature_box(f,room,host=None):
    """Measured XYZ envelope; mounted offsets follow the selected face, not the outer wall."""
    horizontal=f.wall in ('a','c')
    along=-(room.width if horizontal else room.depth)/2+f.offset+f.width/2
    x=room.width/2-f.projection/2-f.wall_gap if f.wall=='b' else -room.width/2+f.projection/2+f.wall_gap if f.wall=='d' else along
    z=-room.depth/2+f.projection/2+f.wall_gap if f.wall=='a' else room.depth/2-f.projection/2-f.wall_gap if f.wall=='c' else along
    w,d=(f.width,f.projection) if horizontal else (f.projection,f.width)
    if host:
        hx,_,hz,_,_,_=feature_box(host,room)
        ax,az=(1,0) if host.wall in ('a','c') else (0,1)
        nx,nz={'a':(0,1),'b':(-1,0),'c':(0,-1),'d':(1,0)}[host.wall]
        if f.mount_face=='front':
            x,z=hx+nx*host.projection/2-ax*host.width/2,hz+nz*host.projection/2-az*host.width/2
        else:
            sign=-1 if f.mount_face=='start' else 1
            x,z=hx+ax*sign*host.width/2-nx*host.projection/2,hz+az*sign*host.width/2-nz*host.projection/2
            ax,az,nx,nz=nx,nz,ax*sign,az*sign
        x+=ax*(f.offset+f.width/2)+nx*f.projection/2
        z+=az*(f.offset+f.width/2)+nz*f.projection/2
        w,d=(f.width,f.projection) if nz else (f.projection,f.width)
    return x,f.elevation+f.height/2,z,w,f.height,d

class Room(StrictModel):
    width: int=Field(default=4200,ge=1500,le=12000)
    depth: int=Field(default=3200,ge=1500,le=12000)
    height: int=Field(default=2700,ge=2000,le=5000)
    # None identifies earlier projects and does not assert that a survey took place.
    setup_complete: bool|None=None
    survey: Literal['none','present']|None=None
    features: list[RoomFeature]=Field(default_factory=list,max_length=100)
    measurements: DetailedRoomSurvey | None = Field(default=None, exclude_if=lambda value: value is None)

    @model_validator(mode='after')
    def measured_envelope(self):
        ids=set()
        for f in self.features:
            if f.id in ids:raise ValueError('Duplicate room feature id')
            ids.add(f.id)
            if f.kind != 'stretch_ceiling' and f.projection > 3000:
                raise ValueError('Выступ объекта превышает 3000 мм.')
            span=self.width if f.wall in ('a','c') else self.depth
            cross=self.depth if f.wall in ('a','c') else self.width
            if (not f.mount_id and (f.offset+f.width>span or f.projection+f.wall_gap>cross)) or f.elevation+f.height>self.height:
                raise ValueError('Room feature outside measured envelope')
            if f.kind=='shaft' and (f.elevation!=0 or f.projection<1):raise ValueError('Shaft must start at floor and have positive depth')
            if f.kind=='door' and f.elevation!=0:raise ValueError('Door must start at floor')
            if f.wall_gap and f.kind not in ROOM_APPLIANCES and f.kind!='pipe':raise ValueError('Wall gap applies only to equipment')
            if f.kind=='pipe' and f.projection<1:raise ValueError('Pipe needs a positive depth')
            if f.door_leaf and f.kind!='door':raise ValueError('Only door openings can hold a door leaf')
            if f.kind in FLOOR_EQUIPMENT and f.elevation!=0:raise ValueError('Freestanding equipment must stand on floor')
            if f.kind in ROOM_APPLIANCES-{'radiator'} and f.projection<1:raise ValueError('Equipment must have positive depth')
            if f.kind!='socket' and (f.mount_id or f.socket_count!=1 or f.mount_face!='front'):raise ValueError('Mount and count apply only to sockets')
            host=None
            if f.mount_id:
                host=next((h for h in self.features if h.id==f.mount_id and h.kind in ('shaft','column')),None)
                if host is None:raise ValueError('Socket mounting surface is missing')
                length=host.width if f.mount_face=='front' else host.projection
                if f.offset+f.width>length or f.elevation<host.elevation or f.elevation+f.height>host.elevation+host.height:raise ValueError('Socket outside mounting face')
                x,y,z,w,h,d=feature_box(f,self,host)
                if x-w/2< -self.width/2-.5 or x+w/2>self.width/2+.5 or z-d/2< -self.depth/2-.5 or z+d/2>self.depth/2+.5:raise ValueError('Socket outside room')
            if f.kind=='socket':
                x,y,z,w,h,d=feature_box(f,self,host)
                for solid in self.features:
                    if solid.kind not in ('shaft','column') or solid.projection<=0:continue
                    sx,sy,sz,sw,sh,sd=feature_box(solid,self)
                    if abs(x-sx)<(w+sw)/2-.5 and abs(z-sz)<(d+sd)/2-.5 and abs(y-sy)<(h+sh)/2-.5:raise ValueError('Socket intersects a wall protrusion')
        # Dimensions are sufficient to start; retain explicit surveys in existing projects.
        if self.setup_complete and self.survey is not None:
            if (self.survey=='present')!=bool(self.features):raise ValueError('Room survey and features disagree')
        self.validate_measurements()
        return self

    def validate_measurements(self):
        survey = self.measurements
        if survey is None:
            return
        if survey.contour and any(x > self.width or z > self.depth for x, z in survey.contour.points):
            raise ValueError('Контур выходит за габариты комнаты.')
        if survey.mounts:
            from .installation_elevations import mounting_edges
            room = dict(width=self.width,depth=self.depth,
                        measurements={'contour':survey.contour.model_dump() if survey.contour else None})
            edges = {(tuple(a),tuple(b)):length for _,a,b,_,length in mounting_edges(room)}
            seen = set()
            for m in survey.mounts:
                edge = m.origin,m.end
                if edge not in edges or m.offset_mm > edges[edge] or m.elevation_mm > self.height:
                    raise ValueError('Изменился участок или размер стены. Проверьте места крепления.')
                key = (*edge,m.offset_mm,m.elevation_mm)
                if key in seen or any(abs(v*1000-round(v*1000))>1e-6 for v in key[-2:]):
                    raise ValueError('Проверьте повторы и точность координат мест крепления.')
                seen.add(key)
        features = {feature.id: feature for feature in self.features}
        surveyed = set()
        if len({wall.wall for wall in survey.walls}) != len(survey.walls):
            raise ValueError('Стены в замере должны различаться.')
        for wall in survey.walls:
            span = self.width if wall.wall in ('a', 'c') else self.depth
            offsets = [level.offset_mm for level in wall.levels]
            if len(set(offsets)) != len(offsets) or any(offset > span for offset in offsets):
                raise ValueError('Точки перепада должны различаться и находиться на своей стене.')
            if any(self.height + level.ceiling_delta_mm - level.floor_delta_mm <= 0 for level in wall.levels):
                raise ValueError('Отметка потолка должна быть выше отметки пола.')
            if wall.niche:
                n = wall.niche
                if n.offset_mm + max(n.widths_mm) > span or max(n.heights_mm) > self.height:
                    raise ValueError('Ниша выходит за габарит помещения.')
                if n.gaps.left + n.gaps.right >= min(n.widths_mm) or n.gaps.bottom + n.gaps.top >= min(n.heights_mm):
                    raise ValueError('Монтажные зазоры превышают размер ниши.')
            for opening in wall.openings:
                feature = features.get(opening.feature_id)
                if opening.feature_id in surveyed or not feature or feature.wall != wall.wall or feature.kind not in ('window', 'door'):
                    raise ValueError('Привяжите замер к одному существующему окну или двери на выбранной стене.')
                if max(opening.widths_mm) > span or max(opening.heights_mm) > self.height - feature.elevation:
                    raise ValueError('Измеренный проём выходит за габарит помещения.')
                surveyed.add(opening.feature_id)
        if survey.confirmation and (not self.setup_complete or
                not any(wall.niche or wall.openings or len(wall.levels) >= 2 for wall in survey.walls) or
                any(len(wall.levels) == 1 for wall in survey.walls)):
            raise ValueError('Для подтверждения заполните замер ниши, проёма или минимум две отметки перепада на стене.')
