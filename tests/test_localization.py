from io import BytesIO
from uuid import uuid4
from zipfile import ZipFile

import pytest
from pypdf import PdfReader

from backend.v2.catalogue_model import matches
from backend.v2.db import transaction
from backend.v2.localization import document_language, text
from backend.v2.mail import _verification_message
from backend.v2.production_drawing_pack import FILES, LOCALIZED_FILES, render
from tests.stage03.test_api import PASSWORD, admin_user, api, post, settings
from tests.test_assembly_workshop import gola_item, workshop_scene


@pytest.mark.parametrize('selected,assembly,drilling', [
    ('ru','Очередность сборки','Карта обработок'),
    ('lt','Surinkimo seka','Apdirbimo schema'),
    ('en','Assembly sequence','Machining map'),
    ('pl','Kolejność montażu','Schemat obróbki'),
])
def test_localized_drawing_pack(selected, assembly, drilling):
    with document_language(selected):
        packed = render('Kitchen · QA', workshop_scene(), {}, version=7)
    with ZipFile(BytesIO(packed)) as bundle:
        assert tuple(bundle.namelist()) == LOCALIZED_FILES.get(selected, FILES)
        plans, assembly_book, machining = [
            PdfReader(BytesIO(bundle.read(name))) for name in bundle.namelist()
        ]
    assert assembly in assembly_book.pages[0].extract_text()
    assert drilling in machining.pages[0].extract_text()
    assert all(book.root_object.get('/Lang') == selected for book in (plans, assembly_book, machining))
    assert any('M1' in page.extract_text() for page in assembly_book.pages)
    assert 'M1' in plans.pages[0].extract_text()
    assert text('Карта обработок') == 'Карта обработок'


@pytest.mark.parametrize('selected,query', [('en','White'), ('lt','Baltas'), ('pl','Biały')])
def test_material_lookup_accepts_localized_terms_and_the_canonical_article(selected, query):
    material = {'kind':'material', 'name':'ЛДСП BYSPAN 18 мм Белый 605 PO',
                'manufacturer':'BYSPAN','article':'605 PO','thickness':'18'}
    assert matches(material, query, selected)
    assert matches(material, '605 PO', selected)
    assert '605 PO' in text(material['name'], selected)


def test_lithuanian_verification_keeps_its_url_and_language():
    url = 'https://testserver/verify-email?lang=lt#token=synthetic'
    message = _verification_message({'url':url,'to':'synthetic@example.invalid','language':'lt'},
                                    {'sender_name':'Martin Forest','sender':'mail@example.invalid','reply_to':''})
    assert 'Patvirtinkite' in str(message['Subject'])
    assert url in message.get_body(preferencelist=('plain',)).get_content()
    assert 'lang="lt"' in message.get_body(preferencelist=('html',)).get_content()


def test_hardware_and_edge_terms_keep_their_technical_meaning():
    hinge = 'Петля Blum CLIP top 110° накладная с доводчиком'
    assert text(hinge, 'lt') == 'Blum CLIP top 110° uždedamas lankstas su švelniu uždarymu'
    assert text(hinge, 'pl') == 'Zawias Blum CLIP top 110° nakładany z cichym domykiem'
    rail = 'Направляющая скрытого монтажа L-350 push to open ДСП до19mm с замками PRIME by AKS 3D полное выдвижение'
    assert 'Prowadnica podszufladowa PRIME by AKS 3D L-350' in text(rail, 'pl')
    edge = 'Кромка ПВХ дуб каньон (365 SWN) 22/1,0мм Cromlex DESIGN (бух.-0,1пог.км.)'
    assert text(edge, 'lt') == 'Kanjono ąžuolo PVC briauna (365 SWN) 22/1,0 mm Cromlex DESIGN (ritinys 0,1 ilg. km)'
    assert text('Столешницы и дополнительные детали', 'lt') == 'Stalviršiai ir papildomos detalės'


def test_registration_and_profile_share_one_language(api, settings, monkeypatch):
    monkeypatch.setenv('MF_EMAIL_PROVIDER','fake')
    address = f'{uuid4().hex}@example.invalid'
    credentials = {'email':address,'password':PASSWORD}
    assert 'id="register-language"' in api.get('/register').text
    response = api.post('/api/v2/auth/register',json={**credentials,'language':'lt'})
    assert response.status_code == 201
    assert response.json()['language'] == 'lt'
    assert api.cookies.get('mf_language') == 'lt'
    with transaction(settings) as conn:
        conn.execute('UPDATE mf_users SET email_verified_at=now() WHERE email=%s',(address,))
    assert api.post('/api/v2/auth/login',json=credentials).json()['language']=='lt'
    assert api.patch('/api/v2/auth/language',json={'language':'xx'}).status_code==422
    response = api.patch('/api/v2/auth/language',json={'language':'pl'})
    assert response.json()=={'language':'pl'} and api.cookies.get('mf_language')=='pl'
    assert api.get('/api/v2/auth/me').json()['language']=='pl'
    assert api.post('/api/v2/auth/logout',json={}).status_code==204
    assert api.post('/api/v2/auth/login',json=credentials).json()['language']=='pl'


def test_saved_preference_applies_to_project_downloads(api, admin_user):
    module = gola_item()
    project = post(api, '/3d-projects', {
        'name':'Martin Forest · QA', 'scene':{'schema_version':2, 'items':[module]},
    }, status=201)
    route = '/api/v2/3d-projects/' + project['project_id']
    version = {'version':project['version']}
    for selected in ('lt', 'en', 'pl', 'ru'):
        update = api.patch('/api/v2/auth/language',json={'language':selected})
        assert update.json() == {'language':selected}
        for name in ('assembly.pdf', 'machining.pdf', 'hardware.pdf', 'specification.pdf'):
            response = api.get(f'{route}/{name}', params=version)
            assert response.status_code == 200, response.text
            assert PdfReader(BytesIO(response.content)).root_object.get('/Lang') == selected, name
        response = api.get(f'{route}/drawing-package.zip', params=version)
        assert response.status_code == 200, response.text
        with ZipFile(BytesIO(response.content)) as bundle:
            assert tuple(bundle.namelist()) == LOCALIZED_FILES.get(selected, FILES)
            assembly = PdfReader(BytesIO(bundle.read(bundle.namelist()[1])))
            assert text('Очередность сборки', selected) in assembly.pages[0].extract_text()
    assert api.get(route).json()['scene']['items'][0]['bazis_sha256'] == module['bazis_sha256']
