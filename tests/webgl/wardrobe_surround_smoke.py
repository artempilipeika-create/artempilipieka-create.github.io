"""Save, reopen, edit and export wardrobes and restore an older manager form.

Run with Playwright Chromium and the backend dependencies installed. Add --live
to check the published assets; both modes intercept project writes in memory.
"""
import argparse
import json
import re
from copy import deepcopy
from pathlib import Path
from uuid import uuid4

from playwright.sync_api import expect

from wardrobe_niche_smoke import ORIGIN, ROOT, exercise
from tests.webgl.navigation import click_bazis_export


def field(container, name):
    return container.get_by_label(name, exact=True)


def button(container, name):
    return container.get_by_role('button', name=name, exact=True)


def finish(page, form, update=False):
    form.locator('.assistant-steps button', has_text='Материалы').click()
    button(form, 'Проверить по размерам').click()
    action = button(form, 'Применить изменения' if update else 'Добавить в проект')
    if not action.is_visible():
        raise AssertionError(form.locator(':scope > [role="status"]').inner_text())
    action.click()
    expect(form).not_to_be_visible()
    page.evaluate('() => MF_PLANNER.bridge.save()')


def reopen(page, project_id):
    # A new document discards in-memory form and model state.
    page.reload(wait_until='domcontentloaded')
    page.locator('#planner-assistant').wait_for(state='attached')
    page.evaluate('id => MF_PLANNER.bridge.open(id)', project_id)
    page.locator('#planner-assistant').click()
    page.locator('#planner-wardrobe').click()
    form = page.locator('#planner-assistant-dialog')
    field(form, 'Действие со шкафом').select_option('update')
    return form


def panels(projects, project_id):
    boards = projects.projects[project_id]['scene']['items']
    groups = {b['assistant_carcass']['group_id'] for b in boards}
    assert len(groups) == 1, groups
    by_key = {b['item_id'].rsplit(':', 1)[1]: b for b in boards}
    assert len(by_key) == len(boards)
    return groups.pop(), boards[0]['assistant_carcass']['spec'], by_key


def front(board):
    return board['z'] + board['depth'] / 2


def verify_assembly(parts, upper_height, projection, end_side, doors, divider):
    roof = parts['top']
    upper_floor = parts['mezz-bottom']
    y = roof['elevation_mm'] + roof['height']
    assert upper_floor['height'] == parts['mezz-top']['height'] == 18
    assert upper_floor['elevation_mm'] == y
    assert parts['mezz-top']['elevation_mm'] + 18 == y + upper_height
    assert parts['mezz-left']['width'] == parts['mezz-right']['width'] == 18
    assert parts['mezz-back']['blank_axis'] == 'back' and parts['mezz-back']['blank_edge_code'] == '0000'
    assert parts['mezz-left']['height'] == parts['mezz-right']['height'] == upper_height
    assert ('mezz-divider' in parts) is divider
    assert {k for k in parts if k.startswith('mezz-door-')} == set(doors)
    for key in doors:
        door = parts[key]
        assert door['z'] - door['depth'] / 2 - front(parts['mezz-left']) == 2
        assert front(door) == front(parts['trim-cap-face'])
    assert parts['trim-cap-face']['elevation_mm'] == y + upper_height
    assert front(parts['trim-' + end_side + '-end']) - front(parts[end_side]) == projection


def check_trim(parts, side, roles, intervals):
    """Intervals are absolute bottom elevations and finished lengths, in mm."""
    for role in roles:
        keys = [f'trim-{side}-' + (f'{i + 1}-' if i else '') + role for i in range(len(intervals))]
        actual_keys = {key for key in parts if re.fullmatch(f'trim-{side}-(?:[0-9]+-)?{role}', key)}
        assert actual_keys == set(keys), (role, actual_keys, keys)
        for key, (bottom, length) in zip(keys, intervals, strict=True):
            panel = parts[key]
            assert (panel['elevation_mm'], panel['height']) == (bottom, length), (key, panel, intervals)
            assert 100 <= length <= 2780
            if role == 'return':
                sign = -1 if side == 'left' else 1
                wall = parts[side]
                assert panel['rotation'] == wall['rotation'] == 0
                assert panel['x'] - sign * panel['width'] / 2 == wall['x'] + sign * wall['width'] / 2
                face = parts[key.removesuffix('return') + 'face']
                assert front(panel) == face['z'] - face['depth'] / 2


def check_native_lengths(rows, source, expected):
    actual = sorted(row['target']['height'] for row in rows if row.get('source_file') == source)
    assert actual == sorted(expected), (source, actual, expected)


def native_export(page, trims, doors, article, lift):
    with page.expect_download() as event:
        click_bazis_export(page)
    export = json.loads(Path(event.value.path()).read_text())
    assert tuple(map(int, export['minimum_importer'].split('.'))) >= ((9, 9, 44) if trims else (9, 9, 42))
    rows = export['items']
    assert {r['source_file'] for r in rows if r.get('wardrobe_trim')} == set(trims)
    upper = [r for r in rows if r.get('cabinet_block', {}).get('module_key') == 'mezzanine']
    assert {r['cabinet_block']['module_name'] for r in upper} == {'Антресоль'}
    assert sum(r.get('blank_item_id', '').endswith(':mezz-back') for r in upper) == 1
    pushes = [r for r in upper if r.get('push_part') == 'body']
    assert {r['joined_panel_id'].rsplit(':', 1)[1] for r in pushes} == set(doors)
    assert all(r['article'] == article for r in pushes)
    hinges = [r for r in upper if r.get('door_side') and not r.get('push_part')]
    if lift:
        assert all(r['host_blank_id'].endswith(':mezz-bottom') for r in pushes)
        assert not hinges
        roof = [r for r in upper if r.get('kitchen_loft_hardware') == 'hinge']
        assert len(roof) == 2 * len(doors) and all(r['article'] == '112706' for r in roof)
        assert sum(r.get('kitchen_loft_hardware') == 'spring' for r in upper) >= len(doors)
    else:
        catalog = ROOT / 'backend/v2/cabinet_assets/planner/wardrobe-prime-hinges.json'
        closing = {hinge['article']: hinge['closing'] for hinge in json.loads(catalog.read_text())}
        assert all(closing.get(r['article']) == 'springless' for r in hinges)
    return rows


def open_surround(form):
    button(form, 'Фальшпланки и антресоль').click()
    return (form.get_by_role('group', name='Слева', exact=True),
            form.get_by_role('group', name='Справа', exact=True))


def open_upper_fronts(form):
    button(form, '3. Фасады').click()
    button(form, 'Антресоль').click()
    return form.get_by_role('group', name='Фасады антресоли', exact=True)


def picture(upper, article):
    card = upper.locator(f'button[data-push-article="{article}"]')
    expect(card).to_have_attribute('aria-pressed', 'true')
    expect(card.locator('figcaption')).to_contain_text(article)
    assert card.locator('img').evaluate('async img => {await img.decode(); return img.naturalWidth > 0;}')


