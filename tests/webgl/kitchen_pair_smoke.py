"""Use the scene's corner and kit controls with a disposable project in Chromium."""
import argparse
import os

from playwright.sync_api import expect

from wardrobe_niche_smoke import exercise


def groups(parts):
    seen = set()
    result = {}
    for item in parts:
        assert item['item_id'] not in seen, item['item_id']
        seen.add(item['item_id'])
        meta = item.get('assistant_carcass')
        if not meta:
            continue
        spec = meta['spec']
        value = (spec['kitchenModel'], spec['width'], spec['depth'], meta['position'])
        assert result.setdefault(meta['group_id'], value) == value
    return result


def items(page):
    return page.evaluate('() => MF_PLANNER.adapter.items')


def selected(page):
    return page.evaluate('() => MF_PLANNER.adapter.selected?.assistant_carcass?.group_id')


def reopen(page, projects, pid):
    from backend.v2.three_d_api import Scene, normalized_project_scene
    before = groups(items(page))
    page.evaluate('() => MF_PLANNER.bridge.save()')
    saved = projects.projects[pid]
    assert saved['version'] > 1
    saved['scene'] = normalized_project_scene(Scene.model_validate(saved['scene']).model_dump(mode='json'))
    assert groups(saved['scene']['items']) == before
    page.evaluate('id => MF_PLANNER.bridge.open(id)', pid)
    assert groups(items(page)) == before


def focus_cabinet(page, gid):
    page.mouse.move(2, 2)
    page.evaluate("""id => {
        const app = MF_PLANNER;
        const part = app.adapter.items.find(p => p.assistant_carcass?.group_id === id);
        app.workspace.closePanels();
        app.adapter.select(part.item_id);
        app.scene.cabinetSelection = id;
        app.scene.hoveredModuleId = null;
        app.scene.fit('all');
        app.sync();
    }""", gid)


def show_plus(page, gid):
    focus_cabinet(page, gid)
    page.locator('#kitchen-module-plus').click(timeout=15000)
    expect(page.locator('#kitchen-switch')).to_be_visible()
    assert selected(page) == gid


def kit(page, key, width):
    menu = page.locator('#kitchen-switch')
    before = items(page)
    button = menu.locator(f'[data-switch-key="{key}"]')
    assert button.is_enabled(), button.inner_text()
    button.click()
    option = menu.locator(f'[data-switch-width="{width}"]')
    assert option.is_enabled(), menu.inner_text()
    option.click()
    apply = menu.locator('[data-switch-apply]')
    assert apply.is_enabled(), menu.inner_text()
    # Preview must never leak proposed panels or sizes into the saved project.
    assert items(page) == before
    if path := os.getenv('MF_PAIR_SCREENSHOT'):
        page.screenshot(path=path.format(key=key))
    apply.click()
    expect(menu).to_be_hidden()


def add_corner(page, upper=False):
    tier = 'wall' if upper else 'base'
    page.evaluate("""async type => {
        const app = MF_PLANNER;
        app.workspace.closePanels();
        app.setView('3d');
        await app.aiKitchen.add(type);
    }""", tier + '-corner')
    cabinets = groups(items(page))
    assert len(cabinets) == 2, (cabinets, page.locator('#status').text_content())
    corner = next(g for g, c in cabinets.items() if c[0] == tier + '-corner')
    mate = next(g for g, c in cabinets.items() if c[0] == tier + '-swing')
    assert selected(page) == mate
    expect(page.locator('#kitchen-switch')).to_be_visible()
    check_pair(page, corner, mate, tier + '-swing', 600)
    return corner, mate


