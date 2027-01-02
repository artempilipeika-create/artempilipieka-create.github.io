"""Create, edit, reopen and export standard kitchen cabinets in a synthetic project."""
import argparse
from collections import defaultdict
from datetime import date
import json
import os
from time import monotonic
from pathlib import Path

from playwright.sync_api import expect
from wardrobe_niche_smoke import exercise, ORIGIN, ROOT
from tests.webgl.navigation import click_bazis_export

MODELS = ('base-swing', 'base-sink', 'base-vitrine', 'wall-swing', 'wall-vitrine')


def wait_for_state(page, expression, arg=None):
    deadline = monotonic() + 15
    while not page.evaluate(expression, arg):
        if monotonic() >= deadline:
            raise AssertionError(expression)
        page.wait_for_timeout(75)


def check_hood_card(page):
    search=page.locator('#module-search')
    hood=page.locator('#module-catalogue [data-ai-kitchen="wall-hood"]')
    legacy=page.locator('#module-catalogue [data-bazis="bazis.0f723ea56bc9"]')
    expect(hood).to_have_count(1)
    assert hood.get_attribute('data-bazis') is None
    page.locator('#module-tabs [data-module-filter="wall"]').click()
    for query in ('вытяжка','Шкаф под вытяжку','воздуховод','ВМД2-600','ВМД2'):
        search.fill(query)
        expect(legacy).to_have_count(0)
        expect(hood).to_be_visible()
        expect(page.locator('#module-catalogue .mf3d-module:visible').first).to_have_attribute('data-ai-kitchen','wall-hood')
    count=page.evaluate('MF_PLANNER.adapter.items.length')
    hood.click()
    form=page.locator('#ai-kitchen-dialog')
    expect(form).to_be_visible()
    expect(form.locator('[name=upperFilling]')).to_have_value('hood')
    expect(form.locator('[name=hoodDiameter]')).to_have_value('160')
    expect(form.locator('[name=hoodHinge]')).to_have_value('both')
    expect(form.locator('footer .primary')).to_have_text('Построить короб до вентиляции')
    form.get_by_role('button',name='Закрыть',exact=True).click()
    assert page.evaluate('MF_PLANNER.adapter.items.length')==count
    for query in ('ВМД2-600. Под вытяжку без дна.fr3d','bazis.0f723ea56bc9'):
        search.fill(query)
        expect(legacy).to_have_count(0)
    search.fill('')
    page.locator('#module-tabs [data-module-filter="all"]').click()


def wall_dryer(page, projects, pid):
    """Use a new in-memory project. Only static assets come from the deployment in live mode."""
    from backend.v2.three_d_api import Scene
    from backend.v2.three_d_document import hardware_for

    page.locator('#studio-toggle-library').click()
    page.locator('[data-studio-tab="catalog"]').click()
    page.locator('[data-module-filter="ai"]').click()
    wall=page.locator('#module-tabs [data-module-filter="wall"]')
    search=page.locator('#module-search')
    stock=page.locator('#module-catalogue [data-bazis]:visible').filter(has_text='Верхний шкаф с сушкой')
    cabinet=page.locator('#module-catalogue [data-ai-kitchen="wall-dryer"]')
    wall.click()
    expect(stock).to_have_count(0)
    expect(cabinet).to_be_visible()
    search.fill('сушка')
    expect(stock).to_have_count(0)
    expect(cabinet).to_be_visible()
    search.fill('')
    page.locator('#module-scopes [data-catalogue-scope="mine"]').click()
    wall.click()
    expect(stock).to_have_count(2)
    expect(cabinet).to_be_hidden()
    for doors in ['1 дверь','2 двери']:
        expect(stock.filter(has_text=doors)).to_have_count(1)
    search.fill('сушка inox 2 двери')
    expect(stock).to_have_count(1)
    expect(stock).to_contain_text('2 двери · INOX')
    search.fill('')
    page.locator('[data-module-filter="ai"]').click()
    wall.click()
    search.fill('HUGO 600')
    expect(cabinet).to_be_visible()
    search.fill('')
    cabinet.click()
    form=page.locator('#ai-kitchen-dialog')
    expect(form).to_be_visible()
    expect(form.locator('[name=upperFilling]')).to_have_value('wall-dryer')
    expect(form.locator('[name=dryerArticle]')).to_have_value('38402')
    expect(form.locator('[name=dryerWidth] option[value="450"]')).to_have_count(0)
    assert '123861' not in cabinet.get_attribute('data-search')
    expect(form.locator('[name=dryerSeries] option')).to_have_count(6)
    expect(form.locator('[name=dryerGap]')).to_have_count(0)
    swing=form.locator('[name=swing]')
    expect(swing).to_have_value('left')
    # Changing the kit must never silently resize the cabinet.
    body=form.locator('[name=width]')
    body.fill('850')
    body.press('Tab')
    expect(form.locator('[name=dryerWidth]')).to_have_value('600')
    expect(form).to_contain_text('232 мм в свету')
    form.locator('[name=dryerSide]').select_option('left')
    # A 50 mm remainder cannot accommodate the post and side opening.
    expect(form.locator('[name=dryerWidth] option[value="800"]')).to_have_count(0)
    expect(body).to_have_value('850')
    expect(form.locator('[name=dryerWidth]')).to_have_value('600')
    expect(form.locator('[data-kitchen-wall-gaps]')).to_contain_text('Доступно для шкафа')
    expect(swing).to_have_value('pair')
    expect(swing).to_be_disabled()
    form.locator('[name=dryerWidth]').select_option('600')
    body.fill('600')
    body.press('Tab')
    expect(form.locator('[name=dryerSide]')).to_have_count(0)
    expect(swing).to_be_enabled()
    swing.select_option('right')
    original=form.locator('.ai-dryer-details table').inner_text()
    form.locator('[name=dryerSeries]').select_option('MOUNT')
    form.locator('[name=dryerArticle]').select_option('113272')
    assert form.locator('.ai-dryer-details table').inner_text()!=original
    page.wait_for_function('''()=>{
      const props=MF_PLANNER.aiKitchen.preview.studio?.decor?.root.children;
      return props&&['dryplates','glasses'].every(id=>props.some(m=>m.userData.visualOnly&&m.userData.interiorModel===id));
    }''',timeout=45000)
    form.locator('button[data-preview-mode="drawing"]').click()
    expect(form.locator('.ai-kitchen-drawing svg').first).to_be_visible()
    form.locator('[data-projection="front"]').click()
    form.locator('[data-tab="hardware"]').click()
    expect(form.locator('.mf-sheet').first).to_be_visible()
    expect(form.locator('[data-projection="front"]')).to_have_attribute('aria-pressed', 'true')
    form.locator('[data-tab="inside"]').click()
    expect(form.locator('.wardrobe-live')).to_be_hidden()
    form.locator('button[data-preview-mode="model"]').click()
    form.locator('[data-expand-preview]').click()
    expect(form.locator('.wardrobe-live canvas')).to_be_visible()
    page.keyboard.press('Escape')
    expect(form.locator('[data-expand-preview]')).to_have_attribute('aria-expanded','false')
    print('PASS kitchen preview, Tripo plates and glasses, drawing and zoom',flush=True)
    form.get_by_role('button',name='Добавить в проект',exact=True).click()
    expect(form).to_be_hidden()

    # Exercise the actual toolbar, pack and rack positions before the save.
    toggle=page.locator('#planner-interior')
    expect(toggle).to_have_text('Оживить интерьер')
    before=page.evaluate('()=>JSON.stringify(MF_PLANNER.adapter.items)')
    toggle.click()
    expect(toggle).to_have_text('Скрыть декор',timeout=45000)
    models=page.evaluate('()=>MF_PLANNER.scene.interior.root.children.map(m=>m.userData.interiorModel)')
    assert 'dryplates' in models and 'glasses' in models,models
    assert before==page.evaluate('()=>JSON.stringify(MF_PLANNER.adapter.items)')
    toggle.click()
    expect(toggle).to_have_text('Оживить интерьер')
    assert page.evaluate('()=>MF_PLANNER.scene.interior.root.children.length')==0
    toggle.click()
    expect(toggle).to_have_text('Скрыть декор')

    def reopen(sku, gap):
        page.evaluate('()=>MF_PLANNER.bridge.save()')
        scene=projects.projects[pid]['scene']
        Scene.model_validate(scene)
        left=next(it for it in scene['items'] if it['item_id'].endswith(':left'))
        spec=left['assistant_carcass']['spec']
        assert spec['kitchenDryer']=={'article':sku,'gap':gap} and spec['front']['offset']==130
        rows=[row for it in scene['items'] for row in hardware_for(it)[0] if row.get('article')==sku]
        assert len(rows)==1 and rows[0]['qty']==1
        page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid)
        wait_for_state(page, """([id,sku])=>MF_PLANNER.scene.entries.get(id)?.group.children.filter(
            m=>m.userData.wallDryer&&m.userData.article===sku).length===3""",[left['item_id'],sku])
        return scene['items'],left['item_id']

    items,side=reopen('113272',250)
    expect(toggle).to_have_text('Оживить интерьер')
    assert page.evaluate('()=>MF_PLANNER.scene.interior.root.children.length')==0
    print('Verified placement of plates and glasses, hide, save and reopen without decor',flush=True)
    assert [it['item_id'].split(':')[-1] for it in items if ':door-' in it['item_id']]==['door-right']
    assert not any(':shelf-' in i['item_id'] for i in items)
    page.evaluate("""id=>{const a=MF_PLANNER;a.adapter.select(id);
      a.scene.cabinetSelection=a.adapter.selected.assistant_carcass.group_id;a.sync();a.aiKitchen.edit('size')}""",side)
    manual=form.get_by_role('button',name='Ручной режим',exact=True)
    if manual.is_visible():manual.click()
    form.locator('[name=height]').fill('851')
    form.locator('[data-tab=inside]').click()
    expect(form.locator('[name=dryerGap]')).to_have_value('250')
    form.locator('[name=dryerGap]').fill('267')
    swing.select_option('pair')
    form.locator('[name=dryerSeries]').select_option('HUGO')
    form.locator('[name=dryerArticle]').select_option('113233')
    form.get_by_role('button',name='Применить изменения',exact=True).click()
    expect(form).to_be_hidden()
    items,_=reopen('113233',267)
    assert len([it for it in items if ':door-' in it['item_id']])==2
    assert not any(it['item_id'].endswith(':bottom') for it in items)
    shelf,=[it for it in items if ':shelf-' in it['item_id']]
    top=next(it for it in items if it['item_id'].endswith(':top'))
    assert top['elevation_mm']-shelf['elevation_mm']-18==267
    with page.expect_download() as downloaded:click_bazis_export(page)
    payload=json.loads(Path(downloaded.value.path()).read_text())
    dryer,=[row for row in payload['items'] if row.get('dryer_holes')]
    assert dryer['article']=='113233' and len(dryer['dryer_holes'])==5
    assert payload['minimum_importer']=='9.9.91'
    assert sum(len(row.get('hanger_rails',[])) for row in payload['items'])==2
    assert any(it.get('fitting_id')=='cabinet-hanger' for it in payload['items'])
    print('Wall dryer 720 / 851, hinge offset, clear shelf gap, one fitting and native export verified',flush=True)


