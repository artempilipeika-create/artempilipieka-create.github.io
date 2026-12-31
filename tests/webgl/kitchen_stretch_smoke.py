"""Drag a live cabinet edge in a wall-to-wall row, with isolated project storage."""
import argparse
import os

from playwright.sync_api import expect

from wardrobe_niche_smoke import exercise


def make_row(page, projects, pid, view):
    project = projects.projects[pid]
    project['name'] = 'От стены до стены · 1800 мм'
    project['scene']['room']['width'] = 1800
    page.evaluate('id => MF_PLANNER.bridge.open(id)', pid)
    page.evaluate("""async view => {
        const app = MF_PLANNER;
        app.workspace.closePanels();
        for (let i = 0; i < 3; i++) await app.aiKitchen.add('base-swing');
        app.setView(view);
        app.scene.fit('all');
        app.sync();
    }""", view)


def bases(parts):
    return sorted((p for p in parts if p['item_id'].endswith(':bottom')),
                  key=lambda p: p['assistant_carcass']['position']['x'])


def save_and_validate(page, projects, pid):
    from backend.v2.three_d_api import Scene, normalized_project_scene

    page.evaluate('() => MF_PLANNER.bridge.save()')
    saved = projects.projects[pid]
    assert saved['version'] > 1
    saved['scene'] = normalized_project_scene(Scene.model_validate(saved['scene']).model_dump(mode='json'))
    assert saved['scene']['room']['width'] == 1800
    return saved['scene']['items']


def scenario(page, projects, pid):
    make_row(page, projects, pid, 'front')

    def items():
        return page.evaluate('() => MF_PLANNER.adapter.items')

    original = bases(items())
    ids = [b['assistant_carcass']['group_id'] for b in original]
    left, middle, right = ids
    initial = (600, 600, 600)
    editor = page.locator('#kitchen-stretch-width')

    def check(widths, drawers=False, parts=None):
        if parts is None:
            parts = items()
        assert len({p['item_id'] for p in parts}) == len(parts)
        cabinets = bases(parts)
        assert [p['assistant_carcass']['group_id'] for p in cabinets] == ids
        edge = -900
        for old, cabinet, width in zip(original, cabinets, widths):
            meta, before = cabinet['assistant_carcass'], old['assistant_carcass']
            spec = meta['spec']
            assert meta['position'] == {**before['position'], 'x': edge + width / 2}, meta['position']
            assert cabinet['width'] == spec['width'] == width, (cabinet['width'], spec['width'], width)
            assert cabinet['x'] == edge + width / 2 and cabinet['z'] == old['z']
            assert (spec['depth'], spec['height']) == (before['spec']['depth'], before['spec']['height'])
            model = 'base-drawer-unit' if drawers and meta['group_id'] == middle else 'base-swing'
            assert spec['kitchenModel'] == model, spec['kitchenModel']
            edge += width
        assert edge == 900
        if drawers:
            faces = [p for p in parts if p['item_id'].startswith(middle + ':drawer-0-')
                     and p['item_id'].endswith('-face')]
            assert len(faces) == 3 and all(p['width'] == widths[1] - 3 for p in faces)

    def hover_middle():
        # A previous selection may belong to a different cabinet. Aim at a real
        # facade pick and let the scene's own hover handling position the controls.
        point = page.wait_for_function("""id => {
            const {adapter, scene} = MF_PLANNER;
            const m = adapter.items.find(i => i.item_id === id + ':bottom').assistant_carcass;
            for (const h of [.4, .7, .3]) {
                const p = scene.projectPoint({x: m.position.x - m.spec.width / 4,
                    y: m.position.elevation_mm + m.spec.height * h, z: m.position.z + m.spec.depth / 2});
                if (document.elementFromPoint(p.x, p.y)?.id === 'scene' &&
                    scene.pick(p.x, p.y)?.id?.startsWith(id + ':')) return [p.x, p.y];
            }
        }""", arg=middle).json_value()
        page.mouse.move(*point)
        expect(editor).to_be_visible(timeout=15000)
        for neighbour in (left, right):
            expect(page.locator(f'#kitchen-stretch [data-stretch-member="{neighbour}"]')).to_be_visible()

    def drag(side, cancel=False):
        hover_middle()
        handle = page.locator(f'#kitchen-stretch [data-stretch="{side}"]')
        expect(handle).to_be_visible()
        box = handle.bounding_box()
        x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
        # Cross the plinth and the row dimension, rather than teleporting to
        # the handle. Hover must stay on the middle even if the right is selected.
        page.mouse.move(x, y, steps=8 if side == 'both' else 3)
        expect(page.locator('#kitchen-stretch')).to_have_attribute('data-stretch-id', middle)
        page.mouse.down()
        try:
            page.mouse.move(x + (-24 if side == 'left' else 24), y, steps=4)
            # The preview must not leak into autosave or create several undo steps.
            expect(editor).not_to_have_value('600')
            check(initial)
            if cancel:
                page.keyboard.press('Escape')
        finally:
            page.mouse.up()
        if cancel:
            check(initial)
            return
        widths = tuple(p['width'] for p in bases(items()))
        assert widths[1] > 600, (side, widths, page.locator('#status').text_content())
        if side == 'both':
            assert abs(widths[0] - widths[2]) <= 1 and max(widths[0], widths[2]) < 600
        else:
            assert widths[2 if side == 'left' else 0] == 600, (side, widths)
        check(widths)
        page.locator('#planner-undo').click()
        check(initial)
        if side == 'both':
            page.locator('#planner-redo').click()
            check(widths)
            page.locator('#planner-undo').click()
            check(initial)

    def set_width(width):
        hover_middle()
        editor.fill(str(width))
        editor.press('Enter')

    def reopen(widths, drawers):
        check(widths, drawers, save_and_validate(page, projects, pid))
        page.evaluate('id => MF_PLANNER.bridge.open(id)', pid)
        check(widths, drawers)
        page.evaluate("""() => {
            MF_PLANNER.workspace.closePanels();
            MF_PLANNER.setView('front');
            MF_PLANNER.scene.fit('all');
            MF_PLANNER.sync();
        }""")

    check(initial)
    hover_middle()
    if path := os.getenv('MF_STRETCH_SCREENSHOT'):
        page.screenshot(path=path)
    drag('both', cancel=True)
    for side in ('left', 'right', 'both'):
        drag(side)
    hover_middle()
    lock = page.locator(f'#kitchen-stretch [data-stretch-member="{left}"]')
    lock.click()
    expect(lock).to_have_attribute('aria-pressed', 'true')
    set_width(700)
    check((600, 700, 500))
    hover_middle()
    lock.click()
    expect(lock).to_have_attribute('aria-pressed', 'false')
    page.locator('#planner-undo').click()
    check(initial)
    set_width(700)
    check((550, 700, 550))
    reopen((550, 700, 550), False)
    hover_middle()
    page.locator('#kitchen-module-plus').click()
    page.locator('#kitchen-switch [data-switch-key="draw3"]').click()
    expect(page.locator('#kitchen-switch')).to_be_hidden()
    check((550, 700, 550), drawers=True)
    set_width(800)
    check((500, 800, 500), drawers=True)
    reopen((500, 800, 500), True)
    print('PASS 1800 mm kitchen, three drags, cancel, undo, redo, lock, numeric widths, drawers and reopen', flush=True)


