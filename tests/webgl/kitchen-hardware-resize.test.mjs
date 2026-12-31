import test from 'node:test';
import assert from 'node:assert/strict';
import {sample,exportScene} from './kitchen-appliance-sample.mjs';
import {kitchenStretchInfo,planKitchenStretch,buildKitchenStretch,stretchKitLabel} from '../../backend/v2/cabinet_assets/planner/kitchen-stretch-model.mjs';
import {basketProduct} from '../../backend/v2/cabinet_assets/planner/kitchen-baskets.mjs';
import {standardFields,saveKitchen} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';

test('FOCUS baskets retain count, opening and exact kit on both arrows and export',async()=>{
 for(const [w,dir] of [[600,'right'],[800,'left']]){
  const {a,scene}=sample();
  const article=w===600?'114062':'114063',next=w===600?'114063':'114062';
  saveKitchen(a,{fields:{...standardFields(a,'base-basket'),basketArticle:article,width:w,basketCount:2},rowPosition:{x:0,z:0,elevation_mm:0,rotation:0}});
  const before=structuredClone(a.items),it=a.selected;
  assert.deepEqual(kitchenStretchInfo(a,it).steps,[600,800]);
  assert.throws(()=>planKitchenStretch(a,it,{dir,width:700}),/ширину/);
  const width=1400-w,preview=stretchKitLabel(it,width);
  assert.ok(preview.includes(next)&&preview.includes(article));
  const result=buildKitchenStretch(a,planKitchenStretch(a,it,{dir,width}));
  assert.deepEqual(a.items,before);
  const target=result.find(i=>i.assistant_carcass).assistant_carcass.spec;
  assert.equal(target.width,width);assert.equal(target.kitchenBasket.count,2);
  assert.equal(target.kitchenBasket.article,next);
  const pkg=await exportScene({...scene(),items:result});
  assert.equal(pkg.items.filter(i=>i.source_sha256===basketProduct(target.kitchenBasket).sha).length,2);
 }
});
test('ICON baskets stay fixed when the only other size changes the series or door',()=>{
 for(const basketArticle of ['115610','115611']){
  const {a,add}=sample();add('base-basket',{basketArticle,width:600,basketCount:1});
  assert.equal(kitchenStretchInfo(a,a.selected).fixed,true);
 }
});
test('Cargo draws on two neighbours before extending the row, preserving exact article',()=>{
 const {a}=sample();
 function insert(id,x,width,values={}){
  return saveKitchen(a,{fields:{...standardFields(a,id),width,...values},rowPosition:{x,z:0,elevation_mm:0,rotation:0}});
 }
 insert('base-swing',-225,250);const middle=insert('base-cargo',0,200);insert('base-swing',225,250);
 a.select(middle+':left');
 const it=a.selected;
 for(const dir of ['left','right']){
  const plan=planKitchenStretch(a,it,{dir,width:300,partial:true,autoEdge:true,keep:true});
  assert.deepEqual(plan.placements.map(p=>p.newWidth),[200,300,200]);
  assert.equal(plan.keep,true);
  const result=buildKitchenStretch(a,plan);
  const kit=result.find(i=>i.assistant_carcass?.group_id===middle).assistant_carcass.spec.kitchenBasket;
  assert.ok(stretchKitLabel(it,300).includes(kit.article));
  assert.equal(planKitchenStretch(a,it,{dir,width:300,partial:true,autoEdge:false,keep:true}).width,200);
 }
});
import {startSample} from '../../backend/v2/cabinet_assets/planner/kitchen-samples.mjs';
import {hangerMachining} from '../../backend/v2/cabinet_assets/planner/cabinet-hangers.mjs';

test('Microwave hanger cuts follow the shortened HDF, including after reload and rotation',async()=>{
 for(const [height,rotation] of [[650,0],[720,90],[820,180],[900,270]]){
  const {a,scene}=sample();
  const fields={...startSample(standardFields(a,'wall-swing'),'microwave'),height,hanger:'123813'};
  saveKitchen(a,{fields,rowPosition:{x:0,z:0,elevation_mm:fields.elevation,rotation}});
  const snap=JSON.parse(JSON.stringify(scene()));
  const back=snap.items.find(i=>i.item_id.endsWith(':back'));
  const doc=await exportScene(snap);
  const out=doc.items.find(i=>i.blank_item_id===back.item_id);
  const cuts=out.blank.hanger_windows;
  assert.equal(out.target.height,height-393);
  assert.deepEqual(cuts,hangerMachining(back).hanger_windows);
  assert.equal(cuts.length,2);
  for(const cut of cuts){
   assert.ok(cut.x>0&&cut.x+cut.w<out.target.width&&cut.y>0);
   assert.equal(out.target.height-cut.y-cut.h,16);
   if(height===720)assert.equal(cut.y,271);
  }
 }
});

test('Pantry 86502 pilots clear bottom confirmats on both sides and follow width',async()=>{
 for(const width of [450,500,600]){
  const {a,scene}=sample();
  const fields={...startSample(standardFields(a,'tall-storage'),'pantry'),width,feet:'86502'};
  fields.materials.drawer='1f064ff4-4b40-5af6-8d6e-3fa92083c6b0';
  saveKitchen(a,{fields,rowPosition:{x:0,z:0,elevation_mm:0,rotation:0}});
  const out=await exportScene(scene());
  const feet=out.items.filter(x=>x.source_file?.includes('86502'));
  assert.equal(feet.length,4);
  for(const foot of feet){
   const inset=width/2-Math.abs(foot.position.x);
   assert.equal(inset,50);
   assert.ok(inset-22-9>4+1.5);
  }
 }
});
