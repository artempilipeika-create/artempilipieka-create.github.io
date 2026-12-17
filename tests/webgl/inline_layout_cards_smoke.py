"""Click the layout thumbnails in the live editor using isolated project storage."""
import argparse
import os
import json

from playwright.sync_api import expect

from backend.v2.kitchen_worktop import WORKTOP_ID
from backend.v2.three_d_api import Scene
from tests.webgl.navigation import click_bazis_export, open_toolbar_menu, panel, close_panels
from tests.webgl.wardrobe_niche_smoke import exercise

WHITE = "71118e45-0ce3-534b-ad68-db1238304f18"
OLD_FRONT = "389a2abc-c6e2-5214-a41b-60054320d0ff"
OAK_FRONT = "5415b381-3866-5111-8855-e69a584d1da2"
KITCHENS = ('straight-electric', 'straight-gas', 'corner-electric', 'corner-gas')


def pictures(cards):
    expect(cards).to_have_count(4)
    assert cards.locator('img').evaluate_all("""async images => {
        for(const img of images)img.loading='eager';
        await Promise.all(images.map(img=>img.decode()));
        return images.every(img=>img.naturalWidth>=768);
    }""")


def install_wardrobes(page):
    return page.evaluate("""async ([bodyMaterialId,frontMaterialId]) => {
        const app=MF_PLANNER,adapter=app.adapter;
        const {newWardrobe,wardrobeSpec}=await import('/account/planner/wardrobe-questionnaire.mjs');
        const {prepareAssistantPlan,applyAssistantPlan}=await import('/account/planner/assistant-model.mjs');
        const f={...newWardrobe(),width:1200,height:2230,depth:580,sections:2,sectionShelves:[1,1],
            front:{swing:'pair',offset:90,autoHinges:true}};
        return [-1080,380].map(x=>{
          const plan=prepareAssistantPlan(adapter,{action:'create',spec:wardrobeSpec(f)},{
            bodyMaterialId,frontMaterialId,rowPosition:{x,z:1050,rotation:0,elevation_mm:0}
          });
          applyAssistantPlan(adapter,plan);
          return plan.items[0].assistant_carcass.group_id;
        });
    }""", [WHITE, OLD_FRONT])


def scene(page):
    return Scene.model_validate(page.evaluate('() => MF_PLANNER.bridge.payload()'))


def group(box, id):
    return [p for p in box.items if p.assistant_carcass and str(p.assistant_carcass.group_id)==id]


def check_view_menu(page):
    menu = page.locator('#planner-placement-options')
    expect(menu.locator('summary')).to_have_text('Вид и расстановка')
    expect(menu.locator('#cabinet-xray')).to_be_hidden()
    open_toolbar_menu(page, '#planner-placement-options')
    for selector in ('#planner-snap', '#cabinet-xray'):
        toggle = menu.locator(selector)
        old_value = toggle.get_attribute('aria-pressed')
        toggle.click()
        expect(toggle).to_have_attribute('aria-pressed', 'true' if old_value == 'false' else 'false')
        toggle.click()
        expect(toggle).to_have_attribute('aria-pressed', old_value)
    menu.locator('#planner-layer').select_option('wall')
    assert page.evaluate('() => MF_PLANNER.scene.layer') == 'wall'
    menu.locator('#planner-layer').select_option('all')
    page.keyboard.press('Escape')
    expect(menu.locator('#planner-layer')).to_be_hidden()


