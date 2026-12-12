import test from 'node:test';
import assert from 'node:assert/strict';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {localKitchenIntent,dictateKitchen} from '../../backend/v2/cabinet_assets/planner/voice-kitchen-intent.mjs';
import {prepareKitchenCommand} from '../../backend/v2/cabinet_assets/planner/voice-kitchen-project.mjs';
import {priceComparison} from '../../backend/v2/cabinet_assets/planner/voice-kitchen-ui.mjs';
import {kitchenRowSpace} from '../../backend/v2/cabinet_assets/planner/kitchen-row-space.mjs';
import {layoutJoints} from '../../backend/v2/cabinet_assets/planner/corner-layout.mjs';
import {cabinetPlacementItems} from '../../backend/v2/cabinet_assets/planner/cabinet-actions.mjs';

const request='Сделай угловую кухню 3200 на 2400. Потолок 2700. Слева холодильник, возле него пенал с духовкой и микроволновкой. Мойка возле окна, посудомойка 600. Верх до потолка, ручки Gola, фасады кашемир.';
const corner={...localKitchenIntent(request),center:1400};
const straight={...corner,shape:'straight',width:3000,fridge:'none',tower:false,microwave:false,window:false,dishwasher:450};
function project(result=null){
 const state=result?.state??{items:[],room:{width:4200,depth:3200,height:2700,setup_complete:false,features:[]}};
 return new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,
  material:id=>id?{variant_id:id,thickness:id==='fb7b270e-66ad-5411-affc-5717b1adf0d6'?3:18}:null,template:()=>null,
  selected:()=>state.items.find(i=>i.item_id===result?.selected),
  select(){throw Error('preview selected a real module');},refresh(){throw Error('preview wrote to the editor');}});
}
const group=(a,id)=>a.items.find(i=>i.assistant_carcass?.spec.kitchenModel===id)?.assistant_carcass;

test('voice brief supports Russian speech, numbers, metres and explicit appliances',()=>{
 const {center,...intent}=corner;
 assert.deepEqual(intent,{action:'create',shape:'corner',width:3200,depth:2400,height:2700,fridge:'left',
  tower:true,microwave:true,dishwasher:600,window:true,ceiling:true,gola:true,material:'кашемир'});
 for(const phrase of ['3 200 на 2 400','3,2 на 2,4 м','320 см × 240 см','три тысячи двести на две тысячи четыреста']){
  const p=localKitchenIntent('Угловая кухня '+phrase+'. Потолок два метра семьдесят. Посудомойка четыреста пятьдесят');
  assert.deepEqual([p.width,p.depth,p.height,p.dishwasher],[3200,2400,2700,450]);
 }
 assert.equal(localKitchenIntent('Сделай кухню 3 м без посудомойки').dishwasher,0);
 assert.equal(localKitchenIntent('Кухня 3000 мм, посудомойка 520').action,'clarify');
 for(const [phrase,action] of [['Перенеси мойку вправо','sink_right'],['Переставь раковину влево','sink_left'],
  ['Добавь ещё одну шуфляду','drawer'],['Замени все фасады на другой декор','fronts'],['Сделай вариант дешевле','cheaper'],
  ['Удали шкаф','clarify'],['Перенеси мойку вправо на 50 мм','clarify'],['Не добавляй ящики','clarify']]){
  assert.equal(localKitchenIntent(phrase).action,action,phrase);
 }
});

test('dictation reconciles interim results and ignores late transcripts after cancellation or denial',()=>{
 let rec,ended=0;
 const seen=[];
 class FakeRecognition {
  start(){rec=this;}
  stop(){this.onend();}
  abort(){this.aborted=true;}
 }
 const open=()=>dictateKitchen(FakeRecognition,{text:t=>seen.push(t),error:t=>seen.push(t),end:()=>ended++});
 const first=open();assert.equal(rec.lang,'ru-RU');
 rec.onresult({results:[[{transcript:'Кухня'}]]});
 rec.onresult({results:[[{transcript:'Кухня'}],[{transcript:' 3200'}]]});
 first.stop();assert.deepEqual(seen,['Кухня','Кухня 3200']);assert.equal(ended,1);
 open().cancel();assert.equal(rec.aborted,true);
 rec.onresult({results:[[{transcript:'Не должно добавиться'}]]});assert.equal(seen.length,2);
 open();rec.onerror({error:'not-allowed'});rec.onend();
 assert.match(seen.at(-1),/микрофон/);assert.equal(ended,2);
});