def axes(page, projects, pid):
    make_row(page, projects, pid, '3d')

    def row(parts=None):
        if parts is None:
            parts = page.evaluate('() => MF_PLANNER.adapter.items')
        return [p['assistant_carcass'] for p in bases(parts)]

    initial = row()
    assert len(initial) == 3
    middle = initial[1]['group_id']
    original = initial[1]['spec']
    height, depth = original['height'], original['depth']
    new_height, new_depth = height + 20, depth + 10
    page.evaluate("""id => {
        const app = MF_PLANNER;
        app.adapter.select(id + ':left');
        app.scene.cabinetSelection = id;
        app.sync();
    }""", middle)

    def edit(key, value):
        field = page.locator('#kitchen-axis-' + key)
        expect(field).to_be_visible(timeout=15000)
        field.fill(str(value))
        field.press('Enter')

    def check(h, d, parts=None):
        current = row(parts)
        assert [m['group_id'] for m in current] == [m['group_id'] for m in initial]
        for old, cabinet in zip(initial, current):
            spec, pos = cabinet['spec'], cabinet['position']
            assert (spec['width'], spec['height'], spec['depth']) == (600, h, d), (
                spec['width'], spec['height'], spec['depth'], page.locator('#status').text_content())
            # Depth comes out of the service gap, keeping the front line fixed.
            assert pos == {**old['position'], 'z': old['position']['z'] + (depth - d) / 2}, pos

    edit('height', new_height)
    check(new_height, depth)
    edit('depth', new_depth)
    check(new_height, new_depth)
    page.locator('#planner-undo').click()
    check(new_height, depth)
    page.locator('#planner-undo').click()
    check(height, depth)
    page.locator('#planner-redo').click()
    page.locator('#planner-redo').click()
    check(new_height, new_depth)
    if path := os.getenv('MF_AXIS_SCREENSHOT'):
        page.screenshot(path=path)
    check(new_height, new_depth, save_and_validate(page, projects, pid))
    page.evaluate('id => MF_PLANNER.bridge.open(id)', pid)
    check(new_height, new_depth)
    print('PASS linked height and depth, front alignment, undo, redo and reopen in 3D', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--live', action='store_true', help='Use published assets with an isolated project')
    parser.add_argument('--only', choices=('width', 'axes'))
    args = parser.parse_args()
    if args.only != 'axes':
        exercise(live=args.live, scenario=scenario)
    if args.only != 'width':
        exercise(live=args.live, scenario=axes)
