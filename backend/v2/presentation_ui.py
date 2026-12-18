"""Stage 7 presentation only: fixed public pages/assets, never a static directory mount."""
from pathlib import Path
from html import escape
from urllib.parse import urlsplit
from xml.etree import ElementTree
import json
import os
import re
from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.responses import PlainTextResponse, RedirectResponse
from .cabinet_ui import CSP
from .localization_assets import add_localization
from .activity_api import visit_script

ROOT=Path(__file__).parent/'ui_assets'
PAGES={'/':'index.html','/index.html':'index.html','/about/':'about/index.html',
       '/services/':'services/index.html',
       '/services/kromka/':'services/kromka/index.html','/how-it-works/':'how-it-works/index.html',
       '/contacts/':'contacts/index.html','/order/':'order/index.html','/3d/':'3d/index.html'}
SITEMAP_PATH = '/sitemap.xml'
CANONICAL_PATHS = tuple(path for path in PAGES if path != '/index.html')
NOINDEX_META = '<meta name="robots" content="noindex,nofollow">'
SEARCH_SITE_NAME = 'Martin Forest'
SEARCH_TITLES = {
    '/': 'Martin Forest (Мартин Форест) — проектирование мебели и кромкооблицовка в Мозыре',
    '/about/': 'О компании — Martin Forest',
    '/contacts/': 'Контакты — Martin Forest',
}
SEARCH_DESCRIPTIONS = {
    '/': 'Martin Forest (Мартин Форест) в Мозыре. 3D-проектирование мебели и кромкооблицовка. Подготовьте заказ онлайн.',
    '/about/': 'Martin Forest в Мозыре. Проектирование мебели, кромкооблицовка и проверка деталировки.',
    '/services/': 'Услуги Martin Forest по проектированию мебели и кромкооблицовке. Выберите нужную обработку и подготовьте детали к заказу.',
    '/services/kromka/': 'Кромкооблицовка мебельных деталей в Martin Forest. Как выбрать кромку и указать, какие торцы обработать.',
    '/how-it-works/': 'Как оформить заказ в Martin Forest. От подготовки деталировки и проверки материалов до готовых деталей.',
    '/contacts/': 'Телефоны для консультаций, реквизиты и маршрут до Martin Forest в Мозыре, ул. Притыцкого, 46, ком. 17.',
    '/order/': 'Подготовьте размеры, материалы и схему кромления для заказа в Martin Forest.',
}
TEST_NOTICE = '<div class="mf-test-notice" role="note" lang="ru" translate="no"><strong>Проект находится в стадии разработки и тестирования.</strong> Все расчёты носят исключительно демонстрационный характер. Приём коммерческих заказов и оплата услуг временно недоступны.</div>'
ASSETS={'test-notice.css':'text/css','site-v2.css':'text/css','site-nav.js':'application/javascript','favicon.svg':'image/svg+xml','panels.webp':'image/webp'}
ASSETS.update({
    'showroom/showroom.css':'text/css',
    'showroom/model.mjs':'application/javascript',
    'showroom/viewer.mjs':'application/javascript',
    'showroom/nmd2-600.glb':'model/gltf-binary',
    'showroom/nmd2-front.webp':'image/webp',
    'showroom/nmd2-back.webp':'image/webp',
    'showroom/wardrobe-open.webp':'image/webp',
    'showroom/dresser-open.webp':'image/webp',
})

def is_public_host(request: Request, public_origin: str) -> bool:
    return bool(public_origin) and request.url.netloc.casefold() == urlsplit(public_origin).netloc.casefold()


def sitemap_xml(public_origin: str) -> bytes:
    root = ElementTree.Element('urlset', xmlns='http://www.sitemaps.org/schemas/sitemap/0.9')
    for path in CANONICAL_PATHS:
        url = ElementTree.SubElement(root, 'url')
        ElementTree.SubElement(url, 'loc').text = public_origin + path
    return ElementTree.tostring(root, encoding='utf-8', xml_declaration=True)


