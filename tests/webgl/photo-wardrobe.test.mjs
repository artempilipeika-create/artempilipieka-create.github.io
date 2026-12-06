import assert from 'node:assert/strict';
import test from 'node:test';
import layouts from './fixtures/photo-wardrobes.json' with {type:'json'};
import {referenceFields,seedPhotoHandles} from '../../backend/v2/cabinet_assets/planner/photo-draft.mjs';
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
 assert.deepEqual(variants.map(row=>row.map(part=>part.dimensions.width)),[[1100,1100],[550,550,1100]]);
 assert(variants.flat().every(part=>part.estimatedWidth));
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
