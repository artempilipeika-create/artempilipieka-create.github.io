import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../backend/v2/cabinet_assets/planner/vendor/three.module.js';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {planReadyLayout} from '../../backend/v2/cabinet_assets/planner/wardrobe-ready-layouts.mjs';
import {msDefault} from '../../backend/v2/cabinet_assets/planner/modus-ms161.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {defaultFitting,nativeFittings} from '../../backend/v2/cabinet_assets/planner/wardrobe-fittings.mjs';
import {WardrobeMotion} from '../../backend/v2/cabinet_assets/planner/wardrobe-motion.mjs';
import {clearanceSession} from '../../backend/v2/cabinet_assets/planner/wardrobe-clearance.mjs';
import {auditOpenings} from '../../backend/v2/cabinet_assets/planner/opening-audit.mjs';
import {groupAccess} from '../../backend/v2/cabinet_assets/planner/coupe-access.mjs';
import {slidingLayout,slidingParts,slidingNotice} from '../../backend/v2/cabinet_assets/planner/coupe-travel.mjs';
import {upperLiftComparison,upperLiftPlan} from '../../backend/v2/cabinet_assets/planner/kitchen-loft-hardware.mjs';
import {msProfiles} from '../../backend/v2/cabinet_assets/planner/modus-profiles.mjs';
const room={width:5000,depth:3400,height:2700,features:[]};
function fixture({variant='115595',rotation=0,section=1,pattern='01',locked=false,profile='161'}={}){
 const coupeMS161={...msDefault(),profile,finish:msProfiles[profile].tones[0],pattern,leaves:[...pattern].map(()=>[{kind:profile==='128'?'board':'wood',mm:null}])};
 if(locked)coupeMS161.travel=coupeMS161.leaves.map(()=>[0,0]);
 const {fields:f}=planReadyLayout({...newWardrobe(),width:1800,depth:600,height:2200,coupeMS161},{id:'couple'});
 delete f.drawerBanks;delete f.shelfChoices;delete f.shelfLevels;delete f.rods;
 f.sectionShelves=[1,1,1];f.dividerPositions=[583,1163];
 const fit=defaultFitting(variant,{section,level:0});
 if(!variant.startsWith('123'))fit.travelMm=400;
 f.fittings=[fit];
 const spec=wardrobeSpec(f),position={x:0,z:0,elevation_mm:0,rotation};
 const built=buildCarcass(spec,{idPrefix:'qa'}),meta={group_id:'qa',spec,position};
 const items=placeCarcass(built,position).map(it=>({...it,assistant_carcass:meta}));
 const top=items.find(it=>it.item_id==='qa:top');
 const m=new WardrobeMotion();m.show('qa');
 const session=clearanceSession(items,null,room,m);
 return {items,built,m,top,session,id:fit.id};
}
test('Both Modus tracks use the real handed position and travel stops at every cabinet rotation',()=>{
 for(const rotation of [0,90,180,270]){
  for(const variant of ['115595','115596']){
   const {items,id,session}=fixture({rotation,variant}),before=structuredClone(items);
   const report=groupAccess(items)[0],r=session.pullout(id);
   assert.deepEqual(r.coupeTarget.shift,report.shift);
   assert.equal(r.travel,400);assert.equal(r.contact,null);
   assert.match(slidingNotice(r.coupeTarget),/Проём/);
   assert.equal(auditOpenings({room,items}).rows[0].contact,false);
   assert.deepEqual(items,before);
  }
  const {items,id,session}=fixture({rotation,variant:'115597'});
  const blocked=session.pullout(id);
  assert.ok(blocked.contact&&blocked.travel<400);
  assert.equal(blocked.coupeTarget.status,'error');
  assert.match(blocked.contact.obstacle,/купе|MS/);
  assert.ok(auditOpenings({room,items}).issues.some(issue=>issue.message.includes('400 мм')));
 }
});
test('Restricted track travel also limits private trial boxes, without production geometry',()=>{
 const {items,id,session,built,m}=fixture({locked:true}),before=nativeFittings(items);
 const r=session.pullout(id);
 assert.deepEqual(r.coupeTarget.shift,[0,0]);
 assert.ok(r.travel>0&&r.travel<400);
 assert.equal(session.trialStroke(built.fittings[0].box,400).travel,0);
 const clear=structuredClone(items);
 for(const it of clear)delete it.assistant_carcass.spec.fittings;
 const trial=clearanceSession(clear,null,room,m).trialStroke(built.fittings[0].box,400);
 assert.equal(trial.travel,r.travel);assert.ok(trial.contact);
 assert.equal(trial.fit,undefined);assert.deepEqual(before,nativeFittings(items));
});
test('Hardware extends after sliding, retracts before sliding back and can be parked for a neighbour',()=>{
 const {m,items,id,session}=fixture(),r=session.pullout(id),before=structuredClone(items);
 m.setPullout(r.fit,r.travel,r.coupeTarget);
 const group=new THREE.Group(),kit=group.slidingKit=new THREE.Group();
 for(let door=0;door<2;door++){
  const mesh=new THREE.Group();mesh.userData.modus={door};kit.add(mesh);
 }
 const entries=new Map([['qa:top',{group}]]);
 let time=0;
 const step=()=>{const moving=m.step(time+=50);m.pose(entries,items);return moving;};
 step();step();
 assert.ok(m.coupePose.some(Boolean));assert.equal(m.pullouts.get(id).current,0);
 for(let i=0;i<60&&step();i++);
 assert.deepEqual(m.coupePose,r.coupeTarget.shift);assert.equal(m.pullouts.get(id).current,400);
 assert.ok(kit.visible);assert.ok(kit.children.some(x=>x.position.x!==0));
 assert.ok(m.pin(items,room));assert.equal(m.pinned.get('qa').pullouts.get(id).current,400);
 m.show('qa');assert.throws(()=>m.returnHardware('other'));
 assert.ok(m.returnHardware(id));step();step();
 assert.deepEqual(m.coupePose,r.coupeTarget.shift);assert.ok(m.pullouts.get(id).current>0);
 for(let i=0;i<60&&step();i++);
 assert.equal(m.coupeTarget,null);assert.ok(m.coupePose.every(n=>n===0));
 assert.ok(!kit.visible);assert.deepEqual(items,before);
});
test('A VENTO sweep uses the real opening and can be interrupted during lowering',()=>{
 const {m,id,session}=fixture({variant:'123799'});
 const check=session.vento(id,0,90);
 assert.ok(check.contact&&check.degrees<90);
 assert.equal(check.coupeTarget.status,'error');
 m.setVento(id,check.degrees,check.coupeTarget);
 m.step(0,true);
 assert.equal(m.vento.get(id).current,check.degrees);
 m.close();m.step(50,true);
 assert.equal(m.vento.get(id).current,0);assert.equal(m.id,null);assert.equal(m.coupeTarget,null);
 const free=fixture({variant:'123799',section:0});
 assert.equal(free.session.vento(free.id,0,90).degrees,90);
});
test('The door is halted first if another item crosses its path',()=>{
 const {top,items,m,id,session}=fixture();
 const r=session.pullout(id),layout=slidingLayout(top);
 const [i,dx]=r.coupeTarget.shift.map((n,i)=>[i,n]).find(([,x])=>x!==0);
 const parts=slidingParts(layout).filter(p=>p.i===i&&p.name.startsWith('Стойка'));
 const side=parts[dx>0?1:0],x=(dx>0?side.hi[0]:side.lo[0])+dx*.4,z=(side.lo[2]+side.hi[2])/2;
 const stop={item_id:'stop',name:'Препятствие',module_type:'blank',rotation:0,elevation_mm:100,width:10,height:1200,depth:3,x:top.x+x,z:top.z+z};
 const hit=clearanceSession([...items,stop],null,room,m).pullout(id);
 assert.equal(hit.travel,0);assert.ok(hit.coupeTarget.interrupted);
 assert.equal(hit.contact.targetId,'stop');assert.ok(Math.abs(hit.coupeTarget.shift[i])<Math.abs(dx));
});
test('Moving envelopes cover both tracks, 15 profile recipes and 2–5 leaves',()=>{
 for(const profile of Object.keys(msProfiles)){
  for(const pattern of ['01','010','0110','01010']){
   const {top,session,id}=fixture({profile,pattern});
   const {coupeTarget}=session.pullout(id);
   const layout=slidingLayout(top),parts=slidingParts(layout,coupeTarget.shift);
   assert.equal(coupeTarget.shift.length,pattern.length);
   for(const p of parts){
    assert.ok(p.lo.every(Number.isFinite)&&p.hi.every(Number.isFinite));
    assert.ok(p.lo.every((v,k)=>v<p.hi[k]));
   }
  }
 }
});
test('Gas spring comparison uses the installed formula per leaf and states height or force deficits',()=>{
 const u={height:450,leaves:3,side:'left',opening:'lift',springSide:'both',
  liftMass:{density:710,glassG:120,handleG:40,profileG:100,extraG:50}};
 const before=structuredClone(u),table=upperLiftComparison(u,1400);
 assert.equal(table.length,6);assert.ok(table.some(p=>p.valid));
 for(const entry of table){
  assert.equal(entry.rows.length,3);
  for(const row of entry.rows){
   const choice=upperLiftPlan({...u,spring:entry.article},row.width);
   assert.equal(!!choice,!row.issue);
   if(choice){
    assert.equal(choice.needed,row.needed);assert.equal(choice.count,row.count);
    assert.equal(choice.mass,row.mass);
   }
  }
 }
 assert.deepEqual(before,u);assert.notEqual(table[0].rows[0].mass,table[0].rows[1].mass);
 const low=upperLiftComparison({...u,height:200},1400);
 assert.ok(low.every(p=>!p.valid&&p.rows[0].issue.includes('мм')));
 const heavy=upperLiftComparison({...u,liftMass:undefined,massKg:18},1400);
 assert.ok(heavy.every(p=>!p.valid&&p.rows[0].issue.includes('Н')));
});