TOTAL_HEIGHT = 'Общая высота шкафа от пола, мм'


def install_plinth_feet(form):
    button(form, 'Опоры').click()
    form.get_by_text('Накладные под цоколь', exact=True).click()
    field(form, 'Высота цокольных ножек, мм').select_option('100')
    form.locator('button[data-foot="86502"]').click()
    button(form, 'Цоколь').click()
    expect(form).to_contain_text('Опора 100 мм · цоколь с кромкой 97 мм')


def diagram_controls(page, form):
    drawing = form.locator('.wardrobe-figure svg[data-view="surround"]')
    original = page.viewport_size
    try:
        for width, height in [(1440, 1000), (390, 844)]:
            page.set_viewport_size({'width': width, 'height': height})
            frame = form.bounding_box()
            assert frame and frame['width'] >= width * .80 and frame['height'] >= height * .85, (width, height, frame)
            assert frame['x'] >= -1 and frame['x'] + frame['width'] <= width + 1, frame
            fields = form.locator('.assistant-fields').bounding_box()
            assert fields and fields['width'] >= width * (.37 if width > 800 else .82), (width, fields)
            before = drawing.bounding_box()
            button(form, 'Развернуть схему').click()
            restore = button(form, 'Вернуться к анкете')
            expect(restore).to_be_visible()
            assert restore.get_attribute('aria-expanded') == 'true'
            expect(field(form, TOTAL_HEIGHT)).not_to_be_visible()
            expect(button(form, '4. Материалы')).not_to_be_visible()
            after = drawing.bounding_box()
            assert before and after and after['height'] > before['height'] + 25, (width, before, after)
            restore.click()
            expect(field(form, TOTAL_HEIGHT)).to_be_visible()
            print(f'PASS {width}×{height}: dialog {frame["width"]:.0f}×{frame["height"]:.0f}, '
                  f'fields {fields["width"]:.0f}, diagram {before["width"]:.0f}×{before["height"]:.0f} → {after["width"]:.0f}×{after["height"]:.0f}')
    finally:
        page.set_viewport_size(original)


def legacy_copy(projects, source_id):
    # Pre-upgrade wardrobes stored a board height, not a total. An end post
    # could have a finished height and a bottom offset, with no dynamic datum.
    legacy_id = str(uuid4())
    project = deepcopy(projects.projects[source_id])
    project.update(project_id=legacy_id, name='QA · прежний шкаф с типоном', version=1)
    scene = project['scene']
    previous = scene['items'][0]['assistant_carcass']
    position = previous['position']
    # Removing the left filler moves the assembly centre half its width in
    # local +X. Each remaining panel keeps its original world coordinates.
    delta = previous['spec']['surround']['left']['width'] / 2
    dx, dz = {0: (delta, 0), 90: (0, delta), 180: (-delta, 0), 270: (0, -delta)}[position['rotation']]
    new_position = {**position, 'x': position['x'] + dx, 'z': position['z'] + dz}
    scene['items'] = [b for b in scene['items'] if ':trim-left-' not in b['item_id']]
    for b in scene['items']:
        b['assistant_carcass']['position'] = new_position.copy()
        spec = b['assistant_carcass']['spec']
        spec.pop('overallHeight', None)
        spec.pop('overallWidth', None)
        spec['surround'].pop('left', None)
        right = spec['surround']['right']
        right.update(heightMode='custom', height=2753, bottom=97)
        right.pop('split', None)
        right.pop('start', None)
    scene['selected_item_id'] = next(b['item_id'] for b in scene['items'] if b['item_id'].endswith(':left'))
    projects.projects[legacy_id] = project
    return legacy_id


