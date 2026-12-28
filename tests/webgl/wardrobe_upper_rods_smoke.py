"""Local mezzanine rails, mouse movement, keyboard adjustment and locks."""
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
        page.set_default_timeout(5000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.route('**/*', serve)
        page.goto('https://wardrobe.invalid/')
        page.evaluate(SETUP)
        page.evaluate("""async ()=>{
          const {surroundControls,wireBodySizing,upperFrontControls}=await import('/wardrobe-surround-ui.mjs');
          ui.showUpperFront=()=>{ui.form.replaceChildren();ui.draw();upperFrontControls(ui);};
          const {wardrobeSpec}=await import('/wardrobe-questionnaire.mjs');
          const {buildCarcass}=await import('/carcass-model.mjs');
          const {surroundDrawing}=await import('/wardrobe-surround-drawing.mjs');
          ui.select=(parent,title,options,value,fn)=>{
            const s=document.createElement('select');s.setAttribute('aria-label',title);
            for(const [k,v] of options)s.append(new Option(v,k));
            s.value=value;s.onchange=()=>fn(s.value);parent.append(s);return s;
          };
          Object.assign(ui,{number(){},step:0,view:'surround'});
          Object.assign(ui.fields,{width:980,height:1900,depth:580,overallHeight:2500,overallWidth:980,
           surround:{upper:{height:600,divider:false,leaves:2,side:'left',opening:'swing',push:{article:'70787',mount:'auto',support:'auto',heightMm:1050},
            openFront:true,sharedSides:true,postOffsets:[410],shelfCounts:[1,2],shelfHeights:{0:[190]}}}});
          ui.draw=()=>{
           ui.previewBuilt=buildCarcass(wardrobeSpec(ui.fields),{idPrefix:'precision'});
           ui.drawing.innerHTML=surroundDrawing(ui.previewBuilt,'surround').svg;
          };
          ui.render=()=>{ui.form.replaceChildren();ui.draw();surroundControls(ui);};
          ui.changed=()=>ui.render();wireBodySizing(ui);ui.render();
        }""")
        page.get_by_label('Куда поставить штангу').select_option('0-1')
        page.get_by_text('Добавить штангу в антресоль',exact=True).click()
        rod = page.locator('[data-upper-rod]')
        rod.wait_for()
        assert page.evaluate('ui.fields.surround.upper.rods[0].level') == 1
        post = page.locator('[data-upper-post="0"]')
        post.press('Shift+ArrowLeft')
        assert page.evaluate('ui.fields.surround.upper.postOffsets[0]') == 400
        post.scroll_into_view_if_needed()
        box = post.bounding_box()
        x, y = box['x'] + box['width']/2, box['y'] + box['height']/2
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x+14, y, steps=4)
        page.mouse.up()
        assert page.evaluate('ui.fields.surround.upper.postOffsets[0]') > 400, page.locator('#message').inner_text()
        assert page.evaluate('ui.previewBuilt.upperRods[0].width === ui.fields.surround.upper.postOffsets[0]-27')
        rod.press('ArrowDown')
        assert page.evaluate('ui.fields.surround.upper.rods[0].offset') == 101
        rod.scroll_into_view_if_needed()
        box = rod.bounding_box()
        x, y = box['x'] + box['width']/2, box['y'] + box['height']/2
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x, y+10, steps=4)
        page.mouse.up()
        assert page.evaluate('ui.fields.surround.upper.rods[0].offset') > 101
        page.get_by_label('Зафиксировать высоту штанги').check()
        assert not rod.get_attribute('data-upper-drag')
        assert page.get_by_label('От верха проёма, мм').is_disabled()
        page.evaluate('ui.fields.surround.upper.heightLock="upper";ui.render()')

        def drag_joint():
            edge = page.locator('[data-surround-edge="upper"]')
            edge.scroll_into_view_if_needed()
            box = edge.bounding_box()
            x, y = box['x'] + box['width']/2, box['y'] + box['height']/2
            page.mouse.move(x, y)
            page.mouse.down()
            page.mouse.move(x, y+10, steps=4)
            page.mouse.up()
            assert page.evaluate('ui.fields.surround.upper.height') == 600

        drag_joint()
        page.get_by_text('Оставить как было', exact=True).click()
        assert page.evaluate('ui.fields.surround.upper.height') == 600
        drag_joint()
        page.get_by_text('Зафиксировать новую высоту', exact=True).click()
        assert page.evaluate('ui.fields.surround.upper.height') > 600
        assert page.evaluate('ui.fields.height + ui.fields.surround.upper.height') == 2500
        assert page.evaluate('ui.fields.surround.upper.heightLock') == 'upper'
        assert page.get_by_label('От верха проёма, мм').is_disabled()
        page.get_by_text('Удалить штангу 1',exact=True).click()
        assert rod.count() == 0
        page.evaluate("""()=>{
          const u=ui.fields.surround.upper;
          delete u.openFront; delete u.heightLock;
          Object.assign(u,{opening:'lift',height:540,postOffsets:[490],springSide:'both'});
          ui.fields.height=1960;
          ui.render();
        }""")
        page.get_by_label('Куда поставить штангу').select_option('0-1')
        page.get_by_text('Добавить штангу в антресоль',exact=True).click()
        rod.wait_for()
        assert page.evaluate('ui.previewBuilt.upperRods[0].rhs') == 'mezz-divider'
        assert page.evaluate('ui.previewBuilt.upperRods[0].cut') == 462
        page.get_by_label('Проём штанги', exact=True).select_option('1-1')
        assert page.evaluate('ui.fields.surround.upper.rods[0].section') == 1
        page.get_by_label('Проём штанги', exact=True).select_option('0-1')
        rod.press('ArrowDown')
        assert page.evaluate('ui.fields.surround.upper.rods[0].offset') == 101
        page.get_by_label('Зафиксировать высоту штанги').check()
        assert page.get_by_label('От верха проёма, мм').is_disabled()
        page.evaluate('ui.render=ui.showUpperFront;ui.render()')
        original = page.evaluate('ui.fields.surround.upper')
        page.get_by_label('Количество створок', exact=True).select_option('4')
        assert page.evaluate('ui.fields.surround.upper') == original
        assert page.get_by_label('Количество створок', exact=True).input_value() == '2'
        assert 'фиксацию' in page.evaluate('ui.output.textContent')
        assert not errors, errors
        browser.close()


if __name__ == '__main__':
    exercise()
