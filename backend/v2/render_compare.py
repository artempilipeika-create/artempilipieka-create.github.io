"""One local, conservative comparison with the actual WebGL reference.

Measures retention of structural edges, not semantic identity. Nothing here
calls a provider, charges for a second edit or alters the returned photo.
"""
import base64
from io import BytesIO

from PIL import Image, ImageOps

SIZE=(320,225)


def _edges(im):
    gray=ImageOps.grayscale(im).resize(SIZE,Image.Resampling.LANCZOS)
    px=gray.load()
    width,height=gray.size
    # X and Y derivatives with local non-maximum suppression. Ignore the outer
    # border (potentially different JPEG padding) and isolated speckle.
    axes=[set(),set()]
    for y in range(5,height-5):
        for x in range(5,width-5):
            for axis,(dx,dy) in enumerate(((1,0),(0,1))):
                gradient=abs(px[x+dx,y+dy]-px[x-dx,y-dy])
                if gradient<12:
                    continue
                here=px[x,y]
                if (gradient>=abs(px[x+2*dx,y+2*dy]-here)
                        and gradient>abs(here-px[x-2*dx,y-2*dy])):
                    axes[axis].add((x,y))
    return axes


def _continuous(points,axis):
    # A shelf or door seam continues along its tangent even in perspective.
    dx,dy=axis,1-axis
    return {(x,y) for x,y in points if all(
        any((x+step*dx+off*dy,y+step*dy+off*dx) in points for off in (0,-1,1))
        for step in (-1,1))}


def inspect(reference, photo):
    """State is a review hint. Never treat a high score as a certified model."""
    ratio_change=abs(reference.width*photo.height/(reference.height*photo.width)-1)
    original,after=_edges(reference),_edges(photo)
    total=matched=0
    missing=[]
    for axis,points in enumerate(original):
        source=_continuous(points,axis)
        result=after[axis]
        hits={(x,y) for x,y in source if any(
              (x+dx,y+dy) in result for dx in (0,-1,1,-2,2,-3,3) for dy in (0,1,-1,2,-2)
              if dx*dx+dy*dy<=10)}
        total+=len(source)
        matched+=len(hits)
        # Also test long, locally missing dividers and shelves, even if the
        # overall outline is perfect. Cluster neighbouring pixels in strips.
        strips={}
        for p in source:
            band=p[axis]//5
            values=strips.setdefault(band,[0,0])
            values[0]+=1
            values[1]+=int(p in hits)
        if any(n>=48 and kept/n<.23 for n,kept in strips.values()):
            missing.append('vertical' if axis==0 else 'horizontal')
    if ratio_change>.08:
        missing.append('framing')
    if total<175:
        return {'state':'review' if missing else 'insufficient','axes':missing}
    return {'state':'review' if missing or matched/total<.62 else 'aligned','axes':missing}


def comparison(preview, result):
    if not isinstance(preview,str) or not preview.startswith('data:image/'):
        return {}
    from .sales_album import image_bytes
    original=image_bytes(preview)
    rendered=image_bytes(result)
    if not original or not rendered:
        return {}
    with Image.open(BytesIO(original)) as src, Image.open(BytesIO(rendered)) as out:
        report=inspect(src,out)
        src.thumbnail((1024,840),Image.Resampling.LANCZOS)
        thumbnail=BytesIO()
        src.convert('RGB').save(thumbnail,'JPEG',quality=91)
        return {'geometry_check':report,
                'reference_data_url':'data:image/jpeg;base64,'+base64.b64encode(thumbnail.getvalue()).decode('ascii')}
