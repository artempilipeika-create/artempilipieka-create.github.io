"""Build a floor dresser, convert it to a floating media cabinet and check its native parts."""
import argparse
import base64
import json
import re
from pathlib import Path

from playwright.sync_api import expect
from wardrobe_niche_smoke import exercise, ORIGIN, ROOT
from tests.webgl.navigation import click_bazis_export, open_toolbar_menu
from wardrobe_surround_smoke import button, field, finish, panels
from backend.v2.three_d_api import Scene
from backend.v2.sales_hardware import ledger


def open_saved(page, project_id):
    page.reload(wait_until='domcontentloaded')
    page.locator('#planner-assistant').wait_for(state='attached')
    page.evaluate('id=>MF_PLANNER.bridge.open(id)', project_id)
    page.locator('#cabinet-edit').click()
    form=page.locator('#planner-assistant-dialog')
    form.get_by_role('heading', name='Комод', exact=True).wait_for(state='visible', timeout=45000)
    expect(form.get_by_role('heading', name='Комод', exact=True)).to_be_visible()
    expect(field(form, 'Действие с комодом')).to_have_value('update')
    return form


def furniture_menu(page, projects, project_id):
    material = {'variant_id':'2d227dc9-4428-4ea6-9f35-df7ec2ef782e','name':'QA ЛДСП','thickness':16,'kind':'material'}
    page.route('**/api/v2/catalogue/materials?*',lambda route:route.fulfill(json={'items':[material]}))
    page.route('**/api/v2/catalogue/materials/'+material['variant_id'],lambda route:route.fulfill(json=material))
    page.locator('#planner-assistant').click()
    picker=page.get_by_role('dialog',name='Собрать мебель')
    expect(picker.locator('button strong')).to_have_text(['Распашной шкаф','Шкаф-купе','Гардеробная','Межкомнатные перегородки','Комод','Письменный стол'])
    expect(picker.locator('.furniture-choice-grid > button > img')).to_have_count(6)
    expect(picker.locator('#planner-pa02 img')).to_have_attribute('src',re.compile(r'/wardrobe-layout-images/studio-dressing-pa02-straight\.webp(?:\?.*)?$'))
    expect(picker.locator('#planner-partitions img')).to_have_attribute('src',re.compile(r'/wardrobe-layout-images/studio-partition-ts-2-plus-1\.webp(?:\?.*)?$'))
    expect(picker.locator('#planner-coupe img')).to_have_attribute('src',re.compile(r'/wardrobe-layout-images/studio-coupe\.webp(?:\?.*)?$'))
    assert picker.locator('img').evaluate_all(
        'async images => (await Promise.all(images.map(async img => {await img.decode();return img.naturalWidth>0 && img.src.includes("/studio-")}))).every(Boolean)')
    for opener, dialog, group, photos in [
        ('#planner-pa02', '#pa02', '.pa-shapes', {
            'straight':'dressing-pa02-straight', 'left':'dressing-pa02-l-left', 'right':'dressing-pa02-l-right',
            'u':'dressing-pa02-u', 'parallel':'dressing-pa02-parallel'}),
        ('#planner-partitions', '#ts-doors', '.ts-systems', {
            'TS2':'partition-ts-2-plus-1', 'TS3':'partition-ts-3-plus-1', 'TSL':'partition-tsl-3',
            'T911N':'partition-t-911n', 'AIR':'partition-air', 'AIR_SOFT':'partition-air-soft'}),
    ]:
        picker.locator(opener).click()
        options = page.locator(f'{dialog} {group} button')
        assert options.evaluate_all('buttons => buttons.map(b => b.value)') == list(photos)
        for key, photo in photos.items():
            option = page.locator(f'{dialog} {group} button[value="{key}"]')
            img = option.locator('img')
            expect(img).to_have_attribute('src', re.compile(r'/wardrobe-layout-images/studio-'+photo+r'\.webp(?:\?.*)?$'))
            assert img.evaluate('async i => {await i.decode(); return i.naturalWidth===1024 && i.naturalHeight===1024}')
            option.press('Enter')
            expect(option).to_have_attribute('aria-pressed','true')
            expect(option).to_be_focused()
        page.locator(f'{dialog} header button').click()
        page.locator('#planner-assistant').click()
    page.locator('#planner-coupe').click()
    form=page.locator('#planner-assistant-dialog')
    expect(form.locator('[data-coupe-depth]')).to_contain_text('500 мм')
    form.locator('.assistant-steps button').nth(3).click()
    form.locator('[data-coupe-edit]').click()
    expect(page.locator('#ms161 [name=width]')).to_have_value('1764')
    page.locator('#ms161 [data-action=save]').click()
    form.get_by_role('button',name='Закрыть',exact=True).click()
    page.locator('#planner-assistant').click()
    picker.get_by_role('button',name='Комод',exact=True).click()
    page.get_by_role('button',name='ТВ-тумба',exact=True).click()
    form=page.locator('#planner-assistant-dialog')
    expect(field(form,'Ширина, мм')).to_have_value('1600')
    field(form,'Тип установки').select_option('wall')
    expect(field(form,'От пола до низа корпуса, мм')).to_have_value('300')
    button(form,'Закрыть').click()

    page.locator('#planner-assistant').click()
    picker.get_by_role('button',name='Письменный стол',exact=True).click()
    page.get_by_role('button',name='Шуфляды справа',exact=True).click()
    expect(form.get_by_role('heading',name='Письменный стол',exact=True)).to_be_visible()
    field(form,'Ширина, мм').fill('1400')
    field(form,'Выступ столешницы спереди, мм').fill('35')
    fitting=form.get_by_role('group',name='Направляющие шуфляд в тумбах')
    original=page.viewport_size
    try:
        for width,height in ((1440,900),(390,844)):
            page.set_viewport_size({'width':width,'height':height})
            assert fitting.locator('.drawer-system-grid').evaluate('''async grid => {
                const cards = [...grid.querySelectorAll('button')];
                await Promise.all(cards.map(b => {
                    const img = b.querySelector('img');
                    img.loading = 'eager';
                    return img.decode();
                }));
                const boxes = cards.map(b => b.getBoundingClientRect());
                return grid.scrollWidth <= grid.clientWidth+1 && boxes.every((box,i) => {
                    if ([...cards[i].children].some(child => child.getBoundingClientRect().bottom > box.bottom+1)) return false;
                    return !boxes.slice(i+1).some(other => box.left < other.right-1 && box.right > other.left+1 &&
                        box.top < other.bottom-1 && box.bottom > other.top+1);
                });
            }'''),width
    finally:
        page.set_viewport_size(original)
    guide=fitting.get_by_role('button',name='Blum LEGRABOX pure M',exact=True)
    expect(guide).to_be_enabled()
    guide.click()
    expect(guide).to_have_attribute('aria-pressed','true')
    button(form,'Далее').click()
    board=form.get_by_role('group',name='Днища и задние стенки шуфляд')
    button(board,'Найти материал').click()
    button(board,'QA ЛДСП · 16 мм').click()
    button(form,'Проверить по размерам').click()
    button(form,'Добавить в проект').click()
    expect(form).to_be_hidden()
    page.evaluate('()=>MF_PLANNER.bridge.save()')
    scene=Scene.model_validate(projects.projects[project_id]['scene'])
    selected=[i for i in scene.items if i.assistant_carcass and i.assistant_carcass.spec.desk]
    spec=selected[0].assistant_carcass.spec
    assert (spec.desk,spec.width,spec.deskOverhang)==('right',1400,35)
    assert [i.drawer_kit.system for i in selected if i.drawer_kit]==['legrabox-m']*3
    top=next(i for i in selected if i.item_id.endswith(':top'))
    front=max(i.z+i.depth/2 for i in selected if i.item_id.endswith('-face'))
    assert top.z+top.depth/2-front==35
    with page.expect_download() as downloaded:
        click_bazis_export(page)
    exported=json.loads(Path(downloaded.value.path()).read_text())['items']
    assert sorted(row['joint_part'] for row in exported if row.get('host_blank_id')==top.item_id)==['cam']*6+['dowel']*6
    assert sum(row.get('source_file')=='LEGRABOX_pure_M Уневерс.fr3d' for row in exported)==3
    page.reload(wait_until='domcontentloaded')
    page.locator('#planner-assistant').wait_for(state='attached')
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',project_id)
    page.evaluate('id=>MF_PLANNER.adapter.select(id)',selected[0].item_id)
    page.locator('#cabinet-edit').click()
    expect(form.get_by_role('heading',name='Письменный стол',exact=True)).to_be_visible()
    expect(field(form,'Ширина, мм')).to_have_value('1400')
    expect(field(form,'Выступ столешницы спереди, мм')).to_have_value('35')
    expect(guide).to_have_attribute('aria-pressed','true')
    field(form,'Выступ столешницы спереди, мм').fill('12')
    button(form,'Далее').click()
    button(form,'Проверить по размерам').click()
    button(form,'Применить изменения').click()
    page.evaluate('()=>MF_PLANNER.bridge.save()')
    revised=Scene.model_validate(projects.projects[project_id]['scene'])
    saved=next(i for i in revised.items if i.item_id==top.item_id)
    assert saved.assistant_carcass.spec.deskOverhang==12
    assert saved.z-saved.depth/2==top.z-top.depth/2
    page.locator('#cabinet-edit').click()
    button(form,'Шуфляды с двух сторон').click()
    expect(field(form,'Шуфляда над столешницей')).to_have_count(0)
    button(form,'AKS Slimbox Evolution · с доводчиком').click()
    expect(field(form,'Ширина, мм')).to_have_value('1600')
    button(form,'Далее').click()
    button(form,'Проверить по размерам').click()
    assert button(form,'Применить изменения').is_visible(),form.locator(':scope > [role="status"]').text_content()
    button(form,'Применить изменения').click()
    expect(form).to_be_hidden()
    page.evaluate('()=>MF_PLANNER.bridge.save()')
    double=Scene.model_validate(projects.projects[project_id]['scene'])
    desk=[i for i in double.items if i.assistant_carcass and i.assistant_carcass.spec.desk]
    root=saved.assistant_carcass.group_id
    assert all(i.assistant_carcass.group_id==root for i in desk)
    spec=desk[0].assistant_carcass.spec
    assert spec.desk=='both' and spec.clear_widths()==[380,768,380]
    assert [i.drawer_kit.system for i in desk if i.drawer_kit]==['slimbox']*6
    assert not spec.deskHutch and not any(':hutch:' in i.item_id for i in desk)
    with page.expect_download() as downloaded:
        click_bazis_export(page)
    exported=json.loads(Path(downloaded.value.path()).read_text())['items']
    assert sum(row.get('source_file')=='Направляющие.Slimbox Evolution  белый.Уневерс..fr3d' for row in exported)==6
    print('PASS desk and TV cards, guide grid at desktop and mobile, LEGRABOX, Slimbox in both pedestals and native export',flush=True)


