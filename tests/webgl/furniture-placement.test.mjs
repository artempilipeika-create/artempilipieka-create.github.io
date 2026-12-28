import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {furniture,lineAt,snapFurniture,shiftFurniture,toePlan,sharedPostPlan,commonUpperPlan,roofRun} from '../../backend/v2/cabinet_assets/planner/furniture-placement.mjs';
import {nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {rotateShortcut,quarterTurn} from '../../backend/v2/cabinet_assets/planner/mobility.mjs';
import {Interaction} from '../../backend/v2/cabinet_assets/planner/interaction.mjs';
import {cabinetEnvelope} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround.mjs';
import {distributeWidths,resizeFurniture,alignFurniture,positionFurniture,distances,magneticShift} from '../../backend/v2/cabinet_assets/planner/furniture-placement.mjs';
import {selectedCarcass,prepareAssistantPlan} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {newDresser,syncDresser} from '../../backend/v2/cabinet_assets/planner/dresser-layout.mjs';
import {surroundLayout} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround.mjs';
import {worldPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {DEFAULT_MATERIALS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {resizeBodyEdge} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround-ui.mjs';
import {duplicateSection} from '../../backend/v2/cabinet_assets/planner/wardrobe-section-presets.mjs';
import {editPartition} from '../../backend/v2/cabinet_assets/planner/wardrobe-partition.mjs';

test('Mirror a section keeping its locked side, full copy leaves the input intact',()=>{
 const f=editPartition({...newWardrobe(),width:1600,sections:2,sectionShelves:[1,0]},{section:0,level:0}).fields;
 Object.assign(f.nicheSplits[0],{leftWidth:300,lockedLeft:true});
 const orig=structuredClone(f);
 assert.equal(duplicateSection(f,0,1,true).fields.nicheSplits[1].lockedRight,300);
 assert.equal(duplicateSection(f,0,1).fields.nicheSplits[1].leftWidth,300);
 assert.deepEqual(f,orig);
});

function scenario(dresser=false,r=0,sections=1){
 const state={room:{width:5000,depth:5000,height:2700,setup_complete:true},items:[]};
 const a=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
 for(const [i,x] of [-1000,0,1260].entries()){
  const f=dresser&&i===2?newDresser():{...newWardrobe(),width:1000,sections,sectionShelves:Array(sections).fill(0),height:1900,depth:i===2?429:579,front:{swing:'pair',offset:90}};
  if(f.dresser){f.depth=429;syncDresser(f);}
  f.feet={article:'86502',front:80,rear:60};
  if(i<2&&sections===1)Object.assign(f.feet,{left:'side',right:'side'});
  const spec=wardrobeSpec(f),box=surroundLayout(spec);
  const position={...worldPoint({x,z:-2500+box.depth/2},r),rotation:r,elevation_mm:0};
  state.items=prepareAssistantPlan(a,{action:'create',spec},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,frontMaterialId:DEFAULT_MATERIALS.front_variant_id,drawerMaterialId:DEFAULT_MATERIALS.body_variant_id,rowPosition:position}).next;
 }
 return a;
}
const dump=(name,a,items)=>{if(process.env.MF_TEST_OUTPUT)writeFileSync(process.env.MF_TEST_OUTPUT+'/'+name+'.json',JSON.stringify({schema_version:2,room:a.room,items}));};

test('Edge sizing keeps body top when raising bottom and respects upper lock',()=>{
 const f={...newWardrobe(),width:900,height:2000};
 const g=resizeBodyEdge(f,'bottom',1900);
 assert.equal(g.elevation,100);
 assert.equal(g.height,1900);
 assert.equal(f.height,2000);
 assert.equal(resizeBodyEdge(g,'left',970).width,970);
 assert.throws(()=>resizeBodyEdge(g,'bottom',2100),/на полу/);
 f.surround={upper:{height:400,heightLock:'body'}};
 assert.throws(()=>resizeBodyEdge(f,'top',2100),/зафиксирована/);
});
for(const r of [0,90,180,270])test('Right edge anchors width after rotation '+r,()=>{
 const a=scenario(false,r),[first]=furniture(a.items);
 a.state.items=first.parts;a.select(first.parts[0].item_id);
 const plan=prepareAssistantPlan(a,{action:'update',spec:wardrobeSpec({...first.spec,width:900})},{widthAnchor:'right'});
 assert.equal(furniture(plan.next)[0].right,first.right);
});

for(const r of [0,90,180,270])test('Common upper cabinet is a separate editable assembly at '+r,()=>{
 const a=scenario(false,r),[first,second,other]=furniture(a.items);
 const original=structuredClone(a.items),ids=[second.id,first.id];
 const base=roofRun(a.items,ids);
 assert.equal(base.width,2000);
 assert.equal(base.elevation,first.pos.elevation_mm+first.box.height);
 const plan=commonUpperPlan(a,a.items,ids,{height:460,front:'four',shelves:1,atSeams:true});
 assert.equal(plan.spec.width,2000);assert.equal(plan.spec.sections,2);
 assert.deepEqual(plan.widths,[973,973]);
 assert.deepEqual(plan.next.slice(0,a.items.length),original);
 const cabinet=furniture(plan.next).at(-1);
 assert.equal(cabinet.left,first.left);assert.equal(cabinet.right,second.right);
 assert.equal(cabinet.back,first.back);assert.equal(cabinet.r,r);
 assert.equal(cabinet.parts.filter(p=>p.blank_axis==='front').length,4);
 assert.equal(cabinet.parts.filter(p=>p.item_id.includes(':shelf-')).length,2);
 const shifted=commonUpperPlan(a,a.items,ids,{height:470,width:1800,depth:550,dx:50,dz:15,sections:1});
 const u=furniture(shifted.next).at(-1);
 assert.equal(u.left,first.left+50);assert.equal(u.back,first.back+15);
 assert.throws(()=>commonUpperPlan(a,a.items,[second.id,other.id]),/соседние/);
 assert.throws(()=>commonUpperPlan(a,a.items,ids,{height:1200}),/потолка/);
 assert.throws(()=>commonUpperPlan(a,plan.next,ids));
 assert.deepEqual(a.items,original);
 a.state.items=JSON.parse(JSON.stringify(plan.next));a.select(cabinet.parts[0].item_id);
 const selected=selectedCarcass(a);
 assert.equal(selected.metadata.group_id,plan.id);
 const next=prepareAssistantPlan(a,{action:'update',spec:wardrobeSpec({...plan.spec,sectionShelves:[1,0]})});
 assert.equal(next.items[0].assistant_carcass.group_id,plan.id);
 assert.deepEqual(JSON.parse(JSON.stringify(next.next.filter(p=>p.assistant_carcass.group_id!==plan.id))),JSON.parse(JSON.stringify(original)));
 if(!r)dump('common-upper',a,plan.next);
});

test('R works in different layouts, never overrides editing, IME or modifier shortcuts',()=>{
 const key={code:'KeyR',key:'к'};
 assert.equal(rotateShortcut(key),true);
 assert.equal(rotateShortcut({key:'R'}),true);
 for(const name of ['repeat','ctrlKey','metaKey','altKey','shiftKey','isComposing','defaultPrevented'])
  assert.equal(rotateShortcut({...key,[name]:true}),false);
 assert.equal(rotateShortcut({...key,target:{isContentEditable:true}}),false);
 assert.equal(rotateShortcut({...key,target:{closest:()=>({})}}),false);
});

test('Main scene rotates the complete selected wardrobe with one history command',()=>{
 const a=scenario(),unit=furniture(a.items)[0];
 a.state.items=unit.parts;a.select(unit.parts.find(p=>p.blank_axis==='front').item_id);
 const original=structuredClone(a.items),commands=[];
 const ctx={adapter:a,scene:{cabinetSelection:unit.id},change:(label,run)=>{commands.push(label);run()}};
 Interaction.prototype.rotate.call(ctx);
 assert.deepEqual(commands,['Поворот шкафа']);
 assert.ok(a.items.every(p=>p.rotation===90&&p.assistant_carcass.position.rotation===90));
 assert.equal(selectedCarcass(a).metadata.group_id,unit.id);
 assert.deepEqual(a.items.map(p=>p.body_variant_id),original.map(p=>p.body_variant_id));
});

test('Whole-millimetre distribution preserves locks and gives all remainder to eligible cabinets',()=>{
 assert.deepEqual(distributeWidths([1000,1000,1000],2850),[950,950,950]);
 assert.deepEqual(distributeWidths([1000,1000,1000],2851,[true,false,false]),[1000,925,926]);
 assert.deepEqual(distributeWidths([1000,1000,1000],2850,[true,true,false]),[1000,1000,850]);
 assert.throws(()=>distributeWidths([1000,1000],2000,[true,true]),/Разблокируйте/);
});

for(const r of [0,90,180,270])test('Moving a boundary keeps outer edges and placements follow the local wall at '+r,()=>{
 const a=scenario(false,r),[one,two,three]=furniture(a.items),ids=[one.id,two.id],before=structuredClone(a.items);
 const resized=resizeFurniture(a,a.items,ids,[940,1060]);
 const [x,y,z]=furniture(resized);
 assert.equal(x.left,one.left);assert.equal(x.right,y.left);assert.equal(y.right,two.right);
 assert.deepEqual(z.parts,three.parts);
 assert.deepEqual(x.spec.front,one.spec.front);
 assert.equal(x.spec.width,940);assert.equal(y.spec.width,1060);
 const pushed=positionFurniture(a,resized,two.id,'back',50);
 assert.equal(distances(a.room,furniture(pushed)[1]).back,50);
 assert.equal(furniture(alignFurniture(a,pushed,ids,one.id,'back'))[1].back,x.back);
 const near=magneticShift(a,a.items,[two.id],two.id,worldPoint({x:10,z:0},r),25);
 assert.equal(near.anchors.neighbour,one.id);
 assert.equal(Math.hypot(near.delta.x,near.delta.z),0);
 const gap=snapFurniture(a,a.items,three.id,two.id,1,'bodies',35);
 assert.equal(furniture(gap.next)[2].left-two.right,35);
 assert.throws(()=>resizeFurniture(a,a.items,ids,[500,150]),/2400/);
 assert.deepEqual(a.items,before);
 if(!r)dump('resized',a,resized);
});

for(const r of [0,90,180,270])test('A wall cabinet rotates as a whole, sharing a side is explicit at '+r,()=>{
 const a=scenario(false,r),[first,second,other]=furniture(a.items),ids=[first.id,second.id],before=structuredClone(a.items);
 assert.equal(a.items.filter(p=>/:left$|:right$/.test(p.item_id)).length,6);
 const turn=quarterTurn([cabinetEnvelope(first.meta)],a.room);
 const rotated=shiftFurniture(a,first.parts,[first.id],turn.dx,turn.dz,90);
 a.select(first.parts[0].item_id);
 assert.equal(furniture(rotated)[0].r,(r+90)%360);
 assert.equal(Math.hypot(turn.dx,turn.dz),200);
 const plan=sharedPostPlan(a,a.items,ids);
 assert.equal(plan.spec.width,2000);assert.deepEqual(plan.widths,[973,973]);
 assert.equal(plan.divider.blank_thickness_mm,18);
 assert.equal(plan.next.filter(p=>p.blank_axis==='front').length,6);
 assert.equal(plan.next.filter(it=>it.item_id.endsWith(':divider-0')).length,1);
 assert.deepEqual(furniture(plan.next).at(-1).parts,other.parts);
 assert.ok(nativeCarcassJoints(plan.next).some(j=>j.joined_panel_id===plan.divider.item_id));
 const inner=sharedPostPlan(a,a.items,[...ids].reverse(),'inside');
 assert.deepEqual(inner.widths,[964,964]);assert.equal(inner.spec.width,1982);
 assert.throws(()=>sharedPostPlan(a,a.items,[second.id,other.id]),/соседние/);
 assert.throws(()=>sharedPostPlan(a,a.items.map(i=>i===second.parts[0]?{...i,production_note:'Не менять'}:i),ids),/индивидуальные/);
 assert.deepEqual(a.items,before);
 if(!r)dump('shared-post',a,plan.next);
 a.state.items=JSON.parse(JSON.stringify(plan.next));
 assert.equal(selectedCarcass(a).metadata.spec.sections,2);
});
for(const rotation of [0,90,180,270])test('Snap in the closed facade plane, respect rear wall, 2780 limit and manual seam at '+rotation,()=>{
 const a=scenario(false,rotation),ids=furniture(a.items).map(u=>u.id),[one,two,three]=ids;
 const original=structuredClone(a.items);
 if(!rotation)dump('start',a,a.items);
 const snap=snapFurniture(a,a.items,three,two);
 assert.equal(snap.clearance,150);
 assert.equal(snap.step,0);
 assert.deepEqual(lineAt(furniture(snap.next),two),ids);
 assert.deepEqual(a.items,original);
 assert.throws(()=>snapFurniture(a,a.items,three,two,-1));
 assert.throws(()=>snapFurniture(a,a.items,two,three),/стен/);
 assert.throws(()=>shiftFurniture(a,a.items,[one],9900,9900));
 const backs=snapFurniture(a,a.items,three,two,1,'backs');
 assert.equal(backs.step,150);
 assert.throws(()=>toePlan(a,backs.next,ids),/линия/);
 const auto=toePlan(a,snap.next,ids);
 assert.deepEqual(auto.boards.map(b=>b.width),[1982,1000]);
 assert.equal(auto.cuts.length,3);
 const partial=toePlan(a,snap.next,ids,{breaks:[one]});
 assert.deepEqual(partial.boards.map(b=>b.width),[982,2000]);
 if(!rotation)dump('joined',a,partial.next);
 a.state.items=JSON.parse(JSON.stringify(partial.next));
 assert.throws(()=>shiftFurniture(a,a.items,[one],0,0),/общий/);
 for(const id of ids){a.select(id+':left');assert.equal(selectedCarcass(a).metadata.group_id,id);}
 const split=toePlan(a,a.items,ids,{mode:'separate'});
 assert.equal(split.cuts.length,0);
 assert.deepEqual(split.boards.map(b=>b.width),[964,964,1000]);
 const short=toePlan(a,a.items,ids,{sides:{[one]:{right:'short'},[two]:{left:'short',right:'short'}}});
 assert.equal(short.cuts.length,0);
 assert.deepEqual(short.boards.map(b=>b.width),[1982,1000]);
 assert.equal(toePlan(a,a.items,ids,{mode:'none'}).boards.length,0);
});
test('Wardrobes and floor dresser share a plinth despite a projecting top',()=>{
 const a=scenario(true),units=furniture(a.items),ids=units.map(u=>u.id);
 dump('mixed-start',a,a.items);
 const snap=snapFurniture(a,a.items,ids[2],ids[1]),after=furniture(snap.next);
 assert.equal(after[1].face,after[2].face);
 assert.equal(after[2].pos.rotation,0);
 assert.equal(after[2].spec.dresser.topOverhang,20);
 const plan=toePlan(a,snap.next,ids);
 assert.deepEqual(plan.boards.map(b=>b.width),[1982,1000]);
 assert.equal(plan.cuts.length,3);
 const mixed=toePlan(a,snap.next,ids,{breaks:[ids[0]]});
 assert.equal(mixed.boards[1].width,2000);
 assert.equal(mixed.boards[1].blank_plinth_run[1],ids[2]);
 dump('mixed',a,mixed.next);
});
test('One wardrobe, section plinths, clear and restore',()=>{
 const a=scenario(false,0,2),id=furniture(a.items)[0].id;
 const plan=toePlan(a,a.items,[id],{mode:'sections'});
 assert.deepEqual(plan.boards.map(b=>b.width),[500,500]);
 dump('section',a,plan.next);
 const empty=toePlan(a,plan.next,[id],{mode:'none'});
 assert.equal(empty.boards.length,0);
 assert.equal(toePlan(a,empty.next,[id],{mode:'whole'}).boards[0].width,1000);
});
