"""Exercise the wardrobe wall row against local or published assets using a synthetic project."""
import argparse
import json
from uuid import uuid4
from playwright.sync_api import expect
from wardrobe_niche_smoke import exercise
from tests.webgl.navigation import click_bazis_export, open_toolbar_menu
from wardrobe_surround_smoke import finish
from backend.v2.three_d_api import Scene


def row_scenario(page, projects, pid):
    scene=projects.projects[pid]['scene']
    scene['room']['width']=3000
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid)
    open_toolbar_menu(page, '.studio-menu')
    page.locator('#planner-wardrobe-row').click()
    row=page.locator('#wardrobe-row-dialog')
    expect(row.locator('[data-row-remaining]')).to_have_text('Свободно 1800 мм')
    row.get_by_label('Раскладка фасадов').select_option('triple')
    row.get_by_role('button',name='Добавить шкаф справа').click()
    expect(row.locator('[data-row-remaining]')).to_have_text('Свободно 600 мм')
    row.get_by_label('Раскладка фасадов').select_option('four')
    row.get_by_role('button',name='Добавить шкаф справа').click()
    expect(row.locator('[data-row-remaining]')).to_have_text('Свободно 0 мм')
    row.get_by_role('button',name='Применить ряд и открыть шкаф').click()
    if row.is_visible():raise AssertionError(row.get_by_role('status').all_text_contents())
    form=page.locator('#planner-assistant-dialog')
    form.get_by_role('button',name='2. Наполнение',exact=True).click()
    form.get_by_text('Секции и количество полок',exact=True).click()
    form.locator('[data-shelf-count="2"]').click()
    form.get_by_role('button',name='3. Фасады',exact=True).click()
    form.locator('[data-door-layout="quad"]').click()
    form.locator('button[data-preview-mode="drawing"]').click()
    form.locator('.wardrobe-seam-pick[data-door-shelf-pick="0:1"] rect').click()
    expect(form.get_by_label('Перегородка на стыке')).to_have_value('0:1')
    expect(form.locator('[data-door-picker]')).to_have_value('door-lower-left')
    form.get_by_label('Под перегородкой').select_option('right')
    expect(form.get_by_label('Над перегородкой')).to_have_value('pair')
    form.get_by_label('Под перегородкой').select_option('pair')
    finish(page,form,update=True)
    stored=projects.projects[pid]['scene']
    Scene.model_validate(stored)
    groups={it['assistant_carcass']['group_id']:it['assistant_carcass'] for it in stored['items']}
    ordered=sorted(groups.values(),key=lambda g:g['position']['x'])
    assert [g['spec']['width'] for g in ordered]==[1200,1200,600]
    assert [g['position']['x'] for g in ordered]==[-900,300,1200]
    assert [g['spec']['front']['swing'] for g in ordered]==['triple','four','pair']
    assert ordered[-1]['spec']['front']['division']['shelf']==1
    assert all(g['row']['wall']=='A' for g in ordered)
    with page.expect_download() as download:
        click_bazis_export(page)
    payload=json.loads(download.value.path().read_text(encoding='utf-8-sig'))
    boards=[it for it in stored['items'] if it.get('blank_axis')=='front']
    assert sorted(b['width'] for b in boards if b['assistant_carcass']['group_id']==ordered[0]['group_id'])==[397]*3
    assert sorted(b['width'] for b in boards if b['assistant_carcass']['group_id']==ordered[1]['group_id'])==[297]*4
    for door in boards:
        assert any(h.get('joined_panel_id')==door['item_id'] and h.get('door_side') for h in payload['items']),door['item_id']
    page.reload(wait_until='domcontentloaded')
    page.locator('#planner-wardrobe-row').wait_for(state='attached')
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid)
    open_toolbar_menu(page, '.studio-menu')
    page.locator('#planner-wardrobe-row').click()
    row.get_by_role('button',name='Разделить проём поровну').click()
    expect(row.get_by_label('Ширина шкафа, мм')).to_have_value('1000')
    row.get_by_role('button',name='Применить ряд',exact=True).click()
    expect(row).not_to_be_visible()
    page.evaluate('()=>MF_PLANNER.bridge.save()')
    edited=projects.projects[pid]['scene']
    Scene.model_validate(edited)
    for it in edited['items']:
        spec=it['assistant_carcass']['spec']
        assert it['assistant_carcass']['group_id'] in groups and spec['width']==1000
    print('PASS wardrobe row, three/four leaves, direct shelf selection, native hinges, saved identities and equal redistribution',flush=True)