def investor_furniture(page, projects, project_id):
    page.locator('#planner-assistant').click()
    page.locator('#planner-desk').click()
    assert page.locator('#planner-desk-center img').evaluate('async img=>{await img.decode();return new URL(img.src).pathname.endsWith("/studio-desk-center.webp")&&img.naturalWidth===800}')
    page.locator('#planner-desk-center').click()
    form=page.locator('#planner-assistant-dialog')
    field(form,'Ширина, мм').fill('1440')
    field(form,'Ширина тумбы, мм').fill('485')
    field(form,'Количество шуфляд').select_option('4')
    field(form,'Высота фасада 2 снизу, мм').fill('160')
    field(form,'Высота фасада 4 снизу, мм').fill('120')
    expect(form.get_by_text('Проёмы для ног 459 и 460 мм.')).to_be_visible()
    expect(field(form,'Высота фасада 1 снизу, мм')).to_have_attribute('placeholder','Авто · 161 мм')
    button(form,'Далее').click()
    button(form,'Проверить по размерам').click()
    button(form,'Добавить в проект').click()
    expect(form).to_be_hidden()
    page.evaluate('()=>MF_PLANNER.bridge.save()')
    assembly,saved,_=panels(projects,project_id)
    Scene.model_validate(projects.projects[project_id]['scene'])
    assert saved['deskPedestal']=={'width':485,'heights':[None,160,None,120]}

    page.reload(wait_until='domcontentloaded')
    page.locator('#planner-assistant').wait_for(state='attached')
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',project_id)
    page.evaluate('id=>MF_PLANNER.adapter.select(id)',assembly+':top')
    page.locator('#cabinet-edit').click()
    expect(field(form,'Ширина тумбы, мм')).to_have_value('485')
    expect(field(form,'Количество шуфляд')).to_have_value('4')
    expect(field(form,'Высота фасада 2 снизу, мм')).to_have_value('160')
    field(form,'Ширина тумбы, мм').fill('460')
    field(form,'Высота фасада 4 снизу, мм').fill('125')
    button(form,'Далее').click()
    button(form,'Проверить по размерам').click()
    button(form,'Применить изменения').click()
    expect(form).to_be_hidden()
    page.evaluate('()=>MF_PLANNER.bridge.save()')
    assert panels(projects,project_id)[0]==assembly
    design=Scene.model_validate(projects.projects[project_id]['scene']).items[0].assistant_carcass.spec
    assert design.deskPedestal.model_dump()=={'width':460,'heights':[None,160,None,125]}
    assert design.clear_widths()==[472,424,472]

    page.locator('#cabinet-edit').click()
    for key in ('top','bottom','left','right'):
        form.locator(f'[data-glue-panel="{key}"]').check()
    button(form,'Далее').click()
    button(form,'Проверить по размерам').click()
    button(form,'Применить изменения').click()
    page.evaluate('()=>MF_PLANNER.bridge.save()')
    _,design,desk_parts=panels(projects,project_id)
    Scene.model_validate(projects.projects[project_id]['scene'])
    assert (design['width'],design['height'])==(1440,750)
    assert {k for k,p in desk_parts.items() if p.get('blank_lamination')}=={'top','shelf-base-1','left','right'}
    assert all(p['blank_thickness_mm']==36 for p in desk_parts.values() if p.get('blank_lamination'))
    assert desk_parts['top']['elevation_mm']+desk_parts['top']['height']==750
    page.reload(wait_until='domcontentloaded')
    page.locator('#planner-assistant').wait_for(state='attached')
    page.evaluate('([id,part])=>MF_PLANNER.bridge.open(id).then(()=>MF_PLANNER.adapter.select(part))',[project_id,assembly+':top'])
    page.locator('#cabinet-edit').click()
    expect(form.locator('[data-glue-panel="left"]')).to_be_checked()
    form.locator('[data-glue-panel="left"]').uncheck()
    button(form,'Далее').click()
    button(form,'Проверить по размерам').click()
    button(form,'Применить изменения').click()
    page.evaluate('()=>MF_PLANNER.bridge.save()')
    _,_,desk_parts=panels(projects,project_id)
    Scene.model_validate(projects.projects[project_id]['scene'])
    assert desk_parts['left']['blank_thickness_mm']==18 and not desk_parts['left'].get('blank_lamination')

    templates=[
        ('drawers-3','Комод',[3],'floor'),
        ('drawers-4','Комод',[4],'floor'),
        ('bedside','Прикроватная тумба',[2],'floor'),
        ('hanging','Навесная тумба',[1,1],'wall'),
    ]
    for key,name,counts,installation in templates:
        page.locator('#planner-assistant').click()
        page.locator('#planner-dresser').click()
        assert page.locator(f'#planner-dresser-{key} img').evaluate(
            '(img,key)=>img.decode().then(()=>new URL(img.src).pathname.endsWith("/studio-dresser-"+key+".webp")&&img.naturalWidth===800)',key)
        page.locator('#planner-dresser-'+key).click()
        expect(field(form,'Название изделия')).to_have_value(re.compile('^'+name+' '))
        expect(field(form,'Тип установки')).to_have_value(installation)
        if installation=='wall':
            expect(form.locator('[data-hanger="116404"]')).to_have_attribute('aria-pressed','true')
            expect(form.locator('[data-hanger="106040"]')).to_be_disabled()
            expect(form.locator('[data-hanger="63467"]')).to_have_count(0)
        else:
            expect(form.locator('.mf-hangers')).to_have_count(0)
        if key=='drawers-3':
            for position in ('top','bottom','left','right'):
                form.locator(f'[data-glue-panel="{position}"]').check()
        finish(page,form)
        scene=Scene.model_validate(projects.projects[project_id]['scene'])
        created=scene.items[-1].assistant_carcass
        assert created.name.startswith(name)
        assert [bay.drawers for bay in created.spec.dresser.bays]==counts
        assert created.spec.dresser.installation==installation
        if key=='drawers-3':
            marked=[p for p in scene.items if p.assistant_carcass.group_id==created.group_id and p.blank_lamination]
            assert {p.item_id.rsplit(':',1)[-1] for p in marked}=={'left','right','bottom','top'}
            assert all(p.blank_thickness_mm==36 for p in marked)
    print('PASS center pedestal and four dresser presets, updated images, laminated parts, save and reopen',flush=True)


