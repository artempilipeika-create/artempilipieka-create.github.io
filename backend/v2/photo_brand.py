"""Use the account's company name on customer-facing photos and albums."""
from io import BytesIO
from pathlib import Path
import unicodedata
from urllib.parse import quote

from PIL import Image, ImageDraw, ImageFont


DEFAULT_BRAND = 'MARTIN FOREST'
FONT_FILE = Path(__file__).with_name('document_assets') / 'DejaVuSans-Bold.ttf'


def account_brand(company_name):
    visible = ''.join(c for c in (company_name or '') if not unicodedata.category(c).startswith('C')
                      or c.isspace())
    return ' '.join(visible.split()) or DEFAULT_BRAND


def brand_lines(label, width, measure):
    """Keep the original spelling, including company names with long individual words."""
    lines = []
    current = ''
    for word in label.split():
        candidate = f'{current} {word}' if current else word
        if measure(candidate) <= width:
            current = candidate
            continue
        if current:
            lines.append(current)
            current = ''
        for letter in word:
            if current and measure(current + letter) > width:
                lines.append(current)
                current = ''
            current += letter
    if current:
        lines.append(current)
    return lines


def draw_pdf_brand(canvas, label, x, top, width, size, ink, *, centered=False):
    from reportlab.pdfbase.pdfmetrics import stringWidth

    while True:
        lines = brand_lines(label, width, lambda line: stringWidth(line, 'SalesBold', size))
        if len(lines) <= 2 or size <= 2:
            break
        size -= 1
    canvas.saveState()
    canvas.setFillColor(ink)
    for i, line in enumerate(lines):
        offset = (width - stringWidth(line, 'SalesBold', size)) / 2 if centered else 0
        text = canvas.beginText(x + offset, top - size - i * size * 1.15)
        text.setFont('SalesBold', size)
        text.textLine(line)
        canvas.drawText(text)
    canvas.restoreState()


def branded_photo(jpeg, label):
    if label == DEFAULT_BRAND:
        return jpeg
    with Image.open(BytesIO(jpeg)) as source:
        image = source.convert('RGB')
    width, height = image.size
    margin = max(3, round(min(width, height) * .026))
    pad = max(2, round(margin * .7))
    maximum = max(10, width - 2 * margin - 2 * pad)
    size = max(10, round(min(width, height) * .036))
    while True:
        font = ImageFont.truetype(str(FONT_FILE), size)
        lines = brand_lines(label, maximum, font.getlength)
        leading = round(size * 1.24)
        if len(lines) * leading + 2 * pad <= height - 2 * margin or size <= 3:
            break
        size -= 1
    box_width = round(max(map(font.getlength, lines))) + 2 * pad
    box_height = len(lines) * leading + 2 * pad
    draw = ImageDraw.Draw(image, 'RGBA')
    draw.rounded_rectangle((margin, margin, margin + box_width, margin + box_height),
                           radius=max(2, pad // 2), fill=(20,38,33,228))
    for i, line in enumerate(lines):
        draw.text((margin + pad, margin + pad + i * leading), line,
                  font=font, anchor='lt', fill=(255,255,255,255))
    output = BytesIO()
    image.save(output, 'JPEG', quality=98, subsampling=0)
    return output.getvalue()


def download_name(label):
    clean = ''.join(c for c in label if c not in '<>:"/\\|?*').strip(' .')[:100]
    return "attachment; filename=Render.jpg; filename*=UTF-8''" + quote((clean or 'Render') + ' - Render.jpg')
