"""Offline resize and rebinding through the production facade controls."""
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright
from wardrobe_precision_smoke import HTML, ROOT, SETUP


def exercise_shelf_snap(page, slider, drag):
    previous = page.evaluate('({fields:ui.fields, selectedDoor:ui.selectedDoor, selectedDoors:ui.selectedDoors})')
    page.evaluate("""async () => {
      const {newWardrobe} = await import('/wardrobe-questionnaire.mjs');
      ui.fields = {...newWardrobe(), width:800, height:2200, depth:600, sectionShelves:[3],
        front:{swing:'pair', offset:90, division:{scope:'all', section:0, shelf:1, above:'pair', below:'pair'}}};
      ui.selectedDoor = 'door-lower-left';
      ui.selectedDoors = [ui.selectedDoor];
      ui.render();
    }""")
    xray = page.locator('svg[data-shelf-xray]')
    grip = slider.locator('rect')

    def check(index, lower, upper):
        assert not xray.count()
        assert page.locator('[data-door-shelf]').input_value() == f'0:{index}'
        assert page.evaluate('ui.fields.front.division.shelf') == index
        assert page.evaluate('ui.fields.front.division.axisMm') is None
        elevations = page.evaluate("ui.previewBuilt.parts.filter(p=>p.key.startsWith('shelf-')).map(p=>p.item.elevation_mm)")
        assert elevations == [546, 1091, 1637]
        assert page.evaluate('ui.previewBuilt.doors.map(d=>d.height)') == [lower, lower, upper, upper]
        assert page.get_by_label('Нижняя дверь, мм', exact=True).input_value() == str(lower)
        assert page.get_by_label('Верхняя дверь, мм', exact=True).input_value() == str(upper)

    check(1, 1097, 1097)
    slider.click()
    assert xray.is_visible()
    assert xray.locator('.wardrobe-shelf-number:visible').count() == 3
    assert xray.locator('[data-door-id]').first.evaluate('el=>Number(getComputedStyle(el).opacity)<1')
    xray.locator('.wardrobe-seam-pick[data-door-shelf-pick="0:0"]').click()
    check(0, 552, 1642)

    # Release between shelves, past the midpoint towards the opposite end.
    # Use the actual SVG scale so viewport changes cannot alter the chosen shelf.
    px_per_mm = slider.evaluate('g=>Number(g.dataset.scale)*g.ownerSVGElement.getScreenCTM().d')
    drag(grip, 0, -920 * px_per_mm, xray)
    check(2, 1643, 551)
    drag(grip, 0, 920 * px_per_mm, xray)
    check(0, 552, 1642)

    page.locator('[data-shelf-xray-toggle]').click()
    assert xray.is_visible()
    page.keyboard.press('Escape')
    check(0, 552, 1642)

    # A tap can generate an additional click with detail=0 on the grip.
    # It must not immediately toggle X-ray off again.
    slider.tap()
    assert xray.is_visible()
    xray.locator('.wardrobe-seam-pick[data-door-shelf-pick="0:2"]').tap()
    check(2, 1643, 551)
    page.evaluate('before=>{Object.assign(ui,before);ui.render()}', previous)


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
        page = browser.new_page(viewport={'width': 900, 'height': 820}, has_touch=True)
        page.set_default_timeout(5000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.route('**/*', serve)
        page.goto('https://wardrobe.invalid/')
        page.evaluate(SETUP)
        page.evaluate("""async ()=>{
          const {doorControls,wireHandleDrag,setDoorShelf}=await import('/wardrobe-door-ui.mjs');
          const {wardrobeSpec}=await import('/wardrobe-questionnaire.mjs');
          const {buildCarcass}=await import('/carcass-model.mjs');
          const {wardrobeDrawing}=await import('/wardrobe-drawing.mjs');
          ui.select=(parent,title,options,value,fn)=>{
            const s=document.createElement('select');s.setAttribute('aria-label',title);
            for(const [k,v] of options)s.append(new Option(v,k));
            s.value=value;s.onchange=()=>fn(s.value);parent.append(s);return s;
          };
          Object.assign(ui,{step:3,view:'fronts',selectedDoor:'door-left'});
          Object.assign(ui.fields,{width:580,height:2100,depth:600,front:{swing:'left',offset:90}});
          ui.draw=()=>{
           ui.previewBuilt=buildCarcass(wardrobeSpec(ui.fields),{idPrefix:'precision'});
           ui.drawing.innerHTML=wardrobeDrawing(ui.previewBuilt,'fronts',0,ui.fields.front,null,
            {door:ui.selectedDoor,doors:ui.selectedDoors,editor:true,editFronts:ui.step===3}).svg;
          };
          ui.drawing.onclick=e=>{
           const pick=e.target.closest('[data-door-shelf-pick]');if(pick)setDoorShelf(ui,pick.dataset.doorShelfPick);
          };
          ui.render=()=>{ui.form.replaceChildren();ui.draw();doorControls(ui);};
          ui.changed=()=>ui.render();wireHandleDrag(ui);ui.render();
        }""")
        page.locator('[data-front-region] summary').click()
        page.get_by_label('Границы двери',exact=True).select_option('1')
        page.locator('[data-set-front-region]').click()
        assert page.evaluate('ui.fields.front.coverage.high') == 1050
        page.get_by_text('Убрать границы области',exact=True).click()
        page.locator('[data-front-cut="horizontal"]').click()
        assert page.evaluate('ui.fields.front.division?.axisMm') == 1050, page.locator('#message').inner_text()
        slider=page.locator('[data-front-height-seam]')
        def drag(target,dx,dy,preview=None):
            node=target.bounding_box()
            x,y=node['x']+node['width']/2,node['y']+node['height']/2
            page.mouse.move(x,y)
            page.mouse.down()
            page.mouse.move(x+dx,y+dy,steps=4)
            if preview is not None:
                assert preview.is_visible()
            page.mouse.up()
            assert not page.locator('#message').inner_text(),page.locator('#message').inner_text()
            assert not errors, errors
        drag(slider.locator('rect'),0,-18)
        moved=page.evaluate('ui.fields.front.division.axisMm')
        assert moved>1050
        slider.press('Shift+ArrowDown')
        assert page.evaluate('ui.fields.front.division.axisMm') == moved-10
        field=page.get_by_label('Нижняя дверь, мм',exact=True)
        field.fill('840.5')
        field.press('Enter')
        assert page.evaluate('ui.fields.front.division.axisMm') == 843.5
        page.locator('[data-front-cut="vertical"]').click()
        assert page.evaluate('ui.previewBuilt.doors.length') == 3, page.locator('#message').inner_text()
        drag(page.locator('[data-front-seam]'),9,0)
        assert page.evaluate('ui.fields.front.leafWidths["door-lower-left"]')>287
        page.get_by_label('Над перегородкой',exact=True).select_option('right')
        assert page.evaluate('ui.fields.front.division.above')=='right'
        page.locator('.wardrobe-seam-pick').click()
        assert page.evaluate('ui.fields.front.division.shelf')==0, page.locator('#message').inner_text()
        assert page.evaluate('ui.fields.front.division.axisMm') is None
        page.locator('[data-door-shelf]').select_option('free')
        assert page.evaluate('ui.fields.front.division.axisMm') == 1050
        field.fill('1042')
        field.press('Enter')
        assert page.evaluate('ui.fields.front.division.shelf') == 0
        field.fill('900')
        field.press('Enter')
        assert page.evaluate('ui.previewBuilt.doors[0].height') == 900
        assert page.evaluate('ui.previewBuilt.parts.find(p=>p.key==="shelf-0-0").item.elevation_mm') == 894
        drag(slider.locator('rect'),0,-14)
        assert page.evaluate('ui.previewBuilt.doors[0].height') == 900
        assert page.evaluate('ui.previewBuilt.parts.find(p=>p.key==="shelf-0-0").item.elevation_mm') == 894
        assert page.evaluate('ui.fields.front.division.shelf') == 0
        page.locator('[data-face-grain="width"]').click()
        assert page.evaluate('Object.keys(ui.fields.front.leafGrain).length') == 1
        page.get_by_text('Выделить все фасады',exact=True).click()
        page.locator('[data-face-grain="length"]').click()
        assert page.evaluate('Object.values(ui.fields.front.leafGrain)') == ['length']*3
        exercise_shelf_snap(page, slider, drag)
        page.evaluate('ui.step=4;ui.draw()')
        assert page.locator('[data-front-height-seam],[data-front-seam]').count() == 0
        page.evaluate("""async ()=>{
          const {lightControls}=await import('/wardrobe-lighting-ui.mjs');
          ui.step=0;ui.view='lighting';ui.partKey='left';
          ui.render=()=>{ui.form.replaceChildren();ui.draw();lightControls(ui);};
          ui.render();
        }""")
        page.locator('[data-lighting-system="lira-17.5x6.5"]').click()
        choice=page.locator('dialog.light-depth-choice')
        assert choice.is_visible() and '595 → 529' in choice.inner_text(),choice.inner_text()
        choice.get_by_text('Оставить как есть',exact=True).click()
        assert page.evaluate('ui.fields.partFits') is None
        page.evaluate('ui.render()')
        assert not choice.is_visible()
        page.locator('[data-lighting-system="lira-1708"]').click()
        choice.get_by_text('Уменьшить глубину',exact=True).click()
        assert page.evaluate('ui.fields.partFits["shelf-0-0"].depth') == 531
        assert not choice.is_visible()
        page.evaluate("""()=>{delete ui.fields.front;delete ui.fields.lighting;delete ui.fields.partFits;
           delete ui.fields.shelfLevels;delete ui.fields.topGaps;ui.fields.sectionShelves=[0];ui.render()}""")
        page.locator('[data-lighting-system="lira-1708"]').click()
        assert not choice.is_visible()
        assert not errors, errors
        print('Facade split, mouse, keyboard, exact dimensions, hand and shelf reattachment verified')
        browser.close()


if __name__ == '__main__':
    exercise()
