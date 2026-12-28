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
          const {splitControls}=await import('/wardrobe-zones-ui.mjs');
          const {editPartition}=await import('/wardrobe-partition.mjs');
          ui.select=(parent,title,options,value,fn)=>{
            const s=document.createElement('select');s.setAttribute('aria-label',title);
            for(const [k,v] of options)s.append(new Option(v,k));
            s.value=value;s.onchange=()=>fn(s.value);parent.append(s);return s;
          };
          ui.fields.sectionShelves=[0];ui.fields.width=2000;ui.fields.height=2100;ui.fields.depth=600;
          for(const req of [{},{addColumn:1},{postIndex:0,end:"top",mm:1818}])ui.fields=editPartition(ui.fields,{section:0,level:0,...req}).fields;
          ui.column=0;ui.render=()=>{ui.form.replaceChildren();ui.draw();splitControls(ui,ui.form,0);};
          ui.changed=()=>ui.render();ui.render();
        }""")
        page.get_by_label('Полок в выбранной колонке',exact=True).select_option('2')
        page.locator('[data-branch-controls] summary').first.click()
        page.locator('[data-add-branch="root"]').click()
        assert page.locator('[data-nested-index="0"]').count()==1, page.locator('#message').inner_text()
        page.locator('[data-branch-shelves="0-0"]').select_option('1')
        page.locator('[data-add-branch="0-0"]').click()
        assert page.locator('[data-nested-index="1"]').count()==1, page.locator('#message').inner_text()
        page.locator('[data-branch-shelves="1-1"]').select_option('2')
        field=page.get_by_label('Слева от вложенной перегородки 2, мм',exact=True)
        field.fill('170')
        page.keyboard.press('Tab')
        assert page.evaluate('ui.fields.nicheSplits[0].branches[1].leftWidth')==170
        assert page.locator('[data-nested-index="1"]').count()==3
        # Pointer capture and keyboard precision address only the selected branch.
        def slide(node, dx, dy, key):
            node.scroll_into_view_if_needed()
            rect=node.bounding_box()
            x,y=rect['x']+rect['width']/2,rect['y']+rect['height']/2
            page.mouse.move(x,y)
            page.mouse.down()
            page.mouse.move(x+dx,y+dy,steps=3)
            page.keyboard.type('8')
            page.keyboard.press(key)
            page.mouse.up()
        post=page.locator('[data-nested-index="1"][data-branch-move="width"]')
        slide(post,10,0,'Escape')
        assert page.evaluate('ui.fields.nicheSplits[0].branches[1].leftWidth')==170
        slide(post,10,0,'Enter')
        assert page.evaluate('ui.fields.nicheSplits[0].branches[1].leftWidth')==178, page.locator('#message').inner_text()
        shelf=page.locator('[data-nested-index="1"][data-branch-level="0"]')
        previous=int(shelf.get_attribute('data-branch-value'))
        slide(shelf,0,-10,'Enter')
        assert int(shelf.get_attribute('data-branch-value'))==previous+8, page.locator('#message').inner_text()
        page.evaluate("""async ()=>{
          const {resizeWardrobeStock}=await import('/wardrobe-questionnaire.mjs');
          ui.fields=resizeWardrobeStock(ui.fields,16,{includePartitions:true});ui.render();
        }""")
        gauge=page.get_by_label('Толщина перегородок ниши',exact=True)
        assert gauge.input_value()=='16'
        gauge.select_option('18')
        assert page.evaluate('!ui.fields.nicheSplits[0].postStock')
        gauge.select_option('16')
        assert page.evaluate('ui.fields.nicheSplits[0].postStock')==16
        page.evaluate('ui.fields.thickness=18')
        page.evaluate("""async ()=>{
          const {panelEditor}=await import('/wardrobe-custom-panel.mjs');
          const {AssistantUI}=await import('/assistant-ui.mjs');
          const {editingCommand}=await import('/wardrobe-commands.mjs');
          const {wardrobeSpec}=await import('/wardrobe-questionnaire.mjs');
          ui.dialog.open=true;ui.interior='cell';ui.form.replaceChildren();
          delete ui.fields.nicheSplits;ui.fields.width=1036;
          Object.assign(ui,{layoutUndo:[],layoutRedo:[],invalidate(){},controls(){}});
          for(const k of ['rememberLayout','undoLayout','restoreLayout','changed'])ui[k]=AssistantUI.prototype[k];
          ui.render=()=>{ui.form.replaceChildren();ui.draw();ui.layoutAnchor=ui.rememberLayout();};
          ui.layoutAnchor=ui.rememberLayout();
          ui.draw();
          panelEditor(ui,{section:0,level:0},wardrobeSpec(ui.fields),fn=>{
            fn(ui.fields);ui.changed(true);return true;
          });
          window.testAction=(code)=>{
            const command=editingCommand({code,ctrlKey:true});
            if(command==='undo'||command==='redo')ui.undoLayout(command==='redo');
          };
        }""")
        page.get_by_label('От низа ниши, мм').fill('240')
        page.get_by_label('Глубина, мм').fill('440')
        page.get_by_label('От переднего торца, мм').fill('35')
        page.get_by_label('Крепёж своей детали').select_option('confirmat')
        page.get_by_text('Добавить в нишу',exact=True).click()
        assert page.evaluate('ui.fields.nichePanels[0].fixing')=='confirmat'
        own=page.locator('[data-own-panel]')
        own.first.click(button='right')
        menu=page.locator('[data-own-menu]')
        menu.get_by_text('Зафиксировать положение',exact=True).click()
        assert page.evaluate('ui.fields.nichePanels[0].positionLocked')
        own.first.click()
        assert page.locator('.mf-own-panel input[data-offset]').is_disabled()
        page.keyboard.press('ArrowUp')
        assert page.evaluate('ui.fields.nichePanels[0].floor')==240
        own.first.click(button='right')
        menu.get_by_text('Снять фиксацию положения',exact=True).click()
        assert page.evaluate('!ui.fields.nichePanels[0].positionLocked')
        bounds=own.first.bounding_box()
        x,y=bounds['x']+bounds['width']/2,bounds['y']+bounds['height']/2
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x+50,y-35,steps=5)
        page.mouse.up()
        menu.get_by_text('Слева 0 мм',exact=False).first.click()
        assert page.evaluate('ui.fields.nichePanels[0].floor')>240
        page.evaluate("testAction('KeyZ')")
        assert page.evaluate('ui.fields.nichePanels[0].floor')==240
        own.first.click()
        page.keyboard.press('Control+c')
        page.keyboard.press('Control+v')
        assert own.count()==2, page.locator('#message').inner_text()
        own.first.click()
        own.last.click(modifiers=['Shift'])
        assert page.locator('[data-own-panel][aria-pressed=true]').count()==2
        bounds=own.first.bounding_box()
        x,y=bounds['x']+bounds['width']/2,bounds['y']+bounds['height']/2
        page.keyboard.down('Control')
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x,y-38,steps=4)
        page.mouse.up()
        page.keyboard.up('Control')
        assert own.count()==4, page.locator('#message').inner_text()
        own.first.click()
        page.keyboard.press('Control+a')
        assert page.locator('[data-own-panel][aria-pressed=true]').count()==4
        page.keyboard.press('Delete')
        assert own.count()==0
        page.evaluate("testAction('KeyZ')")
        assert own.count()==4
        page.evaluate("testAction('KeyY')")
        assert own.count()==0
        page.evaluate("""async ()=>{
          const {splitControls}=await import('/wardrobe-zones-ui.mjs');
          const {newWardrobe}=await import('/wardrobe-questionnaire.mjs');
          const {drawerControls}=await import('/wardrobe-interior-ui.mjs');
          const {cellControls}=await import('/wardrobe-cells-ui.mjs');
          const {AssistantUI}=await import('/assistant-ui.mjs');
          const {wardrobeDrawing}=await import('/wardrobe-drawing.mjs');
          ui.drawing.onclick=e=>AssistantUI.prototype.pickShelf.call(ui,e);
          ui.fields={...newWardrobe(),width:1672,height:2100,depth:600,clearLayout:true,
           nicheSplits:[{kind:'shelves',section:0,level:0,columns:[{gaps:[440,1030,null]},{gaps:[null]}],
           branches:[{id:2,column:0,opening:1,fixing:'confirmat',columns:[{gaps:[440,null]},{gaps:[null]}]}]}]};
          Object.assign(ui,{activeSection:0,column:0,nicheIndex:0,gapIndex:1,interior:'cell',layoutUndo:[],layoutRedo:[]});
          ui.render=()=>{
           ui.form.replaceChildren();ui.draw();
           if(ui.interior==='drawer')ui.drawing.innerHTML=wardrobeDrawing(ui.previewBuilt,'sections',0,null,null,
            {editor:true,level:0,column:0,splitLevel:0,drawerDetail:true}).svg;
           if(ui.interior==='cell')cellControls(ui,ui.form);
           if(ui.interior==='split')splitControls(ui,ui.form,0);
           if(ui.interior==='drawer')drawerControls(ui,ui.form,0);
           ui.layoutAnchor=ui.rememberLayout();
          };
          ui.render();
        }""")
        page.get_by_text('Шуфляды во вложенной нише',exact=True).click()
        group=page.locator('[data-branch-drawers]')
        group.get_by_label('Шуфляд во вложенном проёме',exact=True).select_option('2')
        group.get_by_text('Проверить размеры и опоры',exact=True).click()
        assert '396 мм' in group.inner_text(), (errors, group.inner_text())
        group.get_by_text('Оставить как было',exact=True).click()
        assert page.evaluate('ui.fields.nicheSplits[0].branches[0].id')==2
        page.locator('[data-bridge-slot="nested-104"][data-opening="1"]').click()
        assert 'проём 2' in group.locator('option:checked').first.inner_text()
        page.evaluate("ui.interior='split';ui.render()")
        page.locator('[data-branch-controls] summary').first.click()
        page.locator('[data-branch-index="2"] summary').first.click()
        page.get_by_text('Шуфляды справа от перегородки 3',exact=True).click()
        assert 'справа' in group.locator('option:checked').first.inner_text()
        group.get_by_label('Шуфляд во вложенном проёме',exact=True).select_option('2')
        group.get_by_label('Высота проёма под шуфляды, мм').fill('470')
        group.get_by_text('Проверить размеры и опоры',exact=True).click()
        assert '395 мм' in group.inner_text(), (errors, group.inner_text())
        group.get_by_text('Поставить шуфляды во вложенную нишу',exact=True).click()
        assert page.evaluate('ui.fields.drawerBanks[33].height')==470
        assert page.evaluate('ui.fields.nicheSplits[0].columns.length')==3
        assert page.evaluate('ui.previewBuilt.drawerBanks[33].left')==-404
        page.evaluate("testAction('KeyZ')")
        assert page.evaluate('ui.fields.nicheSplits[0].branches[0].id')==2
        assert page.evaluate('!ui.fields.drawerBanks')
        page.evaluate("testAction('KeyY')")
        assert page.evaluate('ui.fields.drawerBanks[33].height')==470
        page.evaluate("testAction('KeyZ')")
        page.evaluate("ui.fields.nicheSplits[0].columns[0].locks=[1];ui.interior='drawer';ui.render()")
        group.get_by_text('Проверить размеры и опоры',exact=True).click()
        assert 'проём 2 · 1030 мм' in group.inner_text(), group.inner_text()
        group.get_by_text('Оставить как было',exact=True).click()
        assert page.evaluate('ui.fields.nicheSplits[0].columns[0].locks')==[1]
        group.get_by_text('Проверить размеры и опоры',exact=True).click()
        group.get_by_text('Снять указанные замки и поставить шуфляды',exact=True).click()
        assert page.evaluate('ui.fields.drawerBanks[0].height')==440
        page.evaluate("ui.interior='split';ui.render()")
        edges=page.locator('[data-post-ranges]')
        edges.locator('summary').first.click()
        edges.get_by_label('Полок над перегородкой 1',exact=True).select_option('1')
        field=edges.get_by_label('Просвет 1 над перегородкой 1, мм',exact=True)
        if not field.is_visible():
            edges.locator('summary').first.click()
        field.fill('170')
        page.keyboard.press('Tab')
        assert page.evaluate('ui.fields.nicheSplits[0].postRanges[0].aboveGaps')==[170]
        extra=page.locator('[data-bridge-gap="0"][data-support-end="top"]')
        extra.press('Shift+ArrowUp')
        assert page.evaluate('ui.fields.nicheSplits[0].postRanges[0].aboveGaps')==[180]
        slide(extra,0,-12,'Enter')
        assert page.evaluate('ui.fields.nicheSplits[0].postRanges[0].aboveGaps')==[188]
        assert page.evaluate('ui.fields.drawerBanks[0].height')==440
        assert not errors, errors
        print('Nested opening, width, independent shelves, SVG controls verified')
        browser.close()


if __name__ == '__main__':
    exercise()
