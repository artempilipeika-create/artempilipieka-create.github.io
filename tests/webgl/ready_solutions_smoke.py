"""Open and edit the illustrated projects without touching a real account."""
import argparse
from copy import deepcopy

from playwright.sync_api import expect

from backend.v2.three_d_api import Scene
from tests.webgl.kitchen_appliances_catalogue_smoke import edit_size
from tests.webgl.wardrobe_niche_smoke import exercise


def verify_gallery(page, projects, initial_id):
    original = deepcopy(projects.projects[initial_id])
    gallery = page.locator('#ready-solutions')
    launch = page.locator('#planner-ready-solutions')
    page.evaluate('() => MF_PLANNER.roomSetup.open()')
    page.locator('#room-ready-solutions').click()
    expect(gallery).to_be_visible()
    page.keyboard.press('Escape')
    expect(page.locator('#room-setup')).to_be_visible()
    page.locator('#room-setup-close').click()

    def open_recipe(category, key):
        launch.click()
        gallery.get_by_role('button', name=category, exact=True).click()
        cards = gallery.locator('.ready-solution-card')
        expect(cards).to_have_count(4)
        assert cards.locator('img').evaluate_all("""async images => {
            for(const image of images)image.loading='eager';
            await Promise.all(images.map(image=>image.decode()));
            return images.every(image=>image.naturalWidth>=768);
        }""")
        gallery.locator(f'[data-solution="{key}"]').click()
        try:
            expect(gallery).to_be_hidden(timeout=20_000)
        except AssertionError as error:
            raise AssertionError(f"{key}: {gallery.get_by_role('status').text_content()}") from error
        info = page.evaluate("""async () => {
            const app=MF_PLANNER, state=app.adapter.state;
            const {fixturePlans}=await import('/account/planner/worktop-fixtures.mjs');
            const {kitchenRuns}=await import('/account/planner/furniture-core.mjs');
            return {scene:app.bridge.payload(), mode:app.scene.mode, project:app.adapter.projectId,
                fixtures:fixturePlans(state.items,state.room).map(f=>[f.kind,f.error]),
                runs:kitchenRuns(state.items,state.room).map(r=>[r.rotation,r.corner_joints?.length||0]),
                angles:[...app.scene.wardrobeMotion.angles.values()], progress:app.scene.wardrobeMotion.door};
        }""")
        assert info['project'] is None and info['mode'] == '3d', info
        assert projects.writes == 0 and projects.projects[initial_id] == original
        return info, Scene.model_validate(info['scene'])

    for key in ('straight-electric', 'straight-gas', 'corner-electric', 'corner-gas'):
        info, scene = open_recipe('Кухни', key)
        assert scene.kitchenParameters.lowerHeight == 860
        assert {str(p.assistant_carcass.spec.kitchenMaterials.front) for p in scene.items if p.assistant_carcass} == {
            '5415b381-3866-5111-8855-e69a584d1da2'
        }
        corner, gas = key.startswith('corner'), key.endswith('gas')
        assert {angle for angle, _ in info['runs']} == ({0, 270} if corner else {0})
        assert sum(count for _, count in info['runs']) == int(corner)
        assert sorted(info['fixtures']) == ([['sink', None]] if gas else [['hob', None], ['sink', None]])
        equipment = {feature.kind: feature for feature in scene.room.features}
        assert set(equipment) == ({'fridge-freestanding-double', 'gas_cooker'} if gas else {'fridge-freestanding-double'})
        if gas:
            assert equipment['gas_cooker'].wall == ('d' if corner else 'a')
        page.wait_for_function("""expected => {
            const groups=MF_PLANNER.scene.roomFeatures.filter(({group})=>expected.includes(group.userData.kind));
            return groups.length===expected.length && groups.every(({group})=>group.userData.assetAttached);
        }""", arg=list(equipment))

    for key, width, depth in [('hall',1000,420), ('couple',1800,600), ('business',1200,600), ('utility',1100,600)]:
        info, scene = open_recipe('Шкафы', key)
        spec = scene.items[0].assistant_carcass.spec
        assert (spec.width, spec.height, spec.depth) == (width, 2400, depth)
        assert info['angles'] == [90]*spec.sections and info['progress'] == 1
        assert spec.rods or spec.fittings

    _, scene = open_recipe('Кухни', 'corner-gas')
    cooker = next(f for f in scene.room.features if f.kind == 'gas_cooker')
    page.evaluate('id => MF_PLANNER.equipment.select(id)', cooker.id)
    edit_size(page, 590, 850, 600)
    page.evaluate('() => MF_PLANNER.bridge.save()')
    new_id = page.evaluate('() => MF_PLANNER.adapter.projectId')
    assert new_id and new_id != initial_id
    assert projects.projects[initial_id] == original
    page.evaluate('id => MF_PLANNER.bridge.open(id)', new_id)
    scene = Scene.model_validate(page.evaluate('() => MF_PLANNER.bridge.payload()'))
    assert next(f for f in scene.room.features if f.kind == 'gas_cooker').width == 590
    print('Gallery: eight illustrated projects, open wardrobe doors, Tripo appliance meshes and separate saved drafts', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--live', action='store_true')
    exercise(parser.parse_args().live, verify_gallery)
