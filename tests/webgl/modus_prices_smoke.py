"""Local or published planner UI, in-memory project, estimator from the checked-out commit."""
import sys
from playwright.sync_api import expect
from wardrobe_surround_smoke import ORIGIN, ROOT, TOTAL_HEIGHT, button, exercise, field, finish, panels, reopen
from backend.v2.estimate_market import EstimateMarket
from backend.v2.three_d_api import Scene
from backend.v2.wardrobe_estimate import calculate, customer_totals, project_prices


def verify(page, projects, pid):
    if '--live' in sys.argv:
        for name in ('modus-frame-ui.mjs', 'wardrobe-estimate-ui.mjs', 'modus-handle.mjs'):
            response = page.request.get(ORIGIN + '/account/planner/' + name, max_redirects=0)
            assert response.status == 200 and response.body() == (ROOT / 'backend/v2/cabinet_assets/planner' / name).read_bytes(), name
        print('PASS published Modus and estimate assets match the tested commit', flush=True)

    def estimate(route):
        body = Scene.model_validate_json(route.request.post_data).model_dump(mode='json')
        quote = calculate(body, market=EstimateMarket('BYN', 'BYN', {}, None))
        route.fulfill(json={**quote, 'account_currency': 'BYN', 'project_prices': project_prices(customer_totals(quote))})

    page.route('**/api/v2/3d-estimates/preview', estimate)
    page.route('**/api/v2/3d-projects/*/estimates', lambda r: r.fulfill(json={'items': []}))
    page.locator('#planner-assistant').click()
    page.locator('#planner-wardrobe').click()
    form = page.locator('#planner-assistant-dialog')
    field(form, 'Ширина, мм').fill('806')
    field(form, TOTAL_HEIGHT).fill('1200')
    button(form, '2. Полки').click()
    form.locator('[data-shelf-count="1"]').click()
    button(form, '4. Фасады').click()
    field(form, 'Исполнение фасада').select_option('pair')
    field(form, 'Выбранный фасад').select_option('door-left')
    field(form, 'Тип фасада').select_option('Modus')
    expect(form.locator('[data-modus-frame]')).to_have_value('MZ 01')
    form.locator('[data-modus-handle]').select_option('MZR 02')
    expect(form).to_contain_text('MZS 01 · 362 мм, MZS 02 · 282 мм')
    finish(page, form)
    saved = panels(projects, pid)[1]['front']['hinges']['door-left']['modusHandle']
    assert saved['style'] == 'MZR 02' and len(saved['divs']) == 1
    print('PASS one selected MZR 02 with one MZS divider on a 400 mm leaf', flush=True)

    page.locator('#estimate-open').click()
    result = page.locator('#estimate-result')
    for group in ('Фурнитура', 'Работы'):
        result.locator('summary').filter(has_text=group).click()

    def line(name):
        return result.locator('.estimate-row').filter(has_text=name)

    for title, total in [('Ручка Modus MZR 02','6,74'), ('Разделитель Modus MZS 01','3,71'),
                         ('Накладка Modus MZS 02','0,88'), ('Крепление разделителя Modus','3,50'),
                         ('Присадка MZS','13,33')]:
        row = line(title)
        expect(row).to_contain_text('Цена ориентировочная')
        expect(row.locator('b')).to_have_text(total+' BYN')
        expect(row.locator('a').filter(has_text='Источник оценки')).to_have_count(1)
        if title!='Присадка MZS':
            expect(row.locator('a[href^="https://modusline.by/catalog/"]')).to_have_text('Модус Алюминий')
            expect(row.locator('a[href^="https://aks.by/"]')).to_contain_text('Источник оценки')
    expect(result.locator('a[href="https://modusline.by/partners.html"]')).to_have_count(1)
    expect(result.locator('a[href*=".ru/"]')).to_have_count(0)
    print('PASS local SKU links, separate price references and dealer directory',flush=True)
    print('PASS five estimated lines total 28.16 BYN including machining', flush=True)
    work = line('Присадка MZS')
    work.locator('.estimate-edit-price').click()
    expect(page.locator('#estimate-material-price-title')).to_have_text('Стоимость обработки')
    page.locator('#estimate-material-amount').fill('12,50')
    page.locator('#estimate-material-price-form [value="project"]').click()
    expect(work).to_contain_text('Цена для этой сметы', timeout=15000)
    expect(work.locator('b')).to_have_text('12,50 BYN')
    expect(work).not_to_contain_text('ориентировочная')
    handle = line('Ручка Modus MZR 02')
    handle.locator('.estimate-edit-price').click()
    expect(page.locator('#estimate-material-price-title')).to_have_text('Цена фурнитуры')
    page.locator('#estimate-material-amount').fill('9,85')
    page.locator('#estimate-material-price-form [value="project"]').click()
    expect(handle).to_contain_text('Цена для этой сметы', timeout=15000)
    expect(handle.locator('b')).to_have_text('9,85 BYN')
    expect(handle.locator('a[href^="https://modusline.by/"][href$="ruchka-dlya-razdelitelnogo-profilya-1.html"]')).to_have_text('Модус Алюминий')
    expect(handle.locator('a[href^="https://aks.by/"]')).to_have_count(0)
    expect(handle).not_to_contain_text('ориентировочная')
    print('PASS project price replaces the analogue and keeps the original MZR 02 order link', flush=True)
    page.locator('#estimate-close').click()
    page.evaluate('() => MF_PLANNER.bridge.save()')
    key = 'hardware:pcs:Обработка MZS'
    assert float(projects.projects[pid]['scene']['materialPriceOverrides'][key]['amount']) == 12.5

    form = reopen(page, pid)
    button(form, '4. Фасады').click()
    field(form, 'Выбранный фасад').select_option('door-left')
    expect(form.locator('[data-modus-handle]')).to_have_value('MZR 02')
    form.locator('[data-modus-handle]').select_option('MZR 01')
    field(form, 'Разделители, шт.').select_option('2')
    expect(form).to_contain_text('MZS 01 · 724 мм, MZS 02 · 644 мм')
    finish(page, form, update=True)
    scene = Scene.model_validate(projects.projects[pid]['scene']).model_dump(mode='json')
    quote = calculate(scene, market=EstimateMarket('BYN','BYN',{},None))
    hardware = {r['article']: r for r in quote['groups']['hardware']['rows']}
    work, = [r for r in quote['groups']['work']['rows'] if r['key']=='modus-divider']
    assert work['qty']==2 and work['base']==25 and 'reference' not in work
    assert hardware['MZS']['qty']==4 and hardware['MZR 01']['base']==4.09 and 'MZR 02' not in hardware
    assert hardware['MZS 01']['qty']==.724 and hardware['MZS 02']['qty']==.644
    print('PASS saved and reopened price override, edited MZR 01, 2 dividers, 4 fixings, machining 25.00 BYN', flush=True)


if __name__ == '__main__':
    exercise('--live' in sys.argv, verify)
    print('PASS browser without runtime or console errors', flush=True)