def scenario(page, projects, pid):
    from backend.v2.three_d_api import Scene
    from backend.v2.kitchen_worktop import WORKTOP_ID
    from backend.v2.assistant_api import LightingEstimate
    from backend.v2.wardrobe_lighting_kit import lighting_quote

    def estimate(route):
        body=LightingEstimate.model_validate(route.request.post_data_json)
        route.fulfill(json=lighting_quote([r.model_dump() for r in body.runs],body.settings.model_dump()))
    page.route('**/api/v2/3d-assistant/lighting-estimate',estimate)

    room=page.locator('#planner-room-settings')
    room.locator('summary').click()
    expect(room.locator('#room-floor')).to_have_value('concrete')
    room.get_by_role('button',name='Вернуть сцену «Молочный и дуб»').click()
    expect(room.locator('#room-floor')).to_have_value('palette')
    expect(room.locator('#room-lighting')).to_have_value('palette')
    page.evaluate('()=>MF_PLANNER.bridge.save()')
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid)
    assert projects.projects[pid]['scene']['displaySettings']['renderRoomId']==1
    expect(room.locator('#room-floor option:checked')).to_contain_text('Дубовый пол')
    expect(room.locator('#room-lighting option:checked')).to_contain_text('Нейтральный')
    room.locator('summary').click()

    page.locator('#studio-toggle-library').click()
    page.locator('[data-studio-tab="catalog"]').click()
    page.locator('[data-module-filter="ai"]').click()
    expect(page.locator('#module-catalogue [data-ai-kitchen]:visible')).to_have_count(len(MODELS)+17,timeout=15000)
    check_hood_card(page)
    expect(page.locator('#module-catalogue [data-ai-kitchen="dryer"]')).to_have_count(0)
    drawer_unit=page.locator('#module-catalogue [data-ai-kitchen="base-drawer-unit"]')
    expect(drawer_unit).to_have_count(1)
    expect(page.locator('#module-catalogue').locator('[data-ai-kitchen="drawers-two"],[data-ai-kitchen="drawers-three"]')).to_have_count(0)
    covers=page.locator('#module-catalogue [data-ai-kitchen] img')
    expect(covers).to_have_count(len(MODELS)+17)
    assert covers.evaluate_all("""async images =>
        (await Promise.all(images.map(async img => {
            img.loading="eager";await img.decode();
            const id=img.closest('[data-ai-kitchen]').dataset.aiKitchen;
            const cover=id==='wall-corner'?id:'oak-'+id;
            const size=id==='wall-corner'?960:1008;
            return img.getAttribute('src')===`/account/planner/module-card-images/studio-${cover}.webp?v=20261222-kitchen-21`
                && img.naturalWidth===size && img.naturalHeight===size;
        }))).every(Boolean)""")
    expect(page.locator('[data-ai-kitchen="tall-cargo"]')).to_be_visible()
    expect(page.locator('[data-ai-kitchen="base-dishwasher"]')).to_be_visible()
    expect(page.locator('#module-catalogue [data-ai-kitchen="cargo"]')).to_have_count(0)
    for kind in ('base-basket','base-cargo','base-geo'):
        expect(page.locator(f'[data-ai-kitchen="{kind}"]')).to_have_count(1)
    form=page.locator('#ai-kitchen-dialog')
    cargo=page.locator('[data-ai-kitchen="base-cargo"]')
    assert all(term not in cargo.get_attribute('data-search') for term in ('105210','113503','flat line'))
    cargo.click()
    expect(form.locator('[data-basket^="113503-"]')).to_have_count(0)
    expect(form.locator('[data-basket="113501-left"]')).to_be_visible()
    expect(form.locator('[data-basket="113501-left"] img')).to_have_attribute('src','/account/planner/kitchen-option-images/pullout-113501.webp')
    form.locator('[name=pulloutWidth]').select_option('300')
    expect(form.locator('[data-basket="105210"]')).to_have_count(0)
    expect(form.locator('[data-basket="36029"]')).to_be_visible()
    form.get_by_role('button',name='Закрыть',exact=True).click()
    expect(form).to_be_hidden()
    custom='91518079-f405-4256-984c-c6a256c16960'
    page.route('**/api/v2/catalogue/materials?*',lambda route:route.fulfill(json={'items':[{'name':'Дуб для теста','variant_id':custom,'thickness':18,'kind':'material'}]}))

    def tab(id):
        form.locator('[data-tab="'+id+'"]').click()
    def fixing(index,code):
        return form.locator(f'[data-shelf-index="{index}"][data-shelf-fixing="{code}"]')
    def installed_handle(view,door,article,angle):
        wait_for_state(page, """([view,door,article,angle])=>{
          const v=view==='preview'?MF_PLANNER.aiKitchen.preview:MF_PLANNER.scene;
          const mesh=v.entries.get(door)?.group.children.find(n=>n.isMesh&&n.userData.frontAccessory&&n.userData.article===article);
          return Boolean(mesh?.visible&&Math.abs(mesh.rotation.z*180/Math.PI-angle)<.01);
        }""",[view,door,article,angle])
    def cabinet(model):
        return page.evaluate('id=>MF_PLANNER.adapter.items.find(p=>p.assistant_carcass?.spec.kitchenModel===id).assistant_carcass.group_id',model)
    def open_card(model):
        gid=cabinet(model)
        page.evaluate('id=>{const a=MF_PLANNER;a.adapter.select(id+":left");a.scene.cabinetSelection=id;a.sync()}',gid)
        page.locator('#studio-toggle-inspector').click()
        expect(form).to_be_visible()
        manual=form.get_by_role('button',name='Ручной режим',exact=True)
        if manual.is_visible():manual.click()
    def save():
        form.get_by_role('button',name='Применить изменения').click()
        expect(form).to_be_hidden()
        page.evaluate('()=>MF_PLANNER.bridge.save()')
        scene=projects.projects[pid]['scene'];Scene.model_validate(scene)
        return scene
    for key in MODELS:
        page.locator('[data-ai-kitchen="'+key+'"]').click()
        expect(form).to_be_hidden()
        wait_for_state(page, 'key=>MF_PLANNER.adapter.items.some(p=>p.assistant_carcass?.spec.kitchenModel===key)',key)
    bottoms=page.evaluate("""()=>MF_PLANNER.adapter.items.filter(it=>it.assistant_carcass?.spec.kitchenModel.startsWith('base-')
      &&it.item_id===it.assistant_carcass.group_id+':bottom').map(it=>[it.countertopMaterialId,it.countertopThicknessMm])""")
    assert bottoms==[[WORKTOP_ID,38]]*3
    page.evaluate("()=>MF_PLANNER.workspace.panel('left',false)")
    # Use the actual scene raycast and a physical click. Sidebar and popup must not compete.
    point=page.evaluate("""()=>{const view=MF_PLANNER.scene,r=view.canvas.getBoundingClientRect();
      for(let y=r.top+40;y<r.bottom-30;y+=12)for(let x=r.left+90;x<r.right-90;x+=12){
        const id=view.pick(x,y)?.id;
        if(id&&MF_PLANNER.adapter.items.some(i=>i.item_id===id&&i.assistant_carcass?.spec.kitchenModel)&&document.elementFromPoint(x,y)===view.canvas)return {x,y};}
      throw Error('No visible cabinet in the technical view');}""")
    page.mouse.click(point['x'],point['y']);expect(form).to_be_visible()
    assert not page.evaluate('MF_PLANNER.workspace.right')
    form.get_by_role('button',name='Закрыть',exact=True).click()
    open_card('base-swing')
    form.get_by_label('Ширина корпуса').fill('750')
    expect(form.get_by_role('button',name='Применить изменения')).to_be_disabled()
    expect(form.locator('[data-kitchen-wall-gaps]')).to_contain_text('Доступно для шкафа')
    form.get_by_label('Ширина корпуса').fill('600')
    form.get_by_role('button',name='900 мм').click()
    form.locator('[name=heightScope]').select_option('row')
    tab('inside')
    shelf_photo=form.locator('.kitchen-picture-choices').get_by_role('button',name='3',exact=True)
    assert shelf_photo.locator('img').evaluate('async i=>{await i.decode();return i.naturalWidth===800}')
    shelf_photo.click()
    expect(form.locator('[name=shelves]')).to_have_value('3')
    assert form.locator('[data-shelf-index="1"]').count()==3
    assert fixing(1,'cam_dowel').locator('img').count()==2
    viewport=page.viewport_size
    for size in (viewport,{'width':390,'height':760}):
        page.set_viewport_size(size)
        expect(form.get_by_role('navigation').get_by_role('button',name='Ручки',exact=True)).to_be_in_viewport()
        metrics=form.evaluate(r"""d=>{
           const b=d.querySelector('.ai-kitchen-body'),nav=d.querySelector('nav');
           b.scrollTop=0;const top=nav.getBoundingClientRect().top;b.scrollTop=b.scrollHeight;
           function lum(rgb){const [r,g,b]=rgb.match(/\d+/g).slice(0,3).map(v=>v/255).map(v=>v<=0.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b;}
           const ratios=Array.from(nav.children,n=>{const s=getComputedStyle(n),a=lum(s.color),b=lum(s.backgroundColor);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);});
           return {shift:nav.getBoundingClientRect().top-top,ratios,scroll:b.scrollTop};
        }""")
        assert metrics['shift']==0 and min(metrics['ratios'])>=4.5,metrics
        if size['width']==390:assert metrics['scroll']>0
    page.set_viewport_size(viewport)
    form.locator('[name=fixingScope]').select_option('cabinet');fixing('all','95388').click()
    form.locator('[name=fixingScope]').select_option('one');fixing(1,'cam_dowel').click()
    expect(fixing(0,'95388')).to_have_attribute('aria-pressed','true')
    tab('hardware');form.get_by_text('Накладные под цоколь',exact=True).click()
    form.locator('[data-foot="107270"]').click()
    assert form.locator('[data-foot]').count()>30
    form.locator('[data-hinge-brand="Blum"]').click()
    form.get_by_label('Модель петли',exact=True).select_option('71B3550')
    assert form.locator('.kitchen-current-product img').first.get_attribute('src')
    form.get_by_role('button',name='Ручки на фасаде',exact=True).click()
    expect(form.get_by_role('button',name='Ручки',exact=True)).to_have_attribute('aria-current','step')
    expect(form.get_by_label('Тип ручки')).to_have_value('all')
    expect(form.get_by_label('Модель ручки',exact=True)).to_have_value('118124')
    form.get_by_label('Тип ручки').select_option('rail')
    expect(form.get_by_role('heading',name='Рейлинговые ручки AKS')).to_be_visible()
    form.get_by_label('Межосевое расстояние').select_option('320')
    rail=form.get_by_label('Модель ручки',exact=True);rail.select_option('89080')
    assert form.locator('.kitchen-current-product img').evaluate('async i=>{await i.decode();return i.naturalWidth>0}')
    installed_handle('preview','questionnaire-preview:door-left','89080',90)
    form.get_by_label('Положение ручки').select_option('horizontal')
    installed_handle('preview','questionnaire-preview:door-left','89080',0)
    tab('materials')
    form.get_by_role('button',name='Закрыть двери').click()
    wait_for_state(page, '()=>MF_PLANNER.aiKitchen.preview.motion.door === 0')
    form.locator('.wardrobe-live canvas').scroll_into_view_if_needed()
    part_point=page.evaluate("""()=>{const v=MF_PLANNER.aiKitchen.preview,r=v.canvas.getBoundingClientRect();
      const id='questionnaire-preview:door-left',g=v.entries.get(id).group;
      const point=v.camera.position.clone();
      for(const y of [0.30,0.42,0.18])for(const x of [0,-.06,.06]){
        g.localToWorld(point.set(x,y,.015)).project(v.camera);
        const px=r.left+(1+point.x)*r.width/2,py=r.top+(1-point.y)*r.height/2;
        if(document.elementFromPoint(px,py)!==v.canvas)continue;
        v.ray.setFromCamera(point,v.camera);
        const hit=v.ray.intersectObject(v.model,true).find(h=>h.object.visible&&h.object.isMesh);
        if(hit?.object.userData.itemId===id)return [px,py];
      }
      return null;
    }""")
    assert part_point, 'The closed left door must have a clickable surface'
    page.mouse.click(*part_point)
    expect(form.locator('[name=part]')).to_have_value('door-left')
    wait_for_state(page, '()=>MF_PLANNER.aiKitchen.preview.outline.visible')
    form.locator('[name=part]').select_option('left')
    form.get_by_label('Поиск · Боковина левая').fill('Дуб')
    form.get_by_role('button',name='Дуб для теста · 18 мм').click()
    scene=save()
    installed_handle('scene',cabinet('base-swing')+':door-left','89080',0)
    open_card('wall-vitrine');tab('handles');expect(form.get_by_text('Витрина Z1 открывается за алюминиевую рамку.')).to_be_visible()
    # The 2700 mm room leaves 1240 mm above the default 860 + 600 mm datum.
    tab('light');expect(form.locator('[role=status]')).to_contain_text('1231 мм')
    tab('inside');form.locator('[name=shelf-0]').select_option('board');fixing(0,'confirmat').click()
    form.locator('[name=shelf-1]').select_option('8');scene=save()
    open_card('base-vitrine');tab('inside');form.locator('[name=shelf-0]').select_option('board');save()
    open_card('base-sink');tab('inside');expect(form.get_by_label('Ширина мойки')).to_have_value('500')
    form.get_by_label('Исполнение мойки').select_option('black');scene=save()
    groups=defaultdict(list)
    for p in scene['items']:groups[p['assistant_carcass']['spec']['kitchenModel']].append(p)
    assert set(groups)==set(MODELS)
    for model in MODELS[:3]:
        first=groups[model][0];s=first['assistant_carcass']['spec']
        bottom=next(i for i in groups[model] if i['item_id'].endswith(':bottom'))
        # The 900 mm preset used 100 mm feet. The 120 mm feet raise the unchanged body.
        assert s['height']+bottom['elevation_mm']==920
        if model=='base-swing':
            assert (s['height'],bottom['elevation_mm'])==(800,120)
    assert next(i for i in groups['base-swing'] if i['item_id'].endswith(':left'))['body_variant_id']==custom
    assert not any(i['item_id'].endswith(':back') for i in groups['base-sink'])
    assert next(i for i in groups['base-sink'] if i['item_id'].endswith(':bottom'))['worktop_fixture']['finish']=='black'
    open_card('wall-swing');tab('inside');form.locator('[name=fixingScope]').select_option('project')
    fixing('all','confirmat').click();scene=save()
    assert scene['kitchenShelfFixing']=='confirmat'
    boards=[it for it in scene['items'] if (it.get('blank_shelf') or '').startswith('board/')]
    assert len(boards)==8 and all(it['blank_shelf']=='board/confirmat' for it in boards), boards
    assert any(it.get('blank_shelf')=='8/48846' for it in scene['items'])
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid)
    wait_for_state(page, "()=>MF_PLANNER.adapter.state.kitchenShelfFixing==='confirmat'")
    open_card('base-swing');tab('inside');expect(form.locator('[name=shelves]')).to_have_value('3')
    expect(fixing(1,'confirmat')).to_have_attribute('aria-pressed','true')
    tab('handles');expect(form.get_by_label('Положение ручки')).to_have_value('horizontal')
    expect(form.get_by_label('Модель ручки',exact=True)).to_have_value('89080')
    installed_handle('preview','questionnaire-preview:door-left','89080',0)
    form.get_by_role('button',name='Закрыть',exact=True).click()
    with page.expect_download() as event:click_bazis_export(page)
    export=json.loads(Path(event.value.path()).read_text());rows=export['items']
    if os.environ.get('MF_AI_KITCHEN_EXPORT'):Path(os.environ['MF_AI_KITCHEN_EXPORT']).write_text(json.dumps(export,ensure_ascii=False))
    assert sum(bool(r.get('wardrobe_lira')) and r.get('span_mm')==1231 for r in rows)==2
    assert sum(bool(r.get('wardrobe_z1_front')) for r in rows)==4
    assert any(r.get('article')=='71B3550' and r.get('wardrobe_blum_part')=='hinge' for r in rows)
    assert any(r.get('wardrobe_catalogue_pull') and r['article']=='89080' and r['handle_roll_deg']==0 and r['host_blank_id']==cabinet('base-swing')+':door-left' for r in rows)
    assert any(p['size']=={'x':1800,'y':38,'z':600} for r in export['kitchen_production']['runs'] for p in r['parts'])
    page.goto(ORIGIN+'/constructor?catalog=ai',wait_until='domcontentloaded')
    page.locator('#ai-kitchen-dialog').wait_for(state='attached')
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid)
    expect(page.locator('[data-module-filter="ai"]')).to_have_attribute('aria-pressed','true')
    open_card('base-swing');tab('handles')
    form.get_by_label('Тип ручки').select_option('monblan')
    form.get_by_label('Модель ручки',exact=True).select_option('92253')
    tab('body');form.get_by_label('Задняя стенка',exact=True).select_option('quarter')
    form.get_by_label('Боковина с четвертью').select_option('both')
    scene=save()
    door=next(x for x in scene['items'] if x['item_id']==cabinet('base-swing')+':door-left')
    assert door['assistant_carcass']['spec']['front']['handles']['door-left']['article']=='92253'
    assert door['assistant_carcass']['spec']['backMount']['layout']=='both'
    open_card('base-swing');tab('handles');form.get_by_label('Тип ручки').select_option('gola')
    form.get_by_label('Модель ручки',exact=True).select_option('118124');scene=save()
    assert next(x for x in scene['items'] if x['item_id']==door['item_id'])['assistant_carcass']['spec']['front']['topProfile']
    # One catalogue card provides both drawer counts.
    page.evaluate("""async()=>{const a=MF_PLANNER,s=a.bridge.snapshot();s.scene.items=[];
      s.scene.selected_item_id=null;s.selectedId=null;await a.bridge.loadSnapshot(s,a.bridge.projectMeta());}""")
    page.evaluate("()=>MF_PLANNER.workspace.panel('left',true)")
    drawer_unit.click()
    wait_for_state(page, "()=>MF_PLANNER.adapter.items.some(i=>i.assistant_carcass?.spec.kitchenModel==='base-drawer-unit')")
    open_card('base-drawer-unit');tab('inside')
    count=form.get_by_label('Количество шуфляд',exact=True)
    expect(count).to_have_value('2')
    count.select_option('3');scene=save()
    drawer_prefix=cabinet('base-drawer-unit')+':drawer-0-'
    assert sum(i['item_id'].startswith(drawer_prefix) and i['item_id'].endswith('-face') for i in scene['items'])==3
    # Start a separate empty room to exercise saved native filling sources at 820 mm.
    page.evaluate("""async()=>{const a=MF_PLANNER,s=a.bridge.snapshot();s.scene.items=[];
      s.scene.plinths=[];s.scene.selected_item_id=null;s.selectedId=null;await a.bridge.loadSnapshot(s,a.bridge.projectMeta());}""")
    page.evaluate("()=>MF_PLANNER.workspace.panel('left',true)")
    fill=page.locator('#kitchen-filling-dialog')
    def edit_filling(item):
        page.evaluate('id=>{MF_PLANNER.adapter.select(id);MF_PLANNER.workspace.panel("right",true)}',item)
        expect(fill).to_be_visible()
    def save_fill():
        fill.get_by_role('button',name='Применить изменения').click()
        expect(fill).to_be_hidden()
        page.evaluate('()=>MF_PLANNER.bridge.save()')
        Scene.model_validate(projects.projects[pid]['scene'])
    ids={}
    for kind in ['drawers-three','drawers-two','dryer','cargo']:
        page.evaluate("()=>MF_PLANNER.workspace.panel('left',true)")
        # Removed catalogue cards still need their original editor for saved projects.
        page.evaluate('kind=>MF_PLANNER.aiKitchen.filling.add(kind)',kind)
        wait_for_state(page, 'k=>MF_PLANNER.adapter.selected?.kitchenFilling?.kind===k',kind)
        ids[kind]=page.evaluate('MF_PLANNER.adapter.selected.item_id')
        if kind in ('cargo','dryer'):
            wait_for_state(page, """id=>{
              const {adapter,scene}=MF_PLANNER,it=adapter.items.find(x=>x.item_id===id);
              const plan=MF_ACCESSORIES.plans(adapter.state).find(p=>p.members.includes(id));
              const part=plan?.parts[0];let meshes=0;
              scene.scene.traverse(m=>{if(m.isMesh&&m.userData.productionPart==='plinth'&&m.userData.part?.part_id===part?.part_id)meshes++;});
              return meshes===1&&plan.position.y===0&&part.size.y===(it.legHeightMm??it.base_height)-3&&part.size.z===18;
            }""",ids[kind])
        edit_filling(ids[kind])
        if kind=='cargo':
            photo=fill.locator('.kitchen-picture-choices').get_by_role('button',name='NORWING',exact=True)
            assert photo.locator('img').evaluate('async i=>{await i.decode();return i.naturalWidth===800}')
            photo.click()
            expect(fill.get_by_label('Комплект карго',exact=True)).to_have_value('norwing')
        fill.locator('[data-tab=handles]').click()
        sku='68421' if kind=='drawers-two' else '92253'
        fill.get_by_label('Модель ручки',exact=True).select_option(sku)
        if kind=='drawers-three':
            fill.locator('[data-tab=body]').click()
            fill.get_by_label('Задняя стенка',exact=True).select_option('quarter')
        save_fill()
        wait_for_state(page, '([id,sku])=>MF_PLANNER.scene.entries.get(id)?.group.children.some(m=>m.userData.article===sku)',[ids[kind],sku])
    for kind in ['drawers-two','dryer','cargo']:
        edit_filling(ids[kind]);fill.locator('[data-tab=handles]').click();fill.get_by_label('Модель ручки',exact=True).select_option('gola')
        save_fill()
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid)
    wait_for_state(page, 'id=>MF_PLANNER.adapter.items.some(x=>x.item_id===id&&x.kitchenFilling?.pull==="92253")',ids['drawers-three'])
    with page.expect_download() as downloaded:click_bazis_export(page)
    payload=json.loads(Path(downloaded.value.path()).read_text())
    expected={it['bazis_id'] for it in projects.projects[pid]['scene']['items'] if it.get('kitchenFilling')}
    assert len(expected)==4 and len([r for r in payload['items'] if r.get('bazis_id') in expected])==4
    custom=next(r for r in payload['items'] if (r.get('construction') or {}).get('kitchen_filling',{}).get('pull')=='92253')['construction']
    assert next(p for p in custom['hardware']['items'] if p.get('article')=='92253')['quantity']==3
    assert any(p['machining'] for p in custom['adjusted_panels'])
    assert any((r.get('construction') or {}).get('pullout_dryer') for r in payload['items'])
    assert any((r.get('construction') or {}).get('cargo') for r in payload['items'])
    exported_plinths=[p['part_id'] for r in payload['items'] if r.get('construction',{}).get('key')=='row.plinth'
                      for p in r['construction']['parts']]
    for cabinet_id in (ids['cargo'],ids['dryer']):
        part_id=page.evaluate('id=>MF_ACCESSORIES.plans(MF_PLANNER.adapter.state).find(p=>p.members.includes(id))?.parts[0]?.part_id',cabinet_id)
        assert exported_plinths.count(part_id)==1
    saved=projects.projects[pid]['scene']
    native={it['item_id']:it for it in saved['items']}
    assert all(native[key]['countertopMaterialId']==WORKTOP_ID for key in ids.values())
    # Reopen a legacy project with an empty, an explicitly selected, and a disabled worktop.
    native[ids['drawers-three']]['countertopMaterialId']=None
    native[ids['drawers-two']]['countertopMaterialId']='91518079-f405-4256-984c-c6a256c16960'
    native[ids['cargo']]['countertopEnabled']=False
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid)
    wait_for_state(page, """([a,b,c,defaultId])=>{
      const planner=MF_PLANNER, parts=[];
      planner.scene.scene.traverse(m=>{if(m.isMesh&&m.userData.part?.role==='counter')parts.push(m);});
      const stone=parts.find(m=>m.userData.part.module_ids.includes(a));
      const other=parts.find(m=>m.userData.part.module_ids.includes(b));
      return stone?.material.userData.variantId===defaultId && stone.material.map?.image?.naturalWidth>0
        && stone.userData.part.thickness===38 && other?.material.userData.variantId==='91518079-f405-4256-984c-c6a256c16960'
        && !parts.some(m=>m.userData.part.module_ids.includes(c));}""",
      [ids['drawers-three'],ids['drawers-two'],ids['cargo'],WORKTOP_ID])
    assert len(page.evaluate('MF_PLANNER.bridge.estimatePreview()'))>2000
    print('PASS exact marble texture in render preview, legacy fallback, manual selection and disabled countertop')
    print('PASS four native fillings, custom handles, Gola, rear fitting, persisted scene and native export')
    edit_filling(ids['drawers-two'])
    fill.get_by_role('button',name='Настроить Blum LEGRABOX').click()
    custom=page.locator('#ai-kitchen-dialog')
    first=custom.locator('.drawer-system-cards').first
    first.locator('summary').click()
    first.locator('[data-drawer-system="legrabox-m"]').click()
    expect(first.locator('[data-drawer-system="legrabox-m"]')).to_have_attribute('aria-pressed','true')
    custom.get_by_role('button',name='Применить изменения').click()
    expect(custom).to_be_hidden()
    page.evaluate('()=>MF_PLANNER.bridge.save()')
    scene=Scene.model_validate(projects.projects[pid]['scene'])
    drawers=[it for it in scene.items if it.drawer_kit and it.assistant_carcass and str(it.assistant_carcass.group_id)==ids['drawers-two']]
    assert len(drawers)==1 and drawers[0].drawer_kit.system=='legrabox-m' and drawers[0].blank_thickness_mm==16
    print('PASS five cabinets, physical click, row heights, shelf fixings, mixed materials, sink, saved project and Z1 export')



