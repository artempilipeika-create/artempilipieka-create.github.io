"""Client album with the approved cover and automatic material/list continuations.

Optional hardware sheets collect the installed fittings across the saved project.
"""
from io import BytesIO
from html import escape
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.colors import HexColor, white
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.utils import ImageReader
from .localized_pdf import Canvas, Paragraph
from .photo_brand import DEFAULT_BRAND, draw_pdf_brand
from .kitchen_worktop import carries_worktop
from .wardrobe_photo import subject
from .sales_album import fonts, client_title, material_name
from .wardrobe_estimate_pdf import money
from .wardrobe_estimate import project_prices
from .three_d_open_tall import open_tall_variant
from .album_materials import sample
from .album_elevation import draw as draw_elevation, elevation_sheets, validate_geometry
from . import album_wardrobe, album_hardware, album_hardware_pdf
from .album_layout import schedule
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from pathlib import Path
import hashlib
from PIL import Image, ImageStat

VERSION = 'mf-kitchen-album-v3-pagination'
W, H = landscape(A4)
M = 36
INK = HexColor('#19382e')
MUTED = HexColor('#647168')
PAPER = HexColor('#f6f3ed')


def material_pages(scene, materials, visuals):
    """Keep each sample with its complete name; overflow gets another card/page."""
    fields = [('КОРПУС', 'body_variant_id'), ('ФАСАДЫ', 'front_variant_id'),
              ('ЦОКОЛЬ', 'plinthMaterialId'), ('СТОЛЕШНИЦА', 'countertopMaterialId')]
    width=(W-2*M-24)/2
    available=H-126-118
    cards=[]
    for title,field in fields:
        relevant=[it for it in scene['items'] if not (
            field=='front_variant_id' and open_tall_variant(it)) and not (
            field in ('plinthMaterialId','countertopMaterialId') and it.get('module_type')=='wall_cabinet') and not (
            field=='countertopMaterialId' and not carries_worktop(it))]
        ids=list(dict.fromkeys(str(it.get(field) or '') for it in relevant))
        swatch=72 if len(ids)==1 else 32
        label_width=width-40-swatch-14
        entries=[]
        for ident in ids:
            visual=sample(visuals.get(ident)) if ident in materials else sample()
            paragraph=Paragraph(escape(material_name(materials,ident)),ParagraphStyle(
                'material',fontName='Sales',fontSize=11,leading=14.5,textColor=INK))
            pending=[paragraph]
            while pending:
                part=pending.pop(0);_,name_height=part.wrap(label_width,H*100)
                if name_height+76>available:
                    # Very long catalogue names continue without truncation or tiny type.
                    pieces=part.split(label_width,available-76)
                    if len(pieces)<2:raise ValueError('Не удалось разместить название материала.')
                    pending=pieces+pending;continue
                entries.append((part,name_height,visual,max(swatch,name_height+16)))
        chunks=[];chunk=[];used=60
        for entry in entries:
            extra=entry[3]+(8 if chunk else 0)
            if chunk and used+extra>available:
                chunks.append(chunk);chunk=[];used=60;extra=entry[3]
            chunk.append(entry);used+=extra
        chunks.append(chunk)
        for n,chunk in enumerate(chunks):
            height=max(138,60+sum(e[3] for e in chunk)+max(0,len(chunk)-1)*8)
            cards.append((title+(' · ПРОДОЛЖЕНИЕ' if n else ''),chunk,swatch,height))
    pages=[];rows=[];used=0
    for start in range(0,len(cards),2):
        pair=cards[start:start+2];height=max(card[3] for card in pair)
        if rows and used+18+height>available:
            pages.append(rows);rows=[];used=0
        used+=height+(18 if rows else 0);rows.append((pair,height))
    if rows:pages.append(rows)
    return pages


def schedule_pages(items):
    """Balance two readable columns, then continue the complete list on another sheet."""
    column=(W-2*M-24)/2
    style=ParagraphStyle('schedule',fontName='Sales',fontSize=8.5,leading=11.5,textColor=INK)
    measured=[]
    for ids,label,dimensions in schedule(items):
        p=Paragraph(escape(ids+'. '+label)+'<br/>'+escape(dimensions+' мм'),style)
        _,height=p.wrap(column-16,H);measured.append((p,max(32,height+9)))
    def balance(rows):
        split=min(range(1,len(rows)+1),key=lambda k:max(sum(h for _,h in rows[:k]),sum(h for _,h in rows[k:])))
        return [rows[:split],rows[split:]]
    pages=[];rows=[]
    for row in measured:
        trial=balance(rows+[row])
        if rows and max(sum(h for _,h in col) for col in trial)>H-155-180:
            pages.append(balance(rows));rows=[]
        rows.append(row)
    if rows:pages.append(balance(rows))
    return pages


