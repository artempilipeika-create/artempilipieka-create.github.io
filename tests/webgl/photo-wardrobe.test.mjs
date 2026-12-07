import assert from 'node:assert/strict';
import test from 'node:test';
import layouts from './fixtures/photo-wardrobes.json' with {type:'json'};
import {preparePhotoModel,referenceFields,seedPhotoHandles} from '../../backend/v2/cabinet_assets/planner/photo-draft.mjs';
import {fillingSummary} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {nativeRods} from '../../backend/v2/cabinet_assets/planner/wardrobe-rods.mjs';
import {wardrobeHardware} from '../../backend/v2/cabinet_assets/planner/wardrobe-aks-native.mjs';
import {nativeDoorHardware} from '../../backend/v2/cabinet_assets/planner/wardrobe-door-hardware.mjs';
import {nicheSlot} from '../../backend/v2/cabinet_assets/planner/wardrobe-layout.mjs';
import {wardrobeDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-drawing.mjs';
import {photoFurniturePlans} from '../../backend/v2/cabinet_assets/planner/photo-layouts.mjs';

function cabinet(index,dimensions={}){
 const fields=referenceFields(newWardrobe(),{product:'wardrobe',wardrobe_layout:layouts[index],dimensions});
 const build=()=>buildCarcass(wardrobeSpec(fields),{idPrefix:'photo'});
 seedPhotoHandles(fields,build());
 const built=build(),meta={group_id:'photo',spec:built.spec};
 const items=built.items.map(i=>({...i,assistant_carcass:meta}));
 assert.deepEqual(built.spec.joints,{top:'confirmat',bottom:'confirmat'});
 assert.ok(built.spec.dividerJoints.every(j=>j.top==='cam_dowel'&&j.bottom==='cam_dowel'));
 for(const {section,level} of built.spec.nicheSplits??[]){
  const shelves=built.spec.shelfChoices[section];
  for(const i of [level-1,level])if(i>=0&&i<shelves.length)assert.equal(shelves[i],'board/cam_dowel');
 }
 assert.deepEqual(built.drawerIssues,[]);
 assert.deepEqual(built.rodIssues,[]);
 assert.equal(nativeRods(items).length,3);
 const banks=built.drawerBanks.filter(Boolean);
 const count=banks.reduce((n,b)=>n+b.faces.length,0);
 assert.equal(nativeDoorHardware(items).filter(h=>h.article==='127170').length,count);
 assert.equal(wardrobeHardware(items).filter(h=>h.aks_kind==='rail').length,count*2);
 return {built,banks};
}

test('one continuous stack sits below two distinct upper openings',()=>{
 const dimensions={width:1550,height:2280,depth:570};
 const {built,banks}=cabinet(0,dimensions);
 for(const [key,value] of Object.entries(dimensions))assert.equal(built.spec[key],value);
 assert.equal(built.spec.sections,2);
 assert.equal(built.parts.filter(p=>p.key.startsWith('shelf-')).length,9);
 assert.deepEqual(banks.map(b=>b.faces.length),[3]);
 const divider=built.parts.find(p=>p.key==='niche-1-1-divider').item;
 assert(divider.elevation_mm>=banks[0].top);
 assert(banks[0].mountWidth>built.rods.find(r=>r.section===1).width);
});

test('both narrow side columns and two rods in one clear opening',()=>{
 const {built,banks}=cabinet(1);
 assert.equal(built.spec.sections,3);
 assert.equal(built.parts.filter(p=>p.key.startsWith('shelf-')).length,19);
 assert.deepEqual(built.spec.nicheSplits.map(z=>z.columns.map(c=>c.gaps.length-1)),[[5,0],[0,6]]);
 assert.deepEqual(banks.map(b=>b.faces.length),[4]);
 assert(banks[0].base>150);
 const double=built.rods.filter(r=>r.section===2);
 assert.equal(double.length,2);
 assert(double.every(r=>r.level===0&&r.column===0&&r.opening===0));
 assert(Math.abs(double[1].y-double[0].y)>600);
});

test('two elevated drawer stacks, aligned shelves and a pair of rods on the right',()=>{
 const {built,banks}=cabinet(2);
 assert.equal(built.spec.sections,4);
 assert.equal(built.parts.filter(p=>p.key.startsWith('shelf-')).length,15);
 assert.equal(built.spec.nicheSplits,undefined);
 assert.deepEqual(banks.map(b=>b.faces.length),[2,2]);
 assert.equal(banks[0].base,banks[1].base);
 assert(banks[0].base>450);
 assert.deepEqual(built.spec.shelfLevels[1],built.spec.shelfLevels[2]);
 assert.equal(built.rods.filter(r=>r.section===3&&r.level===0).length,2);
});

test('a partial partition preserves two and four drawers below separate shelves with a rod above',()=>{
 const fields=referenceFields(newWardrobe(),{product:'wardrobe',wardrobe_layout:layouts[3],dimensions:{width:1430,height:2200,depth:580}});
 const build=()=>buildCarcass(wardrobeSpec(fields),{idPrefix:'photo'});
 seedPhotoHandles(fields,build());
 const built=build(),items=built.items.map(i=>({...i,assistant_carcass:{group_id:'photo',spec:built.spec}}));
 const banks=[0,1].map(side=>built.drawerBanks[nicheSlot(1,0,side)]);
 assert.deepEqual(banks.map(b=>b.faces.length),[2,4]);
 assert(banks[0].top<banks[1].top);
 assert(banks[0].right<banks[1].left);
 assert.equal(built.rods.length,3);
 assert(built.rods.some(rod=>rod.section===1&&rod.column===0&&rod.opening===1&&rod.y>banks[0].top));
 const shelves=built.parts.filter(p=>p.key.startsWith('shelf-niche'));
 assert.equal(shelves.length,6);
 assert.deepEqual(built.spec.nicheSplits[0].columns.map(col=>col.choices[0]),['board/cam_dowel','board/cam_dowel']);
 assert.equal(wardrobeHardware(items).filter(h=>h.aks_kind==='rail').length,12);
 assert.equal(nativeDoorHardware(items).filter(h=>h.article==='127170').length,6);
 for(const [column,bank] of banks.entries()){
  const shelf=built.parts.find(p=>p.key==='shelf-niche-1-0-'+column+'-0');
  const last=bank.faces.at(-1);
  assert.equal(shelf.item.elevation_mm-last.y-last.height,30);
  const {svg}=wardrobeDrawing(built,'sections',1,null,null,{editor:true,level:0,column,opening:0});
  assert.match(svg,/data-drawer-dimension="cover" data-mm="30"/);
 }
});

test('proposes feasible wardrobe splits and retains exact independent sizes from the user',()=>{
 const closed={product:'wardrobe',door_count:4,sections:[],aspect:1000};
 const variants=photoFurniturePlans(closed);
 assert.deepEqual(variants.map(row=>row.map(part=>part.dimensions.width)),[[2200]]);
 assert(variants.flat().every(part=>part.estimatedWidth));
 const [two]=photoFurniturePlans(closed,{},[],false,{cabinetCount:2});
 const [three]=photoFurniturePlans(closed,{},[],false,{cabinetCount:3});
 assert.deepEqual(two.map(part=>part.dimensions.width),[1100,1100]);
 assert.deepEqual(three.map(part=>part.dimensions.width),[550,550,1100]);
 const fixed=[{width:930,height:2145,depth:550},{width:1210,height:2170,depth:580}];
 const [exact]=photoFurniturePlans(closed,{width:2500},fixed);
 assert.deepEqual(exact.map(unit=>unit.dimensions),fixed);
 assert(exact.every(unit=>!unit.estimatedWidth));
 const [modeled]=photoFurniturePlans({product:'wardrobe',wardrobe_layout:layouts[3]},
  {width:1430,height:2200,depth:580},[],true);
 assert.deepEqual(modeled.map(p=>p.dimensions.width),[715,715]);
 const detailed=modeled[1].wardrobe_layout.sections[0].splits[0];
 assert.deepEqual([detailed.left.drawers[0].faces.length,detailed.right.drawers[0].faces.length],[2,4]);
});

test('one frame with two photographed doors remains one cabinet at the entered finished depth',()=>{
 const photo={product:'wardrobe',door_count:2,sections:[],cabinets:[
  {product:'wardrobe',door_count:1,share:500,separate_carcass:null},
  {product:'wardrobe',door_count:1,share:500,separate_carcass:false}
 ]};
 const [[plan]]=photoFurniturePlans(photo,{width:1298,height:2200,depth:580},[],false,{basis:'finished'});
 assert.equal(plan.door_count,2);
 assert.throws(()=>preparePhotoModel(plan),/646 мм.*600 мм/);
 const fixed=preparePhotoModel(plan,'finished','suggested',3);
 assert.equal(fixed.built.doors.length,3);
 assert(fixed.built.doors.every(leaf=>leaf.width<=600));
 assert.deepEqual(fixed.measures.finished,{width:1298,height:2200,depth:580});
 assert.deepEqual(fixed.measures.body,{width:1298,height:2200,depth:559});
 const fromBody=preparePhotoModel({...plan,dimensions:{...plan.dimensions,width:1160}},'carcass');
 assert.equal(fromBody.measures.finished.depth,601);
 const [two]=photoFurniturePlans(photo,{width:1298},[],false,{cabinetCount:2});
 assert.deepEqual(two.map(part=>part.dimensions.width),[649,649]);
});

test('finished dresser height includes its feet and the summary lists the selected fillings',()=>{
 const dresser={product:'dresser',sections:[{drawers:3,doors:0}],interior:true,
  dimensions:{width:1000,height:750,depth:470}};
 const {measures}=preparePhotoModel(dresser);
 assert.equal(measures.body.height,650);
 assert.equal(measures.finished.height,750);
 assert.equal(measures.addition.height,100);
 const wardrobe={product:'wardrobe',door_count:2,sections:[{shelves:1,drawers:2,rail:true,drawer_kind:'internal'}],
  dimensions:{width:1000,height:2200,depth:580},interior:true};
 const built=preparePhotoModel(wardrobe).built;
 const lines=fillingSummary(built);
 assert.equal(lines[0],'Наполнение · полок 1 · штанг 1 · шуфляд 2');
 assert(lines.some(line=>line.includes('штанга AKS')&&line.includes('арт. 22109')&&line.includes('держателя')));
 assert(lines.some(line=>line.includes('шуфляд 2')&&line.includes('направляющие PRIME')&&line.includes('× 2 компл.')));
});

test('a wardrobe drafted from a facade staggers the rod holders on a shared divider',()=>{
 const photo={product:'wardrobe',door_count:2,sections:[]};
 const [[plan]]=photoFurniturePlans(photo,{width:1294,height:2200,depth:598},[],false,{basis:'finished'});
 const {built}=preparePhotoModel(plan,'finished','rail',3);
 assert.equal(built.doors.length,3);
 assert.equal(built.rods.length,2);
 assert.equal(built.rods[0].rhs,built.rods[1].lhs);
 assert.equal(built.rods[0].y,built.rods[1].y);
 assert.notEqual(built.rods[0].z,built.rods[1].z);
 assert.deepEqual(built.rodIssues,[]);
});

test('recognizes independent TV and hallway pieces with heights and widths per cabinet',()=>{
 const photo={product:'hallway',cabinets:[
  {product:'wardrobe',share:400,door_count:2},{product:'bench',share:270},{product:'tv',share:330}
 ]};
 const [parts]=photoFurniturePlans(photo,{width:2400,height:2150},[],false);
 assert.deepEqual(parts.map(p=>p.product),['wardrobe','bench','tv']);
 assert.deepEqual(parts.map(p=>p.dimensions.width),[960,648,792]);
 assert.deepEqual(parts.map(p=>p.dimensions.height),[2150,450,460]);
 const standard=photoFurniturePlans({product:'desk',desk_layout:'both'})[0][0];
 assert.equal(standard.dimensions.width,1600);
});
