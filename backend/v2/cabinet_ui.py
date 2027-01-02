"""Fixed UI assets and compatible presentation aliases, never a mount of public/ or private storage."""
from pathlib import Path
from fastapi import APIRouter,Response
from .localization_assets import add_localization, install_language_assets
from .activity_api import visit_script
from .planner_assets import install_build

CSP="default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"

def router(*,track_usage=False,planner_build=None):
    api=APIRouter();root=Path(__file__).parent/'cabinet_assets'
    install_language_assets(api, root, CSP)
    render = install_build(api, planner_build or root.parent/'planner_build', CSP)
    def page(name, track=True):
        body = render(name, add_localization((root/name).read_text(encoding='utf-8')))
        return Response(visit_script(body, track and track_usage), media_type='text/html',
                        headers={'Content-Security-Policy':CSP})
    @api.get('/account.html')
    @api.get('/login')
    @api.get('/login.html')
    @api.get('/register')
    @api.get('/register.html')
    @api.get('/editor')
    @api.get('/commercial-cut')
    @api.get('/order.html')
    @api.get('/staff')
    @api.get('/admin.html')
    @api.get('/account')
    @api.get('/account/')
    def account(): return page('index.html')
    @api.get('/admin/sheets')
    def sheet_import(): return page('sheet-import.html',track=False)
    @api.get('/constructor.html')
    @api.get('/constructor')
    def constructor(): return page('constructor-next.html')
    # Mounted only by the isolated, identity-checked staging v2 application.
    @api.get('/constructor-next')
    def constructor_next(): return page('constructor-next.html')
    @api.get('/constructor-legacy')
    def constructor_legacy(): return page('constructor.html')
    @api.get('/account/constructor-boot.js')
    def constructor_boot():
        return Response((root/'constructor-boot.js').read_bytes(), media_type='application/javascript',
                        headers={'Content-Security-Policy':CSP})
    @api.get('/account/catalogue-drilling.js')
    def catalogue_drilling():
        from .wardrobe_estimate import data_file

        sources = {key.split(':', 2)[1] for key, rows in data_file('drilling').items()
                   if key.startswith('module:') and rows}
        return Response('window.MF_CATALOGUE_DRILLING='+json.dumps(sorted(sources))+';',
                        media_type='application/javascript', headers={'Content-Security-Policy':CSP})
    planner_files={
        'kitchen-launcher.mjs','wardrobe-panels.mjs','mesh-source.mjs','hardware-fit.mjs','front-alignment.mjs','opening-tour.mjs','opening-audit.mjs',
        'duct-joints.mjs','cabinet-openings.mjs','cabinet-sheet.mjs','drawing-editor.mjs','opening-heights.mjs','kitchen-sheet-ui.mjs',
        'part-size.mjs','production-ui.mjs','production-kitchen.mjs','standards-editor.mjs','workshop-rules.mjs','kitchen-library.mjs','production-product.mjs','production-profile.mjs','production.css','facade-gaps.mjs',
        'personal-hardware.mjs','personal-hardware-ui.mjs','personal-materials-ui.mjs',
        'personal-trial.mjs','personal-overlay.mjs','fitting-installation.mjs',
        'rod-mounts.mjs',
        'joint-path.mjs','joint-opening-ui.mjs',
        'coupe-travel.mjs',
        'quick-intake.mjs','room-survey.mjs','room-niche.mjs','module-installation.mjs','installation-layout.mjs','installation-controls.mjs',
        'room-contour.mjs','room-contour-ui.mjs','room-installation.mjs',
        'room-pipe-cuts.mjs','room-socket-access.mjs','room-surface-details.mjs','room-access.mjs',
        'special-execution-edit.mjs','sink-legrabox.mjs','titan-fitting.mjs','special-finished-units.mjs',
        'edging.mjs','hood-fixings.mjs','hood-case.mjs','hood-route.mjs','hood-project.mjs','hood-ui.mjs','hood-mesh.mjs',
        'ai-kitchen.mjs','ai-kitchen-project.mjs','kitchen-planning.mjs','drawer-board-defaults.mjs','kitchen-row.mjs','kitchen-workshop.mjs','kitchen-drawer-fit.mjs','kitchen-handles.mjs','kitchen-pickers.mjs','kitchen-layouts.mjs','kitchen-machines.mjs','appliance-installation.mjs','kitchen-openings.mjs','kitchen-vitrine-anchors.json','kitchen-execution.mjs','kitchen-baskets.mjs','kitchen-basket-mesh.mjs','wall-dryers.json','wall-dryer.mjs','wall-dryer-mesh.mjs','kitchen-baskets.json','kitchen-basket-meshes.json','lower-dryers.json','lower-dryer-meshes.json',
        'kitchen-switch-ui.mjs','kitchen-switch-model.mjs','kitchen-switch-source.mjs',
        'aventos-module.mjs','kitchen-stretch-ui.mjs','kitchen-stretch-model.mjs','kitchen-axis-controls.mjs',
        'kitchen-corner-pair.mjs','kitchen-apertures.mjs','kitchen-samples.mjs','kitchen-sample-ui.mjs',
        'wingline-ui.mjs','wingline-l.mjs','wingline.css',
        'project-hardware.mjs','hk-top.mjs','hf-top.mjs','hf-top.json','aventos-compact.mjs','aventos-compact.json','drawer-kit-photos/aventos-hk-s.jpg','drawer-kit-photos/aventos-hk-xs.jpg','drawer-kit-photos/aventos-hki.jpg','aventos-single.mjs','aventos-single.json','drawer-kit-photos/aventos-hs-top.jpg','drawer-kit-photos/aventos-hl-top.jpg','drawer-kit-photos/aventos-hf-top.jpg','hk-top.json','drawer-kit-photos/aventos-hk-top.jpg','project-hardware-ui.mjs','project-hardware.css','mf-workshop.css','mf-fold-ui.mjs','mf-fold-kit.mjs','mf-fold.mjs','mf-fold-motion.mjs','mf-supplier.mjs','mf-directory-ui.mjs',
        'kitchen-option-images/basket-114062.webp','kitchen-option-images/basket-114063.webp','kitchen-option-images/basket-115610.webp','kitchen-option-images/basket-115611.webp','kitchen-filling-geometry.mjs','kitchen-filling-ui.mjs','ai-kitchen-ui.mjs','ai-kitchen.css',
        'constructor-access.js','client-workspace.css','b3d-ui.mjs','b3d-ui.css',
        'birki.mjs','birki-view.mjs','birki-model.mjs','birki-data.mjs','birki-guide.mjs','birki-mounts.mjs','birki-bench.mjs','birki.css',
        'birki-field.mjs','birki-log.mjs',
        'wall-special-variants.js','wall-special-variants.json','wall-special-model.js','wall-special-ui.js','corner-layout.mjs',
        'open-tall-variants.js','open-tall-variants.json','open-tall-model.js','open-tall-ui.js',
        'cargo-variants.js','cargo-variants.json','cargo-model.js','cargo-ui.js',
        'pullout-dryer-variants.js','pullout-dryer-variants.json','pullout-dryer-model.js','pullout-dryer-ui.js',
        'wardrobe-cap-link.mjs','wardrobe-row-cap-ui.mjs',
        'worktop-fixtures.mjs','worktop-fixture-mesh.mjs','worktop-fixture-ui.mjs','worktop-fixtures.css',
        'material-appearance-ui.mjs','material-appearance.css','kitchen-trims.mjs','kitchen-trim-ui.mjs','kitchen-top-trims.mjs','sheet-import.mjs','sheet-import.css','modus-opening.mjs','modus-opening-ui.mjs','kitchen-installed.mjs','kitchen-installed-ui.mjs','kitchen-upper-kb.mjs','kitchen-upper-kb-ui.mjs','kitchen-stock-mezzanine.mjs','kitchen-loft.mjs','kitchen-row-adjustment.mjs',
        'sekura.mjs','sekura-mesh.mjs','wardrobe-feet.mjs','wardrobe-floor-ui.mjs','plinth-options.mjs','wardrobe-plinth-runs.mjs','wardrobe-back.mjs','wardrobe-shelf-alignment.mjs','wardrobe-row-fronts.mjs','wardrobe-row.mjs','wardrobe-row-ui.mjs','wardrobe-row-toe-ui.mjs','wardrobe-plinth-link.mjs','furniture-placement.mjs','furniture-placement-ui.mjs','furniture-placement-view.mjs','decor-feet.mjs','decor-feet.json','decor-centres.json','decor-meshes.json','plinth-feet.json','plinth-foot-meshes.json','mysti-mesh.mjs','blank-hook.mjs','akkord-mesh.mjs','blanks-model.mjs','blanks-ui.mjs','blanks-native.mjs','blank-bindings.mjs','carcass-model.mjs','carcass-ui.mjs','blank-sources.json','blanks.css',
        'cabinet-actions.mjs','cabinet-controls.mjs','wardrobe-common-cover.mjs','wardrobe-lighting.mjs','wardrobe-lighting-ui.mjs','vitrine-lighting.json','panel-machining.mjs','panel-machining-ui.mjs','panel-machining-mesh.mjs','panel-openings.mjs','panel-openings-ui.mjs','wardrobe-drawing.mjs','wardrobe-motion.mjs','wardrobe-clearance.mjs','wardrobe-preview.mjs','assistant-model.mjs','assistant-ui.mjs','assistant.css','wardrobe-fronts.mjs','wardrobe-hinges.mjs','blum-angled.mjs','blum-angled-ui.mjs','blum-angled.css','blum-angled.json','prime-hinge-mesh.json','wardrobe-questionnaire.mjs','wardrobe-surround.mjs','wardrobe-trim-layout.mjs','wardrobe-surround-ui.mjs','wardrobe-surround-drawing.mjs','wardrobe-trim-native.mjs','wardrobe-trim-joint.json','wardrobe-niches.mjs','wardrobe-layout.mjs','wardrobe-cells.mjs','wardrobe-cells-ui.mjs','wardrobe-zones-ui.mjs','shelf-levels.mjs','aks-wardrobe.json','wardrobe-prime.json','prime-drawer-joinery.json','prime-drawer-mesh.json','wardrobe-aks-native.mjs','wardrobe-return-joints.mjs','wardrobe-drawers.mjs','wardrobe-interior-ui.mjs','shelf-choices.mjs','shelf-donors.mjs','shelf-questionnaire.mjs','carcass-joints.mjs',
        'showroom.css','finish-catalogue.mjs','execution-artwork.mjs','execution-image-index.mjs','hardware-photos.mjs','execution-ui.mjs','execution-options.mjs','execution-previews.mjs','execution-cards.css','choice-card-ui.js','catalogue-artwork.js','surface-cards.css','appliance-assets.mjs','appliance-finish.mjs','shaft-editor.mjs','room-equipment.mjs','room-equipment-mesh.mjs','equipment-controls.mjs','equipment-placement.mjs','window-preview.svg','socket-editor.mjs','socket-asset.mjs','socket-native.mjs',
        'room-assets/socket-tripo.json','room-assets/socket-tripo.bin','room-assets/socket-tripo-color.webp','room-assets/socket-tripo-rm.webp','room-assets/socket-tripo-normal.webp','room-assets/socket-tripo-preview.webp',
        'wardrobe-partition.mjs','wardrobe-post-height.mjs','wardrobe-partition-ui.mjs','wardrobe-sheet-ui.mjs','wardrobe-sheet-keys.mjs','wardrobe-sheet-mouse.mjs','wardrobe-sheet-width.mjs','wardrobe-sheet-model.mjs','wardrobe-sheet-selection.mjs','wardrobe-drawer-return.mjs','wardrobe-drawer-positions.mjs','wardrobe-sheet-art.mjs','wardrobe-commands.mjs','wardrobe-drawing-layers.mjs','panel-line-editor.mjs',
        'drawing-precision.mjs','wardrobe-move-guides.mjs','wardrobe-custom-commands.mjs','wardrobe-panel-move.mjs',
        'part-register.mjs','part-register-ui.mjs','part-pricing-ui.mjs','room-mounts.mjs','assembly-distribution.mjs',
        'register-bore-export.mjs','register-bore-export.css',
        'pullout-view.mjs','swing-view.mjs',
        'panel-tapes.mjs','panel-tapes-ui.mjs','panel-material-scope.mjs',
        'part-grain.mjs','part-grain-ui.mjs',
        'history-ui.mjs','history-archive.mjs','wardrobe-custom-panel.mjs','cabinet-workspace.mjs','cabinet-inspection.mjs',
        'wardrobe-bank-move.mjs','wardrobe-bank-drag.mjs',
        'exchange.mjs','exchange-parts.mjs','exchange-return.mjs','import-review.mjs','bazis-return.js',
        'sloped-panels.mjs',
        'lift-path.mjs',
        'favourites.mjs',
        'wardrobe-light-crossings.mjs',
        'wardrobe-lock-choice.mjs',
        'accessory-variants.js','accessory-variants.json','accessories.js','accessory-ui.mjs','accessories.css',
        'module-card-images/modern-upper1.webp','module-card-images/modern-upper2.webp','module-card-images/modern-gaslift.webp','module-card-images/modern-fridge.webp',
        'modern-cabinet-variants.js','modern-cabinet-variants.json','modern-cabinets.js','wall-dryer-fit.js',
        'upper-variants.js','upper-variants.json','upper-model.js','upper-ui.js','upper.css',
        'gola-variants.js','gola-variants.json','gola-model.js','gola-ui.js','gola.css','drawer-variants.js','drawer-variants.json','drawer-model.js','drawer-ui.js','drawer.css','bazis-drawers-import.js',
        'dimensions.mjs','dimension-geometry.mjs','room-dimensions.mjs','dimensions.css','module-view.mjs','door-swing.mjs',
        'project-autosave.mjs','project-cover.mjs','project-safety.mjs','project-checks.mjs','project-safety.css',
        'project-desk.mjs','project-comparison.mjs',
        'automatic-finishes.mjs','wall-finishes.mjs','wall-finish-mesh.mjs','wall-finish-ui.mjs','wall-finishes.css','wall-panel-sources.json',
        'presentation.mjs','presentation-capture.mjs','presentation-ui.mjs','presentation-strips.mjs','presentation.css','kitchen-album-ui.mjs','album-geometry.mjs',
        'countertop-variants.js','countertop-variants.json','countertops.js','countertop-ui.mjs','countertop.css',
        'vitrine-model.js','vitrine-ui.js','vitrine.css','appliance-tall-ui.js','appliance-tall.css','production-notes.js','production-notes.css','entry.mjs','bridge.js','fallback.mjs','canvas-renderer.mjs','canvas-materials.mjs','canvas-shadows.mjs','furniture-core.js','furniture-core.mjs','corner-variants.js','tall-variants.js',
        'air-plan.mjs','air-sections.mjs','studio-environment.mjs','studio-render.mjs','state-adapter.mjs','history.mjs','scene.mjs','client-camera.mjs','module-mesh.mjs','modus-ms161.mjs','modus-partition.mjs','partition-native.mjs','pa02-plan.mjs','pa02-fill.mjs','pa02-fill-ui.mjs','pa02-fill-mesh.mjs','pa02-mesh.mjs','pa02-ui.mjs','partition-ui.mjs','partition-mesh.mjs','partition-sections.mjs','modus-mesh.mjs','modus-ui.mjs','modus.css','vitrine-visuals.mjs','countertop-visuals.mjs','placement.mjs','mobility.mjs','mobility-ui.mjs',
        'modus-profiles.mjs','modus-pins.mjs','modus-sections.mjs',
        'modus-factory.json','modus-factory.mjs','modus-templates.mjs','modus-divider-editor.mjs','modus-standards.mjs','modus-check.mjs',
        'modus-load.mjs','modus-details.mjs','modus-paper.mjs','modus-production.mjs','modus-stock.mjs',
        'case-fasteners.mjs','case-settings.mjs','case-controls.mjs','article-picker.mjs','modus-pulls.json','pull-catalogue.mjs','handle-groups.mjs','modus-kitchen.json','modus-kitchen.css','modus-kitchen.mjs','modus-kitchen-ui.mjs',
        'modus-options.json','modus-options.mjs','modus-frames.json','modus-frame.mjs','modus-handle.mjs','modus-frame-mesh.mjs','modus-frame-sections.mjs','modus-frame-ui.mjs','modus-workshop.mjs','modus-swing.mjs',
        'interaction.mjs','material-visuals.mjs','room-state.mjs','room-daylight.mjs','room-interiors.mjs','room-pricing-ui.mjs','wardrobe-estimate-ui.mjs','wardrobe-estimate.css','room-plan.mjs','room-setup.mjs','room-mesh.mjs','room-setup.css','pricing.mjs','workspace.mjs','workspace.css','planner.css','vendor/three.module.js','vendor/three.core.min.js',
        'vendor/OrbitControls.js','vendor/THREE-LICENSE.txt','vendor/manifest.json',
    }
    planner_files.update({'room-surfaces.mjs','render-rooms.mjs','render-room-picker.mjs','render-framing.mjs','vendor/room-loaders.mjs',
        'render-rooms/catalogue.mjs','render-rooms/city.exr','render-rooms/forest.exr','render-rooms/skies.txt',
        'render-rooms/kitchen.glb','render-rooms/wardrobe.glb','render-rooms/file-studio.mjs','render-rooms/file-studio.css'})
    planner_files.update(f'render-rooms/{n:02d}.{ext}' for n in range(1,16) for ext in ('glb','webp'))
    planner_files.update({'room-styles.mjs','room-style-view.mjs'})
    planner_files.update(f'render-rooms/style-{style}.webp' for style in
                         ('modern','japandi','loft','lux','scandi','classic','minimal'))
    planner_files.update({'coupe-access.mjs','coupe-options.mjs','coupe-ui.mjs','coupe-preview.mjs','cabinet-preview.mjs','preview-stage.mjs'})
    planner_files.update({'interior-catalog.mjs','interior-pack.mjs','interior-studio.mjs','interior-studio.css'})
    planner_files.update({'interior-scene.mjs','interior-layout.mjs','interior-survey.mjs','mf-interior-45.bin'})
    planner_files.update({'interior-gallery.mjs','interior-gallery.css','interior-models.mjs'})
    @api.get('/interior-models')
    def interior_collection():
        return Response((root/'planner/interior-gallery.html').read_bytes(),media_type='text/html',headers={'Content-Security-Policy':CSP})
    @api.get('/interior-studio')
    def interior_model_studio():
        local_images=CSP.replace("img-src 'self'", "img-src 'self' blob:").replace("connect-src 'self'", "connect-src 'self' blob:")
        return Response((root/'planner/interior-studio.html').read_bytes(),media_type='text/html',headers={'Content-Security-Policy':local_images})
    @api.get('/render-rooms')
    def file_render_studio():
        # Local GLB imports may contain embedded textures, resolved in the browser.
        local_images=CSP.replace("img-src 'self'", "img-src 'self' blob: data:").replace("connect-src 'self'", "connect-src 'self' blob: data:")
        return Response((root/'planner/render-rooms/file-studio.html').read_bytes(),media_type='text/html',headers={'Content-Security-Policy':local_images})
    from .assistant_model import ASSETS
    import json
    planner_files.update({'blum-fittings-1-meshes.json',
                          'blum-fittings-2-meshes.json',
                          'blum-fittings-3-meshes.json',
                          'blum-fittings-4-meshes.json',
                          'blum-fittings-5-meshes.json',
                          'blum-fittings-6-meshes.json',
                          'blum-fittings-7-meshes.json',
                          'blum-fittings-8-meshes.json',
                          'blum-fittings-9-meshes.json',
                          'blum-fittings-10-meshes.json', 'blum-fittings-11-meshes.json', 'blum-fittings-12-meshes.json'})
    planner_files.update(['blum-case.mjs', 'blum-case-mesh.mjs', 'blum-case-index.json', 'blum-case-0-meshes.json', 'blum-case-1-meshes.json', 'blum-case-2-meshes.json', 'blum-case-3-meshes.json'])
    planner_files.update({'blum-blind-1-meshes.json',
                          'blum-blind-2-meshes.json',
                          'blum-blind-3-meshes.json',
                          'blum-blind-4-meshes.json',
                          'blum-blind-5-meshes.json', 'blum-blind-6-meshes.json'})
    planner_files.update({'wardrobe-z1-data.json','wardrobe-z1-meshes.json','blum-applications.json',
                          'blum-application-meshes.json','hardware-readiness.mjs','panel-opening-hardware.mjs','panel-opening-checks.mjs','panel-opening-export.mjs','wardrobe-row-stock.mjs'})
    planner_files.update(v['photo'] for v in json.loads((ASSETS.parent.parent/'estimate_data/hardware.json').read_text()).values()
                         if v.get('photo','').startswith('hardware-photos/') and (ASSETS/v['photo']).is_file())
    blum_catalogue = json.loads((ASSETS/'wardrobe-z1-data.json').read_text())
    for family in ('hinges', 'boardHinges', 'plates'):
        planner_files.update(part['photo'].removeprefix('/account/planner/') for part in blum_catalogue[family])
    planner_files.update({'kitchen-corner-hinges.json','kitchen-corner-hinge-meshes.json','kitchen-option-images/ai-corner-joint-edge.webp','kitchen-option-images/ai-corner-joint-applied.webp'})
    for p in json.loads((ASSETS/'kitchen-corner-hinges.json').read_text()):
        planner_files.add('shelf-images/'+p['article']+'.webp')
        if plate:=p.get('blindPlate'):
            planner_files.add('shelf-images/'+plate['article']+'.webp')
    planner_files.update({'wardrobe-prime-hinges.json','wardrobe-prime-meshes.json','wardrobe-push-open.json','wardrobe-hinge-layout.mjs','wardrobe-hinge-fit.mjs','wardrobe-hinge-mesh.mjs','wardrobe-hinge-ui.mjs'})
    planner_files.update({'wardrobe-aks-push.json','aks-push-meshes.json','wardrobe-push-layout.mjs','wardrobe-push-ui.mjs','wardrobe-push-product-ui.mjs'})
    planner_files.update('shelf-images/'+sku+'.webp' for sku in json.loads((ASSETS/'wardrobe-aks-push.json').read_text()))
    planner_files.update(p['photo'] for p in json.loads((ASSETS/'wardrobe-push-open.json').read_text())['products'].values())
    planner_files.update('shelf-images/'+p['article']+'.webp' for p in json.loads((ASSETS/'wardrobe-prime-hinges.json').read_text()))
    planner_files.update({'wardrobe-light-kit.json', 'wardrobe-light-kit-ui.mjs','wardrobe-lira-1708.json','wardrobe-lira-native.mjs'})
    planner_files.update('light-kit-photos/'+sku+'.webp' for sku in ('118634','81771','108206','78192','78319','90607','125300','124677'))
    planner_files.update({'wardrobe-door-layout.mjs','wardrobe-facade-profiles.mjs','wardrobe-gola-shelves.mjs','wardrobe-edge-pulls.mjs','wardrobe-blocks.mjs','wardrobe-door-hardware.mjs','wardrobe-door-ui.mjs','wardrobe-front-edit.mjs','wardrobe-door-mesh.mjs','wardrobe-handle-catalogue.json','wardrobe-handle-meshes.json','door-photos/sources.json'})
    planner_files.update({'modus-replace.mjs', 'modus-runs.mjs', 'modus-install.mjs', 'modus-install-ui.mjs', 'modus-profile-art.mjs', 'modus-section-picker.mjs', 'modus-section-picker.css', 'modus-photos/sources.json'})
    profiles = json.loads((ASSETS / 'modus-photos/sources.json').read_text(encoding='utf-8'))
    planner_files.update('modus-photos/' + image['file'] for image in profiles.values())
    door_photos = json.loads((ASSETS/'door-photos/sources.json').read_text())
    for photo in door_photos.values():
        planner_files.update('door-photos/' + photo[key] for key in ('file', 'installation_file', 'section_file') if key in photo)
    planner_files.update({'wardrobe-fittings.mjs','wardrobe-fitting-ui.mjs','wardrobe-fitting-mesh.mjs','wardrobe-fittings.json','wardrobe-fitting-meshes.json'})
    planner_files.update({'wardrobe-fitting-motion.mjs','wardrobe-fitting-drag.mjs','wardrobe-hardware-bays.mjs'})
    planner_files.update({'kitchen-magic-corner.mjs','kitchen-magic-corners.json','kitchen-magic-meshes.json',
                          'shelf-images/114073.webp','shelf-images/112515.webp'})
    planner_files.add('kitchen-pullouts.json')
    planner_files.update(p['photo'] for p in json.loads((ASSETS/'kitchen-pullouts.json').read_text(encoding='utf-8')).values())
    planner_files.add('drawer-guides.mjs')
    planner_files.update({'kitchen-loft-hardware.mjs','kitchen-loft-hardware.json','kitchen-loft-mesh.mjs','upper-placement-drawing.mjs','opening-envelope.mjs','vento-preview.mjs'})
    planner_files.update({'voice-kitchen-intent.mjs','voice-kitchen-project.mjs','voice-kitchen-ui.mjs','voice-kitchen.css'})
    planner_files.update({'estimate-sheets.mjs'})
    planner_files.update({'estimate-decisions.mjs','project-proposal.mjs','estimate-assist-ui.mjs','estimate-details.mjs',
                          'technology-preview.mjs','planner-assist.css'})
    fitting_cards=json.loads((ASSETS/'wardrobe-fittings.json').read_text()).values()
    planner_files.update('wardrobe-fitting-photos/'+part['photo']+'.webp' for p in fitting_cards for part in (p,*p.get('components',[])) if 'photo' in part)
    planner_files.update({'wardrobe-ready-layouts.mjs', 'wardrobe-ready-ui.mjs', 'dresser-layout.mjs', 'dresser-ui.mjs', 'questionnaire-showroom.mjs',
                          'desk-layout.mjs', 'furniture-picker.mjs','penal-fronts.mjs','workshop-drawer-kits.mjs','workshop-drawer-kits.json','hettich-drawers.mjs','hettich-drawers.json','blum-movento.json','blum-boxes.json','blum-boxes.mjs','drawer-kit-photos/blum-tandembox.jpg','drawer-kit-photos/blum-legrabox.jpg','drawer-kit-photos/blum-metabox.jpg','drawer-kit-photos/blum-movento.jpg','drawer-kit-photos/blum-tandem.jpg',
                          'sink-drawer.mjs','sink-drawer-native.mjs','sink-drawer-kits.json','sink-tandembox.json','sink-drawer-geometry.json',
                          'drawer-system-cards.mjs','photo-draft.mjs','photo-wardrobe.mjs','photo-layouts.mjs','photo-assembly.mjs','photo-dimensions.mjs','tall-cargo-kits.json','tall-cargo.mjs'})
    planner_files.update(p['photo'] for p in json.loads((ASSETS/'tall-cargo-kits.json').read_text()).values())
    planner_files.update('drawer-kit-photos/'+name for name in ('hinge-9090260.jpg', 'hinge-9090261.jpg', 'hinge-bn0.jpg', 'hinge-2510_0.jpg', 'hinge-ZM-DCHC09-3DBEO.jpg', 'hinge-9071205.jpg', 'hinge-H306A02.jpg', 'hinge-ZM-HCSL09-3DBEO.png', 'hinge-F028138366.jpg', 'grace-YA.jpg', 'grace-KB.jpg', 'grace-YQ.jpg'))
    planner_files.update('drawer-kit-photos/'+name for name in ('ht-av-8.png','ht-av-12.png','ht-av-14.png','ht-av-18.png','ht-av-22.png','ht-av-24.png','ht-av-32.png','ht-av-38.png','ht-actro.png','ht-quadro.png','av-101.svg','av-139.svg','av-187.svg','av-251.svg','cup-42.svg','cup-45.svg','cup-48.svg','cup-52.svg','grace-screw.svg','grace-pin.svg','aq.webp','slimbox.webp','legrabox-m.jpeg','legrabox-c.jpeg','legrabox-f.jpeg','legrabox-inner-m.jpeg','legrabox-inner-c.jpeg'))
    planner_files.update({'ready-solutions.mjs', 'ready-solutions-ui.mjs', 'ready-solutions.css', 'ready-kitchens.mjs', 'special-executions.mjs',
                          'kitchen-row-space.mjs', 'quick-estimate.mjs', 'project-sales-ui.mjs', 'project-sales.css', 'pricing-currency.mjs'})
    planner_files.update(f'layout-card-images/{photo.name}' for photo in (root/'planner'/'layout-card-images').glob('*.webp'))
    planner_files.update(f'ready-solution-images/{photo.name}' for photo in (root/'planner'/'ready-solution-images').glob('*.webp'))
    planner_files.update('wardrobe-layout-images/'+name+'.webp' for name in ('hall','couple','business','utility','daily','deep'))
    for folder in ('module-card-images', 'wardrobe-layout-images'):
        planner_files.update(f'{folder}/{photo.name}' for photo in (root/'planner'/folder).glob('studio-*.webp'))
    planner_files.update('wardrobe-layout-images/section-'+name+'.webp' for name in
                         ('long','shirts','niche-shirts','shallow','shoes','business','lift','tall','ironing','shelves'))
    planner_files.update(f'wardrobe-layout-images/dresser-{name}{mount}-{pose}.webp' for name in ('classic','side','media')
                         for mount in ('','-wall') for pose in ('open','closed'))
    planner_files.update({'wardrobe-section-presets.mjs','wardrobe-rods.mjs','wardrobe-rods-ui.mjs','wardrobe-rod-mesh.mjs',
                          'wardrobe-rods.json','wardrobe-rod-meshes.json','rod-photos/sources.json'})
    planner_files.update('rod-photos/'+sku+'.webp' for sku in json.loads((ASSETS/'wardrobe-rods.json').read_text()))
    planner_files.update('shelf-images/'+row['article']+'.webp' for row in json.loads((ASSETS/'decor-feet.json').read_text()))
    planner_files.update('shelf-images/'+sku+'.webp' for sku in ('112602','68416','ZM-HCKT90-3DBEO-S','70T950A.TLMB-V50-NI','122847','122848','122849'))
    planner_files.update('shelf-images/'+sku+'.webp' for sku in ['112595','86505', '86502', '88213', '89160', '29669', '78517', '69055', '112374', '107270', '88214', '57949', '11100', '86503','118779','cam','confirmat','dowel','103814', '103816', '103817', '103818', '103819', '103820', '13110', '134286', '134762', '134763', '38334', '39543', '39544', '39653', '48846', '48848', '48862', '60714', '64145', '64149', '70245', '80054', '80936', '95388'])
    from .three_d_room import FridgeKind
    planner_files.update('appliance-assets/'+kind+'-tripo'+suffix
                         for kind in ('oven','microwave','sink','faucet','hood','gas_cooker','radiator','gas_boiler','water_heater','window',*FridgeKind.__args__)
                         for suffix in ('.json','.bin','-color.webp','-rm.webp','-normal.webp','-preview.webp'))
    planner_files.update({'refrigerators.mjs','kitchen-joint.mjs','drying-rack-sources.json'})
    import json
    planner_files.update({'cabinet-hangers.mjs','cabinet-hanger-ui.mjs','cabinet-hanger-mesh.mjs',
                          'cabinet-hangers.json','cabinet-hanger-geometry.json'})
    for kit in json.loads((root/'planner'/'cabinet-hangers.json').read_text(encoding='utf-8')).values():
        if kit.get('photo'):
            planner_files.add(kit['photo'])
    for rack in json.loads((root/'planner'/'drying-rack-sources.json').read_text(encoding='utf-8')).values():
        if rack.get('photo'):
            planner_files.add(rack['photo'])
    planner_files.update('hardware-photos/'+name for name in (
        'MF131_173H7130_NI_5442e112ec.png',
        'MF131_173H7130_ONS_dc269a42cc.png',
        'MF131_173L6130_NI_9720c18689.png',
        'MF131_173L8100_NI_e525b7dd2d.png',
        'MF131_173L8130_NI_6533de82d3.png',
        'MF131_174E6100.01DUEPL_NI_85e8f8df62.png',
        'MF131_174E6130.01DUEPL_NI_b154f41712.png',
        'MF131_175H3130_NI_1d318d0bd7.png',
        'MF131_175H3130_ONS_00fe18c45b.png',
        'MF131_175H4130_NI_f7981d752b.png',
        'MF131_175H9160_NI_7533aee49c.png',
        'MF131_175H9190_NI_1a3b0436a1.png',
        'MF131_193L6100_NI_037e4c42e7.png',
        'MF131_193L8100_NI_cfb1c3e776.png',
        'MF131_194K6100E_NI_1354f1644d.png',
        'MF131_70M2550.TLMB_NI_6b1e35f24b.png',
        'MF131_70M2650.TLMB_NI_19ece99b5a.png',
        'MF131_70M2750.TLMB_NI_4daf4ecad3.png',
        'MF131_70T3590.TLMB_NI_3cadd51f68.png',
        'MF131_70T7550.TLMB_NI_e46bd86a0a.png',
        'MF131_70T7550.TLMB_ONS_bf15f6b1e6.png',
        'MF131_70T7650.TLMB_NI_610639cb8d.png',
        'MF131_70T9550.TLMB_NI_fc7dd07ad9.png',
        'MF131_70T9550.TLMB_ONS_b08a7cce8b.png',
        'MF131_70T9750.TLMB_NI_f9542de17d.png',
        'MF131_71B7550_ONS_48321032ed.png',
        'MF131_71B7590_NI_1b60e8ff3b.png',
        'MF131_71B7650_NI_01a347f18a.png',
        'MF131_71B7690_ONS_61aace735f.png',
        'MF131_71B9550_NI_cbf8e8471f.png',
        'MF131_71B9650_NI_053a98fd63.png',
        'MF131_71B9750_NI_5c0d033928.png',
        'MF131_71M2550_NI_ea1bb700f0.png',
        'MF131_71M2650_NI_637bf303d5.png',
        'MF131_71M2750_NI_c2fef7098b.png',
        'MF131_71T0650_NI_2800aca89a.png',
        'MF131_71T0750_NI_6f5e62df1e.png',
        'MF131_71T7540N01MB_ONS_64ba3bba04.png',
        'MF131_71T7550_NI_d906ae18e8.png',
        'MF131_71T7650_NI_5838be2a40.png',
        'MF131_71T9550_NI_5a9792c937.png',
        'MF131_75B1650_NI_f9d48112d2.png',
        'MF131_75B1750_NI_b4d1509f0d.png',
        'MF131_75T1550_NI_404fa0c5f9.png',
        'MF131_75T1650_NI_ca410e7958.png',
        'MF131_75T1750_NI_2744b57d84.png',
        'MF131_91K9550_NI_e91a34c33d.png',
        'MF131_91M2550_NI_65bf06ce32.png',
        'MF131_91M2650_NI_d939708236.png',
        'MF131_91M2750_NI_f17673429d.png',
        'MF132_199.8130.png',
        'MF132_70T453T.TLMB_cfde487468.png',
        'MF132_71B3580_00d92f2d5c.png',
        'MF138_79B3451_48f9feb597.png',
        'MF138_79B9454_d77aefe498.png',
        'MF138_79B9458_5be28f74f4.png',
        'MF138_79B9555_277d0c81c5.png',
        'MF138_79B9458_b993414d4e.png',
        'MF138_79B3453_f28ff37d48.png',
        'MF138_79B9556_87a48e3532.png',
        'MF138_79B9454_55b5928d9d.png',
        'MF138_79B9555_09f9cd2f9c.png',
        'MF138_79B9555_c62ee53e88.png',
        'MF138_79B9556_9d5b7bb953.png',
        'MF138_79B9556_d21eb45b9b.png',
        'MF138_79B9458_31c22ba276.png',
        'MF138_79B3558_0eb55c07de.png',
        'MF138_79B3558_236b19f6bd.png',
        'MF138_79B3453_d8c8090f2a.png',
        'MF138_79B9555_22d0d59852.png',
        'MF138_79B9556_51cb7e9668.png',
        'MF138_79B9658_f9bae639a3.png',
        'MF138_79B9658_7be049238c.png',
        'MF138_79B3450_f8876adf4d.png',
        'MF138_79B3450_58f663deb3.png',
        'MF138_79B3450_8f420e6bb8.png',
        'MF138_79B3451_4851afc01c.png',
        'MF138_79B3451_11769d1e7b.png',
        'MF138_79B3453_e6ec599d2d.png',
        'MF138_79B3453_8ff2d5905b.png',
        'MF138_79B9454_17cd0f63e2.png',
        'MF138_79B9454_9c460ba24f.png',
        'MF138_79B9456_ade276325d.png',
        'MF138_79B9456_336fd2769d.png',
        'MF138_79B9456_96b9d01714.png',
        'MF138_79B9458_f696ee0119.png',
        'MF138_79B9555_24f5d411a0.png',
        'MF138_79B9556_4634db4e65.png',
        'MF138_79B9556_19a23a11d4.png',
        'MF138_79B9658_615dd69dcd.png',
        'MF138_79B9658_55ef69fc64.png',
        'MF138_79B9458_86d9f540e1.png',
        'MF140_79B3451_9ae28befdd.png',
        'MF140_79B3453_72f572b437.png',
        'MF140_79B9458_e246d7bc6d.png',
        'MF140_79B9555_1bbe094377.png',
        'MF140_79B9555_f8077ecb8a.png',
        'MF140_79B9556_1f22af8c0b.png',
        'MF140_79B9556_2d3108d539.png',
        'MF140_79B9556_88c6dc98d5.png',
        'MF140_79B9658_4bcab2aff0.png',
        'MF140_79B9658_98e8bf7485.png',
        'MF139_79A4108.T_346800d103.png',
        'MF139_71B4500C_0b2a13b43c.png',
        'MF139_71B9550_17c48096d9.png',
        'MF139_71T0550_c19a173627.png',
        'MF139_71B4500C_c6a9f729e9.png',
        'MF139_75T4200_fd8be7c759.png',
        'MF139_71B9650_e58084da06.png',
        'MF139_71B9750_2d188d0984.png',
        'MF139_71B9550_001a98ca35.png',
        'MF139_71B9650_f392acebb7.png',
        'MF139_75T4100_970662dd04.png',
        'MF139_75T4100_6aac9dbc3e.png',
        'MF139_79A4108.T_96c55f7513.png',
        'MF139_75T4300_f7ae18cba8.png',
        'MF139_79A4108.T_ce91f2bce0.png',
        'MF139_79A4108.T_84bc470a23.png',
        'MF139_79A4108.T_bd2d4f3da1.png',
        'MF139_71T0550_5246fd7d09.png',
        'MF139_71T0650_2cf1cb19da.png',
        'MF139_71T0650_c55bf29657.png',
        'MF139_71T0650_0f8a163841.png',
        'MF139_71T0750_f919675255.png',
        'MF139_71B4500C_98d55fdaaa.png',
        'MF139_71B4500C_ad6742d553.png',
        'MF139_71B4500C_0a8d6e301e.png',
        'MF139_71B4500C_dcd87e1793.png',
        'MF139_71B4500C_944fea1e79.png',
        'MF139_71B4500C_1999d88a8a.png',
        'MF137_79B9454_00b70946f1.png',
        'MF137_79B9454_3dd0f58ee3.png',
        'MF137_79B9555_4f3c2ce807.png',
        'MF137_79B9556_3824190a0a.png',
        'MF137_79B9556_5ae3ea4d55.png',
        'MF137_79B3558_f6c4875ef9.png',
        'MF137_79B3453_0a7e9683f0.png',
        'MF136_175M4C20N_88dcdc4fa7.png',
        'MF136_175M4C20_252ea8fa78.png',
        'MF135_175L6000.21MPL_511c5009fc.png',
        'MF135_175L6030.21MPL_5705515506.png',
        'MF135_79B9950_e5134e1cfa.png',
        'MF135_75T4100_5a3427852a.png',
        'MF135_75T4200_ed2b4f98e7.png',
        'MF135_75T4300_fe2b460d30.png',
        'MF132_71B453T-ONS_e618585229.png',
        'MF132_71T7500N-ONS_162e266047.png',
        'MF132_78T9550.TLMB_da18b7fdc4.png',
        'MF132_79B9550-ONS_1002948a47.png',
        'MF132_79B9590_d53f16fc31.png',
        'MF132_79T9550_0b76ced5b7.png',
        'MF132_99B9550_5124b4911a.png',
        'MF132_99M9550_2898e8400e.png',
        'MF128_174H7100E_NI_3fcc9f32b1.png',
        'MF128_174H7100E_ONS_631ae0a56f.png',
        'MF128_177H3100E_NI_f4ad496e60.png',
        'MF128_71B3590_NI_ee9b4ad3e4.png',
        'MF128_71B3690_NI_5d119f256f.png',
        'MF128_71B3790_NI_a006c15d23.png',
        '38402.webp', '114064.webp', '113647.webp', '113663.webp',
        '115622.webp',
        '114066.webp',
        '36028.webp',
        '112512.webp',
        '112521.webp',
        '36029.webp',
        '105174.webp',
        '105175.webp',
        '90619.webp',
        '95550.webp',
        '90620.webp',
        '114797.webp',
        '112519.webp',
        '112513.webp',
        '112522.webp',
        '72261.webp',
        '117352.webp',
        '12-0068.webp',
        '15-0341.webp',
        '89609.webp',
        '113285.webp',
        '95551.webp',
        '113272.webp',
    ))
    planner_files.update('execution-card-images/'+name for name in (
        'open-tall-lira-left.webp',
        'open-tall-lira-right.webp',
        'open-tall-lira-both.webp',
        'base-base-execution-gola.webp',
        'base-base-execution-standard.webp',
        'base-base-purpose-shelf.webp',
        'base-base-purpose-sink.webp',
        'base-base-side-left.webp',
        'base-base-side-right.webp',
        'base-double-base-execution-gola.webp',
        'base-double-base-execution-standard.webp',
        'base-double-base-purpose-shelf.webp',
        'cargo-cargo-brand-focus.webp',
        'cargo-cargo-brand-icon.webp',
        'cargo-cargo-brand-norwing.webp',
        'cargo-cargo-execution-gola.webp',
        'cargo-cargo-execution-standard.webp',
        'corner-corner-door_count-1.webp',
        'corner-corner-door_count-2.webp',
        'corner-corner-purpose-shelf.webp',
        'corner-corner-purpose-sink.webp',
        'corner-corner-side-left.webp',
        'corner-corner-side-right.webp',
        'corner-generic-handles-handleless.webp',
        'corner-generic-handles-handles.webp',
        'dishwasher-dishwasher-execution-gola.webp',
        'dishwasher-dishwasher-execution-standard.webp',
        'drawer-drawer-execution-gola.webp',
        'drawer-drawer-execution-standard.webp',
        'drawer-drawer-layout-inner.webp',
        'drawer-drawer-layout-three.webp',
        'drawer-drawer-layout-two.webp',
        'drawer-drawer-opening-push.webp',
        'drawer-drawer-opening-soft.webp',
        'drawer-drawer-system-aq.webp',
        'drawer-drawer-system-ball.webp',
        'drawer-drawer-system-slimbox.webp',
        'dryer-dryer-dryer_brand-flat_line.webp',
        'dryer-dryer-dryer_brand-norwing.webp',
        'dryer-dryer-execution-gola.webp',
        'dryer-dryer-execution-standard.webp',
        'dryer-dryer-system-ball.webp',
        'open-tall-none-open-tall-light_system-none.webp',
        'open-tall-none-open-tall-lighting-both.webp',
        'open-tall-none-open-tall-lighting-left.webp',
        'open-tall-none-open-tall-lighting-right.webp',
        'oven-generic-handles-handleless.webp',
        'oven-generic-handles-handles.webp',
        'tall-appliance-generic-handles-handleless.webp',
        'tall-appliance-generic-handles-handles.webp',
        'tall-appliance-tall-layout-door_oven.webp',
        'tall-appliance-tall-layout-door_oven_micro.webp',
        'tall-appliance-tall-layout-drawer_oven.webp',
        'tall-appliance-tall-layout-drawer_oven_micro.webp',
        'tall-appliance-tall-opening-left.webp',
        'tall-appliance-tall-opening-right.webp',
        'tall-storage-generic-handles-handleless.webp',
        'tall-storage-generic-handles-handles.webp',
        'tall-storage-tall-opening-double.webp',
        'tall-storage-tall-opening-left.webp',
        'tall-storage-tall-opening-right.webp',
        'tall-vitrine-vitrine-lighting-both.webp',
        'tall-vitrine-vitrine-lighting-left.webp',
        'tall-vitrine-vitrine-lighting-right.webp',
        'tall-vitrine-vitrine-opening-left.webp',
        'tall-vitrine-vitrine-opening-right.webp',
        'upper-double-upper-execution-handleless.webp',
        'upper-double-upper-execution-handles.webp',
        'upper-double-upper-execution-push.webp',
        'upper-double-upper-filling-shelves.webp',
        'upper-upper-execution-handleless.webp',
        'upper-upper-execution-handles.webp',
        'upper-upper-execution-push.webp',
        'upper-upper-filling-dryer.webp',
        'upper-upper-filling-shelves.webp',
        'upper-upper-side-left.webp',
        'upper-upper-side-right.webp',
    ))
    planner_files.update('module-card-images/'+name+'.webp' for name in ('ai-base-swing','ai-base-sink','ai-base-vitrine','ai-wall-swing','ai-wall-vitrine','open-tall-none','cargo','pullout-dryer','aq-profile','lira-profile','base-single','base-double','base-drawers','base-oven','base-corner','wall-single','wall-double','dishwasher','tall-storage','tall-appliance','tall-vitrine','countertop-standard','countertop-euro','backsplash-glass','backsplash-ldsp','backsplash-tile','plinth'))
    planner_files.update('module-card-images/'+name+'.webp' for name in ('open-wall-278a6a830b87','open-wall-13a68b19bc93','open-wall-52b413624202','open-wall-934509b39a14','open-wall-d8f4b928da18','open-wall-70c93db0d0b6','open-wall-1b01967daa24','waste-standard','waste-gola'))
    planner_files.update('module-card-images/'+name+'.webp' for name in ['backsplash-panel','backsplash-straight','backsplash-left','backsplash-right','backsplash-u']+[f'corner-{side}-{purpose}-{doors}' for side in ('left','right') for purpose in ('sink','shelf') for doors in (1,2)])
    from .three_d_wall_special import VARIANTS as wall_special_variants
    planner_files.update('module-card-images/'+v['id'].replace('bazis.','wall-special-')+'.webp' for v in wall_special_variants)
    from .material_visuals import manifest,user_textures,user_texture_bytes,bazis_swatches
    material_assets={'materials/'+r['asset'] for r in manifest()['decors'].values()}
    planner_files.update(material_assets)
    planner_files.add('materials/studio-matte.webp')
    planner_files.update('materials/'+asset for asset in user_textures()['assets'])
    planner_files.update('materials/'+asset for asset in bazis_swatches())
    import json
    planner_files.add('tall-gola-variants.json')
    planner_files.add('module-card-images/tall-gola.webp')
    planner_files.update({'kitchen-picture-choices.mjs','execution-card-images/upper-double-upper-filling-dryer.webp'})
    import re
    planner_files.update('kitchen-option-images/'+photo.name for photo in (root/'planner/kitchen-option-images').glob('*.webp')
                         if re.fullmatch(r'[0-9a-f]{12}\.webp',photo.name))
    planner_files.update(f'kitchen-option-images/ai-{model}-shelves-{count}.webp'
                         for model in ('base-swing','wall-swing','base-vitrine','wall-vitrine') for count in range(4))
    planner_files.update(f'kitchen-option-images/ai-base-sink-{view}.webp' for view in ('installed','empty'))
    planner_files.update(
        f'execution-card-images/gola-{v["row_height"]}-{v["layout"]}-{v["opening"]}-closed.webp'
        for v in json.loads((root/'planner/tall-gola-variants.json').read_text())
    )
    planner_files.update(f'execution-card-images/gola-820-storage-{opening}-open.webp'
                         for opening in ('left', 'right', 'double'))
    countertops=json.loads((root/'planner/countertop-variants.json').read_text())
    planner_files.update('countertop-sources/'+v['joint']+'-'+v['shape']+'.png' for v in countertops)
    from . import estimate_photos
    planner_files.update(estimate_photos.names())

    planner_files.update({'wardrobe-library.mjs', 'wardrobe-library-ui.mjs', 'wardrobe-library.css'})
    planner_files.update({'forest-workshop.mjs','forest-light.mjs','forest.css'})
    planner_files.update({'library-products.mjs','library-mirror.mjs'})
    planner_files.update({'studio-menu.mjs','studio-icons.mjs','studio-menu.css'})

    @api.get('/account/planner/{asset:path}')
    def planner_asset(asset:str):
        # Native production models are never public assets, including known archive URLs.
        # Keep this boundary even if a future allowlist entry is added accidentally.
        if Path(asset).suffix.lower() in {'.fr3d','.b3d','.zip','.rar','.7z'}:
            return Response(status_code=404,headers={'Cache-Control':'no-store'})
        if asset not in planner_files:return Response(status_code=404)
        if asset.startswith(estimate_photos.PREFIX):
            return Response(estimate_photos.image_bytes(asset),media_type='image/webp',
                            headers={'Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'})
        if asset.startswith('materials/user-'):
            image=user_texture_bytes(asset.removeprefix('materials/'))
            if image is not None:
                mime='image/png' if asset.endswith('.png') else 'image/svg+xml' if asset.endswith('.svg') else 'image/webp' if asset.endswith('.webp') else 'image/jpeg'
                return Response(image,media_type=mime,headers={'Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff'})
        file=root/'planner'/asset
        if not file.is_file():return Response(status_code=404)
        if asset in ('bazis-drawers-import.js','bazis-return.js'):
            from .wardrobe_aks import IMPORTER_NAME
            download_name = IMPORTER_NAME if asset == 'bazis-drawers-import.js' else 'Martin_Forest_Return_v1.js'
            return Response(file.read_bytes(), media_type='application/javascript', headers={
                'Content-Disposition': f'attachment; filename="{download_name}"',
                'Cache-Control': 'no-store', 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff',
            })
        if asset == 'mf-interior-45.bin':
            from fastapi.responses import FileResponse
            return FileResponse(file,media_type='application/octet-stream',
                                headers={'Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'})
        if asset.endswith(('.glb','.exr')):
            mime='model/gltf-binary' if asset.endswith('.glb') else 'application/octet-stream'
            return Response(file.read_bytes(),media_type=mime,headers={'Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'})
        mime='application/zip' if asset.endswith('.zip') else 'application/octet-stream' if asset.endswith(('.fr3d','.bin')) else 'image/svg+xml' if asset.endswith('.svg') else 'image/webp' if asset.endswith('.webp') else 'image/jpeg' if asset.endswith(('.jpg','.jpeg')) else 'image/png' if asset.endswith('.png') else 'text/css' if asset.endswith('.css') else 'application/json' if asset.endswith('.json') else 'text/plain' if asset.endswith('.txt') else 'application/javascript'
        return Response(file.read_bytes(),media_type=mime,headers={'Content-Security-Policy':CSP,'X-Content-Type-Options':'nosniff'})
    @api.get('/3d-view')
    @api.get('/3d-view.html')
    def three_d_view(): return page('3d_view.html', track=False)
    @api.get('/account/3d.js')
    def three_d_script(): return Response((root/'3d.js').read_bytes(),media_type='application/javascript',headers={'Content-Security-Policy':CSP})
    @api.get('/account/3d-studio.js')
    def studio_script(): return Response((root/'3d-studio.js').read_bytes(),media_type='application/javascript',headers={'Content-Security-Policy':CSP})
    @api.get('/account/3d-studio.css')
    def studio_style(): return Response((root/'3d-studio.css').read_bytes(),media_type='text/css',headers={'Content-Security-Policy':CSP})
    @api.get('/account/3d-view.js')
    def three_d_view_script(): return Response((root/'3d_view.js').read_bytes(),media_type='application/javascript',headers={'Content-Security-Policy':CSP})
    @api.get('/account/3d.css')
    def three_d_style(): return Response((root/'3d.css').read_bytes(),media_type='text/css',headers={'Content-Security-Policy':CSP})
    @api.get('/account/projects.js')
    def projects_script(): return Response((root/'projects.js').read_bytes(),media_type='application/javascript',headers={'Content-Security-Policy':CSP})
    @api.get('/account/projects.css')
    def projects_style(): return Response((root/'projects.css').read_bytes(),media_type='text/css',headers={'Content-Security-Policy':CSP})
    @api.get('/account/app.js')
    def script(): return Response((root/'app.js').read_bytes(),media_type='application/javascript',headers={'Content-Security-Policy':CSP})
    @api.get('/account/app.css')
    def style(): return Response((root/'app.css').read_bytes(),media_type='text/css',headers={'Content-Security-Policy':CSP})
    @api.get('/account/workspace.js')
    def workspace(): return Response((root/'workspace.js').read_bytes(),media_type='application/javascript',headers={'Content-Security-Policy':CSP})
    @api.get('/account/attachments.js')
    def attachments(): return Response((root/'attachments.js').read_bytes(),media_type='application/javascript',headers={'Content-Security-Policy':CSP})
    @api.get('/account/legacy_v9_edges.js')
    def legacy_v9_edges(): return Response((root/'legacy_v9_edges.js').read_bytes(),media_type='application/javascript',headers={'Content-Security-Policy':CSP})
    @api.get('/account/entry_helpers.js')
    def entry_helpers(): return Response((root/'entry_helpers.js').read_bytes(),media_type='application/javascript',headers={'Content-Security-Policy':CSP})
    @api.get('/account/excel_entry.js')
    def excel_entry(): return Response((root/'excel_entry.js').read_bytes(),media_type='application/javascript',headers={'Content-Security-Policy':CSP})
    return api
