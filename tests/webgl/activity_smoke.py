"""Verify the admin activity panel with a synthetic report in Chromium."""
import argparse
import os
from urllib.parse import parse_qs, urlparse

from fastapi import FastAPI
from fastapi.testclient import TestClient
from playwright.sync_api import expect, sync_playwright

from backend.v2 import cabinet_ui


def check(live=False):
    origin = 'https://www.martinforest.by' if live else 'https://testserver'
    app = FastAPI()
    app.include_router(cabinet_ui.router())
    files = TestClient(app)
    sample_user = '11111111-1111-4111-8111-111111111111'
    calls = []

    def handle(route):
        req = route.request
        url = urlparse(req.url)
        path = url.path
        if not req.url.startswith(origin+'/'):
            route.abort()
        elif path == '/api/v2/auth/me':
            route.fulfill(json={'roles':['admin'],'language':'ru','admin_mfa':'enabled',
                                'account_status':'active','email_verified':True,'capabilities':{}})
        elif path == '/api/v2/activity/presence':
            route.fulfill(status=204)
        elif path == '/api/v2/orders':
            route.fulfill(json={'items':[],'next':None})
        elif path == '/api/v2/admin/customers':
            route.fulfill(json={'items':[{'user_id':sample_user,'email':'fixture@example.invalid',
                                        'account_status':'active','email_verified':True,'constructor':True}],
                                'next':None})
        elif path == '/api/v2/admin/activity':
            params = parse_qs(url.query)
            calls.append(params)
            row = {'user_id':sample_user,'email':'fixture@example.invalid','display_name':'Менеджер',
                   'company_name':'Уют мебель','section_now':'constructor','minutes':63,
                   'constructor_minutes':54,'last_seen_at':'2026-12-10T16:00:00Z'}
            route.fulfill(json={'online':{'accounts':1,'guests':2,'constructor':1},
                                'totals':{'accounts':1,'constructor_minutes':54,'actions':{'pdf':2,'photo_ready':1}},
                                'items':[row],'next_offset':None})
        elif path == '/api/v2/admin/activity/'+sample_user:
            route.fulfill(json={'items':[{'at':'2026-12-10T16:00:00Z','action':'photo_ready','project':'Кухня Сосна'}],
                                'sections':{'constructor':54,'account':9},
                                'account':{'display_name':'Менеджер','email':'fixture@example.invalid',
                                           'last_login_at':'2026-12-10T15:40:00Z'}})
        elif path.startswith('/api/'):
            raise AssertionError('Unexpected API request: '+path)
        elif live:
            route.continue_()
        else:
            response = files.get(path)
            route.fulfill(status=response.status_code,headers=dict(response.headers),body=response.content)

    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('MF_QA_CHROME') or None)
        try:
            context = browser.new_context(service_workers='block',viewport={'width':1360,'height':920})
            context.route('**/*',handle)
            page = context.new_page()
            errors = []
            page.on('pageerror',lambda error:errors.append(str(error)))
            page.goto(origin+'/staff')
            activity = page.get_by_role('button',name='Активность',exact=True)
            activity.click()
            expect(page.get_by_text('Уют мебель',exact=True)).to_be_visible()
            expect(page.get_by_text('1 ч 3 мин',exact=True)).to_be_visible()
            expect(page.get_by_text('Гости сейчас',exact=True)).to_be_visible()
            def reported(params):
                def matches(response):
                    query = parse_qs(urlparse(response.url).query)
                    return '/api/v2/admin/activity?' in response.url and all(
                        query.get(key) == [value] for key, value in params.items()
                    )
                return matches

            with page.expect_response(reported({'days':'1'})):
                page.get_by_label('Период').select_option('1')
            expect(page.locator('#content')).to_have_attribute('aria-busy','false')
            page.get_by_label('Имя, почта или компания').fill('Уют')
            with page.expect_response(reported({'days':'1','q':'Уют'})):
                page.get_by_role('button',name='Обновить',exact=True).click()
            expect(page.locator('#content')).to_have_attribute('aria-busy','false')
            expect(page.get_by_text('Уют мебель',exact=True)).to_be_visible()
            page.get_by_role('button',name='Действия',exact=True).click()
            expect(page.get_by_text('Кухня Сосна',exact=True)).to_be_visible()
            expect(page.get_by_text('Фоторендер готов',exact=True)).to_be_visible()
            assert calls[-1]['days']==['1'] and calls[-1]['q']==['Уют']
            page.get_by_role('button',name='Пользователи',exact=True).click()
            card = page.locator('#customer-access-rows form')
            expect(card.get_by_role('heading',name='fixture@example.invalid')).to_be_visible()
            card.get_by_role('button',name='Активность',exact=True).click()
            expect(page.get_by_label('Имя, почта или компания')).to_have_value('fixture@example.invalid')
            expect(page.get_by_text('Последний вход',exact=True)).to_be_visible()
            expect(page.get_by_text('Кухня Сосна',exact=True)).to_be_visible()
            assert calls[-1]['q']==['fixture@example.invalid']
            assert not errors,errors
            print('Activity tab, period, company search and per-user history verified.',flush=True)
        finally:
            browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--live',action='store_true')
    check(parser.parse_args().live)