def triple_scenario(page,projects,_pid):
    pid=str(uuid4())
    projects.projects[pid]={'project_id':pid,'name':'QA Три фасада','version':1,
        'scene':{'schema_version':2,'room':{'width':3000,'height':2700,'depth':3000,'setup_complete':True},'items':[]}}
    form=page.locator('#planner-assistant-dialog')
    def open_form():
        page.wait_for_function('()=>window.MF_PLANNER?.ready===true')
        page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid)
        page.locator('#planner-assistant').click()
        page.locator('#planner-wardrobe').click()
    def button(name):return form.get_by_role('button',name=name,exact=True)
    def field(name):return form.get_by_label(name,exact=True)
    def check_export(key,side,top):
        stored=projects.projects[pid]['scene']
        Scene.model_validate(stored)
        meta=stored['items'][0]['assistant_carcass']
        group=meta['group_id']
        assert meta['spec']['dividerPositions']==[473]
        assert meta['spec']['front']['rowOpenings'][key]==side
        with page.expect_download() as download:
            click_bazis_export(page)
        rows=json.loads(download.value.path().read_text(encoding='utf-8-sig'))['items']
        hinges=[row for row in rows if row.get('joined_panel_id')==group+':'+key and row.get('door_side')]
        assert hinges and all(row['door_side']==side and row['host_blank_id']==group+':divider-0' for row in hinges)
        roof=[row for row in rows if row.get('host_blank_id')==group+':top' and row.get('joint_part')]
        assert meta['spec']['dividerJoints']==[{'top':top,'bottom':'confirmat'}]
        divider=[row for row in roof if row['joined_panel_id']==group+':divider-0']
        expected=['confirmat','confirmat'] if top=='confirmat' else ['cam','cam','dowel','dowel']
        assert sorted(row['joint_part'] for row in divider)==expected
        assert sorted(row['joint_part'] for row in roof if row not in divider)==['confirmat']*4
        if top=='cam_dowel':
            axes=sorted(row['position']['z'] for row in divider)
            assert axes[1]-axes[0]==axes[3]-axes[2]==32
        return meta

    open_form()
    field('Ширина, мм').fill('1400')
    field('Конструкция крыши').select_option('overlay')
    button('2. Наполнение').click()
    form.get_by_text('Секции и количество полок',exact=True).click()
    button('Две секции').click()
    form.locator('.wardrobe-figure .niche-target[data-section="0"][data-niche="0"]').first.press('Enter')
    field('Ширина в свету, мм').fill('473')
    button('Применить ширину').click()
    button('3. Фасады').click()
    field('Исполнение фасада').select_option('triple')
    expect(field('Два фасада в секции')).to_have_value('right')
    button('Петли и открывание').click()
    field('Выбранный фасад').select_option('door-section-1-left')
    expect(field('Выбранный фасад')).to_have_value('door-section-1-left')
    expect(field('Сторона открывания').locator('option[value="right"]')).to_have_attribute('disabled','')
    field('Выбранный фасад').select_option('door-section-0-left')
    field('Сторона открывания').select_option('right')
    finish(page,form)
    first=check_export('door-section-0-left','right','confirmat')

    page.reload(wait_until='domcontentloaded')
    open_form()
    field('Действие со шкафом').select_option('update')
    button('3. Фасады').click()
    expect(field('Два фасада в секции')).to_have_value('right')
    button('Петли и открывание').click()
    field('Выбранный фасад').select_option('door-section-0-left')
    expect(field('Сторона открывания')).to_have_value('right')
    button('1. Корпус').click()
    field('Ширина, мм').fill('1100')
    button('2. Наполнение').click()
    form.get_by_text('Крепёж полок, корпуса и стоек',exact=True).click()
    expect(field('Стойка 1 · крепление сверху')).to_have_value('confirmat')
    field('Стойка 1 · крепление сверху').select_option('cam_dowel')
    button('3. Фасады').click()
    field('Два фасада в секции').select_option('left')
    button('Петли и открывание').click()
    field('Выбранный фасад').select_option('door-section-1-right')
    field('Сторона открывания').select_option('left')
    finish(page,form,update=True)
    edited=check_export('door-section-1-right','left','cam_dowel')
    assert edited['group_id']==first['group_id'] and edited['spec']['front']['pairSide']=='left'
    print('PASS both door splits and hands, persisted editing, physical divider and BAZIS hinge export',flush=True)