def move_panel(page, diagram, axis, mm, cancel=False, index=0):
    grip = diagram.locator(f'[data-dresser-drag="{axis}"]').nth(index)
    grip.scroll_into_view_if_needed()
    box = grip.bounding_box()
    scale = grip.evaluate('e=>Number(e.dataset.scale)*e.ownerSVGElement.getScreenCTM().a')
    x, y = box['x'] + box['width']/2, box['y'] + box['height']/2
    labels = diagram.locator(f'[data-mm="{axis}"] text')
    before = [int(value) for value in labels.all_text_contents()]
    page.mouse.move(x, y)
    page.mouse.down()
    try:
        dx, dy = (mm*scale, 0) if axis == 'width' else (0, -mm*scale)
        page.mouse.move(x+dx, y+dy, steps=4)
        after = [int(value) for value in labels.all_text_contents()]
        assert abs(after[index]-before[index]-mm) <= 1 and sum(before) == sum(after)
        assert before[:index] == after[:index] and before[index+2:] == after[index+2:]
        if cancel:
            page.keyboard.press('Escape')
    finally:
        page.mouse.up()
    expected = before if cancel else after
    expect(labels).to_have_text([str(value) for value in expected])
    return expected


def check_preview_layout(page, form):
    picture = form.locator('.wardrobe-live canvas')
    diagram = form.locator('.dresser-front-view svg')
    dimensions = form.locator('.assistant-drawing p').first
    original = page.viewport_size
    try:
        for width, height in ((1440, 900), (390, 844)):
            page.set_viewport_size({'width': width, 'height': height})
            form.locator('button[data-preview-mode="inside"]').click()
            expect(picture).to_be_visible()
            expect(diagram).to_be_hidden()
            form.locator('button[data-preview-mode="drawing"]').click()
            expect(picture).to_be_hidden()
            expect(diagram).to_be_visible()
            expect(dimensions).to_contain_text('Корпус')
            scheme, caption = [element.bounding_box() for element in (diagram, dimensions)]
            assert scheme and caption and scheme['y'] + scheme['height'] <= caption['y'] + 1, (width, scheme, caption)
            button(form, 'Развернуть схему').click()
            expanded = diagram.bounding_box()
            assert expanded and expanded['height'] > scheme['height'] + 25, (width, scheme, expanded)
            expect(picture).to_be_hidden()
            form.locator('button[data-preview-mode="inside"]').click()
            expect(picture).to_be_visible()
            expect(diagram).to_be_hidden()
            form.locator('button[data-preview-mode="drawing"]').click()
            button(form, 'Вернуться к анкете').click()
    finally:
        page.set_viewport_size(original)