def price_summary(price):
    """Customer amounts for the printed album and its matching screen preview."""
    price = price or {}
    currency = price.get('currency', 'BYN')

    def labeled(value):
        return money(value) + ' ' + currency if value is not None else 'Уточняется'

    project = project_prices(price)
    total = project['with_hardware']
    amount = labeled(total)
    amounts = {'material_work': labeled(project['without_hardware']), 'hardware': labeled(project['hardware'])}
    note = 'Предварительный расчёт' if total is not None and not project['complete'] else ''
    return dict(label='Стоимость проекта', amount=amount, total_label='Итого', note=note,
                caption='Стоимость проекта — '+amount if total is not None else '',
                groups=amounts,
                date='.'.join(reversed(price.get('date', '').split('-'))))


def draw_cover(c, name, scene, hero, caption, brand):
    # Approved cover 2: original image to the page edges, brand above, order/title below.
    cover_font=Path(__file__).with_name('document_assets')/'DejaVuSerif.ttf'
    if hashlib.sha256(cover_font.read_bytes()).hexdigest()!='8f2c103bfa3fd5de71f1b92b18f21906b5a26871fb7e19a9a4c9af539c3cc7ab':
        raise ValueError('Font integrity failure')
    if 'SalesSerif' not in pdfmetrics.getRegisteredFontNames():pdfmetrics.registerFont(TTFont('SalesSerif',str(cover_font)))
    picture=ImageReader(BytesIO(hero));iw,ih=picture.getSize();factor=max(W/iw,H/ih)
    c.drawImage(picture,(W-iw*factor)/2,(H-ih*factor)/2,iw*factor,ih*factor)
    with Image.open(BytesIO(hero)) as im:
        # Select readable text colour without altering or recompressing the photo.
        grey=im.convert('L')
        top_luma=ImageStat.Stat(grey.crop((0,0,iw,max(1,int(ih*.08))))).mean[0]
        bottom_luma=ImageStat.Stat(grey.crop((0,int(ih*.80),iw,ih))).mean[0]
        if caption:
            # Sample the printed corner after the original image has been cropped to fill the sheet.
            left = (iw-W/factor)/2
            top = (ih-H/factor)/2
            corner = grey.resize((1,1), Image.Resampling.BOX, (
                left+.64*W/factor, top+.90*H/factor, left+.965*W/factor, top+.96*H/factor))
            caption_ink = HexColor('#202020') if corner.getpixel((0,0))>135 else white
    top_ink=INK if top_luma>140 else white;bottom_ink=INK if bottom_luma>140 else white
    if brand == DEFAULT_BRAND:
        c.saveState()
        spacing=2.4;size=19
        brand_width=pdfmetrics.stringWidth(brand,'SalesBold',size)+(len(brand)-1)*spacing
        t=c.beginText((W-brand_width)/2,H-30);t.setFont('SalesBold',size);t.setCharSpace(spacing);t.setFillColor(top_ink);t.textLine(brand);c.drawText(t)
        c.restoreState()
    else:
        draw_pdf_brand(c, brand, 44, H-12, W-88, 24, top_ink, centered=True)
    order=str((scene.get('albumSettings') or {}).get('order_number') or '').strip()
    width = W*.55 if caption else W-64
    order_label = 'ЗАКАЗ № '+(order or 'не указан')
    order_size = min(8.5, 8.5*width/pdfmetrics.stringWidth(order_label, 'SalesBold', 8.5))
    c.setFont('SalesBold',order_size);c.setFillColor(bottom_ink)
    c.drawString(32,91,order_label)
    sizes = [(24,28), (18,21), (13,15), (10,12), (8,10)]
    for size, leading in sizes:
        style=ParagraphStyle('cover-title',fontName='SalesSerif',fontSize=size,leading=leading,textColor=bottom_ink)
        title=Paragraph(escape(name),style);_,th=title.wrap(width,90)
        if th<=70:break
    if th>70:raise ValueError('Название слишком длинное для обложки. Сократите название проекта.')
    title.drawOn(c,32,79-th)
    if caption:
        size = min(12, 12 * (W*.38) / pdfmetrics.stringWidth(caption, 'Sales', 12))
        width = pdfmetrics.stringWidth(caption, 'Sales', size)
        right, baseline = W-32, 30
        c.saveState()
        c.setFillColor(caption_ink)
        c.setStrokeColor(caption_ink)
        c.setLineWidth(.5)
        c.line(right-width, baseline+size+5, right, baseline+size+5)
        c.setFont('Sales', size)
        c.drawRightString(right, baseline, caption)
        c.restoreState()
    return order


