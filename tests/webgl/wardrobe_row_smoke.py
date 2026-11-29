"""Exercise the wardrobe wall row against local or published assets using a synthetic project."""
import argparse
import json
from playwright.sync_api import expect
from wardrobe_niche_smoke import exercise
from wardrobe_surround_smoke import finish
from backend.v2.three_d_api import Scene


def row_scenario(page, projects, pid):
    scene=projects.projects[pid]['scene']
    scene['room']['width']=3000
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid)
    page.locator('#planner-wardrobe-row').click()
    row=page.locator('#wardrobe-row-dialog')
    expect(row.locator('[data-row-remaining]')).to_have_text('Свободно 1800 мм')
    row.get_by_label('Раскладка фасадов').select_option('triple')
    row.get_by_role('button',name='Добавить шкаф справа').click()
    expect(row.locator('[data-row-remaining]')).to_have_text('Свободно 600 мм')
    row.get_by_label('Раскладка фасадов').select_option('four')
    row.get_by_role('button',name='Добавить шкаф справа').click()
    expect(row.locator('[data-row-remaining]')).to_have_text('Свободно 0 мм')
    row.get_by_role('button',name='Применить ряд и открыть шкаф').click()
    if row.is_visible():raise AssertionError(row.get_by_role('status').all_text_contents())
    form=page.locator('#planner-assistant-dialog')
    form.get_by_role('button',name='2. Полки',exact=True).click()
    form.locator('[data-shelf-count="2"]').click()
    form.get_by_role('button',name='4. Фасады',exact=True).click()
    form.locator('[data-door-layout="quad"]').click()
    form.locator('.wardrobe-seam-pick[data-door-shelf-pick="0:1"] rect').click()
    expect(form.get_by_label('Перегородка на стыке')).to_have_value('0:1')
    expect(form.locator('[data-door-picker]')).to_have_value('door-lower-left')
    form.get_by_label('Под перегородкой').select_option('right')
    expect(form.get_by_label('Над перегородкой')).to_have_value('pair')
    form.get_by_label('Под перегородкой').select_option('pair')
    finish(page,form,update=True)
    stored=projects.projects[pid]['scene']
    Scene.model_validate(stored)
    groups={it['assistant_carcass']['group_id']:it['assistant_carcass'] for it in stored['items']}
    ordered=sorted(groups.values(),key=lambda g:g['position']['x'])
    assert [g['spec']['width'] for g in ordered]==[1200,1200,600]
    assert [g['position']['x'] for g in ordered]==[-900,300,1200]
    assert [g['spec']['front']['swing'] for g in ordered]==['triple','four','pair']
    assert ordered[-1]['spec']['front']['division']['shelf']==1
    assert all(g['row']['wall']=='A' for g in ordered)
    with page.expect_download() as download:
        page.locator('#export-bazis').click()
    payload=json.loads(download.value.path().read_text(encoding='utf-8-sig'))
    boards=[it for it in stored['items'] if it.get('blank_axis')=='front']
    assert sorted(b['width'] for b in boards if b['assistant_carcass']['group_id']==ordered[0]['group_id'])==[397]*3
    assert sorted(b['width'] for b in boards if b['assistant_carcass']['group_id']==ordered[1]['group_id'])==[297]*4
    for door in boards:
        assert any(h.get('joined_panel_id')==door['item_id'] and h.get('door_side') for h in payload['items']),door['item_id']
    page.reload(wait_until='domcontentloaded')
    page.locator('#planner-wardrobe-row').wait_for(state='attached')
    page.evaluate('id=>MF_PLANNER.bridge.open(id)',pid)
    page.locator('#planner-wardrobe-row').click()
    row.get_by_role('button',name='Разделить проём поровну').click()
    expect(row.get_by_label('Ширина шкафа, мм')).to_have_value('1000')
    row.get_by_role('button',name='Применить ряд',exact=True).click()
    expect(row).not_to_be_visible()
    page.evaluate('()=>MF_PLANNER.bridge.save()')
    edited=projects.projects[pid]['scene']
    Scene.model_validate(edited)
    for it in edited['items']:
        spec=it['assistant_carcass']['spec']
        assert it['assistant_carcass']['group_id'] in groups and spec['width']==1000
    print('PASS wardrobe row, three/four leaves, direct shelf selection, native hinges, saved identities and equal redistribution',flush=True)


if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--live',action='store_true')
    exercise(ap.parse_args().live,row_scenario)
