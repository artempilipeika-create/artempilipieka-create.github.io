import test from 'node:test';
import assert from 'node:assert/strict';
import {wingLinePlan as plan} from '../../backend/v2/cabinet_assets/planner/wingline-l.mjs';
import {nativeWingLine as model} from '../../backend/v2/wingline_native.mjs';
const a={article:'9339477',width:900,height:720,depth:330,elevation:1450,density:750,extra:.35,measured:null};
const b={...a,article:'9339352',width:1000,height:2100,depth:560,elevation:100};
test('WingLine L · MTA 934583200 pp 4–5 and 13, full overlay, centre B',()=>{
 const p=plan(a);
 assert.deepEqual([p.width,p.height,p.floor,p.rail,p.count,p.holes.length],[445.5,716,1452,862,2,24]);
 assert.deepEqual(p.bom.map(([sku,,n])=>[sku,n]),[['9339477',1],['9339507',1],['9071205',2],['9071576',2],['9339492',1]]);
 const coords=(part,d)=>p.holes.filter(t=>t.part===part&&t.diameter===d).map(t=>[t.x,t.y]);
 assert.deepEqual(coords('door-right',35),[[423,652.5],[423,588.5]]);
 assert.deepEqual(coords('door-left',35),[[21.5,106.5],[21.5,588.5]]);
 assert.deepEqual(coords('door-left',5),[[431,90.5],[431,122.5],[431,636.5],[431,668.5]]);
 assert.deepEqual(coords('left',2),[[37,92.5],[37,124.5],[37,574.5],[37,606.5]]);
});
test('WingLine L · 25 kg lower track, clearance and changes at fixed cabinet size',()=>{
 const p=plan(b),heavy=plan({...a,article:b.article});
 assert.deepEqual([p.width,p.height,p.floor,p.rail,p.count,p.holes.length],[495.5,2153,45,962,4,45]);
 assert.deepEqual(p.runner,[2034.5,1970.5,-26.5]);
 assert(p.holes.some(t=>t.part==='door-right'&&t.diameter===35&&t.x===473&&t.y===28.5));
 assert.equal(heavy.height-plan(a).height,57);assert.equal(heavy.holes.length-plan(a).holes.length,3);
 assert.throws(()=>plan({...b,elevation:69}),/70/);
 assert.equal(plan({...b,elevation:70}).floor,15);
});
test('WingLine L · handed fittings mirror the entire drilling pattern',()=>{
 for(const [cfg,article] of [[a,'9339389'],[b,'9339344']]){
  const p=plan(cfg),r=plan({...cfg,article});
  assert.equal(p.holes.length,r.holes.length);
  for(const t of p.holes){
   const f=t.part.startsWith('door-'),side=t.part.endsWith('left')?'right':'left';
   assert(r.holes.some(q=>q.part===(f?'door-':'')+side&&q.x===(f?p.width-t.x:t.x)&&q.y===t.y&&q.depth===t.depth&&q.diameter===t.diameter));
  }
 }
});
test('WingLine L · weight, spacing, height and width gates',()=>{
 for(const [config,options] of [[a,{width:508}],[a,{width:1210}],[a,{measured:12.01}],[a,{height:1705}],
  [a,{height:504}],[a,{measured:8.1}],[b,{height:2548}],[b,{measured:25.01}],[b,{article:'9278612'}],
  [a,{measured:NaN}],[a,{width:900.5}],[b,{article:'constructor'}],[a,{items:[]}],[a,{source_file:'x.fr3d'}]])
  assert.throws(()=>model({...config,...options}));
 for(const [height,measured,n] of [[720,8,2],[810,8.1,3],[1200,12,3],[1700,14,4],[2147,17,4],[2148,17,5],[2348,12,6],[2547,25,6]]){
  const cfg=height===810||height===720||height===1200?a:b;
  const p=plan({...cfg,height,measured});assert.equal(p.count,n);
  assert.equal(p.bom.reduce((v,[id,,qty])=>v+qty*({'9339492':2,'9339496':3}[id]||0),0),n);
 }
});
test('WingLine L · seven panels, eight joints, closed geometry, no ordinary hinges',()=>{
 for(const cfg of [a,b,{...b,height:2547,width:1209},{...a,height:518,width:509}]){
  const p=plan(cfg),doc=model(cfg);
  assert.equal(doc.items.length,15);
  assert.equal(doc.items.filter(t=>t.joint_part==='confirmat').length,8);
  assert.equal(doc.minimum_importer,'9.9.117');
  assert.equal(doc.editable_b3d,undefined);
  const panels=doc.items.filter(t=>t.blank);
  const doors=panels.filter(t=>t.blank.axis==='front');
  assert.equal(panels.length,7);assert.equal(doors.length,2);
  assert.equal(doors[0].position.x-p.width/2,-cfg.width/2+3);
  assert.equal(doors[1].position.x-doors[0].position.x-p.width,3);
  for(const door of doors){
   assert.equal(door.position.y+p.height,cfg.height+cfg.elevation-2);
   assert.equal(door.position.z-9-panels[0].position.z-cfg.depth/2,2);
   assert.deepEqual(door.target,{width:p.width,height:p.height,depth:18});
  }
 }
});
