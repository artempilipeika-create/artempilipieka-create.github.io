import test from 'node:test';
import assert from 'node:assert/strict';
import {jointDrawing} from '../../backend/v2/cabinet_assets/planner/birki-guide.mjs';

const side={dim:[355,1240,18],pos:'06',rings:[[[0,0],[355,0],[355,1240],[0,1240]]]};
const panels=[{...side,selected:true},{...side,pos:'<script>private</script>07'}];
test('Only the selected mounting points go into the exploded joint diagram',()=>{
  const svg=jointDrawing(panels,{type:'hinge',ends:[[[22,90,0,35,13,2,1]],[[37,74,0,5,1,2,1],[37,106,0,5,1,2,1]]]});
  assert.equal(svg.match(/<circle /g).length,1);
  assert.equal(svg.match(/#ad5900/g).length,2);
  assert.match(svg,/А · № 06/);assert.match(svg,/Б · № 07/);
  assert.doesNotMatch(svg,/private|script|NaN|undefined/);
});
test('Back groove and pin joints can have an undrilled receiving panel',()=>{
  const groove=jointDrawing(panels,{type:'groove',ends:[[],[]],groove:{box:[[16,20],[0,1240],[0,5]]}});
  assert.match(groove,/<rect /);
  assert.doesNotMatch(groove,/NaN|undefined|<circle/);
  const pin=jointDrawing(panels,{type:'pin',ends:[[[40,50,0,5,8,2,1]],[]]});
  assert.equal(pin.match(/<circle /g).length,1);
});