def check_orbit_quality(page):
    start = page.evaluate("""() => {
        const scene=MF_PLANNER.scene, rect=scene.canvas.getBoundingClientRect();
        let point;
        for (let y=rect.top+90; !point && y<rect.bottom-60; y+=45) {
            for (let x=rect.left+90; x<rect.right-100; x+=45) {
                if (document.elementFromPoint(x,y)===scene.canvas && !scene.pick(x,y)) {point=[x,y];break;}
            }
        }
        if (!point) throw Error('No free space for an orbit gesture');
        const frames=[], original=scene.render;
        const position=scene.camera.position.clone();
        scene.render=function() {
            original.call(this);
            const studio=this.studioRender, target=studio.target;
            frames.push([this.canvas.width,this.canvas.height,target?.width,target?.height,
                target?.samples,studio.material?.uniforms.sampleCount.value]);
        };
        window.qaOrbit={frames,original,position};
        scene.render();
        return point;
    }""")
    page.mouse.move(*start)
    page.mouse.down()
    try:
        page.mouse.move(start[0]+55, start[1]+12, steps=2)
        wait_for_state(page, """()=>qaOrbit.frames.length>1 &&
            MF_PLANNER.scene.camera.position.distanceTo(qaOrbit.position)>.0001""")
    finally:
        page.mouse.up()
    frames = page.evaluate("""async () => {
        const scene=MF_PLANNER.scene;
        scene.stopOrbitInertia();
        await new Promise(requestAnimationFrame);
        scene.render();
        const {frames,original}=window.qaOrbit;
        scene.render=original;
        delete window.qaOrbit;
        return frames;
    }""")
    assert len(set(map(tuple, frames))) == 1, frames


