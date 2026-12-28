import test from 'node:test';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {leafRevealDraft} from '../../backend/v2/cabinet_assets/planner/facade-gaps.mjs';
import {baseWardrobeDoors} from '../../backend/v2/cabinet_assets/planner/wardrobe-door-layout.mjs';
import {pullSetting,applyPullOverride} from '../../backend/v2/cabinet_assets/planner/handle-groups.mjs';
import {reverseSingleLeaf} from '../../backend/v2/cabinet_assets/planner/wardrobe-door-ui.mjs';
import {rowPulls,alignRowPulls} from '../../backend/v2/cabinet_assets/planner/wardrobe-row.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {prepareAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {lockVisibleHinges} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinge-ui.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';

const fresh=()=>({...newWardrobe(),width:980,height:2100,front:{swing:'pair',offset:90}});
function put(fields,name){
 const state={room:{width:4200,depth:3600,height:2700,setup_complete:true},items:[]};
 const adapter=new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,selected:()=>null,select(){},refresh(){},material:()=>null});
 const plan=prepareAssistantPlan(adapter,{action:'create',spec:wardrobeSpec(fields)},{rowPosition:{x:0,z:0,elevation_mm:fields.elevation??0,rotation:90}});
 if(process.env.MF_FRONT_TEST_DIR)writeFileSync(process.env.MF_FRONT_TEST_DIR+'/'+name+'.json',JSON.stringify({...state,schema_version:2,items:plan.next}));
 return plan.next;
}
test('An individual reveal overrides a single side. Group changes retain independent overrides',()=>{
 const f={...fresh(),facadeGaps:{side:2,top:2,bottom:3,between:4}};
 assert.throws(()=>wardrobeSpec(leafRevealDraft(f,['door-left'],{left:4})),/чашки/);
 const custom=leafRevealDraft(f,['door-left'],{left:1,right:3.5,bottom:4});
 const group=leafRevealDraft(custom,['door-left','door-right'],{top:6});
 const [left,right]=baseWardrobeDoors(wardrobeSpec(group));
 assert.equal(left.left,1);assert.equal(right.left-left.left-left.width,5.5);
 assert.equal(left.bottom,4);assert.equal(right.bottom,3);
 assert.equal(left.height+left.bottom,2094);assert.equal(right.height+right.bottom,2094);
 assert.equal(f.front.reveals,undefined);assert.equal(custom.front.reveals['door-left'].top,undefined);
 assert.throws(()=>leafRevealDraft(f,['door-left'],{top:2.25}),/зазор/);
 const restored=leafRevealDraft(custom,['door-left'],{left:null,right:null,bottom:null});
 assert.deepEqual(restored,f);
 put(group,'group');
});
test('Floor cover varies by leaf without changing the saved plinth',()=>{
 const f={...fresh(),feet:{article:'86505',front:80,rear:50,floorGap:10}};
 const custom=leafRevealDraft(f,['door-left'],{floorGap:0});
 const [left,right]=baseWardrobeDoors(wardrobeSpec(custom));
 assert.equal(left.bottom,1.5);assert.equal(right.bottom,-50);
 assert.equal(left.bottom+left.height,right.bottom+right.height);
 put(custom,'floor');
 delete f.feet.floorGap;
 const single=leafRevealDraft(f,['door-left'],{floorGap:12});
 const [first,second]=baseWardrobeDoors(wardrobeSpec(single));
 assert.equal(first.bottom,-48);assert.equal(second.bottom,1.5);
 put(single,'floor-one');
 assert.throws(()=>baseWardrobeDoors(wardrobeSpec(leafRevealDraft(f,['door-left'],{floorGap:75}))),/зазор/);
});
test('One door keeps its fitted offsets on hinge-side reversal',()=>{
 const f=fresh();f.front.swing='left';f.width=480;
 const draft=leafRevealDraft(f,['door-left'],{left:3.5,top:5});
 reverseSingleLeaf(draft,'right',473);
 assert.deepEqual(draft.front.reveals,{'door-right':{left:3.5,top:5}});
 put(draft,'flipped');
});
test('Locking an entire leaf preserves the computed axes and leaves its neighbour free',()=>{
 const f=fresh(),axes=buildCarcass(wardrobeSpec(f),{idPrefix:'axis-test'}).hingeLocations;
 const locked=lockVisibleHinges(f,axes,'door-left');
 const left=axes.filter(h=>h.key==='door-left');
 assert.ok(left.length>1);
 assert.deepEqual(locked.front.hinges['door-left'].lockedAxes,left.map(h=>h.fromBottom));
 assert.equal(locked.front.hinges['door-right']?.lockedAxes,undefined);
 assert.equal(f.front.hinges,undefined);
 put(locked,'locked');
});
test('A common handle axis across units leaves unselected pulls alone and rolls back on conflict',()=>{
 const cabinets=[0,1].map(i=>{
  const fields={...fresh(),elevation:i*100,height:2100-i*300};
  for(const leaf of baseWardrobeDoors(wardrobeSpec(fields))){
   applyPullOverride(fields,leaf,null,pullSetting(leaf,'11723',950+i*200));
  }
  return {fields};
 });
 const row={cabinets},items=rowPulls(row);
 assert.equal(items.length,4);
 alignRowPulls(row,[items[0].id,items[3].id],1010);
 assert.deepEqual(rowPulls(row).map(p=>p.height),[1010,950,1150,1010]);
 const before=structuredClone(row);
 assert.throws(()=>alignRowPulls(row,[items[0].id,items[3].id],2000));
 assert.deepEqual(row,before);
 put(cabinets[0].fields,'aligned-one');put(cabinets[1].fields,'aligned-two');
});
