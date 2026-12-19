import test from 'node:test';
import assert from 'node:assert/strict';
import {arrangeInterior,footprint,overlap} from '../../backend/v2/cabinet_assets/planner/interior-layout.mjs';

const room={width:4200,depth:3600,height:2600};
const counter={kind:'counter',owner:'top',w:2100,d:600,x:0,z:-1500,y:858,angle:0};

test('visual props stay on a free part of a run and out of the sink and hob',()=>{
  const obstacles=[{minX:-1050,maxX:-300,minY:780,maxY:1200,minZ:-1800,maxZ:-1150},
    {minX:340,maxX:1100,minY:825,maxY:1400,minZ:-1800,maxZ:-1110}];
  const before=JSON.stringify({room,counter,obstacles});
  const result=arrangeInterior({room,surfaces:[counter],obstacles});
  assert.equal(result.length,1);assert.equal(result[0].id,'espresso');
  assert.equal(result[0].y,858);assert.ok(obstacles.every(b=>!overlap(b,footprint(result[0]))));
  assert.equal(JSON.stringify({room,counter,obstacles}),before);
});
test('a rotated island gets stools only when there is floor clearance',()=>{
  const island={...counter,x:0,z:0,w:1400,island:true,angle:90};
  const scene={room,surfaces:[island]};
  const a=arrangeInterior(scene),stools=a.filter(p=>p.id==='bar');
  assert.equal(stools.length,2);assert.ok(stools.every(p=>p.x>540&&p.y===0));
  for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)assert.ok(!overlap(footprint(a[i]),footprint(a[j])));
  const wall=arrangeInterior({room,surfaces:[{...island,x:1790}]});
  assert.ok(wall.every(p=>p.id!=='bar'));
  assert.ok(arrangeInterior({...scene,obstacles:[{minX:330,maxX:1100,minZ:-800,maxZ:800,minY:0,maxY:1000}]}).every(p=>p.id!=='bar'));
});
test('rack levels, display glass and narrow openings respect width and clearance',()=>{
  const shelf={kind:'rack',x:0,z:0,y:1400,w:560,d:240};
  const result=arrangeInterior({room,surfaces:[shelf,{...shelf,upper:true,y:1740},{...shelf,kind:'glass',y:2080,w:410}]});
  assert.deepEqual(result.map(p=>p.id),['dryplates','glasses','glasses']);
  assert.deepEqual(arrangeInterior({room,surfaces:[{...shelf,w:95}]}),[]);
  assert.deepEqual(arrangeInterior({room,surfaces:[{...shelf,clear:60}]}),[]);
});
test('clothes hang from the rail and clear dividers, shoes rest on the bottom',()=>{
  const rail={kind:'rail',x:0,z:0,w:770,y:2100,d:520,clear:800,angle:270};
  const bottom={...rail,kind:'shelf',y:110};
  const result=arrangeInterior({room,surfaces:[rail,bottom]});
  const hang=result.filter(p=>p.support==='rail');
  assert.ok(hang.length>=3);assert.ok(hang.every(p=>p.h+p.y===2100&&p.h<=800));
  assert.ok(result.some(p=>p.id==='sneakers'&&p.y===110));
  assert.equal(arrangeInterior({room,surfaces:[{...rail,d:120}]}).length,0);
});
test('empty plans stay empty and repeated toggles never accumulate props',()=>{
  assert.deepEqual(arrangeInterior({room}),[]);
  const a={room,surfaces:[counter,counter]};const first=arrangeInterior(a);
  assert.deepEqual(first,arrangeInterior(a));
  for(const [i,p] of first.entries())assert.ok(first.slice(i+1).every(q=>!overlap(footprint(p),footprint(q))));
});

test('the countertop decoration limit still allows stools behind a clear island',()=>{
  const longRoom={width:8000,depth:5400,height:2700};
  const surfaces=[{...counter,w:3200,x:-1800,z:-2400},{...counter,x:850,z:-2400},
    {...counter,w:1250,x:0,z:0,island:true}];
  const plan=arrangeInterior({room:longRoom,surfaces});
  assert.equal(plan.filter(item=>item.id==='bar').length,2);
  assert.equal(plan.filter(item=>item.y===858).length,6);
});