def camera_views(page, projects, pid):
    """Exercise the real toolbar with GPU loss, recovery and a cold start without WebGL."""
    def ready():
        expect(page.locator('body')).to_have_attribute('data-planner-renderer', 'fallback', timeout=20000)
        assert page.evaluate('MF_PLANNER.scene.softwareRendering === true')
        expect(page.get_by_role('button', name='WebGL')).to_have_count(0)
        expect(page.locator('#planner-fallback, #planner-renderer-note')).to_have_count(0)

    def choose(selector, mode):
        button = page.locator(selector)
        button.click()
        expect(button).to_have_attribute('aria-pressed', 'true')
        assert page.evaluate('MF_PLANNER.scene.mode') == mode
        return page.locator('#scene').screenshot()

    assert page.evaluate('()=>MF_PLANNER.interaction.add({bazis:"bazis.3079d0656398"})')
    page.evaluate('()=>MF_PLANNER.bridge.save()')
    page.evaluate('id=>MF_PLANNER.bridge.open(id)', pid)
    items = page.evaluate('MF_PLANNER.adapter.items')
    assert len(items) == 1
    check_orbit_quality(page)
    choose('#planner-front', 'front')
    page.evaluate('MF_PLANNER.scene.renderer.forceContextLoss()')
    ready()
    expect(page.locator('#planner-front')).to_have_attribute('aria-pressed', 'true')
    front = choose('#planner-front', 'front')
    top = choose('#mode-2d', 'top')
    angle = choose('#mode-3d', '3d')
    wait_for_state(page, """() => {
        const scene=MF_PLANNER.scene, canvas=scene.canvas;
        return canvas.width>=canvas.clientWidth && scene.factory.boardRelief.image?.naturalWidth===512;
    }""")
    assert len({front, top, angle}) == 3
    check_orbit_quality(page)
    assert page.evaluate('MF_PLANNER.scene.controls.enableRotate')
    assert page.evaluate('MF_PLANNER.adapter.items') == items
    with page.expect_response('**/api/v2/3d-estimates/client-preview') as customer_price:
        page.locator('#planner-client').click()
    assert set(customer_price.value.json()) == {'total', 'complete'}
    expect(page.locator('#customer-project-price')).to_be_visible()
    expect(page.locator('#estimate-open')).to_be_hidden()
    expect(page.locator('#studio-toggle-library')).to_be_visible()
    page.locator('#planner-front').click()
    expect(page.locator('#planner-front')).to_have_attribute('aria-pressed', 'true')
    assert page.evaluate('MF_PLANNER.scene.clientView') == 'front'
    page.locator('#planner-client').click()
    choose('#mode-2d', 'top')
    page.evaluate('()=>MF_PLANNER.startRenderer()')
    expect(page.locator('body')).to_have_attribute('data-planner-renderer', 'webgl')
    expect(page.locator('#mode-2d')).to_have_attribute('aria-pressed', 'true')
    assert page.evaluate('MF_PLANNER.adapter.items') == items

    page.add_init_script("""const getContext=HTMLCanvasElement.prototype.getContext; let probes=0;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        if(type!=='webgl2')return getContext.call(this,type,...args);
        if(probes++===0)return null;
        throw new DOMException('WebGL disabled','SecurityError');
      };""")
    page.reload(wait_until='domcontentloaded')
    page.locator('#planner-assistant').wait_for(state='attached')
    page.evaluate('id=>MF_PLANNER.bridge.open(id)', pid)
    ready()
    choose('#mode-2d', 'top')
    choose('#planner-front', 'front')
    old_canvas = page.locator('#scene').element_handle()
    page.evaluate('()=>MF_PLANNER.startRenderer()')
    assert page.evaluate('old=>!old.isConnected', old_canvas)
    ready()
    expect(page.locator('#planner-front')).to_have_attribute('aria-pressed', 'true')
    choose('#mode-3d', '3d')
    assert page.locator('.mf3d-canvas-wrap canvas').count() == 1
    assert page.evaluate('MF_PLANNER.adapter.items') == items
    page.evaluate('()=>MF_PLANNER.bridge.save()')
    assert projects.projects[pid]['scene']['view_mode'] == '3d'
    print('PASS top/front/3D, client front, context loss and recovery, disabled WebGL at startup')


