"""Stage 7 presentation routes must not widen any private/business surface."""
from pathlib import Path
from html.parser import HTMLParser
from uuid import uuid4
from xml.etree import ElementTree
import json
import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from tests.stage03.test_api import settings,api,admin_user,post,publish,PASSWORD,login
from backend.v2.app import create_app
from backend.v2.presentation_ui import PAGES,ASSETS,ROOT
from backend.v2.db import connect,transaction
from backend.v2.security import WebPolicy,grant

@pytest.mark.parametrize('path',list(PAGES))
def test_public_pages_are_explicit_noindex_csp(api,path):
    r=api.get(path)
    assert r.status_code==200
    assert 'noindex' in r.headers['x-robots-tag'] and "default-src 'none'" in r.headers['content-security-policy']
    assert 'href="/constructor"' in r.text
    assert 'Проект находится в стадии разработки и тестирования.' in r.text
    assert 'Все расчёты носят исключительно демонстрационный характер.' in r.text
    assert '/api/orders' not in r.text and 'scraps' not in r.text
    assert '<html lang="ru">' in r.text


def test_search_crawls_only_public_pages_on_the_canonical_host(settings, monkeypatch):
    preview = 'https://testserver'
    public = 'https://www.example.invalid'
    token = 'example-google-token'
    monkeypatch.setenv('MF_GOOGLE_SITE_VERIFICATION', token)
    indexnow_key = 'indexnow-test-key'
    monkeypatch.setenv('MF_INDEXNOW_KEY', indexnow_key)
    policy = WebPolicy(preview, Fernet.generate_key(), public_origin=public)
    with TestClient(create_app(settings, policy), base_url=public) as browser:
        rules = browser.get('/robots.txt')
        assert rules.status_code == 200 and 'x-robots-tag' not in rules.headers
        assert rules.text == f'User-agent: *\nDisallow: /api/\nSitemap: {public}/sitemap.xml\n'
        sitemap = browser.get('/sitemap.xml')
        assert sitemap.status_code == 200 and 'application/xml' in sitemap.headers['content-type']
        assert 'x-robots-tag' not in sitemap.headers
        index_urls = [node.text for node in ElementTree.fromstring(sitemap.content).findall('.//{*}loc')]
        assert index_urls == [public + path for path in PAGES if path != '/index.html']
        for url in index_urls:
            page = browser.get(url)
            assert page.status_code == 200 and 'x-robots-tag' not in page.headers
            assert 'noindex' not in page.text and f'<link rel="canonical" href="{url}">' in page.text
        homepage = browser.get('/')
        assert homepage.headers['strict-transport-security'] == 'max-age=31536000'
        assert '<title>Конструктор мебели — Martin Forest</title>' in homepage.text
        assert '<h1>Проектирование мебели</h1>' in homepage.text
        assert '<p class="mf-eyebrow">Martin Forest</p>' in homepage.text
        assert '<meta property="og:site_name" content="Martin Forest">' in homepage.text
        structured_data = homepage.text.split('<script type="application/ld+json">', 1)[1].split('</script>', 1)[0]
        assert json.loads(structured_data) == {
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            'name': 'Martin Forest',
            'alternateName': 'Мартин Форест',
            'url': public + '/',
        }
        assert homepage.text.count('<script type="application/ld+json">') == 1
        for field in ('Organization', 'taxID', 'PostalAddress', 'kartoteka.by/unp-', 'flagma.by/'):
            assert field not in homepage.text
        assert 'application/ld+json' not in browser.get('/3d/').text
        assert index_urls == [public + '/', public + '/3d/']
        for path in ('/about/', '/contacts/', '/how-it-works/', '/services/', '/services/kromka/', '/services/raspil/', '/order/'):
            for method in ('GET', 'HEAD'):
                retired = browser.request(method, path, follow_redirects=False)
                assert retired.status_code == 302
                assert retired.headers['location'] == ('/account' if path == '/order/' else '/')
        assert f'name="google-site-verification" content="{token}"' in homepage.text
        assert browser.get('/index.html', follow_redirects=False).headers['location'] == '/'
        assert 'x-robots-tag' not in browser.head('/').headers
        for path in ('/register', '/login', '/account', '/staff', '/constructor', '/3d-view',
                     '/verify-email', '/api/v2/auth/me', '/missing'):
            page = browser.get(path)
            assert 'noindex' in page.headers['x-robots-tag'], path
            assert page.headers['strict-transport-security'] == 'max-age=31536000'
            assert 'google-site-verification' not in page.text
        blocked = browser.post('/api/v2/auth/login', json={})
        assert blocked.status_code == 403
        assert blocked.headers['strict-transport-security'] == 'max-age=31536000'
        page = browser.get(preview + '/', headers={'X-Forwarded-Host': 'www.example.invalid'})
        assert 'noindex' in page.headers['x-robots-tag'] and 'noindex' in page.text
        assert 'google-site-verification' not in page.text
        assert 'application/ld+json' not in page.text
        assert 'Disallow: /\n' in browser.get(preview + '/robots.txt').text
        assert browser.get(preview + '/sitemap.xml').status_code == 404
        key_url = f'/{indexnow_key}.txt'
        key_file = browser.get(key_url)
        assert key_file.status_code == 200 and key_file.text == indexnow_key
        assert key_file.headers['content-type'].startswith('text/plain')
        assert browser.get(preview + key_url, headers={'X-Forwarded-Host': 'www.example.invalid'}).status_code == 404
        assert browser.get('/indexnow-other-key.txt').status_code == 404


