"""Shared motion panel against a synthetic installed module, with intercepted requests only."""
from pathlib import Path
from urllib.parse import urlparse
import sys
import os
from fastapi import FastAPI
from fastapi.testclient import TestClient
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
from backend.v2.cabinet_ui import router,CSP

service=FastAPI()
service.include_router(router())
files=TestClient(service)
origin='https://mf.test'
errors=[]

def route(r):
    path=urlparse(r.request.url).path
    if not r.request.url.startswith(origin+'/') or r.request.method!='GET':
        errors.append(r.request.url)
        r.abort()
        return
    if path=='/qa':
        r.fulfill(headers={'Content-Security-Policy':CSP,'Content-Type':'text/html;charset=UTF-8'},
          body='<html><head><link rel="stylesheet" href="/account/planner/planner.css"></head><body><main><canvas id="scene"></canvas></main><script src="/entry.mjs" type="module"></script></body></html>')
        return
    if path=='/entry.mjs':
        r.fulfill(content_type='application/javascript',body="""
          import {OpeningControls} from '/account/planner/cabinet-controls.mjs';
          import {wardrobeSpec} from '/account/planner/wardrobe-questionnaire.mjs';
          import {buildCarcass,placeCarcass} from '/account/planner/carcass-model.mjs';
          import {WardrobeMotion} from '/account/planner/wardrobe-motion.mjs';
          import {clearanceSession} from '/account/planner/wardrobe-clearance.mjs';
          import {MeshFactory} from '/account/planner/module-mesh.mjs';
          import {fittingControls} from '/account/planner/wardrobe-fitting-ui.mjs';
          const spec=wardrobeSpec({width:600,height:2140,depth:600,thickness:18,sections:1,sectionShelves:[1],back:true,clearLayout:true,
            shelfLevels:[[{mode:'floor',mm:680}]],front:{swing:'left',offset:90,hinges:{'door-left':{article:'112595',manual:true}}},
            fittings:[{section:0,level:1,variant:'113950',id:'hook',offset:0,travelMm:400}],
            drawerBanks:[{kind:'internal',layout:'equal',gap:30,faces:[{height:null},{height:null},{height:null}]}]});
          const built=buildCarcass(spec,{idPrefix:'qa'}),position={x:0,z:0,elevation_mm:0,rotation:0};
          const items=placeCarcass(built,position).map(i=>({...i,assistant_carcass:{spec,group_id:'qa',position}}));
          const room={width:5000,height:2800,depth:5000};
          const factory=new MeshFactory({items,material:()=>null,room},()=>{});
          const entries=window.entries=new Map(items.map(p=>[p.item_id,{group:factory.buildBlank(p)}]));
          const m=window.motion=new WardrobeMotion();
          m.show('qa');m.step(0,true);m.leaf='qa:door-left';m.pose(entries,items);
          window.source=()=>JSON.stringify(items);
          const adapter={items,room};
          const scene={wardrobeMotion:m,entries,wardrobeChecks(){return clearanceSession(items,entries,room,m)},
            onWardrobeChanged(){panel.sync(m,items,spec);},
            invalidate(){m.step(0,true);m.pose(entries,items);if(m.joint)this.onJointProgress(m);else this.onWardrobeChanged();}};
          const panel=new OpeningControls({scene,adapter});
          panel.root.hidden=false;panel.sync(m,items,spec);
          window.checkNiche=()=>{
            panel.root.hidden=true;
            const root=document.createElement('article');document.body.append(root);
            const fields={...spec};delete fields.fittings;
            const ui=window.ui={fields,previewBuilt:buildCarcass(fields,{idPrefix:'qa'}),strokeExpanded:true,
              fittingCategory:'hangers',strokeVariant:'113950',fittingStrokes:new Map([['113950',400]]),
              select(parent,title,opts,v,save){
                const select=document.createElement('select');select.setAttribute('aria-label',title);
                for(const [a,b] of opts)select.add(new Option(b,a));select.value=v;
                select.onchange=()=>save(select.value);parent.append(select);return select;
              },
              render(){root.replaceChildren();fittingControls(ui,root,{section:0,level:1});}
            };
            ui.render();
          };
        """)
        return
    response=files.get(path)
    if response.status_code!=200:errors.append((path,response.status_code))
    r.fulfill(status=response.status_code,headers=dict(response.headers),body=response.content)

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('MF_QA_CHROME') or None)
    ctx=browser.new_context(service_workers='block',viewport={'width':1400,'height':1000})
    ctx.route('**/*',route)
    page=ctx.new_page()
    page.set_default_timeout(12000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(origin+'/qa')
    def button(name):return page.get_by_role('button',name=name,exact=True)
    def checkbox(token):return page.locator('[data-joint-key="'+token+'"]')
    page.get_by_text('Совместное движение',exact=True).click()
    before=page.evaluate('source()')
    checkbox('drawer:0-2').check()
    checkbox('pullout:hook').check()
    button('Проверить вместе').click()
    expect(page.locator('.mf-joint-opening [role=status]')).to_contain_text('весь ход')
    assert page.evaluate('motion.jointTravel("0-2")===500 && motion.pullouts.get("hook").current===400')
    slider=page.get_by_role('slider',name='Доля совместного движения')
    slider.evaluate("s=>{s.value=0.5;s.dispatchEvent(new Event('input',{bubbles:true}))}")
    assert page.evaluate('motion.jointTravel("0-1")===250 && motion.pullouts.get("hook").current===200')
    button('К началу').click()
    assert page.evaluate('motion.jointTravel("0-0")===0')
    button('Завершить проверку').click()
    assert page.evaluate('motion.joint===null')
    print('PASS three drawers and straight stroke, half travel and reset',flush=True)
    checkbox('door:qa:door-left').check()
    button('Проверить вместе').click()
    expect(page.locator('.mf-joint-opening [role=status]')).to_contain_text('Остановка')
    assert page.evaluate('motion.contact && motion.joint.current<1 && motion.joint.current>0')
    assert page.evaluate('motion.jointTravel("0-0")===500*motion.joint.current')
    assert page.evaluate('motion.degrees("qa:door-left")===90*(1-motion.joint.current)||Math.abs(motion.degrees("qa:door-left")-90*(1-motion.joint.current))<1e-8')
    button('Завершить проверку').click()
    assert page.evaluate('source()')==before
    assert not errors,errors
    print('PASS moving door and drawers stop together, saved coordinates unchanged',flush=True)
    page.evaluate('checkNiche()')
    options=page.get_by_label('Проверять вместе с',exact=True)
    tile=page.locator('[data-fitting-variant="113950"]')
    options.select_option('drawer:0-0')
    expect(tile).to_contain_text('совместно до 400 мм')
    options.select_option('door:qa:door-left')
    expect(tile).to_contain_text('Общая остановка')
    assert page.evaluate('ui.fields.fittings===undefined')
    assert page.evaluate('source()')==before
    assert not errors,errors
    print('PASS optional companion check before installation without changing the model',flush=True)
    browser.close()
