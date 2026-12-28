import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../backend/v2/cabinet_assets/planner/vendor/three.module.js';
import {worldPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {fittingSweep} from '../../backend/v2/cabinet_assets/planner/swing-view.mjs';
import {planFitting} from '../../backend/v2/cabinet_assets/planner/wardrobe-fittings.mjs';
import {jointPath} from '../../backend/v2/cabinet_assets/planner/joint-path.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {WardrobeMotion} from '../../backend/v2/cabinet_assets/planner/wardrobe-motion.mjs';
import {clearanceSession,jointOptions} from '../../backend/v2/cabinet_assets/planner/wardrobe-clearance.mjs';
function fixture(rotation=0,extra={}){
 const f={width:600,height:2140,depth:600,thickness:18,sections:1,sectionShelves:[1],back:true,clearLayout:true,
  shelfLevels:[[{mode:'floor',mm:680}]],front:{swing:'left',offset:90,hinges:{'door-left':{article:'112595',manual:true}}},
  fittings:[{section:0,level:1,variant:'113950',id:'hook',offset:0,travelMm:400}],
  drawerBanks:[{kind:'internal',layout:'equal',gap:30,faces:[{height:null},{height:null},{height:null}]}],...extra};
 const spec=wardrobeSpec(f),group_id='qa',built=buildCarcass(spec,{idPrefix:group_id});
 const position={x:0,z:0,elevation_mm:0,rotation};
 const items=placeCarcass(built,position).map(i=>({...i,assistant_carcass:{spec,group_id,position}}));
 const motion=new WardrobeMotion();motion.show(group_id);motion.step(0,true);
 const room={width:6000,height:2800,depth:6000};
 return {items,motion,room,built,spec,session:clearanceSession(items,null,room,motion)};
}
const drawer='drawer:0-0',door='door:qa:door-left',hanger='pullout:hook';
const lift={section:0,level:1,variant:'123793',id:'lift',offset:0};
test('Three full extension drawers and a typed stroke move together, pause, return, and keep source coordinates',()=>{
 for(const rotation of [0,90,180,270]){
  const {motion:m,items,room,session}=fixture(rotation),before=structuredClone(items);
  const keys=jointOptions(items,m).filter(r=>r.kind!=='door').map(r=>r.token);
  const plan=session.joint(keys);
  assert.equal(plan.moves.length,4);assert.equal(plan.limit,1);assert.equal(plan.contact,null);
  const entries=new Map(items.map(p=>[p.item_id,{group:new THREE.Group()}]));
  m.beginJoint(plan,items,room);
  m.step(0);assert.equal(m.step(70),true);
  assert.equal(m.jointTravel('0-1'),25);
  assert.equal(m.pullouts.get('hook').current,20);
  m.seekJoint(.4,true);m.pose(entries,items);
  for(const k of ['0-0','0-1','0-2']){
   for(const part of ['side-left','side-right','face','bottom']){
    const id='qa:drawer-'+k+'-'+part,it=items.find(i=>i.item_id===id);
    const group=entries.get(id).group,delta=worldPoint({x:0,z:200},rotation);
    assert.ok(Math.abs(group.position.x*1000-it.x-delta.x)<1e-5);
    assert.ok(Math.abs(group.position.z*1000-it.z-delta.z)<1e-5);
   }
  }
  assert.equal(m.pullouts.get('hook').current,160);
  assert.equal(entries.get('qa:top').group.children.filter(c=>c.userData.pulloutEnvelope).length,1);
  m.finishJoint();assert.equal(m.step(0,true),false);m.pose(entries,items);
  assert.equal(m.joint,null);assert.equal(m.pullouts.size,0);
  assert.equal(entries.get('qa:top').group.children.length,0);
  assert.equal(m.degrees('qa:door-left'),90);assert.deepEqual(items,before);
 }
});
test('Closing door meets the simultaneously extending drawer before either finishes at every rotation',()=>{
 for(const angle of [0,90,180,270]){
  const {motion:m,items,room,session}=fixture(angle);
  assert.equal(session.drawer('0-0'),null);
  const leaf=items.find(p=>p.item_id==='qa:door-left');
  assert.equal(session.swing(leaf,90,0).degrees,0);
  const plan=session.joint([drawer,door,hanger]);
  assert.ok(plan.limit>.23&&plan.limit<.24);
  assert.equal(plan.contact.sourceKey,drawer);
  assert.equal(plan.contact.otherKey,door);
  assert.ok(plan.contact.point.every(Number.isFinite));
  m.beginJoint(plan,items,room);m.step(0,true);
  assert.equal(m.contact,plan.contact);
  assert.equal(m.degrees(leaf.item_id),90-90*plan.limit);
  assert.equal(m.jointTravel('0-0'),500*plan.limit);
  assert.equal(m.pullouts.get('hook').current,400*plan.limit);
  m.seekJoint(1,true);assert.equal(m.joint.current,plan.limit);
  m.seekJoint(.1,true);assert.equal(m.contact,null);
  m.close();m.step(0,true);assert.equal(m.joint,null);assert.equal(m.id,null);
 }
});
test('Pantograph and pullouts stop together at a real obstacle and remaining travel stays unavailable',()=>{
 const {items,room,motion:m}=fixture(0,{fittings:[lift]});
 const stop={item_id:'neighbor',module_type:'blank',elevation_mm:0,x:0,z:520,rotation:0,depth:20,height:620,width:340,name:'Соседняя секция'};
 const session=clearanceSession([...items,stop],null,room,m);
 const plan=session.joint([drawer,'vento:lift']);
 assert.ok(plan.limit>0&&plan.limit<1);
 assert.equal(plan.contact.targetId,'neighbor');
 m.beginJoint(plan,items,room);m.step(0,true);
 assert.equal(m.vento.get('lift').current,90*plan.limit);
 assert.equal(m.jointTravel('0-0'),500*plan.limit);
 m.finishJoint();m.step(0,true);assert.equal(m.vento.size,0);
});
test('Two moving fronts are checked against the actual shared geometry, including the opening lift',()=>{
 const {items,room,motion:m,session}=fixture(0,{surround:{upper:{height:450,leaves:1,opening:'lift',side:'left'}}});
 m.defaultDegrees=0;
 const doors=jointOptions(items,m).filter(o=>o.kind==='door');
 assert.equal(doors.length,2);
 const plan=session.joint(doors.map(o=>o.token));
 assert.ok(plan.limit>0);
 m.beginJoint(plan,items,room);m.step(0,true);
 for(const d of doors)assert.equal(m.degrees(d.key),d.end*plan.limit);
});
test('A parked multi-drawer pose blocks the next cabinet and is cleared by editing the scene',()=>{
 const {motion:m,items,room,session}=fixture();
 m.beginJoint(session.joint([drawer,'drawer:0-1']),items,room);m.step(0,true);
 const next=fixture(180),secondary=next.items.map(it=>({...it,z:it.z+1250,item_id:it.item_id.replace('qa:','other:'),
  assistant_carcass:{...it.assistant_carcass,group_id:'other'}}));
 const all=[...items,...secondary];
 assert.equal(m.pin(all,room),true);
 m.show('other');m.step(0,true);
 const blocked=clearanceSession(all,null,room,m).drawer('0-0');
 assert.ok(blocked?.time>0&&blocked.time<1);
 m.reconcile(all,room);assert.equal(m.pinned.size,1);
 m.reconcile(all,{...room,depth:6800});assert.equal(m.pinned.size,0);assert.equal(m.id,null);
});
test('No stroke, no single selection and no sequencing bypass for sliding doors',()=>{
 const {motion:m,items,session}=fixture();
 assert.throws(()=>session.joint([drawer]),/два/);
 assert.throws(()=>session.joint(['pullout:unknown',drawer]),/недоступен/);
 m.toggleDrawer('0-1');assert.throws(()=>session.joint([drawer,hanger]),/исходное/);
 const blank=fixture(0,{fittings:[{section:0,level:1,variant:'113950',id:'x',offset:0}]});
 assert.ok(!jointOptions(blank.items,blank.motion).some(v=>v.kind==='pullout'));
 items[0].assistant_carcass.spec.coupeMS161={};assert.equal(jointOptions(items,m).length,0);
});
test('Before installation the active questionnaire checks the selected companion without editing the saved cabinet',()=>{
 const {built,spec}=fixture(0,{fittings:undefined});
 const ui={previewBuilt:built,mode:{value:'create'}},before=JSON.stringify(spec);
 const candidate=planFitting(spec,{section:0,level:1,variant:'113950',id:'trial',offset:0,travelMm:400},built.installedLevels);
 const {together,options}=fittingSweep(ui,90);
 assert.ok(options.some(r=>r.token===drawer));
 const ok=together(candidate,drawer);
 assert.equal(ok.limit,1);assert.equal(ok.moves.length,2);
 const obstructed=together(candidate,door);
 assert.ok(obstructed.limit>0&&obstructed.limit<1);
 assert.equal(obstructed.contact.otherKey,door);
 assert.equal(JSON.stringify(spec),before);
});
test('Linear pairs use relative speed and the contact point is moved back into room coordinates',()=>{
 const make=(key,d)=>({kind:'drawer',key,token:key,label:key,end:d,start:0,translation:[0,0,d],initial:[key]});
 const plan=jointPath([make('front',120),make('rear',300)],(a,b,v)=>{
  assert.deepEqual(v,[0,0,180]);return {time:.5,point:[0,2,100]};
 });
 assert.equal(plan.limit,.5);assert.deepEqual(plan.contact.point,[0,2,160]);
});