def width_scenario(page,projects,_pid):
    pid=str(uuid4())
    projects.projects[pid]={'project_id':pid,'name':'QA Размеры створок','version':1,
        'scene':{'schema_version':2,'room':{'width':3000,'height':2700,'depth':3000,'setup_complete':True},'items':[]}}
    form=page.locator('#planner-assistant-dialog')
    def open_form():
        page.wait_for_function('()=>window.MF_PLANNER?.ready===true')
        page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid)
        page.locator('#planner-assistant').click()
        page.locator('#planner-wardrobe').click()
    def button(name):return form.get_by_role('button',name=name,exact=True)
    def field(name):return form.get_by_label(name,exact=True)
    open_form()
    field('Ширина, мм').fill('1100')
    field('Общая высота шкафа от пола, мм').fill('2400')
    button('2. Наполнение').click()
    form.get_by_text('Секции и количество полок',exact=True).click()
    form.locator('[data-shelf-count="3"]').click()
    button('3. Фасады').click()
    field('Исполнение фасада').select_option('pair')
    button('Размеры').click()
    button('Индивидуальные').click()
    field('Фасад 1, мм').fill('500')
    expect(field('Фасад 2, мм')).to_have_value('594')
    button('Ручки').click()
    expect(field('Фасад 1, мм')).to_have_value('500')
    expect(form.locator('[data-width-notice]')).to_be_visible()
    button('Применить ширины').click()
    button('Схема').click()
    form.locator('[data-door-layout="quad"]').click()
    button('Размеры').click()
    field('Перегородка на стыке').select_option('0:1')
    button('Индивидуальные').click()
    field('Верх · Фасад 1, мм').fill('490')
    expect(button('Применить ширины')).to_be_disabled()
    field('Верх · Фасад 1, мм').fill('500')
    field('Низ · Фасад 1, мм').fill('590')
    expect(field('Верх · Фасад 2, мм')).to_have_value('594')
    expect(field('Низ · Фасад 2, мм')).to_have_value('504')
    button('Применить ширины').click()
    finish(page,form)
    def validate(expected):
        scene=projects.projects[pid]['scene']
        Scene.model_validate(scene)
        panels=[it for it in scene['items'] if it.get('blank_axis')=='front']
        assert sorted(it['width'] for it in panels)==sorted(expected)
        return panels[0]['assistant_carcass']
    original=validate([500,594,590,504])
    assert original['spec']['front']['division']['shelf']==1
    page.reload(wait_until='domcontentloaded')
    open_form()
    field('Действие со шкафом').select_option('update')
    button('3. Фасады').click()
    button('Размеры').click()
    expect(field('Верх · Фасад 1, мм')).to_have_value('500')
    expect(field('Низ · Фасад 1, мм')).to_have_value('590')
    button('Одинаковые').click()
    button('Применить ширины').click()
    expect(field('Верх · Фасад 2, мм')).to_have_value('547')
    button('Схема').click()
    field('Исполнение фасада').select_option('four')
    button('Размеры').click()
    button('Индивидуальные').click()
    for i,w in enumerate([220,274,290],1):
        field(f'Фасад {i}, мм').fill(str(w))
    expect(field('Фасад 4, мм')).to_have_value('304')
    button('Применить ширины').click()
    finish(page,form,update=True)
    edited=validate([220,274,290,304])
    assert edited['group_id']==original['group_id'] and edited['spec']['dividerPositions']==[473]
    with page.expect_download() as download:
        click_bazis_export(page)
    rows=json.loads(download.value.path().read_text(encoding='utf-8-sig'))['items']
    assert len({r.get('joined_panel_id') for r in rows if r.get('door_side') and r.get('joined_panel_id','').startswith(edited['group_id']+':door-')})==4
    print('PASS manual widths, both shelf rows, edit, support and native export',flush=True)


if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--live',action='store_true')
    live=ap.parse_args().live
    exercise(live,row_scenario)
    exercise(live,triple_scenario)
    exercise(live,width_scenario,capabilities={'constructor_edit':True,'constructor_bazis_export':True})
    # Sliding wardrobes use the same isolated project and release checks.
    from coupe_access_smoke import scenario as coupe_scenario
    exercise(live,coupe_scenario)
