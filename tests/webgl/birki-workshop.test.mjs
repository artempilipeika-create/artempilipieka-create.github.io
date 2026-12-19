import test from 'node:test';
import assert from 'node:assert/strict';
import {geometry,projection,vertex,projectPick} from '../../backend/v2/cabinet_assets/planner/birki-model.mjs';

const p={dim:[240,580,18],rings:[[[0,0],[240,0],[240,580],[0,580]]],
 matrix:[[0,0,-1,18],[0,1,0,45],[1,0,0,8]],pos:'54',pick:1};
const parts=[p,{...p,selected:true,pick:2},{...p,pick:3,neighbor:true}];

test('Workshop projection carries occurrence numbers even for repeated positions',()=>{
  const plan=geometry(parts);
  assert.equal(plan.picked.p.pick,2);
  assert.deepEqual(vertex(p,0,0,0),[18,45,8]);
  assert.deepEqual(vertex(p,0,0,18),[0,45,8]);
  for(const mode of ['xray','colour','unit']){
    const svg=projection(plan,mode,320);
    for(const n of [1,2,3])assert.ok(svg.includes('data-pick="'+n+'"'));
    assert.doesNotMatch(svg,/NaN|undefined/);
  }
});
test('Tap a local part, a neighboring unit or its hinge. Customer has no routing',()=>{
  const open=projectPick(parts,(n,mode)=>[n,mode]);
  assert.deepEqual(open(2),[2,'']);
  assert.deepEqual(open(3),[3,'unit']);
  assert.deepEqual(open(3,'hinge'),[3,'hinge']);
  assert.equal(projectPick(parts),undefined);
});
