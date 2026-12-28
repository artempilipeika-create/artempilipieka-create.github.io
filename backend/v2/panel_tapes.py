"""Explicit edge identities, ordered like the four blank_edge_code marks."""
from decimal import Decimal
from uuid import UUID

from pydantic import Field

from .auth_api import StrictModel


class PanelTape(StrictModel):
    # Store only public catalogue identity. Price, quantity and availability
    # are always resolved again against the selected release.
    edge_id: UUID
    article: str = Field(min_length=1, max_length=160, pattern=r'^[^\x00-\x1f]+$')
    name: str = Field(min_length=1, max_length=320, pattern=r'^[^\x00-\x1f]+$')
    width: float = Field(ge=10, le=200, allow_inf_nan=False)
    thickness: float = Field(ge=.4, le=3, allow_inf_nan=False)


def validate(item):
    choices = item.blank_edge_materials
    if choices is None:
        return
    if (item.module_type != 'blank' or not item.blank_thickness_mm or item.blank_thickness_mm < 10
            or item.blank_front_frame or item.blank_front_material or not any(choices)):
        raise ValueError('Кромку из каталога можно назначить только на торцы плитных деталей.')
    marks = item.blank_edge_code or '0000'
    for pos, chosen in enumerate(choices):
        if not chosen:
            continue
        if marks[pos] != '1':
            raise ValueError('Снимите назначение кромки перед отключением торца.')
        if chosen.width < item.blank_thickness_mm or chosen.thickness != item.blank_edge_thickness_mm:
            raise ValueError('Проверьте толщину и ширину выбранной кромки '+chosen.article+'.')


def selected(book, edge_id, article, tape, board, width):
    """Never substitute a lookalike or a second width with a shared SKU."""
    for edge in book.get('edgesByArticle', {}).get(article, ()):
        if (str(edge.get('edge_id')) == str(edge_id) and Decimal(str(edge['thickness'])) == tape
                and Decimal(str(edge['width'])) == Decimal(str(width)) >= board):
            return edge
    return None


def assignments(item):
    return item.get('blank_edge_materials') or (None,) * 4


def note(item):
    rows = [f"{side} · {edge['article']} · {float(edge['width']):g} × {float(edge['thickness']):g} мм"
            for side, edge in zip(('X1','X2','Y1','Y2'), assignments(item)) if edge]
    return ('ПВХ по каталогу · ' + ', '.join(rows)) if rows else ''