def kitchen_hardware(page,projects,pid):
 from backend.v2.three_d_api import Scene
 page.route('**/api/v2/3d-estimates/preview',lambda r:r.fulfill(json={'total':0,'modules':[],'missing':0,'complete':True,'lines':[],'groups':[],'base':0,'markup':0,'date':'2026-12-01'}))
 btn=page.locator('#kitchen-row-open')
 btn.click();row=page.get_by_role('dialog',name='Собрать кухню')
 row.get_by_role('button',name='Параметры кухни',exact=True).click()
 parameters=page.get_by_role('dialog',name='Параметры кухни',exact=True)
 assert parameters.evaluate('''d => {
   const r=d.getBoundingClientRect();
   return r.top===0 && r.left===0 && r.width===innerWidth && r.height===innerHeight
     && d.querySelector('form').getBoundingClientRect().width===innerWidth;
 }''')
 parameters.get_by_text('Служебные заметки',exact=True).click()
 expect(parameters.get_by_text('Добавить два фрагмента БАЗИС с Gola')).to_be_visible()
 parameters.get_by_role('button',name='Закрыть',exact=True).click()
 row.get_by_text('Добавить шкафы по одному',exact=True).click()
 row.get_by_label('Добор справа, мм').fill('50');model=row.get_by_label('Следующий модуль');model.select_option('base-vitrine')
 row.get_by_role('button',name='Добавить в ряд').click()
 expect(row.locator('ol li')).to_have_count(1)
 model.select_option('base-dishwasher');row.get_by_role('button',name='Добавить в ряд').click()
 expect(row.locator('ol li')).to_have_count(2)
 row.get_by_role('button',name='Проверить открывание').click();expect(row.get_by_text('Проверено траекторий:',exact=False)).to_be_visible()
 row.get_by_role('button',name='Закрыть').click()
 def edit(key,tab):
  page.evaluate("""([model,tab])=>{const a=MF_PLANNER,it=a.adapter.items.find(i=>i.assistant_carcass?.spec.kitchenModel===model);a.adapter.select(it.item_id);a.aiKitchen.edit(tab);}""",[key,tab])
 form=page.locator('#ai-kitchen-dialog')
 edit('base-vitrine','hardware')
 form.get_by_label('Ответная планка',exact=True).select_option('173H7100');form.get_by_role('button',name='Применить к парной двери').click()
 form.get_by_role('button',name='Применить изменения').click();expect(form).to_be_hidden()
 edit('base-dishwasher','size');form.get_by_label('Ширина посудомойки, мм').select_option('450');form.get_by_role('button',name='Применить изменения').click();expect(form).to_be_hidden()
 page.evaluate('()=>MF_PLANNER.bridge.save()')
 scene=projects.projects[pid]['scene'];Scene.model_validate(scene)
 specs={i['assistant_carcass']['spec']['kitchenModel']:i['assistant_carcass']['spec'] for i in scene['items'] if i.get('assistant_carcass')}
 ends=[i for i in scene['items'] if (i.get('kitchen_trim') or {}).get('appliance')]
 assert len(ends)==1 and ends[0]['kitchen_trim']['side']=='right' and ends[0]['elevation_mm']==0
 assert specs['base-vitrine']['front']['hinges']['door-right']['plate']=='173H7100'
 assert specs['base-dishwasher']['width']==450
 assert scene['kitchenRowMargins']['A-base']['right']==50
 page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid);edit('base-vitrine','hardware')
 expect(form.get_by_label('Ответная планка',exact=True)).to_have_value('173H7100')
 form.get_by_role('button',name='Закрыть',exact=True).click()
 print('Kitchen row, two cabinet types, 450 mm dishwasher, two Z1 plates, saved and reopened',flush=True)

