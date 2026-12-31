"""Install different handles on two doors, save, reopen, edit and export both."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import expect

from wardrobe_niche_smoke import exercise
from tests.webgl.navigation import click_bazis_export
from wardrobe_surround_smoke import button, field, finish, panels, reopen


def choose(form, article):
    card = form.locator(f'[data-pull-article="{article}"]')
    expect(card.locator('img')).to_have_attribute('src', f'/account/planner/door-photos/aks-{article}.webp')
    expect(card.locator('figcaption')).to_contain_text('AKS ' + article)
    card.click()
    expect(card).to_have_attribute('aria-pressed', 'true')
    assert card.locator('img').evaluate('async i => { await i.decode(); return i.naturalWidth > 0; }')


def installed(page, view, door, article, degrees):
    page.wait_for_function("""([view, door, article, degrees]) => {
        const app = window.MF_PLANNER;
        const cabinet = view === 'preview' ? app.assistant.livePreview : app.scene;
        if (view === 'preview' && cabinet.root.hidden) return false;
        const item = cabinet.adapter.items.find(it => it.item_id.endsWith(':' + door));
        const group = cabinet.entries.get(item?.item_id)?.group;
        const pull = group?.children.find(mesh => mesh.isMesh && mesh.userData.frontAccessory && mesh.userData.article === article);
        return Boolean(pull?.visible && group.visible && Math.abs(pull.rotation.z * 180 / Math.PI - degrees) < 0.01);
    }""", arg=[view, door, article, degrees])


def pulls(page, projects, project_id):
    page.locator('#planner-assistant').click()
    page.locator('#planner-wardrobe').click()
    form = page.locator('#planner-assistant-dialog')
    # The catalogue loads the 3 mm back separately when the form opens.
    back = page.wait_for_function('() => MF_PLANNER.assistant.materials.back?.variant_id').json_value()
    field(form, 'Ширина, мм').fill('1000')
    button(form, '3. Фасады').click()
    pages = form.get_by_role('navigation',name='Подразделы фасадов')
    expect(pages.get_by_role('button')).to_have_text(['Схема','Размеры','Тип фасада','Петли и открывание','Ручки'])
    expect(button(form,'К материалам')).to_be_visible()
    field(form, 'Исполнение фасада').select_option('pair')
    expect(form.locator('[data-front-seam]')).to_be_visible()
    expect(form.locator('[data-door-picker]')).to_have_count(0)
    button(form,'Далее · Размеры').click()
    expect(form.locator('.wardrobe-widths')).to_be_visible()
    expect(form.locator('[data-door-frame]')).to_have_count(0)
    button(form,'Далее · Тип фасада').click()
    field(form,'Выбранный фасад').select_option('door-left')
    button(form,'Текстура горизонтально').click()
    expect(button(form,'Текстура горизонтально')).to_have_attribute('aria-pressed','true')
    button(form,'Далее · Петли и открывание').click()
    expect(field(form,'Способ открывания')).to_be_visible()
    expect(form.locator('.pull-groups')).to_have_count(0)
    button(form,'Далее · Ручки').click()
    expect(field(form,'Выбранный фасад')).to_have_value('door-left')
    button(form,'Назад').click()
    expect(pages.locator('[aria-pressed=true]')).to_have_text('Петли и открывание')
    button(pages,'Ручки').click()
    group = form.locator('[data-pull-group="doors"]')
    group.locator(':scope > summary').click()
    brand = field(group, 'Производитель ручки')
    brand.select_option('Modus')
    area = group.locator('.mf-section-picker')
    area.locator('[data-modus-section="RP 02"]').click()
    button(area, '200').click()
    button(area, 'Латунь A21').click()
    expect(field(group, 'Модель ручки')).to_have_value('RP 02 × 200 A21')
    button(area, 'В сборе').click()
    expect(area.locator('[aria-pressed=true].mp-tile .mp-board')).to_have_count(1)
    button(area, 'Увеличить').click()
    zoom = page.locator('.mf-section-zoom')
    expect(zoom).to_contain_text('RP 02')
    assert zoom.locator('img').evaluate('async e => {await e.decode();return e.naturalWidth>0}')
    button(zoom, 'Закрыть').click()
    field(group, 'Модель ручки').select_option('TW 06 A26')
    expect(area.locator('[data-modus-section="TW 06"]')).to_have_attribute('aria-pressed', 'true')
    brand.select_option('AKS')
    expect(area).to_have_count(0)
    assert page.evaluate('() => MF_PLANNER.assistant.materials.back?.variant_id') == back
    group.locator(':scope > summary').click()
    picker = field(form, 'Выбранный фасад')
    picker.select_option('door-left')
    button(form, 'Рейлинговые ручки AKS').click()
    field(form, 'Межосевое расстояние').select_option('320')
    choose(form, '89080')
    expect(button(form, 'Модель БАЗИС')).to_have_count(0)
    expect(button(form, 'Фото АКС')).to_have_count(0)
    expect(form.locator('.wardrobe-live canvas')).to_be_visible()
    installed(page, 'preview', 'door-left', '89080', 90)
    button(form, 'Горизонтально').click()
    expect(button(form, 'Горизонтально')).to_have_attribute('aria-pressed', 'true')
    installed(page, 'preview', 'door-left', '89080', 0)
    picker.select_option('door-right')
    button(form, 'Скобы').click()
    field(form, 'Серия скобы').select_option('ps15')
    choose(form, '52188')
    expect(button(form, 'Вертикально')).to_have_attribute('aria-pressed', 'true')
    installed(page, 'preview', 'door-right', '52188', 90)
    finish(page, form)
    installed(page, 'scene', 'door-left', '89080', 0)
    installed(page, 'scene', 'door-right', '52188', 90)
    group, spec, boards = panels(projects, project_id)
    assert boards['door-left']['blank_grain']['axis']=='width'
    assert not boards['door-right'].get('blank_grain')
    assert {k:v['article'] for k,v in spec['front']['handles'].items()} == {'door-left':'89080', 'door-right':'52188'}
    form = reopen(page, project_id)
    button(form, '3. Фасады').click()
    button(form,'Тип фасада').click()
    field(form, 'Выбранный фасад').select_option('door-left')
    expect(button(form,'Текстура горизонтально')).to_have_attribute('aria-pressed','true')
    button(form,'Ручки').click()
    expect(form.locator('[data-pull-article="89080"]')).to_have_attribute('aria-pressed', 'true')
    expect(button(form, 'Горизонтально')).to_have_attribute('aria-pressed', 'true')
    button(form, 'Вертикально').click()
    finish(page, form, update=True)
    installed(page, 'scene', 'door-left', '89080', 90)
    edited_group, spec, _ = panels(projects, project_id)
    assert edited_group == group
    assert spec['front']['leafGrain']=={'door-left':'width'}
    assert spec['front']['handles']['door-right']['article'] == '52188'
    with page.expect_download() as event:
        click_bazis_export(page)
    payload = json.loads(Path(event.value.path()).read_text())
    # Explicit grain requires the native panel orientation feature in 9.9.101.
    assert payload['minimum_importer'] == '9.9.101'
    oriented = [row for row in payload['items'] if row.get('blank',{}).get('grain_axis')]
    assert [(row['blank_item_id'].rsplit(':',1)[-1],row['blank']['grain_axis']) for row in oriented]==[('door-left','width')]
    rows = [row for row in payload['items'] if row.get('wardrobe_catalogue_pull')]
    assert {(r['article'], r['handle_roll_deg'], r['host_blank_id'].rsplit(':',1)[-1]) for r in rows} == {
        ('89080', 90, 'door-left'), ('52188', 90, 'door-right')}
    print('PASS supplier photographs select mounted handles on both doors, with independent rotations, persistent project and native export', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--live', action='store_true')
    exercise(parser.parse_args().live, pulls)
