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


def show_plus(page, gid):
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
    for key, width in [('cargo', 200), ('geo', 400)]:
        show_plus(page, mate)
        kit(page, key, width)
        check_pair(page, corner, mate, 'base-' + key, width)
        assert not any((p.get('kitchen_trim') or {}).get('cabinet_id') == mate for p in items(page))
    reopen(page, projects, pid)
    check_pair(page, corner, mate, 'base-geo', 400)
    print('PASS lower corner, dishwasher, undo, redo, cargo, GEO X and reopen', flush=True)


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
    print('PASS fitted dishwasher 675 + 450 + 675, undo, redo and reopen', flush=True)


if __name__ == '__main__':
    cases = {'lower': lower, 'upper': upper, 'single': single, 'row': row}
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--live', action='store_true', help='Use published assets with isolated project storage')
    parser.add_argument('--only', choices=cases)
    args = parser.parse_args()
    for name, run in cases.items():
        if args.only is None or args.only == name:
            exercise(live=args.live, scenario=run)
