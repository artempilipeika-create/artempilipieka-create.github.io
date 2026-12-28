"""Offline creation, dragging and re-opening of a multi-panel ceiling rail."""
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright
from wardrobe_precision_smoke import HTML, ROOT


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
        page.set_default_timeout(5000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.route('**/*', serve)
        page.goto('https://wardrobe.invalid/')
        page.evaluate("""async ()=>{
          const {WardrobeRowUI}=await import('/wardrobe-row-ui.mjs');
          const {StateAdapter}=await import('/state-adapter.mjs');
          const {readWardrobeRow,resizeRowCabinet,appendWardrobe}=await import('/wardrobe-row.mjs');
          const state=window.state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
          const adapter=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
            select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null,status(){}});
          document.querySelector('main').remove();
          const ui=window.ui=Object.create(WardrobeRowUI.prototype),dialog=document.createElement('dialog');
          const row=readWardrobeRow(adapter,'A');
          resizeRowCabinet(row.cabinets[0],1000);
          for(let i=0;i<2;i++)resizeRowCabinet(appendWardrobe(adapter.room,row),1000);
          dialog.id='wardrobe-row-dialog';dialog.className='assistant-wizard wardrobe-row-dialog';document.body.append(dialog);
          Object.assign(ui,{row,selected:0,dialog,app:{adapter,interaction:{change:(label,fn)=>{fn();return true;}},scene:{fit(){}},sync(){}}});
          window.reloadRow=()=>{ui.row=readWardrobeRow(adapter,'A');ui.render();dialog.showModal();};
          ui.render();dialog.showModal();
        }""")
        # A standalone fascia uses the same post lines with its own sheet.
        page.evaluate('window.initialWardrobeRow=structuredClone(ui.row)')
        page.locator('[data-row-strips] > summary').click()
        top = page.locator('[data-trim-role="upper"]')
        top.get_by_label('Верхняя фальшпланка · высота, мм').fill('75')
        top.get_by_text('Добавить недостающие', exact=True).click()
        assert top.locator('[data-toe-break]').count()==2, (top.inner_text(),errors)
        top.locator('[data-seam-choices] button').first.click()
        assert top.locator('[data-toe-break]').first.get_attribute('aria-pressed')=='true'
        stock = top.locator('[data-stock-role="upper"]')
        stock.locator('summary').click()
        stock.get_by_label('Длина листа, мм').fill('2150')
        stock.get_by_label('Ширина листа, мм').fill('1800')
        stock.get_by_label('Обрезка с каждой стороны, мм').fill('12')
        stock.get_by_text('Применить формат',exact=True).click()
        assert '2126' in top.inner_text(),(top.inner_text(),errors)
        page.get_by_text('Применить ряд', exact=True).click()
        assert not page.locator('dialog').is_visible(), (page.evaluate('ui.status.textContent'),errors)
        page.evaluate('window.reloadRow()')
        assert page.evaluate('ui.row.sheets.upper.trim')==12
        assert top.locator('[data-toe-break]').first.get_attribute('aria-pressed')=='true'
        page.evaluate('()=>{state.items=[];delete state.selected_item_id;ui.row=window.initialWardrobeRow;ui.render()}')
        page.get_by_label('Конструкция закладной ряда').select_option('angle')
        page.get_by_text('Добавить общую закладную', exact=True).click()
        depth = page.get_by_label('Глубина закладной ряда')
        depth.fill('175')
        page.keyboard.press('Tab')
        markers = page.locator('[data-cap-diagram] [data-toe-break]')
        assert markers.count()==2, (page.locator('[data-row-caps]').inner_text(), errors)
        markers.last.scroll_into_view_if_needed()
        assert markers.last.get_attribute('aria-pressed') == 'true'
        a, b = [m.bounding_box() for m in (markers.last, markers.first)]
        page.mouse.move(a['x']+a['width']/2, a['y']+a['height']/2)
        page.mouse.down()
        page.mouse.move(b['x']+b['width']/2, b['y']+b['height']/2, steps=6)
        page.mouse.up()
        assert markers.first.get_attribute('aria-pressed')=='true', errors
        assert '2000 × 157' in page.locator('[data-row-caps]').inner_text()
        page.get_by_text('Применить ряд', exact=True).click()
        assert not page.locator('dialog').is_visible(), (page.evaluate('ui.status.textContent'), errors)
        assert page.evaluate('state.items.filter(i=>i.blank_cap_run).length') == 2
        page.evaluate('window.reloadRow()')
        assert markers.first.get_attribute('aria-pressed')=='true'
        assert depth.input_value() == '175'
        page.get_by_text('Отдельные закладные', exact=True).click()
        page.get_by_text('Применить ряд', exact=True).click()
        assert page.evaluate('state.items.filter(i=>i.item_id.includes(":trim-cap-")).length') == 6
        page.evaluate("""async ()=>{
          const {AssistantUI}=await import('/assistant-ui.mjs');
          const {surroundControls}=await import('/wardrobe-surround-ui.mjs');
          const form=document.createElement('div');document.body.append(form);
          const w=window.w=Object.create(AssistantUI.prototype),fields=structuredClone(ui.row.cabinets[0].fields);
          const material={variant_id:crypto.randomUUID(),thickness:16,name:'Декор 16'};
          Object.assign(w,{fields,form,app:{adapter:ui.app.adapter,bridge:{request:async()=>({items:[material]}),cacheMaterial(){}}},
            number(){},serial:{},materials:{},materialChanged:{},render(){form.replaceChildren();surroundControls(w);},
            changed(again){if(again)this.render();}});
          w.render();
        }""")
        page.get_by_label('Материал закладной', exact=True).select_option('16')
        page.get_by_text('Найти материал', exact=True).click()
        assert page.locator('.assistant-material-results button').count(), (page.locator('.assistant-material-results').inner_text(), errors)
        page.locator('.assistant-material-results button').first.click()
        assert page.evaluate('w.fields.surround.cap.stock') == 16
        width = page.get_by_label('Длина закладной от левого отступа, мм')
        width.fill('925')
        page.keyboard.press('Tab')
        assert page.evaluate('w.fields.surround.cap.gapRight') == 75
        assert not errors, errors
        browser.close()


if __name__ == '__main__':
    exercise()
