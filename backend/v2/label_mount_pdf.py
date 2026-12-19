"""Optional workshop A3 sheets for one installation, independent of the short QR album."""
from fastapi import Response
from reportlab.lib.colors import HexColor

from . import label_guide, label_hardware, label_machining, label_sheets as s
from .label_mounts import mm, ref
from .localized_pdf import stringWidth
from .security import error


def drawing(c,v,left,width):
    w,h=v['w'],v['h']
    scale=min((width-130)/w,244/h)
    x=left+(width-w*scale)/2
    y=397-h*scale/2
    def X(t):
        return x+t*scale
    def Y(t):
        return y+t*scale
    def path(points,ink,fill):
        outline=c.beginPath()
        for i,(a,b) in enumerate(points):
            (outline.lineTo if i else outline.moveTo)(X(a),Y(b))
        outline.close()
        c.setFillColor(fill)
        c.setStrokeColor(ink)
        c.setLineWidth(1.7)
        c.drawPath(outline,fill=1,stroke=1)
    def line(a,b,u,t):
        c.setStrokeColor(s.MUTED)
        c.setLineWidth(.8)
        c.line(a,b,u,t)
    def reading(a,b,value,ink=s.DEEP):
        label=mm(value)
        s.text(c,a-stringWidth(label,'SalesBold',12)/2,b,label,12,True,ink)
    c.saveState()
    for i,loop in enumerate(v['outlines']):
        path(loop,s.BLUE if i in v['focus'] else s.DEEP,s.SKY if i in v['focus'] else s.MINT)
    for loop in v['bands']:
        path(loop,s.GOLD,s.ORANGE)
    if v.get('crop'):
        line(X(20),y-6,X(120),y-6)
        reading(X(70),y-23,100)
        for t in (45,95):
            reading(X(t),Y(h)+11,50)
        for t in (20,70,120):
            line(X(t),y-10,X(t),Y(h)+7)
    else:
        line(x,y-6,X(w),y-6)
        line(x-6,y,x-6,Y(h))
        for t in (x,X(w)):
            line(t,y-10,t,y-2)
        for t in (y,Y(h)):
            line(x-10,t,x-2,t)
        reading(X(w/2),y-23,w)
        s.text(c,x-11,Y(h/2)-4,mm(h),12,True,s.DEEP,right=True)
    c.setDash(4,3)
    for t in v['ticks'][0]:
        line(X(t),y,X(t),Y(h)+5)
        reading(X(t),Y(h)+11,t,s.BLUE)
    for t in v['ticks'][1]:
        line(x,Y(t),X(w)+5,Y(t))
        s.text(c,X(w)+9,Y(t)-4,mm(t),12,True,s.BLUE)
    c.setDash()
    c.setStrokeColor(s.GOLD)
    c.setFillColor(HexColor('#FFBD68'))
    c.setLineWidth(1.5)
    for a,b,d,depth in v['dots']:
        if depth<=1.001:
            c.line(X(a)-5,Y(b),X(a)+5,Y(b))
            c.line(X(a),Y(b)-5,X(a),Y(b)+5)
        else:
            c.circle(X(a),Y(b),max(3,d*scale/2),stroke=1,fill=1)
    c.restoreState()


def lines(notes,width,size):
    for note in notes:
        row=''
        for word in note.split():
            more=(row+' '+word).strip()
            if row and stringWidth(more,'Sales',size)>width:
                yield row
                row=word
            else:
                row=more
        if row:
            yield row


def paint(c,intro,columns):
    s.block(c,s.LEFT,639,s.SPAN,77,s.FOG)
    for j,line in enumerate(intro):
        s.text(c,s.LEFT+12,696-j*16,line,11.5,False,s.DEEP)
    width=(s.SPAN-26)/2
    for i,(v,notes) in enumerate(columns):
        left=s.LEFT+i*(width+26)
        s.text(c,left,607,v['title'],16,True,s.DEEP,width)
        s.text(c,left,585,v['base'],11,True,s.ACCENT,width)
        s.rule(c,left,573,left+width)
        drawing(c,v,left,width)
        s.rule(c,left,235,left+width)
        for j,row in enumerate(notes):
            s.text(c,left,213-j*16,row,11.5,j==0,s.DEEP,width)
    s.text(c,s.LEFT,54,'Размеры в мм. Синие числа отсчитывайте слева и снизу. Крест обозначает только разметку. Круг обозначает отверстие, Ø × глубина. Читать по размерным числам.',10,False,s.MUTED)


def document(kind,parts,extra,selected,index):
    if kind!='assembly' or not selected or not 1<=selected<=len(parts) or index<0:
        error(404,'LABEL_UNAVAILABLE')
    target=parts[selected-1]
    key=target['group']
    guide=label_guide.guide([p for p in parts if p['group']==key],selected,
                            extra.get(label_hardware.CACHE,{}).get(key,{}),extra.get(label_machining.CACHE,{}))
    if index>=len(guide.get('cards',())):
        error(404,'LABEL_UNAVAILABLE')
    card=guide['cards'][index]
    if not card['views']:
        error(404,'LABEL_UNAVAILABLE')
    s.fonts()
    album=s.Album('Монтаж узла','БАЗИС','Бирка '+ref(target))
    album.edition=True
    add_card(album,card)
    return Response(album.pdf(),media_type='application/pdf',headers={
        'Content-Disposition':'attachment; filename="MF-mount-A3.pdf"','Cache-Control':'private, no-store'})


def add_card(album,card,module=None):
    intro=list(lines(card['notes'],s.SPAN-30,11.5))
    cols=[]
    for v in card['views']:
        rows=list(lines(v['notes'],(s.SPAN-26)/2-12,12.5))
        for j in range(0,max(1,len(rows)),10):
            cols.append((v,rows[j:j+10]))
    if len(cols)>120 or len(intro)>240:
        error(413,'LABEL_DRAWING_SIZE')
    for j in range(0,max(len(cols),((len(intro)+3)//4)*2),2):
        section=intro[2*j:2*j+4] or intro[:4]
        title=module+'   /   '+card['title'] if module else card['title']
        caption='Монтажная схема · размеры в мм' if module else 'Монтажная схема · '+('выбранная деталь' if card['related'] else 'другой узел модуля')
        album.add(title,caption,
                  paint,section,cols[j:j+2])
