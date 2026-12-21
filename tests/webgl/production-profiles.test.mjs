import test from 'node:test';
import assert from 'node:assert/strict';
import {kitchenProfile,mergeKitchenSettings,productProfile,useSettings,newKitchenSettings,newSettings} from '../../backend/v2/cabinet_assets/planner/case-settings.mjs';
import {KITCHEN_PLANNING_DEFAULTS as base,kitchenManualOverrides,projectKitchenFields,startKitchenPlanning} from '../../backend/v2/cabinet_assets/planner/kitchen-planning.mjs';
import {kitchenFields,kitchenSpec,kitchenModels} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {applyKitchenParameters,saveKitchen,standardFields} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {baseWardrobeDoors} from '../../backend/v2/cabinet_assets/planner/wardrobe-door-layout.mjs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {drawerSections} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawers.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {checkedGaps,standardGaps} from '../../backend/v2/cabinet_assets/planner/facade-gaps.mjs';

const g={side:2,top:2.5,bottom:3,between:4};
const prefs={...base,plinth:65,plinthHeight:150,worktopThickness:38,facadeGaps:{upper:g},
 lowerHinge:'71B3550',upperBack:'overlay',builds:{lower:{bottom:'confirmat_dowel'},upper:{topFit:'overlay',top:'cam_dowel'}}};
