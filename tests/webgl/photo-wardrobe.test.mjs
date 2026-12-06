import assert from 'node:assert/strict';
import test from 'node:test';
import layouts from './fixtures/photo-wardrobes.json' with {type:'json'};
import {referenceFields,seedPhotoHandles} from '../../backend/v2/cabinet_assets/planner/photo-draft.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {nativeRods} from '../../backend/v2/cabinet_assets/planner/wardrobe-rods.mjs';
import {wardrobeHardware} from '../../backend/v2/cabinet_assets/planner/wardrobe-aks-native.mjs';
import {nativeDoorHardware} from '../../backend/v2/cabinet_assets/planner/wardrobe-door-hardware.mjs';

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