def router(public_origin: str = '', *, track_usage=False):
    api=APIRouter()
    verification = os.environ.get('MF_GOOGLE_SITE_VERIFICATION', '').strip()
    if not re.fullmatch(r'[A-Za-z0-9_-]{1,128}', verification):
        verification = ''

    indexnow_key = os.environ.get('MF_INDEXNOW_KEY', '').strip()
    if re.fullmatch(r'[A-Za-z0-9-]{8,128}', indexnow_key):
        @api.get(f'/{indexnow_key}.txt', response_class=PlainTextResponse, include_in_schema=False)
        def indexnow_key_file(request: Request):
            if not is_public_host(request, public_origin):
                raise HTTPException(404)
            return indexnow_key

    def page_endpoint(url, path):
        def read(request: Request):
            page = visit_script(add_localization((ROOT/path).read_text(encoding='utf-8'), public=True), track_usage)
            page = page.replace('</head>', '<link rel="stylesheet" href="/ui/test-notice.css"></head>', 1)
            page = re.sub(r'<body\b[^>]*>', lambda match: match.group() + TEST_NOTICE, page, count=1)
            if not is_public_host(request, public_origin):
                return Response(page, media_type='text/html', headers={'Content-Security-Policy':CSP})
            if url == '/index.html':
                return RedirectResponse('/', status_code=308)
            page = page.replace(NOINDEX_META, '', 1)
            title = SEARCH_TITLES.get(url)
            if title:
                page = re.sub(r'<title>[^<]*</title>', f'<title>{escape(title)}</title>', page, count=1)
            description = SEARCH_DESCRIPTIONS.get(url)
            if description:
                page = re.sub(r'<meta name="description" content="[^"]*">',
                              f'<meta name="description" content="{escape(description, quote=True)}">', page, count=1)
            canonical_url = public_origin + url
            tags = f'<link rel="canonical" href="{escape(canonical_url, quote=True)}">'
            tags += f'<meta property="og:site_name" content="{SEARCH_SITE_NAME}">'
            if url == '/':
                website = {
                    '@type': 'WebSite',
                    'name': SEARCH_SITE_NAME,
                    'alternateName': 'Мартин Форест',
                    'url': canonical_url,
                }
                company = {
                    **website,
                    '@type': 'Organization',
                    'legalName': 'ЧПТУП «Мартин Форест»',

                    'telephone': '+375292519695',
                    'sameAs': [

                        'https://flagma.by/2261778/',
                    ],
                    'address': {
                        '@type': 'PostalAddress',
                        'addressCountry': 'BY',
                        'addressLocality': 'Мозырь',
                        'streetAddress': 'ул. Притыцкого, д. 46, ком. 17',
                    },
                }
                for entity in (website, company):
                    data = json.dumps({'@context': 'https://schema.org', **entity}, ensure_ascii=False)
                    tags += '<script type="application/ld+json">' + data.replace('<', '\\u003c') + '</script>'
                if verification:
                    tags += f'<meta name="google-site-verification" content="{verification}">'
            return Response(page.replace('</head>', tags + '</head>', 1), media_type='text/html',
                            headers={'Content-Security-Policy':CSP})
        return read

    def asset_endpoint(path,mime):
        def read(): return Response((ROOT/path).read_bytes(),media_type=mime,headers={'Content-Security-Policy':CSP})
        return read

    @api.api_route(SITEMAP_PATH, methods=['GET','HEAD'])
    def sitemap(request: Request):
        if not is_public_host(request, public_origin):
            raise HTTPException(404)
        return Response(sitemap_xml(public_origin), media_type='application/xml')

    @api.api_route('/services/raspil/', methods=['GET', 'HEAD'], include_in_schema=False)
    def retired_service():
        return RedirectResponse('/services/', status_code=308)

    for url,path in PAGES.items():
        api.add_api_route(url,page_endpoint(url,path),methods=['GET','HEAD'])
    for name,mime in ASSETS.items():
        api.add_api_route('/ui/'+name,asset_endpoint(name,mime),methods=['GET','HEAD'])
    return api
