import assert from 'node:assert/strict';
import test from 'node:test';
import {assembledMeasures,fitFinishedSize} from '../../backend/v2/cabinet_assets/planner/photo-dimensions.mjs';
import {deskSpec,newDesk} from '../../backend/v2/cabinet_assets/planner/desk-layout.mjs';
import {newDresser,syncDresser} from '../../backend/v2/cabinet_assets/planner/dresser-layout.mjs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {prepareHeightFields} from '../../backend/v2/cabinet_assets/planner/wardrobe-trim-layout.mjs';
import {quickIntakeQuery,readQuickIntake} from '../../backend/v2/cabinet_assets/planner/quick-intake.mjs';

test('homepage intake accepts the supported measurements and forwards only the fixed fields',()=>{
 const kitchen=readQuickIntake('?quick=kitchen&wall=3000&redirect=https://invalid.example');
 assert.deepEqual(kitchen,{product:'kitchen',values:{wall:3000}});
 assert.equal(quickIntakeQuery(kitchen),'quick=kitchen&wall=3000');
 assert.deepEqual(readQuickIntake('?quick=wardrobe&depth=550&height=2200'),{product:'wardrobe',values:{height:2200,depth:550}});
 assert.equal(readQuickIntake('?quick=wardrobe&width=1000'),null);
 assert.equal(readQuickIntake('?quick=kitchen&wall=3000&wall=4500'),null);
 assert.equal(readQuickIntake('?quick=kitchen&wall=3000.5'),null);
 assert.equal(readQuickIntake('?quick=kitchen&wall=6001'),null);
});

test('desk and dresser are built to the entered finished sizes and retain drawers and 18+18 panels',()=>{
 const desk={...newDesk('right'),deskOverhang:35,gluedPanels:['top']};
 const dresser={...newDresser(),gluedPanels:['top']};
 for(const [fields,want,converter] of [
  [desk,{width:1450,height:770,depth:655},deskSpec],
  [dresser,{width:1050,height:850,depth:510},f=>wardrobeSpec(syncDresser(f))],
 ]){
  const updated=fitFinishedSize(fields,want,converter);
  assert.deepEqual(updated.finished,want);
  assert.ok(updated.body.depth<want.depth);
  const spec=converter(updated.fields);
  assert.equal(spec.drawerBanks.filter(Boolean)[0].faces.length,3);
  assert.deepEqual(spec.gluedPanels,['top']);
  assert.ok(fields.width!==updated.fields.width);
 }
});

test('wardrobe exterior sizing accounts for the side filler, backing and legs',()=>{
 const fields={...newWardrobe(),feet:{article:'86502',front:80,rear:50},
  surround:{left:{kind:'filler',width:60,heightMode:'body'}}};
 prepareHeightFields(fields);
 const wanted={width:1000,height:2360,depth:590};
 const updated=fitFinishedSize(fields,wanted,wardrobeSpec);
 assert.deepEqual(updated.finished,wanted);
 assert.deepEqual(assembledMeasures(wardrobeSpec(updated.fields)).finished,wanted);
 assert.deepEqual(updated.body,{width:940,height:2260,depth:569});
});
