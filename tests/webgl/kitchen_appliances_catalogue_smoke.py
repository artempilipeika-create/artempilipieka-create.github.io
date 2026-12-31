"""Use the constructor catalogue, inspectors and local draft storage in Chromium."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import expect

from tests.webgl.wardrobe_niche_smoke import exercise
from tests.webgl.navigation import click_bazis_export
from backend.v2.three_d_api import Scene


DECOR = {
    'variant_id': 'a5a36d99-9b12-416a-a38f-c9d2fa47b49d',
    'name': 'QA Decor 18', 'article': 'QA-18', 'thickness': 18, 'kind': 'material',
    'visual': {'visual_status': 'COLOR_ONLY', 'render_color': '#9f3858'},
}


def reset(page):
    page.evaluate("""() => {
        const app=MF_PLANNER, a=app.adapter;
        for(const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
        a.state.items=[]; a.room.features=[]; app.scene.clearSelection(); app.equipment.clear();
        a.select(null); app.history.reset(); a.notify();
    }""")


def dom_click(locator):
    locator.evaluate('button => button.click()')


def opened(page, pid):
    page.wait_for_function(
        'pid => document.body.dataset.plannerReady==="true" && MF_PLANNER.adapter.projectId===pid', arg=pid
    )


def furniture(page):
    return page.evaluate("""() => {
        const app=MF_PLANNER, a=app.adapter;
        return {items:a.items, selected:a.selected?.item_id, meshes:a.items.flatMap(it => {
            const g=app.scene.entries.get(it.item_id)?.group, result=[];
            g?.traverse(m => {
                if(g.visible && m.isMesh && m.visible && !m.userData.visualOnly && m.geometry.attributes.position?.count)
                    result.push([m.material?.userData?.variantId || null,m.material?.color?.getHexString() || null]);
            });
            return result;
        }), status:document.getElementById('status').textContent};
    }""")


def pick_color(page):
    kind=page.evaluate("""() => {
        const a=MF_PLANNER.adapter;
        return a.template(a.selected)?.production?.dishwasher?'front':'body';
    }""")
    field=page.locator('#'+kind+'-search')
    field.evaluate("""input => {
        input.value='QA-18'; input.dispatchEvent(new Event('input',{bubbles:true}));
    }""")
    dom_click(page.locator('#'+kind+'-results .material-result').first)


def check_loft_opening(page, form):
    canvas=form.locator('.wardrobe-live canvas')
    expect(canvas).to_be_visible()
    # The framebuffer is already copied upright. A CSS flip mirrors the actual window
    # even when the 3D transform and the pixels read directly from the canvas are right.
    expect(canvas).to_have_css('transform','none')

    def edges():
        return page.evaluate("""() => {
            const preview=MF_PLANNER.aiKitchen.preview;
            const door=preview.adapter.items.find(i=>i.item_id==='questionnaire-preview:door-left');
            const group=preview.entries.get(door.item_id).group;
            const point=preview.camera.position.clone();
            const y=height=>group.localToWorld(point.set(0,height*.001,door.depth*.0005)).y;
            return [y(door.height),y(0)];
        }""")

    form.get_by_role('button',name='Опустить фасад',exact=True).click()
    page.wait_for_function('() => Math.abs(MF_PLANNER.aiKitchen.preview.entries.get("questionnaire-preview:door-left").group.rotation.x)<1e-8')
    closed_top,closed_bottom=edges()
    form.get_by_role('button',name='Поднять фасад',exact=True).click()
    page.wait_for_function('() => Math.abs(MF_PLANNER.aiKitchen.preview.entries.get("questionnaire-preview:door-left").group.rotation.x+Math.PI/2)<1e-8')
    lifted_top,lifted_bottom=edges()
    assert abs(lifted_top-closed_top)<.00001
    assert abs(lifted_bottom-lifted_top)<.00001 and lifted_bottom>closed_bottom


def check_one_card(page, attr, code):
    reset(page)
    if code=='wall-loft':
        page.evaluate("""async()=>{
            const {standardFields,saveKitchen}=await import('/account/planner/ai-kitchen-project.mjs');
            const a=MF_PLANNER.adapter;
            saveKitchen(a,{fields:{...standardFields(a,'wall-swing'), height:720}});
        }""")
    card=page.locator(f'#module-catalogue [data-{attr}="{code}"]').first
    hood=card.get_attribute('data-ai-kitchen')=='wall-hood'
    dom_click(card)
    if attr=='ai-kitchen' and code in ('base-corner','wall-corner'):
        turn=page.get_by_role('dialog',name='Сторона угла')
        expect(turn.locator('[data-corner-hand]')).to_have_count(2)
        turn.locator('[data-corner-hand="left"]').click()
    page.wait_for_function('() => document.getElementById("ai-kitchen-dialog").open || MF_PLANNER.adapter.items.length>0')
    ai=page.locator('#ai-kitchen-dialog')
    if attr=='ai-kitchen' and code in ('base-corner','wall-corner'):
        # Choosing the side creates a complete turn and selects its new cabinet.
        pair=page.evaluate("""() => {
            const {adapter:a,aiKitchen}=MF_PLANNER;
            const groups=new Map(a.items.map(i=>[i.assistant_carcass.group_id,i.assistant_carcass]));
            const selected=a.selected.assistant_carcass;
            const root=[...groups.values()].find(m=>m.spec.kitchenModel.endsWith('-corner'));
            aiKitchen.moduleSwitch.close();
            return [groups.size,root.spec.kitchenModel,selected.spec.kitchenModel,selected.spec.width,
                    Math.abs(root.position.rotation-selected.position.rotation)%180];
        }""")
        assert pair==[2,code,code.replace('-corner','-swing'),600,90],pair
        # Shift-click retains the standalone form, including explicit VMUD depth
        # and per-cabinet material and foot edits below.
        reset(page)
        card.evaluate("""b=>b.dispatchEvent(new MouseEvent('click',{bubbles:true,shiftKey:true}))""")
        page.wait_for_function('() => document.getElementById("ai-kitchen-dialog").open || MF_PLANNER.adapter.items.length>0')
    save=ai.locator('footer .primary')
    def apply_card():
        dom_click(save)
        if hood:
            route=page.locator('#hood-route-dialog')
            expect(route).to_contain_text('Вертикально вверх')
            expect(route.locator('svg')).to_be_visible()
            dom_click(route.get_by_role('button',name='Применить',exact=True))
            expect(route).to_have_count(0)
            assert page.evaluate('MF_PLANNER.adapter.items.filter(p=>p.blank_vent?.diameter===160).length')==2
        assert not ai.is_visible(), ai.locator('footer [role=status]').inner_text()
    if ai.is_visible():
        if code=='wall-loft':
            check_loft_opening(page,ai)
            ai.get_by_label('Газлифт',exact=True).select_option('115818')
        if code=='wall-corner':
            depth=ai.locator('[name=returnDepth]')
            expect(depth).to_have_value('')
            expect(save).to_be_disabled()
            dom_click(ai.locator('.ai-turn-note').get_by_role('button',name='340 мм',exact=True))
            expect(depth).to_have_value('340')
            expect(ai.locator('.ai-turn-plan')).to_contain_text('До фасада 358 мм')
            ai.locator('[name=swing]').select_option('right')
            expect(depth).to_have_value('')
            expect(save).to_be_disabled()
            depth.fill('303')
            expect(ai.locator('.ai-gap-scale')).to_be_visible()
            expect(ai.locator('[data-kitchen-wall-gaps]')).to_contain_text('Свободно слева')
            expect(save).to_be_enabled()
        if hood:
            expect(ai.locator('[name=hoodDiameter]')).to_have_value('160')
            expect(ai.locator('[name=hoodHinge]')).to_have_value('both')
        apply_card()
    before=furniture(page)
    assert before['items'] and before['meshes'], before['status']
    if code=='wall-corner':
        corner=before['items'][0]['assistant_carcass']['spec']
        assert corner['workshop']['returnDepth']==303 and corner['workshop']['blind']==371
        assert corner['front']['swing']=='right'
        assert any(it['item_id'].endswith(':corner-strip-edge-face') and it['depth']==50 for it in before['items'])
    if any(it.get('assistant_carcass') for it in before['items']):
        if code=='wall-loft':
            loft=next(i for i in before['items'] if (i.get('assistant_carcass') or {}).get('spec',{}).get('kitchenModel')=='wall-loft')
            host=next(i for i in before['items'] if i['item_id'].endswith(':top') and i['assistant_carcass']['spec']['kitchenModel']=='wall-swing')
            assert loft['assistant_carcass']['position']['elevation_mm']==host['elevation_mm']+host['height']
            assert loft['assistant_carcass']['spec']['kitchenLiftArticle']=='115818'
        page.evaluate('() => MF_PLANNER.aiKitchen.edit("hardware")')
        expect(ai).to_be_visible(timeout=5000)
        manual=ai.get_by_role('button',name='Ручной режим',exact=True)
        if manual.is_visible():dom_click(manual)
        foot=ai.locator('[data-foot="88214"]')
        tested_foot=foot.count()>0
        if tested_foot:
            dom_click(foot)
            assert foot.get_attribute('aria-pressed')=='true'
        dom_click(ai.locator('[data-tab="materials"]'))
        title='Фасады' if code=='base-dishwasher' else 'Корпус'
        picker=ai.locator('fieldset.ai-picker').filter(has=page.get_by_text(title,exact=True)).first
        dom_click(picker.get_by_role('button',name='Найти',exact=True))
        dom_click(picker.get_by_role('button',name='QA Decor 18 · 18 мм',exact=True))
        assert not save.is_disabled(), ai.locator('footer [role=status]').inner_text()
        apply_card()
    else:
        tested_foot=page.evaluate("""() => {
            const a=MF_PLANNER.adapter,i=a.selected,input=document.getElementById('leg-height');
            if(!globalThis.MF_FURNITURE_CORE.kitchenSettings(i)||input.disabled)return false;
            input.value='150';input.dispatchEvent(new Event('change',{bubbles:true}));return true;
        }""")
        pick_color(page)
    after=furniture(page)
    assert after['items'] and [DECOR['variant_id'],DECOR['visual']['render_color'][1:]] in after['meshes'], (
        code, '3D color not applied', after['status'])
    if tested_foot:
        item=after['items'][0]
        if item.get('assistant_carcass'):
            old=before['items'][0]['assistant_carcass']['spec']
            spec=item['assistant_carcass']['spec']
            assert spec['height']==old['height'] and spec['feet']['article']=='88214', code
        else:
            assert item['body_height']==before['items'][0]['body_height'] and item['base_height']==150, (code,after['status'])
    return tested_foot


def catalogue(page, projects, pid):
    opened(page,pid)
    dom_click(page.locator('#module-scopes [data-catalogue-scope="kitchen"]'))
    gallery_url=page.locator('#planner-interior-gallery').evaluate('link=>link.href')
    assert gallery_url.endswith('/interior-models')
    gallery=page.context.new_page()
    errors=[]
    gallery.on('pageerror',lambda error:errors.append(str(error)))
    try:
        gallery.goto(gallery_url+'#washer')
        expect(gallery.locator('h2')).to_have_text('Стиральная машина',timeout=30000)
        gallery.locator('#next').click()
        expect(gallery.locator('h2')).to_have_text('Сушильная машина')
        # Reproduce devices where WebGL2 cannot be created. Only this test tab is affected.
        gallery.add_init_script("""{
          const get=HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext=function(type,...args){
            return type==='webgl2'?null:get.call(this,type,...args);
          };
        }""")
        gallery.set_viewport_size({'width':390,'height':820})
        gallery.reload()
        expect(gallery.locator('h2')).to_have_text('Сушильная машина',timeout=30000)
        gallery.locator('#group').select_option('decor')
        expect(gallery.locator('h2')).to_have_text('Растение в кашпо')
        # Olive leaves have nearly equal red and green, but much less blue.
        gallery.wait_for_function("""()=>{
          const c=document.querySelector('canvas'),ctx=c.getContext('2d');
          const data=ctx.getImageData(0,0,c.width,c.height).data;
          let leafPixels=0;
          for(let i=0;i<data.length;i+=40)
            if(data[i+1]-data[i+2]>18 && ++leafPixels>=50)return true;
          return false;
        }""",timeout=12000)
        assert not errors,errors
        print('Interior gallery: navigation and coloured canvas without WebGL verified',flush=True)
    finally:
        gallery.close()
    page.set_default_timeout(12000)
    page.locator('#module-catalogue [data-ai-kitchen]').first.wait_for(state='attached')
    cards=page.locator('#module-catalogue .mf3d-module').evaluate_all("""cards => cards.flatMap(b => {
        for (const attr of ['bazis','template','module','ai-kitchen']) {
            const value=b.getAttribute('data-'+attr); if(value)return [[attr,value]];
        }
        return [];
    })""")
    cards=list(dict.fromkeys(map(tuple,cards)))
    assert cards and {'bazis','ai-kitchen'} <= {attr for attr,_ in cards}
    faults,legs=[],0
    for attr,code in cards:
        try:
            legs+=check_one_card(page,attr,code)
        except Exception as error:
            faults.append(f'{attr} {code}: {error}')
            print(f'Catalogue check failed for {attr} {code}: {error}',flush=True)
    print(f'Catalogue: {len(cards)} cards; {legs} adjustable 150 mm bases; {len(faults)} failures',flush=True)
    assert not faults, '\n'.join(faults)


def equipment_click(page, kind, cabinet_id=None):
    point=page.evaluate("""({kind,cabinetId}) => {
        const app=MF_PLANNER,s=app.scene;
        if(cabinetId)s.fit('selected');else s.fit('room');
        s.camera.updateMatrixWorld();s.scene.updateMatrixWorld(true);
        const entry=cabinetId?s.entries.get(cabinetId):s.roomFeatures.find(e=>e.group.userData.kind===kind);
        const r=s.canvas.getBoundingClientRect();
        const vectors=[];
        entry.group.traverse(m=>{
            if(!m.isMesh || (cabinetId && m.userData.appliance!==kind))return;
            m.geometry.computeBoundingBox();
            const center=m.geometry.boundingBox.min.clone();
            m.geometry.boundingBox.getCenter(center);center.z=m.geometry.boundingBox.max.z;
            vectors.push(m.localToWorld(center).project(s.camera));
        });
        for(const v of vectors){
            const x=r.left+(1+v.x)*r.width/2,y=r.top+(1-v.y)*r.height/2;
            const hit=s.pick(x,y);
            if(cabinetId?hit?.applianceId===cabinetId:hit?.featureId===entry.group.userData.roomFeatureId)
                return {x,y};
        }
    }""", {'kind':kind,'cabinetId':cabinet_id})
    assert point, (kind, cabinet_id, 'no independent 3D hit')
    page.mouse.click(point['x'],point['y'])
    expect(page.locator('#equipment-controls')).to_be_visible(timeout=6000)
    assert page.evaluate('() => !MF_PLANNER.adapter.selected')
    assert page.evaluate("""({kind,cabinetId})=>cabinetId?MF_PLANNER.equipment.builtInId===cabinetId:
        MF_PLANNER.equipment.selected?.kind===kind""",{'kind':kind,'cabinetId':cabinet_id})


def edit_size(page, width, height, depth):
    for key,value in [('width',width),('height',height),('projection',depth)]:
        control=page.locator('#equipment-'+key)
        control.fill(str(value));control.press('Tab')
        expect(control).to_have_value(str(value))


def appliances_and_trims(page, projects, pid):
    opened(page,pid)
    dom_click(page.locator('#module-scopes [data-catalogue-scope="kitchen"]'))
    card=lambda kind:page.locator(f'#module-catalogue [data-room-feature="{kind}"]')
    dom_click(page.locator('#module-catalogue [data-ai-kitchen="base-oven"]'))
    page.wait_for_function('() => MF_PLANNER.adapter.selected?.assistant_carcass?.spec.kitchenModel==="base-oven"')
    assert page.evaluate("""() => {
        const app=MF_PLANNER, p=app.adapter.selected.assistant_carcass.position;
        return app.interaction.nudge(-900-p.x,-600-p.z);
    }""")
    for kind, dims in [('gas_cooker',(555,905,570)),('fridge-freestanding-side-by-side',(890,1810,690))]:
        dom_click(card(kind))
        page.wait_for_function(
            """kind => MF_PLANNER.scene.roomEquipmentAssets?.entries.get(kind)?.ready""", arg=kind)
        page.evaluate('() => MF_PLANNER.equipment.clear()')
        equipment_click(page,kind)
        edit_size(page,*dims)
        stored=page.evaluate('() => MF_PLANNER.equipment.selected')
        assert (stored['width'],stored['height'],stored['projection'])==dims
    dom_click(page.locator('#module-catalogue [data-ai-kitchen="tall-fridge"]'))
    page.wait_for_function('() => MF_PLANNER.adapter.selected?.assistant_carcass?.spec.kitchenModel==="tall-fridge"')
    page.evaluate("""() => {
        const app=MF_PLANNER;
        app.scene.selectionScope='module';app.scene.xrayEnabled=true;app.scene.sync();
    }""")
    builtin=page.evaluate("""() => MF_PLANNER.adapter.items.find(i =>
        i.assistant_carcass?.spec.kitchenModel==='tall-fridge' && i.item_id.endsWith(':bottom')).item_id""")
    equipment_click(page,'fridge-integrated-double',builtin)
    edit_size(page,580,1760,510)
    expect(page.locator('#equipment-controls .equipment-error')).to_contain_text('выступает за размеры ниши')
    edit_size(page,550,1760,510)
    assert page.locator('#equipment-controls .equipment-error').inner_text()==''
    assert page.evaluate("""id => {
        const app=MF_PLANNER, a=app.adapter, refrigerator=a.items.find(i=>i.item_id===id);
        const meta=refrigerator.assistant_carcass;
        a.select(id); app.scene.cabinetSelection=meta.group_id;
        return app.interaction.nudge(900-meta.position.x,350-meta.position.z);
    }""",builtin)
    page.evaluate("""() => {
        const app=MF_PLANNER, a=app.adapter;
        const id=a.items.find(i=>i.assistant_carcass?.spec.kitchenModel==='base-oven').item_id;
        a.select(id);app.aiKitchen.edit();
    }""")
    page.locator('#ai-kitchen-dialog').get_by_role('button',name='Фальшпланка слева',exact=True).click()
    trim=page.locator('#kitchen-trim-dialog')
    trim.locator('[name=mount]').select_option('wall')
    expect(trim.locator('[name=width]')).to_have_value('50')
    trim.locator('[name=width]').fill('65')
    trim.get_by_role('button',name='Применить',exact=True).click()
    assert not trim.is_visible(),trim.locator('[role=status]').inner_text()
    page.locator('#kitchen-trim-open-right').click()
    expect(trim.get_by_label('Сторона при взгляде на фасад')).to_have_value('right')
    trim.locator('[name=projection]').fill('24')
    trim.locator('[name=height]').fill('700')
    trim.get_by_role('button',name='Применить',exact=True).click()
    assert not trim.is_visible(),trim.locator('[role=status]').inner_text()

    page.evaluate('() => MF_PLANNER.bridge.save()')
    scene=Scene.model_validate(projects.projects[pid]['scene'])
    parts=[it for it in scene.items if it.kitchen_trim]
    assert sorted((it.kitchen_trim.side,it.blank_axis,it.height) for it in parts)==[('left','front',722),('left','front',722),('left','side',722),('right','side',700)]
    assert next(it for it in scene.items if it.item_id==builtin).appliance_details.refrigerator.width==550
    from backend.v2.assembly_documents import prepare
    drawing=prepare(scene.model_dump(mode='json'))
    trim_ids={part.item_id for part in parts}
    assert any(trim_ids <= {part['id'] for part in module['parts']} for module in drawing.modules)
    with page.expect_download() as downloaded:
        click_bazis_export(page)
    payload=json.loads(Path(downloaded.value.path()).read_text(encoding='utf-8-sig'))
    exports=[it for it in payload['items'] if it.get('blank_item_id') in trim_ids]
    assert len(exports)==4 and len({it['assembly_module']['number'] for it in exports})==1
    assert all(it['cabinet_block']['id'] == str(parts[0].kitchen_trim.cabinet_id) for it in exports)
    page.evaluate('pid => MF_PLANNER.bridge.open(pid)',pid)
    opened(page,pid)
    assert len([p for p in furniture(page)['items'] if p.get('kitchen_trim')])==4
    assert page.evaluate("""() => {
        const state=MF_PLANNER.adapter.state;
        return state.room.features.some(f=>f.kind==='gas_cooker' && f.width===555) &&
          state.room.features.some(f=>f.kind==='fridge-freestanding-side-by-side' && f.width===890);
    }""")
    page.evaluate('id => MF_PLANNER.equipment.selectBuiltIn(id)',builtin)
    expect(page.locator('#equipment-width')).to_have_value('550')
    edit_size(page,548,1760,510)
    page.evaluate('() => MF_PLANNER.bridge.save()')
    reopened=Scene.model_validate(projects.projects[pid]['scene'])
    assert next(it for it in reopened.items if it.item_id==builtin).appliance_details.refrigerator.width==548
    print('Appliances: independent 3D selection, dimensions, two trim mounts, saved draft and BAZIS export',flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--live',action='store_true')
    parser.add_argument('--suite',choices=('catalogue','equipment','all'),default='all')
    args=parser.parse_args()
    if args.suite in ('catalogue','all'):
        exercise(args.live,catalogue,materials=(DECOR,))
    if args.suite in ('equipment','all'):
        exercise(args.live,appliances_and_trims,materials=(DECOR,))
