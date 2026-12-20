"""One isolated wardrobe. Use the released UI with --live and intercept all API writes."""
import sys
from io import BytesIO

from pypdf import PdfReader
from playwright.sync_api import expect
from wardrobe_surround_smoke import ORIGIN,ROOT,button,exercise,finish,panels
from wardrobe_library_smoke import mock_library
from backend.v2.estimate_market import EstimateMarket
from backend.v2.three_d_api import Scene
from backend.v2.wardrobe_estimate import calculate,customer_totals,project_prices
from backend.v2.wardrobe_estimate_pdf import render


def amount(scene):
    body = Scene.model_validate(scene).model_dump(mode='json')
    result = calculate(body,market=EstimateMarket('BYN','BYN',{},None),include_module_breakdown=True)
    missing = [(r['name'],r['reason']) for g in result['groups'].values() for r in g['rows'] if r['amount'] is None]
    print('Totals',result['total'], {k:g['total'] for k,g in result['groups'].items()},'missing',missing,flush=True)
    assert not missing and result['complete'] and not result['missing']
    assert round(sum(g['total'] for g in result['groups'].values()),2)==result['total']
    return result


def verify(page,projects,pid):
    mock_library(page)
    if '--live' in sys.argv:
        for name in ('modus-ui.mjs','modus-ms161.mjs','wardrobe-estimate-ui.mjs','coupe-preview.mjs'):
            response = page.request.get(ORIGIN + '/account/planner/' + name,max_redirects=0)
            assert response.status==200 and response.body()==(ROOT/'backend/v2/cabinet_assets/planner'/name).read_bytes(), name
        print('PASS published Modus, coupe and estimate assets match the tested commit',flush=True)

    def estimate(route):
        body = Scene.model_validate_json(route.request.post_data).model_dump(mode='json')
        quote = calculate(body,market=EstimateMarket('BYN','BYN',{},None))
        route.fulfill(json={**quote,'account_currency':'BYN','project_prices':project_prices(customer_totals(quote))})
    page.route('**/api/v2/3d-estimates/preview',estimate)
    page.route('**/api/v2/3d-projects/*/estimates',lambda r:r.fulfill(json={'items':[]}))
    page.locator('#planner-assistant').click()
    page.locator('#planner-coupe').click()
    form=page.locator('#planner-assistant-dialog')
    button(form,'4. Фасады').click()
    form.locator('[data-coupe-edit]').click()
    dialog=page.locator('#ms161')
    dialog.locator('.ms-picker summary').click()
    dialog.locator('[data-profile="163"]').click()
    dialog.locator('[name=finish]').select_option('A00')
    dialog.locator('[name=rollers]').select_option('R4')
    dialog.locator('[name=closer]').select_option('D2')
    dialog.locator('[data-action="add"]').click()
    dialog.locator('[data-action="save"]').click()
    finish(page,form)
    gid,spec,_ = panels(projects,pid)
    assert spec['coupeMS161']['closer']=='D2'
    scene=projects.projects[pid]['scene']
    quote=amount(scene)
    rates={r['article']:r for r in quote['groups']['hardware']['rows']}
    assert rates['R4']['qty']==2 and rates['D2']['qty']==2
    assert rates['Зажим MS']['qty']==4 and rates['fs00249']['qty']==50
    assert 'Стопор MS' not in rates
    print('PASS two doors in one wardrobe with D2, R4, four clips and a single track allowance',flush=True)
    doc=PdfReader(BytesIO(render('QA',scene,quote)))
    urls=[ann.get_object().get('/A',{}).get('/URI','') for p in doc.pages for ann in p.get('/Annots',[])]
    assert rates['D2']['supplier']['url'] in urls and rates['R4']['supplier']['url'] in urls
    assert not any('.ru/' in url for url in urls)
    assert 'Сборка двери-купе' in ' '.join(p.extract_text() for p in doc.pages)
    print('PASS Modus D2 and R4 order links, assembly rows in PDF',flush=True)

    page.locator('#estimate-open').click()
    result=page.locator('#estimate-result')
    for section in ('Фурнитура','Работы'):
        result.locator('summary').filter(has_text=section).click()
    rows=result.locator('.estimate-row')
    door=rows.filter(has_text='арт. D2')
    expect(door).to_contain_text('Цена ориентировочная')
    expect(door.locator('b')).to_have_text('254,78 BYN')
    expect(door.locator('a[href^="https://modusline.by/"]')).to_have_text('Модус Алюминий')
    expect(door.locator('a[href^="https://new-design.by/"]')).to_have_count(1)
    expect(rows.filter(has_text='Сборка двери-купе Modus без').locator('b')).to_have_text('15,69 BYN')
    expect(rows.filter(has_text='Сборка двери-купе Modus с 1').locator('b')).to_have_text('31,94 BYN')
    door.locator('.estimate-edit-price').click()
    page.locator('#estimate-material-amount').fill('77,25')
    page.locator('#estimate-material-price-form [value="project"]').click()
    expect(door).to_contain_text('Цена для этой сметы',timeout=15000)
    expect(door.locator('b')).to_have_text('154,50 BYN')
    expect(door.locator('a[href^="https://modusline.by/"]')).to_have_count(1)
    expect(door.locator('a[href^="https://new-design.by/"]')).to_have_count(0)
    page.locator('#estimate-close').click()
    page.evaluate('() => MF_PLANNER.bridge.save()')
    page.reload(wait_until='domcontentloaded')
    page.locator('#planner-assistant').wait_for(state='attached')
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid)
    page.evaluate('id=>{const a=MF_PLANNER;a.adapter.select(id+":left");a.assistant.open("update")}',gid)
    button(form,'4. Фасады').click()
    form.locator('[data-coupe-edit]').click()
    expect(dialog.locator('[name=closer]')).to_have_value('D2')
    assert float(projects.projects[pid]['scene']['materialPriceOverrides']['hardware:set:D2']['amount'])==77.25
    dialog.locator('[name=closer]').select_option('D1')
    expect(dialog.locator('[name=rollers]')).to_be_disabled()
    dialog.locator('[data-action="save"]').click()
    finish(page,form,update=True)
    quote=amount(projects.projects[pid]['scene'])
    rates={r['article']:r for r in quote['groups']['hardware']['rows']}
    assert rates['D1']['base']==284.78 and not rates.keys() & {'R4','D2','Стопор MS'}
    print('PASS project price replaces the analogue and survives save and reopen. D1 has no extra rollers or stops.',flush=True)


