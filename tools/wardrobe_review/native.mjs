// Feed the same constructor renderer an immutable, validated scene snapshot.
// Even clear glass with an open plinth uses unmachined MF 60 for this endpoint.
import {readFileSync} from 'node:fs';
import {nativeDocument} from '../../backend/v2/constructor_native.mjs';
import {reviewMf60Geometry} from '../../backend/v2/cabinet_assets/planner/wardrobe-frame-review.mjs';
const request=JSON.parse(readFileSync(0,'utf8'));
for(const it of request.scene.items)reviewMf60Geometry(it.assistant_carcass.spec);
process.stdout.write(await nativeDocument({...request,editableB3d:true}));
