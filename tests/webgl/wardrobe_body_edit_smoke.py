"""Offline direct case resizing and selection of an individual panel."""
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright
from wardrobe_precision_smoke import HTML, ROOT, SETUP


def exercise():
    def serve(route):
        path = urlparse(route.request.url).path.replace('/account/planner/', '/')
        if path == '/':
            route.fulfill(content_type='text/html', body=HTML,
                          headers={'content-security-policy': "default-src 'self'"})
            return
        file = (ROOT / path[1:]).resolve()
        if ROOT not in file.parents or not file.is_file():
            route.abort()
            return
        mime = {'.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css'}
        route.fulfill(content_type=mime.get(file.suffix, 'text/javascript'), body=file.read_bytes())

    with sync_playwright() as runtime:
        browser = runtime.chromium.launch()
        page = browser.new_page(viewport={'width': 900, 'height': 820})
        page.set_default_timeout(20000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.route('**/*', serve)
        page.goto('https://wardrobe.invalid/')
        page.evaluate(SETUP)
        page.evaluate("""async ()=>{
          const {AssistantUI}=await import('/assistant-ui.mjs');
          const {wireBodySizing}=await import('/wardrobe-surround-ui.mjs');
          const {wardrobeSpec}=await import('/wardrobe-questionnaire.mjs');
          const {buildCarcass}=await import('/carcass-model.mjs');
          const {wardrobeDrawing}=await import('/wardrobe-drawing.mjs');
          const {machiningControls}=await import('/panel-machining-ui.mjs');
          const material={variant_id:crypto.randomUUID(),name:'Декор 16',thickness:16};
          Object.assign(ui,{step:0,view:'body',current:{items:[],metadata:{}},
            app:{adapter:{room:{height:2800}},bridge:{request:async()=>({items:[material]}),material:()=>null,cacheMaterial(){}}},
            pickShelf:AssistantUI.prototype.pickShelf,select:AssistantUI.prototype.select,
            draw(){
             this.previewBuilt=buildCarcass(wardrobeSpec(ui.fields),{idPrefix:'precision'});
             ui.drawing.innerHTML=wardrobeDrawing(this.previewBuilt,'sections',0,null,null,{editor:true,bodySizing:true}).svg;
            },
            render(){ui.form.replaceChildren();ui.draw();if(this.view==='machining')machiningControls(ui);},
            changed(){ui.render();}
          });
          ui.drawing.onclick=e=>ui.pickShelf(e);
          ui.drawing.style.width='450px';ui.draw();wireBodySizing(ui);
        }""")
        def move(key, dx, dy):
            hit = page.locator('[data-body-drag="'+key+'"]')
            target = hit.bounding_box()
            x = target['x']+target['width']*(.25 if key in ['top','bottom'] else .5)
            y = target['y']+target['height']*(.33 if key in ['left','right'] else .5)
            page.mouse.move(x, y)
            page.mouse.down()
            page.mouse.move(x+dx, y+dy, steps=4)
            page.mouse.up()
            assert not errors, errors
            assert page.evaluate('ui.view')=='body', key
        move('left', 12, 0)
        first = page.evaluate('ui.fields.width')
        assert first < 1036 and page.evaluate('ui.widthAnchor')=='right'
        move('right', 18, 0)
        assert page.evaluate('ui.fields.width') > first and page.evaluate('ui.widthAnchor')=='left'
        move('top', 0, 10)
        height = page.evaluate('ui.fields.height')
        assert height < 2200
        move('bottom', 0, -8)
        assert page.evaluate('ui.fields.height+ui.fields.elevation') == height
        assert page.evaluate('ui.fields.elevation') > 0
        page.locator('[data-body-edge="left"]').click()
        edit = page.locator('[data-body-edit]')
        edit.locator('input').fill('975')
        edit.get_by_label('Сохранить').select_option('center')
        edit.get_by_text('Применить', exact=True).click()
        assert page.evaluate('ui.fields.width')==975 and page.evaluate('ui.widthAnchor')=='center'
        page.locator('[data-body-drag="left"]').click()
        assert page.evaluate('ui.partFitOpen')=='left', errors
        page.get_by_text('Материал, кромка и текстура · 18 мм', exact=True).click()
        page.get_by_label('Толщина выбранной детали, мм').select_option('16')
        page.get_by_text('Найти материал', exact=True).click()
        page.get_by_text('Декор 16 · 16 мм', exact=True).click()
        assert page.evaluate('ui.previewBuilt.parts.find(p=>p.key==="left").item.width') == 16
        assert not errors, errors
        browser.close()


if __name__ == '__main__':
    exercise()
