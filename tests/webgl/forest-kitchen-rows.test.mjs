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
