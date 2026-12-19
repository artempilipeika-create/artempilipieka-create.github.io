"""Read the embedded B3D in memory. BLN paths and other documents are never opened externally."""
from collections import Counter
import io
import re
import unicodedata

import olefile
from fastapi import HTTPException

from . import label_model
from .security import error

MAGIC = b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1'


def extract(data, selection=''):
    """Only direct BAZIS document streams. Avoid any archive path extraction."""
    try:
        # Validate sector and allocation table sizes before handing input to the OLE reader.
        if len(data) < 512 or data[:8] != MAGIC:
            raise ValueError()
        shift = int.from_bytes(data[30:32], 'little')
        if shift not in (9,12) or len(data) % (1 << shift):
            raise ValueError()
        if int.from_bytes(data[44:48], 'little') > len(data) >> shift:
            raise ValueError()
        with olefile.OleFileIO(io.BytesIO(data), raise_defects=olefile.DEFECT_INCORRECT) as container:
            entries = container.listdir(streams=True, storages=False)
            if len(entries)>16000:
                raise ValueError()
            models = [path for path in entries if path[-1].lower().endswith('.b3d')]
            drawings = sum(path[-1].lower().endswith('.ldw') for path in entries)
            if not models:
                error(422,'LABEL_NO_B3D')
            if len(models)>64:
                error(413,'LABEL_TOO_LARGE')
            if len(models)>1 and not selection:
                raise HTTPException(409,detail={'code':'LABEL_CHOOSE_MODEL',
                    'sizes':[container.get_size(p) for p in models]})
            if selection and not re.fullmatch('[1-9][0-9]?',selection):
                raise ValueError()
            number = int(selection or 1)
            path = models[number-1]
            size = container.get_size(path)
            if not 16 < size <= label_model.MAX_INPUT:
                raise ValueError()
            model = container.openstream(path).read(size+1)
            if len(model)!=size or not model.startswith(b'BZ85'):
                raise ValueError()
            return model, {'drawings':drawings,'model':number,'models':len(models)}
    except HTTPException:
        raise
    except Exception:
        error(422,'LABEL_BAD_LIBRARY')


def position(v):
    normalized = unicodedata.normalize('NFC',str(v or '')).strip().upper().replace('М','M')
    if re.fullmatch('[0-9]+',normalized):
        return normalized.lstrip('0') or '0'
    return normalized


def print_rows(parts):
    """Positions may restart per cabinet. Panel name distinguishes those groups."""
    from .label_marks import guide
    def key(p):
        return position(p['pos']),unicodedata.normalize('NFC',p['name']).strip().upper()
    counts = Counter((key(p),p['copy']) for p in parts)
    ambiguous = {pair for (pair,_),n in counts.items() if n>1}
    rows = []
    for p in parts:
        pos = position(p['pos'])
        if not pos or key(p) in ambiguous or not p['name'].strip() or guide(p):
            continue
        board = p['raw'].splitlines()
        if not board or not board[0].strip():
            continue
        rows.append(dict(pos=pos,copy=p['copy'],qty=p['count'],name=p['name'],dim=p['dim'],
                         material=board[0].strip(),sku=board[1].strip() if len(board)>1 else '',
                         edges=p['edges'],token=p['token']))
    return rows
