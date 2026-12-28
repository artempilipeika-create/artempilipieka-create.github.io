"""Reuse wardrobe designs across synthetic rooms. No project/library writes to a real account."""
import argparse
import json
import os
from copy import deepcopy
from urllib.parse import parse_qs, urlparse
from uuid import uuid4

import wardrobe_niche_smoke as qa
from wardrobe_surround_smoke import button, field, finish
from playwright.sync_api import expect
from pydantic import TypeAdapter

from backend.v2.three_d_api import Scene
from backend.v2.wardrobe_library import Template
from tests.webgl.navigation import click_bazis_export


def mock_library(page):
    rows = {}
    validator = TypeAdapter(Template)

    def library(route):
        req = route.request
        url = urlparse(req.url)
        query = parse_qs(url.query, keep_blank_values=True)
        if req.method == 'GET':
            data = [v for v in rows.values() if v['kind'] == query['kind'][0] and query['q'][0] in v['name']]
            route.fulfill(json={'items': data, 'more': False})
            return
        key = str(uuid4()) if req.method == 'POST' else url.path.split('/')[-1]
        if req.method != 'POST':
            assert int(query['version'][0]) == rows[key]['version']
        if req.method == 'DELETE':
            del rows[key]
            route.fulfill(json={'id': key})
            return
        item = validator.validate_json(req.post_data).model_dump(mode='json', exclude_unset=True)
        rows[key] = dict(item, id=key, version=rows.get(key, {}).get('version', 0) + 1)
        route.fulfill(json={'id': key, 'version': rows[key]['version']})

    page.route('**/api/v2/wardrobe-library**', library)
    return rows


def room_actions(page, projects, pid):
    """Continue a design with and without the measurement dialog already open."""
    rows = mock_library(page)
    form = page.locator('#planner-assistant-dialog')
    footer = form.locator('.assistant-footer')
    save = button(footer, 'Сохранить изделие')
    measure = button(footer, 'Перейти к созданию помещения')
    room = page.locator('#room-setup')
    popup = page.locator('#wardrobe-library')
    for coupe in (False, True):
        key = str(uuid4())
        projects.projects[key] = dict(deepcopy(projects.projects[pid]), project_id=key)
        projects.projects[key]['scene']['room']['setup_complete'] = False
        page.evaluate('id=>MF_PLANNER.bridge.open(id)', key)
        expect(room).to_be_visible()
        if coupe:
            room.locator('#room-setup-close').click()
            page.locator('#planner-assistant').click()
            page.locator('#planner-coupe').click()
        else:
            room.locator('#room-setup-width').fill('4960')
            button(room, 'Создать шкаф без помещения').click()
        expect(save).not_to_be_visible()
        width = 1860 if coupe else 920
        field(form, 'Ширина, мм').fill(str(width))
        button(form, '2. Полки' if coupe else '2. Наполнение').click()
        cell = form.locator('.wardrobe-figure .niche-target[data-section="0"][data-niche="0"]').first
        cell.focus()
        cell.press('Enter')
        field(form, 'Добавить полок в нишу').select_option('2')
        button(form, 'Добавить полки').click()
        if coupe:
            button(form, '4. Фасады').click()
            form.locator('[data-coupe-edit]').click()
            doors = page.locator('#ms161')
            doors.locator('[data-count="3"]').click()
            doors.locator('[name=finish]').select_option('A19')
            doors.locator('[data-action=save]').click()
        button(form, '5. Материалы' if coupe else '4. Материалы').click()
        expect(save).to_be_visible()
        expect(measure).to_be_visible()
        expect(button(footer, 'Проверить по размерам')).not_to_be_visible()
        save.click()
        popup.locator('input').fill('QA '+str(width))
        button(popup, 'Сохранить').click()
        expect(popup).to_be_hidden()
        assert len(rows) == 1 + int(coupe)
        assert not projects.projects[key]['scene']['items']
        measure.click()
        length = room.locator('#room-setup-width')
        expect(length).to_be_focused()
        if not coupe:
            expect(length).to_have_value('4960')
        room.locator('#room-setup-close').click()
        expect(measure).to_be_focused()
        measure.click()
        length.fill('900')
        room.locator('#room-setup-depth').fill('3500')
        room.locator('#room-setup-height').fill('2750')
        room.locator('#room-setup-apply').click()
        expect(room.locator('#room-setup-error')).to_be_visible()
        length.fill('4960')
        room.locator('#room-setup-apply').click()
        expect(room).not_to_be_visible()
        expect(measure).not_to_be_visible()
        expect(save).to_be_visible()
        check = button(footer, 'Проверить по размерам')
        expect(check).to_be_focused()
        check.click()
        button(footer, 'Добавить в проект').click()
        expect(form).not_to_be_visible()
        page.evaluate('() => MF_PLANNER.bridge.save()')
        data = projects.projects[key]['scene']
        Scene.model_validate(data)
        assert data['room']['width'] == 4960 and data['room']['setup_complete']
        spec = data['items'][0]['assistant_carcass']['spec']
        assert spec['width'] == width and spec['sectionShelves'][0] == 2
        if coupe:
            assert spec['coupeMS161']['finish'] == 'A19' and len(spec['coupeMS161']['leaves']) == 3
        assert len(rows) == 1 + int(coupe)
        print('PASS wardrobe footer / room / return', width, flush=True)


