import test from 'node:test';
import assert from 'node:assert/strict';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {KITCHEN_PLANNING_DEFAULTS,projectKitchenFields} from '../../backend/v2/cabinet_assets/planner/kitchen-planning.mjs';
import {fitMetalDrawer,nativeMetalDrawers} from '../../backend/v2/cabinet_assets/planner/workshop-drawer-kits.mjs';

import {prepareAssistantPlan,fitSavedKitchenDrawers,selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';

const hiddenDrawer={behind:1,autoBox:true,autoPosition:true,system:'legrabox-inner-m'};
function fields(drawerSeries,changes={}){
 const f=kitchenFields('base-drawer-unit');
 return {...f,handle:'none',height:780,width:600,depth:595,drawerSeries,...changes};
}
const build=f=>buildCarcass(kitchenSpec(f),{idPrefix:'test',metalMaterialId:'board16'});
const bank=f=>build(f).drawerBanks[0];

test('independent row defaults combine AKS doors and Blum drawers without replacing special or manual hinges',()=>{
 const settings={...KITCHEN_PLANNING_DEFAULTS,lowerHinge:'71B3550',lowerDrawers:'aq'};
 const apply=(id,change={},p=settings)=>projectKitchenFields({...kitchenFields(id),...change},p,{height:2700},{feet:100});
 for(const id of ['base-swing','base-sink']){
  assert.equal(kitchenSpec(apply(id)).front.hinges['door-left'].article,'71B3550');
  assert.equal(apply(id,{kitchenOverrides:['hinge']}).hinge,'112595');
 }
 assert.equal(apply('base-corner').hinge,'79B9550');
 assert.equal(apply('base-corner',{kitchenOverrides:['hinge']}).hinge,'18845');
 assert.equal(apply('base-corner',{hinge:'65559'}).hinge,'65559');
 const saved=kitchenFields('base-corner',kitchenSpec(apply('base-corner')));
 const aks=apply('base-corner',saved,{...settings,lowerHinge:'112595'});
 assert.equal(aks.hinge,'18845');
 assert.equal(kitchenSpec(aks).front.hinges['door-'+aks.swing].article,'18845');
 for(const id of ['wall-swing','base-vitrine'])assert.equal(apply(id).hinge,kitchenFields(id).hinge);
 const mixed={...settings,lowerHinge:'112595',lowerDrawers:'legrabox'};
 assert.equal(apply('base-swing',{},mixed).hinge,'112595');
 const f=apply('base-drawer-unit',{},mixed);
 assert.equal(f.materials.drawer,undefined); // Automatic selection is per kit, not a manual override.
 assert.deepEqual(bank(f).faces.map(x=>x.metal.system),['legrabox-f','legrabox-f']);
 const stored=kitchenFields(f.id,kitchenSpec({...f,drawerPins:[true],drawerSystems:['legrabox-c'],drawerLengths:[400]}));
 const after=bank(apply(f.id,stored));
 assert.deepEqual(after.faces.map(x=>x.metal.system),['legrabox-c','aq-203']);
 assert.equal(after.faces[0].metal.kit.length,400);
});

for(const [series,largest,inside] of [['legrabox','legrabox-f','legrabox-inner-m'],['aq','aq-203','aq-inner-88'],
 ['slimbox','slimbox','slimbox-inner'],['slimbox-push','slimbox-push','slimbox-inner']]){
 test(series+' chooses the largest box, reserves a separate hidden travel and fits three Gola fronts',()=>{
  const two=fields(series,{height:720,handle:'118124'});
  assert.ok(bank(two).faces.every(f=>f.metal.system===largest));
  const pair=bank({...two,hiddenDrawer});
  assert.equal(pair.hidden.behind,1);
  assert.equal(pair.hidden.metal.system,inside);
  assert.equal(pair.faces[0].metal.system,largest);
  assert.ok(pair.faces[1].metal.y+pair.faces[1].metal.kit.height+3<=pair.hidden.y);
  const three={...two,workshop:{...two.workshop,drawers:3}};
  // With no Gola the cabinet has no front profile object at all.
  const plain=bank({...three,handle:'none'});
  assert.equal(plain.faces.length,3);
  assert.ok(plain.faces.every(f=>f.metal.y+f.metal.kit.height<=f.boxTop));
  const b=bank(three);
  assert.equal(b.faces.length,3);
  assert.ok(b.faces.every(f=>f.metal.y+f.metal.kit.height<=f.boxTop));
  assert.deepEqual(kitchenSpec(kitchenFields(two.id,kitchenSpec(three))).drawerBanks,kitchenSpec(three).drawerBanks);
 });
}

test('short runners persist on two separate boxes, fixed at the front through native placement',()=>{
 const f=fields('legrabox',{hiddenDrawer});
 const shorter={...f,drawerLengths:[400],hiddenDrawer:{...hiddenDrawer,guideLength:350}};
 const saved=kitchenSpec(shorter),again=kitchenFields(f.id,saved);
 assert.deepEqual(kitchenSpec(again).drawerBanks,saved.drawerBanks);
 const full=build(f),partial=build(again);
 assert.deepEqual(partial.parts.filter(p=>p.key.endsWith('-face')),full.parts.filter(p=>p.key.endsWith('-face')));
 assert.equal(partial.spec.depth,full.spec.depth);
 const b=partial.drawerBanks[0];
 assert.equal(b.hidden.metal.kit.length,350);
 assert.equal(b.faces[0].metal.kit.length,400);
 assert.equal(b.faces[1].metal.kit.length,full.drawerBanks[0].faces[1].metal.kit.length);
 const exportRows=built=>nativeMetalDrawers(built.items,()=>({thickness:16})).rows;
 const rows=exportRows(partial),prior=exportRows(full);
 assert.equal(rows.length,3);
 assert.match(rows[0].name,/400 мм/);
 assert.match(rows[2].name,/350 мм/);
 assert.equal(rows[0].position.z+rows[0].target.depth/2,prior[0].position.z+prior[0].target.depth/2);
 assert.throws(()=>bank({...again,depth:393,rearGap:null}),/не хватает .*мм глубины/);
});

test('manual size survives a larger opening and an impossible manual guide reports its shortfall',()=>{
 const f=fields('legrabox',{drawerSystems:['legrabox-m'],drawerPins:[true],drawerLengths:[400]});
 const b=bank({...kitchenFields(f.id,kitchenSpec(f)),height:850});
 assert.deepEqual(b.faces.map(x=>x.metal.system),['legrabox-m','legrabox-f']);
 assert.equal(b.faces[0].metal.kit.length,400);
 assert.throws(()=>fitMetalDrawer('legrabox-f',{clearDepth:450,mountWidth:564,facadeHeight:350,inside:false,guideLength:450}),/не хватает 15 мм/);
});

test('automatic position uses a free box and never installs a guide into a dryer',()=>{
 const f=fields('legrabox',{hiddenDrawer,lowerDryers:[null,'90619']});
 const b=bank(f);
 assert.equal(b.hidden.behind,0);
 assert.equal(b.faces[1].dryer,'90619');
 assert.equal(b.faces[1].metal,undefined);
 assert.throws(()=>bank({...f,lowerDryers:['90619','90619']}),/Оба фасада заняты/);
 const split=kitchenSpec(fields('legrabox')).drawerBanks[0];
 split.faces[0].height=570;split.faces[1].height=204;
 const custom=fields('legrabox',{hiddenDrawer,drawerUnitReference:{height:780,gola:false,bank:split}});
 assert.equal(bank(custom).hidden.behind,0);
 assert.throws(()=>bank({...custom,hiddenDrawer:{...hiddenDrawer,autoPosition:false}}),/не хватает/);
});

test('changing brand only rebalances a factory split, and shorter guides can reduce the box height',()=>{
 const f=fields('legrabox',{height:720,handle:'118124'});
 f.workshop.drawers=3;
 const saved=kitchenSpec(f),again=kitchenFields(f.id,saved);
 assert.deepEqual(kitchenSpec({...again,drawerSeries:'aq'}).drawerBanks,kitchenSpec({...f,drawerSeries:'aq'}).drawerBanks);
 const faces=again.drawerUnitReference.bank.faces;
 faces[1].height-=3;faces[0].height+=3;
 assert.deepEqual(kitchenSpec({...again,drawerSeries:'aq'}).drawerBanks[0].faces.map(f=>f.height),faces.map(f=>f.height));
 // One shared C leaves more usable space. A larger reduction still hits the lower lip.
 faces[1].height-=17;faces[0].height+=17;
 assert.throws(()=>kitchenSpec({...again,drawerSeries:'aq'}),/не хватает/);
 const small=bank(fields('legrabox',{drawerLengths:[350]}));
 assert.equal(small.faces[0].metal.system,'legrabox-c');
 assert.equal(small.faces[1].metal.system,'legrabox-f');
});

test('second external Legrabox C rises five millimetres without moving its facade',()=>{
 const f=fields('legrabox',{drawerSystems:['legrabox-f','legrabox-c'],drawerPins:[true,true]});
 const b=bank(f);
 assert.equal(b.faces[1].metal.system,'legrabox-c');
 assert.equal(b.faces[1].metal.y,Math.ceil(b.faces[1].y-1.5)+5);
 assert.equal(b.faces[0].metal.system,'legrabox-f');
 const rows=nativeMetalDrawers(build(f).items,()=>({thickness:16})).rows;
 assert.equal(rows.length,2);
});

test('Saved LEGRABOX C with a hidden M migrates once, only on exact legacy geometry',()=>{
 const f=fields('legrabox',{handle:'75975',height:762,width:980,depth:510,hiddenDrawer,
  backMount:{kind:'groove',layout:'sides',width:4,offset:20,depth:8}});
 f.workshop.drawers=2;
 const room={width:5000,depth:3600,height:2700,setup_complete:true};
 const adapter={room,items:[],state:{items:[],room},validate:()=>null,template:()=>null,material:()=>({thickness:16})};
 const {items}=prepareAssistantPlan(adapter,{action:'create',spec:kitchenSpec(f)},
  {id:'test',cabinetName:'Test',metalMaterialId:'board16',rowPosition:{x:390,z:-945,elevation_mm:0,rotation:0}});
 const rows=()=>nativeMetalDrawers(items,id=>({variant_id:id,thickness:16})).rows;
 const expected=rows();
 assert.deepEqual(expected.map(r=>[r.position.y,r.target.depth]),[[118,486],[485,486],[688,483]]);
 const boards=items.filter(i=>/:drawer-0-1-(bottom|rear)$/.test(i.item_id));
 assert.equal(boards.length,2);
 for(const board of boards)board.elevation_mm-=5;
 boards[0].production_note='custom';
 boards[1].body_variant_id='manual16';
 assert.deepEqual(rows().map(r=>r.position.y),[118,480,688]);
 const manual=structuredClone(items);
 manual.find(i=>i.item_id===boards[0].item_id).elevation_mm+=.5;
 const untouched=structuredClone(manual);
 fitSavedKitchenDrawers(manual);
 assert.deepEqual(manual,untouched);
 fitSavedKitchenDrawers(items);
 assert.deepEqual(rows().map(r=>r.position),expected.map(r=>r.position));
 assert.deepEqual(items.filter(i=>i.item_id.endsWith('-face')).map(i=>i.elevation_mm),[101.5,481.5]);
 assert.equal(rows()[1].production_note,'custom');
 assert.equal(rows()[1].metal_drawer_materials.rear.variant_id,'manual16');
 assert.ok(selectedCarcass({items,selected:items[0]}));
 const once=structuredClone(items);
 fitSavedKitchenDrawers(items);
 assert.deepEqual(items,once);
});
