"""Martin Forest. Customer and purchasing documents for exactly one scene version."""
from decimal import Decimal, ROUND_CEILING, ROUND_HALF_UP
from functools import lru_cache
from io import BytesIO
from urllib.parse import urlsplit

from reportlab.lib.colors import HexColor, white
from reportlab.lib.utils import ImageReader

from . import album_hardware, album_hardware_pdf, album_materials, album_xray as xr
from . import assembly_documents, kitchen_album, wardrobe_estimate
from .customer_hardware import measured, module_rows
from .localized_pdf import Canvas
from .photo_brand import DEFAULT_BRAND, draw_pdf_brand
from .production_drawing_geometry import build_views
from .production_drawing_layout import band, fit_text, paginate, table
from .sales_album import client_title, fonts
from .workshop_pdf import H,W,INK,MARK,MUTED,RULE,number,paragraph


DEEP=HexColor('#123C34')
ACCENT=HexColor('#006F64')
PALE=HexColor('#E7F1EC')
FOG=HexColor('#F3F6F4')
GOLD=HexColor('#944818')
LEFT=34
RIGHT=W-LEFT
SPAN=RIGHT-LEFT


def text(c,x,y,v,z=11,bold=False,color=INK,width=0,right=False):
    font='SalesBold' if bold else 'Sales'
    value=str(v)
    if width:
        value=fit_text(value,width,font,z)
    c.setFillColor(color)
    c.setFont(font,z)
    (c.drawRightString if right else c.drawString)(x,y,value)


def block(c,x,y,w,h,fill=FOG):
    c.setFillColor(fill)
    c.rect(x,y,w,h,stroke=0,fill=1)


def rule(c,x,y,x2):
    c.setLineWidth(.6)
    c.setStrokeColor(RULE)
    c.line(x,y,x2,y)


def money(v):
    if v is None:
        return '—'
    return f'{Decimal(str(v)):,.2f}'.replace(',',' ').replace('.',',')


def rate(v):
    if v is None:
        return '—'
    return f'{v:.6f}'.rstrip('0').rstrip('.').replace('.',',')


def title_info(scene,version):
    order=str((scene.get('albumSettings') or {}).get('order_number') or '').strip()
    return ('Заказ № '+order+'     /     ' if order else '')+'Версия '+str(version)


def wordmark(c,brand,top,width,size):
    offset=0
    if brand==DEFAULT_BRAND:
        for i,height in enumerate((8,15,12,17)):
            block(c,LEFT+4.4*i,top-size,2.7,height,DEEP)
        offset=24
    draw_pdf_brand(c,brand,LEFT+offset,top,width-offset,size,DEEP)


def header(c,name,reference,brand,kind,title,sub,page,total):
    key='sheet-'+str(page)
    c.bookmarkPage(key)
    c.addOutlineEntry(title,key)
    wordmark(c,brand,H-18,350,12)
    text(c,401,H-29,kind.upper(),9.5,True,ACCENT,280)
    text(c,RIGHT,H-29,name+'   /   '+reference,9.5,True,MUTED,453,True)
    rule(c,LEFT,H-43,RIGHT)
    text(c,LEFT,H-81,title,26,True,DEEP,SPAN)
    text(c,LEFT,H-105,sub,11,False,MUTED,SPAN)
    rule(c,LEFT,39,RIGHT)
    text(c,LEFT,17,reference,10,True,MARK,400)
    text(c,RIGHT,17,f'A3    /    {page:02d} из {total:02d}',10,True,DEEP,right=True)
    if page>1:
        text(c,W-284,17,'К НАЧАЛУ',9,True,ACCENT)
        c.linkRect('', 'sheet-1',(W-290,7,W-209,36),relative=0,thickness=0)


def saved(scene):
    source=assembly_documents.prepare(scene,production=True)
    views,owners=build_views(source)
    if not any(xr.parts(v) for v in views):
        raise ValueError('Не найдены проекции. Сохраните геометрию модулей.')
    return source,views,owners


