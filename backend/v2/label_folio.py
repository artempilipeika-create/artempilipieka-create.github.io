"""An assembly-only snapshot, shared by installer checklists and the bookmarked A3 job book."""
import json
import threading

from fastapi import Response
from . import label_card, label_guide, label_hardware as hw, label_machining as ma
from . import label_marks, label_mount_pdf, label_room, label_route, label_sheets as s
from .security import digest, error

BOOK_LOCK=threading.BoundedSemaphore(1)


def reference(release):
    # Stable across all labels in a release, distinct even on two uploads of the same B3D.
    return digest('workshop:'+str(release))[:32]


def fittings(data):
    for item in hw.inventory(data):
        code=digest(json.dumps([item[k] for k in ('type','name','size','sku','unit')],ensure_ascii=False))[:20]
        yield dict(item,id=code)


def revision(job,extra):
    assignments={key:val['manual'] for key,val in extra.get(hw.CACHE,{}).items() if val.get('manual')}
    return digest(json.dumps([job,'1',hw.CACHE,ma.CACHE,extra.get('room_base'),assignments],sort_keys=True))[:24]


def catalog(release,parts,extra):
    """Include checks, not usable URLs, for recognising other printed labels in airplane mode."""
    job=reference(release)
    cuts=extra.get(ma.CACHE,{})
    plan=label_room.build(parts,extra)
    units=[]
    groups=label_route.grouped(parts)
    for entry in plan['units']:
        n=entry['pick']
        group=parts[n-1]['group']
        ps=groups[group]
        data=extra.get(hw.CACHE,{}).get(group,{})
        guide=label_guide.guide(ps,n,data,cuts,with_cards=False)
        for step in guide['steps']:
            step['parts']=[ps[i]['no'] for i in step['parts']]
        rows=[dict(pick=p['no'],pos=s.mark(p),role=s.role(p),dim=p['dim'],copy=p['copy'],count=p['count'])
              for p in ps if not label_marks.guide(p)]
        units.append(dict(pick=n,code=entry['code'],stage=entry['stage'],size=entry['size'],
                          members=[p['no'] for p in ps],parts=rows,items=list(fittings(data)),
                          steps=guide['steps'],warnings=guide['notes'],install=label_room.describe(plan,entry)))
    return dict(job=job,revision=revision(job,extra),units=units,
                base=plan['base'],aliases=[digest(p['token']) for p in parts])


def link(c,x,y,width,page):
    c.linkRect('', 'sheet-'+str(page),(x,y-5,x+width,y+14),relative=0,thickness=0)


def index_page(c,rows,nav):
    x=s.LEFT
    for title,key,width in [('Монтажная карта','room',366),('Сборка и спецификации','assembly',386),('Рентген по модулям','xray',s.SPAN-772)]:
        s.block(c,x,649,width,49,s.DEEP)
        s.text(c,x+14,668,title,14,True,s.white,width-109)
        s.text(c,x+width-14,668,'Лист '+str(nav[key]),13,True,s.white,86,True)
        link(c,x,668,width,nav[key])
        x+=width+10
    s.heading(c,s.LEFT,616,s.SPAN,'Порядок монтажа','НАЖМИТЕ НОМЕР ЛИСТА')
    widths=[82,207,125,124,111,135,137,s.SPAN-921]
    y=s.stripe(c,s.LEFT,595,widths,['Модуль','Этап','Панелей','Сборка','Рентген','Шаги','Узлы','Детали и присадка'],header=True,size=11,height=28)
    for j,row in enumerate(rows):
        values=[row[k] for k in ('code','stage','count','assembly','xray','steps','mount','panels')]
        y=s.stripe(c,s.LEFT,y,widths,list(map(str,values)),s.MINT if j%2==0 else s.white,size=12,height=29)
        for i in range(3,len(values)):
            if values[i]:
                link(c,s.LEFT+sum(widths[:i]),y+10,widths[i],values[i])
    s.text(c,s.LEFT,72,'Позиция с дробью указывает экземпляр. Для каждой панели приведены её собственные размеры и обработка.',11,True,s.DEEP,s.SPAN)
    s.text(c,s.LEFT,52,'Сверьте выпуск перед монтажом. Замечания бригады и отметки сборки хранятся отдельно в журнале.',10,False,s.MUTED,s.SPAN)


