"""Transport for the drilling result calculated by the private BAZIS importer."""
import hashlib
import json
import re
import secrets
from math import hypot

from pydantic import BaseModel, ConfigDict, Field, model_validator

MAX_BYTES = 8_000_000
MODULE = r'^(?:M|Ц|СТ)[1-9][0-9]{0,4}$'
MARK = r'^(?:M|Ц|СТ)[1-9][0-9]{0,4}-[0-9]{2,5}$'


def digest(token):
    return hashlib.sha256(token.encode('ascii')).hexdigest()


def attach_delivery(data, order_id):
    document = json.loads(data)
    token = secrets.token_urlsafe(32)
    document['assembly_delivery'] = {'order': str(order_id), 'token': token}
    return json.dumps(document,ensure_ascii=False,indent=2).encode(), digest(token)


def bearer(value):
    match = re.fullmatch(r'Bearer ([A-Za-z0-9_-]{43})', value or '')
    return digest(match[1]) if match else None


class Hole(BaseModel):
    model_config = ConfigDict(extra='forbid', allow_inf_nan=False)
    x: float = Field(ge=-10000,le=10000)
    y: float = Field(ge=-10000,le=10000)
    z: float = Field(ge=-1000,le=1000)
    dx: float = Field(ge=-1.001,le=1.001)
    dy: float = Field(ge=-1.001,le=1.001)
    dz: float = Field(ge=-1.001,le=1.001)
    diameter: float = Field(gt=0,le=500)
    depth: float = Field(gt=0,le=2000)

    @model_validator(mode='after')
    def direction(self):
        if abs(hypot(self.dx,self.dy,self.dz)-1)>.001:
            raise ValueError('INVALID_HOLE_DIRECTION')
        return self


class Panel(BaseModel):
    model_config = ConfigDict(extra='forbid', allow_inf_nan=False)
    mark: str = Field(pattern=MARK)
    module: str = Field(pattern=MODULE)
    item: str | None = Field(default=None,max_length=250)
    name: str = Field(max_length=250)
    material: str = Field(max_length=250)
    size: tuple[float,float,float]
    holes: list[Hole] = Field(max_length=2500)

    @model_validator(mode='after')
    def panel(self):
        if not self.mark.startswith(self.module+'-') or not all(0 < d <=10000 for d in self.size):
            raise ValueError('INVALID_NATIVE_PANEL')
        return self


class Report(BaseModel):
    model_config = ConfigDict(extra='forbid')
    schema_version: int = Field(alias='schema',ge=1,le=1)
    panels: list[Panel] = Field(min_length=1,max_length=3500)

    @model_validator(mode='after')
    def unique_parts(self):
        if len({p.mark for p in self.panels})!=len(self.panels):
            raise ValueError('DUPLICATE_NATIVE_PANEL')
        return self