test('corner brief builds an actual joined return, refrigerator, oven tower, window sink, full-height units and Gola',()=>{
 const a=project(),before=structuredClone(a.state);
 assert.throws(()=>prepareKitchenCommand(a,{...corner,center:null}),/центр окна/);
 assert.throws(()=>prepareKitchenCommand(a,{...corner,width:1700}),/не хватает/);
 const result=prepareKitchenCommand(a,corner),next=project(result);
 assert.deepEqual(a.state,before);
 assert.ok(layoutJoints(cabinetPlacementItems(next.items),next.room).some(j=>j.kind==='corner'));
 assert.deepEqual(result.rows.map(r=>r.side),['A','B']);
 assert.deepEqual(result.rows[0].units.map(m=>m.model),['tall-fridge','tall-appliance','base-drawer-unit','base-corner']);
 assert.ok(result.rows[0].units.some(m=>m.hob));
 assert.equal(group(next,'tall-appliance').spec.workshop.microwave,true);
 assert.equal(group(next,'base-dishwasher').spec.width,600);
 assert.equal(next.state.kitchenParameters.lowerHandle.article,'118124');
 assert.equal(group(next,'base-drawer-unit').spec.front.topProfile,true);
 const sink=result.rows[1].units.find(m=>m.model==='base-sink');
 assert.ok(Math.abs((sink.start+sink.end)/2-1400)<=.5);
 const upper=group(next,'wall-swing');
 assert.equal(upper.position.elevation_mm+upper.spec.height,2700);
 assert.throws(()=>prepareKitchenCommand(next,corner),/пустой проект/);
 assert.throws(()=>prepareKitchenCommand(next,{action:'sink_left'}),/угл/);
});

test('preview commands retain the sink, fixtures, tall units and drawer ID through successive edits',()=>{
 const a=project(prepareKitchenCommand(project(),corner));
 const previous=structuredClone(a.state);
 const sink=group(a,'base-sink'),drawer=group(a,'base-drawer-unit');
 const b=project(prepareKitchenCommand(a,{action:'sink_right'}));
 assert.deepEqual(a.state,previous);
 assert.equal(group(b,'base-sink').group_id,sink.group_id);
 assert.equal(group(b,'base-sink').position.z,sink.position.z+600);
 assert.throws(()=>prepareKitchenCommand(b,{action:'sink_right'}),/соседней/);
 const c=project(prepareKitchenCommand(b,{action:'drawer'}));
 assert.deepEqual(group(c,'tall-fridge'),group(a,'tall-fridge'));
 assert.equal(group(c,'base-drawer-unit').group_id,drawer.group_id);
 assert.equal(group(c,'base-drawer-unit').spec.workshop.drawers,3);
 assert.deepEqual(c.items.filter(it=>it.worktop_fixture).map(it=>it.worktop_fixture.kind).sort(),['hob','sink']);
 assert.throws(()=>prepareKitchenCommand(c,{action:'drawer'}),/уже три/);
 const id=crypto.randomUUID(),d=project(prepareKitchenCommand(c,{action:'fronts',frontId:id}));
 assert.equal(d.state.kitchenParameters.frontMaterialId,id);
 assert.equal(group(d,'base-sink').spec.kitchenMaterials.front,id);
 assert.notEqual(c.state.kitchenParameters.frontMaterialId,id);
});

test('straight layout swaps unequal neighbours, leaving both rows inside the room',()=>{
 const a=project(prepareKitchenCommand(project(),straight));
 const b=project(prepareKitchenCommand(a,{action:'sink_right'}));
 const row=kitchenRowSpace(b.items,b.room,'A','base');
 assert.equal(row.members[0].id,group(b,'base-dishwasher').group_id);
 assert.equal(row.members[1].start,row.members[0].end);
 assert.equal(group(b,'base-sink').position.x,group(a,'base-sink').position.x+450);
 const c=project(prepareKitchenCommand(b,{action:'sink_left'}));
 assert.deepEqual(kitchenRowSpace(a.items,a.room,'A','base'),kitchenRowSpace(c.items,c.room,'A','base'));
 assert.deepEqual(c.items.filter(i=>i.kitchen_trim).map(i=>i.kitchen_trim),a.items.filter(i=>i.kitchen_trim).map(i=>i.kitchen_trim));
});

test('a cheaper option requires comparable prices, warns on missing data, and cannot change currency',()=>{
 const quote=(amount,missing=0)=>({currency:'BYN',project_prices:{with_hardware:amount},complete:!missing,missing});
 assert.equal(priceComparison(quote(1500),quote(1100)).amount,1100);
 assert.equal(priceComparison(quote(1500,2),quote(1100,2)).partial,true);
 for(const other of [quote(1500),quote(1550),quote(1100,1),quote(null),quote(0),{...quote(1100),currency:'EUR'}])
  assert.equal(priceComparison(quote(1500),other),null);
});
