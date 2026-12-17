"""A3 drawing sheets, dimensioned projections and matching part tables."""
from html import escape
from io import BytesIO
from math import hypot

from reportlab.lib.colors import Color, HexColor, white
from reportlab.lib.styles import ParagraphStyle

from .localized_pdf import Canvas, stringWidth, Paragraph
from .localization import text as localized_text
from .production_drawing_geometry import box2
from .workshop_pdf import H,W,INK,MARK,MUTED,RULE,dimension,number,paragraph,polygon


PALE=HexColor('#eef4f3')
TONES={'body':'#d1ddde','back':'#e5e9e4','front':'#bed4ce','drawer':'#e2d4b8','shelf':'#e5e6db',
       'counter':'#d4bb93','plinth':'#c6cfcc','foot':'#b9c7c7','equipment':'#a8bec6',
       'appliance_plan':'#ced9dc','profile':'#8fa2a7','outline':'#f3f5f3','glass':'#d8e6e9'}


class Album:
    def __init__(self,kind,name,reference):
        self.kind,self.name,self.reference=kind,name,reference
        self.sheets=[]
        self.edition=False

    def add(self,title,caption,paint,*values):
        self.sheets.append((title,caption,paint,values))

    def pdf(self):
        stream=BytesIO()
        c=Canvas(stream,pagesize=(W,H),pageCompression=1)
        c.setTitle(f'Martin Forest | {self.kind} | {self.name}')
        c.setAuthor('Martin Forest')
        for page,(title,caption,paint,values) in enumerate(self.sheets,1):
            if self.edition:
                from .album_r05 import header, DEFAULT_BRAND
                header(c,self.name,self.reference,DEFAULT_BRAND,self.kind,title,caption,page,len(self.sheets))
                paint(c,*values)
                c.showPage()
                continue
            paragraph(c,fit_text('MARTIN FOREST   /   '+self.name.upper(),W-320,'SalesBold',10),
                      34,H-19,W-320,10,True,MARK)
            c.setFillColor(MUTED)
            c.setFont('SalesBold',9)
            c.drawRightString(W-34,H-27,self.kind+'     /     A3')
            label=fit_text(title,W-68,'SalesBold',27)
            paragraph(c,label,34,H-40,W-68,27,True)
            paragraph(c,caption,34,H-74,W-68,10,color=MUTED)
            c.setStrokeColor(MARK)
            c.setLineWidth(.6)
            c.line(34,H-99,W-34,H-99)
            c.setStrokeColor(RULE)
            c.line(34,32,W-34,32)
            paragraph(c,fit_text(self.name+'   /   '+self.reference,W-410,'Sales',8),34,27,W-410,8,color=MUTED)
            c.setFillColor(MUTED)
            c.setFont('SalesBold',8)
            c.drawRightString(W-34,19,f'Размеры в мм   ·   Читать по размерным числам   ·   {page:02d} / {len(self.sheets):02d}')
            paint(c,*values)
            c.showPage()
        c.save()
        return stream.getvalue()


def fit_text(text,width,font,size):
    text=localized_text(str(text))
    if stringWidth(text,font,size)<=width:
        return text
    while text and stringWidth(text+'…',font,size)>width:
        text=text[:-1]
    return text.rstrip()+'…'


def band(c,title,x,top,width):
    paragraph(c,title,x,top,width,14,True,MARK)
    c.setStrokeColor(RULE)
    c.setLineWidth(.65)
    c.line(x,top-23,x+width,top-23)


def label(c,text,x,y,*,size=8,rounding=False):
    width=stringWidth(str(text),'SalesBold',size)+9
    c.setFillColor(white)
    c.setStrokeColor(MARK)
    c.setLineWidth(.55)
    if rounding:
        c.roundRect(x-width/2,y-2,width,size+5,4,stroke=1,fill=1)
    else:
        c.rect(x-width/2,y-2,width,size+5,stroke=1,fill=1)
    c.setFillColor(MARK)
    c.setFont('SalesBold',size)
    c.drawCentredString(x,y+1,str(text))


def paint_polygon(c,points,fill=None,*,stroke=INK,width=.55):
    if len(points)<2:
        return
    c.setStrokeColor(stroke)
    c.setLineWidth(width)
    if fill:
        c.setFillColor(fill)
    c.drawPath(polygon(c,points),stroke=1,fill=int(fill is not None))


