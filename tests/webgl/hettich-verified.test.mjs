import test from 'node:test';
import assert from 'node:assert/strict';
import {fitMetalDrawer,nativeMetalDrawers} from '../../backend/v2/cabinet_assets/planner/workshop-drawer-kits.mjs';
import {hettichDrawers,hettichPreview} from '../../backend/v2/cabinet_assets/planner/hettich-drawers.mjs';
import {kitSearchCodes} from '../../backend/v2/cabinet_assets/planner/mf-supplier.mjs';
import {drawerMaker,drawerSeriesPhoto} from '../../backend/v2/cabinet_assets/planner/drawer-system-cards.mjs';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {existsSync} from 'node:fs';
const opts=(width,inside,depth,length)=>({mountWidth:width-36,inside,clearDepth:depth,guideLength:length,facadeHeight:350});
function build(id,n,width=600){
 const depth=Math.max(550,n+60);
 const spec=hettichDrawers[id].inside?
  wardrobeSpec({width,height:820,depth,thickness:18,back:false,sections:1,sectionShelves:[0],
    drawerBanks:[{kind:'internal',layout:'equal',gap:30,faces:[{height:null,system:id,guideLength:n},{height:null,system:id,guideLength:n}]}]}):
  kitchenSpec({...kitchenFields('base-drawer-unit'),handle:'none',height:780,width,depth,drawerSeries:'',
    drawerSystems:[id,'av-139'],drawerLengths:[n,500],drawerPins:[true,true]});
 const b=buildCarcass(spec,{idPrefix:'qa',metalMaterialId:'16',bodyMaterialId:'18'});
 for(const p of b.items)if(p.blank_thickness_mm===8)p.body_variant_id='8';
 return b.items;
}
test('Hettich source, name, length, machining kit and actual opening must stay in sync',()=>{
 const pins=new Set();
 for(const [id,p] of Object.entries(hettichDrawers)){
  assert.equal(drawerMaker(id),'Hettich');
  assert.match(p.photoSource,/^https:\/\/www\.hettich\.com\/.*\.pdf#page=\d+$/);
  assert.ok(existsSync(new URL('../../backend/v2/cabinet_assets/planner/'+drawerSeriesPhoto(id).split('/planner/')[1],import.meta.url)));
  let previous;
  for(const k of p.sizes[0].kits){
   const f=k.fragment,n=k.length;
   assert.match(f.original,/^[0-9a-f]{64}$/);
   assert.match(f.sha,/^[0-9a-f]{64}$/);
   assert.ok(f.source.includes(f.sha.slice(0,12)));
   assert.ok(!pins.has(f.sha));pins.add(f.sha);
   if(previous)assert.equal(previous.range[1],k.range[0]);
   previous=k;
   assert.throws(()=>fitMetalDrawer(id,opts(600,p.inside,k.range[0],n)),/не хватает/);
   assert.equal(fitMetalDrawer(id,opts(600,p.inside,k.range[0]+1)).kit,k);
   const fit=fitMetalDrawer(id,opts(600,p.inside,850,n));
   assert.equal(fit.kit,k);
   assert.ok(kitSearchCodes(fit).includes(k.hardware[0].article));
   const width=n%100===0?600:800,items=build(id,n,width);
   const native=nativeMetalDrawers(items,id=>({thickness:Number(id)}));
   const part=role=>items.find(v=>v.item_id==='qa:drawer-0-0-'+role);
   assert.equal(native.rows[0].target.width,width-36);
   assert.equal(native.rows[0].source_sha256,f.sha);
   assert.equal(part('bottom').depth,k.boards.bottom.d);
   assert.equal(part('rear').height,k.boards.rear.h);
   for(const role of Object.keys(k.boards))assert.ok(native.suppress.has(part(role).item_id));
   if(p.wooden){
    assert.equal(native.rows[0].metal_drawer_materials,undefined);
    assert.equal(part('side-right').x-part('side-left').x,part('bottom').width+16);
    assert.equal(part('front').blank_thickness_mm,16);
   }
   if(f.guide){
    assert.equal(native.rows[1].source_sha256,f.guide.sha);
    assert.equal(native.rows[1].position.y,native.rows[0].position.y+40);
   }
  }
 }
 assert.equal(pins.size,240);
 for (const id of ['ht-qv6','ht-qv6-i','ht-q25hd','ht-q25','ht-q25hd-i','ht-q25-i'])
  assert.equal(hettichDrawers[id],undefined);
 for (const id of ['av-187-i-g-il-a-q','av-77-q'])
  assert.deepEqual(hettichDrawers[id].sizes[0].kits.map(k=>k.length),[500]);
});
test('Choosing another article changes floor stock, depth, cut width and rear height',()=>{
 for(const [id,dims] of [['av-77-q',[540,8,474,46]],['av-101',[540,16,479,54]],['ht-actro5',[522,16,490,50]]]){
  const items=build(id,500);
  const a=items.find(v=>v.drawer_kit),rear=items.find(v=>v.item_id.endsWith('0-0-rear'));
  assert.deepEqual([a.width,a.height,a.depth,rear.height],dims);
  if(id==='av-77-q')assert.throws(()=>nativeMetalDrawers(items,()=>({thickness:16})),/8 мм/);
 }
 assert.throws(()=>fitMetalDrawer('av-77-q',opts(600,false,680,450)),/нет направляющей/);
 assert.equal(fitMetalDrawer('av-77-q',opts(600,false,530)).kit.length,500);
 assert.ok(kitSearchCodes(fitMetalDrawer('ht-actro5',opts(600,false,503,500))).includes('9257095'));
 assert.ok(kitSearchCodes(fitMetalDrawer('av-187-il-a-q',opts(600,false,403,400))).includes('9257161'));
 assert.throws(()=>fitMetalDrawer('av-187-i-g-il-a-q',opts(600,true,511,500)),/не хватает/);
 assert.equal(fitMetalDrawer('av-187-i-g-il-a-q',opts(600,true,512,500)).kit.length,500);
});
test('The preview shows glass at measured dimensions, wooden sides are not duplicated',()=>{
 for(const id of ['av-187-i-g-il-a-q','ht-actro5']){
  const fit=fitMetalDrawer(id,opts(600,hettichDrawers[id].inside,550,500)),meshes=[];
  const view={box(group,role,w,h,d,x,y,z){const obj={role,w,h,d,position:{x,y,z},userData:{}};meshes.push(obj);return obj;}};
  hettichPreview(view,{},id,fit.product,fit.kit,fit.mountWidth-fit.kit.boards.bottom.deduction,false);
  assert.equal(meshes.filter(m=>m.userData.drawerRail).length,4);
  if(fit.product.wooden)assert.equal(meshes.length,4);
  else assert.deepEqual(meshes.filter(m=>m.role==='glass').map(m=>[m.w,m.h,m.d]),[[10,130,377],[10,130,377],[498,130,10]]);
 }
});
