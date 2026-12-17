"""Fixed localisation assets shared by public pages and the cabinet."""
from functools import lru_cache
import gzip
import json

from fastapi import HTTPException, Request, Response

from .localization import LANGUAGES, dictionary


_SCRIPT = '<script defer src="/ui/i18n.js?v=20261211-material-prices"></script>'


def add_localization(page, *, public=False):
    page = page.replace('<head>', '<head>' + _SCRIPT, 1)
    if not public:
        return page
    page = page.replace(
        '<div class="mf-actions">',
        '<div class="mf-actions"><span class="mf-language-picker"><select aria-label="Язык" data-mf-guest-language></select></span>',
        1,
    )
    return page.replace(
        'class="mf-menu-panel" aria-label="Мобильная навигация">',
        'class="mf-menu-panel" aria-label="Мобильная навигация"><span class="mf-language-picker"><select aria-label="Язык" data-mf-guest-language></select></span>',
        1,
    )


@lru_cache(maxsize=3)
def _language_bytes(language):
    data = json.dumps(dictionary(language),ensure_ascii=False,separators=(',',':')).encode('utf-8')
    return data, gzip.compress(data, mtime=0)


def install_language_assets(api, assets, csp):
    @api.get('/ui/i18n.js', include_in_schema=False)
    def script():
        return Response((assets / 'i18n.js').read_bytes(), media_type='application/javascript',
                        headers={'Content-Security-Policy': csp})

    @api.get('/ui/languages/{language}.json', include_in_schema=False)
    def messages(language: str, request: Request):
        if language not in LANGUAGES or language == 'ru':
            raise HTTPException(404)
        encodings = [part.split(';') for part in request.headers.get('accept-encoding', '').split(',')]
        accepts_gzip = any(parts[0].strip() == 'gzip' and all(p.strip() != 'q=0' for p in parts[1:])
                           for parts in encodings)
        data, compressed = _language_bytes(language)
        headers = {'Vary': 'Accept-Encoding', 'Cache-Control': 'public, max-age=3600',
                   'X-Content-Type-Options': 'nosniff'}
        if accepts_gzip:
            headers['Content-Encoding'] = 'gzip'
        return Response(compressed if accepts_gzip else data, media_type='application/json', headers=headers)