def render(name, scene, materials, hero, detail=None, photo=True, *, material_visuals=None, elevation_geometry=None, include_hardware=False, price=None, page_info=None, brand=DEFAULT_BRAND):
    fonts()
    if not hero or not scene.get('items'):
        raise ValueError('Добавьте мебель и вид проекта.')
    name = client_title(name)
    material_visuals = material_visuals or {}
    material_sheets=material_pages(scene,materials,material_visuals)
    schedule_sheets=schedule_pages(scene['items'])
    drawings=album_wardrobe.drawing_sets(scene['items'])
    mode=subject(scene['items'],drawings)
    product={'kitchen':'КУХНЯ','wardrobe':'ШКАФ','mixed':'МЕБЕЛЬ'}[mode]
    details=validate_geometry(scene['items'],elevation_geometry)
    views = elevation_sheets(scene['items']) if None in drawings else []
    sheets = [(None, part) for part in views] + [(cabinet, None) for cabinet in drawings if cabinet is not None]
    hardware_sheets = album_hardware_pdf.sheets(album_hardware.project_rows(scene), W, H) if include_hardware else []
    hardware_start = 2 + len(sheets)
    material_start = hardware_start + len(hardware_sheets)
    schedule_start=material_start+len(material_sheets)
    page_count=schedule_start-1+len(schedule_sheets)
    out = BytesIO()
    c = Canvas(out, pagesize=(W, H), pageCompression=1)
    c.setTitle(name if brand != DEFAULT_BRAND else DEFAULT_BRAND + ' | ' + name)
    c.setAuthor(brand)

    def text(value, x, top, width, size=11, bold=False, color=INK):
        p = Paragraph(escape(str(value)).replace('\n', '<br/>'), ParagraphStyle(
            'album', fontName='SalesBold' if bold else 'Sales', fontSize=size,
            leading=size * 1.4, textColor=color))
        _, height = p.wrap(width, H)
        p.drawOn(c, x, top-height)
        return height

    def page(number, title):
        c.setFillColor(PAPER)
        c.rect(0, 0, W, H, fill=1, stroke=0)
        draw_pdf_brand(c, brand, M, H-24, W*0.52, 12, INK)
        text(product+' ПО ВАШЕМУ ПРОЕКТУ', W-290, H-26, 254, 8, color=MUTED)
        title_height = text(title, M, H-66, W-2*M, 25, True)
        c.setStrokeColor(HexColor('#d7ddd5'))
        c.line(M, 40, W-M, 40)
        text(name[:100], M, 30, W-2*M-65, 8, color=MUTED)
        text(f'{number:02d} / {page_count:02d}', W-90, 30, 54, 8, color=MUTED)
        return H-66-title_height-18

    hidden=(scene.get('albumSettings') or {}).get('hide_prices') is True
    pricing = {'caption':''} if hidden else price_summary(price)
    order = draw_cover(c, name, scene, hero, pricing['caption'], brand)
    c.showPage()

    for sheet_number, (cabinet, groups) in enumerate(sheets, 2):
        c.setFillColor(white);c.rect(0,0,W,H,fill=1,stroke=0)
        draw_pdf_brand(c, brand, 32, H-20, W*0.52, 12, INK)
        text('ЗАКАЗ № '+(order or 'не указан'),W-250,H-22,218,8,True)
        title=('Кухня. Вид спереди' if mode=='kitchen' else 'Общий вид спереди') if cabinet is None else cabinet[0]['name'].split(' · ')[0]+' · 2D'
        if cabinet is None and len(views) > 1:
            title += f' · {sheet_number-1} / {len(views)}'
        text(title,32,H-50,W-64,22,True)
        reference=f'лист {schedule_start}' if len(schedule_sheets)==1 else f'листы {schedule_start}–{page_count}'
        text(f'Фасады условно сняты. Состав модулей — {reference}. Размеры в мм.',32,H-83,W-64,8,color=MUTED)
        if cabinet is None:
            draw_elevation(c,groups,details,32,H-103,W-64,69)
        else:
            album_wardrobe.draw(c,cabinet,32,H-103,W-64,69,details)
        c.setStrokeColor(HexColor('#d7ddd5'));c.line(32,48,W-32,48)
        text(name,32,36,W-115,8,color=MUTED);text(f'{sheet_number:02d} / {page_count:02d}',W-80,36,48,8,color=MUTED)
        c.showPage()

    for i, sheet in enumerate(hardware_sheets, hardware_start):
        page(i, 'Фурнитура в проекте')
        album_hardware_pdf.draw(c, sheet, (W, H), None, i == hardware_start)
        c.showPage()

    gap = 24
    width = (W-2*M-gap)/2
    for sheet, rows in enumerate(material_sheets):
        page(material_start+sheet, 'Материалы и характер' if sheet == 0 else 'Материалы · продолжение')
        top = H-126
        for cards, card_height in rows:
            for col, (title, entries, swatch, _) in enumerate(cards):
                x = M + col*(width+gap)
                c.setFillColor(white)
                c.roundRect(x, top-card_height, width, card_height, 8, fill=1, stroke=0)
                text(title, x+20, top-16, width-40, 9, True, MUTED)
                cursor = top-44
                if not entries:
                    text('Не предусмотрено проектом', x+20, cursor, width-40, 11)
                for paragraph, name_height, visual, height in entries:
                    sy = cursor-(height-swatch)/2-swatch
                    c.setFillColor(HexColor(visual['color']) if visual['color'] else PAPER)
                    c.roundRect(x+20, sy, swatch, swatch, 3, fill=1, stroke=0)
                    if visual['image']:
                        c.drawImage(ImageReader(BytesIO(visual['image'])), x+20, sy, swatch, swatch,
                                    preserveAspectRatio=True, anchor='c', mask='auto')
                    elif not visual['color']:
                        c.setStrokeColor(HexColor('#c9d0c7'))
                        c.line(x+26, sy+6, x+swatch+14, sy+swatch-6)
                    c.setStrokeColor(HexColor('#d7ddd5'))
                    c.roundRect(x+20, sy, swatch, swatch, 3, fill=0, stroke=1)
                    tx = x+20+swatch+14
                    label_top = cursor-(height-name_height-16)/2
                    paragraph.drawOn(c, tx, label_top-name_height)
                    text(visual['label'], tx, label_top-name_height-4, width-40-swatch-14, 8, color=MUTED)
                    cursor -= height+8
            top -= card_height+18
        text('Декоры и образцы привязаны к выбранным материалам. Цвет и масштаб рисунка на экране условны; окончательный выбор - по физическому образцу.', M, 100, W-2*M, 10, color=MUTED)
        c.showPage()

    column=(W-2*M-24)/2
    for sheet, columns in enumerate(schedule_sheets):
        page(schedule_start+sheet, ('Ваша кухня. Ваш комплект.' if mode=='kitchen' else 'Комплектация шкафа' if mode=='wardrobe' else 'Комплектация проекта') if sheet == 0 else 'Комплект · продолжение')
        text({'kitchen':'Состав кухни','wardrobe':'Состав шкафа','mixed':'Состав проекта'}[mode],M,H-125,W-2*M,15,True)
        schedule_height=max(sum(h for _,h in part) for part in columns)
        compact=schedule_height>H-155-250
        for col,part in enumerate(columns):
            cursor=H-155;px=M+col*(column+24)
            for p,height in part:
                c.setFillColor(white);c.roundRect(px,cursor-height,column,height-4,4,fill=1,stroke=0)
                _,ph=p.wrap(column-16,H);p.drawOn(c,px+8,cursor-6-ph);cursor-=height
        if sheet == len(schedule_sheets)-1:
            bottom, height = (109, 58) if compact else (140, 96)
            top = bottom + height
            c.setStrokeColor(HexColor('#a9ada9'))
            c.setLineWidth(.5)
            c.line(M, top, W-M, top)
            left = M+4
            if not hidden:
                amount = pricing['amount'] if pricing['caption'] else 'Уточнит менеджер'
                text(pricing['label'] + ' — ' + amount, left, top-(9 if compact else 17),
                     W/2-M, 12 if compact else 15, color=HexColor('#252525'))
                date_caption = 'Расчёт от ' + pricing['date'] if pricing['date'] else ''
                if pricing['note']:
                    date_caption = ' от '.join(filter(None, (pricing['note'], pricing['date'])))
                if date_caption:
                    text(date_caption, left, bottom+(15 if compact else 32),
                         W/2-M, 8 if compact else 10, color=MUTED)
                row_height = 15 if compact else 23
                y = bottom + (height + row_height)/2 - 4
                for key, title in (('material_work', 'Материал и работа'), ('hardware', 'Фурнитура')):
                    c.setFillColor(HexColor('#252525'))
                    c.setFont('Sales', 9 if compact else 11)
                    c.drawString(W*.55, y, title)
                    c.drawRightString(W-M-4, y, pricing['groups'][key])
                    y -= row_height
            assembly = 'Для самостоятельной сборки. Монтаж и доставка оговариваются отдельно.'
            terms = 'Согласуйте размеры, материалы и комплектацию. Состав фурнитуры, обработку и комплектность подтверждаем перед заказом. Техника и декор на изображении не означают включение в поставку.'
            text(assembly+' '+terms, M, 98 if compact else 120, W-2*M, 8.5 if compact else 10, color=MUTED)
        else:
            text('Продолжение состава — на следующем листе.',M,120,W-2*M,10,color=MUTED)
        c.showPage()
    c.save()
    if page_info is not None:
        page_info.update(pages=page_count, hardwarePages=len(hardware_sheets))
    return out.getvalue()