def route_page(c,rows,steps,nav):
    x=s.LEFT
    s.heading(c,x,695,507,'Последовательность','ПО КОНСТРУКЦИИ')
    y=656
    for number,step in steps:
        s.block(c,x,y-6,29,25,s.SKY)
        s.text(c,x+8,y+1,str(number),12,True,s.BLUE)
        s.text(c,x+41,y,step['title'],13,True,s.DEEP,460)
        for i,line in enumerate(label_mount_pdf.lines([step['note']],460,11)):
            s.text(c,x+41,y-18-i*14,line,11,False,s.DEEP,460)
        y-=min(76,580//max(1,len(steps)))
    x+=535
    s.heading(c,x,695,s.RIGHT-x,'Детали и экземпляры','ПЕРЕХОД ПО СТРОКЕ')
    widths=[75,222,193,s.RIGHT-x-490]
    y=s.stripe(c,x,674,widths,['Поз.','Деталь','Размер, мм','Лист'],header=True,size=11,height=27)
    for j,p in enumerate(rows):
        name=p['role']+(f"  ({p['copy']}/{p['count']})" if p['count']>1 else '')
        target=nav['parts'][p['pick']-1]
        y=s.stripe(c,x,y,widths,[p['pos'],name,s.dimensions(p['dim']),str(target)],s.MINT if j%2==0 else s.white,size=11,height=24)
        link(c,x,y+8,s.RIGHT-x,target)
    s.text(c,s.LEFT,59,'Сверяйте точки по своей пласти и базовому торцу. Служебные метки не требуют сверления.',10,True,s.MUTED,s.SPAN)


def assemble(release,parts,extra):
    """Append existing drawings directly. All bookmarks and printed references use global page numbers."""
    if hw.CACHE not in extra or ma.CACHE not in extra:
        error(503,'LABEL_INCOMPLETE_ARCHIVE')
    s.fonts()
    kit=catalog(release,parts,extra)
    title='Выпуск '+kit['job'][:8].upper()
    album=s.Album('Комплект монтажника',title,'Размеры в мм')
    album.edition=True
    entries=[dict(code=u['code'],stage=u['stage'],count=len(u['parts'])) for u in kit['units']]
    nav={'parts':[0]*len(parts),'steps':[]}
    for i in range(0,len(entries),15):
        album.add('Сборка и монтаж   /   '+title,'Оглавление   ·   Модули и общие элементы   '+str(len(entries))+
                  '    ·    Панели   '+str(sum(q['count'] for q in entries)),index_page,entries[i:i+15],nav)
    nav['room']=len(album.sheets)+1
    label_room.add_map(album,label_room.build(parts,extra))
    nav['assembly']=len(album.sheets)+1
    views=s.document('assembly',parts,extra,append_to=album)
    nav['xray']=len(album.sheets)+1
    xrays={k:v[0] for k,v in s.document('xray',parts,extra,append_to=album).items()}
    groups=label_route.grouped(parts)
    cuts=extra[ma.CACHE]
    grain=extra.get('grain',[])
    for unit,entry in zip(kit['units'],entries):
        n=unit['pick']
        k=parts[n-1]['group']
        ps=groups[k]
        data=extra[hw.CACHE].get(k,{})
        entry['assembly'],view=views[k]
        entry['xray']=xrays[k]
        nav['steps'].append(len(album.sheets)+1)
        entry['steps']=nav['steps'][-1]
        rows=sorted(unit['parts'],key=lambda p:(int(p['pos']) if p['pos'].isdigit() else 10**8,p['pos'],p['copy']))
        steps=list(enumerate(unit['steps'],1))
        sections=max(1,(len(steps)+9)//10,(len(rows)+22)//23)
        stride=(len(steps)+sections-1)//sections
        for i in range(sections):
            album.add(unit['code']+'   /   Шаги сборки и позиции',
                      'Сборка на листе '+str(entry['assembly'])+'   ·   Рентген на листе '+str(entry['xray']),
                      route_page,rows if len(rows)<=23 else rows[i*23:i*23+23],steps[i*stride:i*stride+stride],nav)
        guide=label_guide.guide(ps,n,data,cuts)
        entry['mount']=''
        for card in guide.get('cards',()):
            if card['views']:
                if not entry['mount']:
                    entry['mount']=len(album.sheets)+1
                label_mount_pdf.add_card(album,card,unit['code'])
        entry['panels']=len(album.sheets)+1
        for row in rows:
            pick=row['pick']
            nav['parts'][pick-1]=len(album.sheets)+1
            g=guide if pick==n else label_guide.guide(ps,pick,data,cuts,with_cards=False)
            selected=dict(view,guide={'joints':g['joints']},label_grain=grain[pick-1] if pick<=len(grain) else 0)
            label_card.add_card(album,selected,pick,cuts.get(str(pick)))
            if len(album.sheets)>1800:
                error(413,'LABEL_DRAWING_SIZE')
    return album,nav,kit['revision']


def document(release,parts,extra):
    if not BOOK_LOCK.acquire(timeout=1):
        error(429,'LABEL_BUSY')
    try:
        album,nav,rev=assemble(release,parts,extra)
        return Response(album.pdf(),media_type='application/pdf',headers={
            'Content-Disposition':'attachment; filename="MF-assembly-'+reference(release)[:8]+'-A3.pdf"',
            'Cache-Control':'private, no-store','X-MF-Version':rev,'X-MF-Pages':json.dumps(nav,separators=(',',':'))})
    finally:
        BOOK_LOCK.release()