def check_pair(page, corner, mate, model, width):
    # Check the physical joint from actual panel envelopes, not menu selection state.
    parts = items(page)
    cabinets = groups(parts)
    assert set(cabinets) == {corner, mate}, cabinets
    assert cabinets[mate][:2] == (model, width), (cabinets, page.locator('#status').text_content())
    assert (cabinets[corner][3]['rotation'] - cabinets[mate][3]['rotation']) % 180 == 90
    joints = page.evaluate("""async () => {
        const {layoutJoints} = await import('/account/planner/corner-layout.mjs');
        const {cabinetPlacementItems} = await import('/account/planner/wardrobe-surround.mjs');
        const a = MF_PLANNER.adapter;
        return layoutJoints(cabinetPlacementItems(a.items), a.room).filter(j => j.kind === 'corner');
    }""")
    assert joints == [{'kind': 'corner', 'a': corner, 'b': mate}], (joints, cabinets)
    spec = next(p['assistant_carcass']['spec'] for p in parts
                if (p.get('assistant_carcass') or {}).get('group_id') == mate)
    if model == 'base-dishwasher':
        assert spec['depth'] >= 550
        assert any(p['item_id'] == mate + ':dishwasher-face' for p in parts)
        assert sum((p.get('kitchen_trim') or {}).get('cabinet_id') == mate for p in parts) == 1
    elif model in ('base-cargo', 'base-geo'):
        assert spec['kitchenBasket']['article']
        if model == 'base-geo':
            assert spec['kitchenBasket']['article'] == '122848'
    elif model == 'wall-dryer':
        assert spec['kitchenDryer']['article']


def lower(page, projects, pid):
    corner, mate = add_corner(page)
    kit(page, 'dishwasher', 450)
    check_pair(page, corner, mate, 'base-dishwasher', 450)
    page.locator('#planner-undo').click()
    check_pair(page, corner, mate, 'base-swing', 600)
    page.locator('#planner-redo').click()
    check_pair(page, corner, mate, 'base-dishwasher', 450)
    reopen(page, projects, pid)
    check_pair(page, corner, mate, 'base-dishwasher', 450)
    show_plus(page, mate)
    menu = page.locator('#kitchen-switch')
    expect(menu.locator('[data-switch-key]')).to_have_count(0)
    expect(menu.locator('[data-switch-width]')).to_have_text(['450 мм', '600 мм'])
    menu.locator('[data-switch-width="600"]').click()
    menu.locator('[name="kitchenKitHeight"]').fill('750')
    menu.locator('[data-switch-apply]').click()
    check_pair(page, corner, mate, 'base-dishwasher', 600)
    assert spec(page, mate)['height'] == 750
    reopen(page, projects, pid)
    check_pair(page, corner, mate, 'base-dishwasher', 600)
    assert spec(page, mate)['height'] == 750
    print('PASS lower corner, PMM 450/600 and height, undo, redo and reopen', flush=True)


def spec(page, gid):
    return next(p['assistant_carcass']['spec'] for p in items(page)
                if (p.get('assistant_carcass') or {}).get('group_id') == gid)


def baskets(page, projects, pid):
    corner, mate = add_corner(page)
    for key, width in [('cargo', 200), ('geo', 400)]:
        kit(page, key, width)
        check_pair(page, corner, mate, 'base-' + key, width)
        assert not any((p.get('kitchen_trim') or {}).get('cabinet_id') == mate for p in items(page))
        show_plus(page, mate)
        menu = page.locator('#kitchen-switch')
        expect(menu.locator('[data-switch-key]')).to_have_count(0)
        expect(menu.locator('[data-switch-width="231"]')).to_have_count(0)
        menu.locator('.mf-switch-close').click()
        if key == 'cargo':
            page.locator('#planner-undo').click()
            check_pair(page, corner, mate, 'base-swing', 600)
            show_plus(page, mate)
    reopen(page, projects, pid)
    check_pair(page, corner, mate, 'base-geo', 400)
    print('PASS independent cargo and GEO X at a corner, undo and reopen', flush=True)


