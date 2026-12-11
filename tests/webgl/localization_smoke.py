
"""Switch languages through registration and the cabinet in an isolated browser."""
import argparse
import os
from urllib.parse import urlparse

from fastapi import FastAPI
from fastapi.testclient import TestClient
from playwright.sync_api import expect, sync_playwright

from backend.v2 import cabinet_ui, presentation_ui


def check(live=False):
    origin = 'https://www.martinforest.by' if live else 'https://testserver'
    app = FastAPI()
    app.include_router(cabinet_ui.router())
    app.include_router(presentation_ui.router())
    files = TestClient(app)
    account = {'language':'ru','currency':'BYN','active':False}
    address = 'localization-qa@example.invalid'
    password = 'Synthetic language only!'

    def process(route):
        request = route.request
        url = urlparse(request.url)
        path = url.path
        if not request.url.startswith(origin+'/'):
            route.abort()
        elif path == '/api/v2/auth/me':
            if not account['active']:
                route.fulfill(status=401,json={'detail':{'code':'AUTH_REQUIRED'}})
            else:
                route.fulfill(json={'language':account['language'],'currency':account['currency'],'roles':['client'],
                                    'account_status':'active','email_verified':True,
                                    'capabilities':{'draft_create':True}})
        elif path == '/api/v2/activity/presence':
            route.fulfill(status=204)
        elif path == '/api/v2/auth/register':
            submitted=request.post_data_json
            assert submitted == {'email':address,'password':password,'language':'lt','currency':'EUR'}
            account['language']=submitted['language']
            account['currency']=submitted['currency']
            route.fulfill(status=201,json={'language':account['language'],'currency':account['currency']})
        elif path == '/api/v2/auth/login':
            account['active']=True
            route.fulfill(json={'language':account['language']})
        elif path == '/api/v2/auth/language':
            assert request.method=='PATCH' and account['active']
            account['language']=request.post_data_json['language']
            route.fulfill(json={'language':account['language']})
        elif path == '/api/v2/account/orders':
            route.fulfill(json={'items':[],'next':None})
        elif path.startswith('/api/'):
            raise AssertionError(f'Unexpected API request: {path}')
        elif live:
            route.continue_()
        else:
            reply=files.get(path)
            route.fulfill(status=reply.status_code,headers=dict(reply.headers),body=reply.content)

    with sync_playwright() as playwright:
        chrome=playwright.chromium.launch(executable_path=os.getenv('MF_QA_CHROME') or None)
        try:
            context=chrome.new_context(service_workers='block',viewport={'width':1400,'height':1000})
            context.route('**/*',process)
            page=context.new_page()
            errors=[]
            page.on('pageerror',lambda error:errors.append(str(error)))
            page.goto(origin+'/register')
            switch=page.locator('#register-language')
            currency=page.locator('#register-currency')
            expect(switch.locator('option')).to_have_text(['Русский','Lietuvių','English','Polski'])
            expect(currency).to_have_value('BYN')
            page.locator('#email').fill(address)
            page.locator('#password').fill(password)
            switch.select_option('lt')
            expect(page.locator('html')).to_have_attribute('data-language-ready','lt')
            expect(page.locator('#form-title')).to_have_text('Registracija')
            expect(page.locator('#email')).to_have_value(address)
            expect(page.locator('#password')).to_have_value(password)
            expect(currency).to_have_value('BYN')
            currency.select_option('EUR')
            page.get_by_role('button',name='Sukurti paskyrą',exact=True).click()
            expect(page.locator('#registration-pending')).to_be_visible()
            page.locator('#password').fill(password)
            page.get_by_role('button',name='Prisijungti',exact=True).click()
            expect(page.locator('#account')).to_be_visible()
            page.locator('#language-preferences').click()
            settings=page.locator('#account-language')
            expect(settings).to_have_value('lt')
            for code, result in (
                ('pl','Język zapisany.'),
                ('en','Language saved.'),
                ('ru','Язык сохранён.'),
                ('lt','Kalba išsaugota.'),
            ):
                settings.select_option(code)
                expect(page.locator('#message')).to_have_text(result)
                expect(page.locator('html')).to_have_attribute('data-language-ready',code)
            page.reload()
            expect(page.locator('#orders')).to_have_text('Mano užsakymai')
            page.goto(origin+'/')
            expect(page.locator('h1')).to_have_text('Plokščių pjovimas ir briaunų klijavimas')
            assert not errors,errors
            print('Registration, switching all four languages, account reload and the public site verified.',flush=True)
        finally:
            chrome.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--live',action='store_true')
    check(parser.parse_args().live)
