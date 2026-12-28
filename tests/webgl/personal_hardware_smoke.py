"""Exercise private catalogue with isolated, intercepted requests only."""
from pathlib import Path
from urllib.parse import urlparse
import sys, json, os
from fastapi import FastAPI
from fastapi.testclient import TestClient
from playwright.sync_api import sync_playwright,expect
import base64

sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
from backend.v2.cabinet_ui import router,CSP
service=FastAPI()
service.include_router(router())
files=TestClient(service)
origin='https://mf.test'
errors=[]
def route(r):
    path=urlparse(r.request.url).path
    if not r.request.url.startswith(origin+'/') or r.request.method!='GET':
        errors.append(r.request.url);r.abort();return
    if path=='/qa':
        r.fulfill(headers={'Content-Security-Policy':CSP,'Content-Type':'text/html;charset=UTF-8'},
         body='<html><head><link rel="stylesheet" href="/account/planner/production.css"></head><body><div id="mf-production"></div><script src="/entry.mjs" type="module"></script></body></html>');return
    if path=='/entry.mjs':
        r.fulfill(content_type='application/javascript',body="""
          import {productionPage} from '/account/planner/production-ui.mjs';
          import {hardwareFitting} from '/account/planner/personal-hardware-ui.mjs';
          import {personalCatalogue} from '/account/planner/personal-hardware.mjs';
          let owner='qa-owner';
          const root=document.getElementById('mf-production');
          const account=()=>owner;
          window.edit=async who=>{owner=who;root.replaceChildren();await productionPage(root,()=>{throw Error('Unexpected API')},'personal',account);};
          window.fit=async()=>{root.replaceChildren();await hardwareFitting(root,account,{width:800,height:900,depth:520});};
          window.list=async()=>personalCatalogue(account).list();
          window.testStale=async()=>{const store=personalCatalogue(account);const [row]=await store.list();
           await store.save(row.card,row);
           try{await store.save(row.card,row);return false;}catch(e){return /другой вкладке/.test(e.message);}};
          await window.edit(owner);
        """);return
    response=files.get(path)
    if response.status_code!=200:errors.append((path,response.status_code))
    r.fulfill(status=response.status_code,headers=dict(response.headers),body=response.content)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('MF_QA_CHROME') or None)
    ctx=browser.new_context(service_workers='block',viewport={'width':1400,'height':1000})
    ctx.route('**/*',route)
    page=ctx.new_page()
    page.set_default_timeout(60000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
    page.goto(origin+'/qa')
    def field(name):return page.get_by_label(name,exact=True)
    def btn(name):return page.get_by_role('button',name=name,exact=True)
    for name,value in [('Название','Обувница QA'),('Производитель','Тест'),('Артикул','QA-190'),('Ширина модели','250'),('Высота модели','200'),('Глубина модели','400'),('Стоимость за штуку','12.50'),('Свободное место спереди, мм','300'),('Источник фотографии · ссылка поставщика или название мастерской','Тестовое изображение')]:
        field(name).fill(value)
    field('Категория').select_option('shoes')
    field('Правило').select_option('perWidth')
    field('Шаг, мм').fill('400')
    png=page.evaluate("()=>document.createElement('canvas').toDataURL('image/png').split(',')[1]")
    field('Фотография').set_input_files({'name':'test.png','mimeType':'image/png','buffer':base64.b64decode(png)})
    expect(page.locator('canvas')).to_have_count(1)
    field('Фрагмент или модель БАЗИС').set_input_files({'name':'sample.fr3d','mimeType':'application/octet-stream','buffer':b'QA inert placeholder'})
    expect(page.get_by_text('sample.fr3d',exact=True)).to_be_visible()
    btn('Сохранить карточку').click()
    expect(page.get_by_role('status')).to_contain_text('Карточка сохранена')
    print('PASS save with attachments',flush=True)
    page.reload()
    expect(page.get_by_text('sample.fr3d',exact=True)).to_be_visible()
    assert page.evaluate('testStale()')
    with page.expect_download() as downloaded:
        btn('Скачать весь каталог').click()
    content=downloaded.value.path().read_bytes()
    archived=json.loads(content)
    assert 'qa-owner' not in str(archived)
    assert archived['items'][0]['article']=='QA-190'
    page.evaluate("edit('qa-other')")
    assert page.evaluate('list()')==[]
    page.on('dialog',lambda d:d.accept())
    page.locator('input[accept=".json"]').set_input_files({'name':'backup.json','mimeType':'application/json','buffer':content})
    expect(page.get_by_role('status')).to_contain_text('Добавлено 1')
    page.locator('input[accept=".json"]').set_input_files({'name':'backup.json','mimeType':'application/json','buffer':content})
    expect(page.get_by_role('status')).to_contain_text('оставлено без изменения 1')
    print('PASS scope, conflict, backup, import and duplicate suppression',flush=True)
    btn('В архив').click()
    expect(page.get_by_role('status')).to_contain_text('Карточка в архиве')
    btn('Вернуть из архива').click()
    expect(page.get_by_role('status')).to_contain_text('Карточка восстановлена')
    page.evaluate('fit()')
    btn('Обувница QA · QA-190').click()
    expect(page.get_by_role('status')).to_contain_text('300')
    field('Свободно перед шкафом, мм').fill('450')
    btn('Обувница QA · QA-190').click()
    expect(field('Слева, мм')).to_have_value('0')
    btn('Отзеркалить положение').click()
    expect(field('Слева, мм')).to_have_value('550')
    btn('Копировать').click()
    expect(field('Модель на схеме').locator('option')).to_have_count(2)
    assert not errors,errors
    print('PASS archive, fit checks, copy and mirror',flush=True)
    browser.close()
