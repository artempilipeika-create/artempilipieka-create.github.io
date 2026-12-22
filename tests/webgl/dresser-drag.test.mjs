import test from 'node:test';
import assert from 'node:assert/strict';
import {newDresser, setDresserLayout, syncDresser} from '../../backend/v2/cabinet_assets/planner/dresser-layout.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {drawingCellEdit} from '../../backend/v2/cabinet_assets/planner/wardrobe-cells-ui.mjs';
const build=f=>buildCarcass(wardrobeSpec(syncDresser(f)),{idPrefix:'move-test'});
const measure=(f,section,level,width=false)=>drawingCellEdit({fields:f,previewBuilt:build(f)},{section,level,column:null},width);

const part=(built,key)=>built.parts.find(p=>p.key===key).item;
const trial=(f,section,level,width,delta)=>{
 const e=measure(f,section,level,width);
 return e.preview(structuredClone(f),'resize',e.value+delta);
};
for(const preset of ['drawers-3','bedside']){
 test(preset+' moves only the selected shelf, retains other panels and survives a spec round trip',()=>{
  const f=newDresser(preset);setDresserLayout(f,['drawers','shelves'],2);
  const old=build(f),source=structuredClone(f);
  const {built,values}=trial(f,1,0,false,20);
  assert.deepEqual(f,source);
  assert.equal(part(built,'shelf-1-0').elevation_mm,part(old,'shelf-1-0').elevation_mm+20);
  assert.equal(part(built,'shelf-1-1').elevation_mm,part(old,'shelf-1-1').elevation_mm);
  assert.equal(part(built,'shelf-1-0').depth,part(old,'shelf-1-0').depth);
  assert.deepEqual(built.spec.dresser.bays[1].shelfGaps,values.slice(0,2));
  const reopened=build(structuredClone(built.spec));
  assert.deepEqual(reopened.spec.shelfLevels,built.spec.shelfLevels);
  assert.equal(part(reopened,'shelf-1-0').elevation_mm,part(built,'shelf-1-0').elevation_mm);
 });
 test(preset+' moves the divider, resizes drawer and door fronts and protects slide clearance',()=>{
  const f=newDresser(preset);setDresserLayout(f,['drawers','shelves'],2);
  const old=build(f);
  const {built,values}=trial(f,0,0,true,16);
  assert.equal(values[0]+values[1],f.width-f.thickness*3);
  assert.equal(part(built,'divider-0').x,part(old,'divider-0').x+16);
  for(const key of ['drawer-0-0-face','drawer-0-0-bottom'])
   assert.equal(part(built,key).width,part(old,key).width+16);
  for(const key of ['shelf-1-0','door-section-1-right'])
   assert.equal(part(built,key).width,part(old,key).width-16);
  assert.throws(()=>trial(f,0,0,true,140-measure(f,0,0,true).value),/монтажный проём/);
  assert.throws(()=>trial(f,0,0,true,f.width),/100 мм/);
  assert.equal(f.dividerPositions,undefined);
 });
}
test('horizontal partition movement recalculates lower drawers and respects locked openings',()=>{
 const f=newDresser();setDresserLayout(f,['mixed']);
 const old=build(f);
 const {built,values}=trial(f,0,0,false,20);
 assert.equal(built.spec.dresser.bays[0].clearHeight,values[0]);
 assert.equal(part(built,'drawer-0-0-face').height,part(old,'drawer-0-0-face').height+10);
 assert.equal(part(built,'door-section-0-left').height,part(old,'door-section-0-left').height-20);
 assert.throws(()=>trial(f,0,0,false,-240),/фасад/);
 f.gapLocks=[[1]];
 assert.throws(()=>trial(f,0,0,false,20),/фиксац/);
 assert.throws(()=>trial(f,0,1,false,-20),/фиксац/);
});
test('second divider keeps first section fixed and suspended cases retain elevation',()=>{
 const f=newDresser('hanging');f.height=550;
 setDresserLayout(f,['open','open','open']);
 const old=build(f);
 const {built}=trial(f,1,0,true,-28);
 assert.equal(part(built,'divider-0').x,part(old,'divider-0').x);
 assert.equal(part(built,'divider-1').x,part(old,'divider-1').x-28);
 assert.equal(part(built,'shelf-0-0').width,part(old,'shelf-0-0').width);
 assert.equal(built.spec.elevation,old.spec.elevation);
});

test('a raised shelf must clear the hanger after converting a saved dresser to a lower wall unit',()=>{
 const f=newDresser();setDresserLayout(f,['drawers','shelves']);
 const raised=trial(f,1,0,false,22).built.spec;
 const saved=trial(structuredClone(raised),1,1,false,-32).built.spec;
 const wall=structuredClone(saved);
 delete wall.feet;
 Object.assign(wall,{height:600,width:1600,elevation:330,hanger:'116404',depth:480});
 wall.dresser.installation='wall';
 const edit=measure(wall,1,1);
 const original=structuredClone(wall);
 assert.throws(()=>edit.preview(structuredClone(wall),'resize',edit.value+32),/пересекает навес/);
 assert.deepEqual(wall,original);
 const safe=edit.preview(structuredClone(wall),'resize',edit.value+8);
 assert.equal(safe.values[1],edit.value+8);
});
