import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {applyAssistantPlan,selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {readWardrobeRow,resizeRowCabinet,appendWardrobe,previewRowCap,prepareWardrobeRow} from '../../backend/v2/cabinet_assets/planner/wardrobe-row.mjs';
import {addRowCaps,changeRowCaps,rowCapDiagram} from '../../backend/v2/cabinet_assets/planner/wardrobe-row-cap-ui.mjs';
import {changedToeBreaks} from '../../backend/v2/cabinet_assets/planner/wardrobe-row-toe-ui.mjs';
import {capStockLimit} from '../../backend/v2/cabinet_assets/planner/wardrobe-cap-link.mjs';

function run(wall='A',shape='double',feet=false){
 const state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
 const a=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
 const row=readWardrobeRow(a,wall),first=row.cabinets[0];
 resizeRowCabinet(first,1000);first.fields.overallHeight=2300;
 if(feet){first.fields.feet={article:'86502',front:80,rear:60,left:'side',right:'side'};row.plinth='shared';}
 for(let i=0;i<2;i++)resizeRowCabinet(appendWardrobe(a.room,row),1000);
 addRowCaps(row,shape);
 return {a,row,state};
}
const widths=plan=>plan.pieces.map(p=>p.hi-p.lo);
const caps=a=>a.items.filter(i=>i.item_id.includes(':trim-cap-'));
const save=(a,row)=>applyAssistantPlan(a,prepareWardrobeRow(a,row,row.cabinets[0].id));
const scenes=[];
for(const [wall,shape] of Object.entries({A:'double',B:'vertical',C:'angle',D:'flat'}))test('Shared '+shape+' against wall '+wall,()=>{
 const {a,row,state}=run(wall,shape,true);
 const plan=previewRowCap(row,a);
 assert.deepEqual(widths(plan),[2000,1000]);
 assert.match(rowCapDiagram(plan),/data-toe-break="1"/);
 row.capBreaks=changedToeBreaks(plan,1,0).breaks;
 save(a,row);
 assert.equal(a.items.filter(i=>i.blank_plinth_run).length,1);
 const count=shape==='double'||shape==='angle'?2:1;
 assert.equal(caps(a).length,2*count);
 assert.equal(caps(a).filter(i=>i.blank_cap_run).length,count);
 for(const p of caps(a)){
  assert.equal(p.width,p.blank_cap_run?2000:1000);
  assert.equal(p.blank_thickness_mm,18);
 }
 scenes.push(JSON.stringify({schema_version:2,room:a.room,items:a.items}));
 state.items=JSON.parse(JSON.stringify(state.items));
 const old=readWardrobeRow(a,wall);
 assert.deepEqual(old.capBreaks,row.capBreaks);
 assert.deepEqual(widths(previewRowCap(old,a)),[1000,2000]);
 for(const c of old.cabinets){
  state.selected_item_id=c.id+':left';
  assert.equal(selectedCarcass(a).items.filter(i=>i.item_id.includes(':trim-cap-')).length,count);
 }
 resizeRowCabinet(old.cabinets[2],800);save(a,old);
 assert.equal(caps(a).find(i=>i.blank_cap_run).width,1800);
 const divided=readWardrobeRow(a,wall);divided.commonCap=false;save(a,divided);
 assert.equal(caps(a).length,count*3);assert.ok(!a.items.some(i=>i.blank_cap_run||i.assistant_carcass.row?.capGroup));
 assert.ok(a.items.some(i=>i.blank_plinth_run));
});
test('Stock, gaps, manual work and nonmatching cabinets',()=>{
 const {a,row}=run();
 const stock={length:2600,width:1800,thickness:18};
 assert.equal(capStockLimit(stock,'width',100),1780);
 assert.equal(capStockLimit(stock,'length',100),2580);
 assert.throws(()=>capStockLimit(stock,'length',1781));
 assert.throws(()=>capStockLimit({...stock,thickness:16},'length',100));
 const set=(key,v,i)=>changeRowCaps(row,(c,k)=>k===i?{...c,[key]:v}:c);
 set('gapLeft',32,0);set('gapRight',20,2);
 assert.deepEqual(widths(previewRowCap(row,a)),[1968,980]);
 save(a,row);
 scenes.push(JSON.stringify({schema_version:2,room:a.room,items:a.items}));
 const old=readWardrobeRow(a,'A');
 old.cabinets[0].fields.surround.cap.gapRight=2;
 assert.throws(()=>previewRowCap(old,a),/зазор/);
 old.cabinets[0].fields.surround.cap.gapRight=0;
 old.cabinets[1].fields.surround.cap.inset=5;
 assert.throws(()=>previewRowCap(old,a),/глубину/);
 caps(a).find(i=>i.blank_cap_run).production_note='Не делить';
 assert.throws(()=>readWardrobeRow(a,'A'));
});
for(const [shape,stock] of [['flat',16],['vertical',25],['angle',25],['double',18]])test('Individual stock '+shape+' '+stock,()=>{
 const {a,row}=run('B',shape);
 const panel=crypto.randomUUID();
 changeRowCaps(row,c=>({...c,stock,panel,height:shape==='flat'?stock:c.height}));
 save(a,row);
 for(const p of caps(a)){
  assert.equal(p.body_variant_id,panel);
  assert.equal(p.blank_thickness_mm,stock);
  if(shape==='flat')assert.equal(p.elevation_mm,2300-stock);
  if(shape==='angle'&&p.blank_axis==='horizontal')assert.equal(p.depth,100-stock);
 }
 scenes.push(JSON.stringify({schema_version:2,room:a.room,items:a.items}));
 const old=readWardrobeRow(a,'B');old.commonCap=false;save(a,old);
 for(const p of caps(a))assert.equal(p.body_variant_id,panel);
 const edit=readWardrobeRow(a,'B');
 changeRowCaps(edit,c=>{delete c.stock;delete c.panel;if(c.shape==='flat')c.height=18;return c;});
 save(a,edit);
 for(const p of caps(a)){assert.equal(p.blank_thickness_mm,18);assert.notEqual(p.body_variant_id,panel);}
});
test.after(()=>{if(process.env.MF_CAP_TEST_OUTPUT)writeFileSync(process.env.MF_CAP_TEST_OUTPUT,'['+scenes.join(',')+']');});