def drag_side(page, gid, side, delta):
    focus_cabinet(page, gid)
    bar = page.locator('#kitchen-stretch')
    expect(bar).to_have_attribute('data-stretch-id', gid)
    handle = bar.locator(f'[data-stretch="{side}"]')
    expect(handle).to_be_visible()
    box = handle.bounding_box()
    x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    v = page.evaluate('() => MF_PLANNER.aiKitchen.moduleSwitch.stretch.vector')
    px = v['unit'] * delta * (-1 if side == 'left' else 1)
    before = items(page)
    # A just-closed popup restores focus to +. The drag hides that button,
    # and its blur event must not be mistaken for leaving the browser.
    page.locator('#kitchen-module-plus').focus()
    page.mouse.move(x, y)
    page.mouse.down()
    try:
        page.mouse.move(x + px * v['x'], y + px * v['y'], steps=5)
        assert items(page) == before
    finally:
        page.mouse.up()


def stepped(page, projects, pid):
    from kitchen_stretch_smoke import make_row
    make_row(page, projects, pid, 'front')
    original = groups(items(page))
    ids = sorted(original, key=lambda g: original[g][3]['x'])
    middle = ids[1]

    def widths():
        current = groups(items(page))
        return [current[i][1] for i in ids]

    show_plus(page, middle)
    kit(page, 'cargo', 200)
    assert widths() == [800, 200, 800]
    drag_side(page, middle, 'left', 90)
    assert widths() == [700, 300, 800], (widths(), page.locator('#status').inner_text())
    show_plus(page, middle)
    menu = page.locator('#kitchen-switch')
    expect(menu.locator('[data-switch-width]')).to_have_text(['150 мм', '151 мм', '200 мм', '300 мм', '400 мм'])
    menu.locator('[data-switch-width="400"]').click()
    menu.locator('[data-switch-dir="right"]').click()
    menu.locator('[data-switch-apply]').click()
    assert widths() == [700, 400, 700]
    for _ in range(3):
        page.locator('#planner-undo').click()
    assert groups(items(page)) == original
    show_plus(page, middle)
    kit(page, 'geo', 400)
    drag_side(page, middle, 'right', 46)
    assert widths() == [700, 450, 650], (widths(), page.locator('#status').inner_text())
    assert spec(page, middle)['kitchenBasket']['article'] == '122849'
    reopen(page, projects, pid)
    assert widths() == [700, 450, 650]
    print('PASS catalogue-only side drags, side selection and saved GEO X', flush=True)


def oven(page, projects, pid):
    from kitchen_stretch_smoke import make_row
    make_row(page, projects, pid, 'front')
    cabinets = groups(items(page))
    middle = sorted(cabinets, key=lambda g: cabinets[g][3]['x'])[1]
    show_plus(page, middle)
    kit(page, 'oven', 600)
    for layout in ['drawer-top', 'oven-top']:
        show_plus(page, middle)
        menu = page.locator('#kitchen-switch')
        expect(menu.locator('[data-switch-key]')).to_have_count(0)
        expect(menu.locator('[data-switch-width]')).to_have_text(['600 мм'])
        menu.locator(f'[data-oven-layout="{layout}"]').click()
        menu.locator('[name="kitchenKitHeight"]').fill('800')
        menu.locator('[data-switch-apply]').click()
        saved = spec(page, middle)
        assert saved['workshop']['ovenLayout'] == layout
        assert saved['drawerBanks'][0].get('bottomOffset', 0) == (613 if layout == 'drawer-top' else 0)
    reopen(page, projects, pid)
    assert spec(page, middle)['workshop']['ovenLayout'] == 'oven-top'
    print('PASS 600 mm oven, drawer above and below the niche, reopen', flush=True)


