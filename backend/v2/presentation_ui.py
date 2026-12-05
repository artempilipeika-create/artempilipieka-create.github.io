"""Stage 7 presentation only: fixed public pages/assets, never a static directory mount."""
from pathlib import Path
from html import escape
from urllib.parse import urlsplit
from xml.etree import ElementTree
import json
import os
import re
from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.responses import RedirectResponse
from .cabinet_ui import CSP

ROOT=Path(__file__).parent/'ui_assets'
PAGES={'/':'index.html','/index.html':'index.html','/about/':'about/index.html',
       '/services/':'services/index.html','/services/raspil/':'services/raspil/index.html',
       '/services/kromka/':'services/kromka/index.html','/how-it-works/':'how-it-works/index.html',
       '/contacts/':'contacts/index.html','/order/':'order/index.html','/3d/':'3d/index.html'}
SITEMAP_PATH = '/sitemap.xml'
CANONICAL_PATHS = tuple(path for path in PAGES if path != '/index.html')
NOINDEX_META = '<meta name="robots" content="noindex,nofollow">'
SEARCH_SITE_NAME = 'Martin Forest'
SEARCH_TITLES = {
    '/': 'Martin Forest — распил ЛДСП и кромкооблицовка',
    '/about/': 'О компании — Martin Forest',
    '/contacts/': 'Контакты — Martin Forest',
}
SEARCH_DESCRIPTIONS = {
    '/': 'Martin Forest (Мартин Форест). Распил мебельных плит и кромкооблицовка по вашей деталировке. Узнайте об услугах и подготовьте заказ.',
    '/about/': 'Martin Forest в Мозыре. Распил ЛДСП, МДФ и ЛХДФ по вашим размерам, кромкооблицовка и проверка деталировки.',
    '/services/': 'Услуги Martin Forest по распилу мебельных плит и кромкооблицовке. Выберите нужную обработку и подготовьте детали к заказу.',
    '/services/raspil/': 'Распил мебельных плит по вашим размерам. Какие данные нужны Martin Forest для подготовки и проверки деталировки.',
    '/services/kromka/': 'Кромкооблицовка мебельных деталей в Martin Forest. Как выбрать кромку и указать, какие торцы обработать.',
    '/how-it-works/': 'Как оформить заказ в Martin Forest. От подготовки деталировки и проверки материалов до готовых деталей.',
    '/contacts/': 'Телефоны для заказа распила и кромкооблицовки, реквизиты и маршрут до Martin Forest в Мозыре, ул. Притыцкого, 46, ком. 17.',
    '/order/': 'Подготовьте заказ на распил и кромкооблицовку в Martin Forest. Можно передать деталировку менеджеру или заполнить её самостоятельно.',
}
ASSETS={'site-v2.css':'text/css','site-nav.js':'application/javascript','favicon.svg':'image/svg+xml','panels.webp':'image/webp'}
ASSETS.update({
    'showroom/showroom.css':'text/css',
    'showroom/model.mjs':'application/javascript',
    'showroom/viewer.mjs':'application/javascript',
    'showroom/nmd2-600.glb':'model/gltf-binary',
    'showroom/nmd2-front.webp':'image/webp',
    'showroom/nmd2-back.webp':'image/webp',
})

def is_public_host(request: Request, public_origin: str) -> bool:
    return bool(public_origin) and request.url.netloc.casefold() == urlsplit(public_origin).netloc.casefold()


def sitemap_xml(public_origin: str) -> bytes:
    root = ElementTree.Element('urlset', xmlns='http://www.sitemaps.org/schemas/sitemap/0.9')
    for path in CANONICAL_PATHS:
        url = ElementTree.SubElement(root, 'url')
        ElementTree.SubElement(url, 'loc').text = public_origin + path
    return ElementTree.tostring(root, encoding='utf-8', xml_declaration=True)


def router(public_origin: str = ''):
    api=APIRouter()
    verification = os.environ.get('MF_GOOGLE_SITE_VERIFICATION', '').strip()
    if not re.fullmatch(r'[A-Za-z0-9_-]{1,128}', verification):
        verification = ''

    def page_endpoint(url, path):
        def read(request: Request):
            if not is_public_host(request, public_origin):
                return Response((ROOT/path).read_bytes(), media_type='text/html', headers={'Content-Security-Policy':CSP})
            if url == '/index.html':
                return RedirectResponse('/', status_code=308)
            page = (ROOT/path).read_text(encoding='utf-8').replace(NOINDEX_META, '', 1)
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
                site_data = json.dumps({
                    '@context': 'https://schema.org',
                    '@type': 'WebSite',
                    'name': SEARCH_SITE_NAME,
                    'alternateName': 'Мартин Форест',
                    'url': canonical_url,
                }, ensure_ascii=False).replace('<', '\\u003c')
                tags += f'<script type="application/ld+json">{site_data}</script>'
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

    for url,path in PAGES.items():
        api.add_api_route(url,page_endpoint(url,path),methods=['GET','HEAD'])
    for name,mime in ASSETS.items():
        api.add_api_route('/ui/'+name,asset_endpoint(name,mime),methods=['GET','HEAD'])
    return api
