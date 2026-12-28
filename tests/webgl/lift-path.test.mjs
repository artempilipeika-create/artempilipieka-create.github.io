import test from 'node:test';
import assert from 'node:assert/strict';
import {parseLiftPath,liftPath} from '../../backend/v2/cabinet_assets/planner/lift-path.mjs';
test('The personal motion trace has an explicit closed pose and accepts decimal commas',()=>{
 assert.deepEqual(parseLiftPath('0 0 0\n-1 35,5 95'),[[0,0,0],[-1,35.5,95]]);
 for(const s of ['0 0 0','0 0 0\n0 0 181','0 1 0\n2 1 0','0 0 0\n5e-2 0 1','0 0 0\n1 2 NaN','0 0 0\n1 2 3 4','0 0 0\n'.repeat(41)])
  assert.throws(()=>parseLiftPath(s));
});
test('A top and bottom pivot find the maximum excursion between two endpoint poses',()=>{
 for(const down of [true,false]){
  const p=liftPath([[0,0,0],[0,0,180]],500,18,down);
  assert.ok(Math.abs(p.reach-(Math.hypot(500,18)-18))<1e-8);
  assert.ok(Math.abs((down?p.below:p.above)-Math.hypot(500,18))<1e-8);
  assert.ok(p.at(.5).points[2][0]>499.99);
  assert.equal(p.at(.5).angle,90);
  assert.equal(down?p.above:p.below,0);
 }
});
test('Vertical and angular motion are enclosed over each arm position including reverse travel',()=>{
 for(const down of [true,false])for(const H of [310, 863]){
  const path=[[0,0,0],[113,-82,34],[140,52,98],[132,50,73],[209,60,117],[343,502,117]];
  const p=liftPath(path,H,18,down);
  let minX=0,maxX=0,minY=0,maxY=0;
  for(let i=0;i<=6000;i++)for(const [x,y] of p.at(i/6000).points){
   minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
  }
  for(const d of [minX-p.rear,minY-p.bottom,p.forward-maxX,p.top-maxY])assert.ok(d>=-1e-6&&d<.01);
 }
});
