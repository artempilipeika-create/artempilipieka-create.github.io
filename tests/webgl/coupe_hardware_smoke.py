"""An isolated MS 161 wardrobe in the real constructor, with no production requests."""
from pathlib import Path
from time import monotonic
import sys
sys.path.insert(0,str(Path.cwd()))
import wardrobe_library_smoke as q
from playwright.sync_api import expect


def scenario(page, projects, pid):
    q.mock_library(page)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.emulate_media(reduced_motion='reduce')
    page.set_default_timeout(40000)
    page.set_viewport_size(dict(width=1512, height=920))
    key = str(q.uuid4())
    projects.projects[key] = dict(q.deepcopy(projects.projects[pid]), project_id=key)
    projects.projects[key]['scene']['room']['setup_complete'] = False
    page.evaluate('id=>MF_PLANNER.bridge.open(id)', key)
    page.locator('#room-setup-close').click()
    page.locator('#planner-assistant').click()
    page.locator('#planner-coupe').click()
    form=page.locator('#planner-assistant-dialog')
    preview='MF_PLANNER.assistant.livePreview'
    live=form.locator('.wardrobe-live')
    def wait_state(expression):
        deadline=monotonic()+25
        while not page.evaluate('Boolean('+expression+')'):
            if monotonic()>deadline:
                raise AssertionError((expression, live.inner_text()[-800:], errors))
            page.wait_for_timeout(120)
    expect(live.locator('canvas')).to_be_visible(timeout=75000)
    print('PASS wardrobe preview loaded',flush=True)
    q.button(form,'Выбрать готовое наполнение').click()
    q.button(form,'Шкаф для двоих').click()
    page.evaluate("""()=>{
      const ui=MF_PLANNER.assistant,f=ui.fields;
      delete f.drawerBanks;delete f.shelfChoices;delete f.shelfLevels;delete f.rods;
      f.sectionShelves=[1,1,1];f.dividerPositions=[583,1163];
      f.fittings=[{id:'sample',section:1,level:0,variant:'115595',offset:100,travelMm:400},
                  {id:'lift',section:0,level:0,variant:'123799',offset:100}];
      ui.changed(true);
    }""")
    def check(key):
        button=form.locator('[data-coupe-hardware="'+key+'"]')
        expect(button).to_be_visible()
        button.click()
        wait_state(preview+'.tour.active && '+preview+'.tour.report?.focused && '+preview+'.motion.coupePose.length===2')
        wait_state(preview+'.slidingKit.visible')
    check('sample')
    wait_state(preview+'.motion.pullouts.get("sample")?.current===400')
    expect(live.locator('[data-opening-tour]')).to_contain_text('400 из 400 мм')
    assert page.evaluate(preview+'.motion.coupePose.some(Boolean)')
    assert page.evaluate(preview+'.entries.get("questionnaire-preview:top").group.children.some(c=>c.userData?.pulloutEnvelope==="sample")')
    q.button(live,'Закрыть проверку').click()
    check('lift')
    wait_state(preview+'.motion.vento.get("lift")?.current>0')
    expect(live.locator('[data-opening-tour]')).to_contain_text('VENTO')
    q.button(live,'Закрыть проверку').click()
    print('PASS MS sliding hardware and VENTO in WebGL',flush=True)
    page.evaluate("""()=>{
      const ui=MF_PLANNER.assistant;
      ui.fields.coupeMS161.travel=[[0,0],[0,0]];
      ui.changed(true);
    }""")
    before=page.evaluate('JSON.stringify(MF_PLANNER.assistant.fields)')
    check('sample')
    wait_state(preview+'.motion.pullouts.get("sample")?.current<400')
    expect(live.locator('[data-opening-tour]')).to_contain_text('мешает')
    assert not page.evaluate(preview+'.motion.coupePose.some(Boolean)')
    q.button(live,'Закрыть проверку').click()
    assert before==page.evaluate('JSON.stringify(MF_PLANNER.assistant.fields)')
    assert not errors,errors
    print('PASS restricted travel, first obstacle, unchanged source fields',flush=True)


if __name__=='__main__':
    q.qa.exercise(False, scenario)
