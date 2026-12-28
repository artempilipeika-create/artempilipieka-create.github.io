"""Synthetic cabinet in a local Chromium with all API requests intercepted."""
from wardrobe_surround_smoke import button, field, finish, panels, reopen
from wardrobe_niche_smoke import exercise


def check(page, projects, pid):
    page.set_default_timeout(45000)
    page.locator('#planner-assistant').click()
    page.locator('#planner-wardrobe').click()
    form=page.locator('#planner-assistant-dialog')
    field(form,'Ширина, мм').fill('1000')
    form.locator('[data-subsection="feet"]').click()
    form.locator('.foot-group summary').first.click()
    form.locator('[data-foot="86505"]').click()
    editor=form.locator('[data-foot-editor]')
    if not form.locator('[data-move-foot="lf"]').is_visible():
        button(form,'Чертёж').click()
    assert form.locator('[data-move-foot]').count()==6
    editor.locator('input[type="checkbox"]').check()
    editor.locator('[data-foot-axis="x"]').fill('73.5')
    page.keyboard.press('Tab')
    form.locator('[data-move-foot="lr"]').click()
    assert editor.locator('[data-foot-axis="x"]').input_value()=='73.5'
    node=form.locator('[data-move-foot="lr"]')
    b=node.bounding_box()
    x,y=b['x']+b['width']/2,b['y']+b['height']/2
    page.mouse.move(x,y)
    page.mouse.down()
    page.mouse.move(x+18,y+28,steps=6)
    page.mouse.up()
    after=float(editor.locator('[data-foot-axis="x"]').input_value())
    assert after>73.5, editor.inner_text()
    button(editor,'Добавить опору').click()
    assert form.locator('[data-move-foot]').count()==7
    button(editor,'Удалить дополнительную опору').click()
    assert form.locator('[data-move-foot]').count()==6
    button(editor,'Добавить опору').click()
    finish(page,form)
    gid,s,parts=panels(projects,pid)
    assert s['feet']['positions']['lr']['x']==after
    assert s['feet']['positions']['lf']['x']==73.5
    assert 'extra1' in s['feet']['positions']
    form=reopen(page,pid)
    form.locator('[data-subsection="feet"]').click()
    assert form.locator('[data-move-foot]').count()==7
    button(form,'Вернуть автоматическую расстановку').click()
    assert form.locator('[data-move-foot]').count()==6
    finish(page,form,True)
    _,new,_=panels(projects,pid)
    assert 'positions' not in new['feet']


if __name__=='__main__':
    exercise(False,check)
