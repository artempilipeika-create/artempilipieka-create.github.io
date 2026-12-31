"""Exercise the published UI with in-memory projects and a synthetic board catalogue."""
from pathlib import Path
import argparse
import wardrobe_niche_smoke as browser
from playwright.sync_api import expect
from wardrobe_surround_smoke import button,field,install_plinth_feet,finish,reopen
from tests.webgl.navigation import click_bazis_export
import json
TOE='6140253e-7311-4fa8-abdb-2ac6957bc5a0'


def station(scene):
    from backend.v2.b3d_station import editable_input,project
    from backend.v2.constructor_document import render_document
    from backend.v2.three_d_api import Scene,normalized_project_scene
    from datetime import datetime,timezone
    normalized=normalized_project_scene(Scene.model_validate_json(Scene.model_validate(scene).model_dump_json()).model_dump(mode='json'))
    materials={i['body_variant_id']:dict(thickness=i['blank_thickness_mm'],name='QA '+str(i['body_variant_id'])[:6]) for i in normalized['items'] if i.get('body_variant_id')}
    doc=json.loads(render_document(dict(scene=normalized,project_name='QA',submitted_at=datetime.now(timezone.utc)),materials,editable_b3d=True))
    assert not editable_input(doc)
    return json.loads(project(doc))['items']


def smoke(page,projects,pid):
    page.set_default_timeout(46000)
    page.on('dialog',lambda msg:msg.accept())
    page.locator('#planner-assistant').click()
    page.locator('#planner-wardrobe').click()
    form=page.locator('#planner-assistant-dialog')
    field(form,'Ширина, мм').fill('900')
    install_plinth_feet(form)
    button(form,'Заподлицо').click()
    expect(field(form,'Отступ цоколя от корпуса, мм')).to_have_value('0')
    field(form,'Цвет цоколя').select_option('pick')
    toe=form.locator('[data-board="plinth"]')
    button(toe,'Найти материал').click()
    toe.locator('.assistant-material-results button').first.click()
    button(form,'3. Фасады').click()
    field(form,'Исполнение фасада').select_option('pair')
    button(form,'Размеры').click()
    field(form,'Нижний край фасада').select_option('floor')
    field(form,'Зазор от пола, мм').fill('12')
    button(form,'Тип фасада').click()
    field(form,'Тип фасада').select_option('Modus')
    form.locator('[data-modus-glass]').first.select_option('reeded-bronze')
    button(form,'Размеры').click()
    expect(form.locator('[data-floor-diagram] svg')).to_have_count(2)
    if button(form,'Чертёж').is_visible():
        button(form,'Чертёж').click()
        expect(form.locator('svg[data-view="fronts"] [data-reeded]')).to_have_count(1)
        form.locator('button[data-preview-mode="front"]').click()
        page.wait_for_function("""() => {const a=MF_PLANNER.assistant.livePreview;return [...a.entries.values()].some(e=>{let ok=false;e.group?.traverse(m=>{if(m.userData.modusFinish?.[2]&&m.material?.map?.repeat?.x>1)ok=true});return ok;});}""")
    expect(form.locator('[data-floor-diagram] [data-reeded-pane]')).to_have_count(2)
    assert not form.locator('[data-floor-diagram]').evaluate("e => /NaN|undefined|Infinity/.test(e.innerHTML)")
    finish(page,form)
    scene=projects.projects[pid]['scene']
    by_key={i['item_id'].split(':')[-1]:i for i in scene['items']}
    assert by_key['door-left']['elevation_mm']==by_key['door-right']['elevation_mm']==12
    assert by_key['plinth']['body_variant_id']==TOE
    assert by_key['plinth']['blank_edge_code']=='1111'
    rows=station(scene)
    assert any(r.get('modus_frame',{}).get('options',{}).get('glass')==['reeded-bronze'] for r in rows)
    assert len([r for r in rows if r.get('article')=='86502'])==6
    form=reopen(page,pid)
    button(form,'Цоколь').click()
    expect(field(form,'Цвет цоколя')).to_have_value('pick')
    expect(field(form,'Отступ цоколя от корпуса, мм')).to_have_value('0')
    field(form,'Отступ цоколя от корпуса, мм').fill('35')
    field(form,'Цвет цоколя').select_option('front')
    button(form,'3. Фасады').click()
    button(form,'Размеры').click()
    expect(field(form,'Зазор от пола, мм')).to_have_value('12')
    button(form,'Тип фасада').click()
    expect(form.locator('[data-modus-glass]').first).to_have_value('reeded-bronze')
    button(form,'Размеры').click()
    field(form,'Зазор от пола, мм').fill('15')
    finish(page,form,True)
    by_key={i['item_id'].split(':')[-1]:i for i in projects.projects[pid]['scene']['items']}
    assert by_key['plinth']['body_variant_id']==by_key['door-right']['body_variant_id']!=TOE
    assert by_key['door-left']['elevation_mm']==15
    assert by_key['bottom']['z']+by_key['bottom']['depth']/2-by_key['plinth']['z']-by_key['plinth']['depth']/2==35
    form=reopen(page,pid)
    button(form,'Опоры').click()
    form.get_by_text('Торцевые опоры',exact=True).click()
    form.locator('button[data-foot="118779"]').click()
    button(form,'3. Фасады').click()
    button(form,'Размеры').click()
    field(form,'Зазор от пола, мм').fill('5')
    finish(page,form,True)
    by_key={i['item_id'].split(':')[-1]:i for i in projects.projects[pid]['scene']['items']}
    assert 'plinth' not in by_key
    assert by_key['door-left']['elevation_mm']==5 and by_key['bottom']['elevation_mm']==10
    rows=station(projects.projects[pid]['scene'])
    form=reopen(page,pid)
    button(form,'3. Фасады').click()
    button(form,'Тип фасада').click()
    field(form,'Тип фасада').select_option('board')
    finish(page,form,True)
    with page.expect_download(timeout=60000) as downloaded:click_bazis_export(page)
    plain=json.loads(Path(downloaded.value.path()).read_text())['items']
    assert len([r for r in plain if r.get('article')=='118779'])==6
    assert len([r for r in rows if r.get('article')=='118779'])==6


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--live',action='store_true')
    args=parser.parse_args()
    browser.exercise(args.live,smoke,materials=[dict(variant_id=TOE,name='ЛДСП Кашемир',thickness=18,kind='material')])
    print('PASS floor elevations, ribbed glass, recessed/flush plinth, colour, M6, drilling and both exports')