def surround_scenarios(page, projects, first_id):
    expect(page.locator('body')).to_have_attribute('data-planner-renderer', 'webgl')
    projects.projects[first_id]['scene']['room']['height'] = 3200
    page.evaluate('id => MF_PLANNER.bridge.open(id)', first_id)
    second_id = str(uuid4())
    projects.projects[second_id] = {
        **deepcopy(projects.projects[first_id]), 'project_id': second_id, 'name': 'QA · один подъёмный фасад'}

    page.locator('#planner-assistant').click()
    page.locator('#planner-wardrobe').click()
    form = page.locator('#planner-assistant-dialog')
    field(form, 'Ширина, мм').fill('1000')
    field(form, TOTAL_HEIGHT).fill('2850')
    field(form, 'Глубина ЛДСП, мм').fill('600')
    install_plinth_feet(form)
    left, right = open_surround(form)
    expect(field(form, TOTAL_HEIGHT)).to_have_value('2850')
    field(form, 'Добавить потолочную закладную').check()
    joint = form.locator('[data-ceiling-result]')
    posts = form.locator('.wardrobe-figure [data-ceiling-side]')
    expect(posts).to_have_count(0)
    expect(joint).to_contain_text('Длина закладной 1000 мм')
    form.locator('details.case-joints > summary').click()
    marked_left = field(form, 'Видимая левая стойка')
    marked_right = field(form, 'Видимая правая стойка')
    marked_left.check()
    expect(field(form, 'Видимая боковина слева')).to_be_checked()
    expect(joint).to_contain_text('2670 + 80 = 2750 мм')
    expect(joint).to_contain_text('Длина закладной 982 мм')
    expect(posts).to_have_attribute('data-ceiling-side', 'left')
    field(left, 'Исполнение слева').select_option('filler')
    expect(joint).to_contain_text('Длина закладной 882 мм')
    expect(joint).to_contain_text('2670 + 80 = 2750 мм')
    expect(form.locator('.wardrobe-figure')).to_contain_text('Боковина слева · 2750 мм (+80 мм)')
    expect(posts).to_have_attribute('data-ceiling-side', 'left')
    field(left, 'Исполнение слева').select_option('none')
    if not marked_right.is_visible():
        form.locator('details.case-joints > summary').click()
    marked_right.check()
    expect(field(form, 'Видимая боковина справа')).to_be_checked()
    expect(marked_left).to_be_visible()
    expect(posts).to_have_count(2)
    expect(joint).to_contain_text('Длина закладной 964 мм')
    marked_left.uncheck()
    expect(field(form, 'Видимая боковина слева')).not_to_be_checked()
    field(form, 'Видимая боковина слева').check()
    expect(marked_left).to_be_checked()
    field(form, 'Видимая боковина слева').uncheck()
    expect(marked_left).not_to_be_checked()
    expect(posts).to_have_attribute('data-ceiling-side', 'right')
    field(form, TOTAL_HEIGHT).fill('2920')
    expect(joint).to_contain_text('Правая стойка не продлена')
    expect(joint).to_contain_text('полезный лист 2780')
    expect(posts).to_have_count(0)
    field(form, TOTAL_HEIGHT).fill('2850')
    marked_right.uncheck()
    field(form, 'Добавить потолочную закладную').uncheck()
    total_width = field(form, 'Общая ширина с планками, мм')
    total_width.fill('900')
    drawing = form.locator('.wardrobe-figure svg[data-view="surround"]')
    for box, name, side in ((left, 'слева', 'left'), (right, 'справа', 'right')):
        field(box, 'Исполнение ' + name).select_option('filler')
        field(box, 'Ширина лица, мм').fill('100')
        expect(total_width).to_have_value('900')
        expect(form.locator('[data-body-width]')).to_contain_text('900 − 100 = 800 мм')
        expect(drawing.locator('[data-width-dim="overall"]')).to_have_text('Общая ширина 900 мм')
        expect(drawing.locator('[data-width-dim="body"]')).to_have_text('Корпус 800 мм')
        expect(drawing.locator(f'[data-width-dim="{side}"]')).to_have_text('100 мм')
        field(box, 'Исполнение ' + name).select_option('none')
        expect(drawing.locator('[data-width-dim="body"]')).to_have_text('Корпус 900 мм')
    total_width.fill('1000')
    field(left, 'Исполнение слева').select_option('filler')
    field(right, 'Исполнение справа').select_option('filler')
    for box in (left, right):
        field(box, 'Ширина лица, мм').fill('50')
        field(box, 'Нижний край планки').select_option(label='От корпуса')
        expect(box.locator('[data-trim-result]')).to_contain_text('цоколь до стены, ещё 50 мм')
    expect(form.locator('[data-body-width]')).to_contain_text('1000 − 50 − 50 = 900 мм')
    expect(form.locator('[data-plinth="plinth"] title')).to_have_text('Цоколь 1000 × 97 мм')
    field(left, 'Ширина лица, мм').fill('100')
    field(left, 'Высота боковой детали').select_option('assembly')
    field(left, 'Нижний край планки').select_option('floor')
    field(left, 'Стык планки').select_option('auto')
    field(right, 'Исполнение справа').select_option('end')
    expect(field(right, 'Выступ от переднего торца боковины, мм')).to_have_value('20')
    field(right, 'Высота боковой детали').select_option('assembly')
    field(right, 'Нижний край планки').select_option('plinth')
    field(right, 'Стык планки').select_option('auto')
    left_cuts = left.locator('[data-trim-result="left"]')
    expect(left_cuts).to_contain_text('в раскрой 1425 + 1425 мм')
    field(left, 'Высота боковой детали').select_option('custom')
    field(left, 'Высота детали, мм').fill('2780')
    expect(left_cuts).to_contain_text('в раскрой 2780 мм')
    field(left, 'Высота детали, мм').fill('2780.5')
    expect(left_cuts).to_contain_text('в раскрой 1390,5 + 1390 мм')
    field(left, 'Высота боковой детали').select_option('assembly')
    field(form, 'Добавить отдельный модуль антресоли').check()
    field(form, 'Перегородка').select_option('yes')
    field(form, 'Высота модуля, мм').fill('500')
    field(form, 'Высота модуля, мм').press('Tab')
    expect(field(form, 'Боковины антресоли')).to_be_focused()
    field(form, 'Добавить потолочную закладную').check()
    expect(field(form, 'Высота закладной, мм')).to_have_value('80')
    field(right, 'Высота боковой детали').select_option('custom')
    expect(field(right, 'Высота детали, мм')).to_have_value('2750')
    field(right, 'Высота боковой детали').select_option('assembly')
    expect(left_cuts).to_contain_text('в раскрой 2270 + 580 мм')
    expect(right.locator('[data-trim-result="right"]')).to_contain_text('в раскрой 2750 мм')
    drawing = form.locator('.wardrobe-figure svg[data-view="surround"]')
    expect(drawing).to_contain_text('1000 мм')
    expect(drawing).to_contain_text('2850 мм')
    expect(drawing.locator('[data-filler-plan="left"]')).to_have_count(1)
    diagram_controls(page, form)
    button(form, '3. Фасады').click()
    field(form, 'Исполнение фасада').select_option('pair')
    button(form, 'Антресоль').click()
    upper = form.get_by_role('group', name='Фасады антресоли', exact=True)
    expect(field(upper, 'Количество створок')).to_have_value('2')
    expect(upper).to_contain_text('беспружинные петли')
    picture(upper, '70787')
    upper.get_by_role('button', name=re.compile('Усиленный')).click()
    field(upper, 'Монтаж типона').select_option('bored')
    field(upper, 'Цвет типона').select_option('черный')
    picture(upper, '72257')
    field(upper, 'Цвет типона').select_option('серый')
    picture(upper, '72258')
    finish(page, form)
    first_group, spec, parts = panels(projects, first_id)
    assert (spec['width'], spec['height'], spec['overallHeight'], spec['feet']['article']) == (882, 2170, 2850, '86502')
    assert spec['overallWidth'] == 1000 and parts['plinth']['width'] == 900
    assert parts['plinth']['elevation_mm'] == 0 and parts['plinth']['height'] == 97
    assert parts['bottom']['elevation_mm'] == 100
    check_trim(parts, 'left', ['face', 'return'], [(0, 2270), (2270, 580)])
    check_trim(parts, 'right', ['end'], [(100, 2750)])
    pair = ['mezz-door-left', 'mezz-door-right']
    verify_assembly(parts, 500, 20, 'right', pair, True)

    # Reopen an actual pre-fix placement with the narrow boards at the wall edge.
    # Export immediately, before any edits in the questionnaire.
    for stem in ('trim-left-', 'trim-left-2-'):
        parts[stem + 'return']['x'] -= parts[stem + 'face']['width'] - 18
    parts['trim-left-2-return']['production_note'] = 'Верхняя проставка у шкафа'
    page.evaluate('id => MF_PLANNER.bridge.open(id)', first_id)
    reopened = page.evaluate('() => MF_PLANNER.bridge.state().items')
    check_trim({p['item_id'].rsplit(':', 1)[1]: p for p in reopened},
               'left', ['face', 'return'], [(0, 2270), (2270, 580)])
    rows = native_export(page, ['MF_Trim_Right.fr3d', 'MF_Trim_End.fr3d', 'MF_Trim_Ceiling.fr3d'],
                         pair, '72258', lift=False)
    check_native_lengths(rows, 'MF_Trim_Right.fr3d', [2270, 580])
    assert any('Верхняя проставка у шкафа' in row.get('production_note', '') for row in rows)

    form = reopen(page, first_id)
    expect(field(form, TOTAL_HEIGHT)).to_have_value('2850')
    left, right = open_surround(form)
    expect(field(left, 'Ширина лица, мм')).to_have_value('100')
    expect(field(right, 'Нижний край планки')).to_have_value('plinth')
    expect(field(left, 'Стык планки')).to_have_value('auto')
    field(right, 'Нижний край планки').select_option('plinthEdge')
    field(left, 'Ширина лица, мм').fill('125')
    expect(drawing).to_contain_text('1000 мм')
    upper = open_upper_fronts(form)
    expect(field(upper, 'Монтаж типона')).to_have_value('bored')
    picture(upper, '72258')
    finish(page, form, update=True)
    group, spec, parts = panels(projects, first_id)
    assert group == first_group and spec['surround']['left']['width'] == 125
    assert spec['overallWidth'] == 1000 and spec['width'] == parts['plinth']['width'] == 857
    assert spec['height'] == 2170 and parts['trim-left-2-face']['width'] == 125
    check_trim(parts, 'left', ['face', 'return'], [(0, 2270), (2270, 580)])
    check_trim(parts, 'right', ['end'], [(97, 2753)])
    rows = native_export(page, ['MF_Trim_Right.fr3d', 'MF_Trim_End.fr3d', 'MF_Trim_Ceiling.fr3d'],
                         pair, '72258', lift=False)
    check_native_lengths(rows, 'MF_Trim_Right.fr3d', [2270, 580])
    check_native_lengths(rows, 'MF_Trim_End.fr3d', [2753])
    old_id = legacy_copy(projects, first_id)
    print('PASS total 2850; automatic 2270 + 580 at the module joint, 2750 from support or 2753 from finished plinth')

    page.evaluate('id => MF_PLANNER.bridge.open(id)', second_id)
    page.locator('#planner-assistant').click()
    page.locator('#planner-wardrobe').click()
    field(form, 'Ширина, мм').fill('698')
    field(form, TOTAL_HEIGHT).fill('2600')
    field(form, 'Глубина ЛДСП, мм').fill('600')
    install_plinth_feet(form)
    left, right = open_surround(form)
    field(left, 'Исполнение слева').select_option('end')
    field(left, 'Глубина торцевой стойки, мм').fill('120')
    field(left, 'Выступ от переднего торца боковины, мм').fill('35')
    field(right, 'Исполнение справа').select_option('filler')
    field(right, 'Ширина лица, мм').fill('80')
    field(form, 'Добавить отдельный модуль антресоли').check()
    field(form, 'Высота модуля, мм').fill('500')
    field(form, 'Добавить потолочную закладную').check()
    field(form, 'Высота закладной, мм').fill('80')
    field(form, 'Длина закладной').select_option('custom')
    field(form, 'Длина по центру шкафа, мм').fill('600')
    field(left, 'Высота боковой детали').select_option('assembly')
    field(left, 'Нижний край планки').select_option('floor')
    field(left, 'Стык планки').select_option('joint')
    field(right, 'Высота боковой детали').select_option('assembly')
    field(right, 'Нижний край планки').select_option('floor')
    field(right, 'Стык планки').select_option('equal')
    expect(form.locator('[data-body-height]')).to_contain_text('2600 − 100 (опоры) − 500 (антресоль) − 80 (закладная) = 1920 мм')
    expect(left.locator('[data-trim-result="left"]')).to_contain_text('в раскрой 2020 + 580 мм')
    expect(right.locator('[data-trim-result="right"]')).to_contain_text('в раскрой 1300 + 1300 мм')
    expect(drawing).to_contain_text('698 мм')
    expect(drawing).to_contain_text('2600 мм')
    expect(drawing.locator('[data-filler-plan="right"]')).to_have_count(1)
    button(form, '3. Фасады').click()
    field(form, 'Исполнение фасада').select_option('right')
    button(form, 'Антресоль').click()
    upper = form.get_by_role('group', name='Фасады антресоли', exact=True)
    field(upper, 'Количество створок').select_option('1')
    field(upper, 'Петли').select_option('right')
    finish(page, form)
    second_group, spec, parts = panels(projects, second_id)
    single = ['mezz-door-right']
    verify_assembly(parts, 500, 35, 'left', single, False)
    assert spec['height'] == 2600 - 100 - 500 - 80 == 1920
    assert parts['bottom']['elevation_mm'] == 100 and parts['trim-cap-face']['width'] == 600
    check_trim(parts, 'left', ['end'], [(0, 2020), (2020, 580)])
    check_trim(parts, 'right', ['face', 'return'], [(0, 1300), (1300, 1300)])

    form = reopen(page, second_id)
    expect(field(form, TOTAL_HEIGHT)).to_have_value('2600')
    left, right = open_surround(form)
    expect(field(left, 'Стык планки')).to_have_value('joint')
    expect(field(right, 'Стык планки')).to_have_value('equal')
    field(left, 'Нижний край планки').select_option('custom')
    field(left, 'Нижняя отметка от пола, мм').fill('50')
    field(right, 'Нижний край планки').select_option('facade')
    field(right, 'Стык планки').select_option('auto')
    field(form, 'Длина закладной').select_option('over')
    upper = open_upper_fronts(form)
    expect(field(upper, 'Петли')).to_have_value('right')
    field(upper, 'Как открываются').select_option('lift')
    expect(upper).to_contain_text('газлифта')
    field(upper, 'Монтаж типона').select_option('surface')
    field(upper, 'Наконечник').select_option('rubber')
    picture(upper, '115823')
    finish(page, form, update=True)
    group, spec, parts = panels(projects, second_id)
    assert group == second_group
    assert spec['height'] == 1920
    assert spec['surround']['upper']['opening'] == 'lift'
    assert spec['surround']['upper']['push']['article'] == '115823'
    verify_assembly(parts, 500, 35, 'left', single, False)
    lower_edge = parts['door-right']['elevation_mm']
    # The cap covers the unequal 18/80 mm trims, both meeting its underside.
    cap = parts['trim-cap-face']
    left_edge = parts['trim-left-end']['x'] - 9
    right_edge = parts['trim-right-face']['x'] + 40
    assert cap['width'] == right_edge - left_edge == 698
    assert cap['x'] == (left_edge + right_edge) / 2
    assert spec['surround']['cap']['fit'] == 'over'
    check_trim(parts, 'left', ['end'], [(50, 1970), (2020, 500)])
    check_trim(parts, 'right', ['face', 'return'], [(lower_edge, 2520 - lower_edge)])
    rows = native_export(page, ['MF_Trim_Left.fr3d', 'MF_Trim_End.fr3d', 'MF_Trim_Ceiling.fr3d'],
                         single, '115823', lift=True)
    check_native_lengths(rows, 'MF_Trim_End.fr3d', [1970, 500])
    check_native_lengths(rows, 'MF_Trim_Left.fr3d', [2520 - lower_edge])
    assert projects.writes >= 4
    print('PASS total 2600; 1920 body, forced module/equal joints, custom and door-edge datums, bottom-mounted lift TIP-ON')

    writes = projects.writes
    form = reopen(page, old_id)
    expect(field(form, TOTAL_HEIGHT)).to_have_value('2850')
    assert projects.writes == writes
    field(form, TOTAL_HEIGHT).fill('2860')
    left, right = open_surround(form)
    expect(field(left, 'Исполнение слева')).to_have_value('none')
    expect(field(right, 'Высота детали, мм')).to_have_value('2753')
    field(form, 'Высота модуля, мм').fill('520')
    expect(field(form, TOTAL_HEIGHT)).to_have_value('2860')
    # A legacy fixed height must not be silently changed or leave a 10 mm opening.
    expect(form).to_contain_text('Зазор у потолочной закладной справа')
    expect(field(right, 'Высота детали, мм')).to_have_value('2753')
    field(right, 'Высота боковой детали').select_option('assembly')
    upper = open_upper_fronts(form)
    picture(upper, '72258')
    finish(page, form, update=True)
    group, spec, parts = panels(projects, old_id)
    assert group == first_group and (spec['overallHeight'], spec['height']) == (2860, 2160)
    check_trim(parts, 'right', ['end'], [(97, 2763)])
    assert parts['trim-cap-face']['elevation_mm'] == 2780
    rows = native_export(page, ['MF_Trim_End.fr3d', 'MF_Trim_Ceiling.fr3d'], pair, '72258', lift=False)
    check_native_lengths(rows, 'MF_Trim_End.fr3d', [2763])
    print('PASS legacy 2170 mm carcass reopened as 2850 total; changed total/upper retain 97 mm datum and 72258 hardware')