def scenario(page, projects, pid):
    rows = mock_library(page)
    page.set_default_timeout(45000)
    page.set_default_navigation_timeout(90000)
    popup = page.locator('#wardrobe-library')
    form = page.locator('#planner-assistant-dialog')
    assistant = page.locator('#planner-assistant')
    default = deepcopy(projects.projects[pid])

    def new():
        assistant.click()
        page.locator('#planner-wardrobe').click()

    def gallery():
        assistant.click()
        page.locator('.ward-library-picker').click()
        expect(popup.locator('article')).to_have_count(1)

    def save(label, name):
        button(form, label).click()
        popup.locator('input').fill(name)
        button(popup, 'Сохранить').click()
        expect(popup).to_be_hidden()

    def reopen(key):
        page.reload(wait_until='domcontentloaded')
        assistant.wait_for(state='attached')
        page.evaluate('id=>MF_PLANNER.bridge.open(id)', key)

    def validate(key):
        page.evaluate('()=>MF_PLANNER.bridge.save()')
        data = projects.projects[key]['scene']
        Scene.model_validate(data)
        return {p['assistant_carcass']['group_id']: p['assistant_carcass']['spec'] for p in data['items']}

    try:
        # Design before measuring the room. Our library should not write a project.
        empty = str(uuid4())
        projects.projects[empty] = dict(deepcopy(default), project_id=empty)
        projects.projects[empty]['scene']['room']['setup_complete'] = False
        page.evaluate('id=>MF_PLANNER.bridge.open(id)', empty)
        page.locator('#room-setup .wl-intro').get_by_text('Создать шкаф без помещения').click()
        field(form, 'Ширина, мм').fill('1850')
        button(form, 'Выбрать готовое наполнение').click()
        button(form, 'Шкаф для двоих').click()
        button(form, 'Секция 2').click()
        save('Сохранить наполнение секции', 'Три шуфляды')
        save('Сохранить шкаф', 'Спальня с наполнением')
        assert len(rows) == 2
        assert not projects.projects[empty]['scene']['items']
        button(form, 'Закрыть').click()
        print('Saved a wardrobe and a separate bank before room setup')
        drag_id = str(uuid4())
        projects.projects[drag_id] = dict(deepcopy(default), project_id=drag_id)
        page.evaluate('id=>MF_PLANNER.bridge.open(id)', drag_id)
        page.evaluate("()=>MF_PLANNER.setView('top')")
        gallery()
        if os.getenv('MF_LIB_SCREEN'):
            page.screenshot(path=os.getenv('MF_LIB_SCREEN'))
        canvas = page.evaluate_handle('()=>MF_PLANNER.scene.canvas').as_element()
        assert canvas
        canvas.evaluate("e=>e.setAttribute('data-library-qa', 'canvas')")
        popup.locator('article').drag_to(page.locator('[data-library-qa=canvas]'))
        expect(popup.locator(':scope > [role=status]')).to_contain_text('Добавлена копия')
        button(popup, 'Закрыть').click()
        assert len(validate(drag_id)) == 1
        print('Dragged the wardrobe into a room')
        page.evaluate('id=>MF_PLANNER.bridge.open(id)', pid)
        gallery()
        button(popup, 'Поставить').click()
        expect(popup.locator(':scope > [role=status]')).to_contain_text('Добавлена копия')
        button(popup, 'Закрыть').click()
        original = validate(pid)
        assert len(original) == 1
        original_id, spec = next(iter(original.items()))
        assert spec['width'] == 1850 and len(spec['rods']) == 3
        assert len(spec['drawerBanks'][1]['faces']) == 3
        reopen(pid)
        page.evaluate('id=>{const a=MF_PLANNER;a.adapter.select(id+":left");a.assistant.open("update")}', original_id)
        field(form, 'Ширина, мм').fill('1920')
        finish(page, form, True)
        assert validate(pid)[original_id]['width'] == 1920
        print('Inserted, saved, reopened and resized the placed wardrobe')
        next_id = str(uuid4())
        projects.projects[next_id] = dict(deepcopy(default), project_id=next_id)
        page.evaluate('id=>MF_PLANNER.bridge.open(id)', next_id)
        new()
        field(form, 'Ширина, мм').fill('800')
        button(form, '2. Наполнение').click()
        button(form, 'Мои наполнения').click()
        button(popup, 'Применить к секции 1').click()
        expect(popup).to_be_hidden()
        button(form, 'Мои наполнения').click()
        button(popup, 'Применить к секции 1').click()
        button(popup, 'Отмена').click()
        button(popup, 'Закрыть').click()
        finish(page, form)
        target = validate(next_id)
        assert len(target) == 1
        bank = next(iter(target.values()))['drawerBanks'][0]
        assert len(bank['faces']) == 3
        gallery()
        button(popup, 'Открыть копию').click()
        expect(field(form, 'Ширина, мм')).to_have_value('1850')
        field(form, 'Ширина, мм').fill('1900')
        button(form, 'Сохранить шкаф').click()
        button(popup, 'Обновить образец').click()
        button(popup, 'Обновить').click()
        expect(popup).to_be_hidden()
        finish(page, form)
        copies = validate(next_id)
        assert len(copies) == 2 and sorted(x['width'] for x in copies.values()) == [800, 1900]
        assert original_id not in copies
        assert next(x for x in copies.values() if x['width']==1900)['rods'][0]['id'] != spec['rods'][0]['id']
        assert projects.projects[pid]['scene']['items'][0]['assistant_carcass']['spec']['width'] == 1920
        print('Section copied into another project, cancel, independent edit and library revision passed')
        with page.expect_download(timeout=30000) as event:
            click_bazis_export(page)
        exported = json.loads(event.value.path().read_text(encoding='utf-8-sig'))['items']
        assert len({p['rod_id'] for p in exported if p.get('rod_id')}) == 3
        assert any(p.get('host_blank_id') for p in exported)
        print('BAZIS export with three rods and fixings', len(exported), 'items')
        gallery()
        button(popup, 'Удалить').click()
        button(popup, 'Удалить образец').click()
        expect(popup.locator('article')).to_have_count(0)
        button(popup, 'Закрыть').click()
        reopen(next_id)
        assert validate(next_id) == copies and len(rows) == 1
        print('Deleted the template, both project copies remain editable')
    except Exception:
        if os.getenv('MF_LIB_SCREEN'):
            page.screenshot(path=os.getenv('MF_LIB_SCREEN') + '.error.png')
        if popup.is_visible():
            print('Library', popup.inner_text()[:700])
        if form.is_visible():
            print('Form', form.inner_text()[-700:])
        raise


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--live', action='store_true')
    args = parser.parse_args()
    if args.live:
        qa.ORIGIN = 'https://www.martinforest.by'
    qa.exercise(args.live, room_actions)
    qa.exercise(args.live, scenario)
    print('PASS wardrobe library', 'published assets' if args.live else 'local assets')
