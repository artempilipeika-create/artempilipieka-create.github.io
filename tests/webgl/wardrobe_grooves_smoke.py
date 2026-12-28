"""One local Chromium session, with geometry and catalogue isolated offline."""
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
from wardrobe_precision_smoke import HTML, ROOT, SETUP


def exercise():
    def serve(route):
        path=urlparse(route.request.url).path.replace('/account/planner/','/')
        if path=='/':
            route.fulfill(content_type='text/html',body=HTML,
                          headers={'content-security-policy':"default-src 'self'"})
            return
        file=(ROOT/path[1:]).resolve()
        if ROOT not in file.parents or not file.is_file():
            route.abort()
            return
        mime={'.mjs':'text/javascript','.json':'application/json','.css':'text/css','.webp':'image/webp'}
        route.fulfill(content_type=mime.get(file.suffix,'text/javascript'),body=file.read_bytes())

    with sync_playwright() as runtime:
        browser=runtime.chromium.launch()
        page=browser.new_page(viewport={'width':1050,'height':920})
        page.set_default_timeout(10000)
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
        page.route('**/*',serve)
        page.goto('https://wardrobe.invalid/')
        page.evaluate(SETUP)
        # This fixture stacks the preview above the editor instead of the two live columns.
        # Remove the sticky preview to keep the tested section controls unobstructed.
        page.evaluate("()=>document.querySelector('aside').remove()")
        page.evaluate("""async ()=>{
          const {machiningControls,backMountControls}=await import('/panel-machining-ui.mjs');
          const {defaultBackMount}=await import('/panel-machining.mjs');
          ui.select=(parent,title,options,value,fn)=>{
            const s=document.createElement('select');s.setAttribute('aria-label',title);
            for(const [k,v] of options)s.append(new Option(v,k));
            s.value=value;s.onchange=()=>fn(s.value);parent.append(s);return s;
          };
          ui.app={bridge:{request:async()=>({items:[]}),cacheMaterial(){},material(){}}};
          ui.fields.depth=600;ui.partKey='left';ui.view='back';ui.fields.backMount=defaultBackMount('perimeter');
          ui.render=()=>{ui.form.replaceChildren();ui.draw();(ui.view==='back'?backMountControls:machiningControls)(ui);};
          ui.changed=()=>ui.render();ui.render();
        }""")
        def drag(selector,dx,dy):
            node=page.locator(selector).first
            node.scroll_into_view_if_needed()
            b=node.bounding_box()
            x,y=b['x']+b['width']/2,b['y']+b['height']/2
            page.mouse.move(x,y)
            page.mouse.down()
            page.mouse.move(x+dx,y+dy,steps=6)
            page.mouse.up()
            assert not errors,errors
        page.locator('.mf-edge-seats summary').click()
        page.get_by_label('Деталь с выборкой').select_option('bottom')
        page.get_by_label('Ширина · Дно, мм').fill('6')
        page.get_by_label('Отступ · Дно, мм').fill('8')
        drag('[data-cut-profile="depth"]',0,8)
        depth=float(page.get_by_label('Глубина · Дно, мм').input_value())
        assert depth>5
        page.get_by_text('Применить к детали',exact=True).click()
        assert page.evaluate('ui.fields.backMount.edges.bottom.depth')==depth
        page.evaluate("()=>{ui.view='machining';ui.render();}")
        drag('[data-cut-profile="width"]',12,0)
        drag('[data-cut-profile="offset"]',10,0)
        page.get_by_text('Добавить обработку',exact=True).click()
        cut=page.evaluate('ui.fields.machining.left[0]')
        assert cut['width']>4 and cut['offset']>18,cut
        page.locator('.panel-openings > summary').click()
        page.get_by_label('Форма выреза').select_option('polygon')
        page.get_by_label('Вершины выреза, мм').fill('120 200\n240 200\n240 280\n180 250\n120 280')
        page.get_by_text('Добавить вырез',exact=True).click()
        assert len(page.evaluate('ui.fields.cutouts.left[0].vertices'))==5
        page.get_by_label('Форма выреза').select_option('notch')
        page.get_by_label('Отступ по Y, мм').fill('450')
        page.get_by_label('Радиус углов, мм').fill('5')
        page.get_by_label('Диаметр фрезы цеха, мм').fill('14')
        page.get_by_text('Добавить вырез',exact=True).click()
        assert page.evaluate('ui.fields.cutouts.left.length')==1
        page.get_by_label('Диаметр фрезы цеха, мм').fill('10')
        page.get_by_text('Добавить вырез',exact=True).click()
        assert page.evaluate('ui.fields.cutouts.left.length')==2
        assert not errors,errors
        print('Rear seat, section drag, concave opening and bit diameter check passed')
        browser.close()


if __name__=='__main__':
    exercise()
