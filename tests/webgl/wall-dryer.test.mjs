import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {kitchenFields,kitchenSpec,visibleKitchenModels} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {wallDryers,dryerChoices,dryerWidths,dryerWidthsFor,dryerAtWidth,dryerFit,dryerGapLimit,dryerLayout,setDryerWidth,nativeDryers} from '../../backend/v2/cabinet_assets/planner/wall-dryer.mjs';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {doorHinges} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinges.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {standardFields,saveKitchen,kitchenMaterials} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {MeshFactory} from '../../backend/v2/cabinet_assets/planner/module-mesh.mjs';
import {localPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';

function build(p,height,gap,rotation=0){
 const f={...kitchenFields('wall-dryer'),height,dryerArticle:p.article,dryerGap:gap};
 setDryerWidth(f,p.width);
 const spec=kitchenSpec(f),group_id='qa',b=buildCarcass(spec,{idPrefix:group_id});
 const position={x:22,z:88,rotation,elevation_mm:spec.elevation};
 const items=placeCarcass(b,position).map(it=>({...it,assistant_carcass:{spec,group_id,position}}));
 return {spec,items,b};
}
test('New rack choices exclude only NORWIG 450, including suggestions and row widths',()=>{
 const offered=new Set(dryerChoices().map(p=>p.article));
 assert.deepEqual(wallDryers.filter(p=>!offered.has(p.article)).map(p=>p.article),['123861']);
 for(const code of '131229 131230 131231 131232 131233 131234 131333 131334 131336 131337 131338'.split(' ')){
  assert.ok(offered.has(code),code);
 }
 assert.deepEqual(dryerWidths,[400,500,600,700,800,900,1000]);
 assert.equal(dryerAtWidth(450,'38402'),undefined);
 assert.throws(()=>setDryerWidth(kitchenFields('wall-dryer'),450),/50 мм.*500 или 400 мм/);
 assert.deepEqual(dryerWidthsFor('123861'),[400,450,500,600,700,800,900,1000]);
 assert.equal(dryerAtWidth(450,'123861').article,'123861');
});
test('All 61 pinned two-tier sets fit 18 mm sides, including the 850 / 851 boundary and both gap limits',()=>{
 assert.ok(visibleKitchenModels().some(m=>m.id==='wall-dryer'));
 assert.equal(new Set(wallDryers.map(p=>p.sha)).size,61);
 const source=readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url),'utf8');
 for(const p of wallDryers){
  assert.ok(source.includes('"dryer-'+p.article+'":{"article":"'+p.article+'","sha":"'+p.sha+'"'));
  for(const [height,gap,rotation] of [[582,250,0],[720,250,0],[850,250,90],[851,300,180],[900,200,270],[1060,250,0]]){
   const {spec,items,b}=build(p,height,gap,rotation);
   const get=key=>items.find(it=>it.item_id==='qa:'+key);
   assert.equal(spec.shelves,Number(height>850));
   assert.equal(Boolean(get('bottom')),!p.profile);
   assert.equal(get('rear-brace'),undefined);
   assert.equal(items.filter(it=>it.item_id.includes(':shelf-')).length,Number(height>850));
   if(height>850)assert.equal(get('top').elevation_mm-get('shelf-0-0').elevation_mm-18,gap);
   assert.deepEqual(b.hingeConflicts,[]);
   for(const door of items.filter(it=>it.item_id.includes(':door-'))){
    const axes=doorHinges(door,items).map(h=>h.position.y-door.elevation_mm);
    assert.equal(axes[0],130);
    assert.equal(axes.at(-1),door.height-130);
   }
   const layout=dryerLayout(spec),fit=nativeDryers(items);
   assert.equal(fit.length,1);assert.equal(fit[0].article,p.article);
   assert.equal(fit[0].source_sha256,p.sha);assert.equal(fit[0].span_mm,p.width-36);
   assert.equal(fit[0].position.y,spec.elevation+(p.profile?0:18));
   const a=localPoint(get('left'),rotation),o=localPoint(fit[0].position,rotation);
   assert.equal(o.x-a.x,(p.width-18)/2);
   assert.equal(o.z-a.z,layout.center);
   assert.ok(layout.holes.every(h=>h.fromFront>=0&&h.fromFront<=spec.depth));
   const reload=kitchenFields('wall-dryer',JSON.parse(JSON.stringify(spec)));
   assert.deepEqual(kitchenSpec(reload).kitchenDryer,spec.kitchenDryer);
  }
 }
});
test('Every catalogue kit can be assembled at its hinge limit, but not one millimetre below',()=>{
 for(const p of wallDryers){
  const {minimum}=dryerFit(p);
  const {b,items}=build(p,minimum,250);
  assert.deepEqual(b.hingeConflicts,[],p.article);
  for(const door of items.filter(it=>it.item_id.includes(':door-'))){
   const axes=doorHinges(door,items).map(h=>h.position.y-door.elevation_mm);
   assert.equal(axes[0],130,p.article);
   assert.equal(axes.at(-1),door.height-130,p.article);
  }
  assert.throws(()=>build(p,minimum-1,250),/не хватает 1 мм/,p.article);
 }
});
test('Dryer fit reports the exact hinge or depth deficit and a compatible change',()=>{
 const f={...kitchenFields('wall-dryer'),dryerArticle:'113272',height:582};
 assert.equal(dryerLayout(kitchenSpec(f)).minimum,582);
 assert.throws(()=>kitchenSpec({...f,height:581}),/петля.*не хватает 1 мм.*до 582 мм.*INOX/);
 assert.equal(dryerLayout(kitchenSpec({...f,dryerArticle:'38402',height:496})).minimum,496);
 assert.throws(()=>kitchenSpec({...f,dryerArticle:'38402',height:495}),/не хватает 1 мм.*до 496 мм/);
 assert.throws(()=>kitchenSpec({...f,depth:290,backMount:{kind:'groove',layout:'sides',width:4,depth:8,offset:12}}),/не хватает 6 мм.*до 296 мм/);
 assert.throws(()=>kitchenSpec({...f,dryerArticle:'59854',depth:326}),/превышение на 1 мм.*до 325 мм/);
});
test('Mounting patterns, back groove, SKU corrections and unsupported dimensions',()=>{
 const f=kitchenFields('wall-dryer');
 assert.deepEqual(dryerLayout(kitchenSpec(f)).holes.map(h=>[h.y,h.fromFront]),[[55,30],[55,250],[315,30],[315,250]]);
 assert.equal(f.dryerGap,250);
 assert.deepEqual(dryerLayout(kitchenSpec({...f,dryerArticle:'113272'})).levels,[83,413]);
 assert.deepEqual(wallDryers.filter(p=>p.series==='FOCUS').map(p=>p.article).sort(),['112527','112528','112529','112530']);
 assert.throws(()=>setDryerWidth(f,670),/не хватает 30 мм.*ширину 700 или 600 мм/);
 assert.equal(kitchenSpec({...f,width:700,swing:'pair'}).kitchenDryer.side,'right');
 assert.equal(kitchenSpec({...f,height:860,dryerGap:301}).topGaps[0],301);
 assert.equal(kitchenSpec({...f,height:1300,dryerGap:400}).topGaps[0],400);
 for(const p of wallDryers){
  const {max}=dryerGapLimit(p,1300,p.width,false);
  const fields={...f,width:p.width,dryerArticle:p.article,height:1300,swing:'pair'};
  assert.ok(max>=400);
  const s=kitchenSpec({...fields,dryerGap:max});
  assert.equal(dryerLayout(s).minimum,1300);
  assert.throws(()=>kitchenSpec({...fields,dryerGap:max+1}),new RegExp('Не хватает 1 мм.*'+max+' мм'));
 }
 assert.throws(()=>kitchenSpec({...f,height:900,dryerArticle:'113272',dryerGap:400}),/Не хватает 49 мм.*351 мм/);
 assert.throws(()=>kitchenSpec({...f,depth:280,backMount:{kind:'groove',layout:'sides',width:4,depth:8,offset:12}}),/глубин/);
 assert.throws(()=>kitchenSpec({...f,depth:326,dryerArticle:'59854'}),/275–325/);
 assert.equal(dryerLayout(kitchenSpec({...f,depth:275,dryerArticle:'59854'})).center,0);
});
test('Each family has one 3D assembly with two racks, brackets and trays inside the opening',()=>{
 const seen=new Set();
 for(const p of wallDryers){
  const key=p.series+p.profile;
  if(seen.has(key)||p.width!==600)continue;seen.add(key);
  const {items,spec}=build(p,851,300),panel=items.find(i=>i.item_id==='qa:left');
  const factory=new MeshFactory({room:{width:4000,height:2700,depth:3500},items,material:()=>null});
  const group=factory.build(panel),meshes=group.children.filter(m=>m.userData.wallDryer);
  assert.equal(meshes.length,3);
  for(const m of meshes){
   m.geometry.computeBoundingBox();
   const {min,max}=m.geometry.boundingBox.clone().translate(m.position);
   assert.ok(min.x>=.009-1e-6&&max.x<=(p.width-27)/1000+1e-6,p.series);
   assert.ok(min.z>=-spec.depth/2000-1e-6&&max.z<=spec.depth/2000+1e-6,p.series);
   assert.ok(min.y>=0&&max.y<dryerLayout(spec).ceiling/1000,p.series);
   assert.equal(m.userData.article,p.article);
  }
  factory.release(group);factory.dispose();
 }
 assert.equal(seen.size,7);
});
test('Save, reopen, resize and switch between a solid floor and a framed drying rack',()=>{
 const reload=state=>new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,
  selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
 let a=reload({room:{width:5000,height:2700,depth:3600,setup_complete:true},items:[]});
 const id=saveKitchen(a,{fields:standardFields(a,'wall-dryer')});
 for(const [height,sku] of [[582,'113272'],[900,'113233'],[850,'113272'],[851,'38402']]){
  a=reload(JSON.parse(JSON.stringify(a.state)));a.select(id+':left');
  const current=selectedCarcass(a),fields=kitchenFields('wall-dryer',current.metadata.spec);
  Object.assign(fields,{materials:kitchenMaterials(current),height,dryerArticle:sku,dryerGap:267});
  saveKitchen(a,{current,fields});
  assert.equal(nativeDryers(a.items)[0].article,sku);
  assert.equal(a.items.some(i=>i.item_id===id+':bottom'),sku!=='113233');
  assert.equal(a.items.filter(i=>i.item_id.includes(':shelf-')).length,Number(height>850));
 }
});