def cover(c,name,reference,brand,hero,views,photo,summary,finish,date):
    c.bookmarkPage('sheet-1')
    c.addOutlineEntry(name,'sheet-1')
    block(c,0,0,W,H,HexColor('#FAF8F3'))
    wordmark(c,brand,H-19,480,14)
    text(c,RIGHT,H-32,'АЛЬБОМ ЗАКАЗЧИКА     /     '+('ФОТОРЕНДЕР' if photo else 'ВИД ИЗ КОНСТРУКТОРА'),10,True,MUTED,560,True)
    image=ImageReader(BytesIO(hero))
    iw,ih=image.getSize()
    captions=('План и расположение','Прозрачные виды и размеры','Материалы и фурнитура','Комплектация и стоимость')
    if summary.get('hidden'):
        captions=captions[:-1]
    count=sum(v.tier!='shared' for v in views)
    extent=xr.envelope(views)
    summary['cover']={'extent':extent,'modules':count,'finish':str(finish or '')[:80],'title':name[:100]}
    if iw/ih>=1.30:
        # Keep the entire photograph. Widen it by moving the four links below
        # the picture instead of cropping the ends or leaving horizontal bars.
        image_width=RIGHT-264
        image_height=min(H-193,image_width*ih/iw)
        bottom=H-55-image_height
        block(c,LEFT,bottom,218,image_height,DEEP)
        text(c,LEFT+15,H-98,reference,10,True,PALE,188)
        block(c,LEFT+15,H-130,54,1,white)
        size=23 if len(name)<=36 else 18 if len(name)<=70 else 14
        paragraph(c,fit_text(name,170*5,'SalesBold',size),LEFT+15,H-163,188,size,True,white)
        text(c,LEFT+15,bottom+163,'ГАБАРИТ   /   Ш × В × Г, мм',9,True,PALE,188)
        text(c,LEFT+15,bottom+135,extent,14,True,white,188)
        text(c,LEFT+15,bottom+100,'Модулей в проекте  ·  '+str(count),11,False,white,188)
        if finish:
            paragraph(c,fit_text(finish,337,'SalesBold',10),LEFT+15,bottom+72,188,10,True,PALE)
        c.drawImage(image,264,bottom,image_width,image_height,preserveAspectRatio=True,anchor='c',mask='auto')
        width=SPAN/len(captions)
        for i,caption in enumerate(captions,2):
            x=LEFT+(i-2)*width
            y=(bottom+52)/2-5
            text(c,x,y,f'{i:02d}',13,True,ACCENT)
            text(c,x+30,y,caption,12.5,True,DEEP,width-49)
            c.linkRect('',f'sheet-{i}',(x,y-14,x+width-9,y+24),relative=0,thickness=0)
    else:
        block(c,34,71,326,H-126,DEEP)
        text(c,56,H-98,reference,11,True,PALE,282)
        block(c,56,H-130,54,1,white)
        size=28 if len(name)<=36 else 20 if len(name)<=70 else 15
        paragraph(c,fit_text(name,265*5,'SalesBold',size),56,H-167,280,size,True,white)
        text(c,56,410,'ГАБАРИТ   /   Ш × В × Г, мм',10,True,PALE)
        text(c,56,377,xr.envelope(views),17,True,white,281)
        text(c,56,347,'Модулей в проекте  ·  '+str(sum(v.tier!='shared' for v in views)),12,False,white,275)
        if finish:
            text(c,56,320,finish,11,True,PALE,275)
        for i,caption in enumerate(captions,2):
            y=248-(i-2)*46
            rule(c,56,y+25,335)
            text(c,56,y,f'{i:02d}',11,True,PALE)
            text(c,93,y,caption,12.4,False,white,235)
            text(c,323,y,'›',14,True,PALE)
            c.linkRect('',f'sheet-{i}',(53,y-10,340,y+25),relative=0,thickness=0)
        # Fit the whole saved camera view so the ends of the run remain visible.
        block(c,372,71,RIGHT-372,H-126,FOG)
        c.drawImage(image,372,71,RIGHT-372,H-126,preserveAspectRatio=True,anchor='c',mask='auto')
    rule(c,LEFT,52,RIGHT)
    text(c,LEFT,24,f'A3    /    01 из {len(captions)+1:02d}',10,True,DEEP)
    if not summary.get('hidden'):
        text(c,213,24,summary.get('note') or ('Смета от '+str(date) if date else ''),11,False,GOLD if summary.get('note') else MUTED,300)
        text(c,RIGHT,24,'Стоимость проекта     '+summary['amount'],16,True,DEEP,620,True)
    c.showPage()