@pytest.mark.parametrize('path',['/account','/account.html','/login','/login.html','/register','/register.html','/editor','/order.html','/staff','/admin.html','/constructor.html'])
def test_compatible_workspace_routes_contain_no_user_data(api,path):
    r=api.get(path)
    assert r.status_code==200 and 'aria-live="polite"' in r.text
    assert 'storage_key' not in r.text and 'lease_token' not in r.text
    assert 'backend.v2' not in r.text

@pytest.mark.parametrize('path',['/public/order.js','/static/order.js','/ui/../production_service.py','/ui/production_service.py','/ui/storage/test.oblx','/ui/test.zip','/ui/config.js','/scraps.html','/scraps/','/order.js','/auth.js'])
def test_no_wholesale_static_legacy_or_private_mount(api,path):
    for method in ('GET','HEAD'):
        assert api.request(method,path,headers={'Range':'bytes=0-20'}).status_code in (404,405)

def test_client_cannot_use_staff_or_production_data_through_ui_aliases(api,settings,admin_user):
    # Registration no longer signs in: explicitly switch away from the admin
    # fixture so these assertions exercise a verified client's own session.
    email=uuid4().hex+'@example.invalid'
    user=post(api,'/auth/register',{'email':email,'password':PASSWORD},status=201)
    with transaction(settings) as c:
        c.execute('UPDATE mf_users SET email_verified_at=now() WHERE user_id=%s',(user['user_id'],))
        grant(c,user_id=user['user_id'],permission='commercial_cut.use',scope='own',actor=admin_user['user_id'])
    login(api,email)
    assert api.get('/api/v2/auth/me').json()['roles']==['client']
    order=post(api,'/orders',{'business_name':'Synthetic UI isolation','preparation_mode':'manager_assisted'},status=201)
    assert api.get('/api/v2/admin/staff').status_code==403
    assert api.get('/api/v2/admin/audit').status_code==403
    assert api.get('/api/v2/orders/'+order['order_id']+'/oblx').status_code==403
    assert api.get('/api/v2/account/orders/'+order['order_id']).status_code==200
    with connect(settings) as c:
        assert c.execute('SELECT count(*) n FROM mf_final_calculation_candidates').fetchone()['n']==0
        assert c.execute("SELECT count(*) n FROM mf_production_jobs WHERE purpose='produce'").fetchone()['n']==0

class Links(HTMLParser):
    def __init__(self):super().__init__();self.links=[]
    def handle_starttag(self,tag,attrs):
        d=dict(attrs)
        for k in ('src','href'):
            if k in d:self.links.append(d[k])

def test_public_links_resolve_to_explicit_routes():
    known=set(PAGES)|{'/ui/'+s for s in ASSETS}|{'/login','/account','/constructor','/constructor.html'}
    for path in set(PAGES.values()):
        p=Links();p.feed((ROOT/path).read_text())
        assert '/constructor' in p.links and '/3d/' in p.links
        assert not any(link.startswith(('tel:', 'mailto:')) for link in p.links)
        for link in p.links:
            if link.startswith('#'):
                continue
            assert link.split('?')[0] in known,(path,link)

def test_no_client_native_exports_or_unsafe_html():
    root=Path('backend/v2/cabinet_assets')
    for name in ('app.js','workspace.js'):
        code=(root/name).read_text()
        for forbidden in ('innerHTML','localStorage','AGENT_API_KEY','/agent/jobs','/production-jobs','createObjectURL'):
            assert forbidden not in code
    assert "BAZIS_RUN_REQUIRED:" in (root/'workspace.js').read_text()
    assert 'qty<1' in (root/'workspace.js').read_text()
    assert 'Idempotency-Key' in (root/'app.js').read_text()

def test_form_label_and_landmarks():
    text=Path('backend/v2/cabinet_assets/index.html').read_text()
    for name in ('email','password'):
        assert f'for="{name}"' in text and f'id="{name}"' in text
    assert 'href="#main"' in text and 'id="main"' in text
    assert 'aria-label="Навигация"' in text


@pytest.fixture(autouse=True)
def presentation_enabled(monkeypatch):
    monkeypatch.setenv("MF_PRESENTATION_UI","enabled")

def test_primary_text_contrast():
    def lum(h):
        v=[int(h[i:i+2],16)/255 for i in (0,2,4)]
        v=[x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in v]
        return sum(x*y for x,y in zip(v,[.2126,.7152,.0722]))
    for fg,bg in [('20382c','f6f3eb'),('ffffff','153d2d'),('536459','f6f3eb'),('664812','fff8e8'),('80271d','fff0ed')]:
        a,b=sorted([lum(fg),lum(bg)])
        assert (b+.05)/(a+.05)>=4.5,(fg,bg)


def test_home_single_screen_keeps_quick_calculation_available(api):
    page = api.get('/').text
    assert page.count('<main ') == 1
    assert 'id="content"' in page and 'href="#content"' in page
    assert 'class="mf-wrap forest-front"' in page
    assert 'forest-calc' not in page and 'mf-showroom-home' not in page
    assert '<footer' not in page
    assert 'popovertarget="prepare"' in page
    assert 'id="prepare" popover="auto"' in page
    assert 'popovertargetaction="hide"' in page
    assert 'class="mf-home-quick" action="/constructor" method="get"' in page
    assert 'data-quick-size="kitchen"' in page and 'data-quick-size="wardrobe"' in page
    for category in ('kitchen', 'wardrobe', 'coupe', 'dressing'):
        assert f'data-forest-type="{category}"' in page
    assert 'href="/account?view=projects"' in page and 'href="/3d/"' in page
