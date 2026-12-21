"""Workshop settings contain only validated choices. Never store scene positions in a profile."""
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, model_validator

from .auth_api import StrictModel


def optional():
    return Field(default=None, exclude_if=lambda value: value is None)


def mm(low, high):
    return Annotated[int, Field(strict=True, ge=low, le=high)]


class Board(StrictModel):
    id: UUID
    thickness: Literal[16, 18]


class Band(StrictModel):
    edges: str = Field(pattern=r'^[01]{4}$')
    thickness: Literal[0.4, 0.8, 1, 2, 3]


EdgeGroups = dict[Literal['side', 'base', 'partition', 'rail', 'shelf', 'drawer', 'bottom', 'back', 'front', 'trim'], Band]


class ShelfRules(StrictModel):
    setback: mm(0, 100)
    gap: mm(0, 10)
    fixing: Literal['module', '95388', 'confirmat', 'cam_dowel']
    count: Literal[4, 6, 8]
    front: mm(12, 400)
    rear: mm(12, 400)


class RearRules(StrictModel):
    # 'row' uses the existing back layout selector including manual exceptions.
    layout: Literal['row', 'overlay', 'sides', 'perimeter', 'quarter', 'board', 'module']
    thickness: Literal[3, 4, 16, 18]
    material: UUID | None = optional()
    width: float = Field(ge=3, le=12, multiple_of=.5, strict=True)
    depth: float = Field(ge=2, le=12, multiple_of=.5, strict=True)
    offset: float = Field(ge=0, le=1195, multiple_of=.5, strict=True)
    above: Literal['auto', 'board', 'hdf'] = 'auto'
    below: bool = Field(default=False, strict=True)

    @model_validator(mode='after')
    def fit(self):
        if (self.layout == 'board') != (self.thickness >= 16):
            raise ValueError('Уточните способ установки задней стенки.')
        if self.thickness < 16 and self.width < self.thickness:
            raise ValueError('Паз уже задней стенки.')
        if self.thickness != 3 and not self.material:
            raise ValueError('Выберите материал задней стенки.')
        return self


class BoxRules(StrictModel):
    family: Literal['module', 'ball', 'prime', 'prime-push', 'legrabox', 'aq', 'slimbox', 'slimbox-push']
    side: mm(0, 800)
    length: Literal[0, 250, 300, 350, 400, 450, 500, 550, 600, 650]
    clearance: mm(0, 100)
    fixing: Literal['auto', 'plank', 'cam']
    bottom: UUID | None = optional()

    @model_validator(mode='after')
    def match(self):
        heights = {'slimbox': (116, 151, 202, 230), 'slimbox-push': (116, 151, 202, 230),
                   'legrabox': (90, 177, 241), 'aq': (88, 120, 171, 203)}
        wood = self.family in ('ball', 'prime', 'prime-push')
        if self.side and not (self.side >= 70 if wood else self.side in heights.get(self.family, ())):
            raise ValueError('Проверьте высоту боковины для этой серии.')
        if self.fixing != 'auto' and not self.family.startswith('prime'):
            raise ValueError('Способ крепления фасада задаётся для PRIME.')
        if self.length and (self.family == 'module' or wood and self.length > (600 if self.family == 'ball' else 550)
                            or self.family != 'ball' and self.length == 250 or not wood and self.length == 600):
            raise ValueError('Проверьте длину направляющей.')
        return self


class WorkshopRules(StrictModel):
    shelf: ShelfRules | None = optional()
    rear: RearRules | None = optional()
    drawer: BoxRules | None = optional()


class Tier(WorkshopRules):
    body: Board | None = optional()
    depth: mm(200, 1200) | None = optional()
    height: mm(150, 3000) | None = optional()
    foot: Literal['86505','86502','88213','89160','29669','78517','69055','112374','107270','88214','57949','11100','86503'] | None = optional()
    hinge: Literal['112595', '71B3550'] | None = optional()
    push: Literal['70787','72255','72257','72258','73723','74055','82722','82723','82724','92365','115822','115823'] | None = optional()
    lift: Literal['115816','115818','115812','115813','115817','118034'] | None = optional()


class KitchenStandards(StrictModel):
    step: mm(1, 300) = 50
    apron: mm(350, 1000) | None = optional()
    worktopDepth: mm(200, 1200) | None = optional()
    projection: mm(0, 300) | None = optional()
    lower: Tier | None = optional()
    upper: Tier | None = optional()
    tall: Tier | None = optional()
    loft: Tier | None = optional()

    @model_validator(mode='after')
    def limits(self):
        for tier, low, high in ((self.lower, 200, 1100), (self.upper, 200, 2000),
                                (self.tall, 200, 3000), (self.loft, 150, 1500)):
            if tier and tier.height is not None and not low <= tier.height <= high:
                raise ValueError('Проверьте высоту корпуса.')
        return self
