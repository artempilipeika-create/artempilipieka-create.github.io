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
        page.set_default_timeout(4500)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.route('**/*', serve)
        page.goto('https://wardrobe.invalid/')
        page.evaluate(SETUP)
        page.evaluate("""async ()=>{
          const {AssistantUI}=await import('/assistant-ui.mjs');
          const {newDesk,deskSpec}=await import('/desk-layout.mjs');
          const {buildCarcass}=await import('/carcass-model.mjs');
          const cache=new Map();
          const picks=['621 PO','621 PE'].map(name=>({variant_id:crypto.randomUUID(),name,thickness:18}));
          const adapter={material:id=>cache.get(id)};
          const bridge={...adapter,request:async()=>({items:picks}),cacheMaterial:m=>cache.set(m.variant_id,m)};
          Object.assign(ui,{fields:newDesk(),isDesk:true,app:{adapter,bridge},
            gluePanelControls:AssistantUI.prototype.gluePanelControls,
            glueDecorControls:AssistantUI.prototype.glueDecorControls,
            render(){
              ui.form.replaceChildren();
              this.previewBuilt=buildCarcass(deskSpec(ui.fields),{idPrefix:'q'});
              ui.gluePanelControls(ui.form);
            },changed(){this.render();}
          });
          ui.drawing.closest('aside').remove();ui.render();
        }""")
        top=page.locator('[data-glue-panel="top"]')
        top.check()
        for layer,article in [('face','621 PO'),('backing','621 PE')]:
            row=page.locator(f'[data-glue-layer="{layer}"]')
            row.locator('input').fill(article)
            row.get_by_text('Найти декор').click()
            row.get_by_text(article+' · 18 мм',exact=True).click()
        edge=page.locator('[data-glue-layers="top"]').get_by_label('Слева')
        edge.click()
        row=page.evaluate("ui.previewBuilt.parts.find(p=>p.key==='top').item")
        assert row['body_variant_id']!=row['blank_backing_variant_id']
        assert row['blank_edge_code']==page.evaluate('ui.fields.glueLayers.top.edges')
        assert row['blank_thickness_mm']==36
        assert '621 PO' in page.locator('[data-glue-layer="face"]').inner_text()
        assert '621 PE' in page.locator('[data-glue-layer="backing"]').inner_text()
        top.uncheck()
        assert not page.locator('[data-glue-layers="top"]').count()
        assert page.evaluate("ui.previewBuilt.parts.find(p=>p.key==='top').item.blank_thickness_mm")==18
        assert not errors,errors
        print('Two independent decor selections, common edge, return to single panel verified')
        browser.close()


if __name__ == '__main__':
    exercise()