def z1_scenario(page, projects, seed):
    from backend.v2.three_d_api import Scene
    from backend.v2.assistant_api import LightingEstimate
    from backend.v2.wardrobe_lighting_kit import lighting_quote

    def estimate(route):
        body = LightingEstimate.model_validate(route.request.post_data_json)
        route.fulfill(json=lighting_quote([row.model_dump() for row in body.runs], body.settings.model_dump()))

    page.route('**/api/v2/3d-assistant/lighting-estimate', estimate)
    project_id = str(uuid4())
    project = deepcopy(projects.projects[seed])
    project.update(project_id=project_id, name='QA · фасады Z1', version=1)
    project['scene']['items'] = []
    projects.projects[project_id] = project
    page.evaluate('id => MF_PLANNER.bridge.open(id)', project_id)
    page.locator('#planner-assistant').click()
    page.locator('#planner-wardrobe').click()
    form = page.locator('#planner-assistant-dialog')
    field(form, 'Ширина, мм').fill('600')
    field(form, TOTAL_HEIGHT).fill('1200')
    button(form, '2. Наполнение').click()
    form.get_by_text('Секции и количество полок',exact=True).click()
    form.locator('[data-shelf-count="1"]').click()
    button(form, '1. Корпус').click()
    button(form, 'Подсветка').click()
    field(form, 'Деталь для подсветки').select_option('left')
    profile = form.locator('[data-lighting-system="lira-1708"]')
    assert profile.locator('img').evaluate('async img=>{await img.decode();return img.naturalWidth>80}')
    profile.click()
    choice=form.locator('dialog.light-depth-choice')
    expect(choice).to_be_visible()
    button(choice,'Оставить как есть').click()
    expect(choice).not_to_be_visible()
    button(form,'Зеркально на вторую боковину').click()
    expect(choice).not_to_be_visible()
    field(form, 'Деталь для подсветки').select_option('shelf-0-0')
    form.locator('[data-lighting-system="lira-17.5x6.5"]').click()
    form.get_by_text('Отступы по длине', exact=True).click()
    field(form, 'От левого края, мм').fill('12')
    field(form, 'От правого края, мм').fill('23')
    open_surround(form)
    field(form, 'Добавить отдельный модуль антресоли').check()
    field(form, 'Высота модуля, мм').fill('500')
    button(form, '3. Фасады').click()
    expect(button(form, '3. Фасады')).to_have_attribute('aria-current', 'step')
    expect(button(form, 'Основной шкаф')).to_have_attribute('aria-pressed', 'true')
    field(form, 'Исполнение фасада').select_option('pair')
    button(form,'Тип фасада').click()
    field(form, 'Выбранный фасад').select_option('door-left')
    field(form, 'Тип фасада').select_option('Z1')
    button(form,'Петли и открывание').click()
    selected = form.locator('[data-hinge-article="71B950A"]')
    expect(selected).to_have_attribute('aria-pressed','true')
    assert selected.locator('img').evaluate('async i=>{await i.decode();return i.naturalWidth>100}')
    expect(form.locator('svg [data-door-id="door-left"] [data-frame="Z1"]')).to_have_count(1)
    form.locator('[data-hinge-kind="inset"]').click()
    expect(form.locator('[data-hinge-article="71B970A"]')).to_have_attribute('aria-pressed','true')
    expect(field(form,'Способ открывания').locator('option[value="push"]')).to_have_count(0)
    form.locator('[data-hinge-kind="overlay"]').click()
    field(form,'Способ открывания').select_option('push')
    expect(form.locator('[data-hinge-article="70T950A.TL"]')).to_have_attribute('aria-pressed','true')
    hinge_ui=form.locator('.wardrobe-hinge-editor')
    cross=hinge_ui.locator('[data-plate-article="173H7100"]')
    assert cross.locator('img').evaluate('async i=>{await i.decode();return i.naturalWidth>100}')
    cross.click()
    field(form,'Выбранный фасад').select_option('door-right')
    hinge_ui.locator('[data-hinge-brand="Blum"]').click()
    expect(hinge_ui.locator('[data-hinge-article="71B3550"]')).to_have_attribute('aria-pressed','true')
    expect(hinge_ui.locator('[data-plate-article="173H7100"]')).to_have_attribute('aria-pressed','true')
    hinge_ui.locator('[data-plate-article="175H3100"]').click()
    field(form,'Выбранный фасад').select_option('door-left')
    upper=open_upper_fronts(form)
    field(upper,'Тип фасада антресоли').select_option('Z1')
    finish(page,form)
    group,spec,parts=panels(projects,project_id)
    Scene.model_validate(projects.projects[project_id]['scene'])
    left,right=parts['door-left'],parts['door-right']
    assert left['blank_front_frame']=='Z1' and not right.get('blank_front_frame')
    assert left['width']==right['width']==297 and left['height']==right['height']==spec['height']-3
    assert right['x']-right['width']/2-left['x']-left['width']/2==3
    assert left['z']-left['depth']/2-front(parts['left'])==2
    assert right['z']-right['depth']/2==front(parts['right'])
    assert all(parts['mezz-door-'+side]['blank_front_frame']=='Z1' for side in ('left','right'))
    def exported():
        with page.expect_download() as event:
            click_bazis_export(page)
        return json.loads(Path(event.value.path()).read_text())

    before = next(row for row in exported()['items'] if row.get('wardrobe_lira') and row['article']=='89609')
    assert before['span_mm']==parts['shelf-0-0']['blank_length_mm']-12-23
    form=reopen(page,project_id)
    button(form, '1. Корпус').click()
    field(form, 'Ширина, мм').fill('720')
    button(form,'3. Фасады').click()
    button(form,'Тип фасада').click()
    field(form,'Выбранный фасад').select_option('door-left')
    expect(field(form,'Тип фасада')).to_have_value('Z1')
    button(form,'Петли и открывание').click()
    expect(form.locator('.wardrobe-hinge-editor [data-plate-article="173H7100"]')).to_have_attribute('aria-pressed','true')
    expect(form.locator('[data-hinge-article="70T950A.TL"]')).to_have_attribute('aria-pressed','true')
    field(form,'Способ открывания').select_option('handle')
    form.locator('[data-hinge-article="71T950A-ONS"]').click()
    finish(page,form,update=True)
    Scene.model_validate(projects.projects[project_id]['scene'])
    payload=exported()
    assert payload['minimum_importer']=='9.9.91'
    rows=payload['items']
    lights=[r for r in rows if r.get('wardrobe_lira')]
    assert len(lights)==3 and {r['face'] for r in lights}=={0,1}
    assert sorted(r['article'] for r in lights)==['78319','78319','89609']
    for light in lights:
        board=next(r for r in rows if r.get('blank_item_id')==light['host_blank_id'])
        cut=board['blank']['machining'][light['cut_index']]
        assert light['cabinet_block']['id']==board['cabinet_block']['id']
        if light['article']=='89609':
            assert board['blank_item_id']==before['host_blank_id'] and board['blank']['axis']=='horizontal'
            assert (cut['lightSystem'],cut['width'],cut['depth'],cut['start'],cut['end'])==('lira-17.5x6.5',17.5,6.5,12,23)
            assert 'LIRA-1707' in light['source_file'] and '89609' in board['production_note']
            assert light['span_mm']==before['span_mm']+120
            print(f"PASS LIRA-1707: shelf groove with 12/23 mm margins resized from {before['span_mm']} to {light['span_mm']} mm on re-export")
        else:
            assert cut['lightSystem']=='lira-1708' and (cut['width'],cut['depth'])==(17,8)
        assert light['span_mm']==board['blank']['length']-cut.get('start',0)-cut.get('end',0)
    print('PASS LIRA-1708: supplier photo, mirrored grooves, saved cabinet, two native cut profiles with correct stock article')
    frames=[r for r in rows if r.get('wardrobe_z1_front')]
    assert len(frames)==3 and all(r['source_file']=='MF_Z1_D1.fr3d' and r['target']['width']==361 for r in frames)
    hinges=[r for r in rows if r.get('wardrobe_z1_hinge')]
    assert len(hinges)==6
    assert {(r['article'],r['finish']) for r in hinges}=={('71T950A','ONS'),('70T950A.TL','NI')}
    assert all(r['joined_panel_id'] in {p['blank_item_id'] for p in frames} for r in hinges)
    plates=[r for r in payload['items'] if r.get('wardrobe_blum_part')=='plate']
    board=[r for r in rows if r.get('wardrobe_blum_part')=='hinge' and not r.get('wardrobe_z1_hinge')]
    assert len(board)==2 and {r['article'] for r in board}=={'71B3550'}
    assert len(plates)==len(hinges)+len(board) and all(r['mount_blank_id']==r['host_blank_id'] for r in plates)
    assert {(r['article'],r['finish']) for r in plates}=={('173H7100','ONS'),('175H3100','NI')}
    # Actual in-browser WebGL capture; the synthetic project never contacts a paid service.
    references=[]
    def reuse(route):
        references.append(route.request.post_data_json['preview_data_url'])
        route.fulfill(json={'state':'none'})
    page.route('**/api/v2/3d-projects/*/sales-photo/reuse',reuse)
    page.route('**/api/v2/3d-projects/*/sales-album/preflight',lambda r:r.fulfill(json={'ok':True}))
    page.route('**/api/v2/3d-sales-capabilities',lambda r:r.fulfill(json={'automatic_render':True}))
    page.evaluate('() => MF_PLANNER.bridge.openAlbum()')
    album=page.locator('#kitchen-album-dialog')
    expect(album.get_by_role('heading',name='Альбом шкафа')).to_be_visible()
    expect(album.locator('[data-message]')).to_contain_text('Проект сохранён')
    assert len(references)==1 and references[0].startswith('data:image/jpeg;base64,')
    expect(album.get_by_label('Ракурс шкафа')).to_have_value('full')
    expect(album.locator('[data-consent]')).not_to_be_checked()
    expect(album.locator('[data-create]')).to_be_disabled()
    album.get_by_label('Ракурс шкафа').select_option('current')
    expect(album).to_have_attribute('aria-busy','false',timeout=45000)
    expect(album.locator('[data-message]')).to_contain_text('Ракурс готов')
    album.get_by_role('button',name='Закрыть').click()
    print('PASS wardrobe render reference, free view selection and PDF preflight')
    print('PASS wardrobe Z1: chooser, real product photo, inset, mixed pair, TIP-ON, mezzanine, persisted edit and native export')