def workshop_layout(page, projects, pid):
    from backend.v2.three_d_api import Scene
    from backend.v2.kitchen_worktop import with_default_worktops
    page.route('**/api/v2/3d-estimates/preview',lambda r:r.fulfill(json={'total':0,'modules':[],'missing':0,'complete':True,'lines':[],'groups':[],'base':0,'markup':0,'date':date.today().isoformat()}))
    form=page.locator('#ai-kitchen-dialog');page.locator('#kitchen-row-open').click()
    row=page.get_by_role('dialog',name='Собрать кухню')
    row.get_by_text('Расстановка по размеру',exact=True).click()
    row.get_by_label('Длина кухни, мм').fill('3000')
    cards=row.locator('.kitchen-layout-options article');expect(cards).to_have_count(3)
    cards.filter(has_text='С пеналом под технику').get_by_role('button',name='Поставить эту кухню').click();expect(row).to_be_hidden()
    print('Placed full 3000 mm kitchen',flush=True)
    def edit(model,tab):
        page.evaluate('([model,tab])=>{const a=MF_PLANNER,i=a.adapter.items.find(i=>i.assistant_carcass?.spec.kitchenModel===model);a.adapter.select(i.item_id);a.aiKitchen.edit(tab)}',[model,tab]);expect(form).to_be_visible()
    def apply():
        form.get_by_role('button',name='Применить изменения').click()
        expect(form).to_be_hidden()
        page.evaluate('()=>MF_PLANNER.bridge.save()')
        clean=Scene.model_validate(projects.projects[pid]['scene'])
        data=with_default_worktops(clean.model_dump(mode='json'))
        projects.projects[pid]['scene']=data
        page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid)
        plinths=sorted((it for it in data['items'] if it['item_id'].endswith(':plinth')),key=lambda it:it['x'])
        assert sum(it['width'] for it in plinths)==3000
        assert all(a['x']+a['width']/2==b['x']-b['width']/2 for a,b in zip(plinths,plinths[1:]))
        assert not any(it['item_id'].endswith(':kitchen-toe') for it in data['items'])
        return {it['item_id'].split(':')[-1]:it for it in data['items'] if ((it.get('assistant_carcass') or {}).get('spec') or {}).get('kitchenModel')=='tall-appliance'}
    def choose(key):
        b=form.locator('[data-penal-back="'+key+'"]')
        b.click()
        expect(b).to_have_attribute('aria-pressed','true')
    edit('tall-appliance','inside')
    choose('upperVitrine-true')
    choose('lowerBack-true')
    s=apply()
    assert s['appliance-insert']['blank_thickness_mm']==18 and s['appliance-back-lower']['blank_thickness_mm']==3
    assert next(t for k,t in s.items() if k.startswith('door-upper-'))['blank_front_frame']=='Z1'
    print('Z1 and lower HDF',flush=True)
    edit('tall-appliance','inside')
    choose('upperBack-hdf')
    s=apply()
    assert 'appliance-insert' not in s and s['appliance-back-upper']['blank_thickness_mm']==3
    assert len([m for m in s['left']['blank_machining'] if m['kind']=='groove' and m['offset']==50])==2
    edit('tall-appliance','inside')
    expect(form.locator('[data-penal-back="upperBack-hdf"]')).to_have_attribute('aria-pressed','true')
    choose('upperVitrine-false')
    choose('lowerBack-false')
    s=apply()
    assert 'appliance-back-lower' not in s and 'appliance-back-upper' in s
    assert not next(t for k,t in s.items() if k.startswith('door-upper-')).get('blank_front_frame')
    assert len([m for m in s['left']['blank_machining'] if m['kind']=='groove' and m['offset']==50])==1
    print('Switching back to HDF and re-opening passed',flush=True)
    edit('tall-appliance','inside');form.get_by_role('button',name='Две шуфляды',exact=True).click();form.get_by_role('button',name='Применить изменения').click();expect(form).to_be_hidden()
    edit('base-dishwasher','size');expect(form.get_by_label('Ширина посудомойки, мм')).to_have_value('450')
    # Opening the form schedules a separate render of the selected cabinet.
    model=page.wait_for_function("""() => {
        const view=MF_PLANNER.aiKitchen.preview;
        const doors=[...view.entries.values()].map(e=>e.group.userData).filter(d=>d.dishwasherDoor);
        if (doors.length && view.bounds) return doors.map(d=>[
            d.dishwasherRacks.length,d.dishwasherDoor.children.length,view.bounds.max.z-view.bounds.min.z]);
    }""").json_value()
    assert len(model)==1 and model[0][0]==2 and model[0][1]>0 and model[0][2]>1,model
    form.get_by_role('button',name='Закрыть',exact=True).click()
    page.evaluate('()=>MF_PLANNER.bridge.save()')
    scene=projects.projects[pid]['scene']
    # Serve exactly the document returned by the real project save endpoint.
    projects.projects[pid]['scene']=with_default_worktops(Scene.model_validate(scene).model_dump(mode='json'))
    assert all(not i.get('bazis_id') for i in scene['items'])
    gid=next(m['group_id'] for i in scene['items'] if (m:=i.get('assistant_carcass')) and m['spec']['kitchenModel']=='tall-appliance')
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid);edit('tall-appliance','inside');expect(form.get_by_role('button',name='Две шуфляды',exact=True)).to_have_attribute('aria-pressed','true');form.get_by_role('button',name='Закрыть',exact=True).click()
    # Measure the displayed countertop against the wall and the installed fronts.
    edges=page.evaluate("""async () => {
        const {Box3}=await import('/account/planner/vendor/three.module.js');
        const {adapter,scene}=MF_PLANNER;
        const slabs=[];
        scene.dressing.traverse(n=>{if(n.userData.part?.role==='counter')slabs.push(n);});
        if(slabs.length!==1)throw Error('Expected one continuous worktop');
        const bounds=new Box3().setFromObject(slabs[0]);
        const front=adapter.items.find(i=>i.assistant_carcass?.spec.kitchenModel==='base-sink'&&i.blank_axis==='front');
        return {rear:Math.round(bounds.min.z*1000),wall:-adapter.room.depth/2,
            overhang:Math.round((bounds.max.z*1000-front.z-front.depth/2)*10)/10};
    }""")
    assert edges['rear']==edges['wall'] and edges['overhang']==.5,edges
    with page.expect_download() as e:click_bazis_export(page)
    exported=json.loads(Path(e.value.path()).read_bytes());parts=exported['items'];assert sum(bool(i.get('blank')) for i in parts)>30
    top=next(i for i in parts if (i.get('construction') or {}).get('key')=='countertop')
    assert top['target']['depth']==600 and top['position']['z']-300==edges['wall']
    assert any(i.get('article')=='118124' for i in parts);print('Saved, reopened, exported panel assemblies and hardware',len(parts),flush=True)
    # Pointer selection must open the corresponding assembly. Compute a point from actual scene picking.
    page.evaluate('()=>{MF_PLANNER.workspace.closePanels();MF_PLANNER.setView("front");MF_PLANNER.scene.fit("all");}')
    def pick():
        return page.evaluate('''()=>{const a=MF_PLANNER,r=document.querySelector('#scene').getBoundingClientRect();for(let y=r.top+35;y<r.bottom-15;y+=14)for(let x=r.left+35;x<r.right-15;x+=14){if(document.elementFromPoint(x,y)?.id!=='scene')continue;const p=a.scene.pick(x,y);const it=a.adapter.items.find(i=>i.item_id===p?.id);if(it?.assistant_carcass?.spec.kitchenModel==='tall-appliance')return [x,y];}return null;}''')
    point=pick();assert point,'No visible hit on the tower';page.mouse.click(*point);expect(form).to_be_visible();form.get_by_role('button',name='Удалить шкаф').click();expect(form).to_be_hidden()
    assert not page.evaluate('g=>MF_PLANNER.adapter.items.some(i=>i.assistant_carcass?.group_id===g)',gid)
    assert not page.evaluate('g=>MF_PLANNER.adapter.items.some(i=>i.kitchen_trim?.cabinet_id===g)',gid)
    page.evaluate('()=>MF_PLANNER.interaction.history.undo()');assert page.evaluate('g=>MF_PLANNER.adapter.items.some(i=>i.assistant_carcass?.group_id===g)',gid)
    assert page.evaluate('g=>MF_PLANNER.adapter.items.some(i=>i.kitchen_trim?.cabinet_id===g)',gid)
    print('Single click, whole-cabinet deletion and undo passed',flush=True)

