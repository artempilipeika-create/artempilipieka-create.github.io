"""Offline post mounting, leaf reversal and supported splits in the wardrobe assistant."""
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
            {door:ui.selectedDoor,doors:ui.selectedDoors,editor:true}).svg;
          };
          ui.drawing.onclick=e=>{
           const pick=e.target.closest('[data-door-shelf-pick]');if(pick)setDoorShelf(ui,pick.dataset.doorShelfPick);
          };
          ui.render=()=>{ui.form.replaceChildren();ui.draw();doorControls(ui);};
          ui.changed=()=>ui.render();wireHandleDrag(ui);ui.render();
        }""")
        page.evaluate("""()=>{
          Object.assign(ui.fields,{width:1080,height:1800,depth:600,sections:4,sectionShelves:[1,2,1,1],clearLayout:true});
          delete ui.fields.front;ui.render();
        }""")
        page.locator('[data-front-region] summary').click()
        page.get_by_label('Опора двери',exact=True).select_option('left-0')
        page.get_by_label('Границы двери',exact=True).select_option('2')
        page.locator('[data-set-front-region]').click()
        assert page.evaluate('ui.fields.front.coverage.followLevel') == 1
        assert page.evaluate('ui.previewBuilt.doors[0].hostKey') == 'divider-0'
        assert page.get_by_label('Исполнение фасада',exact=True).input_value() == 'left'
        page.get_by_text('Сменить сторону петель в этой области',exact=True).click()
        assert page.evaluate('ui.previewBuilt.doors[0].hostKey') == 'divider-1'
        assert page.get_by_label('Исполнение фасада',exact=True).input_value() == 'right'
        page.get_by_label('Исполнение фасада',exact=True).select_option('left')
        assert page.evaluate('ui.previewBuilt.doors[0].hostKey') == 'divider-0'
        page.evaluate("""async ()=>{
          const {newWardrobe}=await import('/wardrobe-questionnaire.mjs');
          ui.fields={...newWardrobe(),width:592,height:1600,depth:600,sections:2,sectionShelves:[1,2],clearLayout:true,
            dividerPositions:[253],front:{swing:'left',offset:90}};
          ui.selectedDoor='door-left';ui.selectedDoors=[];ui.render();
        }""")
        page.locator('[data-front-cut="sizes"]').click()
        page.get_by_label('Количество створок',exact=True).select_option('41')
        assert page.get_by_label('Стык 2 от левого края, мм · ось стойки',exact=True).input_value() == '280'
        page.get_by_label('Стык 1 от левого края, мм',exact=True).fill('140.5')
        page.get_by_label('Стык 3 от левого края, мм',exact=True).fill('435.5')
        page.get_by_text('Применить деление',exact=True).click()
        assert page.evaluate('ui.previewBuilt.doors.length') == 4, page.locator('#form').inner_text()
        assert page.evaluate('ui.previewBuilt.doors[0].width') == 137.5
        assert not errors, errors
        print('Inner niche attachment and reversal, four doors on the original post verified')
        browser.close()


if __name__ == '__main__':
    exercise()