def corner_drag(page, projects, pid):
    corner, mate = add_corner(page)
    page.locator('#kitchen-switch .mf-switch-close').click()
    focus_cabinet(page, corner)
    expect(page.locator('#kitchen-axis-depth')).to_be_visible()
    expect(page.locator('#kitchen-axis-returnDepth')).to_be_visible()
    initial = spec(page, corner)
    side = 'right' if initial['front']['swing'] == 'left' else 'left'
    drag_side(page, corner, side, -50)
    assert spec(page, corner)['width'] == initial['width'] - 50, page.locator('#status').inner_text()
    check_pair(page, corner, mate, 'base-swing', 600)
    reopen(page, projects, pid)
    check_pair(page, corner, mate, 'base-swing', 600)
    print('PASS corner side drag, independent depth controls and saved joint', flush=True)


def upper(page, projects, pid):
    corner, mate = add_corner(page, upper=True)
    kit(page, 'dryer', 600)
    check_pair(page, corner, mate, 'wall-dryer', 600)
    reopen(page, projects, pid)
    check_pair(page, corner, mate, 'wall-dryer', 600)
    print('PASS upper corner, dryer and reopen', flush=True)


def single(page, projects, pid):
    corner, _ = add_corner(page)
    page.locator('#kitchen-switch [data-pair-only]').click()
    expect(page.locator('#kitchen-switch')).to_be_hidden()
    assert set(groups(items(page))) == {corner}
    show_plus(page, corner)
    page.locator('#kitchen-switch [data-pair-open]').click()
    mate = selected(page)
    check_pair(page, corner, mate, 'base-swing', 600)
    expect(page.locator('#kitchen-switch [data-switch-key="dishwasher"]')).to_be_visible()
    page.keyboard.press('Escape')
    show_plus(page, corner)
    page.locator('#kitchen-switch [data-pair-open]').click()
    assert selected(page) == mate
    check_pair(page, corner, mate, 'base-swing', 600)
    print('PASS corner alone, add and reselect a single return', flush=True)


def row(page, projects, pid):
    from kitchen_stretch_smoke import make_row
    make_row(page, projects, pid, 'front')
    originals = groups(items(page))
    ids = sorted(originals, key=lambda g: originals[g][3]['x'])
    assert len(ids) == 3
    show_plus(page, ids[1])
    kit(page, 'dishwasher', 450)
    fitted = groups(items(page))
    assert set(fitted) == set(ids)
    edge = -900
    for gid, width in zip(ids, [675, 450, 675]):
        kind, actual, depth, position = fitted[gid]
        assert kind == ('base-dishwasher' if gid == ids[1] else 'base-swing'), fitted
        assert width == actual and position['x'] == edge + width / 2, fitted
        edge += width
    assert edge == 900
    assert not any((p.get('kitchen_trim') or {}).get('cabinet_id') == ids[1] for p in items(page))
    page.locator('#planner-undo').click()
    assert groups(items(page)) == originals
    page.locator('#planner-redo').click()
    assert groups(items(page)) == fitted
    reopen(page, projects, pid)
    drag_side(page, ids[1], 'right', 135)
    assert [groups(items(page))[gid][1] for gid in ids] == [675, 600, 525]
    focus_cabinet(page, ids[1])
    height = page.locator('#kitchen-axis-height')
    expect(height).to_be_visible()
    page.locator('#kitchen-module-plus').focus()
    height.fill('740')
    height.press('Enter')
    assert all(spec(page, gid)['height'] == 740 for gid in ids)
    reopen(page, projects, pid)
    assert spec(page, ids[1])['height'] == 740
    print('PASS PMM 450 to 600, height, side drag, undo, redo and reopen', flush=True)


if __name__ == '__main__':
    cases = {'lower': lower, 'upper': upper, 'single': single, 'row': row, 'baskets': baskets,
             'stepped': stepped, 'oven': oven, 'corner_drag': corner_drag}
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--live', action='store_true', help='Use published assets with isolated project storage')
    parser.add_argument('--only', choices=cases)
    args = parser.parse_args()
    for name, run in cases.items():
        if args.only is None or args.only == name:
            exercise(live=args.live, scenario=run)