def check_compact_actions(page, project_id):
    check_view_menu(page)
    page.route(f'**/api/v2/3d-projects/{project_id}/versions', lambda route: route.fulfill(json={'items': []}))
    more = page.locator('.studio-menu')
    expect(more.locator('summary')).to_have_text('Дополнительно')
    for selector, dialog in (
        ('#planner-wardrobe-row', '#wardrobe-row-dialog'),
        ('#planner-photo-draft', '#planner-photo-dialog'),
        ('#studio-help', '#studio-help-dialog'),
        ('#project-drafts', '#project-drafts-dialog'),
        ('#project-versions', '#project-versions-dialog'),
    ):
        open_toolbar_menu(page, '.studio-menu')
        more.locator(selector).click()
        expect(page.locator(dialog)).to_be_visible()
        if selector == '#project-versions':
            expect(page.locator(dialog)).to_contain_text('Пока нет именованных версий.')
        page.keyboard.press('Escape')
        expect(page.locator(dialog)).to_be_hidden()
        expect(more.locator(selector)).to_be_hidden()
    for selector in ('#kitchen-row-open', '#planner-fit-room', '#presentation-open', '#to-order'):
        expect(page.locator(selector)).to_be_in_viewport()
    expect(page.get_by_role('button', name='Альбомы и фоторендер · A3', exact=True)).to_have_count(1)
    page.locator('#presentation-open').click()
    album = page.locator('#kitchen-album-dialog')
    expect(album).to_be_visible()
    for key in ('client', 'assembly', 'xray', 'purchase'):
        expect(album.locator(f'[data-{key}-book]')).to_be_visible()
    album.get_by_role('button', name='Закрыть').click()

    panel(page, 'left', 'catalog')
    page.get_by_role('button', name='Модули кухни', exact=True).click()
    expect(page.locator('[data-kitchen-catalogue-actions]')).to_be_visible()
    close_panels(page)


def check_export_menu(page, project_id):
    exports = page.locator('#planner-exports')
    expect(exports.locator('summary')).to_have_text('Выгрузить')
    expect(exports.locator('#export-bazis')).to_be_hidden()
    with page.expect_download() as downloaded:
        click_bazis_export(page)
    assert downloaded.value.suggested_filename.endswith('.mf-bazis.json')
    assert json.loads(downloaded.value.path().read_text(encoding='utf-8-sig'))['items']
    for button, suffix, extension in (
        ('download-cutlist', 'detalization.xlsx', '.xlsx'),
        ('download-drawing-package', 'drawing-package.zip', '.zip'),
        ('download-machining', 'machining.pdf', '.pdf'),
        ('download-assembly', 'assembly.pdf', '.pdf'),
        ('download-hardware', 'purchase.pdf', '.pdf'),
    ):
        address = f'**/api/v2/3d-projects/{project_id}/{suffix}?version=*'
        page.route(address, lambda route: route.fulfill(body='test download'))
        open_toolbar_menu(page, '#planner-exports')
        with page.expect_download() as download:
            exports.locator('#'+button).click()
        assert download.value.suggested_filename.endswith(extension) and download.value.path().read_bytes()==b'test download'
        expect(exports.locator('#'+button)).to_be_hidden()


