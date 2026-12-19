import test from 'node:test';
import assert from 'node:assert/strict';
import {geometry,projection,grainUV} from '../../backend/v2/cabinet_assets/planner/birki-model.mjs';

const side={dim:[300,720,18],rings:[[[0,0],[300,0],[300,720],[0,720]]],
 matrix:[[1,0,0,0],[0,1,0,0],[0,0,1,0]],finish:{colour:'#bb9988'}};
test('Guest view has no active cut part. Its colour and transparency both work offline',()=>{
 const scene=geometry([side]);
 assert.equal(scene.picked,null);
 assert.match(projection(scene,'colour'),/fill="#bb9988" fill-opacity="1"/);
 assert.doesNotMatch(projection(scene,'xray'),/undefined|NaN|№/);
 const work=geometry([{...side,selected:true,pos:'002'}]);
 assert.match(projection(work,'xray'),/№ 002/);
 assert.doesNotMatch(projection(work,'colour'),/№ 002/);
});
test('Native grain axis controls which way the decor runs before assembly rotation',()=>{
 assert.deepEqual(grainUV(500,200,0,2,2,[1000,2000]),[.5,.1]);
 assert.deepEqual(grainUV(500,200,0,1,2,[1000,2000]),[.2,.25]);
});
