import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../backend/v2/cabinet_assets/planner/vendor/three.module.js';
import {pipeIntersections,preparePipeCuts} from '../../backend/v2/cabinet_assets/planner/room-pipe-cuts.mjs';
import {approachGaps,accessMessages} from '../../backend/v2/cabinet_assets/planner/room-access.mjs';
import {mountingMarks,openingWarning} from '../../backend/v2/cabinet_assets/planner/panel-opening-hardware.mjs';
import {placementError} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {roomDoorPose} from '../../backend/v2/cabinet_assets/planner/room-plan.mjs';
import {clearanceSession} from '../../backend/v2/cabinet_assets/planner/wardrobe-clearance.mjs';
import {WardrobeMotion} from '../../backend/v2/cabinet_assets/planner/wardrobe-motion.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';

const room={width:4000,depth:3000,height:2600,features:[],setup_complete:true};
const pipe={id:'p',kind:'pipe',wall:'a',offset:1820,elevation:0,width:60,height:2600,projection:60};
const panel={item_id:'a:bottom',name:'Дно',module_type:'blank',blank_axis:'horizontal',blank_width_mm:600,
  blank_length_mm:600,blank_thickness_mm:18,width:600,height:18,depth:600,x:0,z:-1200,rotation:0,elevation_mm:0,
  assistant_carcass:{group_id:'a',name:'Шкаф',spec:{thickness:18}}};