def check_album_downloads(page, pid):
    """Only the PDF transport is stubbed. Exercise captures and real browser downloads."""
    root = f'**/api/v2/3d-projects/{pid}/'
    page.route(root+'sales-photo/reuse', lambda route: route.fulfill(json={'state':'none'}))
    page.route(root+'sales-album/preflight', lambda route: route.fulfill(json={'ok':True}))
    page.route('**/api/v2/3d-sales-capabilities', lambda route: route.fulfill(json={'automatic_render':False}))
    page.route(root+'sales-album.pdf', lambda route: route.fulfill(body='test download',
        content_type='application/pdf',headers={'X-MF-Album-Price':'{"pages":5}'}))
    for book in ('assembly-book','xray-2d','purchase'):
        page.route(root+book+'.pdf?version=*',lambda route:route.fulfill(body='test download',content_type='application/pdf'))
    import time
    start=time.monotonic()
    page.evaluate("""() => {
        window.qaPhotos=[];
        const stamp=performance.now();
        const record=(name)=>window.qaPhotos.push([name, Math.round(performance.now()-stamp)]);
        const obs=new PerformanceObserver(list=>{
            for (const item of list.getEntries()){
                if (item.name.includes('presentation-capture.mjs')||item.name.includes('album-geometry.mjs')||
                    item.name.includes('sales-photo/reuse')||item.name.includes('sales-album/preflight')){
                    window.qaPhotos.push([item.name.split('/').slice(-1)[0].split('?')[0],Math.round(item.startTime-stamp),Math.round(item.duration)]);
                }
            }
        });
        obs.observe({type:'resource'});
        const mutations=new MutationObserver(changes=>{
            for(const change of changes) {
                if(change.target.matches?.('[data-message]')) record('status');
                if(change.attributeName==='aria-busy')record('busy '+change.target.getAttribute('aria-busy'));
            }
        });
        mutations.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-busy']});
        const view=MF_PLANNER.scene;
        const ext=view.renderer.getContext().getExtension('WEBGL_debug_renderer_info');
        if(ext)record(view.renderer.getContext().getParameter(ext.UNMASKED_RENDERER_WEBGL));
        record('open');
    }""")
    page.locator('#presentation-open').click()
    album = page.locator('#kitchen-album-dialog')
    # Observe real readiness on busy runners with software-only WebGL.
    try:
        expect(album.locator('[data-style]')).to_be_enabled(timeout=135000)
    finally:
        print('WebGL preview, initial', round(time.monotonic()-start,1), 's. ',
              album.locator('[data-message]').inner_text()[:130], 'Image timings:',
              page.evaluate('''() => window.qaPhotos'''),flush=True)
    expect(album.locator('[data-style]')).to_have_value('lived_in')
    expect(album.locator('[data-style] option')).to_have_count(4)
    images=album.locator('[data-angles] canvas')
    expect(images).to_have_count(3)
    assert images.evaluate_all("""canvases => {
        const rendered = canvases.every(el => {
            const frame=el.getContext('2d').getImageData(0,0,el.width,el.height);
            const pixels=new Uint32Array(frame.data.buffer);
            return el.clientWidth>0 && el.clientHeight>0 && new Set(pixels).size>30;
        });
        return rendered && new Set(canvases.map(el=>el.toDataURL())).size===3;
    }""")
    start=time.monotonic()
    album.locator('[data-pick-right]').click()
    expect(album.locator('[data-view]')).to_have_value('right',timeout=110000)
    print('WebGL preview, right',round(time.monotonic()-start,1),'s',flush=True)
    original=album.locator('[data-view-download]').get_attribute('href')
    start=time.monotonic()
    shots = 'canvases => canvases.map(el => el.toDataURL())'
    daylight = images.evaluate_all(shots)
    album.locator('[data-style]').select_option('evening')
    expect(album).to_have_attribute('aria-busy','false',timeout=135000)
    print('WebGL preview, evening',round(time.monotonic()-start,1),'s',flush=True)
    expect(album.locator('[data-style]')).to_have_value('evening')
    evening = images.evaluate_all(shots)
    assert len(set(evening)) == 3
    assert all(a != b for a,b in zip(daylight,evening,strict=True))
    assert original!=album.locator('[data-view-download]').get_attribute('href')
    expect(album.locator('[data-create]')).to_be_disabled()
    expect(album.locator('[data-consent]')).not_to_be_checked()
    assert album.locator('[data-preview]').evaluate('c=>c.width===1191 && c.height===842')
    page.set_viewport_size({'width':390,'height':844})
    assert album.evaluate('(d)=>d.scrollWidth<=d.clientWidth+1')
    page.set_viewport_size({'width':1440,'height':1000})
    print('Three decoded shots, four styles, evening light and A3 cover verified without billing',flush=True)
    for key, name in [('client','01_Client'),('assembly','02_Assembly'),('xray','03_Xray_2D'),('purchase','04_Purchase')]:
        button=album.locator(f'[data-{key}-book]')
        expect(button).to_be_enabled(timeout=40000)
        with page.expect_download() as downloaded:
            button.click()
        assert downloaded.value.suggested_filename == 'MF_'+name+'_A3.pdf'
        assert downloaded.value.path().read_bytes()==b'test download'
    album.get_by_role('button',name='Закрыть').click()
    print('All four A3 book downloads verified on one saved project',flush=True)
    # Reuse two local WebGL frames for a synthetic receipt. No model or billed
    # endpoint is ever called and the response stays in this browser fixture.
    if os.getenv('MF_QA_LIVE')=='true':
        received=[]
        def receipt(route):
            ref=route.request.post_data_json['preview_data_url']
            route.fulfill(json={'state':'ready','render_style':'premium','image_data_url':original,
                'reference_data_url':ref,'geometry_check':{'state':'review','axes':['vertical']}})
        def export_view(route):
            received.append(route.request.post_data_json['photo'])
            route.fulfill(body='test download',content_type='application/pdf',headers={'X-MF-Album-Price':'{"pages":5}'})
        page.route(root+'sales-photo/reuse',receipt)
        page.route(root+'sales-album.pdf',export_view)
        page.locator('#presentation-open').click()
        expect(album.locator('[data-accept]')).to_be_enabled(timeout=110000)
        expect(album.locator('[data-diff]')).to_be_visible()
        expect(album.locator('[data-client-book]')).to_be_disabled()
        expect(album.locator('[data-create]')).to_be_hidden()
        assert not received
        expect(album.locator('[data-inspection]')).to_contain_text('стойки')
        split=album.locator('[data-split]')
        split.press('Home')
        expect(split).to_have_value('0')
        after=album.locator('[data-diff]').evaluate('c=>c.toDataURL("image/jpeg",.5)')
        split.press('End')
        expect(split).to_have_value('100')
        assert after!=album.locator('[data-diff]').evaluate('c=>c.toDataURL("image/jpeg",.5)')
        album.locator('[data-alternate]').click()
        expect(album.locator('[data-pdf]')).to_be_visible(timeout=30000)
        expect(album.locator('[data-client-book]')).to_be_enabled()
        assert received==[False]
        album.get_by_role('button',name='Закрыть').click()
        print('Published viewer verified: review prevents auto-export, split works and free PDF uses WebGL',flush=True)


