import test from 'node:test';
import assert from 'node:assert/strict';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {standardFields,saveKitchen} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {insertCornerPair,cornerMate} from '../../backend/v2/cabinet_assets/planner/kitchen-corner-pair.mjs';
import {cabinetPlacementItems} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround.mjs';
import {startKitchenPlanning} from '../../backend/v2/cabinet_assets/planner/kitchen-planning.mjs';
import {moduleSwitchOptions,applyModuleSwitch,rememberModuleSwitch} from '../../backend/v2/cabinet_assets/planner/kitchen-switch-model.mjs';
import {ovenPlan} from '../../backend/v2/cabinet_assets/planner/kitchen-workshop.mjs';
import {kitchenStretchInfo,planKitchenStretch,buildKitchenStretch,kitchenKitDragWidth} from '../../backend/v2/cabinet_assets/planner/kitchen-stretch-model.mjs';
import {localPoint,worldPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';

function project(span=5000){
 const state={room:{width:span,height:2700,depth:span,setup_complete:true},items:[]};
 return new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,
  selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
}
function row(index=1,rotation=0){
 const a=project(1800);
 const ids=[-600,0,600].map(x=>saveKitchen(a,{fields:standardFields(a,'base-swing'),
  rowPosition:{...worldPoint({x,z:0},rotation),elevation_mm:0,rotation}}));
 a.select(ids[index]+':left');
 return {a,ids};
}
const widths=a=>cabinetPlacementItems(a.items).map(p=>[p.width,localPoint(p,p.rotation).x]).sort((l,r)=>l[1]-r[1]).map(p=>p[0]);
const option=(a,key,width,params={})=>moduleSwitchOptions(a,a.selected,{onlyKey:key,widths:{[key]:width},...params})[0];
function apply(a,key,width,params){
 const before=structuredClone(a.items),old=a.selected;
 const o=option(a,key,width,params);
 assert.deepEqual(a.items,before);
 assert.equal(o.disabled,'',key+' · '+o.disabled);
 assert.ok(!o.current);
 const next=applyModuleSwitch(a,old,o);
 rememberModuleSwitch(a,old,next);
 assert.equal(next.assistant_carcass.group_id,old.assistant_carcass.group_id);
 assert.equal(new Set(a.items.map(i=>i.item_id)).size,a.items.length);
 return next.assistant_carcass.spec;
}

test('A replacement PMM keeps the clear opening, front plane and worktop, then reverses',()=>{
 for(const rotation of [0,90,180,270]){
  const {a,ids}=row(1,rotation);
  const original=kitchenStretchInfo(a,a.selected);
  const carrier=a.items.find(i=>i.item_id===ids[1]+':bottom');
  carrier.countertopStockLengthMm=3100;
  const s=apply(a,'dishwasher',450);
  assert.deepEqual(widths(a),[675,450,675]);
  assert.equal(s.kitchenModel,'base-dishwasher');
  assert.equal(s.depth,550);
  assert.equal(a.items.find(i=>i.item_id===ids[1]+':dishwasher-face').countertopStockLengthMm,3100);
  const changed=kitchenStretchInfo(a,a.selected);
  assert.equal(changed.front,original.front);
  assert.equal(changed.back,original.back);
  assert.deepEqual(changed.steps,[450,600]);
  assert.equal(option(a,'swing',600),undefined);
  assert.equal(apply(a,'dishwasher',600).depth,550);
  assert.deepEqual(widths(a),[600,600,600]);
  assert.equal(a.items.find(i=>i.item_id===ids[1]+':dishwasher-face').countertopStockLengthMm,3100);
 }
});

test('A PMM at the wall takes its 18 mm end panel out of the neighbouring body only',()=>{
 for(const index of [0,2]){
  const {a}=row(index);
  apply(a,'dishwasher',450);
  assert.deepEqual(widths(a),index?[600,732,450]:[450,732,600]);
  const sides=a.items.filter(i=>i.kitchen_trim?.appliance);
  assert.equal(sides.length,1);
  assert.equal(sides[0].blank_thickness_mm,18);
  apply(a,'dishwasher',600);
  assert.deepEqual(widths(a),[600,582,600]);
  assert.equal(a.items.filter(i=>i.kitchen_trim?.appliance).length,1);
  assert.equal(a.items.find(i=>i.kitchen_trim?.appliance).kitchen_trim.side,index?'right':'left');
 }
});

test('Exact kit widths respect user locks and the original row stays untouched on failure',()=>{
 const {a,ids}=row(),locks=new Map([[ids[0],{width:true}],[ids[2],{width:true}]]);
 const original=structuredClone(a.items);
 assert.ok(option(a,'dishwasher',450,{locks}).disabled);
 assert.ok(option(a,'cargo',250).disabled);
 assert.ok(option(a,'geo',600).disabled);
 assert.deepEqual(a.items,original);
 locks.delete(ids[2]);
 const cargo=apply(a,'cargo',151,{locks});
 assert.equal(cargo.width,151);
 assert.deepEqual(widths(a),[600,151,1049]);
 assert.ok(cargo.kitchenBasket);
 assert.equal(option(a,'geo',400,{locks}),undefined);
 const second=row();
 const geo=apply(second.a,'geo',400,{locks:new Map([[second.ids[0],{width:true}]])});
 assert.equal(geo.kitchenBasket.article,'122848');
 assert.deepEqual(widths(second.a),[600,400,800]);
});

test('Both corners keep the original joint when switching their perpendicular cabinet',()=>{
 for(const id of ['base-corner','wall-corner']){
  const a=project();startKitchenPlanning(a);
  const {cornerId,mateId}=insertCornerPair(a,id);
  const root=()=>cabinetPlacementItems(a.items).find(i=>i.item_id===cornerId);
  const position=root().assistant_carcass.position;
  const fresh=structuredClone(a.items),selected=a.selected.item_id;
  const targets=id==='base-corner'?[['dishwasher',450],['cargo',150],['geo',350],['geo',450],['oven',600],['sink',600]]:
   [['dryer',800],['hood',900],['wall',600],['vitrine',600]];
  for(const [key,w] of targets){
   if(id==='base-corner'){a.state.items=structuredClone(fresh);a.select(selected);}
   const spec=apply(a,key,w);
   assert.equal(spec.width,w);
   assert.equal(cornerMate(a,cornerId),mateId);
   assert.deepEqual(root().assistant_carcass.position,position);
   if(key==='hood')assert.ok(spec.kitchenHood);
   if(key==='dishwasher')assert.equal(root().assistant_carcass.spec.workshop.returnDepth,550);
  }
 }
});

test('GEO X under the sink requires measured clearance and never silently replaces the bowl',()=>{
 const a=project(),f=standardFields(a,'base-sink');
 saveKitchen(a,{fields:f});
 const before=structuredClone(a.items);
 assert.match(option(a,'sinkGeo',400,{sinkDrop:180}).disabled,/мойка/);
 assert.deepEqual(a.items,before);
 const b=project();
 saveKitchen(b,{fields:{...f,width:400},fixture:null});
 assert.match(option(b,'sinkGeo',400).disabled,/сифоном/);
 assert.match(option(b,'sinkGeo',400,{sinkDrop:490}).disabled,/высоте/);
 const next=apply(b,'sinkGeo',400,{sinkDrop:180});
 assert.equal(next.kitchenModel,'base-sink');
 assert.equal(next.kitchenBasket.sinkDrop,180);
 assert.ok(!apply(b,'sink',400).kitchenBasket);
});

test('Dedicated appliances keep their identity and catalogue widths from both arrows and +',()=>{
 for(const [key,w,steps] of [['cargo',200,[150,151,200,300,400]],['geo',400,[350,400,450]],['dishwasher',450,[450,600]]]){
  for(const dir of ['left','right']){
   const {a,ids}=row();
   apply(a,key,w);
   assert.deepEqual(moduleSwitchOptions(a,a.selected).map(o=>o.key),[key]);
   assert.equal(option(a,'swing',600),undefined);
   const item=a.selected,old=structuredClone(a.items),info=kitchenStretchInfo(a,item);
   assert.deepEqual(info.steps,steps);
   assert.throws(()=>planKitchenStretch(a,item,{width:231,dir}),/ширину/);
   assert.ok(option(a,key,231).disabled);
   assert.equal(kitchenStretchInfo(a,a.items.find(p=>p.item_id===ids[0]+':left')).members[1].fixed,true);
   const untouched=dir==='left'?2:0;
   for(const width of steps){
    const c=planKitchenStretch(a,item,{width,dir});
    const result=buildKitchenStretch(a,c);
    const checked=cabinetPlacementItems(result);
    const spec=checked.find(p=>p.item_id===ids[1]).assistant_carcass.spec;
    assert.equal(spec.width,width);
    assert.equal(spec.kitchenModel,'base-'+key);
    assert.equal(checked.reduce((n,b)=>n+b.width,0),1800);
    assert.deepEqual(checked.find(p=>p.item_id===ids[untouched]).assistant_carcass.position,
      old.find(p=>p.item_id===ids[untouched]+':left').assistant_carcass.position);
    if(w!==width){
     const menu=option(a,key,width,{dir});
     assert.equal(menu.disabled,'');
     assert.deepEqual(menu.next.assistant_carcass.spec.kitchenBasket,spec.kitchenBasket);
     assert.deepEqual(widths({items:menu.previewItems}),widths({items:result}));
    }
   }
   for(const width of [147,175,231,275,428,521,606]){
    const target=planKitchenStretch(a,item,{width,dir,partial:true});
    assert.ok(steps.includes(target.width));
   }
   assert.deepEqual(a.items,old);
  }
 }
});

test('A short cargo drag picks adjacent sizes, including 150 and 151 at different zoom levels',()=>{
 const sizes=[150,151,200,300,400];
 for(const unit of [.03,.28,.57,1,3]){
  for(const [a,b] of [[150,151],[151,200],[200,300],[300,400]]){
   assert.equal(kitchenKitDragWidth(sizes,a,2,unit),a);
   assert.equal(kitchenKitDragWidth(sizes,a,9,unit),b);
   assert.equal(kitchenKitDragWidth(sizes,b,-9,unit),a);
  }
  assert.equal(kitchenKitDragWidth(sizes,400,-1200,unit),150);
  assert.equal(kitchenKitDragWidth(sizes,150,1200,unit),400);
 }
});

test('Automatic cargo drags on either edge resize away from the closed wall or corner',()=>{
 for(const swing of ['left','right']){
  const a=project();startKitchenPlanning(a);
  const {cornerId,mateId}=insertCornerPair(a,'base-corner',{swing});
  apply(a,'cargo',200);
  const pos=()=>a.items.find(p=>p.assistant_carcass?.group_id===cornerId).assistant_carcass.position;
  const before=structuredClone(pos());
  for(const dir of ['left','right'])for(const width of [300,400,200,151,150]){
   const panel=a.items.find(p=>p.assistant_carcass?.group_id===mateId);
   const plan=planKitchenStretch(a,panel,{dir,width,partial:true,autoEdge:true});
   assert.equal(plan.width,width);
   a.state.items=buildKitchenStretch(a,plan);
   assert.deepEqual(pos(),before);
   assert.equal(cornerMate(a,cornerId),mateId);
   assert.equal(a.items.find(p=>p.assistant_carcass?.group_id===mateId).assistant_carcass.spec.width,width);
  }
 }
 for(const index of [0,2]){
  const {a}=row(index);
  apply(a,'cargo',200);
  const dir=index?'right':'left';
  const p=planKitchenStretch(a,a.selected,{dir,width:300,partial:true,autoEdge:true});
  assert.equal(p.width,300);
  assert.equal(widths({items:buildKitchenStretch(a,p)}).reduce((a,b)=>a+b),1800);
 }
});

test('Insufficient free space cannot create a partial-width kit, even during preview',()=>{
 const {a,ids}=row();
 apply(a,'cargo',200);
 const locks=new Map([[ids[0],{width:true}]]);
 const preview=planKitchenStretch(a,a.selected,{width:298,dir:'left',partial:true,locks});
 assert.equal(preview.width,200);
 assert.equal(preview.exact,false);
 assert.equal(planKitchenStretch(a,a.selected,{width:300,dir:'left',partial:true,locks,autoEdge:true}).width,200);
 assert.throws(()=>planKitchenStretch(a,a.selected,{width:300,dir:'left',locks}),/соседей/);
 assert.ok(option(a,'cargo',300,{dir:'left',locks}).disabled);
});

test('Width and common height are applied in one plan, oven keeps a 595 mm niche and moves its bank',()=>{
 const {a}=row();
 apply(a,'dishwasher',450);
 const pmm=apply(a,'dishwasher',600,{height:750,dir:'right'});
 assert.equal(pmm.height,750);
 assert.deepEqual(widths(a),[675,600,525]);
 assert.ok(a.items.filter(p=>p.assistant_carcass).every(p=>p.assistant_carcass.spec.height===750));
 assert.ok(option(a,'dishwasher',600,{height:590}).disabled);
 const b=row().a;
 apply(b,'oven',600);
 assert.deepEqual(moduleSwitchOptions(b,b.selected,{}).map(o=>o.key),['oven']);
 assert.ok(option(b,'oven',450).disabled);
 const top=apply(b,'oven',600,{height:800,ovenLayout:'drawer-top'});
 assert.equal(top.drawerBanks[0].bottomOffset,top.thickness+595);
 assert.equal(ovenPlan(top).fixed,false);
 const bottom=apply(b,'oven',600,{ovenLayout:'oven-top'});
 assert.equal(bottom.drawerBanks[0].bottomOffset??0,0);
 assert.equal(ovenPlan(bottom).fixed,false);
 const short=apply(b,'oven',600,{height:720});
 const limit=ovenPlan(short).drawerMinHeight;
 assert.equal(ovenPlan(short).fixed,true);
 assert.equal(ovenPlan({...short,height:limit-1}).fixed,true);
 assert.equal(ovenPlan({...short,height:limit}).fixed,false);
});

test('Upper and lower corners stretch away from the turn on either wall, preserving the return',()=>{
 for(const type of ['base-corner','wall-corner'])for(const swing of ['left','right']){
  const a=project();startKitchenPlanning(a);
  const {cornerId,mateId}=insertCornerPair(a,type,{swing});
  const part=id=>a.items.find(p=>p.assistant_carcass?.group_id===id);
  const corner=part(cornerId),returnAt=part(mateId).assistant_carcass.position;
  const {width,cornerSide}=kitchenStretchInfo(a,corner);
  assert.equal(cornerSide,swing);
  assert.throws(()=>planKitchenStretch(a,corner,{width:width-50,dir:swing}));
  const plan=planKitchenStretch(a,corner,{width:width-50,dir:swing==='left'?'right':'left'});
  a.state.items=buildKitchenStretch(a,plan);
  assert.equal(part(cornerId).assistant_carcass.spec.width,width-50);
  assert.equal(cornerMate(a,cornerId),mateId);
  assert.deepEqual(part(mateId).assistant_carcass.position,returnAt);
 }
});
