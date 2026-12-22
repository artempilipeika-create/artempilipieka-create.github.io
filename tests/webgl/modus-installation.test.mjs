import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {prepareAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {projectKitchenFields,KITCHEN_PLANNING_DEFAULTS as defaults,normalizeKitchenPlanning} from '../../backend/v2/cabinet_assets/planner/kitchen-planning.mjs';

export const options=(sku,mount)=>({sku,mount,color:'A25',light:sku!=='KB 93'});

export function sample(id,setting,{count=1,spacing=600}={}){
 const room={width:5000,height:2700,depth:3600,setup_complete:true};
 const prefs=normalizeKitchenPlanning({...defaults,
  upperHandle:{...defaults.upperHandle,article:'none'}});
 const state={room,items:[],kitchenParameters:prefs};
 const adapter=new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,selected:()=>null,
  select(){},refresh(){},material:()=>null});
 for(let i=0;i<count;i++){
  const fields=projectKitchenFields({...kitchenFields(id)},prefs,room);
  if(setting.article){
   fields.handle=setting.article;
   fields.handlePosition={edge:'bottom',from:'center',offset:0,inset:50,install:setting.install};
   fields.orientation='horizontal';
  }else fields.kitchenModusFit=setting;
  if(setting.side==='left')fields.swing='right';
  if(setting.sku?.startsWith('TW '))fields.materials.front='a1b4ed64-96fa-4a40-a3e3-48eb09f3e716';
  const spec=kitchenSpec(fields);
  const plan=prepareAssistantPlan(adapter,{action:'create',spec},{
   id:'e3deb71a-909e-4075-96b6-4870b5b0110'+i,cabinetName:'Test '+i,
   defaultMaterial:fields.materials.body,bodyMaterialId:fields.materials.body,frontMaterialId:fields.materials.front,
   rowPosition:{x:(i-(count-1)/2)*spacing,z:-800,rotation:0,elevation_mm:spec.elevation}});
  state.items.push(...plan.items);
 }
 const materials={};
 for(const item of state.items){
  const t=item.blank_thickness_mm;
  const id=item.body_variant_id??='a1b4ed64-96fa-4a40-a3e3-48eb09f3e7'+String(t).padStart(2,'0');
  materials[id]={variant_id:id,name:t===3?'ЛХДФ 3 мм':'ЛДСП '+t+' мм',thickness:t,article:'Test '+t};
 }
 return {scene:{schema_version:2,...state},materials};
}

import {nativeDocument} from '../../backend/v2/constructor_native.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mountedPlan,verticalPlan,fixingHeights} from '../../backend/v2/cabinet_assets/planner/modus-runs.mjs';
import {cutAxes,pitches,insetPlan,installedProduct} from '../../backend/v2/cabinet_assets/planner/modus-install.mjs';
import {replacementPlan} from '../../backend/v2/cabinet_assets/planner/modus-replace.mjs';
import {doorHandle} from '../../backend/v2/cabinet_assets/planner/wardrobe-door-hardware.mjs';
import {pullBoxes} from '../../backend/v2/cabinet_assets/planner/kitchen-openings.mjs';
import {ledSchedule} from '../../backend/v2/cabinet_assets/planner/modus-kitchen.mjs';
import {groovedBoxes} from '../../backend/v2/cabinet_assets/planner/wardrobe-edge-pulls.mjs';
import pulls from '../../backend/v2/cabinet_assets/planner/pull-catalogue.mjs';

const settings={
 rt:{article:'RT 200 A26',install:{kind:'pitch',pitch:64}},
 rp:{article:'RP 02 × 200 A25',install:{kind:'cut',length:245,end:22,step:100}},
 tw:{article:'TW 06 A26',install:{kind:'inner',length:175,offset:65}},
 outer:{article:'TW 06 A26',install:{kind:'outer'}},
 row:{sku:'KB 96',color:'A25',ends:['plain','plain'],light:true},
};
const payload=async data=>JSON.parse(await nativeDocument({...data,name:'Test',exportedAt:'2026-01-01T00:00:00.000Z',editableB3d:true}));

