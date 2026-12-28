import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {footPlan,footPositions,addFoot,editFoot,nativeFeet,panelFeet} from '../../backend/v2/cabinet_assets/planner/wardrobe-feet.mjs';
import {wardrobeSpec,newWardrobe} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {changeFootRow} from '../../backend/v2/cabinet_assets/planner/wardrobe-floor-ui.mjs';
import {wardrobeDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {prepareAssistantPlan,selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {DEFAULT_MATERIALS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {worldPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {previewMounts,openingAlerts,hitOpening} from '../../backend/v2/cabinet_assets/planner/panel-opening-hardware.mjs';

const basic=(width=900,feet={})=>({...newWardrobe(),width,height:2000,depth:600,sectionShelves:[2],
 feet:{article:'86505',front:80,rear:50,...feet}});
const spec=(...args)=>wardrobeSpec(basic(...args));
const pos=(s,k)=>footPositions(s).find(p=>p.key===k);
test('Corner references survive width and depth changes and restore the exact automatic output',()=>{
 let s=spec(800);
 assert.equal(footPlan(s).length,4);
 const original=structuredClone(s);
 s.feet=editFoot(s,'rr',{x:77.5,z:68},{side:true});
 assert.equal(pos(s,'rf').x,77.5);assert.equal(pos(s,'lr').z,50);
 s.width=960;s.depth=710;
 assert.equal(footPlan(s).length,6);
 assert.equal(pos(s,'rr').p.x,402.5);assert.equal(pos(s,'rr').p.z,-287);
 assert.equal(pos(s,'mf').p.x,0);
 changeFootRow(s.feet,'rear',63);
 assert.equal(pos(s,'rr').z,63);assert.equal(pos(s,'lr').z,63);assert.equal(pos(s,'mr').z,63);
 assert.equal(pos(s,'rr').x,77.5);
 s.feet=editFoot(s,'rf',null);s.feet=editFoot(s,'rr',null);
 changeFootRow(s.feet,'rear',50);s.width=800;s.depth=600;
 assert.deepEqual(s,original);
});
test('Mounting margins, plinth clips, side returns and intersections are guarded',()=>{
 const s=spec();
 assert.throws(()=>editFoot(s,'lf',{x:40}),/край/);
 assert.throws(()=>editFoot(s,'lr',{z:400}),/четверти/);
 assert.throws(()=>editFoot(s,'lr',{x:65.05}),/координаты/);
 assert.throws(()=>editFoot(s,'lf',{z:90}),/цоколь/);
 assert.throws(()=>editFoot(s,'extra1',{x:47,z:80}),/пересекаются/);
 assert.throws(()=>editFoot(s,'extra1',{x:150,z:60}),/цоколь/);
 assert.throws(()=>editFoot({...s,cutouts:{bottom:[{}]}},'lf',{x:75}),/панел/);
 assert.throws(()=>editFoot(spec(900,{toeReturns:'left'}),'lf',{x:75}),/боковом/);
 assert.equal(s.feet.positions,undefined);
 const free=spec(900,{toeMode:'none'});
 free.feet=editFoot(free,'lf',{z:90});
 assert.equal(pos(free,'lf').z,90);
 const a=addFoot(s),b=addFoot({...s,feet:a.feet});
 assert.equal(footPlan({...s,feet:b.feet}).length,8);
 assert.deepEqual(editFoot({...s,feet:b.feet},b.key,null),a.feet);
 assert.deepEqual(editFoot({...s,feet:a.feet},a.key,null),s.feet);
});
test('M6 remains on the host axis and avoids existing joint holes. Decorative offsets follow the rotated outline',()=>{
 const s=spec(750,{article:'118779',front:50});
 s.joints={top:'confirmat',bottom:'confirmat'};
 assert.throws(()=>editFoot(s,'lf',{z:70}),/присадкой/);
 assert.throws(()=>editFoot(s,'lf',{x:20}),/привязана/);
 s.feet=editFoot(s,'lf',{z:90});
 assert.equal(pos(s,'lf').p.host,'left');assert.equal(pos(s,'lf').z,90);
 const d=spec(900,{article:'113003',front:10,rear:10});
 assert.equal(footPlan(d).length,5);
 d.feet=editFoot(d,'rr',{x:48.5,z:38});
 assert.equal(pos(d,'rr').x,48.5);assert.equal(pos(d,'rr').z,38);
 assert.equal(pos(d,'rf').z,10);
 d.feet=editFoot(d,'c',{x:405,z:350});
 assert.equal(pos(d,'c').p.x,-45);assert.equal(pos(d,'c').p.z,-50);
});
for(const width of [750,900])for(const article of ['118779','113003'])
test('Extra supports use the catalogue height and the drilled host at width '+width+' for '+article,()=>{
 const m6=article==='118779';
 const s=spec(width,{article,front:m6?50:10,rear:m6?50:10});
 if(m6)s.joints={top:'confirmat',bottom:'confirmat'};
 const before=structuredClone(s.feet),n=footPlan(s).length;
 if(m6){
  assert.throws(()=>editFoot(s,'extra1',{axis:'l',z:70}),/присадкой/);
  assert.throws(()=>editFoot(s,'extra1',{axis:'l',z:50}),/пересекаются/);
  if(width<800)assert.throws(()=>editFoot(s,'extra1',{axis:'m',z:150}),/ось/);
 }
 const first=addFoot(s,'r');
 s.feet=first.feet;
 const p=pos(s,first.key);
 if(m6){assert.equal(p.p.host,'right');assert(p.lockX);}
 else {assert(p.p.centre);assert.notEqual(p.p.article,article);}
 const second=addFoot(s,width>800?'m':'l');s.feet=second.feet;
 assert.equal(footPlan(s).length,n+2);
 const state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
 const adapter=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>null,select(){},refresh(){},material:()=>null});
 const {next:items}=prepareAssistantPlan(adapter,{action:'create',spec:s},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,
  frontMaterialId:DEFAULT_MATERIALS.front_variant_id,rowPosition:{rotation:90,x:0,z:0,elevation_mm:0}});
 const out=nativeFeet(items);
 if(process.env.MF_FEET_TEST_OUTPUT)writeFileSync(process.env.MF_FEET_TEST_OUTPUT+'-'+article+'-'+width,JSON.stringify({schema_version:2,room:state.room,items}));
 assert.equal(out.length,n+2);
 assert.equal(out.filter(o=>o.article===article).length,m6?n+2:4);
 s.feet=editFoot(s,second.key,null);s.feet=editFoot(s,first.key,null);
 assert.deepEqual(s.feet,before);
});
for(const rotation of [0,90,180,270])test('Saved, drawn, bound and exported manual supports rotate with the cabinet at '+rotation,()=>{
 const f=basic(),s=wardrobeSpec(f);
 s.feet=editFoot(s,'lr',{x:90.5,z:61});
 s.feet=addFoot(s).feet;
 f.feet=s.feet;
 assert.deepEqual(wardrobeSpec(f),s);
 const built=buildCarcass(s,{idPrefix:'foot'});
 const part=built.parts.find(p=>p.key==='bottom');
 const marks=previewMounts(built,part).points;
 assert.equal(marks.filter(p=>p.name==='опора 86505').length,7);
 const {svg}=wardrobeDrawing(built,'feet',0,null,null,{editFeet:true,footKey:'lr'});
 assert.equal(svg.match(/data-move-foot=/g).length,7);
 const state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
 const adapter=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
 const plan=prepareAssistantPlan(adapter,{action:'create',spec:s},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,
  frontMaterialId:DEFAULT_MATERIALS.front_variant_id,rowPosition:{rotation,x:0,z:0,elevation_mm:0}});
 state.items=plan.next;
 const bottom=state.items.find(i=>i.item_id.endsWith(':bottom'));
 adapter.select(bottom.item_id);
 const current=selectedCarcass(adapter);assert.deepEqual(current.metadata.spec.feet,f.feet);
 const local=panelFeet(bottom,state.items),out=nativeFeet(state.items);
 assert.equal(out.length,7);assert.equal(local.length,7);
 assert.equal(local[1].x,-359.5);assert.equal(local[1].z,-239);
 const moved=worldPoint(local[1],rotation);
 assert.equal(out[1].position.x,bottom.x+moved.x);assert.equal(out[1].position.z,bottom.z+moved.z);
 assert.equal(out[1].article,'86505');
 const saved=structuredClone(state.items),bottomCopy=saved.find(item=>item.item_id===bottom.item_id);
 const mark=marks.find(p=>p.name==='опора 86505'&&p.u>150&&p.v>150);
 assert(mark);
 bottomCopy.blank_cutouts=[{kind:'circle',x:mark.u-5,y:mark.v-5,w:10,h:10,fromX:false,fromY:false}];
 assert(openingAlerts(saved).some(row=>row.item===bottomCopy&&row.message.includes('опора 86505')));
 assert(hitOpening([[1,1],[9,1],[9,5],[1,5]],{u:10,v:3,r:1}));
 assert(!hitOpening([[1,1],[9,1],[9,5],[1,5]],{u:10,v:3,r:.6}));
 if(process.env.MF_FEET_TEST_OUTPUT&&rotation===90)writeFileSync(process.env.MF_FEET_TEST_OUTPUT,JSON.stringify({schema_version:2,room:state.room,items:state.items}));
 state.items=prepareAssistantPlan(adapter,{action:'update',spec:wardrobeSpec({...f,width:1050})},{}).next;
 assert.equal(nativeFeet(state.items).length,7);
});