const project=()=>{
 const state={room:{width:5000,height:2700,depth:3600,setup_complete:true},items:[]};
 return new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,
  selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
};
test('named kitchen applies all groups, keeps dimensions, and edits remain in one order',()=>{
 const profile=kitchenProfile({...prefs,room:{height:2560},name:'private',upperLine:2150});
 const before=structuredClone(profile);
 for(const k of ['name','room','lowerHeight','apron','upperLine','upperHeight'])assert.ok(!(k in profile));
 const copy=mergeKitchenSettings({...base,lowerHeight:890,apron:580},'production',profile);
 assert.equal(copy.apron,580);assert.equal(copy.lowerHeight,890);
 assert.equal(copy.plinthHeight,150);assert.equal(copy.plinth,65);
 assert.equal(copy.builds.upper.topFit,'overlay');assert.equal(copy.builds.upper.top,'cam_dowel');
 assert.equal(copy.builds.lower.bottom,'confirmat_dowel');assert.equal(copy.lowerHinge,'71B3550');
 copy.upperBack='perimeter';copy.upperBackOffset=18;
 const upper=projectKitchenFields(kitchenFields('wall-swing'),copy,{height:2700});
 assert.equal(upper.backMount.layout,'perimeter');assert.equal(upper.backMount.offset,18);
 assert.deepEqual(upper.facadeGaps,g);
 copy.facadeGaps.upper.side=4;copy.builds.upper.top='confirmat';
 assert.deepEqual(profile,before);
 assert.equal(mergeKitchenSettings(copy,'production',profile).upperBack,'overlay');
});
test('only new products use the default and old category defaults still work',t=>{
 const old=globalThis.MF_CASE_DEFAULTS;
 t.after(()=>{globalThis.MF_CASE_DEFAULTS=old;});
 const saved=kitchenProfile(prefs),existing=project();
 existing.state.kitchenParameters={...base,plinth:43};
 globalThis.MF_CASE_DEFAULTS=[{product:'kitchen',part:'case',settings:{...saved.case,plinth:15}}];
 assert.equal(newKitchenSettings(base).plinth,15);
 globalThis.MF_CASE_DEFAULTS.push({product:'kitchen',part:'production',settings:saved});
 const fresh=project();
 const firstModule=standardFields(fresh,'wall-swing');
 assert.deepEqual(firstModule.facadeGaps,g);
 assert.equal(fresh.state.kitchenParameters,undefined);
 startKitchenPlanning(existing);startKitchenPlanning(fresh);
 assert.equal(existing.state.kitchenParameters.plinth,43);
 assert.equal(fresh.state.kitchenParameters.plinth,65);
 fresh.state.kitchenParameters.upperBack='perimeter';
 assert.equal(newKitchenSettings(base).upperBack,'overlay');
 assert.deepEqual(newSettings({},newWardrobe()),newWardrobe());
});
test('upper groove is applied to an assembled kitchen and an individual exception survives',()=>{
 const a=project(),settings=kitchenProfile(prefs);
 const first=mergeKitchenSettings({...base,upperTop:'open'},'production',settings);
 applyKitchenParameters(a,first,true);
 const add=x=>saveKitchen(a,{fields:standardFields(a,'wall-swing'),rowPosition:{x,z:-1150,rotation:0,elevation_mm:1460}});
 const one=add(-900),two=add(-250);
 const read=id=>a.items.find(it=>it.item_id===id+':left').assistant_carcass.spec;
 assert.ok(!read(one).backMount);
 const next={...first,upperBack:'perimeter',upperBackOffset:18};
 applyKitchenParameters(a,next,true);
 assert.equal(read(one).backMount.layout,'perimeter');
 assert.equal(read(two).backMount.offset,18);
 a.select(one+':left');
 const before=kitchenFields('wall-swing',read(one)),fields={...before,backMount:null,facadeGaps:{...g,side:1}};
 fields.kitchenOverrides=kitchenManualOverrides(before,fields);
 saveKitchen(a,{current:selectedCarcass(a),fields});
 applyKitchenParameters(a,{...next,apron:550},true);
 assert.ok(!read(one).backMount);
 assert.equal(read(one).facadeGaps.side,1);
 assert.equal(read(two).backMount.layout,'perimeter');
 assert.equal(read(two).facadeGaps.side,2);
 assert.equal(settings.case.upperBack,'overlay');
});
test('actual leaves, cut sizes and new drawers use their own gaps',()=>{
 const f={...kitchenFields('base-swing'),swing:'pair',handle:'none',facadeGaps:g};
 const s=kitchenSpec(f),[a,b]=baseWardrobeDoors(s);
 assert.equal(a.left,g.side);assert.equal(b.left-a.left-a.width,g.between);
 assert.equal(s.width-b.left-b.width,g.side);assert.equal(a.bottom,g.bottom);
 assert.equal(s.height-a.height-a.bottom,g.top);
 assert.deepEqual(a.cut,{length:a.height,width:a.width});
 assert.deepEqual(kitchenFields('base-swing',s).facadeGaps,g);
 buildCarcass(s);
 const d=kitchenSpec({...kitchenFields('base-drawer-unit'),facadeGaps:g,handle:'none'});
 const bank=drawerSections(d,[d.width-2*d.thickness])[0];
 const [low,high]=bank.faces;
 assert.equal(low.width,d.width-2*g.side);
 assert.equal(low.y,g.bottom);assert.equal(high.y-low.y-low.height,g.between);
 assert.equal(d.height-high.y-high.height,g.top);
 buildCarcass(d);
 const gola=kitchenSpec({...f,handle:'118124'});
 assert.equal(gola.height-baseWardrobeDoors(gola)[0].height-baseWardrobeDoors(gola)[0].bottom,30);
 assert.throws(()=>checkedGaps({...g,side:1.25}));
 assert.deepEqual(baseWardrobeDoors(kitchenSpec({...f,facadeGaps:standardGaps})),baseWardrobeDoors(kitchenSpec({...f,facadeGaps:null})));
});
test('wardrobe preferences preserve actual dimensions, section count and manual decisions',()=>{
 const original=productProfile({...newWardrobe(),topFit:'overlay',facadeGaps:g,assembly:{visibleLeft:true},
  savedHinges:{overlay:'71B3550'},savedSystems:{internal:'legrabox-inner-m'}});
 const before=structuredClone(original);
 const f=useSettings({...newWardrobe(),width:920,height:2140,depth:590,sections:2,sectionShelves:[2,3]},'production',original);
 assert.deepEqual([f.width,f.height,f.depth,f.sectionShelves],[920,2140,590,[2,3]]);
 assert.equal(f.topFit,'overlay');assert.equal(f.assembly.visibleLeft,true);
 assert.deepEqual(wardrobeSpec(f).facadeGaps,g);
 f.facadeGaps.side=4;f.savedSystems.internal='slimbox-inner';f.assembly.visibleLeft=false;
 assert.deepEqual(original,before);
});

test('all kitchen module types build with fractional reveals and fixed fitting constraints',()=>{
 for(const {id} of kitchenModels){
  const built=buildCarcass(kitchenSpec({...kitchenFields(id),facadeGaps:g}));
  assert.ok(built.parts.length>0,id);
  if(id==='wall-dryer'){
   const door=built.doors[0],bottom=built.spec.elevation+door.bottom;
   assert.deepEqual(built.hingeLocations.map(h=>h.y-bottom),[130,door.height-130]);
  }
 }
});
