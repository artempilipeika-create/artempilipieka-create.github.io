"""Navigation inside a published release only. Packing slips reuse its existing revocable key."""
from collections import defaultdict
from io import BytesIO

from fastapi import Response
from reportlab.lib.units import mm
import segno

from . import label_hardware as hw, label_marks, label_model, label_sheets as s
from .label_compass import directions
from .localized_pdf import Canvas
from .security import error


def choose(parts,number):
    if not number or not 1<=number<=len(parts):
        error(404,'LABEL_UNAVAILABLE')
    return parts[number-1]


def grouped(parts):
    result=defaultdict(list)
    for p in parts:
        result[p['group']].append(p)
    return result


def code(group):
    return group[0]['module'] or 'Изделие '+str(group[0]['no'])


def listing(parts,number):
    modules=[]
    for group in grouped(parts).values():
        real=[p for p in group if not label_marks.guide(p)] or group
        picked=any(p['no']==number for p in group)
        items=[dict(pick=p['no'],pos=s.mark(p),role=s.role(p),dim=p['dim'],copy=p['copy'],count=p['count'])
               for p in real] if picked else []
        modules.append(dict(pick=real[0]['no'],code=code(group),current=picked,count=len(real),parts=items))
    return modules


def navigation(scene,parts,extra,number,*,single=False,unit=False):
    target=choose(parts,number)
    groups=grouped(parts)
    base=[row[3] for row in parts[0]['matrix']]
    shown=[p for p in parts if not single or p['group']==target['group']]
    pins=[]
    for p,row in zip(shown,scene['parts']):
        row.update(pick=p['no'],caption=code(groups[p['group']])+' · '+s.role(p)+' №'+s.mark(p))
        if p['group']!=target['group']:
            row['neighbor']=True
        if unit:
            row['selected']=not single and p['group']==target['group']
        if row.get('selected') and not unit:
            row['compass']=directions(groups[p['group']],p,row['grain'])
            row['edges']=p['edges']
    for group,panels in groups.items():
        if single and group!=target['group']:
            continue
        data=extra.get(hw.CACHE,{}).get(group,{})
        for item in data.get('items',()):
            if item['type']!='hinge':
                continue
            n=item.get('frameNo')
            at=item.get('fit',{}).get('at')
            for k,i in item['refs']:
                q=parts[k-1]
                if s.category(q)=='front':
                    n=k
                    h=q['holes'][i]
                    if abs(h[3]-35)<.1:
                        at=label_model.apply(q['matrix'],h[:3])
                        break
            if n and at and len(pins)<360:
                pins.append(dict(pick=n,point=[round(x-y,3) for x,y in zip(at,base)],
                                 caption='Петля · '+code(panels)+' №'+s.mark(parts[n-1])))
    scene.update(pins=pins,modules=listing(parts,number))
    return scene


def slips(parts,origin,selected=None):
    """One print-size 100 × 70 mm sticker per real assembly. No order title or customer details."""
    only=choose(parts,selected)['group'] if selected is not None else None
    s.fonts()
    stream=BytesIO()
    c=Canvas(stream,pagesize=(100*mm,70*mm),pageCompression=1)
    c.setTitle('Бирки модулей · 100 × 70 мм')
    count=0
    for group,all_parts in grouped(parts).items():
        ps=[p for p in all_parts if not label_marks.guide(p)]
        if not ps or only and group!=only:
            continue
        count+=1
        if count>300:
            error(413,'LABEL_DRAWING_SIZE')
        qr=segno.make(origin+'/b#unit.'+ps[0]['token'],error='m',micro=False)
        # Native QR modules, including four cells of white clearance on every side.
        pitch=39*mm/qr.symbol_size(border=4)[0]
        c.setFillColorRGB(0,0,0)
        for y,bits in enumerate(qr.matrix_iter(border=4)):
            for x,bit in enumerate(bits):
                if bit:
                    c.rect(58*mm+x*pitch,55*mm-(y+1)*pitch,pitch+.015,pitch+.015,stroke=0,fill=1)
        s.text(c,12,174,'СБОРКА   /   МОДУЛЬ',11,True,s.DEEP)
        s.rule(c,12,166,271)
        title=code(all_parts)
        s.text(c,11,115,title,38 if len(title)<=5 else 17,True,s.DEEP,150)
        s.text(c,12,91,'Деталей · '+str(len(ps)),13,True,s.DEEP)
        angles=s.frame(ps)
        box=s.bounds(angles(pt) for p in ps for pt in s.points(p))
        s.text(c,12,68,'Панели · Ш × В × Г, мм',9,False,s.MUTED)
        s.text(c,12,51,s.dimensions(s.extent(box)),11,True,s.DEEP,152)
        s.rule(c,12,37,271)
        s.text(c,12,18,'Сканируйте для сборки и чертежей',11,True,s.DEEP,255)
        c.showPage()
    if not count:
        error(404,'LABEL_UNAVAILABLE')
    c.save()
    return Response(stream.getvalue(),media_type='application/pdf',headers={
        'Content-Disposition':'attachment; filename="MF-modules-100x70.pdf"','Cache-Control':'private, no-store'})
