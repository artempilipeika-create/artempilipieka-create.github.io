"""Translate the presentation layer before ReportLab measures or paints a label."""
from html import escape, unescape
import re

from reportlab.pdfbase.pdfmetrics import stringWidth as _string_width
from reportlab.pdfgen.canvas import Canvas as _Canvas
from reportlab.platypus import Paragraph as _Paragraph, Table as _Table

from .localization import current_language, text


_TAGS = re.compile(r'(<[^>]+>)')


def _html(value):
    if not isinstance(value, str) or current_language.get() == 'ru':
        return value
    parts = _TAGS.split(value)
    for i in range(0, len(parts), 2):
        unescaped = unescape(parts[i])
        translated = text(unescaped)
        if translated != unescaped:
            parts[i] = escape(translated, quote=False)
    return ''.join(parts)


class Canvas(_Canvas):
    def __init__(self, *args, **kwargs):
        if kwargs.get('lang') is None:
            kwargs['lang'] = current_language.get()
        super().__init__(*args, **kwargs)

    def drawString(self, x, y, value, *args, **kwargs):
        return super().drawString(x, y, text(value), *args, **kwargs)

    def drawRightString(self, x, y, value, *args, **kwargs):
        return super().drawRightString(x, y, text(value), *args, **kwargs)

    def drawCentredString(self, x, y, value, *args, **kwargs):
        return super().drawCentredString(x, y, text(value), *args, **kwargs)

    def setTitle(self, title):
        return super().setTitle(text(title))


def Paragraph(value, *args, **kwargs):
    return _Paragraph(_html(value), *args, **kwargs)


def Table(data, *args, **kwargs):
    if current_language.get() != 'ru':
        data = [[text(cell) for cell in row] for row in data]
    return _Table(data, *args, **kwargs)


def stringWidth(value, *args, **kwargs):
    return _string_width(text(value), *args, **kwargs)
