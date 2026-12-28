"""One offline browser exercising the real SVG, form, cancellations and layout history."""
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
        page = browser.new_page(viewport={'width': 940, 'height': 820})
        page.set_default_timeout(6000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.route('**/*', serve)
        page.goto('https://wardrobe.invalid/')
        page.evaluate(SETUP)
        page.evaluate("""async ()=>{
          const {AssistantUI}=await import('/assistant-ui.mjs');
          const {toggleHeightLock}=await import('/wardrobe-cells.mjs');
          const {editCellSize,cellControls}=await import('/wardrobe-cells-ui.mjs');
          const {newWardrobe,wardrobeSpec}=await import('/wardrobe-questionnaire.mjs');
          const {wireBodySizing}=await import('/wardrobe-surround-ui.mjs');
          const {buildCarcass}=await import('/carcass-model.mjs');
          const {lockVisibleHinges}=await import('/wardrobe-hinge-ui.mjs');
          const draw=ui.draw;
          Object.assign(ui,{layoutUndo:[],layoutRedo:[],invalidate(){ui.output.textContent=''},controls(){},select(){},interior:'cell',wholeWidth:false});
          ui.draw=()=>{try{draw.call(ui);}catch(e){if(ui.step!==0)throw e;ui.previewBuilt=null;ui.output.textContent=e.message;}};
          const absolute=ui.height;ui.height=()=>absolute.call(ui)-ui.fields.thickness;
          for(const k of ['rememberLayout','undoLayout','restoreLayout','changed','number'])ui[k]=AssistantUI.prototype[k];
          ui.render=()=>{
           ui.form.replaceChildren();ui.draw();
           if(ui.step===2)cellControls(ui,ui.form);
           else{
            ui.number('overallWidth','Ширина, мм',200,4800);
            ui.number('overallHeight','Общая высота шкафа от пола, мм',200,5000);
           }
           ui.layoutAnchor=ui.rememberLayout();
          };
          const c={section:0,level:0,column:null,opening:0};
          toggleHeightLock(ui.fields,c);ui.render();
          window.editLocked=()=>editCellSize(ui,ui.drawing.getBoundingClientRect(),c,false);
          window.makeBody=mode=>{
           ui.step=0;ui.layoutUndo=[];ui.layoutRedo=[];
           ui.fields={...newWardrobe(),width:1080,height:2160,depth:600,overallWidth:1080,overallHeight:2160,
            sections:2,sectionShelves:[0,0],widthLocks:[450,576],clearLayout:true};
           if(mode==='hinge'){
            ui.fields.front={swing:'pair',offset:90,autoHinges:true};
            const b=buildCarcass(wardrobeSpec(ui.fields),{idPrefix:'hinge'});
            ui.fields=lockVisibleHinges(ui.fields,b.hingeLocations,'door-left');
           }
           ui.render();
          };
          wireBodySizing(ui);
        }""")
        choice = page.locator('[data-lock-choice]')
        initial = page.evaluate('ui.height()')
        shelf = page.locator('[data-drag-mm="height"]').first
        shelf.scroll_into_view_if_needed()
        box = shelf.bounding_box()
        x, y = box['x'] + box['width']/2, box['y'] + box['height']/2
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x, y-18, steps=4)
        page.keyboard.type('12')
        page.keyboard.press('Enter')
        page.mouse.up()
        assert choice.count() == 1, (errors, page.locator('#message').inner_text())
        assert page.evaluate('ui.height()') == initial
        choice.get_by_text('Обновить размеры и сохранить замки', exact=True).click()
        assert page.evaluate('ui.height()') == initial+12
        assert page.evaluate('ui.fields.gapLocks') == [[0]]
        page.evaluate("ui.undoLayout()")
        assert page.evaluate('ui.height()') == initial
        page.evaluate('editLocked()')
        page.get_by_label('Новый размер, мм').fill(str(initial+30))
        page.get_by_label('Применить размер', exact=True).click()
        choice.get_by_text('Оставить как было', exact=True).click()
        assert page.evaluate('ui.height()') == initial
        page.locator('input[data-cell-size=height]').fill(str(initial-14))
        page.get_by_label('Применить высоту', exact=True).click()
        choice.get_by_text('Оставить как было', exact=True).click()
        assert page.locator('input[data-cell-size=height]').input_value() == str(initial)
        page.get_by_text('Добавить полки', exact=True).click()
        choice.get_by_text('Зафиксировать новые проёмы', exact=True).click()
        assert page.evaluate('ui.fields.gapLocks') == [[0, 1]]
        page.evaluate('ui.undoLayout()')
        assert page.evaluate('ui.fields.gapLocks') == [[0]]
        assert page.evaluate('ui.height()') == initial
        page.locator('input[data-cell-size=height]').fill(str(initial-14))
        page.get_by_label('Применить высоту', exact=True).click()
        choice.get_by_text('Снять только затронутые замки', exact=True).click()
        assert page.evaluate('ui.height()') == initial-14
        assert page.evaluate('ui.fields.gapLocks') == [[]]
        page.evaluate('makeBody()')
        width = page.get_by_label('Ширина, мм', exact=True)
        for cancel in [True, False]:
            width.fill('980')
            width.press('Tab')
            assert page.evaluate('ui.fields.width') == 1080
            assert choice.locator('button').count() == 3, errors
            if cancel:
                page.keyboard.press('Escape')
                assert page.evaluate('ui.fields.widthLocks') == [450,576]
                assert page.evaluate('ui.layoutUndo.length') == 0
            else:
                choice.locator('button').nth(1).click()
                assert page.evaluate('ui.fields.widthLocks') == [None,576]
                assert page.evaluate('ui.fields.width') == 980
                page.evaluate('ui.undoLayout()')
                assert page.evaluate('ui.fields.width') == 1080
                assert page.evaluate('ui.fields.widthLocks') == [450,576]
        page.evaluate("makeBody('hinge')")
        axes = "ui.fields.front.hinges['door-left'].lockedAxes"
        old = page.evaluate(axes)
        height = page.get_by_label('Общая высота шкафа от пола, мм')
        height.fill('2000')
        height.press('Tab')
        assert page.evaluate(axes) == old
        choice.locator('button').nth(1).click()
        assert page.evaluate(axes) == old[:-1]
        assert page.evaluate('ui.fields.height') == 2000
        page.evaluate("ui.undoLayout()")
        assert page.evaluate(axes) == old
        assert page.evaluate('ui.fields.height') == 2160
        assert not errors, errors
        print('Locked dimensions, hinges, cancellation, selective release, undo OK')
        browser.close()


if __name__ == '__main__':
    exercise()