def scenario(page, projects, project_id):
    page.locator('#planner-assistant').click()
    page.locator('#planner-dresser').click()
    page.locator('#planner-dresser-standard').click()
    form=page.locator('#planner-assistant-dialog')
    # Await the lazy questionnaire module before asserting the default value.
    field(form, 'Название изделия').wait_for(state='visible', timeout=45000)
    expect(field(form, 'Название изделия')).to_have_value('Комод 01')
    expect(form.locator('.wardrobe-live canvas')).to_be_visible()
    page.wait_for_function('''()=>MF_PLANNER.assistant.livePreview.studio?.decor?.root.children
        .some(m=>m.userData.visualOnly&&m.userData.support==='top')''',timeout=45000)
    form.locator('button[data-preview-mode="drawing"]').click()
    expect(form.locator('.dresser-front-view svg')).to_be_visible()
    form.locator('button[data-preview-mode="inside"]').click()
    expect(form.locator('.wardrobe-live canvas')).to_be_visible()
    print('PASS dresser with Tripo decor on its actual top, drawing and 3D',flush=True)
    form.get_by_text('Крепёж крышки, корпуса и стоек',exact=True).click()
    expect(field(form,'Крышка · крепёж')).to_have_value('cam_dowel')
    expect(field(form,'Дно · крепёж')).to_have_value('confirmat')
    form.get_by_text('Крепёж крышки, корпуса и стоек',exact=True).click()
    button(form,'Собрать самому').click()
    expect(field(form,'Количество секций')).to_have_value('1')
    button(form,'1. Корпус').click()
    button(form,'Пройти опрос').click()
    field(form,'Сколько нужно шуфляд?').select_option('3')
    proposal=form.locator('.layout-preview')
    portrait=proposal.locator('.questionnaire-studio')
    expect(portrait).to_be_visible(timeout=20000)
    expect(proposal.locator('svg')).to_be_hidden()
    button(proposal,'Показать закрытый вариант').click()
    expect(portrait).to_have_attribute('aria-label','Комод · с фасадами')
    expect(portrait).to_be_visible()
    closed=portrait.evaluate('(canvas) => canvas.toDataURL()')
    button(proposal,'Открыть наполнение').click()
    expect(portrait).to_have_attribute('aria-label','Комод · вид наполнения')
    expect(portrait).to_be_visible()
    assert portrait.evaluate('(canvas) => canvas.toDataURL()') != closed
    proposal.locator('[data-layout-view="drawing"]').click()
    expect(portrait).to_be_hidden()
    expect(proposal.locator('svg')).to_be_visible()
    button(form,'Применить результат опроса').click()
    expect(field(form,'Наполнение секции')).to_have_value('drawers')
    button(form,'Секция 2').click()
    expect(field(form,'Наполнение секции')).to_have_value('shelves')
    live=form.locator('.wardrobe-live')
    live.get_by_label('Шуфляда для просмотра',exact=True).select_option('0-1')
    expect(live.locator('output')).to_contain_text('Ход в просмотре')
    button(live,'Задвинуть шуфляду').click()
    form.locator('button[data-preview-mode="front"]').click()
    expect(form.locator('button[data-preview-mode="front"]')).to_have_attribute('aria-pressed','true')
    print('PASS dresser drawer in a different bay and swing front',flush=True)
    expect(live).to_be_visible()
    expect(form.locator('.assistant-drawing')).to_be_hidden()
    form.locator('button[data-preview-mode="drawing"]').click()
    expect(live).to_be_hidden()
    button(form,'С фасадами').click()
    diagram=form.locator('.dresser-front-view')
    closed=diagram.inner_html()
    button(form,'Вид наполнения').click()
    expect(diagram).to_be_visible()
    assert diagram.inner_html()!=closed
    check_preview_layout(page, form)
    move_panel(page, diagram, 'height', 15, cancel=True)
    move_panel(page, diagram, 'height', 22)
    # Leave space for the interior hangers when the same cabinet is shortened
    # by 150 mm and converted to a wall-mounted unit after reopening.
    heights = move_panel(page, diagram, 'height', -32, index=1)
    widths = move_panel(page, diagram, 'width', 16)
    finish(page,form)
    group,spec,parts=panels(projects,project_id)
    assert spec['dresser']['installation']=='floor' and parts['plinth']['height']==97
    assert spec['dresser']['bays'][1]['shelfGaps'] == heights[:-1]
    assert spec['dividerPositions'] == widths[:-1]
    assert spec['joints']==dict(top='cam_dowel',bottom='confirmat')
    assert spec['dividerJoints']==[dict(top='cam_dowel',bottom='cam_dowel')]
    assert 'door-section-1-right' in parts and 'drawer-0-2-face' in parts
    Scene.model_validate(projects.projects[project_id]['scene'])
    print('PASS manual entry, questionnaire, floor plinth, exterior drawers and automatic doors',flush=True)

    form=open_saved(page,project_id)
    form.get_by_text('Крепёж крышки, корпуса и стоек',exact=True).click()
    field(form,'Стойка 1 · крепление снизу').select_option('confirmat')
    field(form,'Тип установки').select_option('wall')
    expect(form.get_by_text('Накладные под цоколь',exact=True)).to_have_count(0)
    field(form,'Ширина, мм').fill('1600')
    field(form,'Высота корпуса, мм').fill('600')
    field(form,'Глубина корпуса, мм').fill('480')
    field(form,'От пола до низа корпуса, мм').fill('330')
    field(form,'Задняя стенка').select_option('perimeter')
    button(form,'Выбрать готовое наполнение').click()
    expect(form.locator('.dresser-presets img[src*="-wall-"]')).to_have_count(12)
    assert form.locator('.dresser-presets img').evaluate_all('''async imgs => {
        await Promise.all(imgs.map(img => {img.loading = 'eager'; return img.decode();}));
        return imgs.every(img => img.naturalWidth > 0);
    }''')
    expect(form.locator('.wardrobe-figure svg')).to_contain_text('От пола 330 мм')
    button(form,'Комод с нишей для техники').click()
    button(form,'Применить наполнение').click()
    button(form,'Скрытые PRIME · с доводчиком').click()
    form.get_by_text('Высоты фасадов шуфляд',exact=True).click()
    height=field(form,'Фасад 3 снизу, мм')
    height.fill('140')
    height.press('Tab')
    button(form,'Секция 2').click()
    field(form,'Вывод кабелей в задней стенке').select_option('center')
    height=field(form,'Высота открытой ниши в свету, мм')
    height.fill('220')
    height.press('Tab')
    button(form,'Секция 3').click()
    field(form,'Дверцы секции').select_option('left')
    button(form,'4. Фасады и ручки').click()
    form.locator('[data-handle-category="surface"]').click()
    form.locator('[data-handle-family="ak700"]').click()
    button(form,'Секция 1').click()
    form.locator('[data-handle-category="surface"]').click()
    form.locator('[data-handle-family="ak700"]').click()
    button(form,'Такая же ручка на всех шуфлядах тумбы').click()
    button(form,'1. Корпус').click()
    field(form,'Глубина корпуса, мм').fill('430')
    expect(form.locator('[data-rail-change]')).to_contain_text('450 → 400 мм')
    finish(page,form,update=True)
    final,spec,parts=panels(projects,project_id)
    assert final==group and spec['dresser']['installation']=='wall' and spec['backMount']['layout']=='perimeter'
    assert spec['dividerJoints'][0]==dict(top='cam_dowel',bottom='confirmat')
    assert 'feet' not in spec and 'plinth' not in parts and parts['left']['elevation_mm']==330
    assert spec['dresser']['bays'][0]['heights']==[None,None,140]
    assert [parts[f'drawer-0-{j}-face']['height'] for j in range(3)]==[216.5,216.5,140]
    assert [k for k in parts if k.startswith('door-section-')]==['door-section-2-left']
    scene=projects.projects[project_id]['scene']
    Scene.model_validate(scene)
    rows,_=ledger(scene)
    qty={r['article']:r['qty'] for r in rows}
    assert [qty[a] for a in ('113645','112644','116550')]==[3,2,4],qty
    with page.expect_download() as download:
        click_bazis_export(page)
    rows=json.loads(Path(download.value.path()).read_text())['items']
    lid=[r for r in rows if r.get('host_blank_id')==group+':top' and r.get('joint_part')]
    assert {r['joint_part'] for r in lid}=={'cam','dowel'}
    inside={r['joined_panel_id'] for r in lid if r['joint_part']=='cam'}
    assert {group+':left',group+':right',group+':divider-0',group+':divider-1'}==inside
    hinges=[r for r in rows if r.get('joined_panel_id')==group+':door-section-2-left' and r.get('article')=='112644']
    assert len(hinges)==2 and all(r['host_blank_id']==group+':divider-1' for r in hinges)
    rear=next(r for r in rows if r.get('blank_item_id')==group+':back')
    assert '800.5 мм, от низа корпуса 128 мм' in rear['production_note']
    print('PASS floating conversion, 3 bays, custom drawer height, rail refit, purchase list, cable mark and native divider hinges',flush=True)
    form=open_saved(page,project_id)
    expect(field(form,'Тип установки')).to_have_value('wall')
    expect(field(form,'От пола до низа корпуса, мм')).to_have_value('330')
    button(form,'3. Наполнение').click()
    form.locator('button[data-preview-mode="drawing"]').click()
    expect(form.locator('[data-dresser-section="1"]')).to_be_visible()
    form.locator('[data-dresser-section="1"]').focus()
    form.locator('[data-dresser-section="1"]').press('Enter')
    expect(field(form,'Вывод кабелей в задней стенке')).to_have_value('center')
    field(form,'Вывод кабелей в задней стенке').select_option('right')
    finish(page,form,update=True)
    after,spec,_=panels(projects,project_id)
    assert after==group and spec['dresser']['bays'][1]['cable']=='right'
    Scene.model_validate(projects.projects[project_id]['scene'])
    print('PASS reopen saved dresser, select a bay on the drawing, edit and save the same group',flush=True)


