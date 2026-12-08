"""Click the layout thumbnails in the live editor using isolated project storage."""
import argparse

from playwright.sync_api import expect

from backend.v2.kitchen_worktop import WORKTOP_ID
from backend.v2.three_d_api import Scene
from tests.webgl.wardrobe_niche_smoke import exercise

WHITE = "71118e45-0ce3-534b-ad68-db1238304f18"
OLD_FRONT = "389a2abc-c6e2-5214-a41b-60054320d0ff"
KITCHENS = {
    "straight-electric": "37698963-db51-5e28-9ff3-764204e10325",
    "straight-gas": "98d82e7f-5c94-59bc-b90f-14b8d9418a76",
    "corner-electric": "1373283c-d749-5443-beb9-92b0cea95940",
    "corner-gas": "a7d79588-afd1-546e-be96-9e5e920f5646",
}


def pictures(cards):
    expect(cards).to_have_count(4)
    assert cards.locator('img').evaluate_all("""async images => {
        for(const img of images)img.loading='eager';
        await Promise.all(images.map(img=>img.decode()));
        return images.every(img=>img.naturalWidth>=768);
    }""")


def install_wardrobes(page):
    return page.evaluate("""async ([bodyMaterialId,frontMaterialId]) => {
        const app=MF_PLANNER,adapter=app.adapter;
        const {newWardrobe,wardrobeSpec}=await import('/account/planner/wardrobe-questionnaire.mjs');
        const {prepareAssistantPlan,applyAssistantPlan}=await import('/account/planner/assistant-model.mjs');
        const f={...newWardrobe(),width:1200,height:2230,depth:580,sections:2,sectionShelves:[1,1],
            front:{swing:'pair',offset:90,autoHinges:true}};
        return [-1080,380].map(x=>{
          const plan=prepareAssistantPlan(adapter,{action:'create',spec:wardrobeSpec(f)},{
            bodyMaterialId,frontMaterialId,rowPosition:{x,z:1050,rotation:0,elevation_mm:0}
          });
          applyAssistantPlan(adapter,plan);
          return plan.items[0].assistant_carcass.group_id;
        });
    }""", [WHITE, OLD_FRONT])


def scene(page):
    return Scene.model_validate(page.evaluate('() => MF_PLANNER.bridge.payload()'))


def group(box, id):
    return [p for p in box.items if p.assistant_carcass and str(p.assistant_carcass.group_id)==id]


def verify_inline_cards(page, projects, project_id):
    target, sibling = install_wardrobes(page)
    before = scene(page)
    initial = page.evaluate('() => MF_PLANNER.adapter.projectId')
    assert project_id == initial
    original = group(before, sibling)
    wardrobe_dialog = page.locator('#planner-assistant-dialog')
    page.evaluate("""id => {
        const app=MF_PLANNER;app.adapter.select(id+':left');app.assistant.open('update');
    }""", target)
    wardrobe_dialog.get_by_role('button', name='3. Наполнение', exact=True).click()
    expect(wardrobe_dialog.locator('[data-wardrobe-filling], .ready-entry')).to_have_count(0)
    wardrobe_dialog.get_by_role('button', name='1. Корпус', exact=True).click()
    wardrobe_dialog.get_by_role('button', name='Выбрать готовое наполнение', exact=True).click()
    fillings = wardrobe_dialog.locator('.ready-entry [data-ready-pick]')
    expect(fillings).to_have_count(4)
    assert fillings.locator('img').evaluate_all("""async images => {
        for(const img of images)img.loading='eager';
        await Promise.all(images.map(img=>img.decode()));
        return images.every(img=>img.src.includes('/wardrobe-layout-images/') && img.naturalWidth>0);
    }""")
    fillings.filter(has_text='Шкаф для двоих').click()
    expect(wardrobe_dialog).to_be_hidden()
    after = scene(page)
    item = group(after, target)[0]
    spec = item.assistant_carcass.spec
    assert (spec.width,spec.height,spec.depth) == (1200,2230,580)
    assert spec.sections==3 and len(spec.rods)==3 and spec.drawerBanks
    assert str(item.body_variant_id)==WHITE and group(after, sibling)==original
    assert {str(p.body_variant_id) for p in group(after,target) if p.item_id.endswith((':door-left',':door-right'))}=={OLD_FRONT}
    assert page.evaluate('() => MF_PLANNER.scene.wardrobeMotion.open && MF_PLANNER.scene.wardrobeMotion.door === 1')
    print('Wardrobe preset changed only the selected wardrobe and opened the doors', flush=True)

    dialog = page.get_by_role('dialog', name='Собрать кухню', exact=True)
    for key, front in KITCHENS.items():
        page.locator('#kitchen-row-open').click()
        dialog.get_by_label('Стена для расстановки').select_option('B')
        pictures(dialog.locator('[data-kitchen-recipe]'))
        dialog.locator(f'[data-kitchen-recipe="{key}"]').click()
        expect(dialog).to_be_hidden(timeout=12000)
        data = scene(page)
        assert page.evaluate('() => MF_PLANNER.adapter.projectId') == project_id
        assert group(data, sibling)==original and group(data,target)==group(after,target)
        kitchen=[p for p in data.items if p.assistant_carcass and p.assistant_carcass.spec.kitchenModel]
        assert kitchen and {str(p.assistant_carcass.spec.kitchenMaterials.body) for p in kitchen}=={WHITE}
        assert {str(p.assistant_carcass.spec.kitchenMaterials.front) for p in kitchen}=={front}
        assert page.evaluate('id => MF_PLANNER.adapter.material(id)?.variant_id', front)==front
        assert {str(p.countertopMaterialId) for p in kitchen if p.countertopMaterialId}=={WORKTOP_ID}
        assert {p.rotation for p in kitchen} == ({0,90} if key.startswith('corner') else {90})
        assert any(f.kind=='gas_cooker' for f in data.room.features)==key.endswith('gas')
        if key!='corner-gas':
            page.evaluate('() => MF_PLANNER.history.undo()')
            assert scene(page).items==after.items and scene(page).room==after.room
    page.evaluate('() => MF_PLANNER.bridge.save()')
    assert len(projects.projects)==1
    page.evaluate('id => MF_PLANNER.bridge.open(id)', project_id)
    saved=scene(page)
    assert group(saved,target)[0].assistant_carcass.spec.sections==3 and group(saved,sibling)==original
    assert any(f.kind=='gas_cooker' and f.wall=='a' for f in saved.room.features)
    expect(page.locator('#planner-ready-solutions')).to_be_visible()
    print('Four kitchen cards applied their catalogue materials, respected the wall, and saved in the current project', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--live', action='store_true')
    exercise(parser.parse_args().live, verify_inline_cards)
