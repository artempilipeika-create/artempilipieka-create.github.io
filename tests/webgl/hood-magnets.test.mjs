import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './hood-sample.mjs';
import {cabinetSheet} from '../../backend/v2/cabinet_assets/planner/cabinet-sheet.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {routeDraft} from '../../backend/v2/cabinet_assets/planner/hood-project.mjs';
import {enableHood} from '../../backend/v2/cabinet_assets/planner/hood-ui.mjs';
import {nativeCarcassJoints as joints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {MeshFactory} from '../../backend/v2/cabinet_assets/planner/module-mesh.mjs';

const magnets=items=>joints(items).filter(j=>j.joint_part==='magnet');
test('new VMD2 has removable edged screens and an independent two-piece sliding cover',()=>{
 const fields={width:800};
 enableHood(fields);
 assert.equal(fields.kitchenHood.shieldMount,'magnet4');
 const {a,owner}=setup({mezz:false,hood:fields.kitchenHood});
 const {panels}=routeDraft(a,owner,{target:''});
 const get=k=>panels.find(p=>p.item_id===owner+':'+k);
 const face=get('hood-face'),top=get('hood-slide-top'),shelf=get('shelf-vent-hood-cap');
 assert.equal(face.width,600-2*18);
 assert.equal(face.width,top.width);
 assert.equal(face.elevation_mm,1500);
 assert.equal(top.elevation_mm,face.elevation_mm+face.height);
 assert.equal(top.elevation_mm+top.height+1,shelf.elevation_mm);
 assert.ok(shelf.blank_vent&&!top.blank_vent);
 assert.equal(top.z+top.depth/2,face.z+face.depth/2);
 const free=new Set([face.item_id,top.item_id]);
 const screws=joints(panels).filter(j=>free.has(j.host_blank_id)||free.has(j.joined_panel_id));
 assert.equal(screws.length,2);
 for(const j of screws){
  assert.equal(j.joint_part,'confirmat');
  assert.equal(j.joint_roll_deg,-90);
  assert.equal(j.host_blank_id,top.item_id);
  assert.equal(j.joined_panel_id,face.item_id);
 }
 const panel=get('vent-face0'),low=get('vent-face0-rail-bottom'),high=get('vent-face0-rail-top');
 assert.equal(panel.blank_edge_code,'1111');
 assert.equal(panel.elevation_mm,low.elevation_mm+1);
 assert.equal(panel.elevation_mm+panel.height,high.elevation_mm+high.height-1);
 assert.equal(panel.x,low.x);
 assert.equal(panel.width,low.width-2);
 const catches=magnets(panels);
 assert.equal(catches.length,4);
 for(const j of catches){
  assert.equal(j.joined_panel_id,panel.item_id);
  assert.equal(j.position.z+17.6,panel.z-panel.depth/2);
  assert.equal(j.host_blank_id,j.joint_roll_deg===180?high.item_id:low.item_id);
 }
 const built=buildCarcass(panel.assistant_carcass.spec,{idPrefix:owner});
 const svg=cabinetSheet(built,{tab:'hardware',xray:true});
 assert.equal(svg.match(/data-aks="38440"/g).length,catches.length);
 assert.doesNotMatch(svg,/NaN|Infinity/);
 const factory=new MeshFactory({room:a.room,items:panels,material:()=>null});
 try{
  const visible=panels.flatMap(p=>factory.build(p).children.filter(m=>m.userData.joint==='magnet'));
  assert.equal(visible.length,catches.length);
 }finally{factory.dispose();}
});
test('screen settings survive left and right routing and reconstruction on all walls',()=>{
 for(const offset of [1220,2620])for(const rot of [0,90,180,270]){
  const {a,owner}=setup({y:2250,rot,hood:{shieldMount:'magnet4'}});
  a.room.features[0].offset=offset;
  const overrides={'vent-screen':'cam','vent-face0':'magnet2'};
  const d=routeDraft(a,owner,{target:'slot',shields:{[owner]:overrides}});
  a.state.items=JSON.parse(JSON.stringify(d.items));
  const next=routeDraft(a,owner,{target:'slot'});
  assert.deepEqual(next.model.jobs.get(owner).shieldOverrides,overrides);
  assert.equal(magnets(next.items).length,10);
  assert.equal(magnets(next.items).filter(j=>j.joined_panel_id===owner+':vent-face0').length,2);
  assert.ok(!next.items.some(p=>p.item_id.startsWith(owner+':vent-screen-rail')));
  assert.ok(next.items.some(p=>p.item_id===owner+':vent-turn-'+((offset<2000)===(rot<180)?'l':'r')&&p.blank_vent));
 }
});
test('shelves split the duct into separate inserts, old designs retain their joints',()=>{
 for(const [shieldMount,n] of [['magnet6',18],['magnet2',6],['cam',0],[undefined,0]]){
  const {a,owner}=setup({mezz:false,hood:{construction:'through',levels:2,shieldMount}});
  const {panels}=routeDraft(a,owner,{target:''});
  assert.equal(magnets(panels).length,n);
  assert.equal(panels.filter(p=>p.item_id.includes('-rail-')).length,n?6:0);
  assert.equal(panels.some(p=>p.item_id.endsWith(':hood-slide-top')),!!shieldMount);
 }
});