def photo_flow(page, projects, project_id):
    page.route('**/api/v2/3d-assistant/status',lambda route:route.fulfill(json={'available':True,'remaining':0,'photo_remaining':3}))
    body_material={'variant_id':'0e787608-e2db-4060-8aa2-ac4474b75cfb','name':'QA Белый','thickness':18,'kind':'material'}
    front_material={'variant_id':'bc62a5ca-01a0-4779-b6de-239a9606ca0a','name':'QA Дуб','thickness':18,'kind':'material'}
    page.route('**/api/v2/catalogue/materials?*',lambda route:route.fulfill(json={'items':[body_material,front_material]}))
    requests=[]

    def analyze(route):
        body=route.request.post_data_json
        requests.append(body)
        assert all(base64.b64decode(body[key]).startswith(b'\xff\xd8') for key in ('exterior','interior') if key in body)
        only_inside='exterior' not in body
        plan={'product':'desk' if only_inside else 'dresser','desk_layout':'both' if only_inside else None,
              'desk_hutch':only_inside,'door_count':2,'appearance':'Светлый корпус, фасады под дерево.',
              'sections':[{'shelves':2,'doors':1},{'drawers':3},{'shelves':2,'doors':1}] if not only_inside else []}
        route.fulfill(json={'state':'ready','remaining':3-len(requests),'plan':plan})

    page.route('**/api/v2/3d-assistant/photo-draft',analyze)
    page.reload(wait_until='domcontentloaded')
    page.locator('#planner-assistant').wait_for(state='attached')
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',project_id)
    page.locator('#studio-toggle-library').click()
    page.locator('[data-studio-tab="catalog"]').click()
    page.locator('[data-module-filter="ai"]').click()
    button(page.locator('[data-kitchen-catalogue-actions]'), 'Сделать по фото').click()
    photo=page.get_by_role('dialog',name='Сделать по фото')
    expect(photo.get_by_text('Пробных распознаваний по фото осталось: 3.')).to_be_visible()
    assert page.evaluate('()=>MF_PLANNER.adapter.items.length')==0
    viewport=page.viewport_size
    page.set_viewport_size({'width':390,'height':760})
    assert photo.evaluate('d=>d.scrollWidth<=d.clientWidth && d.getBoundingClientRect().right<=innerWidth')
    expect(button(photo,'Создать черновик')).to_be_in_viewport()
    page.set_viewport_size(viewport)
    field(photo,'Тип изделия').select_option('dresser')
    field(photo,'Размеры заданы для').select_option('carcass')
    field(photo,'Название изделия').fill('Комод в прихожую')
    for label,value in [('Ширина, мм','1240'),('Высота, мм','840'),('Глубина, мм','480')]:
        field(photo,label).fill(value)
    note='Комод справа, полки по краям и три шуфляды по центру.'
    field(photo,'Что учесть в наполнении').fill(note)
    for role,material in [('Корпус',body_material),('Фасады',front_material)]:
        picker=photo.get_by_role('group',name=role,exact=True)
        field(picker,'Артикул или декор').fill(material['name'])
        button(picker,'Найти').click()
        button(picker,material['name']+' · 18 мм').click()
    art=ROOT/'backend/v2/cabinet_assets/planner/wardrobe-layout-images/studio-dresser.webp'
    field(photo,'Внешний вид').set_input_files(art)
    field(photo,'Наполнение').set_input_files(art)
    expect(photo.locator('canvas')).to_have_count(2,timeout=20000)
    button(photo,'Создать черновик').click()
    form=page.locator('#planner-assistant-dialog')
    try:
        expect(form.get_by_text('Черновик по фото',exact=True)).to_be_visible(timeout=20000)
    except AssertionError as error:
        raise AssertionError(photo.locator('[role="status"]').text_content()) from error
    assert page.evaluate('()=>MF_PLANNER.adapter.items.length')==0
    assert set(requests[0])=={'request_id','exterior','interior','requested_type','dimensions','dimension_basis','layout_notes'}
    assert requests[0]['dimension_basis']=='carcass'
    assert requests[0]['requested_type']=='dresser' and requests[0]['layout_notes']==note
    assert requests[0]['dimensions']=={'width':1240,'height':840,'depth':480}
    expect(form.get_by_role('heading',name='Комод по фото',exact=True)).to_be_visible()
    expect(field(form,'Действие с комодом')).to_be_hidden()
    for label,value in [('Название изделия','Комод в прихожую'),('Ширина, мм','1240'),
                        ('Высота корпуса, мм','840'),('Глубина корпуса, мм','480')]:
        expect(field(form,label)).to_have_value(value)
    seeded=page.evaluate("""()=>{const f=MF_PLANNER.assistant.fields;return [
        ...Object.values(f.front.handles).map(p=>p.article),
        ...f.drawerBanks.filter(Boolean).flatMap(b=>b.faces.map(v=>v.handle?.article))];}""")
    assert seeded==['127170']*5
    button(form,'4. Фасады и ручки').click()
    form.locator('[data-handle-category="inset"]').click()
    form.locator('[data-handle-family="insetL"]').click()
    button(form,'Секция 3').click()
    form.locator('[data-handle-category="gola"]').click()
    form.locator('[data-handle-family="golaL"]').click()
    finish(page,form)
    _,spec,parts=panels(projects,project_id)
    assert spec['width']==1240 and [b['kind'] for b in spec['dresser']['bays']]==['shelves','drawers','shelves']
    assert spec['height']==840 and spec['depth']==480
    assert parts['left']['assistant_carcass']['name']=='Комод в прихожую'
    assert parts['left']['body_variant_id']==body_material['variant_id']
    assert parts['door-section-0-left']['body_variant_id']==front_material['variant_id']
    assert [face['handle']['article'] for bank in spec['drawerBanks'] if bank for face in bank['faces']]==['127170']*3
    assert sum(k.startswith('door-section-') for k in parts)==2
    assert parts['door-section-0-left']['blank_edge_pull']['article']=='67698'
    assert parts['top']['blank_gola_runs'][0]['article']=='118124'
    open_toolbar_menu(page, '.studio-menu')
    page.locator('#planner-photo-draft').click()
    expect(photo.get_by_text('Пробных распознаваний по фото осталось: 2.')).to_be_visible()
    field(photo,'Наполнение').set_input_files(art)
    button(photo,'Создать черновик').click()
    expect(form.get_by_role('heading',name='Письменный стол по фото',exact=True)).to_be_visible(timeout=20000)
    expect(field(form,'Шуфляда над столешницей')).to_have_count(0)
    assert set(requests[1])=={'request_id','interior'}
    button(form,'2. Материалы').click()
    button(form,'Проверить по размерам').click()
    button(form,'Добавить в проект').click()
    expect(form).not_to_be_visible()
    page.evaluate('()=>MF_PLANNER.bridge.save()')
    scene=Scene.model_validate(projects.projects[project_id]['scene'])
    desk=next(item.assistant_carcass.spec for item in scene.items if item.assistant_carcass.spec.desk)
    assert desk.desk=='both' and not desk.deskHutch
    assert [face.handle.article for bank in desk.drawerBanks if bank for face in bank.faces]==['127170']*6
    hardware,_=ledger(projects.projects[project_id]['scene'])
    assert sum(row['qty'] for row in hardware if row['article']=='127170')==9
    with page.expect_download() as downloaded:
        click_bazis_export(page)
    exported=json.loads(Path(downloaded.value.path()).read_text())['items']
    assert not any(':hutch:' in (part.get('host_blank_id') or '') for part in exported)
    print('PASS direct photo entry, measured dimensions, catalogue materials, default pulls, editable drafts and explicit apply',flush=True)


