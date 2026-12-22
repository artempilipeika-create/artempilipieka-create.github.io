import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sectionData,sectionChoices,bounds} from '../../backend/v2/cabinet_assets/planner/modus-profile-art.mjs';
import {allFrameCodes,frameInfo} from '../../backend/v2/cabinet_assets/planner/modus-frame.mjs';
import {sections} from '../../backend/v2/cabinet_assets/planner/modus-frame-sections.mjs';
import {layoutModusKitchen} from '../../backend/v2/cabinet_assets/planner/modus-kitchen.mjs';
import parts from '../../backend/v2/cabinet_assets/planner/modus-kitchen.json' with {type:'json'};
import pulls from '../../backend/v2/cabinet_assets/planner/modus-pulls.json' with {type:'json'};
import photos from '../../backend/v2/cabinet_assets/planner/modus-photos/sources.json' with {type:'json'};

const options=entries=>Object.keys(entries).map(value=>({value,disabled:false}));
const choices=options(pulls);

test('Modus keeps every original SKU, even if several articles share one drawing',()=>{
 const original=JSON.stringify(pulls);
 assert.equal(sectionData('RT 600 A26').length,596);
 assert.equal(sectionData('RT 600 A26').model,'RT 600');
 for(const {value} of choices){
  const cards=sectionChoices(choices,value);
  assert.equal(cards.length,8);
  assert.equal(cards.flatMap(c=>c.choices).length,choices.length);
  assert.equal(cards.filter(c=>c.value===value).length,1);
 }
 assert.equal(JSON.stringify(pulls),original);
 assert.equal(sectionChoices(options(parts.items)).length,Object.keys(parts.profiles).length);
 for(const code of ['none','Z1','118124','', 'unknown'])assert.equal(sectionData(code),null);
});
test('Switching series preserves compatible length and finish and skips disabled sizes',()=>{
 const options=choices.map(o=>({...o,disabled:o.value.startsWith('RP 02 × 1100')}));
 const pick=(a,code)=>sectionChoices(options,a).find(r=>r.code===code);
 assert.equal(pick('RP 01 × 200 A21','RP 02').value,'RP 02 × 200 A21');
 const small=pick('RP 01 × 1100 A21','RP 02');
 assert.equal(small.finish,'A21');assert.ok(small.length<1100&&!small.disabled);
 assert.ok(sectionChoices(options.map(o=>({...o,disabled:true}))).every(row=>row.disabled));
});
test('Inserts and hollow chambers use the actual free stile and the local grip in all 26 frames',()=>{
 assert.equal(allFrameCodes.length,26);
 for(const code of allFrameCodes){
  const def=frameInfo(code),row=sectionData(code);
  assert.deepEqual(row.metal[0],sections[def.freeStile.sku]);
  if(def.grip)assert.deepEqual(row.metal[1],sections[def.grip.sku]);
  assert.equal(row.members[1][1],def.hingeStile.sku);
  assert.equal(row.members[2][1],def.rail.sku);
  const glass=bounds(row.glass);
  assert.equal(glass.left,def.dx-def.gx);
  assert.equal(glass.top,def.gz);
  assert.ok(Math.abs(glass.height-4)<.001);
 }
 assert.equal(sectionData('MF 70').photoKey,'MF 71');
 assert.equal(sectionData('MZ 13-01').size.height,37);
});
test('Section of a divider covers both panes and distinguishes the two 80 mm pulls',()=>{
 for(const [code,extension] of [['MZS',0],['MZR 01',28],['MZR 02',15]]){
  const row=sectionData(code);
  assert.equal(row.size.height,19.5+extension);
  assert.equal(row.glass.length,2);
  assert.deepEqual(row.metal[0],sections['MZS 01']);
  for(const frame of ['MZ 01','MZ 02','MZ 04','MZ 13']){
   const {gz,depth}=frameInfo(frame);
   const [card]=sectionChoices([{value:code}],code,{frame});
   assert.ok(Math.abs(bounds(card.glass).top-(gz-depth+19.5))<.001);
  }
 }
});
test('The TW and KB machining diagram shares the workshop cut dimensions and original profile loops',()=>{
 for(const [code,p] of Object.entries(parts.profiles)){
  const a=sectionData(code);
  assert.deepEqual(a.metal[0],p.section.map(loop=>loop.flat()));
  assert.ok(a.board.length>0);
  if(!['tw','upper'].includes(p.group))continue;
  const g=layoutModusKitchen(parts,code).ops.find(o=>o.type==='groove');
  const box=bounds(a.cuts);
  assert.ok(Math.abs(g.depth-(p.group==='tw'?box.width:box.height))<.001);
  assert.ok(Math.abs(g.width-(p.group==='tw'?box.height:box.width))<.001);
  assert.equal(a.glass.length,p.glass?1:0);
 }
 assert.equal(bounds(sectionData('TW 06',{inside:true}).cuts).width,11);
 const tw=sectionChoices(options(parts.items),'TW 06',{inside:true,thickness:18});
 assert.equal(bounds(tw.find(o=>o.code==='TW 06').cuts).width,11);
 assert.ok(Math.abs(bounds(sectionData('KB 94').board).width-16)<.001);
});
test('Every section has a local picture and a manufacturer reference',()=>{
 const values=[...allFrameCodes,...Object.keys(parts.items),...Object.keys(pulls),'MZS','MZR 01','MZR 02'];
 for(const value of values){
  const row=sectionData(value);
  assert.ok(row.group&&row.photo,value);
  assert.ok(row.size.width>0&&row.size.height>0);
  for(const path of [...row.metal.flat(),...row.board,...row.cuts,...row.glass])
   assert.ok(path.length>=6&&path.length%2===0&&path.every(Number.isFinite),value);
 }
 for(const {file,source,image} of Object.values(photos)){
  assert.match(file,/^[a-z0-9-]+\.(jpg|png)$/);
  assert.match(source,/^https:\/\/modusline\.by\/catalog\//);
  assert.equal(new URL(image).hostname,'modusline.by');
  const data=readFileSync(new URL('../../backend/v2/cabinet_assets/planner/modus-photos/'+file,import.meta.url));
  assert.equal(data[0],file.endsWith('.png')?137:255);
 }
});