def assembly_index(c,album,x,width):
    """Build the jump table from the final pagination, never from a sample order."""
    steps={}
    modules={}
    for page,(title,_,paint,args) in enumerate(album.sheets,1):
        if page==1:
            continue
        if paint.__name__=='draw_module':
            modules.setdefault(args[0].mark,page)
            name='Разнесённая сборка'
        elif paint.__name__=='drawer_sheet':
            name='Сборка ящиков'
        elif paint.__name__=='overview':
            name='Общий вид с номерами модулей'
        elif paint.__name__=='index':
            continue
        else:
            name=title
        steps.setdefault(name,[]).append(page)
    band(c,'Очередность сборки',x,343,width)
    for i,(label,pages) in enumerate(steps.items()):
        y=292-i*min(38,225/max(1,len(steps)))
        text(c,x,y,label,11,True,INK,width-81)
        number_text=f'{pages[0]:02d}' if len(pages)==1 else f'{pages[0]:02d}–{pages[-1]:02d}'
        text(c,x+width-2,y,number_text,11,True,ACCENT,76,True)
        rule(c,x,y-10,x+width)
        c.linkRect('',f'sheet-{pages[0]}',(x,y-8,x+width,y+16),relative=0,thickness=0)
    return modules


def locations(c,views,album=None):
    groups=[[v for v in views if v.tier in tiers] for tiers in (('lower','tall'),('upper','tall'))]
    if not any(v.tier=='upper' for v in views) or not all(groups):
        band(c,'Вид сверху',LEFT,H-136,SPAN)
        xr.plan(c,views,(92,410,1006,238))
    else:
        for i,group in enumerate(groups):
            x=LEFT+i*570
            band(c,('Нижний ряд и пеналы','Верхний ряд и пеналы')[i],x,H-136,540)
            xr.plan(c,group,(x+50,410,457,236))
    extent=662 if album else SPAN
    modules=assembly_index(c,album,730,RIGHT-730) if album else {}
    band(c,'Габариты модулей в сборе   /   Ш × В × Г, мм',LEFT,343,extent)
    actual=[v for v in views if v.tier!='shared'] or views
    cols=1 if len(actual)<=7 else 2 if len(actual)<=14 else 3
    if album:
        cols=1 if len(actual)<=15 else 2
    count=(len(actual)+cols-1)//cols
    h=min(36,245/max(1,count))
    cw=(extent+20)/cols
    for j,v in enumerate(actual[:cols*16]):
        col,idx=divmod(j,min(count,16))
        x=LEFT+col*cw
        y=292-idx*max(h,15)
        size=11 if h>24 else 9
        dim=xr.module_extent(v)
        val=' × '.join(map(number,dim)) if dim else 'Уточнить'
        nominal=v.data.get('size')
        detail=bool(h>=31 and dim and nominal and all(a is not None for a in nominal)
                    and any(abs(a-b)>.1 for a,b in zip(nominal,dim)))
        block(c,x,y-3,36,size+5,DEEP)
        text(c,x+5,y,v.mark,size,True,white,27)
        text(c,x+44,y,v.name,size,True,INK,cw-212)
        text(c,x+cw-22,y,val,size,True,ACCENT,144,True)
        if v.mark in modules:
            c.linkRect('',f'sheet-{modules[v.mark]}',(x,y-4,x+cw-21,y+11),relative=0,thickness=0)
        if detail:
            text(c,x+cw-22,y-12,'В карточке модуля   /   '+' × '.join(map(number,nominal)),8,False,MUTED,cw-80,True)
        rule(c,x,y-(17 if detail else 5),x+cw-22)
    if len(actual)>cols*16:
        text(c,LEFT,49,'Полный перечень модулей приведён в указателе сборочного альбома.',9,True,MARK,extent)


def finishes(scene,materials,visuals):
    selected={}
    def add(key,role):
        if key:
            selected.setdefault(str(key),set()).add(role)
    for it in scene.get('items',[]):
        for key,role in [('body_variant_id','Корпус'),('front_variant_id','Фасады'),('back_variant_id','Задняя стенка'),
                         ('plinthMaterialId','Цоколь'),('countertopMaterialId','Столешница')]:
            add(it.get(key),role)
        for k in (it.get('part_materials') or {}).values():
            add(k,'Детали')
        for s in it.get('shelves') or []:
            add(s.get('material_variant_id'),'Полки')
    for key in ('plinths','wallPanels'):
        for p in scene.get(key) or []:
            add(p.get('material_id'),'Цоколь' if key=='plinths' else 'Стеновая панель')
    for k in materials:
        if str(k) not in selected:
            add(k,'Материал')
    for key,roles in selected.items():
        yield (', '.join(sorted(roles)),materials.get(key) or 'Материал уточняется',visuals.get(key))