def fitted(bounds,view,scale=None):
    x0,y0,x1,y1=bounds
    x,y,width,height=view
    dx,dy=max(x1-x0,1),max(y1-y0,1)
    scale=scale or min(width/dx,height/dy)
    left=x+(width-dx*scale)/2
    bottom=y+(height-dy*scale)/2
    return (lambda p:(left+(p[0]-x0)*scale,bottom+(p[1]-y0)*scale)),scale


def project_xz(point):
    return point[0],-point[2],point[1]


def project_iso(point):
    x,y,z=point
    return .866025*x-.5*z,.9*y-.20*x-.34641*z,.45*x+.40*y+.779423*z


def front_project(frame):
    def project(p):
        x,y,z=frame.local(p)
        return x,y,z
    return project


def right_project(frame):
    def project(p):
        x,y,z=frame.local(p)
        return -z,y,x
    return project


def projection_bounds(solids,project):
    return box2((x,y) for s in solids for x,y,_ in map(project,s.points))


def toned(color,factor):
    return Color(color.red*factor,color.green*factor,color.blue*factor)


def project_solids(c,solids,project,point,*,uniform=None):
    faces=[]
    for solid in solids:
        base=HexColor(uniform or TONES.get(solid.kind,TONES['body']))
        for n,face in enumerate(solid.faces()):
            coords=[project(p) for p in face]
            depth=sum(p[2] for p in coords)/len(coords)
            xy=[point(p) for p in coords]
            area=abs(sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(xy,xy[1:]+xy[:1])))
            if area>.06:
                # Thin edges have one darker shade like the reference vector drawings.
                faces.append((depth,xy,base if n==1 else toned(base,.91 if n>=2 else .96)))
    for _,xy,fill in sorted(faces,key=lambda item:item[0]):
        paint_polygon(c,xy,fill,width=.43)


def measured_view(c,solids,project,viewport,*,bounds=None,dimensions=True):
    if not solids:
        return None
    bounds=bounds or projection_bounds(solids,project)
    point,_=fitted(bounds,viewport)
    project_solids(c,solids,project,point)
    if dimensions:
        ax,ay=point(bounds[:2])
        bx,by=point(bounds[2:])
        dimension(c,ax,ay-16,bx,ay-16,number(bounds[2]-bounds[0]),extension=((ax,ay),(bx,ay)),size=8)
        dimension(c,ax-19,ay,ax-19,by,number(bounds[3]-bounds[1]),extension=((ax,ay),(ax,by)),size=8)
    return point


def table_rows(rows,widths,*,size=9):
    style=ParagraphStyle('workshopTable',fontName='Sales',fontSize=size,leading=size*1.22,textColor=INK)
    for row in rows:
        cells=[Paragraph(escape(str(value)),style) if not callable(value) else value for value in row]
        height=max([15,*[p.wrap(w-9,H)[1]+5 for p,w in zip(cells,widths) if not callable(p)]])
        yield height,cells


def paginate(rows,widths,max_height,*,size=9,limit=None):
    chunk=[]
    height=0
    for row,(needed,_) in zip(rows,table_rows(rows,widths,size=size)):
        if chunk and (height+needed>max_height or limit and len(chunk)>=limit):
            yield chunk
            chunk,height=[],0
        chunk.append(row)
        height+=needed
    if chunk:
        yield chunk


def table(c,x,top,widths,headers,rows,*,size=9):
    width=sum(widths)
    c.setFillColor(MARK)
    c.rect(x,top-22,width,22,stroke=0,fill=1)
    left=x
    for title,w in zip(headers,widths):
        paragraph(c,title,left+4,top-4,w-8,9,True,white)
        left+=w
    y=top-22
    for index,(height,cells) in enumerate(table_rows(rows,widths,size=size)):
        c.setFillColor(PALE if index%2==0 else white)
        c.rect(x,y-height,width,height,stroke=0,fill=1)
        left=x
        for p,w in zip(cells,widths):
            if callable(p):
                p(c,left,y-height,w,height)
            else:
                _,h=p.wrap(w-9,H)
                p.drawOn(c,left+4,y-(height+h)/2)
            left+=w
        y-=height
    c.setStrokeColor(RULE)
    c.setLineWidth(.45)
    c.line(x,y,x+width,y)
    return y


def distance(a,b):
    return hypot(b[0]-a[0],b[1]-a[1])
