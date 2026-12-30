import test from 'node:test';
import assert from 'node:assert/strict';
import {rowEdging,bandRule} from '../../backend/v2/cabinet_assets/planner/edging.mjs';

test('Kitchen tiers retain independent banding, adhesive and custom edges',()=>{
 const edging={mode:'standard',adhesive:'eva'};
 const prefs={edging,lowerEdging:{mode:'premium',adhesive:'pur',groups:{side:{edges:'1011',thickness:2}}},
  upperEdging:{mode:'standard',adhesive:'eva',groups:{side:{edges:'1101',thickness:.8}}}};
 const lower=rowEdging(prefs,'lower'),upper=rowEdging(prefs,'upper');
 assert.equal(lower.adhesive,'pur');
 assert.equal(upper.adhesive,'eva');
 assert.deepEqual(bandRule({edging:lower},'left','side'),{edges:'1011',thickness:2});
 assert.deepEqual(bandRule({edging:upper},'left','side'),{edges:'1101',thickness:.8});
 lower.groups.side.edges='1111';
 assert.equal(rowEdging(prefs,'lower').groups.side.edges,'1011');
 assert.deepEqual(rowEdging(prefs,'tall'),edging);
 assert.deepEqual(rowEdging({edging},'upper'),edging);
 assert.equal(rowEdging({},'lower'),undefined);
});
import {strips} from '../../backend/v2/cabinet_assets/planner/forest-light.mjs';

test('Light follows contiguous top cabinets without spanning a gap or mezzanine',()=>{
 const box={width:600,depth:320,z:180,module_type:'wall_cabinet',rotation:0};
 const segments=strips([{...box,x:300},{...box,x:900},{...box,x:2100},
  {...box,x:1500,assistant_carcass:{spec:{kitchenModel:'wall-loft'}}},
  {...box,x:2700,module_type:'base_cabinet'}],()=>1460);
 assert.deepEqual(segments.map(r=>[r.start,r.end,r.z]),[[0,1200,285],[1800,2400,285]]);
 const custom={...box,x:2400,z:500,rotation:90,module_type:'blank',assistant_carcass:{spec:{kitchenModel:'wall-swing'}}};
 assert.equal(strips([custom],()=>1500)[0].start,200);
 assert.equal(strips([custom],()=>700).length,0);
});
