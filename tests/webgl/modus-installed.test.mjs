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
  fields.kitchenModusFit=setting;
  if(setting.side==='left')fields.swing='right';
  if(setting.sku.startsWith('TW '))fields.materials.front='a1b4ed64-96fa-4a40-a3e3-48eb09f3e716';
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
import {panelProfiles,boardProfileCuts,fittedParts,golaOutline} from '../../backend/v2/cabinet_assets/planner/wardrobe-door-hardware.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {msPlan,msDefault,tracks} from '../../backend/v2/cabinet_assets/planner/modus-ms161.mjs';
import {clearOpening} from '../../backend/v2/cabinet_assets/planner/modus-opening.mjs';
import {surroundLayout} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround.mjs';

test('independent trim combinations keep rails within the measured opening',()=>{
 for(const pattern of Object.values(tracks).flat()){
  for(const left of ['strip','angle'])for(const top of ['strip','angle']){
   const kit={...msDefault(),pattern,returns:{left,right:'angle',top,bottom:'strip'},leaves:[...pattern].map(()=>[{kind:'wood',mm:null}])};
   const p=msPlan(3250,2420,kit);
   assert.equal(p.B,3150-(left==='strip'?18:100));
   assert.equal(p.T,2402-(top==='strip'?18:100));
   assert.equal(p.lines[0].length,p.B);
   assert.ok(p.opening.panels.every(v=>v.length<=2780&&v.x>=0&&v.y>=0&&v.x+v.w<=3250&&v.y+v.h<=2420));
   for(const a of p.opening.panels)for(const b of p.opening.panels)if(a!==b)
     assert.ok(['x','y','z'].some((k,i)=>a[k]+a[['w','h','d'][i]]<=b[k]||b[k]+b[['w','h','d'][i]]<=a[k]));
  }
 }
 assert.throws(()=>clearOpening(550,2100,{left:'angle'}),/500/);
});

test('applied RTS uses a real insert and a floor-based handle centre',()=>{
 const r=msDefault(),pull={side:'right',height:1010,offset:112,color:'A26',sku:'RTS 02'};
 r.returns={bottom:'angle'};r.pulls=[null,pull];
 const p=msPlan(1800,2400,r);
 assert.equal(p.pulls[0].y+50,910);
 for(const sku of ['RTS 03','RTS 04']){
  r.pulls[1]={...pull,sku};assert.throws(()=>msPlan(1800,2400,r),/TSL/);
 }
 r.pulls[1]={...pull,sku:'RTS 01',offset:14};assert.throws(()=>msPlan(1800,2400,r),/стойку/);
 r.pulls[1]={...pull,height:1245};
 r.leaves[1]=[{kind:'wood',mm:null},{kind:'glass',mm:null}];
 assert.throws(()=>msPlan(1800,2400,r),/стыка/);
});

for(const sku of ['KB 92','KB 96','KB 81','KB 82','TW 08','TW 09']){
 const tw=sku.startsWith('TW'),vertical=sku.startsWith('KB 8');
 test(sku+' saves, fits and exports the installed profile',async()=>{
  const id=vertical?'tall-appliance':tw?'wall-swing':'base-drawer-unit';
  const fit={sku,color:tw?'A26':'A25',...(vertical?{side:'left',compensator:'A26'}:tw?{}:{ends:['cornerInside','plain']})};
  const {scene,materials}=sample(id,fit);
  const items=JSON.parse(JSON.stringify(scene.items));
  const spec=items[0].assistant_carcass.spec;
  const rows=items.flatMap(it=>fittedParts(it,items));
  assert.equal(rows[0].sku,sku);
  assert.deepEqual(kitchenFields(id,spec).kitchenModusFit,fit);
  if(vertical){
   assert.equal(surroundLayout(spec).width,spec.width+30);
   assert.equal(rows[1].sku,'KB 80');assert.equal(rows[1].span,580);
  }else if(tw){
   const door=items.find(i=>i.item_id.endsWith(':door-left'));
   assert.equal(door.depth,16);assert.equal(rows[0].glassHeight,door.height-1.3);
   assert.equal(door.height,spec.height-3-(sku==='TW 08'?11:40));
  }else{
   const side=items.find(i=>i.item_id.endsWith(':left'));
   const cuts=boardProfileCuts(side,items);
   assert.ok(cuts.every(r=>r.depth===25));
   assert.deepEqual(cuts.map(r=>r.high-r.low),sku==='KB 96'?[74.5,57.5]:[72,57]);
   assert.ok(golaOutline(side.depth,side.height,cuts).some(r=>r.arc));
   assert.equal(rows[0].span,spec.width-(sku==='KB 96'?26:0));
   assert.equal(rows[0].mitre,sku==='KB 96'?null:'left');
  }
  const doc=JSON.parse(await nativeDocument({scene,materials,name:'Test',exportedAt:'2026-01-01T00:00:00.000Z',editableB3d:true}));
  assert.deepEqual(doc.items.flatMap(i=>i.blank?.modus_components??[]).map(a=>a.sku),rows.map(a=>a.sku));
  assert.ok(!doc.items.some(i=>i.wardrobe_gola_mount||i.wardrobe_profile));
 });
}

for(const side of ['left','right']){
 test('KB 82 clears the cabinet fronts, column stays centered · '+side,async()=>{
  for(const id of ['tall-storage','tall-fridge','tall-cargo','tall-appliance']){
   const {scene,materials}=sample(id,{sku:'KB 82',color:'A25',side});
   const base=scene.items.find(i=>i.item_id.endsWith(':bottom'));
   const dir=side==='left'?-1:1;
   const body=base.assistant_carcass.spec;
   const [rail]=fittedParts(base,scene.items);
   assert.equal(rail.x,dir*(body.width/2+30));
   const faces=scene.items.filter(i=>i.blank_axis==='front'&&!i.item_id.includes(':mezz-'));
   assert.ok(faces.length);
   for(const a of faces){
    const space=body.width/2-(dir*(a.x-base.x)+a.width/2);
    assert.ok(space>=20.49, a.item_id);
   }
   const doc=JSON.parse(await nativeDocument({scene,materials,name:'Test',editableB3d:true}));
   const column=doc.items.find(i=>i.cargo_face_id);
   if(id==='tall-cargo')assert.equal(column.position.x,base.x);
  }
 });
}
