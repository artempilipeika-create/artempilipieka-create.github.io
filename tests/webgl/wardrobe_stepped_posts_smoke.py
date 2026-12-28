"""One local, offline pointer and keyboard pass using the real split controls."""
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
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.route('**/*', serve)
        page.goto('https://wardrobe.invalid/')
        page.evaluate(SETUP)
        page.evaluate("""async ()=>{
          const {splitControls}=await import('/wardrobe-zones-ui.mjs');
          const {editPartition}=await import('/wardrobe-partition.mjs');
          ui.select=(parent,title,options,value,fn)=>{
            const s=document.createElement('select');s.setAttribute('aria-label',title);
            for(const [k,v] of options)s.append(new Option(v,k));
            s.value=value;s.onchange=()=>fn(s.value);parent.append(s);return s;
          };
          ui.fields.sectionShelves=[0];ui.fields.width=1300;ui.fields.height=2100;ui.fields.depth=600;
          for(const req of [{},{addColumn:0},{addColumn:2}])ui.fields=editPartition(ui.fields,{section:0,level:0,...req}).fields;
          ui.render=()=>{ui.form.replaceChildren();ui.draw();splitControls(ui,ui.form,0);};
          ui.changed=()=>ui.render();ui.render();
        }""")
        assert page.locator('[data-post-index]').count()==6
        def move(i, end, mm):
            target=page.locator(f'[data-post-index="{i}"][data-post-end="{end}"]')
            node=target.bounding_box()
            x,y=node['x']+node['width']/2,node['y']+node['height']/2
            page.mouse.move(x,y)
            page.mouse.down()
            page.mouse.move(x,y+(10 if end=='top' else -10),steps=3)
            page.keyboard.type(str(mm))
            page.keyboard.press('Enter')
            page.mouse.up()
            assert not errors, errors
            assert not page.locator('#message').inner_text(), page.locator('#message').inner_text()
        move(0,'top',1464)
        move(1,'top',764)
        move(2,'top',1164)
        move(1,'bottom',202)
        assert page.evaluate('ui.fields.nicheSplits[0].postRanges')==[{'top':600},{'top':1300,'bottom':202},{'top':900}]
        page.locator('[data-bridge-count="0-top"]').select_option('2')
        assert page.locator('[data-layout-panel="shelf-niche-0-0-cap-0-top-1"]').count()==1
        field=page.get_by_label('Высота перегородки 3, мм',exact=True)
        field.fill('980')
        page.keyboard.press('Tab')
        assert page.evaluate('ui.fields.nicheSplits[0].postRanges[2].top')==980
        assert not errors, errors
        print('Three independent uprights, both handles, shelf count and exact height verified')
        browser.close()


if __name__ == '__main__':
    exercise()
