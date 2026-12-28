import test from 'node:test';
import assert from 'node:assert/strict';
import {cellLockChoices,lockAlternatives,lockedUpperChoices,shelfInsertionChoices} from '../../backend/v2/cabinet_assets/planner/wardrobe-lock-choice.mjs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {cellGeometry,toggleHeightLock,toggleWidthLock} from '../../backend/v2/cabinet_assets/planner/wardrobe-cells.mjs';
import {sectionWidths,columnWidths} from '../../backend/v2/cabinet_assets/planner/wardrobe-layout.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {lockVisibleHinges} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinge-ui.mjs';
import {resizeBodyEdge} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround-ui.mjs';
import {installBank} from '../../backend/v2/cabinet_assets/planner/wardrobe-interior-ui.mjs';
const cabinet=()=>({...newWardrobe(),width:1080,height:2160,depth:600,clearLayout:true});
const cell={section:0,level:0,column:null,opening:0};
const check=f=>buildCarcass(wardrobeSpec(f),{idPrefix:'choice'});
test('Locked shelf dimensions can be revised or released without losing unrelated locks',()=>{
 const f={...cabinet(),sectionShelves:[2]};
 for(const level of [0,2])toggleHeightLock(f,{...cell,level});
 const before=structuredClone(f),sizes=cellGeometry(f,cell).sizes;
 const [pin,release]=cellLockChoices(f,cell,false,sizes[0]+30);
 assert.deepEqual(f,before);
 assert.deepEqual(pin.fields.gapLocks,[[0,2]]);
 assert.deepEqual(release.fields.gapLocks,[[2]]);
 for(const option of [pin,release]){
  assert.deepEqual(cellGeometry(option.fields,cell).sizes,[sizes[0]+30,sizes[1]-30,sizes[2]]);
  check(option.fields);
 }
 assert.deepEqual(cellLockChoices(f,cell,false,5),[]);
});
test('Two doors, precise slot width and upper disjoint heights keep their own constraints',()=>{
 const f={...cabinet(),sections:2,sectionShelves:[0,0],front:{swing:'pair',offset:90},widthLocks:[450,null]};
 const [pin,release]=cellLockChoices(f,cell,true,470);
 assert.deepEqual(pin.fields.widthLocks,[470,null]);assert.equal(release.fields.widthLocks,undefined);
 for(const option of [pin,release])assert.deepEqual(sectionWidths(wardrobeSpec(option.fields)),[470,556]);
 const z={...cabinet(),nicheSplits:[{kind:'shelves',section:0,level:0,columns:[{gaps:[370,null]},{gaps:[400,null]},{gaps:[null]}]}]};
 const local={...cell,column:0};
 toggleWidthLock(z,local);toggleHeightLock(z,local);
 const alternatives=cellLockChoices(z,local,true,340);
 assert.equal(alternatives.length,2);
 for(const choice of alternatives){
  const zone=wardrobeSpec(choice.fields).nicheSplits[0];
  assert.equal(columnWidths(zone,1044)[0],340);
  assert.deepEqual(zone.columns[0].locks,[0]);
 }
 assert.deepEqual(alternatives[0].fields.nicheSplits[0].columnLocks,[0]);
 assert.deepEqual(cellLockChoices(z,local,false,380)[0].fields.nicheSplits[0].columns[0].locks,[0]);
});
test('Inserting shelves in a pinned opening preserves its envelope and other locks by choice',()=>{
 for(const local of [false,true]){
  const f=local?{...cabinet(),nicheSplits:[{kind:'shelves',section:0,level:0,
   columns:[{gaps:[820,null,380]},{gaps:[null]}]}]}:{...cabinet(),sectionShelves:[2]};
  const pick={...cell,column:local?0:null};
  toggleHeightLock(f,pick);
  toggleHeightLock(f,local?{...pick,opening:2}:{...cell,level:2});
  const old=structuredClone(f),sizes=cellGeometry(f,pick).sizes;
  const [pin,release]=shelfInsertionChoices(f,pick,2);
  assert.deepEqual(f,old);
  for(const candidate of [pin,release]){
   check(candidate.fields);
   const g=cellGeometry(candidate.fields,pick);
   assert.deepEqual(g.sizes.slice(3),sizes.slice(1));
   assert.equal(g.sizes.slice(0,3).reduce((a,b)=>a+b,36),sizes[0]);
   assert.deepEqual(g.locks,candidate===pin?[0,1,2,4]:[4]);
  }
 }
});
test('Width conflict offers either section individually and leaves the original intact',()=>{
 const f={...cabinet(),sections:2,sectionShelves:[0,0],widthLocks:[450,576]},old=structuredClone(f);
 const options=lockAlternatives(f,d=>resizeBodyEdge(d,'right',980),{width:true,body:true});
 assert.equal(options.length,2);assert.deepEqual(f,old);
 assert.deepEqual(options.map(row=>sectionWidths(row.fields)),[[350,576],[450,476]]);
 assert.deepEqual(lockAlternatives(f,d=>resizeBodyEdge(d,'right',205),{width:true}),[]);
 assert.deepEqual(lockAlternatives(f,d=>resizeBodyEdge(d,'right',1080),{width:true}),[]);
});
test('A lower cabinet with an attached mezzanine is freed only after an explicit choice',()=>{
 const f={...cabinet(),height:1600,surround:{upper:{height:540,heightLock:'body',divider:false,leaves:2,side:'left',opening:'swing',openFront:true,sharedSides:true}}};
 const [choice]=lockAlternatives(f,d=>resizeBodyEdge(d,'top',1550),{body:true});
 assert.equal(f.surround.upper.heightLock,'body');
 assert.equal(choice.fields.height,1550);assert.equal(choice.fields.surround.upper.height,540);
 assert.equal(choice.fields.surround.upper.heightLock,undefined);check(choice.fields);
});
test('Dragging a locked joint retains common sides, post and shelf settings and total height',()=>{
 const f={...cabinet(),height:1600,surround:{upper:{height:540,heightLock:'upper',divider:false,leaves:2,side:'left',opening:'swing',openFront:true,sharedSides:true,
  postOffsets:[410],shelfCounts:[1,2],shelfHeights:{0:[190]}}}};
 const before=structuredClone(f),[keep,release]=lockedUpperChoices(f,590);
 assert.deepEqual(f,before);
 for(const candidate of [keep,release]){
   assert.equal(candidate.fields.height,1550);
   assert.equal(candidate.fields.overallHeight,2140);
   assert.equal(candidate.fields.surround.upper.height,590);
   assert.deepEqual(candidate.fields.surround.upper.postOffsets,[410]);
   assert.deepEqual(candidate.fields.surround.upper.shelfHeights,{0:[190]});
   check(candidate.fields);
 }
 assert.equal(keep.fields.surround.upper.heightLock,'upper');
 assert.equal(release.fields.surround.upper.heightLock,undefined);
 assert.deepEqual(lockedUpperChoices(f,150),[]);
});
test('A conflicting pinned hinge can be selectively released; all compatible axes stay exact',()=>{
 const f={...cabinet(),front:{swing:'pair',offset:90,autoHinges:true}};
 const axes=check(f).hingeLocations;
 const locked=lockVisibleHinges(f,axes,'door-left'),saved=structuredClone(locked);
 const [choice]=lockAlternatives(locked,d=>resizeBodyEdge(d,'top',2000),{body:true});
 assert.ok(choice);assert.deepEqual(locked,saved);
 const get=d=>d.front.hinges['door-left'].lockedAxes;
 assert.deepEqual(get(choice.fields),get(locked).slice(0,-1));
 assert.match(choice.note,/петля/);
});
test('A smaller wardrobe can keep compatible opening locks and the complete drawer setup',()=>{
 const ui={fields:{...cabinet(),sectionShelves:[1]},changed(){},output:{}};
 installBank(ui,0,0,null,false,'internal',{count:2});assert.ok(ui.fields.drawerBanks);
 const f=ui.fields;
 f.drawerBanks[0].railLength=400;
 toggleHeightLock(f,cell);toggleHeightLock(f,{...cell,level:1});
 const old=structuredClone(f);
 const options=lockAlternatives(f,d=>resizeBodyEdge(d,'top',2050),{body:true});
 assert.equal(options.length,2);
 for(const option of options){
   assert.equal(option.fields.drawerBanks[0].railLength,400);
   const built=check(option.fields);
   assert.equal(built.drawerBanks[0].rail.length,400);
 }
 assert.deepEqual(f,old);
});
