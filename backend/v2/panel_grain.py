"""Explicit grain overrides and rectangular matched-front sets in the planner."""
from typing import Literal
from pydantic import Field,model_validator
from .auth_api import StrictModel


class GrainGrid(StrictModel):
    id: str=Field(pattern=r'^[a-f0-9-]{8,40}$')
    col: int=Field(ge=0,lt=64,strict=True)
    row: int=Field(ge=0,lt=64,strict=True)
    cols: int=Field(ge=1,le=64,strict=True)
    rows: int=Field(ge=1,le=64,strict=True)

    @model_validator(mode='after')
    def in_grid(self):
        if not (2 <= self.cols*self.rows <= 64 and self.col < self.cols and self.row < self.rows):
            raise ValueError('Проверьте положение фасада в группе рисунка.')
        return self


class PanelGrain(StrictModel):
    axis: Literal['length','width']
    grid: GrainGrid|None=Field(default=None,exclude_if=lambda v:v is None)


def settings(item,grain,rotation):
    data=item.get('blank_grain')
    if not data:
        return dict(grain=grain,rotation=rotation)
    result=dict(grain=data['axis'],rotation=data['axis']=='width')
    if data.get('grid'):
        result['grain_grid']=data['grid']
    return result


def note(item):
    data=item.get('blank_grain')
    if not data:
        return ''
    text='Волокна по '+('длине' if data['axis']=='length' else 'ширине')
    grid=data.get('grid')
    if grid:
        text+=f" · рисунок {grid['id'][:8]} · ряд снизу {grid['row']+1}/{grid['rows']} · слева {grid['col']+1}/{grid['cols']}"
    return text


def verify_layout(items):
    """Recheck the installed order before producing a cut revision."""
    groups={}
    for item in items:
        grid=(item.get('blank_grain') or {}).get('grid')
        if grid:
            groups.setdefault(grid['id'],[]).append(item)
    for group,parts in groups.items():
        base=parts[0]['blank_grain']['grid']
        faces=set();columns={};rows={};used=set()
        def invalid():
            raise ValueError(f'Проверьте группу рисунка {group[:8]}. Фасады изменились, соберите группу заново.')
        if len(parts)!=base['rows']*base['cols']:
            invalid()
        for it in parts:
            g=it['blank_grain']['grid']
            i,j=g['col'],g['row']
            if ((i,j) in used or it.get('blank_axis')!='front' or
                g['cols']!=base['cols'] or g['rows']!=base['rows']):
                invalid()
            used.add((i,j))
            rot=it.get('rotation') or 0
            x,z=it.get('x',0),it.get('z',0)
            along,normal={0:(x,z),90:(z,-x),180:(-x,-z),270:(-z,x)}[rot]
            faces.add((it.get('body_variant_id'),it['blank_grain']['axis'],it['depth'],
                       rot,round(normal+it['depth']/2,3)))
            for spans,index,start,size in ((columns,i,along-it['width']/2,it['width']),
                                           (rows,j,it.get('elevation_mm') or 0,it['height'])):
                v=round(start,3),round(start+size,3)
                if spans.setdefault(index,v)!=v:
                    invalid()
        if len(faces)!=1:
            invalid()
        for spans in (columns,rows):
            if set(spans)!=set(range(len(spans))) or any(spans[i-1][1]>spans[i][0] for i in range(1,len(spans))):
                invalid()
