import test from 'node:test';
import assert from 'node:assert/strict';
import {fitMetalDrawer,nativeMetalDrawers,kitPartCount} from '../../backend/v2/cabinet_assets/planner/workshop-drawer-kits.mjs';
import {hettichDrawers,hettichPreview} from '../../backend/v2/cabinet_assets/planner/hettich-drawers.mjs';
import {kitSearchCodes} from '../../backend/v2/cabinet_assets/planner/mf-supplier.mjs';
import {drawerMaker,drawerSeriesPhoto} from '../../backend/v2/cabinet_assets/planner/drawer-system-cards.mjs';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {validateBlank} from '../../backend/v2/cabinet_assets/planner/blanks-model.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {existsSync} from 'node:fs';
import {materialRole,resetDrawerFloorOverrides,kitchenMaterials} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
test('The 8 mm H77 floor is independent of the carcass and the rear, even after reopening',()=>{
 const key='drawer-0-0-bottom',rear='drawer-0-0-rear';
 const spec=system=>({drawerBanks:[{faces:[{system}]}]});
 const group=(system,t,id)=>({metadata:{spec:{...spec(system),kitchenMaterials:{body:'18',front:'18',parts:{}}},group_id:'qa'},
  items:[{item_id:'qa:'+key,body_variant_id:id,blank_thickness_mm:t},
         {item_id:'qa:'+rear,body_variant_id:'grey',blank_thickness_mm:16}]});
 for(const [a,thickness,b] of [['av-77-q',8,'av-187-il-a-q'],['av-187-il-a-q',16,'av-77-q']]){
  const open=group(a,thickness,'custom');
  assert.equal(materialRole(key,open.items[0]),thickness===8?'thinFloor':'drawer');
  assert.equal(materialRole(rear,open.items[1]),'drawer');
  assert.deepEqual(kitchenMaterials(open).parts,{});
  const m={parts:{[key]:'custom',[rear]:'manual'}};
  resetDrawerFloorOverrides(open,spec(a),m);
  assert.equal(m.parts[key],'custom');
  resetDrawerFloorOverrides(open,spec(b),m);
  assert.deepEqual(m.parts,{[rear]:'manual'});
  m.parts[key]='new';
  resetDrawerFloorOverrides(open,spec(b),m);
  assert.equal(m.parts[key],'new');
 }
 const item={blank_thickness_mm:16,assistant_carcass:{spec:spec('ht-actro5')}};
 for(const role of ['front','side-left','side-right'])assert.equal(materialRole('drawer-0-0-'+role,item),'drawer');
});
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
   if(p.shelf){
    assert.equal(part('rear'),undefined);
    assert.equal(part('side-right'),undefined);
    assert.equal(part('bottom').width,width-36-(id.includes('actro')?18:16));
    assert.equal(part('front').width,part('bottom').width+12);
    assert.equal(part('front').height,k.boards.front.h);
    assert.equal(part('bottom').blank_edge_code,'1111');
    assert.equal(part('front').blank_edge_code,'1111');
    assert.throws(()=>fitMetalDrawer(id,opts(599,true,850,n)),/ширине/);
    assert.throws(()=>fitMetalDrawer(id,opts(801,true,850,n)),/проём/);
   }else assert.equal(part('rear').height,k.boards.rear.h);
   for(const role of Object.keys(k.boards))assert.ok(native.suppress.has(part(role).item_id));
   if(p.wooden){
    assert.equal(native.rows[0].metal_drawer_materials,undefined);
    if(!p.shelf)assert.equal(part('side-right').x-part('side-left').x,part('bottom').width+16);
    assert.equal(part('front').blank_thickness_mm,16);
   }
   if(f.guide){
    assert.equal(native.rows[1].source_sha256,f.guide.sha);
    assert.equal(native.rows[1].position.y,native.rows[0].position.y+40);
   }
  }
 }
 assert.equal(pins.size,567);
});
test('38 mm is reserved for the installed Quadro 25 internal shelf strip',()=>{
 for(const id of ['ht-q25-shelf-i','ht-q25hd-shelf-i']){
  const front=build(id,300).find(x=>x.item_id.endsWith(':drawer-0-0-front'));
  const spec=system=>({drawerBanks:[{kind:'internal',faces:[{system}]}]});
  const issue=(patch={},s=spec(id))=>validateBlank({...front,...patch},null,null,null,null,s);
  assert.equal(front.height,38);
  assert.ok(!issue());
  assert.ok(issue({},null));
  assert.ok(issue({},spec('ht-qv6-shelf-i')));
  assert.ok(issue({blank_width_mm:39,height:39}));
  assert.ok(issue({blank_length_mm:559,width:559}));
  assert.ok(issue({item_id:'qa:drawer-0-0-rear'}));
 }

});
test('the wardrobe hardware list follows both BAZIS width joints without changing the saved kit',()=>{
 for(const [system,atLimit] of [['ht-qv6',12],['ht-actro5-i',13],['ht-q25hd-i',14]]){
  const fit=fitMetalDrawer(system,opts(800,system.endsWith('-i'),800,400));
  for(const [width,n] of [[599,12],[600,atLimit],[601,14],[1100,atLimit+2],[1101,16],[599,12]]){
   const quantity=sku=>kitPartCount(fit,fit.kit.hardware.find(h=>h.article===sku),width+fit.kit.boards.bottom.deduction);
   assert.equal(quantity('79462'),n);
   assert.equal(quantity('9047644'),n);
   assert.equal(quantity('8*35-РБ'),n-4);
  }
 }
});
test('Choosing another article changes floor stock, depth, cut width and rear height',()=>{
 for(const [id,dims] of [['av-77-q',[540,8,474,46]],['av-101',[540,16,479,54]],['ht-qv6',[524,16,500,50]],['ht-actro5',[522,16,490,50]]]){
  const items=build(id,500);
  const a=items.find(v=>v.drawer_kit),rear=items.find(v=>v.item_id.endsWith('0-0-rear'));
  assert.deepEqual([a.width,a.height,a.depth,rear.height],dims);
  if(id==='av-77-q')assert.throws(()=>nativeMetalDrawers(items,()=>({thickness:16})),/8 мм/);
 }
 assert.throws(()=>fitMetalDrawer('ht-q25hd',opts(600,false,680,500)),/нет направляющей/);
 assert.equal(fitMetalDrawer('ht-q25hd',opts(600,false,530)).kit.length,450);
 assert.ok(kitSearchCodes(fitMetalDrawer('ht-actro5',opts(600,false,503,500))).includes('9257095'));
 assert.ok(kitSearchCodes(fitMetalDrawer('av-187-il-a-q',opts(600,false,403,400))).includes('9257161'));
 assert.throws(()=>fitMetalDrawer('av-101-i',opts(600,true,511,500)),/не хватает/);
 assert.equal(fitMetalDrawer('av-101-i',opts(600,true,512,500)).kit.length,500);
});
test('The preview shows glass at measured dimensions, wooden sides are not duplicated',()=>{
 for(const id of ['av-187-i-g-il-a-q','ht-qv6']){
  const fit=fitMetalDrawer(id,opts(600,hettichDrawers[id].inside,550,500)),meshes=[];
  const view={box(group,role,w,h,d,x,y,z){const obj={role,w,h,d,position:{x,y,z},userData:{}};meshes.push(obj);return obj;}};
  hettichPreview(view,{},id,fit.product,fit.kit,fit.mountWidth-fit.kit.boards.bottom.deduction,false);
  assert.equal(meshes.filter(m=>m.userData.drawerRail).length,4);
  if(fit.product.wooden)assert.equal(meshes.length,4);
  else assert.deepEqual(meshes.filter(m=>m.role==='glass').map(m=>[m.w,m.h,m.d]),[[10,130,377],[10,130,377],[498,130,10]]);
 }
});
