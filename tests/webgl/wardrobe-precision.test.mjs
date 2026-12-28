import test from 'node:test';
import assert from 'node:assert/strict';
import {stepDistance,distanceInput,zoomAt} from '../../backend/v2/cabinet_assets/planner/wardrobe-partition-ui.mjs';

test('default drag keeps the original whole millimetre rounding and optional larger increments',()=>{
 for(const raw of [-19.99,-10.5,0,.5,3.8,120.4])assert.equal(stepDistance(raw),Math.round(raw));
 assert.equal(stepDistance(13.8,5),15);
 assert.equal(stepDistance(-13.8,10),-10);
 assert.equal(stepDistance(97,10),100);
});

test('numeric displacement uses travel direction or explicit sign without silently truncating dimensions',()=>{
 assert.equal(distanceInput('150',-1),-150);
 assert.equal(distanceInput('153',1),153);
 assert.equal(distanceInput('+153',-1),153);
 assert.equal(distanceInput('-153',1),-153);
 assert.equal(distanceInput('50,0',-1),-50);
 for(const s of ['0.1','-0,5','+','90px','..','5e3',''])assert.equal(distanceInput(s,1),null);
});

test('wheel zoom keeps the cursor point stationary and remains reversible after a pan',()=>{
 const origin=[43,-8,318,311],x=215,y=181;
 const after=zoomAt(origin,x,y,2);
 assert.equal((x-after[0])/after[2],(x-origin[0])/origin[2]);
 assert.equal((y-after[1])/after[3],(y-origin[1])/origin[3]);
 assert.deepEqual(zoomAt(after,x,y,.5),origin);
});
