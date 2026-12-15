# Automatic countertops · 2026-10-11

Countertops derive from verified native lower cabinets. The first cabinet creates a top; adjoining cabinets extend it. Corner returns determine left/right/U layouts. A designer selects ordinary or euro joints for the kitchen; future cabinets inherit that choice. A per-cabinet switch creates an actual gap while retaining the configured thickness for re-enabling. Body and leg heights retain their existing meaning; the countertop adds its thickness above the module envelope.

Seven original FR3D donors and previews are included in `backend/v2/cabinet_assets/planner/countertop-sources/`. The manifest records exact hashes, dimensions, elastic planes and panel contours. The corrected ordinary-left donor ends in `(1).fr3d`. Euro-joint contours come from those donors, including their fixed radius. Cabinet moves, dimensions, undo/redo, save/restore and material selection all use the derived geometry.

Pricing adds one operation per actual corner joint, with separate `operation:countertop-standard` and `operation:countertop-euro` rate keys (unit `joint`, currency `BYN`, integer minor units). No rates are invented. Existing sheet pricing remains based on rectangular blank dimensions.

## Native export boundary

Supported native layouts at 600 mm strip depth and 38 mm thickness are included in `.mf-bazis.json` as additional native items, with exact source hashes and placement. Straight stock lengths over 4100 mm export separate pieces. Source files must be present in the operator's native fragment folder as usual.

For a 38 mm euro joint with different strip depths or unequal U arms, the importer builds one panel per strip from the pinned straight donor. The main panel runs to the end of the corner. The two sides of the R15 joint use the same donor samples, translated to the actual intersection of the front edges. The return blank includes the extra 15 mm. Importer 9.9.81 converts the shared samples back into native circular arcs, checks the contour endpoints and retains the original panel orientation.

Unsupported layouts, such as a fragmented corner or an unsupported thickness, still require adjustment. The constructor lists the affected dimensions before download. Straight runs and standard supported native corner assemblies keep their original import paths.

## Verification

- `node --test tests/webgl/*.test.mjs`
- `python -m pytest tests/test_countertops.py tests/test_vitrine.py -q`
- `python scripts/verify-countertops-browser.py [BASE_URL]` (optional `MF_TEST_BROWSER`, `MF_TEST_OUTPUT`)

The browser check intercepts all application APIs and uses a synthetic project. It checks WebGL, placement, choice inheritance, per-module off/on, undo/redo, saved payload, native export, and desktop/mobile layout. It never creates orders or sends messages.
