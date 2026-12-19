import test from 'node:test';
import assert from 'node:assert/strict';
import {PROPS} from '../../backend/v2/cabinet_assets/planner/interior-catalog.mjs';
import {encodePack,readPack,simplify} from '../../backend/v2/cabinet_assets/planner/interior-pack.mjs';
test('interior catalogue includes all six groups and 45 dimensioned models',()=>{
 const all=Object.values(PROPS);
 assert.equal(all.length,45);
 assert.ok(all.every(x=>x.w>0&&x.h>0&&x.d>0&&x.label));
 assert.deepEqual(['appliance','kitchen','wardrobe','furniture','decor','plumbing'].map(k=>all.filter(x=>x.kind===k).length),[8,8,10,8,6,5]);
});
test('cluster, normalise and round trip colour geometry by stable key',()=>{
 const pos=[0,0,0, 100,0,0, 0,200,40, .1,0,0];
 const mesh=simplify(pos,new Uint8Array(12).fill(159),[0,1,2,3,1,2,3,0,1]);
 assert.equal(mesh.faces.length,3);assert.equal(mesh.vertices.length,18);
 const source=new Map([['kettle',mesh],['shirt',mesh]]);
 const raw=encodePack(source);assert.deepEqual(readPack(raw),source);
 assert.throws(()=>readPack(raw.slice(0,-1)));
 new DataView(raw).setUint16(raw.byteLength-2,100,true);assert.throws(()=>readPack(raw));
 assert.throws(()=>encodePack(new Map([['bad',mesh]])));
});
