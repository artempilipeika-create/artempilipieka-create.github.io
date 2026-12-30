"""Switch a middle kitchen base in WebGL using a synthetic manager project."""
import argparse
import os

from playwright.sync_api import expect

from wardrobe_niche_smoke import exercise


def scenario(page, projects, pid):
    from backend.v2.three_d_api import Scene, normalized_project_scene

    # Use the editor's own catalogue and forms, including in the bundled build.
    page.evaluate("() => MF_PLANNER.aiKitchen.add('base-swing')")
    page.evaluate("() => MF_PLANNER.aiKitchen.open(null, 'size', false, 'base-swing')")
    form = page.locator('#ai-kitchen-dialog')
    expect(form).to_be_visible()
    manual = form.get_by_role('button', name='Ручной режим', exact=True)
    if manual.is_visible():
        manual.click()
    form.locator('[name=swing]').select_option('pair')
    form.locator('[name=width]').fill('747')
    form.get_by_role('button', name='Добавить в проект', exact=True).click()
    expect(form).to_be_hidden(timeout=15000)
    page.evaluate("() => MF_PLANNER.aiKitchen.add('base-swing')")

    def row(items):
        groups = {}
        for item in items:
            meta = item.get('assistant_carcass')
            if not meta:
                continue
            pos, spec = meta['position'], meta['spec']
            groups[meta['group_id']] = (pos['x'], pos['z'], pos['rotation'], pos['elevation_mm'],
                                        spec['width'], spec['height'], spec['depth'])
        return dict(sorted(groups.items(), key=lambda pair: pair[1][0]))

    def items():
        return page.evaluate('() => MF_PLANNER.adapter.items')

    original = row(items())
    assert len(original) == 3, original
    left, middle, right = original
    assert original[middle][4] == 747, original
    for a, b in ((left, middle), (middle, right)):
        assert original[b][0] - original[a][0] == (original[b][4] + original[a][4]) / 2, original

    def check(parts, count):
        assert row(parts) == original, row(parts)
        ids = {p['item_id'] for p in parts}
        assert len(ids) == len(parts), 'Duplicate part ID'
        for p in parts:
            meta = p.get('assistant_carcass')
            if not meta:
                continue
            drawers = count and meta['group_id'] == middle
            expected = 'base-drawer-unit' if drawers else 'base-swing'
            assert meta['spec']['kitchenModel'] == expected, (p['item_id'], expected)
        faces = [key for key in ids if key.startswith(middle + ':drawer-0-') and key.endswith('-face')]
        doors = [key for key in ids if key in (middle + ':door-left', middle + ':door-right')]
        assert len(faces) == count and len(doors) == (0 if count else 2), (faces, doors)

    def select_middle():
        page.evaluate("""id => {
            const app = MF_PLANNER;
            app.workspace.closePanels();
            app.adapter.select(id + ':left');
            app.scene.cabinetSelection = id;
            app.setView('front');
            app.scene.fit('all');
            app.sync();
        }""", middle)
        expect(page.locator('#kitchen-module-plus')).to_be_visible(timeout=15000)

    menu = page.locator('#kitchen-switch')
    keys = {0: 'swing', 2: 'draw2', 3: 'draw3'}

    def switch(before, after):
        page.locator('#kitchen-module-plus').click()
        expect(menu).to_be_visible()
        expect(menu.locator(f'[data-switch-key="{keys[before]}"]')).to_have_attribute('aria-pressed', 'true')
        card = menu.locator(f'[data-switch-key="{keys[after]}"]')
        assert card.is_enabled(), card.inner_text()
        if before == 0 and (path := os.getenv('MF_SWITCH_SCREENSHOT')):
            card.hover()
            page.wait_for_function("""id => {
                const app = MF_PLANNER;
                return app.adapter.items.some(p => p.assistant_carcass?.group_id === id &&
                    app.scene.entries.get(p.item_id)?.group.visible === false);
            }""", arg=middle, timeout=6000)
            page.evaluate('() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')
            check(items(), before)
            page.screenshot(path=path)
        card.click()
        expect(menu).to_be_hidden()
        check(items(), after)

    def reopen(count):
        page.evaluate('() => MF_PLANNER.bridge.save()')
        saved = projects.projects[pid]
        assert saved['version'] > 1
        # Match the real PATCH endpoint, including defaults and strict field validation.
        saved['scene'] = normalized_project_scene(Scene.model_validate(saved['scene']).model_dump(mode='json'))
        check(saved['scene']['items'], count)
        page.evaluate('id => MF_PLANNER.bridge.open(id)', pid)
        check(items(), count)
        select_middle()

    check(items(), 0)
    select_middle()
    switch(0, 2)
    page.locator('#planner-undo').click()
    check(items(), 0)
    page.locator('#planner-redo').click()
    check(items(), 2)
    switch(2, 3)
    reopen(3)
    switch(3, 0)
    reopen(0)
    print('747 mm centre base, two and three drawers, undo, redo and reopen passed', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--live', action='store_true', help='Use published assets with the same isolated project')
    exercise(live=parser.parse_args().live, scenario=scenario)
