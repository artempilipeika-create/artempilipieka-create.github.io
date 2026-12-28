import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {wardrobeSpec,newWardrobe} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {footPlan,footPositions} from '../../backend/v2/cabinet_assets/planner/wardrobe-feet.mjs';
import {toeDepthSvg,positionedToe} from '../../backend/v2/cabinet_assets/planner/wardrobe-floor-ui.mjs';
import {rowToeDiagram,changedToeBreaks} from '../../backend/v2/cabinet_assets/planner/wardrobe-row-toe-ui.mjs';
import {plinthGap,plinthInset} from '../../backend/v2/cabinet_assets/planner/plinth-options.mjs';
import {toeStockLimit} from '../../backend/v2/cabinet_assets/planner/wardrobe-plinth-link.mjs';
import {prepareAssistantPlan,applyAssistantPlan,selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {readWardrobeRow,appendWardrobe,resizeRowCabinet,previewRowPlinth,prepareWardrobeRow} from '../../backend/v2/cabinet_assets/planner/wardrobe-row.mjs';
import {furniture,toePlan} from '../../backend/v2/cabinet_assets/planner/furniture-placement.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {DEFAULT_MATERIALS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';

const build=f=>buildCarcass(wardrobeSpec(f),{idPrefix:'p'});
const basic=feet=>({...newWardrobe(),width:900,height:2100,depth:600,feet:{article:'86502',front:80,rear:55,...feet}});
const item=(b,k)=>b.parts.find(p=>p.key===k)?.item;
function adapter(){
 const state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
 return new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
}
function scene(a,ext){
 if(process.env.MF_TOE_TEST_OUTPUT)writeFileSync(process.env.MF_TOE_TEST_OUTPUT+ext,JSON.stringify({schema_version:2,room:a.room,items:a.items}));
}
test('Default height and unchanged dimensions after a half-mm setback, real feet and two diagram handles',()=>{
 const f=basic(),b=build(f);
 assert.equal(item(b,'plinth').height,97);assert.equal(plinthGap(b.spec),3);
 const next=positionedToe(f,21.5),n=build(next);
 assert.equal(n.spec.feet.front,69.5);assert.equal(plinthInset(n.spec),21.5);
 assert.equal(item(n,'plinth').z,item(b,'plinth').z+10.5);
 assert.deepEqual(n.envelope,b.envelope);assert.equal(footPlan(n.spec).length,6);
 for(const [i,p] of footPlan(n.spec).entries())assert.equal(p.z,footPlan(b.spec)[i].z+(i%2?0:10.5));
 const art=toeDepthSvg(n.spec);
 for(const view of ['top','side'])assert.ok(art.includes('data-toe-depth="'+view+'"'));
 assert.throws(()=>positionedToe(f,550));
 assert.throws(()=>positionedToe(f,.25));
 assert.equal(f.feet.front,80);
});
test('Returns are cut against the actual corner and rear stop for either joint',()=>{
 for(const sides of [false,true]){
  const f=basic({toeReturns:'both',toeRear:true,toeGap:8,...sides?{toeJoint:'sides'}:{}});
  const b=build(f),rear=item(b,'plinth-rear'),left=item(b,'plinth-return-left'),front=item(b,'plinth');
  assert.equal(left.depth,sides?550:532);assert.equal(front.width,sides?864:900);
  assert.equal(left.z-left.depth/2,rear.z+9);
  assert.equal(left.z+left.depth/2,front.z+(sides?9:-9));
  for(const key of ['plinth','plinth-rear','plinth-return-left','plinth-return-right']){
   const p=item(b,key);assert.equal(p.blank_edge_code,'1111');assert.equal(p.height,92);assert.equal(p.elevation_mm,0);
  }
  assert.equal(item(b,'bottom').elevation_mm,100);
 }
});
test('Independent rail combinations and physical footprint restrictions',()=>{
 const only=build(basic({toeSkipFront:true,toeRear:true,left:'side'}));
 assert.equal(item(only,'plinth'),undefined);
 assert.equal(item(only,'plinth-rear').width,882);
 assert.equal(item(only,'plinth-rear').x,9);
 assert.equal(footPositions(only.spec)[0].lockZ,false);
 const side=build(basic({toeSkipFront:true,toeReturns:'left'}));
 assert.equal(item(side,'plinth-return-left').depth,600);
 assert.equal(item(side,'plinth'),undefined);
 assert.throws(()=>build(basic({toeGap:2})),/Зазор/);
 assert.throws(()=>build(basic({toeSkipFront:true})),/планки/);
 assert.throws(()=>build(basic({toeRear:true,article:'88213',rear:60})),/63/);
 assert.throws(()=>build(basic({toeRear:true,positions:{lr:{z:39}}})),/задн/);
 assert.throws(()=>build(basic({toeReturns:'left',left:'side'})),/пересекает/);
});
for(const rotation of [0,90,180,270])test('Reopen and resize all perimeter pieces at '+rotation,()=>{
 const f=basic({toeReturns:'both',toeRear:true,toeGap:8}),a=adapter();
 const spec=wardrobeSpec(positionedToe(f,21.5));
 applyAssistantPlan(a,prepareAssistantPlan(a,{action:'create',spec},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,
  rowPosition:{rotation,x:0,z:0,elevation_mm:0}}));
 const get=k=>a.items.find(i=>i.item_id.endsWith(':'+k));
 a.select(get('plinth-rear').item_id);
 const selected=selectedCarcass(a);
 assert.deepEqual(selected.metadata.spec.feet,spec.feet);
 assert.equal(get('plinth-return-left').depth,542.5);
 if(rotation===90)scene(a,'');
 applyAssistantPlan(a,prepareAssistantPlan(a,{action:'update',spec:wardrobeSpec({...f,width:980})},{}));
 assert.equal(get('plinth-rear').width,980);assert.equal(get('plinth').height,92);
});
test('Shared boards honor the two sheet axes, the 10 mm trims and the limit of 2780',()=>{
 const stock={length:3000,width:1920};
 assert.equal(toeStockLimit(stock,'length',97),2780);
 assert.equal(toeStockLimit(stock,'width',97),1900);
 assert.throws(()=>toeStockLimit({length:3000,width:115},'length',97),/Высота/);
});
function three(){
 const a=adapter(),row=readWardrobeRow(a,'A'),first=row.cabinets[0];
 resizeRowCabinet(first,1000);first.fields.overallHeight=2300;
 first.fields.feet={article:'86502',front:80,rear:60,left:'side',right:'side',toeGap:8};
 for(let i=0;i<2;i++)resizeRowCabinet(appendWardrobe(a.room,row),1000);
 row.plinth='shared';return {a,row};
}
test('Moving an automatic seam preserves the saved post and relocates both lengths on reopening',()=>{
 const {a,row}=three();
 const plan=previewRowPlinth(row,a),widths=p=>p.pieces.map(b=>b.hi-b.lo);
 assert.deepEqual(widths(plan),[1982,982]);
 assert.match(rowToeDiagram(row,plan),/data-toe-break="1"/);
 const next=changedToeBreaks(plan,1,0);
 assert.deepEqual(widths(next.plan),[982,1982]);
 row.breaks=next.breaks;
 applyAssistantPlan(a,prepareWardrobeRow(a,row,row.cabinets[0].id));
 const edited=readWardrobeRow(a,'A');assert.deepEqual(edited.breaks,next.breaks);
 assert.deepEqual(widths(previewRowPlinth(edited,a)),[982,1982]);
 assert.deepEqual(a.items.filter(p=>p.item_id.endsWith(':plinth')).map(b=>b.height),[92,92]);
 assert.equal(a.items.filter(p=>p.blank_plinth_notch).length,4);
 scene(a,'.row');
 const ids=furniture(a.items).map(u=>u.id);
 const replaced=toePlan(a,a.items,ids,{mode:'shared',breaks:[ids[1]]});
 assert.deepEqual(widths(replaced.plan),[1982,982]);
});
test('Do not carry a moved joint across a material limit or change the neighboring cuts',()=>{
 const {a,row}=three();
 resizeRowCabinet(row.cabinets[2],1200);
 const short=previewRowPlinth(row,{material:()=>({length:2050,width:1800})});
 assert.equal(short.limit,2030);
 assert.throws(()=>changedToeBreaks(short,1,0),/2030/);
 for(const c of row.cabinets)c.plinthGrain='width';
 const across=previewRowPlinth(row,{material:()=>({length:2800,width:1800})});
 assert.equal(across.limit,1780);assert.equal(across.pieces.length,3);
 row.cabinets[0].plinthGrain='length';assert.throws(()=>previewRowPlinth(row,{material:()=>({length:2800,width:1800})}),/текстуры/);
});
