import test from 'node:test';
import assert from 'node:assert/strict';
import {diagram} from '../../backend/v2/cabinet_assets/planner/birki-mounts.mjs';

test('Installation drawings distinguish shallow layout marks from bores and dimension offsets',()=>{
  const svg=diagram({w:510,h:744,outlines:[[[0,0],[510,0],[510,744],[0,744]]],focus:[0],
    ticks:[[37,293],[401]],dots:[[37,401,2,1],[293,401,2,10]],bands:[],title:'<script>private</script>'});
  assert.equal(svg.match(/<circle /g).length,1);
  assert.match(svg,/#984a0c/);
  for(const n of [37,293,401,510,744])assert.ok(svg.includes('>'+n+'</text>'));
  assert.doesNotMatch(svg,/private|script|NaN|undefined/);
});
test('Enlarged tie shows true centres, never dimensions of the cropped viewport',()=>{
  const svg=diagram({w:140,h:60,crop:true,focus:[],outlines:[],dots:[],ticks:[[],[]],bands:[]});
  assert.equal(svg.match(/>50</g).length,2);
  assert.match(svg,/>100</);
  assert.doesNotMatch(svg,/>140<|>60</);
});
