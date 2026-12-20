"""Exercise MS 161 against the local, in-memory constructor API."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path.cwd()))

from playwright.sync_api import expect
import wardrobe_library_smoke as q
from backend.v2.constructor_document import check_coupe_access

def scenario(page, projects, pid):
    q.mock_library(page)
    page.set_default_timeout(12000)
    page.set_viewport_size(dict(width=1512, height=920))
    page.on('pageerror', lambda error: print('JS error', error, flush=True))
    form=page.locator('#planner-assistant-dialog')
    key=str(q.uuid4())
    projects.projects[key]=dict(q.deepcopy(projects.projects[pid]),project_id=key)
    projects.projects[key]['scene']['room']['setup_complete']=False
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',key)
    room=page.locator('#room-setup')
    page.locator('#room-setup-close').click()
    page.locator('#planner-assistant').click()
    page.locator('#planner-coupe').click()
    q.button(form,'Выбрать готовое наполнение').click()
    q.button(form,'Шкаф для двоих').click()
    panel=form.locator('.coupe-access')
    expect(panel).to_contain_text('293 мм')
    q.button(panel,'Предложить исправление').click()
    expect(panel).to_contain_text('Поменять наполнение')
    expect(panel).not_to_contain_text('С обеих сторон')
    q.button(form,'4. Фасады').click()
    form.locator('[data-coupe-edit]').click()
    dialog=page.locator('#ms161')
    for sku in ('120','128','161'):
        dialog.locator('.ms-picker summary').click()
        expect(dialog.locator('[data-profile]')).to_have_count(15)
        dialog.locator(f'[data-profile="{sku}"]').click()
        expect(dialog.locator('.ms-picker summary')).to_contain_text('MS '+sku+' ·')
        if sku=='120':
            expect(dialog.locator('.ms-info')).to_contain_text('поперечины 845 мм')
        if sku=='128':
            expect(dialog.locator('[name=kind]').first).to_have_value('board')
            expect(dialog.locator('[name=finish]')).to_have_value('A00')
            expect(dialog.locator('.ms-info')).to_contain_text('880 ×')
    dialog.locator('[name=finish]').select_option('A25')
    expect(dialog.locator('[name=kind]').first).to_have_value('wood')
    page.locator('#ms161 [data-count="3"]').click()
    page.locator('#ms161 [data-action="save"]').click()
    expect(panel).to_contain_text('1,17 мм')
    q.button(panel,'Проверить в 3D').click()
    expect(form.locator('.wardrobe-live')).to_contain_text('Препятствие')
    q.button(panel,'Предложить исправление').click()
    choices=panel.get_by_label('Вариант исправления')
    choices.select_option(label='С обеих сторон · 50 мм в торец')
    expect(panel).to_contain_text('473 мм')
    q.button(panel,'Применить').click()
    expect(panel).to_have_attribute('data-result','ok')
    q.button(panel,'Проверить в 3D').click()
    expect(form.locator('.wardrobe-live')).to_contain_text('Ход в просмотре 450 мм')
    q.button(form,'4. Фасады').click()
    form.get_by_text('Ограничители хода дверей',exact=True).click()
    travel=form.get_by_label('Дверь 2 влево')
    travel.fill('0')
    travel.press('Tab')
    q.button(form,'5. Материалы').click()
    q.button(form.locator('.assistant-footer'),'Перейти к созданию помещения').click()
    for x,t in [('width','4400'),('depth','3400'),('height','2750')]:
        page.locator('#room-setup-'+x).fill(t)
    page.locator('#room-setup-apply').click()
    expect(room).not_to_be_visible()
    q.button(form,'Проверить по размерам').click()
    q.button(form,'Добавить в проект').click()
    if form.is_visible():
        print('Assistant',form.inner_text()[-500:],flush=True)
    expect(form).not_to_be_visible()
    page.evaluate('() => MF_PLANNER.bridge.save()')
    scene=projects.projects[key]['scene']
    q.Scene.model_validate(scene)
    check_coupe_access(scene)
    spec=scene['items'][0]['assistant_carcass']['spec']
    assert spec['drawerBanks'][1]['coupeLeft']==spec['drawerBanks'][1]['coupeRight']==50
    assert spec['coupeMS161']['travel'][1][0]==0
    assert len([p for p in scene['items'] if '-spacer-' in p['item_id']])==6
    group=scene['items'][0]['assistant_carcass']['group_id']
    page.reload(wait_until='domcontentloaded')
    page.locator('#planner-assistant').wait_for(state='attached',timeout=45000)
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',key)
    page.evaluate('id=>{const a=MF_PLANNER;a.adapter.select(id+":left");a.assistant.open("update")}',group)
    expect(panel).to_contain_text('50 / 50 мм')
    q.button(panel,'Проставки').click()
    expect(panel).to_contain_text('AKS 5×30, арт. 12867')
    panel.get_by_label('Слева',exact=True).select_option('18')
    expect(panel).to_contain_text('505 мм')
    q.button(panel,'Применить').click()
    expect(panel).to_contain_text('18 / 50 мм')
    q.button(form,'5. Материалы').click()
    q.button(form,'Проверить по размерам').click()
    q.button(form,'Применить изменения').click()
    expect(form).not_to_be_visible()
    page.evaluate('() => MF_PLANNER.bridge.save()')
    second=projects.projects[key]['scene']
    q.Scene.model_validate(second)
    check_coupe_access(second)
    assert len([p for p in second['items'] if '-spacer-' in p['item_id']])==4
    spec2=second['items'][0]['assistant_carcass']['spec']
    assert spec2['coupeMS161']==spec['coupeMS161']
    assert spec2['drawerBanks'][1]['coupeLeft']==18
    assert spec2['drawerBanks'][1]['coupeRight']==50
    print('PASS MS 161 preview, 50 mm spacer, limits, room, saved scene and production check')

if __name__=='__main__':
    q.qa.exercise(False,scenario)