test('pipe cuts are explicit, panel-specific and retained in group metadata on every member',()=>{
 const r={...room,features:[pipe]},items=[panel,{...panel,item_id:'a:top',elevation_mm:2200}];
 const before=structuredClone(items),rows=pipeIntersections(items,r);
 assert.equal(rows.length,2);
 assert.ok(placementError(panel,[],r));
 const margins=new Map(rows.map(({key},i)=>[key,i*2+4]));
 const {items:changed}=preparePipeCuts(items,r,rows,margins);
 assert.deepEqual(changed[0].blank_cutouts,[{kind:'notch',x:0,y:116,w:64,h:68,fromX:false,fromY:false}]);
 assert.equal(changed[1].blank_cutouts[0].w,66);
 for(const p of changed){
  assert.ok(!placementError(p,[],r));
  assert.deepEqual(p.assistant_carcass.spec.cutouts.bottom,changed[0].blank_cutouts);
  assert.deepEqual(p.assistant_carcass.spec.cutouts.top,changed[1].blank_cutouts);
 }
 assert.equal(pipeIntersections(changed,r).length,0);
 assert.ok(placementError({...changed[0],x:20},[],r));
 assert.deepEqual(items,before);
});
test('pipe clearance includes real corner radii and pre-existing rounded cuts',()=>{
 const r={...room,features:[pipe]},rows=pipeIntersections([panel],r);
 const make=choice=>preparePipeCuts([panel],r,rows,new Map([[rows[0].key,choice]])).items[0];
 const rounded=make({gap:0,diameter:10}),cut=rounded.blank_cutouts[0];
 assert.equal(cut.r,5);assert.equal(cut.cutterDiameter,10);
 assert.equal(cut.w,62);assert.equal(cut.h,64);
 assert.equal(pipeIntersections([rounded],r).length,0);
 const tight=make(0);
 tight.blank_cutouts[0].r=5;
 assert.equal(pipeIntersections([tight],r).length,1);
 assert.throws(()=>make({gap:0,diameter:-4}),/фрезы/);
});
test('rotation and wall offsets map to the right edges and existing machining is protected',()=>{
 const r={...room,features:[{...pipe,wall_gap:40}]},p={...panel,rotation:90};
 const rows=pipeIntersections([p],r),margins=new Map([[rows[0].key,3]]);
 const {details:[{cut}]}=preparePipeCuts([p],r,rows,margins);
 assert.deepEqual(cut,{kind:'rect',x:417,y:37,w:66,h:66,fromX:false,fromY:false});
 const make=choice=>preparePipeCuts([p],r,rows,new Map([[rows[0].key,choice]])).items[0];
 const asymmetric=make({gap:3,extra:{x0:2,x1:4,y0:6,y1:8}});
 assert.deepEqual(asymmetric.blank_cutouts[0],{kind:'rect',x:415,y:31,w:72,h:80,fromX:false,fromY:false});
 for(const shape of ['circle','oval']){
  const hole=make({gap:2,shape,extra:{x1:14}});
  const c=hole.blank_cutouts[0];
  assert.equal(c.kind,shape);assert.equal(c.w===c.h,shape==='circle');
  assert.equal(pipeIntersections([hole],r).length,0);
 }
 assert.throws(()=>make({gap:0,extra:{x1:-4}}),/запас/);
 assert.throws(()=>make({gap:30,shape:'circle'}),/торец/);
 const linked={...p,blank_cap_run:['a','b']};
 assert.throws(()=>preparePipeCuts([linked],r,pipeIntersections([linked],r),margins),/общую планку/);
 const last={...p,item_id:'a:trim-lower-board',assistant_carcass:{...p.assistant_carcass,row:{trimRuns:{lower:{limit:2780}}}}};
 const tail=pipeIntersections([last],r);
 assert.throws(()=>preparePipeCuts([last],r,tail,new Map([[tail[0].key,3]])),/общую планку/);
 const machined={...p,blank_machining:[{edge:'x0',offset:450,width:8,lightSystem:'led'}]};
 assert.throws(()=>preparePipeCuts([machined],r,pipeIntersections([machined],r),margins),/подсветки/);
});
test('A shared pipe path requires a deliberate choice on the same board and keeps the original machining',()=>{
 const previous={x:200,y:400,w:50,h:50,kind:'rect',fromX:false,fromY:false};
 const base={...panel,blank_cutouts:[previous]};
 const items=[base,{...base,item_id:'a:top',elevation_mm:2040}];
 const r={...room,features:[pipe,{...pipe,id:'b',offset:1890}]};
 const before=structuredClone(items),rows=pipeIntersections(items,r);
 assert.equal(rows.length,4);
 const choices=new Map(rows.map(({key},i)=>[key,{gap:i%2?7:4,diameter:8}]));
 assert.throws(()=>preparePipeCuts(items,r,rows,choices));
 for(const p of choices.values())p.together=true;
 const {items:next,details}=preparePipeCuts(items,r,rows,choices);
 assert.equal(details.length,2);
 for(const d of details){
  assert.equal(d.keys.length,2);
  assert.equal(d.cut.r,4);assert.equal(d.cut.y,114);
  assert.equal(d.cut.h,145);assert.equal(d.cut.w,69);
 }
 assert.equal(pipeIntersections(next,r).length,0);
 for(const item of next){
  assert.deepEqual(item.blank_cutouts[0],previous);
  assert.equal(item.assistant_carcass.spec.cutouts.bottom.length,2);
  assert.equal(item.assistant_carcass.spec.cutouts.top.length,2);
 }
 choices.get(rows[0].key).diameter=6;
 assert.throws(()=>preparePipeCuts(items,r,rows,choices),/одинаковый диаметр/);
 assert.deepEqual(before,items);
});
test('A plain detached vertical board can be cut but an installed opening leaf stays protected',()=>{
 const r={...room,features:[{...pipe,elevation:120,height:160}]};
 const face={...panel,blank_axis:'front',height:600,depth:18,z:-1491};
 const standalone={...face,assistant_carcass:null};
 const make=it=>{
  const rows=pipeIntersections([it],r);
  return preparePipeCuts([it],r,rows,new Map([[rows[0].key,2]])).items[0];
 };
 assert.equal(pipeIntersections([make(standalone)],r).length,0);
 assert.throws(()=>make(face),/недоступен/);
});
test('an installed confirmat needs room on the side of the screw head',()=>{
 const l={...panel,item_id:'a:left',name:'Боковина',blank_axis:'side',width:18,height:1800,x:-309};
 const j={joint_part:'confirmat',host_blank_id:l.item_id,joined_panel_id:panel.item_id,rotation:0,position:{x:-300,y:9,z:-1300}};
 const parts=[l,panel],wall=approachGaps(parts,room,parts,[j]);
 assert.equal(wall[0].gap,1682);assert.equal(wall[0].obstacle,'Стена D');
 const other={...l,item_id:'b:left',assistant_carcass:{name:'Комод'},x:-427};
 const gaps=approachGaps([...parts,other],room,parts,[j]);
 assert.equal(gaps[0].gap,100);
 assert.equal(accessMessages(gaps,90).length,0);
 assert.match(accessMessages(gaps,115)[0].message,/Комод/);
 const roof={...panel,item_id:'a:top',elevation_mm:2582};
 const vert={...j,host_blank_id:roof.item_id,joined_panel_id:l.item_id,joint_roll_deg:-90,position:{x:0,y:2582,z:-1200}};
 const roofGaps=approachGaps([roof,l],room,[roof,l],[vert]);
 assert.equal(roofGaps[0].gap,0);assert.match(accessMessages(roofGaps)[0].message,/Потолок/);
});

