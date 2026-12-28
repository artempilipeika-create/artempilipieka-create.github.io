"""Offline drag tests for toe-board setbacks, corner layout, heights and shared joints."""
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
          const {plinthSettings,drawFloor}=await import('/wardrobe-floor-ui.mjs');
          const {wardrobeSpec}=await import('/wardrobe-questionnaire.mjs');
          const {buildCarcass}=await import('/carcass-model.mjs');

          ui.select=(parent,title,options,value,fn)=>{
            const s=document.createElement('select');s.setAttribute('aria-label',title);
            for(const [k,v] of options)s.append(new Option(v,k));
            s.value=value;s.onchange=()=>fn(s.value);parent.append(s);return s;
          };
          ui.drawing.closest('aside').remove();
          Object.assign(ui,{step:0,view:'plinth',materials:{}});
          Object.assign(ui.fields,{width:900,height:2100,depth:600,feet:{article:'86502',front:80,rear:55}});
          ui.render=()=>{
            ui.form.replaceChildren();
            ui.previewBuilt=buildCarcass(wardrobeSpec(ui.fields),{idPrefix:'precision'});
            plinthSettings(ui,ui.form);drawFloor(ui,ui.previewBuilt);
          };
          ui.changed=()=>ui.render();ui.render();
        }""")
        def drag(target,dx,dy):
            target.scroll_into_view_if_needed()
            node=target.bounding_box()
            x,y=node['x']+node['width']/2,node['y']+node['height']/2
            page.mouse.move(x,y)
            page.mouse.down()
            page.mouse.move(x+dx,y+dy,steps=4)
            page.mouse.up()
            assert not page.locator('#message').inner_text(),page.locator('#message').inner_text()
            assert not errors, errors
        drag(page.locator('[data-toe-depth="top"]'),0,-14)
        first=page.evaluate('ui.fields.feet.front')
        assert first>80, first
        drag(page.locator('[data-toe-depth="side"]'),12,0)
        second=page.evaluate('ui.fields.feet.front')
        assert second>first, second
        page.locator('[data-toe-depth="side"]').press('ArrowLeft')
        assert page.evaluate('ui.fields.feet.front')==second-1
        page.locator('[data-toe-perimeter]').click()
        assert page.evaluate('ui.fields.feet.toeRear && ui.fields.feet.toeReturns==="both"')
        gap=page.get_by_label('Зазор над цоколем, мм')
        gap.fill('8')
        page.keyboard.press('Tab')
        assert page.evaluate('ui.previewBuilt.parts.filter(p=>p.key.startsWith("plinth")).map(p=>p.item.height)')==[92]*4
        page.locator('[data-toe-face="front"]').uncheck()
        assert page.evaluate('ui.previewBuilt.parts.filter(p=>p.key.startsWith("plinth")).length')==3
        assert not errors, errors
        page.evaluate("""async ()=>{
          const {rowToeDiagram,wireToeBreaks}=await import('/wardrobe-row-toe-ui.mjs');
          const {previewRowPlinth}=await import('/wardrobe-row.mjs');
          const fields={...ui.fields,feet:{article:'86502',front:80,rear:55},width:1000};
          const row={cabinets:['a','b','c'].map(id=>({id,fields,materials:{}})),wall:'A',breaks:[]};
          function draw(){
           const plan=previewRowPlinth(row);
           ui.form.innerHTML=rowToeDiagram(row,plan);
           window.widths=plan.pieces.map(p=>p.hi-p.lo);
           wireToeBreaks(ui.form,plan,row.breaks,values=>{row.breaks=values;draw();});
          }
          draw();
        }""")
        assert page.evaluate('widths')==[2000,1000]
        a=page.locator('[data-toe-break="1"]')
        b=page.locator('[data-toe-break="0"]')
        drag(a,b.bounding_box()['x']-a.bounding_box()['x'],0)
        assert page.evaluate('widths')==[1000,2000]
        b.press('ArrowRight')
        assert page.evaluate('widths')==[2000,1000]
        assert not errors, errors
        print('Toe board drag in both views, individual clearance, perimeter and shared seam passed')
        browser.close()


if __name__ == '__main__':
    exercise()