def audit_ready():
    import json
    import subprocess
    import runpy
    from urllib.parse import urlsplit
    opening = runpy.run_path('tests/test_modus_ms161.py')['opening']
    standalone = opening('01', 1760)
    standalone['height'] = standalone['items'][0]['height'] = standalone['items'][0]['body_height'] = 2782
    standalone['room']['height'] = 2900
    standalone['items'][0]['modus_ms161'].update(profile='163',crossbar='215',finish='A00',closer='D2',rollers='R4')
    quote = amount(standalone)
    assert quote['total'] == 789.17
    print('PASS MS 163 D2 R4 standalone opening and cost breakdown',flush=True)
    js = """
        import {newWardrobe,wardrobeSpec} from './backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
        import {planReadyLayout,readyWardrobes} from './backend/v2/cabinet_assets/planner/wardrobe-ready-layouts.mjs';
        import {buildCarcass,placeCarcass,CARCASS_BACK_MATERIAL_ID} from './backend/v2/cabinet_assets/planner/carcass-model.mjs';
        import {msDefault} from './backend/v2/cabinet_assets/planner/modus-ms161.mjs';
        const group_id='20000000-0000-4000-8000-000000000161';
        const bodyMaterialId='71118e45-0ce3-534b-ad68-db1238304f18';
        const result={};
        for(const id of Object.keys(readyWardrobes)){
          const coupeMS161=msDefault();
          const source={...newWardrobe(),width:1800,height:2200,depth:600,sections:2,sectionShelves:[0,0],coupeMS161};
          const {fields}=planReadyLayout(source,{id});
          const spec=wardrobeSpec(fields),position={x:20,z:0,elevation_mm:0,rotation:90};
          const built=buildCarcass(spec,{idPrefix:group_id,bodyMaterialId,frontMaterialId:bodyMaterialId,backMaterialId:CARCASS_BACK_MATERIAL_ID});
          result[id]=placeCarcass(built,position).map(i=>({...i,assistant_carcass:{group_id,name:'QA',spec,position}}));
        }
        console.log(JSON.stringify(result));
    """
    data=json.loads(subprocess.check_output(['node','--input-type=module','-e',js]))
    for key,items in data.items():
        scene=Scene.model_validate(dict(schema_version=2,module_type='blank',width=18,height=2200,depth=600,
                                        room=dict(width=5000,height=2700,depth=3800),items=items)).model_dump(mode='json')
        q=calculate(scene,market=EstimateMarket('BYN','BYN',{},None))
        print('READY',key,q['total'],'missing',[(r['key'],r['name'],r['reason']) for g in q['groups'].values() for r in g['rows'] if r['amount'] is None],flush=True)
        assert q['complete'] and q['missing']==0
        spec=items[0]['assistant_carcass']['spec']
        breakdown={k:g['total'] for k,g in q['groups'].items()}
        vendors=sorted({urlsplit(s).hostname for g in q['groups'].values() for r in g['rows']
                        for s in (r.get('source'),r['supplier'].get('url') if isinstance(r.get('supplier'),dict) else r.get('supplier')) if s and s.startswith('http')})
        print('PLAIN',key,sorted({(k,r.get('supplier')) for k,g in q['groups'].items() for r in g['rows'] if isinstance(r.get('supplier'),str)}),flush=True)
        print('AUDIT',key,json.dumps(dict(cost=breakdown,vendors=vendors,dimensions=[spec[k] for k in ('width','height','depth')],parts=sum(len(g['rows']) for g in q['groups'].values())),ensure_ascii=False),flush=True)
        assert round(sum(breakdown.values()),2)==q['total']
        assert not any(v.endswith('.ru') for v in vendors)
        assert any(r.get('article')=='MS 161 A25' for r in q['groups']['hardware']['rows'])
        doc=PdfReader(BytesIO(render('QA',scene,q)))
        assert not any('.ru/' in a.get_object().get('/A',{}).get('/URI','') for p in doc.pages for a in p.get('/Annots',[]))


if __name__=='__main__':
    audit_ready()
    exercise('--live' in sys.argv,verify)
    print('PASS browser without runtime or console errors',flush=True)