test('The two offset lower pilots of the INOX 500 source land on the same side as the upper pair',async()=>{
 const vm=await import('node:vm'),{createRequire}=await import('node:module');
 const source=readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url),'utf8');
 const c=vm.createContext({require:createRequire(import.meta.url),process:{env:{}},historyOperations:{RegisterObjectChanging(){}}});
 vm.runInContext(source.slice(0,source.lastIndexOf('(function main()')),c);
 const p=wallDryers.find(p=>p.article==='39364');
 const {items}=build(p,720,250),item=nativeDryers(items)[0],objects=[];
 const rule=vm.runInContext("WARDROBE_FITTING_SOURCES['dryer-39364']",c);
 assert.equal(rule.anchor[0],231);
 for(const side of ['left','right'])for(const [y,z] of p.holes){
  const at={x:side==='left'?0:y===37?465:462,y,z:-z};
  objects.push({Name:'10x13',at,side,ToGlobal:()=>at,TranslateGCS(delta){at.x+=delta.x;at.y+=delta.y;at.z+=delta.z;}});
 }
 const root={Count:objects.length,Objects:objects,ToGlobal:v=>v,ToObject:v=>v};
 c.fitWallDryer(root,item,rule);
 for(const {at,side} of objects)assert.equal(at.x-rule.anchor[0],side==='left'?-232:232);
 assert.throws(()=>c.fitWallDryer({...root,Count:7},item,rule),/разметка/);
});