def corner_joint(page, projects, pid):
    from backend.v2.three_d_api import Scene
    ids=page.evaluate("""async () => {
        const {adapter}=MF_PLANNER;
        const {saveKitchen,standardFields}=await import('/account/planner/ai-kitchen-project.mjs');
        const corner=saveKitchen(adapter,{fields:standardFields(adapter,'base-corner'),
            rowPosition:{x:0,z:-400,rotation:0,elevation_mm:0}});
        const mate=saveKitchen(adapter,{fields:standardFields(adapter,'base-swing')});
        return {corner,mate};
    }""")
    form=page.locator('#ai-kitchen-dialog')
    def edit(tab):
        page.evaluate("""([id,tab])=>{const a=MF_PLANNER;
            a.adapter.select(a.adapter.items.find(p=>p.item_id===id+':bottom').item_id);
            a.aiKitchen.edit(tab);}""",[ids['corner'],tab])
        # A cold software WebGL preview can occupy the renderer past the
        # default five-second assertion window. Still require the real dialog.
        expect(form).to_be_visible(timeout=20000)
    def apply():
        form.get_by_role('button',name='Применить изменения').click()
        if form.is_visible():
            raise AssertionError(form.locator('footer').get_by_role('status').text_content())
        expect(form).to_be_hidden()
        page.evaluate('()=>MF_PLANNER.bridge.save()')
        Scene.model_validate(projects.projects[pid]['scene'])
    # Verify both profile cuts and the physical case joint through a saved, reopened arrangement.
    edit('size')
    form.locator('[name=width]').fill('1050')
    form.locator('[name=width]').press('Tab')
    apply()
    def check_fractional_parts(payload, plinth, top):
        assert payload['minimum_importer']=='9.9.91'
        assert all((part['blank'][k]*2)%1==0 for part in payload['items'] if part.get('blank') for k in ('length','width'))
        assert any((p.get('blank_item_id') or '').endswith(':plinth')
                   and p['blank']['length']==p['target']['width']==plinth for p in payload['items'])
        assert any(p.get('construction', {}).get('key')=='countertop'
                   and (p['target']['width'],p['target']['depth'])==top for p in payload['items'])
    def verify_gola(main, plinth, top):
        with page.expect_download() as downloaded:click_bazis_export(page)
        payload=json.loads(Path(downloaded.value.path()).read_text(encoding='utf-8-sig'))
        check_fractional_parts(payload,plinth,top)
        parts=payload['items']
        assert sorted((p['span_mm'],p['mitre_end']) for p in parts if p.get('wardrobe_profile') and p['article']=='118124')==[(main,'left'),(663,'right')]
        blanks={p.get('blank_item_id'):p['blank'] for p in parts if p.get('blank')}
        assert not any(key.startswith(ids['corner']+':corner-batten-') for key in blanks)
        assert len([p for p in parts if p.get('blind_hinge') and p.get('host_blank_id')==ids['corner']+':corner-filler'])==2
        assert 'gola_cuts' not in blanks[ids['corner']+':left']
        assert blanks[ids['corner']+':right']['gola_cuts'][0]['depth']==27
        assert blanks[ids['corner']+':corner-filler']['corner_step']=={'side':'left','height':27,'width':82}
        assert blanks[ids['corner']+':corner-strip-edge-face']['corner_step']['width']==31.5
    verify_gola(495.5,518.5,(1050,1217.5))
    edit('size')
    form.locator('[name=returnDepth]').fill('400')
    form.locator('[name=returnDepth]').press('Tab')
    expect(form.locator('[name=returnTop]')).to_have_value('490')
    expect(form.locator('[name=returnRear]')).to_have_value('50')
    apply()
    def geometry():
        return sorted((p['item_id'],p['x'],p['z'],p['width'],p['depth']) for p in projects.projects[pid]['scene']['items'])
    before=geometry()
    edit('size')
    # Recreate the measured Gola fixture with an explicit rear and overhang.
    form.locator('[name=returnRear]').fill('71.5')
    form.locator('[name=returnOverhang]').fill('10.5')
    form.locator('[name=returnTop]').fill('500')
    form.locator('[name=returnTop]').press('Tab')
    expect(form.locator('[name=returnDepth]')).to_have_value('400')
    apply()
    assert before!=geometry()
    # Previously saved kitchens contain two attached back-axis blanks per corner.
    scene=projects.projects[pid]['scene']
    filler=next(p for p in scene['items'] if p['item_id']==ids['corner']+':corner-filler')
    for end in ('lower','upper'):
        scene['items'].append({**filler,'item_id':ids['corner']+':corner-batten-'+end,'blank_axis':'back'})
    scene['selected_item_id']=ids['corner']+':corner-batten-upper'
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid)
    assert page.evaluate('()=>MF_PLANNER.adapter.selected.assistant_carcass.group_id')==ids['corner']
    verify_gola(605.5,628.5,(617.5,500))
    edit('size')
    expect(form.get_by_label('Примыкание угла',exact=True)).to_have_value('edge')
    form.get_by_label('Примыкание угла',exact=True).select_option('applied')
    form.get_by_label('Наполнение угла',exact=True).select_option('sink')
    apply()
    edit('hardware')
    hinge=form.get_by_label('Фальшпетля',exact=True)
    expect(hinge).to_have_value('18845')
    clip = {'79B9950', '79B9550', '79B9590', '79B9550-ONS', '79T9550', '78T9550.TLMB'}
    modul = {'99B9550', '99M9550'}
    previous = {'18845', '65559', '117003'}
    options = hinge.locator('option')
    expect(options).to_have_count(len(previous | clip | modul))
    titles = dict(options.evaluate_all('rows => rows.map(o => [o.value, o.textContent])'))
    assert set(titles) == previous | clip | modul
    assert all('173L6130' in titles[sku] for sku in clip)
    assert all('199.8130' in titles[sku] for sku in modul)
    hinge.select_option('79B9550')
    expect(form.locator('img[src*="/79B9550.webp"]')).to_be_visible()
    expect(hinge.locator('option:checked')).to_contain_text('173L6130')
    hinge.select_option('65559')
    expect(form.locator('img[src*="/65559.webp"]')).to_be_visible()
    apply()
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid)
    edit('hardware')
    expect(form.get_by_label('Фальшпетля',exact=True)).to_have_value('65559')
    form.get_by_role('button',name='Закрыть',exact=True).click()
    edit('size')
    expect(form.get_by_label('Примыкание угла',exact=True)).to_have_value('applied')
    expect(form.get_by_label('Наполнение угла',exact=True)).to_have_value('sink')
    form.get_by_role('button',name='Закрыть',exact=True).click()
    with page.expect_download() as downloaded:click_bazis_export(page)
    payload=json.loads(Path(downloaded.value.path()).read_text(encoding='utf-8-sig'))
    check_fractional_parts(payload,628.5,(617.5,500))
    parts=payload['items']
    boards={p['blank_item_id']:p for p in parts if p.get('blank') and p['blank_item_id'].startswith(ids['corner']+':')}
    assert all(p['blank']['edge_code']=='1111' for p in boards.values())
    assert any(p['blank'].get('gola_cuts') and p['blank'].get('full_perimeter') for p in boards.values())
    for key in ('rail-rear','rail-rear-lower'):
        rail_screws=[p for p in parts if p.get('joint_part')=='confirmat' and p.get('joined_panel_id')==ids['corner']+':'+key]
        assert len(rail_screws)==4
        for side in ('left','right'):
            assert len([p for p in rail_screws if p['host_blank_id']==ids['corner']+':'+side])==2
    assert len([p for p in parts if p.get('joint_part')=='confirmat' and p.get('host_blank_id')==ids['corner']+':corner-blind'])==2
    front_rail=boards[ids['corner']+':rail-front']
    axes=sorted(p['position']['y'] for p in parts if p.get('blind_hinge') and p['host_blank_id']==ids['corner']+':corner-filler')
    leaf=next(p['joined_panel_id'] for p in parts if p.get('blind_hinge') and p.get('host_blank_id')==ids['corner']+':corner-filler')
    door=boards[leaf]
    assert len(axes)==2 and abs(axes[0]-door['position']['y']-120)<1e-6
    assert abs(door['position']['y']+door['target']['height']-axes[-1]-120)<1e-6
    assert front_rail['position']['y']-axes[-1]>=32.8-1e-6
    edit('size')
    form.get_by_label('Примыкание угла',exact=True).select_option('edge')
    form.locator('[data-corner-hand="right"]').click()
    form.get_by_label('Наполнение угла',exact=True).select_option('shelf')
    apply()
    measured=page.evaluate("""async id=>{
        const {adapter}=MF_PLANNER;
        const {nativeDoorHinges}=await import('/account/planner/wardrobe-hinges.mjs');
        const get=k=>adapter.items.find(p=>p.item_id===id+':'+k);
        const door=get('door-right'),fp=get('corner-filler'),strip=get('corner-strip-edge-face');
        const axes=nativeDoorHinges(door,adapter.items);
        return [fp.width,strip.depth,axes.length,...axes.map(h=>[h.article,h.host_blank_id,h.joined_panel_id,h.door_side])];
    }""",ids['corner'])
    assert measured[:3]==[120,18,2] and all(h==['65559',ids['corner']+':corner-filler',ids['corner']+':door-right','right'] for h in measured[3:]),measured
    # Restore the hand whose neighbour is on this wall before testing an installed L-shaped joint.
    edit('size')
    form.locator('[data-corner-hand="left"]').click()
    apply()
    # Apply project defaults through the same dialog an operator uses, then reopen the saved scene.
    page.locator('#kitchen-row-open').click()
    row=page.get_by_role('dialog',name='Собрать кухню',exact=True)
    row.get_by_role('button',name='Параметры кухни').click()
    prefs=page.get_by_role('dialog',name='Параметры кухни',exact=True)
    prefs.get_by_text('Цоколь и отступы фасадов',exact=True).click()
    expect(prefs.get_by_label('От столешницы до фасада с Gola, мм')).to_have_value('0.5')
    expect(prefs.get_by_label('От столешницы до фасада с ручкой, мм')).to_have_value('20')
    expect(prefs.get_by_label('От фасада до цоколя, мм')).to_have_value('50')
    prefs.get_by_text('Нижний ряд · корпус и ручка',exact=True).click()
    prefs.get_by_label('Задняя стенка нижнего ряда').select_option('perimeter')
    prefs.get_by_role('button',name='Применить параметры кухни').click()
    expect(prefs).to_be_hidden()
    row.get_by_role('button',name='Закрыть').click()
    page.evaluate('()=>MF_PLANNER.bridge.save()')
    scene=projects.projects[pid]['scene'];Scene.model_validate(scene)
    setting=scene['kitchenParameters']
    assert (setting['profile'],setting['surface'],setting['plinth'],setting['back'])==(.5,20,50,'perimeter')
    assert setting['lowerHeight']==860 and setting['frontMaterialId']=='5415b381-3866-5111-8855-e69a584d1da2'
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid)
    edit('size')
    form.get_by_label('Положение угла',exact=True).select_option('handles')
    apply()
    scene=projects.projects[pid]['scene'];Scene.model_validate(scene)
    selected=next(p['assistant_carcass']['spec'] for p in scene['items'] if p['item_id']==ids['corner']+':bottom')
    assert selected['workshop']['cornerLayout']=='handles'
    assert selected['backMount']['layout']=='perimeter' and selected['kitchenWorktop']['offsets']['plinth']==50
    native=page.evaluate("""()=>{
        const a=MF_PLANNER.adapter,it=a.createDraft({bazis:'bazis.0211e4f77fc4'});
        it.x=1500;it.z=900;a.insert(it);a.notify();return it.item_id;
    }""")
    def visible_back(kind):
        page.wait_for_function("""([id,kind])=>{
            let found=false;MF_PLANNER.scene.entries?.get(id)?.group.traverse(m=>{if(m.userData.backType===kind)found=true});
            return found;
        }""",arg=[native,kind])
    visible_back('groove')
    page.locator('#kitchen-row-open').click()
    row.get_by_role('button',name='Параметры кухни').click()
    prefs.get_by_text('Нижний ряд · корпус и ручка',exact=True).click()
    prefs.get_by_label('Задняя стенка нижнего ряда').select_option('quarter')
    prefs.get_by_role('button',name='Применить параметры кухни').click()
    expect(prefs).to_be_hidden()
    row.get_by_role('button',name='Закрыть').click()
    visible_back('rabbet')
    page.evaluate('()=>MF_PLANNER.bridge.save()')
    scene=projects.projects[pid]['scene'];Scene.model_validate(scene)
    assert next(i for i in scene['items'] if i['item_id']==native)['kitchenBackMount']['layout']=='both'
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid)
    visible_back('rabbet')
    with page.expect_download() as downloaded:click_bazis_export(page)
    payload=json.loads(Path(downloaded.value.path()).read_text(encoding='utf-8-sig'))
    check_fractional_parts(payload,618.5,(649.5,500))
    assert payload['hierarchical_positions'] is False
    stock=next(row for row in payload['items'] if (row.get('construction') or {}).get('adjusted_panels'))
    width=stock['target']['width']
    c=stock['construction']
    assert c['foot_side_mm']==50
    assert sorted(leg['position']['x']+width/2 for leg in c['legs'])==[50,50,width-50,width-50]
    assert any(p.get('edging')=={'mode':'standard','adhesive':'eva'} for p in payload['items'])
    trims={p['blank_item_id'].split(':')[-1]:p for p in payload['items'] if p.get('blank_item_id','').startswith(ids['corner']+':corner-strip-edge-')}
    assert set(trims)=={'corner-strip-edge-face','corner-strip-edge-body','corner-strip-edge-end'}
    assert all(p['blank']['axis']=='side' and p['blank']['width']==p['target']['depth']==50 and p['blank']['edge_code']=='1111' for p in trims.values())
    screws=[p for p in payload['items'] if p.get('joined_panel_id')==trims['corner-strip-edge-face']['blank_item_id']]
    assert len(screws)==3 and all(p['article']=='12867' and p['host_blank_id']==trims['corner-strip-edge-body']['blank_item_id'] for p in screws)
    assert c['back']['kind']=='rabbet' and c['native_adjustment']['requires_manual_native_adjustment']
    assert {p['key'] for p in c['adjusted_panels'] if p['machining']}=={'side-L','side-P'}
    # Open a saved single-strip joint and exercise the real site migration before re-exporting.
    page.evaluate("""async id=>{
        const {adapter,bridge}=MF_PLANNER;
        const {prepareAssistantPlan,applyAssistantPlan,selectedCarcass}=await import('/account/planner/assistant-model.mjs');
        adapter.select(id+':bottom');
        const spec=structuredClone(selectedCarcass(adapter).metadata.spec);
        spec.kitchenStandard=5;spec.workshop.blind-=1.5;
        applyAssistantPlan(adapter,prepareAssistantPlan(adapter,{action:'update',spec}));
        return bridge.save();
    }""",ids['corner'])
    old=projects.projects[pid]['scene']['items']
    assert next(p for p in old if p['item_id']==ids['corner']+':corner-strip-edge-face')['depth']==48.5
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid)
    page.evaluate('()=>MF_PLANNER.bridge.save()')
    scene=projects.projects[pid]['scene'];Scene.model_validate(scene)
    restored=[p for p in scene['items'] if p['item_id'].startswith(ids['corner']+':corner-strip-edge-')]
    assert len(restored)==3 and all(p['depth']==50 and p['assistant_carcass']['spec']['kitchenStandard']==6 for p in restored)
    print('Verified both corner hands, the 50 mm face, backing and rear stop, their screws, old project upgrade and BAZIS export.',flush=True)
    # A new standalone corner can use a compact width without manually editing the blind section.
    ids['corner']=page.evaluate("""async()=>{
      const {adapter,bridge,aiKitchen}=MF_PLANNER,s=bridge.snapshot();
      s.scene.items=[];s.scene.selected_item_id=null;s.selectedId=null;
      await bridge.loadSnapshot(s,bridge.projectMeta());
      await aiKitchen.add('base-corner',{pair:false});
      return adapter.selected.assistant_carcass.group_id;
    }""")
    edit('size')
    form.locator('[name=width]').fill('850')
    form.locator('[name=width]').press('Tab')
    apply()
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid)
    edit('size')
    expect(form.locator('[name=width]')).to_have_value('850')
    form.get_by_role('button',name='Закрыть',exact=True).click()
    compact=next(p['assistant_carcass']['spec'] for p in projects.projects[pid]['scene']['items']
                 if p['item_id']==ids['corner']+':bottom')
    opening=compact['width']-compact['workshop']['blind']
    assert compact['width']==850 and opening>=300
    with page.expect_download() as downloaded:click_bazis_export(page)
    parts=json.loads(Path(downloaded.value.path()).read_text(encoding='utf-8-sig'))['items']
    bottom=next(p for p in parts if p.get('blank_item_id')==ids['corner']+':bottom')
    door=next(p for p in parts if p.get('blank_item_id','').startswith(ids['corner']+':door-'))
    assert bottom['target']['width']==850 and door['target']['width']==opening-3