def swatch(c,item,x,y,w,h):
    role,title,visual=item
    sample=album_materials.sample(visual)
    block(c,x,y,w,h,FOG)
    if sample['image']:
        c.drawImage(ImageReader(BytesIO(sample['image'])),x+12,y+59,w-24,h-70,preserveAspectRatio=True,anchor='c')
    elif sample['color']:
        block(c,x+12,y+59,w-24,h-70,HexColor(sample['color']))
        rule(c,x+12,y+59,x+w-12)
    text(c,x+12,y+43,role,10,True,MARK,w-20)
    text(c,x+12,y+26,title,11,True,INK,w-20)
    text(c,x+12,y+10,sample['label'],8,False,MUTED,w-18)


def product(c,r,x,y,w,h):
    block(c,x,y,w,h,FOG)
    block(c,x+1,y+1,w-2,h-2,white)
    album_hardware_pdf.photo(c,r,x+10,y+50,w-20,h-62)
    text(c,x+10,y+31,r['name'],11,True,INK,w-20)
    text(c,x+10,y+12,(' · '.join(filter(None,[r.get('article'),r.get('detail'),measured(r['qty'],r['unit'])]))),10,True,ACCENT,w-19)


def gallery(c,stocks,fittings):
    for entries,base,paint,head in [(stocks,438,swatch,'Материалы'),(fittings,61,product,'Основная фурнитура')]:
        limit=6 if paint is swatch else 8
        shown=min(len(entries),limit)
        count=min(4,shown) if shown<=4 else ceildiv(shown,2)
        band(c,head,LEFT,base+278 if paint is swatch else base+334,SPAN)
        if len(entries)>shown:
            text(c,RIGHT,base+(264 if paint is swatch else 320),'Показано '+str(shown)+' из '+str(len(entries))+'   /   Все позиции в закупке',10,True,MARK,480,True)
        if not shown:
            text(c,LEFT,base+120,'В проекте нет позиций этого типа.',12,False,MUTED)
            continue
        w=(SPAN+12)/count
        h=(244 if paint is swatch else 300)/(2 if shown>4 else 1)
        for j,r in enumerate(entries[:shown]):
            paint(c,r,LEFT+(j%count)*w,base+(1-j//count if shown>4 else 0)*h,w-12,h-9)


def ceildiv(n,d):
    return (n+d-1)//d


def supplier(c,article,x,y,width,source=None,size=10):
    if not article:
        text(c,x,y,'—',size,False,MUTED)
        return
    url=source or stock_book().get(str(article),{}).get('source','')
    target=urlsplit(url) if isinstance(url,str) and url.startswith('https://') else None
    valid=target and target.hostname in ('aks.by','www.aks.by','wline.by','www.wline.by','www.blum.com','blum.com')
    text(c,x,y,article,size,True,ACCENT if valid else INK,width)
    if valid:
        c.linkURL(url,(x,y-3,x+width,y+size+2),relative=0,thickness=0)


@lru_cache(maxsize=1)
def stock_book():
    return wardrobe_estimate.data_file('hardware')


def group_rows(offer,key):
    return ((offer or {}).get('groups',{}).get(key) or {}).get('rows',[])


def selling_items(offer,fittings):
    lines=group_rows(offer,'hardware')
    if lines:
        return [(r['name'],r.get('article'),(number(r['qty'])+' '+r['unit']) if r['qty'] is not None else '—',
                 r.get('amount'),r.get('source')) for r in lines]
    return [(r['name'],r.get('article'),measured(r['qty'],r['unit']),None,None) for r in fittings]


def cost(c,price,offer,fittings,summary):
    rows=selling_items(offer,fittings)
    currency=(price or {}).get('currency','BYN')
    groups=(price or {}).get('groups') or {}
    amounts={key:groups.get(val) for key,val in wardrobe_estimate.GROUPS.items()}
    moneycol=671
    band(c,'Фурнитура и крепёж',LEFT,714,650)
    block(c,LEFT,653,650,32,DEEP)
    for x,s in [(44,'Наименование'),(358,'Артикул'),(490,'Количество'),(606,'Сумма')]:
        text(c,x,664,s,10,True,white)
    h=min(32,416/max(1,min(21,len(rows))))
    for j,(name,code,qty,val,src) in enumerate(rows[:21]):
        y=653-(j+1)*h
        if not j%2:
            block(c,LEFT,y,650,h)
        b=y+h/2-3.5
        text(c,44,b,name,10.4,False,INK,305)
        supplier(c,code,358,b,119,src)
        text(c,490,b,qty,10,False,INK,94)
        text(c,moneycol,b,money(val),10.5,True,INK,81,True)
    rule(c,LEFT,231,684)
    text(c,44,208,'Фурнитура, всего',13,True,DEEP)
    text(c,moneycol,208,money(amounts['hardware']),13,True,DEEP,right=True)
    note='Полная ведомость и фасовки — в документе «Закупка».'
    if len(rows)>21:
        note=f'Показана 21 позиция из {len(rows)}. В итоге учтена вся ведомость. '+note
    if not offer:
        note+=' Построчные цены не указаны в доступной смете.'
    paragraph(c,note,LEFT,178,645,10,color=MUTED)
    for k,base in [('materials',714),('work',550)]:
        band(c,wardrobe_estimate.GROUPS[k],714,base,RIGHT-714)
        values=group_rows(offer,k)
        if values:
            for j,r in enumerate(values[:5]):
                y=base-43-j*20
                text(c,714,y,r['name'],10,False,INK,246)
                text(c,1048,y,(number(r['qty'])+' '+r['unit']) if r.get('qty') is not None else '—',10,False,MUTED,82,True)
                text(c,RIGHT,y,money(r['amount']),10,True,DEEP,96,True)
            if len(values)>5:
                text(c,714,base-144,'Ещё '+str(len(values)-5)+' поз. включено в итог',9,False,MUTED)
        else:
            text(c,714,base-46,'По смете проекта',11,False,MUTED)
            text(c,RIGHT,base-46,money(amounts[k]),11,True,DEEP,right=True)
    block(c,714,282,RIGHT-714,113,PALE)
    for j,k in enumerate(('materials','hardware','work')):
        text(c,729,367-j*33,wardrobe_estimate.GROUPS[k],13,True,DEEP)
        text(c,RIGHT-14,367-j*33,money(amounts[k]),13,True,DEEP,183,True)
    text(c,714,231,'Стоимость проекта',14,True,DEEP)
    text(c,RIGHT,231,summary['amount'],16,True,DEEP,250,True)
    paragraph(c,((summary.get('note') or '')+'  Монтаж рассчитывается отдельно.').strip(),714,190,430,10,color=GOLD if summary.get('note') else MUTED)
    for x,end,who in [(34,440,'Заказчик'),(518,895,'Исполнитель'),(945,RIGHT,'Дата')]:
        text(c,x,88,who,11,True,MUTED)
        rule(c,x+94,86,end)


def client(name,scene,materials,visuals,hero,photo,price,offer,summary,brand,version):
    fonts()
    source,views,_=saved(scene)
    name=client_title(name)
    ref=title_info(scene,version)
    outputs=BytesIO()
    c=Canvas(outputs,pagesize=(W,H),pageCompression=1)
    c.setTitle(brand+'   /   '+name)
    c.setAuthor(brand)
    hidden=(scene.get('albumSettings') or {}).get('hide_prices') is True
    if hidden:
        price=offer=None
        summary.clear()
        summary['hidden']=True
    page_count=4 if hidden else 5
    stock_list=list(finishes(scene,materials,visuals))
    finish=next((title for role,title,_ in stock_list if 'Корпус' in role and title!='Материал уточняется'),None)
    cover(c,name,ref,brand,hero,views,photo,summary,finish,(price or {}).get('date'))
    def start(n,title,sub):
        header(c,name,ref,brand,'Альбом заказчика',title,sub,n,page_count)
    start(2,'План и расположение модулей','Вид сверху. Размеры модулей указаны в порядке Ш × В × Г, мм. Номера общие для всех четырёх документов.')
    locations(c,views)
    c.showPage()
    start(3,'Прозрачные виды и размеры',xr.HINT)
    xr.front_grid(c,xr.groups(views),(34,102,SPAN,627))
    text(c,LEFT,74,'Габариты сборки со всеми секциями   /   '+xr.envelope(views)+' мм',10,True,MARK,SPAN)
    text(c,LEFT,52,xr.filling_note(views),10,False,MUTED,SPAN)
    c.showPage()
    fittings=album_hardware.project_rows(source.scene)
    start(4,'Материалы и фурнитура','Образцы покрытий и комплектующие выбранной версии. Точный оттенок сверяйте по образцу.')
    gallery(c,stock_list,fittings)
    c.showPage()
    if not hidden:
        start(5,'Комплектация и стоимость заказа','Суммы в '+(price or {}).get('currency','BYN')+'   /   '+str((price or {}).get('date') or 'Цены уточняются'))
        cost(c,price,offer,fittings,summary)
        c.showPage()
    c.save()
    summary.update(pages=page_count,hardwarePages=1 if fittings else 0)
    return outputs.getvalue()


def stock_line(row):
    """Round only verified compatible sale units. Keep the customer estimate untouched."""
    code=str(row.get('article') or '')
    spec=stock_book().get(code) or {}
    unit=str(row.get('unit') or '')
    count=row.get('qty')
    price=row.get('unitPrice')
    qty=None if count is None else Decimal(str(count))
    if row.get('amount') is None or price is None:
        price=None
    amount=None if price is None else Decimal(str(price))
    pack=Decimal(str(spec.get('pack') or 1))
    unit_key=lambda u:str(u).strip().lower().rstrip('.')
    equivalent=unit_key(spec.get('unit'))==unit_key(unit)
    extra=None
    if qty is None:
        buy='Уточнить'
    elif pack>1 and equivalent:
        packs=(qty/pack).to_integral_value(rounding=ROUND_CEILING)
        buy=f'{number(packs)} × {number(pack)} {unit}'
        extra=packs*pack-qty
    elif pack>1:
        buy='Сверить фасовку'
        amount=None
    else:
        buy=f'{number(qty)} {unit}'
        extra=Decimal(0)
    value=None
    if extra is not None and amount is not None:
        value=(Decimal(str(row['amount']))+extra*amount).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)
    return dict(name=row['name'],code=code,src=row.get('source'),
                need=(number(qty)+' '+unit) if qty is not None else 'Уточнить',
                buy=buy,rate=rate(amount),pack=money(amount*pack if amount is not None else None),total=value)


def purchases(c,rows,offset,currency,subtotal,last):
    labels=['Артикул','Наименование','Нужно','Купить','За ед.','Фасовка','Сумма']
    anchors=[69,173,615,747,873,1018,1144]
    block(c,LEFT,676,SPAN,32,DEEP)
    for i,caption in enumerate(labels):
        text(c,anchors[i],687,caption,10,True,white,right=i>1)
    for j,r in enumerate(rows):
        y=676-(j+1)*32
        if not j%2:
            block(c,LEFT,y,SPAN,32)
        c.acroForm.checkbox(name='order_'+str(j+offset),tooltip=str(r['code'] or 'OK'),x=43,y=y+9,size=13,
                            buttonStyle='check',fillColor=white,borderWidth=.8,borderColor=MUTED,textColor=MARK)
        supplier(c,r['code'],69,y+11,96,r['src'])
        paragraph(c,fit_text(r['name'],645,'Sales',9.5),173,y+28,334,9.5)
        for i,k in enumerate(['need','buy','rate','pack','total'],2):
            text(c,anchors[i],y+11,money(r[k]) if k=='total' else r[k],10,k in ('buy','total'),
                 ACCENT if k=='buy' else INK,(99,124,111,114,115)[i-2],True)
    if not rows:
        text(c,LEFT,616,'В ведомости нет фурнитуры.',13,True,MARK)
    if last:
        rule(c,LEFT,148,RIGHT)
        text(c,LEFT,118,'Фурнитура с учётом фасовок',14,True,MARK)
        text(c,RIGHT,118,money(subtotal)+' '+currency if subtotal is not None else 'Требуется уточнение цен или фасовки',14,True,MARK,right=True)
    text(c,LEFT,79,'Суммы с учётом упаковок могут отличаться от расчёта по расходу. Перед оплатой сверьте цены и наличие у поставщика.',10,False,MUTED,SPAN)
    text(c,LEFT,56,'Отмечайте заказанные позиции в левой колонке. Артикулы со ссылками открывают страницы поставщиков.',10,False,MUTED,SPAN)


def tiles(c,entries,materials):
    cols=3 if materials else 4
    for j,r in enumerate(entries):
        x=LEFT+j%cols*(SPAN+12)/cols
        y=503-j//cols*214
        (swatch if materials else product)(c,r,x,y,(SPAN+12)/cols-12,203)


def totals(c,rows,subtotal,price,currency,complete):
    table(c,LEFT,703,(488,205,214,SPAN-907),('Материал','Количество','Цена, '+currency,'Сумма, '+currency),rows,size=10)
    total=price+subtotal if price is not None and subtotal is not None and complete else None
    for i,(name,amount) in enumerate([('Материалы',price),('Фурнитура по фасовкам',subtotal),('Итого за материалы и фурнитуру',total)]):
        y=202-i*45
        block(c,LEFT,y-12,SPAN,42,DEEP if i==2 else PALE)
        text(c,LEFT+14,y,name,14,True,white if i==2 else DEEP)
        text(c,RIGHT-14,y,money(amount)+' '+currency if amount is not None else 'Уточняется',14,True,white if i==2 else DEEP,right=True)
    text(c,LEFT,64,'Работы и монтаж в итог закупки не входят. Продажные цены относятся к этой версии расчёта.',10,False,MUTED)


def purchase(name,scene,materials,visuals,offer,brand,version):
    from .customer_hardware import light_rows, project_lighting_kits
    fonts()
    source,views,_=saved(scene)
    name=client_title(name)
    ref=title_info(scene,version)
    currency=(offer or {}).get('currency','BYN')
    fittings=album_hardware.project_rows(source.scene)
    rows=[stock_line(r) for r in group_rows(offer,'hardware')]
    if not rows and fittings:
        rows=[stock_line(dict(name=r['name'],article=r.get('article'),qty=r['qty'],
                              unit=wardrobe_estimate.UNITS.get(r['unit'],r['unit']))) for r in fittings]
    sub=sum((r['total'] for r in rows),Decimal(0)) if offer and all(r['total'] is not None for r in rows) else None
    pages=[]
    for start in range(0,max(1,len(rows)),16):
        pages.append(('Фурнитура к закупке','Потребность, фасовки и сумма покупки   /   '+currency+'   /   '+str((offer or {}).get('date') or 'Цены уточняются'),
                      purchases,(rows[start:start+16],start,currency,sub,start+16>=len(rows))))
    for start in range(0,len(fittings),12):
        pages.append(('Фурнитура в проекте','Количество на изделие. Фото серии отмечены отдельно.',tiles,(fittings[start:start+12],False)))
    distribution=[]
    kits=project_lighting_kits(source.scene['items'])
    for view in views:
        lines=module_rows(view.data['items'])
        for it in view.data['items']:
            kit=kits.get(it['item_id'])
            if kit:
                lines+=list(light_rows(kit))
        for r in lines:
            distribution.append((view.mark,view.name,r.get('article') or '—',r['name'],r['installed'],r['purchase']))
    widths=(75,210,136,376,126,SPAN-923)
    for group in paginate(distribution,widths,586,size=10):
        pages.append(('Комплектация по модулям','Позиции совпадают с чертежами. Количество по модулям приведено до общей закупки.',
                      table,(LEFT,708,widths,('Модуль','Название','Артикул','Позиция','Нужно','По модулю'),group,10)))
    stocks=list(finishes(scene,materials,visuals))
    for start in range(0,len(stocks),9):
        pages.append(('Образцы материалов','Сверьте название, декор и оттенок по физическому образцу.',tiles,(stocks[start:start+9],True)))
    mats=group_rows(offer,'materials')
    data=[(r['name'],number(r['qty'])+' '+r['unit'] if r['qty'] is not None else '—',rate(r['unitPrice']),money(r['amount'])) for r in mats]
    mat_total=(sum((Decimal(str(r['amount'])) for r in mats),Decimal(0))
               if offer and mats and all(r['amount'] is not None for r in mats) else None)
    batches=list(paginate(data,(488,205,214,SPAN-907),408,size=10)) or [[]]
    for group in batches[:-1]:
        pages.append(('Материалы','Продолжение списка на следующем листе.',table,
                      (LEFT,703,(488,205,214,SPAN-907),('Материал','Количество','Цена','Сумма'),group,10)))
    pages.append(('Материалы и сумма закупки','Итог включает все листы ведомости. Прочерк означает, что цена или количество требуют уточнения.',
                  totals,(batches[-1],sub,mat_total,currency,bool(offer and offer.get('complete')))))
    buf=BytesIO()
    c=Canvas(buf,pagesize=(W,H),pageCompression=1)
    c.setTitle(brand+'   /   Закупка   /   '+name)
    c.setAuthor(brand)
    for i,(title,subhead,paint,args) in enumerate(pages,1):
        header(c,name,ref,brand,'Закупка и комплектация',title,subhead,i,len(pages))
        if paint is table:
            paint(c,*args[:-1],size=args[-1])
        else:
            paint(c,*args)
        c.showPage()
    c.save()
    return buf.getvalue()


def assembly_checks(album,views,source):
    """Report only conditions present on these modules, never transplant reference issues."""
    checks=[]
    for name in source.unavailable:
        checks.append((name,'Для позиции нет панелей. Сверить исходник перед сборкой.'))
    for v in views:
        if v.tier=='shared':
            continue
        solids={s.part.get('mark') for s in v.solids}
        missing=[str(p['mark']) for p in v.data['parts'] if p.get('mark') not in solids]
        if missing:
            checks.append((v.mark,'Нет проекции для позиций '+', '.join(missing)+'. Нужна проверка по исходной модели.'))
        kinds={s.kind for s in v.solids}
        if 'back' in kinds:
            checks.append((v.mark,'Сверить диагонали и посадку задней стенки до её фиксации.'))
        if any(s.drawer is not None or s.kind=='drawer' for s in v.solids):
            checks.append((v.mark,'Сверить пары направляющих, ход ящиков и доступ к винтам на общей перегородке.'))
        if v.tier=='upper':
            checks.append((v.mark,'Перенести высоты навески с развёртки. Проверить основание и крепёж по месту.'))
    widths=(197,SPAN-197)
    for batch in paginate(checks,widths,572,size=11):
        album.add('Проверка узлов до сборки','Перед установкой сверьте размеры и доступ к крепежу.',
                  lambda c,r:table(c,LEFT,695,widths,('Модуль','Что проверить'),r,size=11),batch)


def assembly_end(album,views):
    from .production_drawing_assembly import exploded
    for v in views:
        drawers={}
        for s in v.building:
            if s.drawer is not None:
                drawers.setdefault(s.drawer,[]).append(s)
        for i,parts in enumerate(drawers.values(),1):
            if len(parts)<2:
                continue
            album.add(v.mark+'   /   Ящик '+str(i),'Сверьте размеры короба и положение фасада перед установкой направляющих.',
                      drawer_sheet,v,parts)
    album.add('Монтаж и приёмка','Проверить после установки и регулировки.',acceptance,views)


def drawer_sheet(c,v,solids):
    from .production_drawing_assembly import exploded
    band(c,'Разнесённая сборка',LEFT,712,532)
    exploded(c,solids,v,(LEFT,392,527,255))
    band(c,'Вид сверху',610,712,538)
    xr.transparent(c,v,solids,lambda p:xr.project_xz(v.frame.local(p)),(655,382,439,261),False)
    rows=[(s.part['mark'],s.part['name'],number(s.part['length']),number(s.part['width']),
           number(s.part['thickness'])) for s in solids]
    table(c,LEFT,325,(79,362,99,88,84),('Поз.','Деталь','Длина','Ширина','Толщина'),rows,size=10)
    band(c,'Последовательность',789,325,366)
    for j,line in enumerate(('Соединить стенки и дно по позициям. Сверить диагонали.',
                              'Установить направляющие на одном уровне. Проверить свободный ход.',
                              'Выставить фасад. Проверить зазоры, открывание и закрывание.')):
        paragraph(c,str(j+1)+'. '+line,789,277-62*j,358,11)


def acceptance(c,views):
    vals=['Корпуса выставлены по уровню, стыки совпадают с планом.',
          'Диагонали проверены. Крепёж затянут и соответствует основанию.',
          'Задние стенки и полки стоят на проектных отметках.',
          'Фасады отрегулированы, зазоры равномерные.',
          'Двери и ящики открываются без столкновений.',
          'Поверхности и кромки проверены, комплектация передана заказчику.']
    text(c,LEFT,668,'Габариты   /   '+xr.envelope(views)+' мм',16,True,MARK)
    for i,name in enumerate(vals):
        y=600-66*i
        c.acroForm.checkbox(name='check_'+str(i),x=LEFT,y=y-3,size=16,buttonStyle='check',fillColor=white,borderColor=MARK)
        text(c,LEFT+37,y,name,14,False,INK,SPAN-55)
        rule(c,LEFT,y-22,RIGHT)
    for x,end,who in [(34,437,'Сборщик'),(495,847,'Заказчик'),(906,RIGHT,'Дата')]:
        text(c,x,108,who,12,True,MARK)
        rule(c,x+97,105,end)