def install_profile_kitchen(page, projects):
    from backend.v2.three_d_api import Update
    from backend.v2.project_validation import project_validation_issues
    from pydantic import ValidationError
    import subprocess
    from uuid import uuid4

    scene_data=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
import {kitchenFields,kitchenSpec} from './backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {saveKitchen} from './backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {StateAdapter} from './backend/v2/cabinet_assets/planner/state-adapter.mjs';
const state={schema_version:2,room:{width:3000,height:2700,depth:3600,setup_complete:true},items:[]};
const a=new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,
 selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
 select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
let left=-1500;
for(const [id,width,article,edge,depth] of JSON.parse(process.argv[1])){
 const f=kitchenFields(id);
 Object.assign(f,{width,handle:article,orientation:'horizontal'});
 if(!id.startsWith('tall-'))f.height=722;
 if(depth)f.depth=depth;
 if(edge)f.handlePosition={edge,from:'center',offset:0,inset:0};
 if(id==='base-drawer-unit'){f.workshop.drawers=3;f.drawerSeries='aq';}
 if(id==='base-sink')f.swing='left';
 const pos={x:left+width/2,z:-1450,rotation:0,elevation_mm:0};
 saveKitchen(a,{fields:f,rowPosition:pos});left+=width;
}
process.stdout.write(JSON.stringify(state));
""",json.dumps([['base-sink',600,'67698','top',510],['base-dishwasher',600,'67698','top',550],
                  ['base-drawer-unit',900,'67698','top',510]])]))
    pid=str(uuid4())
    projects.projects[pid]={'project_id':pid,'version':1,'name':'QA kitchen','scene':scene_data}
    url=f'/api/v2/3d-projects/{pid}'
    validated=[]
    def isolated_save(route):
        if route.request.method=='PATCH':
            accepted=Update.model_validate(route.request.post_data_json)
            assert accepted.scene.items[8].item_id.endswith(':dishwasher-face')
            assert accepted.scene.items[8].blank_edge_pull.article=='67698'
            validated.append(True)
        assert projects.route(route,url)
    page.route("**"+url,isolated_save)
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid)
    assert scene(page).items[8].item_id.endswith(':dishwasher-face')
    # Generate the same safe error response on an invalid COPY. Replaying the
    # failed save via the public module keeps expected 422s out of console logs.
    negative=json.loads(json.dumps(projects.projects[pid]['scene']))
    negative['items'][8]['blank_edge_pull']['article']='75975'
    problems=[]
    try:
        Scene.model_validate(negative)
    except ValidationError as error:
        problems=project_validation_issues(error.errors())
    assert problems and problems[0]['item_index']==8
    # Reproduce an already open tab whose autosave and album both got a 422.
    # Only the rejected write is simulated. Retry uses the browser's own
    # save code with real validation and a project store isolated from users.
    page.evaluate("""issues=>{
        const engine=MF_PROJECT_SAFETY.engine;
        window.qaRestoreSave=()=>{engine.send=MF_PLANNER.bridge.saveSnapshot;};
        engine.send=async()=>{throw Object.assign(Error('VALIDATION_ERROR'),{status:422,issues});};
    }""",problems)
    page.locator('#project-name').fill('QA kitchen edited')
    warning=page.locator('#project-save-warning')
    expect(warning).to_be_visible(timeout=30000)
    expect(page.locator('#studio-save-state')).to_have_text('Сохранено на устройстве')
    page.locator('#presentation-open').click()
    album=page.locator('#kitchen-album-dialog')
    expect(album.locator('[data-draft-warning]')).to_be_visible(timeout=50000)
    expect(album.locator('[data-problem]')).to_contain_text('Фасад посудомойки')
    expect(album.locator('[data-style]')).to_be_enabled(timeout=135000)
    expect(album.locator('[data-view-download]')).to_be_visible()
    expect(album.locator('[data-create]')).to_be_hidden()
    for doc in ('client','assembly','xray','purchase'):
        expect(album.locator(f'[data-{doc}-book]')).to_be_disabled()
    expect(album.locator('[data-angles] canvas')).to_have_count(3)
    assert album.locator('[data-angles] canvas').evaluate_all("els=>new Set(els.map(e=>e.toDataURL())).size===3")
    assert not validated
    album.locator('[data-return]').click()
    print('Published draft-only UI, affected part, free view and payment guard verified',flush=True)
    page.evaluate('()=>window.qaRestoreSave()')
    warning.get_by_role('button',name='Повторить',exact=True).click()
    expect(warning).to_be_hidden(timeout=40000)
    expect(page.locator('#studio-save-state')).to_have_attribute('data-dirty','false')
    assert validated and projects.projects[pid]['version']>1
    assert projects.projects[pid]['name']=='QA kitchen edited'
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid)
    expect(page.locator('#project-name')).to_have_value('QA kitchen edited')
    assert scene(page).items[8].blank_edge_pull.article=='67698'
    print('Valid dishwasher profile saved, validated and reopened in an isolated kitchen',flush=True)
    return pid


def exercise_sizes(page,projects):
    from uuid import uuid4
    pid=str(uuid4())
    projects.projects[pid]={'project_id':pid, 'version':1, 'name':'QA boards', 'scene':{
        'schema_version':2,'room':{'width':3000,'depth':3000,'height':2800,'setup_complete':True},'items':[]}}
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid)
    panel(page,'left','catalog')
    page.locator('#module-tabs [data-module-filter="blanks"]').click()
    form=page.locator('#mf-blank-catalog')
    form.get_by_role('button',name='Отдельная деталь',exact=True).click()
    length=form.locator('input[name="length"]')
    width=form.locator('input[name="partWidth"]')
    for inp in (length,width):
        expect(inp).to_have_attribute('step','0.5')
    length.fill('500.3')
    width.fill('500.8')
    width.press('Tab')
    expect(length).to_have_value('500.5')
    expect(width).to_have_value('501')
    form.locator('[data-blank-add]').click()
    assert len(scene(page).items)==1, form.inner_text()[-240:]
    print('Published manual panel snapped to 500.5 x 501',flush=True)
    page.evaluate('()=>MF_PLANNER.bridge.save()')
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid)
    item=scene(page).items[0]
    assert (item.blank_length_mm,item.blank_width_mm)==(500.5,501)
    print('Published manual panel retained dimensions on reopen',flush=True)
    inspector=page.locator('#mf-blank-inspector input[name="length"]')
    if not inspector.is_visible():
        panel(page,'right')
    # The first board is placed against the left wall. Move its centre into
    # the room before enlarging it so both ends have space to expand.
    position=page.locator('#mf-blank-inspector input[name="x"]')
    position.fill('0')
    position.press('Tab')
    assert scene(page).items[0].x == 0
    inspector.fill('600.5')
    inspector.press('Tab')
    assert scene(page).items[0].blank_length_mm == 600.5
    page.evaluate('()=>MF_PLANNER.bridge.save()')
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid)
    item=scene(page).items[0]
    assert (item.blank_length_mm,item.blank_width_mm,item.width,item.depth)==(600.5,501,600.5,501)
    close_panels(page)
    with page.expect_download() as downloaded:
        click_bazis_export(page)
    package=json.loads(downloaded.value.path().read_text(encoding='utf-8-sig'))
    assert package['minimum_importer']=='9.9.90'
    board=next(row['blank'] for row in package['items'] if row.get('blank'))
    assert (board['length'],board['width'],board['size_step_mm'])==(600.5,501,.5)
    print('Published manual panel input, snap 500.3 and 500.8, save, reopen, edit and BAZIS export verified',flush=True)


def verify_inline_cards(page, projects, project_id):
    if os.getenv('MF_QA_LIVE')=='true':
        from pathlib import Path
        from hashlib import sha256
        # Public static GETs only. Project API calls use isolated fixtures.
        landing=page.request.get('https://www.martinforest.by/constructor',max_redirects=0)
        assert landing.status==200 and '3d.js?v=20261218-half-mm' in landing.text(), landing.status
        exact=page.request.get('https://martin-forest-v2-staging-production.up.railway.app/constructor.html')
        assert exact.status==200 and '3d.js?v=20261218-half-mm' in exact.text(), exact.status
        print('Published constructor entrypoints match on both domains',flush=True)
        for path in ('part-size.mjs','blanks-ui.mjs','wardrobe-niches.mjs','wardrobe-trim-layout.mjs','wardrobe-door-hardware.mjs','bazis-drawers-import.js'):
            url='https://www.martinforest.by/account/planner/'+path
            version='?v=9.9.90' if path=='bazis-drawers-import.js' else ''
            published=page.request.get(url+version)
            assert published.status==200, (path,published.status)
            if version:
                assert 'Martin_Forest_Import_v9_9_90.js' in published.headers['content-disposition']
            expected=Path('backend/v2/cabinet_assets/planner',path).read_bytes()
            assert sha256(published.body()).digest()==sha256(expected).digest(),path
        print('Published panel sizes, drawer distribution, trim and importer match',flush=True)
        for resource in ('planner/kitchen-album-ui.mjs','planner/presentation-capture.mjs','planner/scene.mjs','3d.js','3d.css'):
            tag='20261217-profile-save' if resource in ('3d.js','planner/kitchen-album-ui.mjs') else '20261217-photo-studio'
            if resource=='3d.js':tag='20261218-half-mm'
            published=page.request.get('https://www.martinforest.by/account/'+resource+'?v='+tag,max_redirects=0)
            assert published.status==200, (resource,published.status)
            expected=Path('backend/v2/cabinet_assets',resource).read_bytes()
            assert sha256(published.body()).digest()==sha256(expected).digest(), resource
            print('Published album asset matches:',resource,flush=True)
    check_compact_actions(page, project_id)
    target, sibling = install_wardrobes(page)
    before = scene(page)
    initial = page.evaluate('() => MF_PLANNER.adapter.projectId')
    assert project_id == initial
    original = group(before, sibling)
    wardrobe_dialog = page.locator('#planner-assistant-dialog')
    page.evaluate("""id => {
        const app=MF_PLANNER;app.adapter.select(id+':left');app.assistant.open('update');
    }""", target)
    wardrobe_dialog.get_by_role('button', name='3. Наполнение', exact=True).click()
    expect(wardrobe_dialog.locator('[data-wardrobe-filling], .ready-entry')).to_have_count(0)
    wardrobe_dialog.get_by_role('button', name='1. Корпус', exact=True).click()
    wardrobe_dialog.get_by_role('button', name='Выбрать готовое наполнение', exact=True).click()
    fillings = wardrobe_dialog.locator('.ready-entry [data-ready-pick]')
    expect(fillings).to_have_count(4)
    assert fillings.locator('img').evaluate_all("""async images => {
        for(const img of images)img.loading='eager';
        await Promise.all(images.map(img=>img.decode()));
        return images.every(img=>img.src.includes('/wardrobe-layout-images/') && img.naturalWidth>0);
    }""")
    fillings.filter(has_text='Шкаф для двоих').click()
    expect(wardrobe_dialog).to_be_hidden()
    after = scene(page)
    item = group(after, target)[0]
    spec = item.assistant_carcass.spec
    assert (spec.width,spec.height,spec.depth) == (1200,2230,580)
    assert spec.sections==3 and len(spec.rods)==3 and spec.drawerBanks
    assert str(item.body_variant_id)==WHITE and group(after, sibling)==original
    assert {str(p.body_variant_id) for p in group(after,target) if p.item_id.endswith((':door-left',':door-right'))}=={OLD_FRONT}
    assert page.evaluate('() => MF_PLANNER.scene.wardrobeMotion.open && MF_PLANNER.scene.wardrobeMotion.door === 1')
    print('Wardrobe preset changed only the selected wardrobe and opened the doors', flush=True)

    dialog = page.get_by_role('dialog', name='Собрать кухню', exact=True)
    for key in KITCHENS:
        page.locator('#kitchen-row-open').click()
        dialog.get_by_label('Стена для расстановки').select_option('B')
        pictures(dialog.locator('[data-kitchen-recipe]'))
        if key == 'straight-electric':
            size = dialog.get_by_label('Длина кухни, мм')
            expect(size).to_be_hidden()
            dialog.get_by_text('Расстановка по размеру', exact=True).click()
            size.fill('3000')
            expect(dialog.locator('.kitchen-layout-options article')).to_have_count(3)
            dialog.get_by_role('button', name='Параметры кухни', exact=True).click()
            parameters = page.get_by_role('dialog', name='Параметры кухни', exact=True)
            note = parameters.get_by_role('complementary', name='Напоминание по исходникам Gola')
            expect(note).to_be_hidden()
            parameters.get_by_text('Служебные заметки', exact=True).click()
            expect(note).to_be_visible()
            parameters.get_by_role('button', name='Закрыть', exact=True).click()
        dialog.locator(f'[data-kitchen-recipe="{key}"]').click()
        expect(dialog).to_be_hidden(timeout=12000)
        data = scene(page)
        assert page.evaluate('() => MF_PLANNER.adapter.projectId') == project_id
        assert group(data, sibling)==original and group(data,target)==group(after,target)
        kitchen=[p for p in data.items if p.assistant_carcass and p.assistant_carcass.spec.kitchenModel]
        assert kitchen and all(not p.assistant_carcass.name.startswith('ИИ · ') for p in kitchen)
        assert {str(p.assistant_carcass.spec.kitchenMaterials.body) for p in kitchen}=={WHITE}
        assert data.kitchenParameters.lowerHeight==860
        assert {str(p.assistant_carcass.spec.kitchenMaterials.front) for p in kitchen}=={OAK_FRONT}
        assert page.evaluate('id => MF_PLANNER.adapter.material(id)?.variant_id', OAK_FRONT)==OAK_FRONT
        assert {str(p.countertopMaterialId) for p in kitchen if p.countertopMaterialId}=={WORKTOP_ID}
        assert {p.rotation for p in kitchen} == ({0,90} if key.startswith('corner') else {90})
        assert any(f.kind=='gas_cooker' for f in data.room.features)==key.endswith('gas')
        if key!='corner-gas':
            page.evaluate('() => MF_PLANNER.history.undo()')
            assert scene(page).items==after.items and scene(page).room==after.room
    page.evaluate('() => MF_PLANNER.bridge.save()')
    assert len(projects.projects)==1
    page.evaluate('id => MF_PLANNER.bridge.open(id)', project_id)
    saved=scene(page)
    assert group(saved,target)[0].assistant_carcass.spec.sections==3 and group(saved,sibling)==original
    assert any(f.kind=='gas_cooker' and f.wall=='a' for f in saved.room.features)
    expect(page.locator('#planner-ready-solutions')).to_be_visible()
    saved_kitchen = [part for part in projects.projects[project_id]['scene']['items']
                     if (part.get('assistant_carcass') or {}).get('spec', {}).get('kitchenModel')]
    for part in saved_kitchen:
        part['assistant_carcass']['name'] = 'ИИ · '+part['assistant_carcass']['name']
        part['name'] = 'ИИ · '+part['name']
    saved_kitchen[0]['name'] = 'Моя боковина'
    page.evaluate('id => MF_PLANNER.bridge.open(id)', project_id)
    restored = scene(page)
    for old, new in zip(saved.items, restored.items, strict=True):
        assert old.model_dump(exclude={'name'}) == new.model_dump(exclude={'name'})
        assert new.name == ('Моя боковина' if new.item_id == saved_kitchen[0]['item_id'] else old.name)
    check_export_menu(page, project_id)
    if os.getenv("MF_QA_LIVE")=="true":
        kitchen_id=install_profile_kitchen(page,projects)
        check_album_downloads(page,kitchen_id)
        exercise_sizes(page,projects)
    else:
        check_album_downloads(page,project_id)
    page.set_viewport_size({'width': 390, 'height': 844})
    assert page.evaluate("""() => {
        const rect=selector=>document.querySelector(selector).getBoundingClientRect();
        return rect('.mf3d-top-actions').bottom<=rect('.mf3d-top').bottom &&
            getComputedStyle(document.getElementById('presentation-open')).whiteSpace==='nowrap';
    }""")
    check_view_menu(page)
    open_toolbar_menu(page, '.studio-menu')
    page.locator('.studio-menu #studio-help').click()
    expect(page.locator('#studio-help-dialog')).to_be_visible()
    page.keyboard.press('Escape')
    print('Compact tools, saved kitchen names, real BAZIS download and mobile menus verified', flush=True)
    print('Four kitchen cards applied their catalogue materials, respected the wall, and saved in the current project', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--live', action='store_true')
    # In the published-assets suite only public static GETs reach the site.
    exercise(parser.parse_args().live or os.getenv('MF_QA_LIVE')=='true', verify_inline_cards,
             capabilities={'constructor_excel_export': True, 'constructor_assembly_pdf': True})