def section_presets(page, projects, project_id):
    page.locator('#planner-assistant').click()
    page.locator('#planner-wardrobe').click()
    form = page.locator('#planner-assistant-dialog')
    field(form, 'Ширина, мм').fill('1500')
    button(form, '2. Наполнение').click()
    form.locator('summary', has_text='Секции и количество полок').click()
    button(form, 'Две секции').click()
    button(form, '2. Наполнение').click()

    def apply(name):
        button(form, 'Заполнить секцию').click()
        pick = button(form, name)
        photo = pick.locator('img')
        expect(photo).to_be_visible()
        stem = 'section-long' if name == 'Длинная одежда' else 'section-niche-shirts'
        assert stem+'.webp' in photo.get_attribute('src')
        photo.evaluate('(image) => image.decode()')
        assert photo.evaluate('(image) => image.naturalWidth') == 680
        pick.click()

    apply('Длинная одежда')
    field(form, 'Размер до оси, мм').fill('130')
    field(form, 'Размер до оси, мм').press('Tab')
    button(form, 'Ниша').click()
    field(form, 'Высота в свету, мм').fill('1650')
    button(form, 'Применить высоту').click()
    button(form, 'Секция 2').click()
    apply('Рубашки в два яруса')
    expect(field(form, 'Штанга в нише').locator('option')).to_have_count(2)
    button(form, 'Отменить изменение').click()
    expect(field(form, 'Штанга в нише')).to_have_count(0)
    apply('Рубашки в два яруса')
    apply('Длинная одежда')
    button(form, 'Оставить').click()
    expect(field(form, 'Штанга в нише').locator('option')).to_have_count(2)
    button(form, 'Фурнитура AKS').click()
    form.locator('summary',has_text='Выдвижные вешалки GRIDLI').click()
    card=form.locator('[data-fitting-variant="113950"]')
    expect(card.locator('img')).to_be_visible()
    card.click()
    expect(form.locator('[data-installed-fitting="113950"]')).to_be_visible()
    expect(form.locator('[data-fitted-article="113950"]')).to_have_count(1)
    finish(page, form)
    group, saved, parts = panels(projects, project_id)
    assert saved['fittings'][0]['variant']=='113950' and saved['fittings'][0]['section']==1
    assert saved['sectionShelves'] == [1, 0] and len(saved['rods']) == 3
    assert parts['shelf-0-0']['elevation_mm'] == 1668
    assert saved['rods'][0]['offset'] == 130

    form = reopen(page, project_id)
    button(form, '2. Наполнение').click()
    button(form, 'Штанги').click()
    expect(field(form, 'Размер до оси, мм')).to_have_value('130')
    field(form, 'Размер до оси, мм').fill('145')
    field(form, 'Размер до оси, мм').press('Tab')
    finish(page, form, update=True)
    edited_group, edited, _ = panels(projects, project_id)
    assert edited_group == group and edited['rods'][1:] == saved['rods'][1:]
    with page.expect_download() as download:
        click_bazis_export(page)
    payload = json.loads(Path(download.value.path()).read_text())
    rods = {r['rod_id']: r for r in payload['items'] if r.get('wardrobe_rod')}
    assert set(rods) == {r['id'] for r in edited['rods']}
    assert rods[edited['rods'][0]['id']]['position']['y'] == 1668 - 145
    assert edited['fittings']==saved['fittings']
    fitted=[r for r in payload['items'] if r.get('wardrobe_fitting')]
    assert len(fitted)==1 and fitted[0]['article']=='113950' and fitted[0]['host_blank_id'].endswith(':top')
    assert payload['minimum_importer']=='9.9.91'
    print('PASS installed GRIDLI with its photo, persisted source and native host panel',flush=True)
    print('PASS both section presets, undo, shelf and rod edits, saved wardrobe and native export', flush=True)