def wardrobe_photo_flow(page,projects,project_id,references=()):
    layouts=json.loads((ROOT/'tests/webgl/fixtures/photo-wardrobes.json').read_text())
    requests=[]
    page.route('**/api/v2/3d-assistant/status',lambda route:route.fulfill(json={'available':True,'remaining':0,'photo_remaining':3}))

    def analyze(route):
        body=route.request.post_data_json
        assert body['requested_type']=='wardrobe' and 'interior' in body and 'exterior' not in body
        layout=layouts[len(requests)]
        requests.append(body)
        route.fulfill(json={'state':'ready','remaining':3-len(requests),'plan':{
            'product':'wardrobe','door_count':None,'sections':[],'appearance':'Открытый шкаф.','wardrobe_layout':layout,
        }})

    page.route('**/api/v2/3d-assistant/photo-draft',analyze)
    page.reload(wait_until='domcontentloaded')
    page.locator('#planner-assistant').wait_for(state='attached')
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',project_id)
    photo=page.get_by_role('dialog',name='Сделать по фото')
    form=page.locator('#planner-assistant-dialog')
    art=ROOT/'backend/v2/cabinet_assets/planner/wardrobe-layout-images/studio-wardrobe.webp'
    for i,(shelves,banks) in enumerate([(9,[3]),(19,[4]),(15,[2,2])]):
        open_toolbar_menu(page, '.studio-menu')
        page.locator('#planner-photo-draft').click()
        field(photo,'Тип изделия').select_option('wardrobe')
        field(photo,'Наполнение').set_input_files(references[i] if references else art)
        if i==0:
            field(photo,'Ширина, мм').fill('250')
            button(photo,'Создать черновик').click()
            expect(photo.get_by_role('status')).to_contain_text('Для распознанного наполнения нужны')
            field(photo,'Ширина, мм').fill('1500')
            photo.get_by_text('Размеры каждого корпуса',exact=True).click()
            field(photo,'Корпуса слева направо, по одному в строке').fill('1500')
            button(photo,'Пересобрать черновик').click()
        else:
            photo.get_by_text('Размеры каждого корпуса',exact=True).click()
            field(photo,'Корпуса слева направо, по одному в строке').fill(str(min(2400,round(layouts[i]['aspect']*2.2))))
            button(photo,'Создать черновик').click()
        try:
            expect(form.get_by_role('heading',name='Шкаф по фото',exact=True)).to_be_visible(timeout=20000)
        except AssertionError as error:
            raise AssertionError((i,photo.locator('[role="status"]').all_text_contents())) from error
        expect(button(form,'3. Наполнение')).to_have_attribute('aria-current','step')
        expect(form.locator('.photo-reference canvas')).to_be_visible()
        expect(form.locator('.wardrobe-live canvas')).to_be_visible()
        expect(form.locator('.rod-target')).to_have_count(3)
        assert len(requests)==i+1
        built=page.evaluate("""()=>{const b=MF_PLANNER.assistant.previewBuilt;return {
           shelves:b.parts.filter(p=>p.key.startsWith('shelf-')).length,
           banks:b.drawerBanks.filter(Boolean).map(b=>b.faces.length),width:b.spec.width};}""")
        assert built['shelves']==shelves and built['banks']==banks
        if i==0:assert built['width']==1500
        if i<2:button(form,'Закрыть').click()

    finish(page,form)
    _,spec,parts=panels(projects,project_id)
    assert len(spec['rods'])==3 and spec['sections']==4
    assert len([k for k in parts if k.startswith('drawer-') and k.endswith('-face')])==4
    Scene.model_validate(projects.projects[project_id]['scene'])
    with page.expect_download() as downloaded:click_bazis_export(page)
    exported=json.loads(Path(downloaded.value.path()).read_text())['items']
    assert len([part for part in exported if part.get('wardrobe_rod')])==3
    assert len([part for part in exported if part.get('aks_kind')=='rail'])==8
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',project_id)
    page.locator('#cabinet-edit').click()
    expect(form).to_be_visible()
    button(form,'2. Наполнение').click()
    expect(form.locator('.rod-target')).to_have_count(3)
    print('PASS detailed wardrobe photos, edited dimensions without a second analysis, save, reopen and native export',flush=True)


