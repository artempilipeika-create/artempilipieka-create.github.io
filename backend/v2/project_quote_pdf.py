"""Print the already published client projection, never current project data or cost."""
from decimal import Decimal
from html import escape
from io import BytesIO

from PIL import Image as PillowImage
from reportlab.lib.colors import HexColor, white
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Image, PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from .photo_brand import draw_pdf_brand
from .sales_album import fonts

PAGE = landscape(A4)
MARGIN = 42
WIDTH = PAGE[0] - 2 * MARGIN
INK = HexColor('#183b30')
MUTED = HexColor('#52665e')
LINE = HexColor('#dce5df')
PAPER = HexColor('#f2f6f2')


def amount(value, currency='BYN'):
    if value is None:
        return 'Уточняется'
    return f'{Decimal(str(value)):,.2f}'.replace(',', '\u00a0').replace('.', ',') + ' ' + currency


def dimensions(value):
    if not value or any(v is None for v in value):
        return 'Уточняются'
    return ' × '.join(f'{v:g}' for v in value) + '\u00a0мм'


def caption(number):
    return f'М{number}'


def picture(data, width, height):
    buffer = BytesIO(data)
    with PillowImage.open(buffer) as photo:
        scale = min(width / photo.width, height / photo.height)
        size = photo.width * scale, photo.height * scale
    buffer.seek(0)
    return Image(buffer, *size)


def render(offer, images):
    fonts()
    currency = offer.get('currency', 'BYN')
    stream = BytesIO()
    doc = SimpleDocTemplate(stream, pagesize=PAGE, leftMargin=MARGIN, rightMargin=MARGIN,
                            topMargin=82, bottomMargin=45, title=offer['project_name'],
                            author=offer['brand'])

    def paragraph(value, size=11, *, bold=False, muted=False, color=None):
        style = ParagraphStyle('proposal', fontName='SalesBold' if bold else 'Sales',
                               fontSize=size, leading=size * 1.32,
                               textColor=color or (MUTED if muted else INK),
                               splitLongWords=True)
        return Paragraph(escape(str(value)).replace('\n', '<br/>'), style)

    def page(canvas, document):
        draw_pdf_brand(canvas, offer['brand'], MARGIN, PAGE[1] - 35, WIDTH * .63, 16, INK)
        canvas.setFont('Sales', 10)
        canvas.setFillColor(MUTED)
        canvas.drawRightString(PAGE[0] - MARGIN, PAGE[1] - 48,
                               f"КП № {offer['number']}   |   {offer['date']}")
        canvas.setStrokeColor(LINE)
        canvas.line(MARGIN, PAGE[1] - 69, PAGE[0] - MARGIN, PAGE[1] - 69)
        canvas.line(MARGIN, 34, PAGE[0] - MARGIN, 34)
        canvas.drawRightString(PAGE[0] - MARGIN, 19, str(document.page))

    status = 'Итоговая цена' if offer['status'] == 'final' else 'Предварительно'
    title_size = 23 if len(offer['project_name']) <= 35 else 20
    summary = Table(
        [[paragraph(offer['project_name'], title_size, bold=True), paragraph(amount(offer['total'], currency), 24, bold=True)],
         [paragraph('Комплектация ' + offer['variant_label'], muted=True), paragraph(status, muted=True)]],
        colWidths=[WIDTH * .68, WIDTH * .32],
        style=[('BACKGROUND', (0, 0), (-1, -1), PAPER), ('VALIGN', (0, 0), (-1, -1), 'TOP'),
               ('LEFTPADDING', (0, 0), (-1, -1), 14), ('RIGHTPADDING', (0, 0), (-1, -1), 14),
               ('TOPPADDING', (0, 0), (-1, 0), 12), ('BOTTOMPADDING', (0, 1), (-1, 1), 12)],
    )
    views = Table([[picture(image, WIDTH / 2 - 18, 188) for image in images[:2]],
                   [paragraph('Вид спереди', muted=True), paragraph('Вид под углом', muted=True)]],
                  colWidths=[WIDTH / 2] * 2,
                  style=[('ALIGN', (0, 0), (-1, 0), 'CENTER'),
                         ('VALIGN', (0, 0), (-1, 0), 'MIDDLE')])
    story = [summary, Spacer(1, 13), views, Spacer(1, 13)]
    for key, title in (('assembly','Сборка'), ('delivery','Доставка')):
        if offer.get(key) is not None:
            story.extend([paragraph(title+' · '+amount(offer[key], currency), bold=True), Spacer(1, 4)])
    if offer['installation'] is not None:
        story.extend([paragraph('Монтаж · ' + amount(offer['installation'], currency), bold=True), Spacer(1, 4)])
    if fx_date := (offer.get('fx') or {}).get('date'):
        story.extend([paragraph('Курс НБРБ · ' + fx_date, muted=True), Spacer(1, 4)])
    if offer['installation_terms']:
        story.extend([paragraph(offer['installation_terms']), Spacer(1, 8)])
    if offer['missing']:
        story.append(paragraph(f"Позиций с уточнением цены · {offer['missing']}", muted=True))

    if len(images) == 3:
        story.extend([PageBreak(), paragraph('Фоторендер', 24, bold=True), Spacer(1, 14),
                      picture(images[2], WIDTH, 395)])

    story.extend([PageBreak(), paragraph('Состав и материалы', 22, bold=True), Spacer(1, 12)])
    columns = [55, 170, 145, WIDTH - 370]
    rows = [[paragraph(title, 10, bold=True, color=white)
             for title in ('№', 'Название', 'Размеры Ш × В × Г', 'Материалы и наполнение')]]
    for module in offer['modules']:
        material_rows = [f"{value['role']} · {value['name']}"
                         + (f" · {value['article']}" if value['article'] else '')
                         for value in module['materials']]
        fittings = [f"{value['name']} · {value['installed']}" for value in module['hardware']]
        extra = '\n'.join(material_rows + fittings) or 'Наполнение уточняется'
        rows.append([paragraph(caption(module['number'])), paragraph(module['name'], bold=True),
                     paragraph(dimensions(module['dimensions'])), paragraph(extra, 9)])
    story.append(Table(rows, colWidths=columns, repeatRows=1, splitInRow=1,
                      style=TableStyle([('BACKGROUND', (0, 0), (-1, 0), INK),
                                       ('ROWBACKGROUNDS', (0, 1), (-1, -1), [white, PAPER]),
                                       ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                                       ('TOPPADDING', (0, 0), (-1, -1), 8),
                                       ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
                                       ('LEFTPADDING', (0, 0), (-1, -1), 10),
                                       ('RIGHTPADDING', (0, 0), (-1, -1), 10)])))
    if offer['unpriced']:
        story.extend([Spacer(1, 14), paragraph('Что влияет на итоговую цену', 14, bold=True), Spacer(1, 7)])
        for item in offer['unpriced']:
            article = f" · арт. {item['article']}" if item['article'] else ''
            story.extend([paragraph(f"{item['name']}{article} · {item['reason']}", 10), Spacer(1, 4)])
    doc.build(story, onFirstPage=page, onLaterPages=page)
    return stream.getvalue()
