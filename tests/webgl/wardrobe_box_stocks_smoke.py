"""Offline individual drawer board, live floor profile and independent finish controls."""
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
        page.set_default_timeout(20000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.route('**/*', serve)
        page.goto('https://wardrobe.invalid/')
        page.evaluate(SETUP)
        page.evaluate("""async ()=>{
          const {drawerBoardControls}=await import('/wardrobe-interior-ui.mjs');
          const {newWardrobe,wardrobeSpec}=await import('/wardrobe-questionnaire.mjs');
          const {buildCarcass}=await import('/carcass-model.mjs');
          ui.drawing.closest('aside').remove();
          ui.fields={...newWardrobe(),width:700,height:2000,depth:600,sections:1,sectionShelves:[1],clearLayout:true,
            shelfLevels:[[{mode:'floor',mm:780}]],
            drawerBanks:[{kind:'internal',layout:'equal',gap:30,railLength:450,faces:[{height:null},{height:null},{height:null}]}]};
          ui.select=(parent,title,options,value,change)=>{
            const s=document.createElement('select');s.setAttribute('aria-label',title);
            for(const [k,name] of options)s.add(new Option(name,k));
            s.value=value;s.onchange=()=>change(s.value);parent.append(s);
          };
          const materials=[{name:'Дуб',thickness:16,variant_id:'2f4d43a8-0090-4577-b69b-026823e319a5'},
           {name:'ХДФ',thickness:4,variant_id:'4dbd5004-3706-4003-849e-614519fac070'},
           {name:'Белый',thickness:18,variant_id:'00ea33c5-65a9-4add-8978-f921b418c14c'}];
          ui.app={bridge:{request:async()=>({items:materials}),cacheMaterial(){},material:id=>materials.find(m=>m.variant_id===id)}};
          ui.drawerBoardDetail='drawer-0-0-';
          ui.changed=()=>{
            ui.form.replaceChildren();
            ui.previewBuilt=buildCarcass(wardrobeSpec(ui.fields),{idPrefix:'precision'});
            drawerBoardControls(ui,ui.form,0,0,ui.fields.drawerBanks[0]);
          };
          ui.changed();
        }""")
        page.get_by_text('Задняя стенка · 18 мм', exact=True).click()
        page.get_by_label('Шуфляда 1 · толщина задней стенки').select_option('16')
        page.get_by_role('button', name='Найти материал').click()
        page.get_by_role('button', name='Дуб · 16 мм').click()
        assert page.evaluate('ui.fields.drawerBanks[0].faces[0].rearStock') == 16
        for title, value in [('Ширина', '4'), ('Глубина', '6'), ('Отступ', '8')]:
            page.get_by_label(title+' паза, мм', exact=True).fill(value)
        assert page.get_by_text('Раскрой ЛХДФ 611 × 426 × 3 мм.').is_visible()
        page.get_by_role('button', name='Установить дно в паз').click()
        assert page.evaluate("ui.previewBuilt.parts.find(p=>p.key==='drawer-0-0-bottom').item.depth") == 426
        page.get_by_label('Глубина паза, мм', exact=True).fill('16')
        page.get_by_role('button', name='Изменить размеры пазов').click()
        assert page.evaluate('ui.fields.drawerBanks[0].faces[0].floorGroove.depth') == 6
        page.get_by_text('Левая боковина · 18 мм', exact=True).click()
        page.get_by_role('button', name='Найти материал').click()
        page.get_by_role('button', name='Белый · 18 мм').click()
        assert page.evaluate("ui.fields.drawerBanks[0].faces[0].panels['side-left'].material").startswith('00ea')
        assert page.evaluate("ui.fields.drawerBanks[0].faces[0].panels['side-right']") is None
        page.get_by_text('Задняя стенка · 16 мм', exact=True).click()
        page.get_by_role('button', name='Вернуть материал 18 мм по умолчанию').click()
        assert page.evaluate("ui.previewBuilt.parts.find(p=>p.key==='drawer-0-0-bottom').item.depth") == 424
        for title, field in [('Правая боковина', 'правой боковины'), ('Передняя стенка', 'передней стенки')]:
            page.get_by_text(title+' · 18 мм', exact=True).click()
            page.get_by_label('Шуфляда 1 · толщина '+field).select_option('16')
            page.get_by_role('button', name='Найти материал').click()
            page.get_by_role('button', name='Дуб · 16 мм').click()
        page.get_by_text('Дно · 3 мм', exact=True).click()
        page.get_by_label('Шуфляда 1 · толщина дна').select_option('4')
        page.get_by_role('button', name='Найти материал').click()
        page.get_by_role('button', name='ХДФ · 4 мм').click()
        assert page.get_by_text('Раскрой ХДФ 613 × 426 × 4 мм.').is_visible()
        assert page.evaluate('ui.fields.drawerBanks[0].faces[0].floorStock') == 4
        assert page.evaluate("ui.previewBuilt.parts.find(p=>p.key==='drawer-0-0-side-left').item.width") == 18
        assert page.evaluate("ui.previewBuilt.parts.find(p=>p.key==='drawer-0-0-side-right').item.width") == 16
        page.evaluate("""async ()=>{
          const {wireDepthGuideChoice}=await import('/wardrobe-interior-ui.mjs');
          const label=document.createElement('label'),input=document.createElement('input');
          input.type='number';input.setAttribute('aria-label','Глубина шкафа');input.value=ui.fields.depth;
          input.oninput=()=>{ui.fields.depth=input.valueAsNumber;ui.previewBuilt=null;};
          label.append(input);ui.form.append(label);wireDepthGuideChoice(ui,input,label);
        }""")
        page.get_by_label('Глубина шкафа').fill('425')
        page.get_by_label('Глубина шкафа').press('Tab')
        assert page.evaluate("ui.fields.drawerBanks[0].railLength") == 450
        page.get_by_text('Снять перечисленные замки и подобрать длину', exact=True).click()
        assert page.evaluate('ui.fields.drawerBanks[0].railLength') is None
        assert page.evaluate('ui.previewBuilt.drawerBanks[0].rail.length') == 350
        page.evaluate("""async ()=>{
          const {drawerControls}=await import('/wardrobe-interior-ui.mjs');
          const {newWardrobe,wardrobeSpec}=await import('/wardrobe-questionnaire.mjs');
          const {buildCarcass}=await import('/carcass-model.mjs');
          ui.fields={...newWardrobe(),width:1272,height:2000,depth:600,sections:1,sectionShelves:[0],clearLayout:true,
            nicheSplits:[{section:0,level:0,kind:'shelves',columns:[{gaps:[440,null]},{gaps:[480,null]},{gaps:[530,null]}]}]};
          ui.column=2;ui.form.replaceChildren();
          ui.changed=()=>{ui.previewBuilt=buildCarcass(wardrobeSpec(ui.fields),{idPrefix:'precision'});};
          ui.changed();drawerControls(ui,ui.form,0);
        }""")
        assert page.get_by_label('Выбранный проём').input_value() == '2-0'
        page.get_by_label('Количество в проёме').select_option('2')
        page.get_by_role('button', name='Вставить шуфляды в этот проём').click()
        assert page.evaluate('ui.previewBuilt.drawerBanks[88].right') == 618
        assert page.evaluate('ui.fields.drawerBanks[88].height') == 530
        assert not errors, errors
        browser.close()


if __name__ == '__main__':
    exercise()
    print('Drawer stock, side and live groove controls passed')