def photo_cabinet_review(page,projects,project_id,reference=None):
    layout=json.loads((ROOT/'tests/webgl/fixtures/photo-wardrobes.json').read_text())[3]
    analyzed=[]
    page.route('**/api/v2/3d-assistant/status',lambda route:route.fulfill(json={
        'available':True,'remaining':0,'photo_remaining':None,'photo_unlimited':True}))

    def analyze(route):
        body=route.request.post_data_json
        analyzed.append(body)
        if 'interior' in body:
            plan={'product':'wardrobe','door_count':0,'sections':[],'appearance':'','wardrobe_layout':layout}
        else:
            plan={'product':'hallway','cabinets':[
                {'product':'wardrobe','share':500,'door_count':2,'sections':[]},
                {'product':'bench','share':200,'sections':[{'doors':0,'shelves':1}]},
                {'product':'tv','share':300,'sections':[{'drawers':2},{'doors':0,'shelves':0}]},
            ]}
        route.fulfill(json={'state':'ready','remaining':None,'plan':plan})

    page.route('**/api/v2/3d-assistant/photo-draft',analyze)
    page.reload(wait_until='domcontentloaded')
    page.locator('#planner-assistant').wait_for(state='attached')
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',project_id)
    photo=page.get_by_role('dialog',name='Сделать по фото')
    form=page.locator('#planner-assistant-dialog')
    art=reference or ROOT/'backend/v2/cabinet_assets/planner/wardrobe-layout-images/studio-wardrobe.webp'
    open_toolbar_menu(page, '.studio-menu')
    page.locator('#planner-photo-draft').click()
    expect(photo.get_by_text('Пробных распознаваний по фото',exact=False)).to_have_count(0)
    field(photo,'Наполнение').set_input_files(art)
    field(photo,'Ширина, мм').fill('1430')
    field(photo,'Высота, мм').fill('2200')
    field(photo,'Глубина, мм').fill('580')
    button(photo,'Создать черновик').click()
    cards=photo.locator('.photo-cabinet-card')
    expect(cards.locator('h4')).to_have_text(['Шкаф 1','Шкаф 2'])
    expect(cards.nth(1).locator('svg')).to_be_visible()
    expect(field(cards.nth(1),'Ширина, мм')).to_have_value('715')
    button(cards.nth(1),'Настроить').click()
    expect(form.locator('.photo-reference canvas')).to_be_visible()
    expect(form.locator('.rod-target')).to_have_count(1)
    form.locator('button[data-preview-mode="drawing"]').click()
    drawing=form.locator('.wardrobe-figure svg')
    small=drawing.bounding_box()['height']
    button(form,'Развернуть схему').click()
    assert drawing.bounding_box()['height']>small*1.5
    button(form,'Вернуться к анкете').click()
    for column,count in [(0,2),(1,4)]:
        target=form.locator(f'.niche-target[data-niche="0"][data-column="{column}"][data-opening="0"]').first
        target.focus()
        target.press('Enter')
        expect(field(form,'Количество шуфляд')).to_have_value(str(count))
    button(form,'5. Материалы').click()
    button(form,'Проверить по размерам').click()
    button(form,'Сохранить в черновике').click()
    expect(form).not_to_be_visible()
    assert page.evaluate('()=>MF_PLANNER.adapter.items.length')==0
    button(photo,'Добавить в проект').click()
    try:
        expect(photo).not_to_be_visible(timeout=12000)
    except AssertionError as error:
        raise AssertionError(photo.locator('[role="status"]').all_text_contents()) from error
    page.evaluate('()=>MF_PLANNER.bridge.save()')
    saved=projects.projects[project_id]['scene']
    Scene.model_validate(saved)
    groups={item['assistant_carcass']['group_id']:item['assistant_carcass'] for item in saved['items']}
    assert len(groups)==2
    assert sum(bool(group['spec'].get('nicheSplits')) for group in groups.values())==1
    with page.expect_download() as downloaded:click_bazis_export(page)
    exported=json.loads(Path(downloaded.value.path()).read_text(encoding='utf-8-sig'))['items']
    assert sum(part.get('aks_kind')=='rail' for part in exported)==12
    assert sum('wardrobe_rod' in part for part in exported)==3
    main=next(meta for meta in groups.values() if meta['spec'].get('nicheSplits'))
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',project_id)
    page.evaluate("id=>{MF_PLANNER.adapter.select(id+':left');MF_PLANNER.sync()}",main['group_id'])
    page.locator('#cabinet-edit').click()
    button(form,'2. Наполнение').click()
    expect(form.locator('.rod-target')).to_have_count(1)
    button(form,'Закрыть').click()

    open_toolbar_menu(page, '.studio-menu')
    page.locator('#planner-photo-draft').click()
    field(photo,'Внешний вид').set_input_files(art)
    photo.get_by_text('Размеры каждого корпуса',exact=True).click()
    field(photo,'Корпуса слева направо, по одному в строке').fill('940 × 2200 × 570\n520 × 440 × 380\n980 × 470 × 410')
    button(photo,'Создать черновик').click()
    expect(cards.locator('h4')).to_have_text(['Шкаф 1','Банкетка 1','ТВ-тумба 1'])
    assert analyzed[1]['cabinet_dimensions']==[{'width':w,'height':h,'depth':d}
        for w,h,d in [(940,2200,570),(520,440,380),(980,470,410)]]
    for i, width in enumerate(['940','520','980']):
        expect(field(cards.nth(i),'Ширина, мм')).to_have_value(width)
        try:
            expect(cards.nth(i).locator('svg')).to_be_visible()
        except AssertionError as error:
            raise AssertionError(cards.nth(i).get_by_role('status').text_content()) from error
    field(cards.nth(0),'Выбрать наполнение').select_option('shelves')
    field(cards.nth(0),'Ширина, мм').fill('920')
    field(cards.nth(0),'Ширина, мм').press('Enter')
    expect(photo.get_by_text('Общая ширина 2420 мм',exact=True)).to_be_visible()
    expect(button(photo,'Добавить в проект')).to_be_enabled()
    button(photo,'Добавить в проект').click()
    try:
        expect(photo).not_to_be_visible(timeout=12000)
    except AssertionError as error:
        raise AssertionError(photo.locator('[role="status"]').all_text_contents()) from error
    page.evaluate('()=>MF_PLANNER.bridge.save()')
    saved=projects.projects[project_id]['scene']
    Scene.model_validate(saved)
    groups={item['assistant_carcass']['group_id']:item['assistant_carcass'] for item in saved['items']}
    assert sorted(group['spec']['width'] for group in groups.values())==[520,715,715,920,980]
    media=next(group['spec'] for group in groups.values() if group['name']=='ТВ-тумба 1')
    assert media['dresser']['bays'][1]['cable']=='center'
    assert len(analyzed)==2
    print('PASS full photo access, editable per-cabinet drafts, split stacks 2 + 4, save, reopen and native export',flush=True)


