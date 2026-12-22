import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './hood-sample.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {newHood} from '../../backend/v2/cabinet_assets/planner/hood-case.mjs';
import {cabinetSheet,views} from '../../backend/v2/cabinet_assets/planner/cabinet-sheet.mjs';
import {kitchenOpenings,applyKitchenHeight,verifyResult} from '../../backend/v2/cabinet_assets/planner/cabinet-openings.mjs';
import {ductLevels,resizeOpening,evenOpenings,storedOpenings} from '../../backend/v2/cabinet_assets/planner/opening-heights.mjs';
import {routeDraft} from '../../backend/v2/cabinet_assets/planner/hood-project.mjs';
import {nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {MeshFactory} from '../../backend/v2/cabinet_assets/planner/module-mesh.mjs';
const cabinet=f=>buildCarcass(kitchenSpec(f),{idPrefix:'drawing-test'});
const wall=(extra={})=>({...kitchenFields('wall-swing'),height:1340,width:800,swing:'pair',shelves:2,autoShelves:false,...extra});
const hood=(extra={})=>wall({kitchenHood:{...newHood(),levels:2,...extra}});
const part=(built,key)=>built.parts.find(p=>p.key===key)?.item;
const group=(items,owner)=>items.filter(p=>p.assistant_carcass?.group_id===owner);
test('clear dimensions conserve space and locks, including the uppermost opening',()=>{
 const original=[400,350,240,200];
 assert.deepEqual(resizeOpening(original,0,500),[500,250,240,200]);
 assert.deepEqual(resizeOpening(original,3,300),[400,350,140,300]);
 assert.throws(()=>resizeOpening(original,1,400,[2]),/фиксац/);
 assert.throws(()=>resizeOpening(original,3,440),/минимум/);
 assert.deepEqual(evenOpenings(original,[1]),[280,350,280,280]);
 assert.deepEqual(original,[400,350,240,200]);
 const plan=storedOpenings([300,200,120],[2]);
 assert.deepEqual(ductLevels(100,756,2,18,plan),[400,618]);
 assert.throws(()=>ductLevels(100,756,1,18,plan),/число/);
});
test('kitchen blank width, mounting play and shelf depth survive a height edit and reopening',()=>{
 for(const id of ['wall-swing','base-swing','tall-storage']){
  const f=id==='wall-swing'?wall():{...kitchenFields(id),shelves:2,autoShelves:false};
  const b=cabinet(f),row=kitchenOpenings(b)[0],p=part(b,'shelf-0-0');
  const next=applyKitchenHeight(f,row,0,'resize',row.sizes[0]+16);
  const c=cabinet(f);verifyResult(c,row,next);
  const reopened=cabinet(kitchenFields(id,c.spec));
  verifyResult(reopened,row,next);
  const q=part(reopened,'shelf-0-0');
  assert.equal(q.width,p.width);assert.equal(q.depth,p.depth);
  assert.equal(q.elevation_mm,p.elevation_mm+16);
  assert.equal(part(reopened,'shelf-0-1').elevation_mm,part(b,'shelf-0-1').elevation_mm);
 }
});
test('side compartment by a dryer has its own heights, the kit keeps its mounting holes',()=>{
 const f={...kitchenFields('wall-dryer'),height:1000,width:800,swing:'pair',dryerCount:2};
 const b=cabinet(f),row=kitchenOpenings(b).find(g=>g.id==='dryerSide');
 const sizes=applyKitchenHeight(f,row,0,'resize',200);
 const saved=cabinet(f);verifyResult(saved,row,sizes);
 const next=cabinet(kitchenFields('wall-dryer',saved.spec));verifyResult(next,row,sizes);
 assert.equal(part(next,'shelf-0-0').elevation_mm,part(b,'shelf-0-0').elevation_mm);
 assert.equal(next.spec.kitchenDryer.article,b.spec.kitchenDryer.article);
});
test('through shelves carry one bore apiece and separate inserts, independently of hood type',()=>{
 for(const kind of ['builtIn','telescopic','custom'])for(const levels of [0,1,2,3,4]){
  const b=cabinet(hood({kind,levels,construction:'through',fullShelves:true}));
  const shelves=b.parts.filter(p=>p.key.startsWith('shelf-vent-fixed-'));
  assert.equal(shelves.length,levels);
  assert.equal(b.parts.filter(p=>/^vent-face\d/.test(p.key)).length,levels+1);
  assert.equal(b.parts.filter(p=>p.item.blank_vent).length,levels+2);
  for(const {item} of shelves){
   assert.equal(item.width,764);assert.equal(item.depth,b.spec.depth-5);
   assert.equal(item.blank_vent.diameter,160);assert.equal(item.blank_vent.v,382);
   assert.equal(item.blank_edge_code,'1111');assert.equal(item.blank_shelf,'board/confirmat');
  }
  for(const {key,item} of b.parts.filter(p=>/^vent-l\d$/.test(p.key))){
   assert.equal(item.depth,220);assert.equal(item.height,part(b,key.replace('-l','-face')).height);
  }
 }
});
test('500 mm lock and equalise in the hood, separate levels and plan validation',()=>{
 const f=hood({construction:'through'});
 const change=(action,mm)=>applyKitchenHeight(f,kitchenOpenings(cabinet(f))[0],0,action,mm);
 change('resize',500);change('lock');
 assert.deepEqual(change('even'),[500,240,240]);
 const b=cabinet(f);
 assert.deepEqual(kitchenOpenings(cabinet(kitchenFields('wall-swing',b.spec)))[0].sizes,[500,240,240]);
 assert.throws(()=>change('resize',430),/фиксац/);
 const split=hood({independent:true}),[left,right]=kitchenOpenings(cabinet(split));
 applyKitchenHeight(split,left,0,'resize',500);
 assert.deepEqual(kitchenOpenings(cabinet(split))[1].sizes,right.sizes);
 applyKitchenHeight(split,right,0,'resize',420);
 assert.deepEqual(kitchenOpenings(cabinet(split)).map(r=>r.sizes[0]),[500,420]);
 const joined=hood();
 applyKitchenHeight(joined,kitchenOpenings(cabinet(joined))[1],0,'resize',410);
 assert.deepEqual(kitchenOpenings(cabinet(joined)).map(r=>r.sizes[0]),[410,410]);
});
test('four ortho/axonometric projections use only actual dimensions and escape names',()=>{
 const b=cabinet(hood());
 part(b,'hood-face').name='<img src=x onerror=alert(1)>';
 for(const view of Object.keys(views)){
  const svg=cabinetSheet(b,{view,xray:true});
  assert.match(svg,/Ø160/);assert.doesNotMatch(svg,/NaN|undefined|<img/);
  if(['volume','front'].includes(view)){
   assert.equal((svg.match(/data-clear="/g)||[]).length,6);
   assert.match(svg,/data-grab="1:0"/);
  }
 }
});
test('native cams face inside each duct in all orientations, side shelf screws enter from the channel',()=>{
 for(const rot of [0,90,180,270])for(const y of [2250,2600]){
  const {a,owner}=setup({rot,y});
  const project=routeDraft(a,owner,{target:'slot',cover:'box'});
  const panels=group(project.items,owner);
  const joints=nativeCarcassJoints(panels);
  assert.ok(joints.some(j=>j.joint_part==='cam'));
  for(const j of joints){
   const key=j.joined_panel_id.split(':').at(-1);
   if(/^(vent-|hood-)/.test(key)){
    assert.equal(j.joint_part,'cam');assert.match(j.source_file,/Эксцентриковая/);
    if(/face|screen/.test(key))assert.equal(j.joint_back_face,true);
    else{
     const direction=(j.rotation===rot?1:-1)*Math.sign(j.joint_roll_deg);
     assert.equal(direction,/(right|r\d+|-r)$/.test(key)?-1:1);
    }
   }else assert.equal(j.joint_part,'confirmat');
  }
  for(const [suffix,host] of [['left','l0'],['right','r0']])if(y===2600){
   const ends=joints.filter(j=>j.joined_panel_id.endsWith(':shelf-vent-'+suffix+'-0'));
   assert.equal(ends.length,4);
   const inner=ends.filter(j=>j.host_blank_id.endsWith(':vent-'+host));
   assert.equal(inner.length,2);
   assert.equal(inner[0].rotation,(rot+(suffix==='left'?180:0))%360);
  }
  const neighbor=project.panels.filter(p=>p.assistant_carcass.group_id!==owner);
  const fasteners=nativeCarcassJoints(neighbor).filter(j=>j.joined_panel_id.endsWith('-screen'));
  assert.equal(fasteners.length,4);
  assert.ok(fasteners.every(j=>j.joint_part==='confirmat'&&Math.abs(j.joint_roll_deg)===90));
  if(!rot){
   const factory=new MeshFactory({room:a.room,items:panels,material:()=>null});
   const meshes=panels.flatMap(p=>factory.build(p).children);
   for(const kind of ['cam','confirmat'])assert.equal(meshes.filter(m=>m.userData.joint===kind).length,joints.filter(j=>j.joint_part===kind).length);
   factory.dispose();
  }
 }
});