def cabinet_drag(page, projects, pid):
    """Drag one assembled base to its neighbour with the actual plan pointer."""
    plan = page.evaluate("""async () => {
        const {adapter, workspace, scene} = MF_PLANNER;
        const {saveKitchen, standardFields} = await import('/account/planner/ai-kitchen-project.mjs');
        const {commitCabinet} = await import('/account/planner/cabinet-actions.mjs');
        const add = kind => saveKitchen(adapter, {fields: standardFields(adapter, kind)});
        add('base-swing');
        const id = add('base-oven');
        const part = adapter.items.find(i => i.assistant_carcass?.group_id === id);
        const {x,z} = part.assistant_carcass.position;
        commitCabinet(adapter, id, {dx:150, dz:70});
        workspace.closePanels();
        MF_PLANNER.setView('top');
        scene.fit('all');
        return {id,x,z};
    }""")
    page.wait_for_function("""id => MF_PLANNER.adapter.items.some(i =>
        i.assistant_carcass?.group_id === id && MF_PLANNER.scene.entries?.has(i.item_id))""", arg=plan['id'])
    drag = page.wait_for_function("""id => {
        const {scene, adapter} = MF_PLANNER;
        for (const board of adapter.items.filter(i => i.assistant_carcass?.group_id === id)) {
            const point = {x:board.x, y:board.elevation_mm, z:board.z};
            const p = scene.projectPoint(point);
            if (document.elementFromPoint(p.x,p.y)?.id !== 'scene') continue;
            const hit = scene.pick(p.x,p.y);
            if (!hit?.id?.startsWith(id+':')) continue;
            const q = scene.projectPoint({...point,x:point.x-142,z:point.z-65});
            return [[p.x,p.y],[q.x,q.y]];
        }
    }""", arg=plan['id']).json_value()
    assert drag, 'No visible kitchen module on the plan'
    page.mouse.move(*drag[0])
    page.mouse.down()
    page.mouse.move(*drag[1], steps=5)
    expect(page.locator('#planner-feedback')).to_contain_text('Стык боковин')
    page.mouse.up()
    expect(page.locator('#ai-kitchen-dialog')).to_be_hidden()
    page.evaluate('() => MF_PLANNER.bridge.save()')
    page.evaluate('id => MF_PLANNER.bridge.open(id)', pid)
    installed = page.evaluate("""id => MF_PLANNER.adapter.items.find(i =>
        i.assistant_carcass?.group_id === id).assistant_carcass.position""", plan['id'])
    assert (installed['x'], installed['z']) == (plan['x'], plan['z']), (installed, plan)
    print('Joined 510 and 550 mm bases with the plan pointer, saved and reopened the row', flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--live',action='store_true')
    a=p.parse_args()
    def check(page,projects,pid):
        if a.live:
            for name in ['ai-kitchen.mjs','ai-kitchen-project.mjs','ai-kitchen-ui.mjs','ai-kitchen.css','wall-dryer.mjs','wall-dryer-mesh.mjs','wall-dryers.json','module-card-images/studio-wall-dryer.webp','furniture-core.js','module-mesh.mjs','materials/egger-f243-st76.webp']+['module-card-images/ai-'+key+'.webp' for key in MODELS]:
                asset=page.request.get(ORIGIN+'/account/planner/'+name)
                assert asset.ok and asset.body()==(ROOT/'backend/v2/cabinet_assets/planner'/name).read_bytes(),name
        scenario(page,projects,pid)
    exercise(a.live,wall_dryer)
    exercise(a.live,camera_views)
    exercise(a.live,check)
    exercise(a.live,kitchen_hardware)
    exercise(a.live,workshop_layout)
    exercise(a.live,cabinet_drag)
    exercise(a.live,corner_joint)