def ready_layouts(page, projects, project_id):
    page.locator('#planner-assistant').click()
    page.locator('#planner-wardrobe').click()
    form = page.locator('#planner-assistant-dialog')
    field(form, 'Ширина, мм').fill('1800')
    field(form, 'Глубина ЛДСП, мм').fill('480')
    button(form, 'Собрать самому').click()
    expect(button(form, 'Заполнить секцию')).to_be_visible()
    button(form, '1. Корпус').click()
    button(form, 'Выбрать готовое наполнение').click()
    expect(form.locator('.ready-card img')).to_have_count(4)
    button(form, 'Шкаф для двоих').click()
    expect(button(form, 'Заполнить секцию')).to_be_visible()
    live=form.locator('.wardrobe-live')
    expect(live.locator('canvas')).to_be_visible()
    expect(form.locator('.assistant-drawing')).to_be_hidden()
    props=live.locator('[data-preview-props]')
    expect(props).to_have_attribute('aria-pressed','true',timeout=45000)
    page.wait_for_function('''()=>MF_PLANNER.assistant.livePreview.studio?.decor?.root.children
        .some(m=>m.userData.visualOnly&&m.userData.support==='rail')''',timeout=45000)
    before=page.evaluate('()=>JSON.stringify(MF_PLANNER.assistant.fields)')
    props.click()
    expect(props).to_have_attribute('aria-pressed','false')
    form.locator('button[data-preview-mode="drawing"]').click()
    expect(live).to_be_hidden()
    expect(form.locator('.wardrobe-figure svg').first).to_be_visible()
    form.locator('button[data-preview-mode="inside"]').click()
    form.locator('[data-expand-preview]').click()
    expect(live).to_be_visible()
    page.keyboard.press('Escape')
    expect(form.locator('[data-expand-preview]')).to_have_attribute('aria-expanded','false')
    assert before==page.evaluate('()=>JSON.stringify(MF_PLANNER.assistant.fields)')
    print('PASS hinged wardrobe, Tripo garments, drawing, fullscreen and unchanged specification',flush=True)
    expect(form.locator('.ready-entry, [data-wardrobe-filling]')).to_have_count(0)
    expect(button(form, 'Секция 3')).to_be_visible()
    button(form, '1. Корпус').click()
    button(form, 'Пройти опрос').click()
    field(form, 'Кто будет пользоваться?').select_option('two')
    field(form, 'Пальто и платья').check()
    field(form, 'Бельё и футболки').check()
    button(form, 'Показать подходящий шкаф').click()
    portrait=form.locator('.ready-result .questionnaire-studio')
    try:
        expect(portrait).to_be_visible(timeout=20000)
    except AssertionError:
        print('Wardrobe portrait:',portrait.get_attribute('data-preview-state'),flush=True)
        print('Preview warnings:',[m.text for m in page.console_messages() if m.type=='warning' and 'Questionnaire preview' in m.text],flush=True)
        raise
    scheme=form.locator('.ready-result svg')
    expect(scheme).to_be_hidden()
    form.locator('.ready-result [data-layout-view="drawing"]').click()
    expect(scheme).to_be_visible()
    expect(portrait).to_be_hidden()
    form.locator('.ready-result [data-layout-view="model"]').click()
    expect(portrait).to_be_visible()
    expect(form.locator('.ready-result li')).to_have_count(3)
    expect(form.locator('.ready-result')).to_contain_text('Три шуфляды')
    button(form, 'Применить к шкафу').click()
    button(form, 'Секция 2').click()
    button(form, 'Заполнить секцию').click()
    form.locator('summary', has_text='Готовая секция целиком').click()
    expect(form.locator('.ready-section-list .ready-card img')).to_have_count(11)
    button(form, 'Две высокие шуфляды').click()
    expect(form.locator('.ready-section-list .ready-result')).to_contain_text('Секция 2')
    button(form, 'Применить к секции').click()
    expect(live.get_by_label('Шуфляда для просмотра', exact=True)).to_have_value('')
    expect(button(live, 'Выдвинуть шуфляду')).to_be_visible()
    button(form, 'Выдвинуть шуфляду').click()
    expect(form.locator('.wardrobe-live output')).to_contain_text('Ход в просмотре')
    button(form, 'Задвинуть шуфляду').click()
    finish(page, form)
    group, saved, parts = panels(projects, project_id)
    assert len(saved['rods']) == 3 and len(saved['drawerBanks'][1]['faces']) == 2
    assert parts['drawer-1-0-side-left']['depth'] == 450

    form = reopen(page, project_id)
    button(form, '1. Корпус').click()
    field(form, 'Глубина ЛДСП, мм').fill('430')
    notice = form.locator('[data-rail-change]')
    expect(notice).to_contain_text('450 → 400 мм')
    expect(notice).to_contain_text('114795')
    finish(page, form, update=True)
    updated_group, updated, boards = panels(projects, project_id)
    assert group == updated_group and updated['rods'] == saved['rods'] and updated['depth'] == 430
    assert [boards[f'drawer-1-{n}-side-left']['depth'] for n in range(2)] == [400, 400]
    from backend.v2.sales_hardware import ledger
    purchases, _ = ledger(projects.projects[project_id]['scene'])
    guides = [r for r in purchases if r['article'] in ('114795', '114796')]
    assert len(guides) == 1 and (guides[0]['article'], guides[0]['qty']) == ('114795', 2)
    with page.expect_download() as download:
        click_bazis_export(page)
    rows = json.loads(Path(download.value.path()).read_text())['items']
    rails = [r for r in rows if r.get('aks_kind') == 'rail']
    assert len(rails) == 4 and all(r['article'] == '114795' and r['length_mm'] == 400 for r in rails)
    print('PASS manual, catalogue, questionnaire, editable drawer bank, 3D travel, reopen, 450 to 400 mm, two 114795 sets and native export', flush=True)

    form = reopen(page, project_id)
    button(form, '2. Наполнение').click()
    button(form, 'Секция 1').click()
    button(form, 'Штанги').click()
    button(form, 'Прямоугольная FAME').click()
    field(form, 'Как установить FAME').select_option(index=1)
    form.locator('[data-fitting-variant="113749-side"]').click()
    form.locator('[data-fitting-variant="113750-side"]').click()
    expect(form.locator('[data-installed-fitting="113750-side"]')).to_be_visible()
    expect(form.locator('[data-fitted-article="113750"]')).to_have_count(1)
    button(form, 'Фурнитура AKS').click()
    expect(form.locator('[data-fitting-variant="113750-side"]')).to_have_count(0)
    trousers=form.locator('summary',has_text='Брючницы GRIDLI и BRUNO')
    trousers.click()
    trouser_racks=trousers.locator('..')
    # The edited carcass is 430 mm deep. Both racks need over 460 mm.
    expect(trouser_racks.locator('[data-fitting-variant="113941-left"]')).to_have_count(0)
    expect(trouser_racks.locator('[data-fitting-variant="115591"]')).to_have_count(0)
    expect(trouser_racks).to_contain_text('подходящих моделей нет')
    button(form, 'Заполнить секцию').click()
    button(form, 'Шуфляды в выбранную нишу').click()
    field(form, 'Сколько шуфляд поставить').select_option('2')
    button(form, 'Добавить шуфляды').click()
    expect(field(form, 'Количество шуфляд')).to_have_value('2')
    form.locator('button[data-preview-mode="drawing"]').click()
    target=form.locator('.wardrobe-figure .niche-target[data-section="2"][data-niche="1"]')
    target.focus()
    target.press('Enter')
    expect(button(form, 'Шуфляды')).to_have_attribute('aria-pressed','true')
    field(form, 'Сколько шуфляд поставить').select_option('1')
    button(form, 'Добавить шуфляды').click()
    expect(field(form, 'Количество шуфляд')).to_have_value('1')
    finish(page,form,update=True)
    final_group, final, _=panels(projects,project_id)
    assert final_group==group and final['rods']==[r for r in saved['rods'] if r['section']!=0]
    assert len(final['fittings'])==1 and final['fittings'][0]['variant']=='113750-side'
    assert (final['fittings'][0]['section'],final['fittings'][0]['level'])==(0,1)
    assert [len(final['drawerBanks'][i]['faces']) for i in (0,1,5)]==[2,2,1]
    purchases, _=ledger(projects.projects[project_id]['scene'])
    qty={r['article']:r['qty'] for r in purchases}
    assert qty['113750']==1 and qty['113742']==2 and '113749' not in qty
    with page.expect_download() as download:
        click_bazis_export(page)
    rows=json.loads(Path(download.value.path()).read_text())['items']
    fame=[r for r in rows if r.get('wardrobe_fitting')=='113750-side']
    assert len(fame)==1 and fame[0]['article']=='113750' and fame[0]['span_mm']==576
    form=reopen(page,project_id)
    button(form,'2. Наполнение').click()
    form.locator('button[data-preview-mode="drawing"]').click()
    form.locator('.wardrobe-figure [data-fitting-id]').focus()
    form.locator('.wardrobe-figure [data-fitting-id]').press('Enter')
    expect(button(form,'Прямоугольная FAME')).to_have_attribute('aria-pressed','true')
    expect(form.locator('[data-installed-fitting="113750-side"]')).to_be_visible()
    # Focus + Enter must still select the installed fitting first. A second
    # Enter opens its exact dimension, and Escape leaves the same article.
    expect(form.locator('.mf-measure')).to_have_count(0)
    page.keyboard.press('Enter')
    expect(form.locator('.mf-measure input')).to_be_focused()
    page.keyboard.press('Escape')
    expect(form.locator('.mf-measure')).to_have_count(0)
    expect(form.locator('[data-installed-fitting="113750-side"]')).to_be_visible()
    print('PASS FAME in rods, both holders in purchasing, local drawers below FAME and in a preset top opening, native export and reopen',flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--live', action='store_true')
    args = parser.parse_args()

    def run(page, projects, first_id):
        if args.live:
            for name in ('assistant-ui.mjs', 'assistant.css', 'wardrobe-questionnaire.mjs',
                         'wardrobe-surround-ui.mjs', 'wardrobe-surround.mjs', 'wardrobe-trim-layout.mjs', 'wardrobe-section-presets.mjs',
                         'wardrobe-fittings.json', 'wardrobe-fittings.mjs', 'wardrobe-fitting-ui.mjs', 'wardrobe-fitting-meshes.json', 'wardrobe-fitting-photos/113950.webp',
                         'wardrobe-ready-layouts.mjs', 'wardrobe-ready-ui.mjs', 'wardrobe-preview.mjs', 'wardrobe-drawers.mjs', 'wardrobe-aks-native.mjs',
                         'wardrobe-rods-ui.mjs', 'wardrobe-interior-ui.mjs', 'wardrobe-cells-ui.mjs', 'wardrobe-cells.mjs', 'wardrobe-drawing.mjs',
                         'wardrobe-layout-images/hall.webp', 'wardrobe-layout-images/couple.webp', 'wardrobe-layout-images/business.webp',
                         'wardrobe-layout-images/utility.webp', 'wardrobe-layout-images/daily.webp', 'wardrobe-layout-images/deep.webp',
                         'wardrobe-trim-native.mjs', 'wardrobe-surround-drawing.mjs', 'wardrobe-push-product-ui.mjs',
                         'wardrobe-z1-data.json', 'wardrobe-z1-meshes.json', 'wardrobe-door-ui.mjs', 'wardrobe-hinge-ui.mjs', 'wardrobe-hinges.mjs',
                         'bazis-drawers-import.js', 'kitchen-album-ui.mjs', 'presentation-capture.mjs',
                         'wardrobe-lighting.mjs', 'wardrobe-lira-1708.json', 'wardrobe-lira-native.mjs', 'vitrine-lighting.json', 'light-kit-photos/78319.webp'):
                asset = page.request.get(ORIGIN + '/account/planner/' + name, max_redirects=0)
                assert asset.status == 200 and asset.body() == (ROOT / 'backend/v2/cabinet_assets/planner' / name).read_bytes(), name
        surround_scenarios(page, projects, first_id)
        z1_scenario(page, projects, first_id)

    exercise(args.live, ready_layouts)
    exercise(args.live, run)
    exercise(args.live, section_presets)
