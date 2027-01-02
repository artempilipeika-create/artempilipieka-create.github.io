"""Chromium + real ASGI/Postgres, isolated synthetic data. No staging/prod writes.
Browser requests are transported to TestClient; responses, cookies and RBAC are real.
"""
from pathlib import Path
from datetime import datetime, timedelta, timezone
from uuid import uuid4
import os,json,base64,re
import pytest
from playwright.sync_api import Error as PlaywrightError, sync_playwright, expect
from tests.webgl.navigation import panel,add_legacy
from fastapi.testclient import TestClient
from cryptography.fernet import Fernet
from backend.v2.app import create_app
from backend.v2.security import WebPolicy,COOKIE
from backend.v2.db import transaction
from tests.stage03.test_api import settings,api,admin_user,publish,post,login,PASSWORD
from tests.stage04.test_api import configure,item,order
from tests.stage05.test_api import client_order
from tests.session_support import release_fixture_session

OUT=Path(os.environ.get('MF_TEST_EVIDENCE_DIR','qa-output/stage07'))

@pytest.fixture
def browser_windows(settings, request):
    OUT.mkdir(parents=True,exist_ok=True)
    policy=WebPolicy('https://testserver',Fernet.generate_key(),network_auth_per_hour=100000,network_emails_per_hour=100000,
                     admin_mfa_required=getattr(request, 'param', False))
    with TestClient(create_app(settings,policy),base_url=policy.origin) as transport, sync_playwright() as p:
        browser=p.chromium.launch(headless=True,executable_path=os.environ.get('MF_QA_CHROME') or None,
                                  args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        errors=[]
        pages=[]
        def request(route):
            req=route.request
            if not req.url.startswith(policy.origin+'/'):
                route.abort();return
            transport.cookies.clear()
            response=transport.request(req.method,req.url,headers=req.headers,content=req.post_data_buffer)
            route.fulfill(status=response.status_code,headers=dict(response.headers),body=response.content)
        def open_window():
            context=browser.new_context(viewport={'width':1440,'height':1000})
            context.route('**/*',request)
            page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
            pages.append(page)
            return page
        yield open_window
        for page in pages:
            # Release the software WebGL renderer before closing Chromium.
            page.on('dialog',lambda dialog:dialog.accept())
            page.evaluate('window.MF_PLANNER?.dispose()')
            page.context.close()
        browser.close()
        assert not errors,errors


@pytest.fixture
def page(browser_windows):
    return browser_windows()

def screenshot(page,name):
    page.screenshot(path=str(OUT/(name+'.png')),full_page=True)
    if name in {'home-360','home-1440','editor-360','editor-1440','about-1440','services-1440','preparation-1440','3d-1440'}:
        data=page.screenshot(type='jpeg',quality=40,full_page=False)
        encoded=base64.b64encode(data).decode()
        print('MF_UI_SCREENSHOT_BEGIN '+name,flush=True)
        for n in range(0,len(encoded),3000): print('MF_UI_IMAGE '+encoded[n:n+3000],flush=True)
        print('MF_UI_SCREENSHOT_END '+name,flush=True)
def no_overflow(page):assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
def login_ui(page,email,setup=None):
    if setup is not None:
        release_fixture_session(setup,email)
    page.goto('https://testserver/login');page.get_by_label('Email',exact=True).fill(email)
    page.get_by_label('Пароль',exact=True).fill(PASSWORD);page.get_by_role('button',name='Войти',exact=True).click()
    expect(page.locator('#auth')).to_be_hidden()


def test_client_has_one_browser_session(browser_windows,api,settings,admin_user):
    from tests.test_constructor_orders import create_client
    _,email=create_client(settings,admin_user['user_id'])
    first,second=browser_windows(),browser_windows()
    login_ui(first,email)
    same_browser=first.context.new_page()
    same_browser.goto('https://testserver/account')
    expect(same_browser.locator('#account')).to_be_visible()
    same_browser.close()

    second.goto('https://testserver/login')
    second.get_by_label('Email',exact=True).fill(email)
    second.get_by_label('Пароль',exact=True).fill(PASSWORD)
    enter=second.get_by_role('button',name='Войти',exact=True)
    enter.click()
    expect(second.locator('#message')).to_contain_text('Аккаунт уже открыт на другом компьютере')
    expect(second.locator('#auth')).to_be_visible()
    first.reload()
    expect(first.locator('#account')).to_be_visible()
    first.get_by_role('button',name='Выйти',exact=True).click()
    expect(first.locator('#auth')).to_be_visible()
    enter.click()
    expect(second.locator('#account')).to_be_visible()


@pytest.mark.parametrize('browser_windows', [True], indirect=True)
def test_admin_mfa_in_chromium(browser_windows, admin_user, monkeypatch):
    from types import SimpleNamespace
    import pyotp
    from backend.v2 import admin_mfa

    now = SimpleNamespace(seconds=1_780_000_000)
    monkeypatch.setattr(admin_mfa, 'time', SimpleNamespace(time=lambda: now.seconds))
    owner, second = browser_windows(), browser_windows()
    login_ui(owner, admin_user['email'])
    owner.goto('https://testserver/staff')
    expect(owner.get_by_role('heading', name='Двухфакторный вход', exact=True)).to_be_visible()
    expect(owner.get_by_role('button', name='Пользователи', exact=True)).to_have_count(0)
    owner.get_by_label('Текущий пароль').fill(PASSWORD)
    owner.get_by_role('button', name='Показать QR-код').click()
    qr = owner.get_by_alt_text('QR-код для приложения-аутентификатора')
    expect(qr).to_be_visible()
    owner.wait_for_function('document.querySelector("#content img").naturalWidth > 0')
    first_qr = qr.get_attribute('src')
    owner.get_by_role('button', name='Начать заново').click()
    owner.get_by_label('Текущий пароль').fill(PASSWORD)
    owner.get_by_role('button', name='Показать QR-код').click()
    expect(qr).to_be_visible()
    expect(qr).not_to_have_attribute('src', first_qr)
    owner.wait_for_function('document.querySelector("#content img").naturalWidth > 0')
    expect(owner.locator('#content')).to_contain_text(re.compile(r'Martin Forest [0-9A-F]{6}'))
    owner.get_by_text('Ввести ключ вручную').click()
    secret = owner.locator('#content details code').text_content()
    otp = pyotp.TOTP(secret)
    accepted_window = {otp.generate_otp(now.seconds//30+step) for step in (-1,0,1)}
    wrong_code = next(f'{n:06d}' for n in range(4) if f'{n:06d}' not in accepted_window)
    owner.get_by_label('Шестизначный код из приложения').fill(wrong_code)
    owner.get_by_role('button', name='Подключить двухфакторный вход').click()
    expect(owner.locator('#message')).to_contain_text('Код не совпал.')
    owner.get_by_label('Шестизначный код из приложения').fill(otp.generate_otp(now.seconds//30))
    owner.get_by_role('button', name='Подключить двухфакторный вход').click()
    expect(owner.get_by_role('heading', name='Двухфакторный вход подключён')).to_be_visible()
    expect(owner.locator('#content li')).to_have_count(8)
    owner.get_by_role('link', name='Открыть рабочий кабинет').click()
    expect(owner.get_by_role('button', name='Пользователи', exact=True)).to_be_visible()

    second.goto('https://testserver/staff')
    second.get_by_label('Email', exact=True).fill(admin_user['email'])
    second.get_by_label('Пароль', exact=True).fill(PASSWORD)
    second.get_by_role('button', name='Войти', exact=True).click()
    factor = second.get_by_label('Код из приложения или резервный код')
    expect(factor).to_be_visible()
    now.seconds += 30
    factor.fill(otp.generate_otp(now.seconds//30))
    second.get_by_role('button', name='Войти', exact=True).click()
    expect(second.get_by_role('button', name='Пользователи', exact=True)).to_be_visible()


def test_constructor_subscription_in_open_browser(page,api,settings,admin_user,monkeypatch):
    from backend.v2 import sales_render
    from tests.test_constructor_orders import create_client
    from tests.test_assembly_workshop import gola_item
    from tests.test_kitchen_album import image

    publish(api)
    customer,email = create_client(settings,admin_user['user_id'],constructor=False)
    access = f'/api/v2/admin/customers/{customer}/access'
    monkeypatch.setenv('MF_B3D_OWNER_SHA256','a'*64)
    monkeypatch.setenv('MF_B3D_STATION_SHA256','b'*64)
    monkeypatch.setenv('MF_B3D_USERS','station')
    monkeypatch.setattr(sales_render,'generate',lambda *a,**kw: pytest.fail('A blocked render contacted the provider'))

    def card():
        login_ui(page,admin_user['email'])
        page.goto('https://testserver/staff')
        page.get_by_role('button',name='Пользователи',exact=True).click()
        page.get_by_label('Поиск по email').fill(email)
        page.get_by_role('button',name='Найти',exact=True).click()
        return page.locator('form.order').filter(has_text=email)

    row=card()
    b3d=row.get_by_label('Скачивание БАЗИС (.b3d)',exact=True)
    expect(b3d).to_be_disabled()
    expect(b3d).not_to_be_checked()
    row.get_by_label('3D-конструктор',exact=True).check()
    b3d.check()
    until=(datetime.now(timezone.utc)+timedelta(days=1)).replace(second=0,microsecond=0)
    local_until=page.evaluate("""instant=>{
        const date=new Date(instant);
        return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
    }""",until.isoformat())
    row.get_by_label('Доступ до',exact=True).fill(local_until)
    row.get_by_role('button',name='Сохранить доступ').click()
    expect(page.locator('#message')).to_have_text('Доступ сохранён.')
    assert datetime.fromisoformat(api.get('/api/v2/admin/customers',params={'q':email}).json()
                                 ['items'][0]['constructor_access_until'])==until

    page.context.clear_cookies()
    login_ui(page,email,api)
    expect(page.locator('#b3d-account')).to_be_visible()
    from backend.v2 import b3d_station
    with b3d_station.locked(settings) as root:
        ticket=b3d_station.new_job(root,'Контрольная сборка','b'*64,1,scope=b3d_station.user_scope(customer))
        b3d_station.fail(root,ticket,'verification')
    page.goto('https://testserver/account#b3d/'+ticket['id'])
    expect(page.locator('#mf-b3d .b3d-selected')).to_contain_text('Контрольная сборка')
    expect(page.locator('#mf-b3d .b3d-selected .b3d-link')).to_have_count(0)
    page.locator('#mf-b3d .b3d-close').click()
    name='Сохранённый 3D-черновик'
    scene={'items':[gola_item()],'room':{'setup_complete':True}}
    project=page.evaluate("""async body=>{
        const r=await fetch('/api/v2/3d-projects',{method:'POST',
            headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
        if(!r.ok)throw Error(await r.text());
        return r.json();
    }""",{'name':name,'scene':scene})
    project_id=project['project_id']
    project_page='https://testserver/constructor?project='+project_id
    page.goto(project_page)
    expect(page.locator('body')).to_have_attribute('data-planner-ready','true',timeout=45000)
    expect(page.locator('#project-name')).to_have_value(name)
    download=page.locator('#b3d-download')
    expect(download).to_be_visible()
    download.click()
    expect(page.locator('#mf-b3d')).to_be_visible()
    assert api.put(access,json={'constructor':True,'b3d_download':False}).status_code==200
    page.evaluate("window.dispatchEvent(new Event('focus'))")
    expect(download).to_have_count(0,timeout=20000)
    expect(page.locator('#mf-b3d')).to_have_count(0)
    expect(page.locator('#project-name')).to_have_value(name)
    expect(page).to_have_url(project_page)
    assert api.put(access,json={'constructor':True,'b3d_download':True}).status_code==200
    page.evaluate("window.dispatchEvent(new Event('focus'))")
    expect(download).to_be_visible(timeout=20000)
    expired=(datetime.now(timezone.utc)-timedelta(seconds=1)).isoformat()
    assert api.put(access,json={'constructor':True,'constructor_access_until':expired}).status_code==200
    version=project['version']
    path='/api/v2/3d-projects/'+project_id
    preview='data:image/jpeg;base64,'+base64.b64encode(image()).decode()
    replies=page.evaluate("""async ({path,save,photo})=>{
        const json=(method,body)=>({method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
        return Promise.all([[path,json('PATCH',save)],[path+'/sales-photo',json('POST',photo)]].map(
            async ([url,options])=>{const r=await fetch(url,options);return [r.status,(await r.json()).detail.code];}));
    }""",{'path':path,'save':{'version':version,'name':'Правка из открытой вкладки','scene':project['scene']},
          'photo':{'version':version,'request_id':str(uuid4()),'paid_confirmed':True,'preview_data_url':preview}})
    assert replies==[[403,'CONSTRUCTOR_ACCESS_REQUIRED']]*2
    try:
        page.evaluate("window.dispatchEvent(new Event('focus'))")
    except PlaywrightError as error:
        # The access check may already be navigating after the denied requests.
        if 'Execution context was destroyed' not in str(error):
            raise
    expect(page).to_have_url('https://testserver/account#constructor-access', timeout=15000)
    expect(page.locator('#content')).to_contain_text('Доступ к 3D-конструктору закрыт.')
    expect(page.locator('#b3d-account')).to_have_count(0)
    page.goto(project_page)
    expect(page).to_have_url('https://testserver/account#constructor-access', timeout=15000)
    expect(page.locator('#content')).to_contain_text('Доступ к 3D-конструктору закрыт.')

    assert api.put(access,json={'constructor':True,'constructor_access_until':until.isoformat()}).status_code==200
    # Reauthorization starts a fresh planner. Wait for the same readiness
    # signal as the initial open, then verify both identity and contents.
    page.goto(project_page)
    expect(page.locator('body')).to_have_attribute('data-planner-ready','true',timeout=45000)
    expect(page.locator('#project-name')).to_have_value(name)
    assert page.evaluate('MF_PLANNER.adapter.projectId') == project_id
    assert page.evaluate('MF_PLANNER.adapter.items.length') == len(scene['items'])
    page.context.clear_cookies()
    row=card()
    row.get_by_role('button',name='Отключить сейчас',exact=True).click()
    expect(page.locator('#message')).to_have_text('Доступ к 3D-конструктору отключён.')
    expect(row.get_by_role('button',name='Отключить сейчас',exact=True)).to_be_disabled()
    expect(row.get_by_label('Скачивание БАЗИС (.b3d)',exact=True)).not_to_be_checked()
    assert not api.get('/api/v2/admin/customers',params={'q':email}).json()['items'][0]['constructor_configured']

@pytest.mark.parametrize('width',[360,768,1440])
def test_public_responsive_keyboard(page,width):
    page.set_viewport_size({'width':width,'height':1000})
    for path,name in [('/','home'),('/about/','about'),('/services/','services'),('/services/raspil/','raspil'),('/services/kromka/','kromka'),('/order/','preparation'),('/how-it-works/','process'),('/contacts/','contacts'),('/3d/','3d'),('/login','login'),('/register','register')]:
        page.goto('https://testserver'+path);no_overflow(page)
        expect(page.locator('h1')).to_be_visible()
        if path=='/':
            assert page.locator('body').evaluate('(x)=>getComputedStyle(x).backgroundColor')=='rgb(246, 243, 235)'
            assert page.locator('.mf-wrap').first.evaluate('(x)=>x.getBoundingClientRect().width')<=1240
        assert page.locator('img').evaluate_all('(xs)=>xs.every(x=>x.complete && x.naturalWidth>0)')
        screenshot(page,f'{name}-{width}')
    page.goto('https://testserver/');page.keyboard.press('Tab');expect(page.locator('.mf-skip')).to_be_focused();page.keyboard.press('Enter')
    if width==360:
        page.locator('.mf-menu summary').click();expect(page.locator('.mf-menu')).to_have_attribute('open','');page.keyboard.press('Escape');assert not page.locator('.mf-menu').get_attribute('open')

def test_guest_estimate_and_studio(page):
    page.set_viewport_size({'width':320,'height':780})
    page.goto('https://testserver/')
    no_overflow(page)
    form=page.locator('.mf-home-quick')
    form.locator('select').select_option('wardrobe')
    form.locator('input[name=width]').fill('900')
    form.locator('button').click()
    expect(form.locator('input[name=height]')).to_be_focused()
    form.locator('input[name=height]').fill('300')
    paths=[]
    page.on('request',lambda r:paths.append(r.url.split('?')[0]))
    form.locator('button').click()
    page.wait_for_url('https://testserver/login?quick=wardrobe&width=900&height=300')
    assert all('/account/planner/' not in p or p.endswith('/quick-intake.mjs') for p in paths)
    expect(page.locator('#auth-title')).to_have_text('Рады видеть вас снова.')
    page.locator('.order-help summary').click()
    expect(page.locator('.order-help ol')).to_be_visible()
    page.goto('https://testserver/3d/')
    no_overflow(page)
    image=page.locator('#showroom-stage img')
    for view,zoom in [('front',False),('detail',True),('back',False)]:
        page.locator('[data-showroom-view='+view+']').click()
        assert image.evaluate("el=>getComputedStyle(el).transform!=='none'")==zoom


@pytest.mark.parametrize('width',[360,768,1440])
def test_client_editor_actual_api(page,api,settings,admin_user,width):
    o,r,c,email=client_order(api,settings,admin_user,mode='self_prepared')
    page.set_viewport_size({'width':width,'height':1000});login_ui(page,email,api)
    page.goto('https://testserver/editor?order='+o['order_id'])
    expect(page.get_by_label('Длина 1',exact=True)).to_have_value('600')
    page.get_by_label('Поиск материала 1',exact=True).fill('621 PE')
    materials=page.get_by_label('Материал 1',exact=True)
    second=materials.locator('option').filter(has_text='621 PE').first.get_attribute('value')
    materials.select_option(second)
    expect(page.locator('.material-cell small').first).to_contain_text('2440 × 1220')
    page.get_by_label('Текстура 1',exact=True).select_option('width')
    edge=page.get_by_label('L1 деталь 1',exact=True).locator('option').filter(has_text='E-22').first.get_attribute('value')
    page.get_by_label('L1 деталь 1',exact=True).select_option(edge)
    page.get_by_label('W2 деталь 1',exact=True).select_option(edge)
    page.get_by_label('Количество 1',exact=True).fill('0')
    page.get_by_role('button',name='Сохранить',exact=True).click();expect(page.locator('#message')).to_contain_text('больше нуля')
    page.get_by_label('Количество 1',exact=True).fill('3')
    for i in range(2,6):
        page.get_by_role('button',name='+ Добавить деталь',exact=True).click()
        row=page.locator('[data-detail-id]').nth(i-1)
        row.get_by_role('button',name='Материал ↑',exact=True).click()
        row.get_by_role('button',name='Кромка ↑',exact=True).click()
        page.get_by_label('Длина '+str(i),exact=True).fill(str(600+i))
        page.get_by_label('Ширина '+str(i),exact=True).fill('400')
        page.get_by_label('Текстура '+str(i),exact=True).select_option('none')
        page.get_by_label('Название '+str(i),exact=True).fill('Полка '+str(i))
    page.locator('[data-detail-id]').last.get_by_role('button',name='Дублировать',exact=True).click()
    expect(page.locator('[data-detail-id]')).to_have_count(6)
    page.locator('[data-detail-id]').last.get_by_role('button',name='Удалить',exact=True).click()
    expect(page.locator('[data-detail-id]')).to_have_count(5)
    page.get_by_label('Длина 2',exact=True).fill('777')
    page.get_by_label('L1 деталь 3',exact=True).select_option('')
    page.get_by_role('button',name='Сохранить',exact=True).click();expect(page.locator('#message')).to_contain_text('сохранена')
    page.reload();expect(page.get_by_label('Длина 2',exact=True)).to_have_value('777')
    expect(page.get_by_label('Материал 1',exact=True)).to_have_value(second)
    expect(page.get_by_label('Текстура 1',exact=True)).to_have_value('width')
    expect(page.get_by_label('L1 деталь 2',exact=True)).to_have_value(edge)
    expect(page.get_by_label('W2 деталь 2',exact=True)).to_have_value(edge)
    expect(page.get_by_label('L1 деталь 3',exact=True)).to_have_value('')
    expect(page.locator('[data-detail-id]')).to_have_count(5);no_overflow(page);screenshot(page,f'editor-{width}')
    page.get_by_role('button',name='Предварительный расчёт',exact=True).click();expect(page.locator('#message')).to_contain_text('Предварительный расчёт создан')
    expect(page.get_by_role('link',name='Посмотреть PDF',exact=True)).to_be_visible()
    expect(page.get_by_role('link',name='Скачать PDF',exact=True)).to_be_visible()
    expect(page.get_by_role('button',name='Отправить заявку',exact=True)).to_be_visible()
    no_overflow(page);screenshot(page,f'order-{width}')
    with transaction(settings) as c:
        row=c.execute('SELECT * FROM mf_orders WHERE order_id=%s',(o['order_id'],)).fetchone()
        assert row['workflow_status']=='draft'
        details=c.execute('SELECT content FROM mf_order_revisions WHERE revision_id=%s',(row['active_revision_id'],)).fetchone()['content']['details']
        assert len(details)==5 and details[1]['length']=='777'
    page.goto('https://testserver/admin.html');expect(page.get_by_role('heading',name='Доступ ограничен',exact=True)).to_be_visible()
    assert page.locator('text=Сотрудники').count()==0


def test_staff_admin_and_error_states(page,api,settings,admin_user):
    login_ui(page,admin_user['email']);expect(page.get_by_role('heading',name='Рабочий кабинет',exact=True)).to_be_visible()
    page.get_by_role('button',name='Сотрудники',exact=True).click();expect(page.get_by_role('heading',name='Сотрудники',exact=True)).to_be_visible();screenshot(page,'staff-admin-1440')
    page.get_by_role('button',name='Журнал действий',exact=True).click();expect(page.get_by_role('heading',name='Журнал действий',exact=True)).to_be_visible()
    page.get_by_role('button',name='Выйти',exact=True).click();expect(page.locator('#auth')).to_be_visible()
    page.get_by_label('Email',exact=True).fill('missing@example.invalid');page.get_by_label('Пароль',exact=True).fill('wrong-password-123')
    page.get_by_role('button',name='Войти',exact=True).click();expect(page.locator('#message')).to_contain_text('Не удалось войти');expect(page.locator('#account')).to_be_hidden();screenshot(page,'login-error-1440')


def test_zoom_200_and_form_labels(page):
    page.set_viewport_size({'width':720,'height':500})
    page.goto('https://testserver/login')
    # 1440 CSS pixels at 200% browser zoom has a 720 CSS-pixel layout viewport.
    no_overflow(page);assert page.locator('input').evaluate_all('(xs)=>xs.every(x=>x.labels.length>0)')
    screenshot(page,'login-zoom-equivalent-200')


@pytest.fixture(autouse=True)
def presentation_enabled(monkeypatch):
    monkeypatch.setenv("MF_PRESENTATION_UI","enabled")

def test_commercial_cut_opens_material_tabs_and_saves_all_details(page,api,settings,admin_user):
    _,release=publish(api)
    first=item(api,release,'621 PO')
    second=item(api,release,'621 PE')
    edge_id=next(e['edge_id'] for e in api.get('/api/v2/catalogue/edges',params={'release':release}).json()['items'] if e['article']=='E-22')
    email=uuid4().hex+'@example.invalid'
    user=post(api,'/auth/register',{'email':email,'password':PASSWORD},status=201)
    with transaction(settings) as conn:
        conn.execute('UPDATE mf_users SET email_verified_at=now() WHERE user_id=%s',(user['user_id'],))
    access=api.put('/api/v2/admin/customers/'+user['user_id']+'/access',
                   json={'constructor':False,'commercial_cut':True,'excel_export':False})
    assert access.status_code==200,access.text
    login_ui(page,email,api)
    page.get_by_role('link',name='Коммерческий распил',exact=True).click()
    tabs=page.locator('#manual-rows').get_by_role('tablist',name='Материалы')
    expect(tabs.get_by_role('tab',name='Материал 1')).to_have_attribute('aria-selected','true')
    expect(page.get_by_role('button',name='Передать менеджеру',exact=True)).to_have_count(0)
    with transaction(settings) as conn:
        assert not conn.execute('SELECT 1 FROM mf_orders WHERE owner_user_id=%s',(user['user_id'],)).fetchone()

    page.get_by_label('Название заказа',exact=True).fill('Пробный распил')
    for index,board in enumerate([first,second],1):
        if index==2:
            page.get_by_role('button',name='+ Добавить материал',exact=True).click()
            expect(tabs.get_by_role('tab',name='Материал 2')).to_have_attribute('aria-selected','true')
        page.get_by_label(f'Поиск материала {index}',exact=True).fill(board['article'])
        page.get_by_role('combobox',name=f'Материал {index}',exact=True).select_option(board['variant_id'])
        page.get_by_label(f'Текстура материала {index}',exact=True).select_option('none')
        page.get_by_label(f'Длина {index}',exact=True).fill(str(600+index))
    tabs.get_by_role('tab',name='621 PO').click()
    expect(page.get_by_label('Длина 1',exact=True)).to_have_value('601')
    expect(page.get_by_label('Длина 2',exact=True)).to_be_hidden()
    page.get_by_label('Ширина 1',exact=True).fill('401')
    page.get_by_role('button',name='Сохранить',exact=True).click()
    page.get_by_role('button',name='Строка 2',exact=True).click()
    expect(tabs.get_by_role('tab',name='621 PE')).to_have_attribute('aria-selected','true')
    expect(page.get_by_label('Ширина 2',exact=True)).to_be_focused()
    page.get_by_label('Ширина 2',exact=True).fill('402')
    page.get_by_role('button',name='Вставить строки из Excel',exact=True).click()
    dialog=page.get_by_role('dialog',name='Вставить строки из Excel')
    dialog.get_by_label('Строки из Excel',exact=True).fill('№\tДлина (Х)\tШирина (У)\tКол-во\tХ1\tХ2\tY1\tY2\tПримечание\n1\t710,5\t300\t2\tE-22\t\t\t\tПолки\n2\t720\t310\t0')
    dialog.get_by_role('button',name='Добавить строки',exact=True).click()
    expect(dialog).to_be_hidden()
    expect(page.get_by_label('Длина 3',exact=True)).to_have_value('710.5')
    expect(page.get_by_label('L1 деталь 3',exact=True)).to_have_value(edge_id)
    page.get_by_role('button',name='Строка 4',exact=True).click()
    expect(page.get_by_label('Количество 4',exact=True)).to_be_focused()
    expect(page.get_by_label('Количество 4',exact=True)).to_have_value('0')
    page.get_by_label('Количество 4',exact=True).fill('1')
    grid=page.get_by_role('tabpanel').locator('.cut-detail-grid')
    row=grid.locator('tr[data-detail-id]').first
    original=[row.locator('td').nth(i).bounding_box()['x'] for i in range(2)]
    assert grid.evaluate('(el)=>{el.scrollLeft=450;return el.scrollLeft;}')>0
    assert all(abs(row.locator('td').nth(i).bounding_box()['x']-x)<2 for i,x in enumerate(original))
    page.get_by_role('button',name='Сохранить',exact=True).click()
    expect(page.locator('#message')).to_contain_text('сохранена')
    page.reload()
    tabs.get_by_role('tab',name='621 PO').press('ArrowRight')
    expect(tabs.get_by_role('tab',name='621 PE')).to_have_attribute('aria-selected','true')
    expect(page.get_by_label('Длина 2',exact=True)).to_have_value('602')
    expect(page.get_by_label('Ширина 2',exact=True)).to_have_value('402')
    expect(page.get_by_label('Длина 3',exact=True)).to_have_value('710.5')
    expect(page.get_by_role('heading',name='Пробный распил')).to_be_visible()
    page.get_by_role('button',name='Предварительный расчёт',exact=True).click()
    expect(page.get_by_role('button',name='Отправить заявку на распил',exact=True)).to_be_visible()
    expect(page.get_by_text('Размеры обрезков',exact=False)).to_be_visible()
    page.get_by_role('button',name='Мои заказы',exact=True).click()
    page.get_by_role('link',name='Пробный распил',exact=False).click()
    expect(page.get_by_role('link',name='Продолжить деталировку',exact=True)).to_be_visible()
    page.get_by_role('button',name='Отправить заявку на распил',exact=True).click()
    expect(page.get_by_role('heading',name='Отправить заявку на распил',exact=True)).to_be_visible()
    confirm=page.get_by_role('checkbox',name='Отправить заявку с позициями, требующими уточнения')
    if confirm.count(): confirm.check()
    page.get_by_role('button',name='Подтвердить отправку',exact=True).click()
    expect(page.locator('.order-progress')).to_contain_text('Заявка на распил отправлена')
    expect(page.locator('#content .eyebrow')).to_have_text(re.compile(r'^MF-\d+$'))

def test_excel_mapping_template_and_bad_rows(page,api,settings,admin_user):
    from tests.stage03.support import xlsx
    o,_,_,email=client_order(api,settings,admin_user,mode='self_prepared')
    login_ui(page,email,api);page.goto('https://testserver/editor?order='+o['order_id'])
    page.get_by_role('button',name='Загрузить Excel',exact=True).click()
    data=xlsx({'Лист1':[['Длина','Ширина','Количество','Артикул','Материал','L1','L2','W1','W2','Текстура','Вращение','Лишний столбец'],[600,400,0,'621 PO','Board','0','0','0','0','none','false','ignore'],['',400,'ошибка','UNKNOWN','Неизвестный','0','0','0','0','none','false','ignore']]})
    file={'name':'synthetic-entry.xlsx','mimeType':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','buffer':data}
    page.get_by_label('Файл Excel',exact=True).set_input_files(file)
    expect(page.get_by_label('Длина — колонка Excel',exact=True)).to_have_value('A')
    assert page.locator('[name^=mapping_]').evaluate_all('(xs)=>xs.every(x=>x.value!=="L")')
    page.get_by_role('button',name='Проверить деталировку',exact=True).click()
    expect(page.get_by_role('heading',name='Проверьте деталировку перед импортом',exact=True)).to_be_visible()
    expect(page.locator('#import-preview')).to_contain_text('должно быть больше нуля')
    expect(page.locator('#import-preview')).to_contain_text('UNKNOWN')
    screenshot(page,'excel-preview-errors')
    page.get_by_role('button',name='Импортировать деталировку',exact=True).click()
    expect(page.get_by_label('Количество 2',exact=True)).to_have_value('0')
    expect(page.locator('main')).to_contain_text('ошибка')
    with transaction(settings) as c:
        rows=c.execute('SELECT snapshot FROM mf_order_draft_rows WHERE order_id=%s',(o['order_id'],)).fetchall()
        assert len(rows)==2 and any(r['snapshot']['values']['qty']==0 for r in rows)
    page.get_by_role('button',name='Загрузить Excel',exact=True).click()
    page.get_by_label('Файл Excel',exact=True).set_input_files(file)
    expect(page.get_by_label('Сохранённый шаблон',exact=True)).not_to_have_value('')
    expect(page.get_by_label('Длина — колонка Excel',exact=True)).to_have_value('A')


def test_manager_file_only_flow(page,api,settings,admin_user):
    o,_,_,email=client_order(api,settings,admin_user,mode='manager_assisted')
    login_ui(page,email,api);page.goto('https://testserver/editor?order='+o['order_id'])
    expect(page.get_by_role('button',name='Загрузить Excel',exact=True)).to_have_count(0)
    data=base64.b64decode(Path('tests/stage84/fixtures/plain.xls.b64').read_text())
    page.get_by_label('Прикрепить Excel',exact=True).set_input_files({'name':'manager-source.xls','mimeType':'application/vnd.ms-excel','buffer':data})
    page.get_by_role('button',name='Передать менеджеру',exact=True).click()
    expect(page.locator('#message')).to_contain_text('переданы менеджеру')
    expect(page.get_by_role('link',name='manager-source.xls',exact=True)).to_be_visible()
    screenshot(page,'manager-source-submitted')
    with transaction(settings) as c:
        assert c.execute('SELECT workflow_status FROM mf_orders WHERE order_id=%s',(o['order_id'],)).fetchone()['workflow_status']=='submitted'
        assert c.execute('SELECT count(*) n FROM mf_import_batches WHERE order_id=%s',(o['order_id'],)).fetchone()['n']==0
        assert c.execute('SELECT count(*) n FROM mf_production_jobs WHERE order_id=%s',(o['order_id'],)).fetchone()['n']==0
    page.get_by_role('button',name='Выйти',exact=True).click()
    expect(page.locator('#auth')).to_be_visible()
    login_ui(page,admin_user['email']);page.goto('https://testserver/editor?order='+o['order_id'])
    expect(page.get_by_label('Длина 1',exact=True)).to_have_value('')
    expect(page.get_by_role('link',name='manager-source.xls',exact=True)).to_be_visible()


def test_excel_valid_edges_calculation_pdf_and_template_reuse(page,api,settings,admin_user):
    from tests.stage03.support import xlsx
    from io import BytesIO
    from pypdf import PdfReader
    o,_,_,email=client_order(api,settings,admin_user,mode='self_prepared')
    login_ui(page,email,api);page.goto('https://testserver/editor?order='+o['order_id'])
    page.get_by_role('button',name='Загрузить Excel',exact=True).click()
    data=xlsx({'Детали':[['Название','Материал','Длина','Ширина','Количество','L1','L2','W1','W2','Текстура','Примечание'],['Полка Excel','621 PO',650,350,2,'E-22','0','0','E-22','нет','Из файла']]})
    file={'name':'valid-entry.xlsx','mimeType':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','buffer':data}
    page.get_by_label('Файл Excel',exact=True).set_input_files(file)
    page.get_by_role('button',name='Проверить деталировку',exact=True).click()
    material=page.get_by_label('Материал в строке 2',exact=True)
    # Each earlier fixture publishes a separate namespace. Confirm an exact candidate
    # when several otherwise equal synthetic catalogue cards are available.
    variant=material.locator('option').filter(has_text='621 PO').first.get_attribute('value')
    material.select_option(variant)
    edge=page.get_by_label('L1 в строке 2',exact=True).locator('option').filter(has_text='E-22').first.get_attribute('value')
    page.get_by_label('L1 в строке 2',exact=True).select_option(edge)
    page.get_by_label('W2 в строке 2',exact=True).select_option(edge)
    page.get_by_role('button',name='Импортировать деталировку',exact=True).click()
    expect(page.get_by_label('Название 2',exact=True)).to_have_value('Полка Excel')
    expect(page.get_by_label('Текстура 2',exact=True)).to_have_value('none')
    page.get_by_role('button',name='Предварительный расчёт',exact=True).click()
    expect(page.get_by_role('link',name='Скачать PDF',exact=True)).to_be_visible()
    expect(page.locator('main')).to_contain_text('Полка Excel')
    expect(page.locator('main')).to_contain_text('E-22')
    pdf_url=page.get_by_role('link',name='Скачать PDF',exact=True).get_attribute('href')
    response=api.get(pdf_url);assert response.status_code==200
    text='\n'.join(p.extract_text() for p in PdfReader(BytesIO(response.content)).pages)
    assert all(v in text for v in ['Полка Excel','650','350','E-22','Из файла'])
    with transaction(settings) as c:
        current=c.execute('SELECT * FROM mf_orders WHERE order_id=%s',(o['order_id'],)).fetchone()
        assert current['workflow_status']=='draft'
        details=c.execute('SELECT content FROM mf_order_revisions WHERE revision_id=%s',(current['active_revision_id'],)).fetchone()['content']['details']
        assert len(details)==2 and details[1]['edges']['L1']['edge']['article']=='E-22'
        count=c.execute('SELECT count(*) n FROM mf_import_template_revisions').fetchone()['n']
    page.get_by_role('button',name='К деталировке',exact=True).click()
    page.get_by_role('button',name='Загрузить Excel',exact=True).click()
    page.get_by_label('Файл Excel',exact=True).set_input_files(file)
    expect(page.get_by_label('Сохранённый шаблон',exact=True)).not_to_have_value('')
    page.get_by_role('button',name='Проверить деталировку',exact=True).click()
    expect(page.get_by_role('heading',name='Проверьте деталировку перед импортом',exact=True)).to_be_visible()
    with transaction(settings) as c:
        assert c.execute('SELECT count(*) n FROM mf_import_template_revisions').fetchone()['n']==count


def test_group_auto_preserves_manual_edge_and_none_after_material_change_reload(page,api,settings,admin_user):
    _,_,_,email=client_order(api,settings,admin_user,mode='self_prepared')
    login_ui(page,email,api);page.goto('https://testserver/editor')
    page.get_by_label('Название заказа',exact=True).fill('SYNTHETIC grouped AUTO')
    page.get_by_role('button',name='Заполнить деталировку',exact=True).click()
    picker=page.get_by_label('Материал 1',exact=True)
    first=picker.locator('option').filter(has_text='621 PO').first.get_attribute('value')
    picker.select_option(first)
    page.get_by_label('Длина 1',exact=True).fill('600');page.get_by_label('Ширина 1',exact=True).fill('400')
    page.get_by_label('Текстура материала 1',exact=True).select_option('none')
    page.get_by_role('button',name='+ Деталь в этот материал',exact=True).click()
    page.get_by_label('Длина 2',exact=True).fill('500');page.get_by_label('Ширина 2',exact=True).fill('300')
    expect(page.locator('#manual-rows .material-group')).to_have_count(1)
    expect(page.locator('#manual-rows .material-cell select')).to_have_count(1)
    default=page.get_by_label('Кромка AUTO материала 1',exact=True)
    edge=default.locator('option').filter(has_text='E-22').first.get_attribute('value')
    default.select_option(edge)
    page.get_by_label('L1 деталь 2',exact=True).select_option('')
    page.get_by_label('W1 деталь 1',exact=True).select_option(edge)
    page.get_by_role('button',name='AUTO 4 стороны',exact=True).click()
    expect(page.get_by_label('L1 деталь 1',exact=True)).to_have_value('__auto__')
    expect(page.get_by_label('L1 деталь 2',exact=True)).to_have_value('')
    expect(page.get_by_label('W1 деталь 1',exact=True)).to_have_value(edge)
    second=picker.locator('option').filter(has_text='621 PE').first.get_attribute('value')
    picker.select_option(second)
    expect(page.get_by_label('W1 деталь 1',exact=True)).to_have_value(edge)
    expect(page.get_by_label('L1 деталь 2',exact=True)).to_have_value('')
    default.select_option(edge)
    page.get_by_role('button',name='Сохранить',exact=True).click()
    expect(page.locator('#message')).to_contain_text('сохранена')
    page.reload()
    expect(page.get_by_label('Материал 1',exact=True)).to_have_value(second)
    expect(page.get_by_label('L1 деталь 1',exact=True)).to_have_value('__auto__')
    expect(page.get_by_label('L1 деталь 2',exact=True)).to_have_value('')
    expect(page.get_by_label('W1 деталь 1',exact=True)).to_have_value(edge)
    no_overflow(page);screenshot(page,'grouped-auto-manual-protected')


@pytest.mark.parametrize('width',[360,1440])
def test_legacy_block_excel_group_preview_auto_and_saved_template(page,api,settings,admin_user,width):
    from tests.stage03.support import xlsx
    o,_,_,email=client_order(api,settings,admin_user,mode='self_prepared')
    page.set_viewport_size({'width':width,'height':1000})
    login_ui(page,email,api);page.goto('https://testserver/editor?order='+o['order_id'])
    page.get_by_role('button',name='Загрузить Excel',exact=True).click()
    data=xlsx({'Детали':[['SYNTHETIC block layout'],['ДСП 621 PO 18мм',None,None,'Кол-во','в','н','л','п','Текстура','Наименование'],
        [None,600,400,2,1,0,0,1,'нет','Полка блока'],[None,500,300,1,1,0,0,0,'нет','Боковина'],
        [None,'ДСП 621 PE 18мм'],[None,450,250,3,1,0,0,0,'нет','Второй материал']]})
    file={'name':'synthetic-blocks.xlsx','mimeType':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','buffer':data}
    page.get_by_label('Файл Excel',exact=True).set_input_files(file)
    expect(page.get_by_label('Длина — колонка Excel',exact=True)).to_have_value('B')
    expect(page.get_by_label('Ширина — колонка Excel',exact=True)).to_have_value('C')
    expect(page.locator('#import-preview')).to_contain_text('Материалов: 2 · Позиций: 3')
    expect(page.locator('#import-preview .import-material-group')).to_have_count(2)
    for row,article in [(3,'621 PO'),(6,'621 PE')]:
        material=page.get_by_label('Материал в строке '+str(row),exact=True)
        material.select_option(material.locator('option').filter(has_text=article).first.get_attribute('value'))
    for group in [1,2]:
        edge=page.locator('#import-preview').get_by_label('Кромка AUTO материала '+str(group),exact=True)
        edge.select_option(edge.locator('option').filter(has_text='E-22').first.get_attribute('value'))
    expect(page.get_by_label('L1 в строке 3',exact=True)).to_have_value('__auto__')
    expect(page.get_by_label('L2 в строке 3',exact=True)).to_have_value('')
    no_overflow(page);screenshot(page,'excel-block-preview-'+str(width))
    page.get_by_role('button',name='Импортировать деталировку',exact=True).click()
    expect(page.get_by_label('Название 2',exact=True)).to_have_value('Полка блока')
    expect(page.get_by_label('Название 4',exact=True)).to_have_value('Второй материал')
    expect(page.get_by_label('L1 деталь 2',exact=True)).to_have_value('__auto__')
    page.get_by_role('button',name='Сохранить',exact=True).click();expect(page.locator('#message')).to_contain_text('сохранена')
    page.reload();expect(page.get_by_label('Название 4',exact=True)).to_have_value('Второй материал')
    expect(page.get_by_label('Количество 2',exact=True)).to_have_value('2')
    page.get_by_role('button',name='Загрузить Excel',exact=True).click()
    page.get_by_label('Файл Excel',exact=True).set_input_files(file)
    expect(page.get_by_label('Сохранённый шаблон',exact=True)).not_to_have_value('')
    expect(page.locator('#import-preview')).to_contain_text('Материалов: 2 · Позиций: 3')


def searchable_catalogue_order(api):
    from tests.stage03.support import master
    _,release=publish(api,master([
        ['QA621 PO','Дуб синтетический','кв.м',10,2800,2070,18,'PO','','M1','false',''],
        ['621 PE','Другой декор','кв.м',10,2440,1220,18,'PE','','M1','false',''],
        ['AUTO-22-1','Кромка синтетическая','м',1,0,22,1,'Для QA621 РО / 777 PE','','M2','false',''],
        ['AUTO-22-04','Кромка тонкая','м',1,0,22,.4,'QA621 PO','','M2','false',''],
        ['100858','Кромка v9 без артикула материала в описании','м',1,0,22,.8,'Нейтральная кромка','','M2','false',''],
        ['WRONG-POX','Не подходит','м',1,0,22,1,'QA621 POX','','M2','false','']]),namespace='test.visible.autopick')
    email=uuid4().hex+'@example.invalid'
    post(api,'/auth/register',{'email':email,'password':PASSWORD},status=201)
    o=order(api,'self_prepared')
    edges=api.get('/api/v2/catalogue/edges',params={'release':release}).json()['items']
    return o,email,{e['article']:e['edge_id'] for e in edges}


def test_v9_pair_restores_auto_edge_for_621_pe_manual_and_excel(page,api,settings,admin_user):
    from tests.stage03.support import xlsx
    o,email,edges=searchable_catalogue_order(api);login_ui(page,email,api)
    page.goto('https://testserver/editor?order='+o['order_id'])
    search=page.get_by_label('Поиск материала 1',exact=True);search.fill('621 PE')
    page.locator('.material-suggestions button').first.click()
    expect(page.get_by_label('Кромка AUTO материала 1',exact=True)).to_have_value(edges['100858'])
    page.get_by_label('Оклеить L1 деталь 1',exact=True).check()
    expect(page.get_by_label('L1 деталь 1',exact=True)).to_have_value('__auto__')

    page.get_by_role('button',name='Загрузить Excel',exact=True).click()
    data=xlsx({'Детали':[['Наименование','Артикул','Материал','Длина','Ширина','Количество','L1','L2','W1','W2'],['V9 Excel','621 PE','Другой декор',600,400,1,1,0,0,0]]})
    page.get_by_label('Файл Excel',exact=True).set_input_files({'name':'v9-621-pe.xlsx','mimeType':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','buffer':data})
    preview=page.locator('#import-preview')
    expect(preview).to_contain_text('✓ Материал найден автоматически')
    expect(preview.get_by_label('Кромка AUTO материала 1',exact=True)).to_have_value(edges['100858'])
    expect(page.get_by_label('L1 в строке 2',exact=True)).to_have_value('__auto__')


def test_group_edge_choice_bulk_updates_marked_sides_and_keeps_manual_exception(page,api,settings,admin_user):
    o,email,edges=searchable_catalogue_order(api);login_ui(page,email,api)
    page.goto('https://testserver/editor?order='+o['order_id'])
    search=page.get_by_label('Поиск материала 1',exact=True);search.fill('дуб синтетический')
    page.locator('.material-suggestions button').click()
    page.get_by_label('Длина 1',exact=True).fill('600');page.get_by_label('Ширина 1',exact=True).fill('400')
    page.get_by_role('button',name='+ Деталь в этот материал',exact=True).click()
    page.get_by_label('Длина 2',exact=True).fill('500');page.get_by_label('Ширина 2',exact=True).fill('300')
    page.get_by_label('Оклеить L1 деталь 1',exact=True).check()
    page.get_by_label('Оклеить W2 деталь 2',exact=True).check()
    default=page.get_by_label('Кромка AUTO материала 1',exact=True)
    default.select_option(edges['AUTO-22-04'])
    expect(page.get_by_label('L1 деталь 1',exact=True)).to_have_value('__auto__')
    expect(page.get_by_label('W2 деталь 2',exact=True)).to_have_value('__auto__')
    page.get_by_label('W1 деталь 1',exact=True).select_option(edges['AUTO-22-1'])
    default.select_option(edges['100858'])
    expect(page.get_by_label('W1 деталь 1',exact=True)).to_have_value(edges['AUTO-22-1'])
    expect(page.get_by_label('L1 деталь 1',exact=True)).to_have_value('__auto__')
    expect(page.get_by_label('W2 деталь 2',exact=True)).to_have_value('__auto__')
    page.get_by_role('button',name='Сохранить',exact=True).click();expect(page.locator('#message')).to_contain_text('сохранена')
    current=api.get('/api/v2/orders/'+o['order_id']).json()
    details=api.get('/api/v2/orders/'+o['order_id']+'/revisions/'+current['active_revision_id']).json()['details']
    assert details[0]['edges']['L1']['edge']['edge_id']==edges['100858']
    assert details[1]['edges']['W2']['edge']['edge_id']==edges['100858']
    assert details[0]['edges']['W1']['edge']['edge_id']==edges['AUTO-22-1']


def test_excel_glue_pair_becomes_one_36mm_detail_with_different_backing(page,api,settings,admin_user):
    from tests.stage03.support import xlsx
    o,email,_=searchable_catalogue_order(api);login_ui(page,email,api)
    page.goto('https://testserver/editor?order='+o['order_id'])
    page.get_by_role('button',name='Загрузить Excel',exact=True).click()
    data=xlsx({'Детали':[['Позиция','Наименование','Артикул','Длина','Ширина','Количество','L1','L2','W1','W2'],
        [7,'Гот.дет тол 36 мм','QA621 PO',600,400,1,1,0,0,0],
        [7,'Полка (Копия)','621 PE',600,400,1,0,0,0,0]]})
    page.get_by_label('Файл Excel',exact=True).set_input_files({'name':'glue-36.xlsx','mimeType':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','buffer':data})
    expect(page.locator('#import-preview .import-material-group')).to_have_count(2)
    page.get_by_role('button',name='Импортировать деталировку',exact=True).click()
    expect(page.locator('#manual-rows tr[data-detail-id]')).to_have_count(1)
    expect(page.get_by_label('Готовая толщина 1',exact=True)).to_have_value('glued_18_18')
    expect(page.locator('#manual-rows .route-cell small')).to_contain_text('621 PE')
    page.get_by_role('button',name='Сохранить',exact=True).click();expect(page.locator('#message')).to_contain_text('сохранена')
    current=api.get('/api/v2/orders/'+o['order_id']).json()
    details=api.get('/api/v2/orders/'+o['order_id']+'/revisions/'+current['active_revision_id']).json()['details']
    assert len(details)==1 and details[0]['route']=='glued_18_18'
    assert details[0]['material']['article']=='QA621 PO'
    assert details[0]['glue_backing']['material']['article']=='621 PE'


def test_3d_workspace_save_copy_2d_and_transfer_to_order(page,api,settings,admin_user):
    o,email,_=searchable_catalogue_order(api);login_ui(page,email,api)
    page.goto('https://testserver/constructor.html')
    expect(page.locator('body')).to_have_attribute('data-ready','true')
    expect(page.locator('#project-name')).to_be_visible()
    panel(page,'left','catalog')
    add_legacy(page,{'module':'chest'})
    page.locator('#project-name').fill('Комод из 3D')
    panel(page,'right')
    page.locator('#width').fill('1200')
    panel(page,'right')
    page.locator('#height').fill('900')
    panel(page,'right')
    page.locator('#depth').fill('500')
    page.locator('#mode-2d').click();expect(page.locator('#scene-help')).to_contain_text('2D')
    page.get_by_role('button',name='3D',exact=True).click()
    panel(page,'right')
    page.locator('#body-search').fill('QA621 PO')
    panel(page,'right')
    page.locator('#body-results button').first.click()
    panel(page,'right')
    page.locator('#front-search').fill('621 PE')
    panel(page,'right')
    page.locator('#front-results button').first.click()
    page.get_by_role('button',name='Сохранить',exact=True).click()
    expect(page.locator('#status')).to_contain_text('сохранён')
    expect(page.locator('#projects .mf3d-project')).to_have_count(1)
    panel(page,'left','projects')
    page.locator('#tab-projects').click()
    panel(page,'left','projects')
    page.locator('#duplicate-project').click()
    expect(page.locator('#projects .mf3d-project')).to_have_count(2)
    expect(page.locator('#project-name')).to_have_value('Комод из 3D — копия')
    page.locator('#to-order').click()
    page.wait_for_url('**/editor?order=*')
    expect(page.get_by_label('Длина 1',exact=True)).to_have_value('820')
    expect(page.locator('#manual-rows tr[data-detail-id]')).to_have_count(5)
    screenshot(page,'3d-transfer-to-order')


def test_3d_room_multiple_modules_transfer_one_order(page,api,settings,admin_user):
    o,email,edges=searchable_catalogue_order(api);login_ui(page,email,api)
    page.goto('https://testserver/constructor.html')
    expect(page.locator('body')).to_have_attribute('data-ready','true')
    panel(page,'left','catalog')
    add_legacy(page,{'module':'chest'})
    panel(page,'right')
    page.locator('.studio-room > summary').click()
    page.locator('#project-name').fill('Кухня и шкаф 3D')
    panel(page,'right')
    page.locator('#room-width').fill('5200')
    panel(page,'right')
    page.locator('#room-depth').fill('3600')
    panel(page,'right')
    page.locator('#room-height').fill('2800')
    panel(page,'right')
    page.locator('#body-search').fill('QA621 PO')
    panel(page,'right')
    page.locator('#body-results button').first.click()
    panel(page,'right')
    page.locator('#front-search').fill('621 PE')
    panel(page,'right')
    page.locator('#front-results button').first.click()
    panel(page,'left','catalog')
    add_legacy(page,{'template':'base.one_door'})
    panel(page,'right')
    page.locator('#body-search').fill('QA621 PO')
    panel(page,'right')
    page.locator('#body-results button').first.click()
    panel(page,'right')
    page.locator('#front-search').fill('621 PE')
    panel(page,'right')
    page.locator('#front-results button').first.click()
    panel(page,'right')
    page.locator('#pos-x').fill('-700')
    panel(page,'right')
    page.locator('#pos-z').fill('-1200')
    panel(page,'left','catalog')
    add_legacy(page,{'template':'wall.one_door'})
    panel(page,'right')
    page.locator('#body-search').fill('QA621 PO')
    panel(page,'right')
    page.locator('#body-results button').first.click()
    panel(page,'right')
    page.locator('#front-search').fill('621 PE')
    panel(page,'right')
    page.locator('#front-results button').first.click()
    panel(page,'right')
    page.locator('#pos-x').fill('0')
    panel(page,'right')
    page.locator('#pos-z').fill('-1200')
    panel(page,'left','catalog')
    add_legacy(page,{'module':'wardrobe'})
    panel(page,'right')
    page.locator('#body-search').fill('QA621 PO')
    panel(page,'right')
    page.locator('#body-results button').first.click()
    panel(page,'right')
    page.locator('#front-search').fill('621 PE')
    panel(page,'right')
    page.locator('#front-results button').first.click()
    panel(page,'right')
    page.locator('#pos-x').fill('900')
    panel(page,'right')
    page.locator('#rotation').select_option('90')
    expect(page.locator('#scene-items .mf3d-project')).to_have_count(4)
    page.locator('#mode-2d').click();expect(page.locator('#scene-help')).to_contain_text('2D');expect(page.locator('#mode-2d')).to_have_attribute('aria-pressed','true')
    page.get_by_role('button',name='Сохранить',exact=True).click();expect(page.locator('#status')).to_contain_text('сохранён')
    page.locator('#to-order').click()
    page.wait_for_url('**/editor?order=*')
    expect(page.locator('#manual-rows tr[data-detail-id]')).to_have_count(17)
    expect(page.get_by_label('Название 6',exact=True)).to_have_value('Кухня · нижний · Боковина')
    expect(page.get_by_label('Название 10',exact=True)).to_have_value('Кухня · верхний · Боковина')
    expect(page.get_by_label('Название 13',exact=True)).to_have_value('Шкаф · Боковина')


def test_3d_kitchen_templates_use_fixed_overlay_facade_gap(page,api,settings,admin_user):
    o,email,_=searchable_catalogue_order(api);login_ui(page,email,api)
    page.goto('https://testserver/constructor.html')
    expect(page.locator('body')).to_have_attribute('data-ready','true')
    expect(page.locator('[data-template="base.two_door"]')).to_have_count(0)
    expect(page.locator('[data-template="wall.two_door"]')).to_have_count(0)
    panel(page,'left','catalog')
    add_legacy(page,{'template':'wall.two_door'})
    expect(page.locator('#template-info')).to_contain_text('1,5 мм')
    expect(page.locator('#cutlist')).to_contain_text('397×717')
    gap=page.evaluate('window.MF3D_KITCHEN.facadeGapMm')
    cells=page.evaluate("""window.MF3D_KITCHEN.facadeCells({
        template_id:'base.two_door',base:'wall',width:800,height:720,depth:560,
        layout:'doors',drawers:0,module_type:'base_cabinet'
    })""")
    assert gap==1.5
    assert len(cells)==2
    assert all(cell['w']==397 and cell['h']==717 for cell in cells)
    page.get_by_role('button',name='Сохранить',exact=True).click()
    expect(page.locator('#status')).to_contain_text('сохранён')
    saved=api.get('/api/v2/3d-projects').json()['items']
    assert any(any(item.get('template_id')=='wall.two_door' for item in p['scene'].get('items',[])) for p in saved)


def test_3d_share_link_opens_read_only_viewer(page,api,settings,admin_user):
    o,email,_=searchable_catalogue_order(api);login_ui(page,email,api)
    page.goto('https://testserver/constructor.html');expect(page.locator('body')).to_have_attribute('data-ready','true')
    page.locator('#project-name').fill('Проект для клиента')
    page.get_by_role('button',name='Сохранить',exact=True).click();expect(page.locator('#status')).to_contain_text('сохранён')
    panel(page,'left','projects')
    page.locator('#tab-projects').click()
    panel(page,'left','projects')
    page.locator('#share-project').click()
    expect(page.locator('#share-panel')).to_be_visible()
    url=page.locator('#share-url').input_value();assert '/3d-view?token=' in url
    page.goto(url)
    expect(page.locator('#readonly-label')).to_contain_text('Только просмотр')
    expect(page.locator('#view-name')).to_have_text('Проект для клиента')
    expect(page.locator('#scene')).to_be_visible()
    expect(page.get_by_role('button',name='Перенести в заказ',exact=True)).to_have_count(0)


def fill_own_material(page):
    dialog=page.get_by_role('dialog',name='Свой материал',exact=True)
    for label,value in [('Артикул / свой код','MY-BOARD'),('Название своего материала','Мой дуб'),('Производитель (необязательно)','Мастерская'),
                        ('Толщина своего материала, мм','18'),('Длина своего листа, мм','2800'),('Ширина своего листа, мм','2070'),('Листов клиента, шт.','3')]:
        dialog.get_by_label(label,exact=True).fill(value)
    dialog.get_by_label('Подтверждаю: это материал клиента',exact=True).check()
    dialog.get_by_role('button',name='Использовать свой материал',exact=True).click()
    expect(dialog).not_to_be_attached()


@pytest.mark.parametrize('width',[360,1440])
def test_visible_autocomplete_auto_edges_and_own_material_save_reload(page,api,settings,admin_user,width):
    o,email,edges=searchable_catalogue_order(api)
    page.set_viewport_size({'width':width,'height':1000});login_ui(page,email,api)
    page.goto('https://testserver/editor?order='+o['order_id'])
    search=page.get_by_label('Поиск материала 1',exact=True);search.fill('дуб синтетический')
    expect(page.locator('.material-suggestions button')).to_have_count(1)
    expect(page.locator('.material-suggestions')).to_contain_text('2800 × 2070')
    no_overflow(page);screenshot(page,'material-live-search-'+str(width))
    if width==1440: search.press('ArrowDown');page.keyboard.press('Enter')
    else: page.locator('.material-suggestions button').click()
    expect(page.get_by_label('Кромка AUTO материала 1',exact=True)).to_have_value(edges['AUTO-22-1'])
    expect(page.locator('.edge-suggestions')).not_to_contain_text('WRONG-POX')
    page.get_by_label('Длина 1',exact=True).fill('600');page.get_by_label('Ширина 1',exact=True).fill('400')
    page.get_by_label('Оклеить L1 деталь 1',exact=True).check()
    expect(page.get_by_label('L1 деталь 1',exact=True)).to_have_value('__auto__')
    page.get_by_label('W1 деталь 1',exact=True).select_option(edges['AUTO-22-1'])
    page.get_by_label('L2 деталь 1',exact=True).select_option('')
    page.locator('.edge-suggestions button').filter(has_text='AUTO-22-04').click()
    expect(page.get_by_label('Кромка AUTO материала 1',exact=True)).to_have_value(edges['AUTO-22-04'])
    expect(page.get_by_label('W1 деталь 1',exact=True)).to_have_value(edges['AUTO-22-1'])
    expect(page.get_by_label('L2 деталь 1',exact=True)).to_have_value('')
    page.get_by_role('button',name='+ Добавить материал',exact=True).click()
    page.get_by_role('button',name='+ Свой материал',exact=True).last.click();fill_own_material(page)
    page.get_by_label('Длина 2',exact=True).fill('500');page.get_by_label('Ширина 2',exact=True).fill('300')
    page.get_by_label('Подбор кромки 2',exact=True).fill('AUTO-22-1')
    page.locator('.material-group').last.locator('.edge-suggestions button').click()
    page.get_by_label('Оклеить W2 деталь 2',exact=True).check()
    page.get_by_role('button',name='Сохранить',exact=True).click();expect(page.locator('#message')).to_contain_text('сохранена')
    page.reload()
    expect(page.get_by_label('Кромка AUTO материала 1',exact=True)).to_have_value(edges['AUTO-22-04'])
    expect(page.get_by_label('L1 деталь 1',exact=True)).to_have_value('__auto__')
    expect(page.get_by_label('W1 деталь 1',exact=True)).to_have_value(edges['AUTO-22-1'])
    expect(page.get_by_label('L2 деталь 1',exact=True)).to_have_value('')
    expect(page.locator('.material-group').last.locator('.material-cell small')).to_contain_text('MY-BOARD')
    expect(page.get_by_label('W2 деталь 2',exact=True)).to_have_value('__auto__')
    no_overflow(page);screenshot(page,'auto-edge-own-material-'+str(width))
    page.get_by_role('button',name='Изменить свой материал',exact=True).click()
    expect(page.get_by_label('Листов клиента, шт.',exact=True)).to_have_value('3')
    expect(page.get_by_label('Производитель (необязательно)',exact=True)).to_have_value('Мастерская')
    page.get_by_role('button',name='Отмена',exact=True).click()
    current=api.get('/api/v2/orders/'+o['order_id']).json()
    details=api.get('/api/v2/orders/'+o['order_id']+'/revisions/'+current['active_revision_id']).json()['details']
    assert details[0]['edges']['L1']['edge']['edge_id']==edges['AUTO-22-04']
    assert details[1]['material']['article']=='MY-BOARD' and details[1]['provided_sheets']==3


def test_excel_auto_edge_and_create_own_material_before_import(page,api,settings,admin_user):
    from tests.stage03.support import xlsx
    o,email,edges=searchable_catalogue_order(api);login_ui(page,email,api)
    page.goto('https://testserver/editor?order='+o['order_id'])
    page.get_by_role('button',name='Загрузить Excel',exact=True).click()
    data=xlsx({'Детали':[['Наименование','Артикул','Длина','Ширина','Количество','L1','L2','W1','W2'],
                       ['Полка','QA621 PO',600,400,2,1,0,0,1],['Своя деталь','UNKNOWN',500,300,1,0,0,0,0]]})
    page.get_by_label('Файл Excel',exact=True).set_input_files({'name':'synthetic-auto-own.xlsx','mimeType':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','buffer':data})
    preview=page.locator('#import-preview')
    expect(preview.locator('.import-material-group')).to_have_count(2)
    expect(preview.get_by_label('Кромка AUTO материала 1',exact=True)).to_have_value(edges['AUTO-22-1'])
    expect(page.get_by_label('L1 в строке 2',exact=True)).to_have_value('__auto__')
    preview.get_by_role('button',name='+ Свой материал',exact=True).last.click();fill_own_material(page)
    expect(preview).to_contain_text('Свой материал клиента: Мой дуб')
    screenshot(page,'excel-auto-own-material')
    page.get_by_role('button',name='Импортировать деталировку',exact=True).click()
    expect(page.get_by_label('Название 2',exact=True)).to_have_value('Своя деталь')
    expect(page.get_by_label('L1 деталь 1',exact=True)).to_have_value('__auto__')
    page.get_by_role('button',name='Сохранить',exact=True).click();expect(page.locator('#message')).to_contain_text('сохранена')
    page.reload()
    expect(page.locator('.material-group').last.locator('.material-cell small')).to_contain_text('Мой дуб')
    page.get_by_role('button',name='Изменить свой материал',exact=True).click()
    expect(page.get_by_label('Артикул / свой код',exact=True)).to_have_value('MY-BOARD')
    expect(page.get_by_label('Листов клиента, шт.',exact=True)).to_have_value('3')
    page.get_by_role('button',name='Отмена',exact=True).click()


@pytest.mark.parametrize('selector,module_type,width,height',[
    ('[data-template="wall.horizontal"]','wall_cabinet',800,250),
    ('[data-template="tall.one_door"]','tall_cabinet',600,2200),
    ('[data-bazis="bazis.460987c9a8e8"]','base_cabinet',150,720),
])
def test_studio_real_database_roundtrip_preserves_template_and_dimensions(page,api,settings,admin_user,selector,module_type,width,height):
    o,email,_=searchable_catalogue_order(api);login_ui(page,email,api)
    page.goto('https://testserver/constructor.html')
    expect(page.locator('body')).to_have_attribute('data-ready','true')
    panel(page,'left','catalog')
    import re
    match=re.fullmatch(r'\[data-(template|module|bazis)="([^"]+)"\]',selector)
    add_legacy(page,{match[1]:match[2]})
    panel(page,'right')
    page.locator('#width').fill(str(width))
    panel(page,'right')
    page.locator('#height').fill(str(height))
    panel(page,'right')
    page.locator('#studio-item-name').fill('Тестовый модуль ' + 'а'*140)
    panel(page,'right')
    page.locator('#studio-item-name').press('Tab')
    page.locator('#project-name').fill('Проверка совместимости '+module_type)
    page.locator('#save-project').click();expect(page.locator('#status')).to_contain_text('сохранён')
    saved=api.get('/api/v2/3d-projects').json()['items'][0]
    scene=saved['scene'];it=scene['items'][0]
    assert scene['module_type']==module_type and it['module_type']==module_type
    assert it['width']==width and it['height']==height
    assert len(it['name'])>120
    original=dict(it)
    panel(page,'left','projects')
    page.locator('#tab-projects').click()
    panel(page,'left','projects')
    page.locator('#duplicate-project').click()
    expect(page.locator('#projects .mf3d-project')).to_have_count(2)
    panel(page,'left','projects')
    page.locator('#projects .mf3d-project').last.click()
    expect(page.locator('#width')).to_have_value(str(width))
    expect(page.locator('#height')).to_have_value(str(height))
    panel(page,'right')
    page.locator('#height').fill(str(height+10))
    page.locator('#save-project').click();expect(page.locator('#status')).to_contain_text('сохранён')
    updated=api.get('/api/v2/3d-projects').json()['items']
    assert any(p['scene']['items'][0]['height']==height+10 for p in updated)
    assert all(p['scene']['items'][0]['module_type']==module_type for p in updated)
    pdf=api.get('/api/v2/3d-projects/'+saved['project_id']+'/specification.pdf')
    assert pdf.status_code==200 and pdf.content.startswith(b'%PDF-')
    if original.get('bazis_id'):
        assert all(p['scene']['items'][0]['bazis_file']==original['bazis_file'] for p in updated)
        assert all(p['scene']['items'][0]['bazis_sha256']==original['bazis_sha256'] for p in updated)



def test_constructor_subscription_in_open_browser_project_gallery(page, api, settings, admin_user):
    """A client's new room, a real WebGL save and cover choices across reloads."""
    from tests.test_constructor_orders import create_client
    publish(api)
    _, email = create_client(settings, admin_user['user_id'])
    login_ui(page, email)
    desk = 'https://testserver/account?view=projects'
    page.goto(desk)
    page.get_by_role('button', name='Новый проект', exact=True).click()
    form = page.locator('.pg-create')
    form.get_by_label('Название проекта').fill('QA Gallery')
    form.get_by_role('button', name='Другая мебель', exact=True).click()
    form.get_by_label('Длина · мм').fill('3740')
    form.get_by_role('button', name='Создать и открыть в 3D').click()
    expect(page.locator('body')).to_have_attribute('data-planner-ready','true',timeout=45000)
    expect(page.locator('#project-name')).to_have_value('QA Gallery')
    expect(page.locator('#room-setup')).not_to_be_visible()
    assert page.evaluate('MF_PLANNER.adapter.room.width') == 3740
    assert not page.evaluate('MF_PLANNER.adapter.items.length')
    assert page.evaluate('!!MF_PLANNER.bridge.projectMeta()?.project_id')
    with page.expect_response(lambda r:r.url.endswith('/cover') and r.request.method=='POST',timeout=45000) as cover:
        assert page.evaluate("MF_PLANNER.interaction.add({module:'chest'})")
        page.evaluate('MF_PLANNER.bridge.save()')
    assert cover.value.status == 204
    page.goto(desk)
    card = page.locator('.forest-project')
    expect(card).to_have_count(1)
    expect(card.locator('.pg-zoom img')).to_have_attribute('src',re.compile(r'/cover\?version=\d+'))
    # Native property assertions wait for the lazy image without eval under the account CSP.
    expect(card.locator('.pg-zoom img')).to_have_js_property('naturalWidth',800,timeout=15000)
    expect(card.locator('.pg-zoom img')).to_have_js_property('naturalHeight',520,timeout=15000)
    no_overflow(page)
    card.locator('.pg-star').click()
    expect(card.locator('.pg-star')).to_have_attribute('aria-pressed','true')
    card.locator('.pg-more').click()
    page.get_by_role('button',name='Сменить обложку').click()
    page.locator('.pg-pick').get_by_role('button',name='Кухня',exact=True).click()
    page.get_by_role('button',name='Сохранить обложку').click()
    expect(card.locator('.pg-zoom img')).to_have_attribute('src','/ui/forest/kitchen.webp')
    page.reload()
    expect(card.locator('.pg-zoom img')).to_have_attribute('src','/ui/forest/kitchen.webp')
    expect(card.locator('.pg-star')).to_have_attribute('aria-pressed','true')
    page.set_viewport_size({'width':390,'height':844})
    no_overflow(page)
    card.locator('.pg-angle').click()
    page.locator('.pg-pick').get_by_role('button',name='Из 3D-проекта').click()
    page.get_by_role('button',name='Сохранить обложку').click()
    expect(card.locator('.pg-zoom img')).to_have_attribute('src',re.compile(r'/cover\?version=\d+'))
    card.locator('.pg-open').click()
    expect(page.locator('body')).to_have_attribute('data-planner-ready','true',timeout=45000)
    assert page.evaluate('MF_PLANNER.adapter.items.length') == 1
    assert page.evaluate('MF_PLANNER.adapter.room.width') == 3740