test('bit extension clears a shallow shelf while a wide chuck touches the next panel or the floor',()=>{
 const side={...panel,item_id:'a:left',name:'Боковина',blank_axis:'side',width:18,height:1800,x:-309};
 const screw={joint_part:'confirmat',host_blank_id:side.item_id,joined_panel_id:panel.item_id,rotation:0,position:{x:-300,y:100,z:-1300}};
 const shelf={...panel,name:'Полка',item_id:'a:shelf',x:-338,width:40,elevation_mm:117};
 const list=[side,panel,shelf];
 const check=(diameter,tip)=>approachGaps(list,room,list,[screw],{diameter,tip})[0];
 assert.equal(check(0,0).gap,1682);
 assert.equal(check(32,0).gap,1682);
 assert.equal(check(36,20).gap,20);
 assert.equal(check(36,20).obstacle,'Полка');
 assert.equal(check(36,45).gap,1682);
 assert.equal(check(210,45).obstacle,'Пол');
 assert.equal(check(210,45).gap,45);
 assert.throws(()=>check(-5,0),/диаметр/);
});

function drawer(id,z,rotation){
 const d=rotation===0?1:-1;
 const face={item_id:id+':drawer-0-0-face',module_type:'blank',name:'Шуфляда',width:400,depth:18,height:120,x:0,z,elevation_mm:500,rotation,assistant_carcass:{group_id:id,spec:{}}};
 return [face,{...face,item_id:id+':drawer-0-0-side-left',x:d*-190,z:z-d*260,depth:500,width:18}];
}
test('real cam and screw axes rotate with the installed two-section wardrobe',()=>{
 const pair={top:'cam_dowel',bottom:'confirmat'};
 const spec=wardrobeSpec({width:1000,height:2200,depth:500,sections:2,sectionShelves:[2,3],back:false,
  thickness:18,joints:pair,dividerJoints:[pair]});
 const built=buildCarcass(spec,{idPrefix:'q'});
 for(const rotation of [0,90,180,270]){
  const items=placeCarcass(built,{x:220,z:310,rotation,elevation_mm:90})
    .map(i=>({...i,assistant_carcass:{group_id:'q',spec}}));
  const lines=approachGaps(items,room,items);
  const {marks}=mountingMarks(items);
  const cups=[...marks.values()].flat().filter(m=>m.name.includes('Ø15'));
  assert.equal(cups.length,6);
  const top=items.find(p=>p.item_id==='q:top');
  const cup=marks.get(top.item_id).find(m=>m.name.includes('Ø15'));
  assert.equal(cup.r,7.5);
  const nearby={kind:'rect',x:cup.u+6,y:cup.v-2,w:4,h:4,fromX:false,fromY:false};
  assert.match(openingWarning(top,nearby,[cup]),/чашка эксцентрика/);
  assert.equal(lines.filter(r=>r.kind==='Эксцентрик').length,6);
  assert.equal(lines.filter(r=>r.kind==='Конфирмат').length,6);
  assert.equal(lines.filter(r=>r.obstacle==='Пол'&&r.gap===90).length,2);
 }
});
test('two opposing drawers can stay extended, with the second limited to the remaining distance',()=>{
 const items=[...drawer('a',-300,0),...drawer('b',300,180)],before=structuredClone(items);
 const entries=new Map(items.map(p=>[p.item_id,{group:new THREE.Group()}]));
 const m=new WardrobeMotion();
 m.show('a');m.toggleDrawer('0-0');m.pin(items,room);m.show('b');
 assert.equal(m.pinned.size,1);
 const contact=clearanceSession(items,entries,room,m).drawer('0-0');
 assert.ok(contact.time>0&&contact.time<.5);
 m.toggleDrawer('0-0',contact.time);m.step(1,true);m.pose(entries,items);
 const z=i=>entries.get(items[i].item_id).group.position.z;
 assert.ok(Math.abs(z(0)-.11)<1e-6);
 assert.ok(Math.abs(z(2)-z(0)-.018)<1e-5);
 assert.deepEqual(items,before);
 m.reconcile(items,{...room,height:2601});m.pose(entries,items);
 assert.equal(m.pinned.size,0);assert.equal(z(0),-.3);assert.equal(z(2),.3);
});
test('a bare opening stays unobstructed until a door leaf and hinge are specified',()=>{
 const f={kind:'door',wall:'d',offset:1050,width:900,height:2300,projection:0,elevation:0};
 assert.equal(roomDoorPose(f,room),null);
 const door={...f,door_leaf:{hinge:'start',angle:90,thickness:36}};
 const pose=roomDoorPose(door,room);
 assert.equal(pose.x,-1550);assert.ok(Math.abs(pose.z+450)<1e-5);
 const items=drawer('c',-780,0).map(p=>({...p,x:p.x-1550}));
 const m=new WardrobeMotion();m.show('c');
 assert.equal(clearanceSession(items,null,{...room,features:[f]},m).drawer('0-0'),null);
 const contact=clearanceSession(items,null,{...room,features:[door]},m).drawer('0-0');
 assert.match(contact.obstacle,/Межкомнатная дверь/);
 assert.ok(contact.time>.6&&contact.time<.9);
});
