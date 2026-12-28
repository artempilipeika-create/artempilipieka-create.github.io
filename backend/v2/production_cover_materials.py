"""Use the project's verified materials for the cover illustration."""
from dataclasses import dataclass
from functools import lru_cache
from io import BytesIO
from math import cos, hypot, isfinite, radians, sin
import re

from PIL import Image, ImageColor

from .album_materials import thumbnail
from .material_visuals import visual_metadata


@lru_cache(maxsize=12)
def texture_levels(url):
    data = thumbnail(url, 768)
    if not data:
        return ()
    with Image.open(BytesIO(data)) as original:
        image = original.convert('RGB')
    levels = [image]
    while max(image.size) > 24:
        image = image.resize(tuple(max(1, n//2) for n in image.size), Image.Resampling.BOX)
        levels.append(image)
    return tuple(levels)


@dataclass(frozen=True)
class Finish:
    color: tuple|None
    levels: tuple
    size: tuple
    angle: tuple

    def uv(self, u, v):
        c,s = self.angle
        return (u*c+v*s)/self.size[0], (v*c-u*s)/self.size[1]

    def sampler(self, u, v):
        # Choose a prefiltered level using the projected footprint of one pixel.
        for image in self.levels:
            w,h = image.size
            footprint = max(hypot(u[0]*w,v[0]*h),hypot(u[1]*w,v[1]*h))
            if footprint < 2:
                break
        pixels = image.load()
        def at(x,y):
            s = (u[0]*x+u[1]*y+u[2])%1
            t = (-v[0]*x-v[1]*y-v[2])%1
            return pixels[min(w-1,int(s*w)),min(h-1,int(t*h))]
        return at


def finite(value):
    return isinstance(value,(int,float)) and not isinstance(value,bool) and isfinite(value)


def project_finishes(stocks, settings):
    @lru_cache(maxsize=None)
    def finish(variant):
        material = stocks.get(variant)
        if not material:
            return None
        visual = material['visual'] if material.get('personal') else visual_metadata(material) or {}
        swatch = visual.get('render_color')
        color = ImageColor.getrgb(swatch) if isinstance(swatch,str) and re.fullmatch(r'#[\da-fA-F]{6}',swatch) else None
        # Colour samples are for choosing a finish; only the files mapped by
        # the constructor should appear on the board.
        preview = visual.get('preview_url')
        mapped = visual.get('map_to_surface') is not False and not (preview and visual.get('visual_status')=='USER_PREVIEW')
        url = visual.get('texture_url') or preview
        levels = texture_levels(url) if mapped and isinstance(url,str) else ()
        if not levels and color is None:
            return None
        if color is None:
            color = levels[-1].resize((1,1),Image.Resampling.BOX).getpixel((0,0))
        appearance = settings.get(variant) or {}
        scale = appearance.get('scale')
        scale = min(4,max(.25,scale)) if finite(scale) else 1
        size = visual.get('texture_size_mm')
        if not isinstance(size,(tuple,list)) or len(size)!=2 or not all(finite(n) and n>0 for n in size):
            size = (1000,1000)
        rotation = visual.get('rotation_deg')
        rotation = rotation if finite(rotation) else 0
        project_rotation = appearance.get('rotation')
        rotation += project_rotation if project_rotation in (0,90,180,270) else 0
        rotation += 90 if visual.get('grain_direction')=='width' else 0
        angle = radians(rotation)
        return Finish(color, levels, tuple(n*scale for n in size), (cos(angle),sin(angle)))
    return finish


def panel_face_uv(finish, face, origin, grain, *, worktop=False):
    # Select the same face axes as the planner's physicalPanelUV.
    edges = list(zip(face,face[1:]+face[:1]))
    normal = []
    for axis in range(3):
        j,k = (axis+1)%3,(axis+2)%3
        normal.append(abs(sum((a[j]-b[j])*(a[k]+b[k]) for a,b in edges)))
    face_axis = max(range(3),key=normal.__getitem__)
    if worktop and face_axis==1:
        # The slab samples the continuous run's Z/X coordinates across seams.
        return [finish.uv(p[2],p[0]) for p in face]
    plane = [axis for axis in range(3) if axis!=face_axis]
    v = grain if grain in plane else plane[1]
    u = plane[1] if v==plane[0] else plane[0]
    return [finish.uv(p[u]-origin[u],p[v]-origin[v]) for p in face]