for(const k of ['rt','rp','tw','outer'])test('Modus mounting to station · '+k,async()=>{
 const data=sample('wall-swing',settings[k]),doc=await payload(data);
 const h=doc.items.find(r=>r.modus_pull);assert.deepEqual(h.modus_install,settings[k].install);
 assert.equal(doc.minimum_importer,'9.9.94');
 const panel=data.scene.items.find(i=>i.item_id.includes(':door-'));
 const p=doorHandle(panel);
 assert.equal(pullBoxes(panel,null,[]).length,1);
 if(k==='rt')assert.deepEqual(p.part.fix,[68,132]);
 if(k==='rp')assert.deepEqual(p.part.fix,[22,89,156,223]);
 if(k==='tw'){
  assert.equal(p.span,171);assert.equal(p.x,152.5);assert.equal(p.y,28);
  assert.equal(doc.items.find(r=>r.blank?.edge_grip).blank.edge_grip.groove_depth_mm,11);
  const a=panel.width/2;
  const boxes=groovedBoxes([-a,0,-9],[a,panel.height,9],panel,panel.blank_edge_pull);
  assert.equal(boxes.length,5);
  assert.equal(boxes.filter(([lo,hi])=>lo[0]<=p.x-a&&hi[0]>=p.x-a).every(([lo])=>lo[1]>=28),true);
 }
 if(k==='outer')assert.equal(p.span,panel.width-3.4);
});
test('RT alternatives come from each model and never resize it',()=>{
 for(const [key,pitch] of [[200,64],[450,224],[600,384],[1000,768]]){
  const p=pulls['RT '+key+' A26'];assert.deepEqual(pitches(p),[p.pitch,pitch]);
  const q=installedProduct(p,{kind:'pitch',pitch});
  assert.equal(p.length,q.length);assert.equal(q.fix[1]-q.fix[0],pitch);
 }
 assert.throws(()=>installedProduct(pulls['RT 600 A26'],settings.rt.install));
});
test('RP custom axes stay symmetric, cuts stay in the stock',()=>{
 assert.deepEqual(cutAxes({length:544,step:250,end:22}),[22,272,522]);
 assert.throws(()=>cutAxes({length:3101,step:250,end:22}));
 assert.throws(()=>cutAxes({length:250,step:32,end:125}));
 assert.throws(()=>insetPlan(settings.tw,240));
});
test('Lower KB joins only touching surfaces with matching ends and stock',async()=>{
 const data=sample('base-swing',settings.row,{count:2});
 const joined=mountedPlan(data.scene.items);
 assert.equal(joined.runs.length,1);
 assert.equal(joined.runs[0].p.span,1200);
 const doc=await payload(data);
 assert.equal(doc.items.flatMap(r=>r.blank?.modus_components??[]).length,1);
 assert.equal(mountedPlan(sample('base-swing',settings.row,{count:2,spacing:605}).scene.items).runs.length,2);
 const long=mountedPlan(sample('base-swing',settings.row,{count:7}).scene.items);
 assert.equal(long.runs.length,2);assert.equal(long.runs[0].p.span,3600);
 assert.equal(long.runs[1].jointLeft,true);
});
test('LED splits each diffuser and marks only, with the selected outlet at the end',()=>{
 const x=ledSchedule(2780,2,2000,'right');
 assert.deepEqual(x.joints,[2000]);assert.deepEqual(x.pieces,[2000,780]);
 assert.deepEqual(x.outlets.map(p=>p.x),[2780,2780]);assert.match(x.note,/по месту/);
 assert.equal(ledSchedule(4000,1,4000).joints.length,0);
});
test('KB vertical axes avoid adjacent shelves, missing peer and gap errors are explicit',()=>{
 const fit={sku:'KB 81',side:'left',color:'A25'};
 const data=sample('tall-appliance',fit).scene.items;
 const id=data[0].assistant_carcass.group_id;
 assert.ok(verticalPlan(data,id,fit).warnings.length);
 const axes=fixingHeights(2200,[[100,118],[600,618]]);
 assert.ok(axes.length>=5&&axes.every(y=>!(y>=65&&y<=153||y>=565&&y<=653)));
});
test('Mass change preserves individual exceptions and never jumps to another size',()=>{
 const {scene}=sample('wall-swing',settings.rt);
 const b=scene.items.find(i=>i.item_id.includes(':door-'));
 const a=replacementPlan(scene.items,'black','A21');
 assert.equal(doorHandle(b).article,'RT 200 A26');
 assert.equal(doorHandle(a.items.find(i=>i.item_id===b.item_id)).article,'RT 200 A21');
 assert.equal(doorHandle(a.items.find(i=>i.item_id===b.item_id)).part.pitch,64);
 const n=replacementPlan(scene.items,'A26','A25');
 assert.equal(n.changes.length,0);assert.ok(n.skipped.length);
 for(const i of scene.items)i.assistant_carcass.spec.kitchenOverrides=['handle'];
 assert.equal(replacementPlan(scene.items,'black','A21').changes.length,0);
});

test('KB 81 reads the real neighbouring cabinet and catches the wrong gap',()=>{
 const fit={sku:'KB 81',side:'left',color:'A25'};
 function plan(spacing){
  const pair=sample('tall-storage',fit,{count:2,spacing}).scene.items;
  const id=pair.at(-1).assistant_carcass.group_id;
  return verticalPlan(pair,id,fit);
 }
 assert.match(plan(630).note,/зазор 30 мм/);
 assert.ok(plan(620).warnings.some(msg=>msg.includes('20 мм')));
});
test('Production defaults supply the lower profile, LED outlet and a different upper grip',()=>{
 const prefs=normalizeKitchenPlanning({...defaults,
  lowerKB:{sku:'KB 96',light:true,color:'A25',feed:'right'},
  upperHandle:{...defaults.upperHandle,edge:'bottom',...settings.rt}});
 const fields=id=>projectKitchenFields(kitchenFields(id),prefs,{height:2700});
 const lower=kitchenSpec(fields('base-swing'));
 assert.deepEqual(lower.kitchenModusFit,{...settings.row,feed:'right'});
 const upper=fields('wall-swing');
 assert.equal(upper.handle,settings.rt.article);
 assert.deepEqual(upper.handlePosition.install,settings.rt.install);
});

import {modusLabel,pullCaption} from '../../backend/v2/cabinet_assets/planner/pull-catalogue.mjs';
import {kitchenHandleLabel} from '../../backend/v2/cabinet_assets/planner/kitchen-handles.mjs';
test('Installed captions agree with drilling, cut lengths and the saved notch',()=>{
 const label=h=>kitchenHandleLabel(h.article,null,h.install);
 assert.match(label(settings.rt),/шаг 64 мм/);
 assert.doesNotMatch(label(settings.rt),/96/);
 assert.match(modusLabel('RT 600 A26'),/448 \/ 384/);
 assert.match(modusLabel('RT 600 A26',null),/шаг 448 мм/);
 assert.equal(pullCaption(settings.rp),label(settings.rp));
 assert.match(label(settings.rp),/245 мм/);
 assert.doesNotMatch(label(settings.rp),/200/);
 assert.match(label(settings.tw),/вырез 175 мм/);
});