def finished_photo_dimensions(page,projects,project_id):
    seen=[]
    page.route('**/api/v2/3d-assistant/status',lambda route:route.fulfill(json={
        'available':True,'remaining':0,'photo_unlimited':True,'photo_remaining':None}))
    layout={'aspect':500,'review':[],'sections':[{'width':1000,'shelves':[210],
        'rails':[{'opening':1,'height':920}],'splits':[],
        'drawers':[{'opening':0,'faces':[200,200],'kind':'internal'}]}]}

    def analyze(route):
        body=route.request.post_data_json
        seen.append(body)
        if body.get('requested_type')=='dresser':
            plan={'product':'dresser','sections':[{'doors':0,'shelves':2},{'doors':0,'drawers':3}]}
        elif 'interior' in body:
            plan={'product':'wardrobe','door_count':2,'sections':[],'wardrobe_layout':layout}
        else:
            plan={'product':'wardrobe','door_count':2,'sections':[],'cabinets':[
                {'product':'wardrobe','door_count':1,'share':500,'separate_carcass':None},
                {'product':'wardrobe','door_count':1,'share':500,'separate_carcass':False},
            ]}
        route.fulfill(json={'state':'ready','remaining':None,'plan':plan})

    page.route('**/api/v2/3d-assistant/photo-draft',analyze)
    page.reload(wait_until='domcontentloaded')
    page.locator('#planner-assistant').wait_for(state='attached')
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',project_id)
    photo=page.get_by_role('dialog',name='Сделать по фото')
    source=ROOT/'backend/v2/cabinet_assets/planner/wardrobe-layout-images/studio-wardrobe.webp'
    open_toolbar_menu(page, '.studio-menu')
    page.locator('#planner-photo-draft').click()
    expect(photo.get_by_text('JPG, PNG или WebP · до 12 МБ на снимок')).to_be_visible()
    photo.get_by_text('Пример подходящего снимка',exact=True).click()
    expect(photo.locator('.photo-upload-help img')).to_be_visible()
    photo.locator('.photo-upload-help img').evaluate('image=>image.decode()')
    expect(field(photo,'Размеры заданы для')).to_have_value('finished')
    field(photo,'Внешний вид').set_input_files(source)
    for label,value in [('Ширина, мм','1298'),('Высота, мм','2200'),('Глубина, мм','580')]:
        field(photo,label).fill(value)
    button(photo,'Создать черновик').click()
    cards=photo.locator('.photo-cabinet-card')
    expect(cards).to_have_count(1)
    expect(cards.get_by_text('Готовое изделие · 1298 × 2200 × 580 мм',exact=True)).to_be_visible()
    expect(cards.get_by_text('Корпус · 1298 × 2200 × 559 мм',exact=True)).to_be_visible()
    expect(field(cards,'Количество створок')).to_have_value('3')
    assert field(cards,'Количество створок').locator('option[value="2"]').count()==0
    expect(button(photo,'Добавить в проект')).to_be_enabled()
    field(cards,'Выбрать наполнение').select_option(label='Штанга и полка')
    expect(field(cards,'Количество створок')).to_have_value('3')
    cards.get_by_text('Состав и фурнитура',exact=True).click()
    expect(cards.get_by_text('Наполнение · полок 2 · штанг 2 · шуфляд 0',exact=True)).to_be_visible()
    expect(button(photo,'Добавить в проект')).to_be_enabled()
    button(cards,'Настроить').click()
    form=page.locator('#planner-assistant-dialog')
    expect(form.get_by_role('heading',name='Шкаф по фото',exact=True)).to_be_visible()
    expect(form.locator('.wardrobe-live canvas')).to_be_visible()
    form.locator('button[data-preview-mode="drawing"]').click()
    expect(form.locator('.wardrobe-live')).to_be_hidden()
    expect(form.get_by_role('button',name='Штанга AKS 22109, секция 1',exact=True)).to_be_visible()
    expect(form.get_by_role('button',name='Штанга AKS 22109, секция 2',exact=True)).to_be_visible()
    button(form,'Закрыть').click()
    button(photo,'К фото и размерам').click()
    field(photo,'Количество корпусов').select_option('2')
    button(photo,'Пересобрать черновик').click()
    expect(cards).to_have_count(2)
    assert len(seen)==1 and seen[0]['dimension_basis']=='finished'
    button(photo,'Закрыть').click()

    open_toolbar_menu(page, '.studio-menu')
    page.locator('#planner-photo-draft').click()
    field(photo,'Наполнение').set_input_files(source)
    for label,value in [('Ширина, мм','1000'),('Высота, мм','2200'),('Глубина, мм','580')]:
        field(photo,label).fill(value)
    button(photo,'Создать черновик').click()
    form=page.locator('#planner-assistant-dialog')
    expect(form.get_by_text('Готовое изделие · 1000 × 2200 × 580 мм',exact=True)).to_be_visible()
    button(form,'5. Материалы').click()
    button(form,'Проверить по размерам').click()
    expect(form.get_by_text('Наполнение · полок 1 · штанг 1 · шуфляд 2',exact=True)).to_be_visible()
    expect(form.get_by_text('арт. 22109',exact=False)).to_be_visible()
    expect(form.get_by_text('направляющие PRIME',exact=False)).to_be_visible()
    button(form,'Добавить в проект').click()
    expect(form).not_to_be_visible()
    page.evaluate('()=>MF_PLANNER.bridge.save()')
    Scene.model_validate(projects.projects[project_id]['scene'])
    _,spec,_=panels(projects,project_id)
    assert spec['depth']==559 and len(spec['rods'])==1
    with page.expect_download() as downloaded:click_bazis_export(page)
    rows=json.loads(Path(downloaded.value.path()).read_text(encoding='utf-8-sig'))['items']
    expect(page.locator('#status')).to_contain_text('Шкафов 1 · Позиций в файле '+str(len(rows)))
    assert all(row['cabinet_block']['id']==rows[0]['cabinet_block']['id'] for row in rows)

    open_toolbar_menu(page, '.studio-menu')
    page.locator('#planner-photo-draft').click()
    field(photo,'Тип изделия').select_option('dresser')
    field(photo,'Наполнение').set_input_files(source)
    for label,value in [('Ширина, мм','1100'),('Высота, мм','750'),('Глубина, мм','430')]:
        field(photo,label).fill(value)
    button(photo,'Создать черновик').click()
    expect(form.get_by_text('Готовое изделие · 1100 × 750 × 430 мм',exact=True)).to_be_visible()
    for article,height in [('112374',630),('88214',600),('86502',650)]:
        button(form,'1. Корпус').click()
        foot=form.locator(f'[data-foot="{article}"]')
        if not foot.is_visible():
            form.get_by_text('Накладные под цоколь',exact=True).click()
        foot.click()
        button(form,'5. Материалы').click()
        button(form,'Проверить по размерам').click()
        expect(form.get_by_text('Готовое изделие · 1100 × 750 × 430 мм',exact=True)).to_be_visible()
        expect(form.get_by_text(f'Корпус · 1100 × {height} × 389 мм',exact=True)).to_be_visible()
        expect(button(form,'Добавить в проект')).to_be_enabled()

    button(form,'1. Корпус').click()
    field(form,'Высота корпуса, мм').fill('640')
    button(form,'5. Материалы').click()
    button(form,'Проверить по размерам').click()
    expect(form.get_by_text('Готовое изделие · 1100 × 740 × 430 мм',exact=True)).to_be_visible()
    print('PASS finished photo dimensions after repeated foot changes, manual height, staggered rods, hinge alternatives and native block count',flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--live',action='store_true')
    args=parser.parse_args()
    def run(page, projects, project_id):
        if args.live:
            for name in ('desk-layout.mjs','dresser-layout.mjs','dresser-ui.mjs','furniture-picker.mjs','assistant-model.mjs','assistant-ui.mjs','assistant.css'):
                asset=page.request.get(ORIGIN+'/account/planner/'+name,max_redirects=0)
                assert asset.status==200 and asset.body()==(ROOT/'backend/v2/cabinet_assets/planner'/name).read_bytes(),name
        scenario(page,projects,project_id)
    exercise(args.live,run)
    exercise(args.live,furniture_menu)
    exercise(args.live,investor_furniture)
    exercise(args.live,photo_flow)
    exercise(args.live,wardrobe_photo_flow)
    exercise(args.live,photo_cabinet_review)
    exercise(args.live,finished_photo_dimensions)
