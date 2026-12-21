import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeDocument} from '../../backend/v2/constructor_native.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {applyKitchenLayout,quickKitchenLayouts} from '../../backend/v2/cabinet_assets/planner/kitchen-layouts.mjs';
import {kitchenRoomAdjustment} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {applyKitchenParameters,cornerReturnFields,fitCornerOpening,blindFromReturn,fitKitchenRowAdjustment,refitKitchenAfterRoomChange,standardFields,saveKitchen,previewKitchenWallGaps} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {KITCHEN_PLANNING_DEFAULTS,kitchenUpperDimensions,projectKitchenFields,projectStockKitchen} from '../../backend/v2/cabinet_assets/planner/kitchen-planning.mjs';
import {kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {surroundLayout} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround.mjs';
import {kitchenWallOffset} from '../../backend/v2/cabinet_assets/planner/cabinet-actions.mjs';
import {kitchenRowSpace,kitchenWallGaps,nextKitchenPosition} from '../../backend/v2/cabinet_assets/planner/kitchen-row-space.mjs';
import {kitchenLoftFields,kitchenLoftHosts} from '../../backend/v2/cabinet_assets/planner/kitchen-loft.mjs';
import {planLoftHardware} from '../../backend/v2/cabinet_assets/planner/kitchen-loft-hardware.mjs';
import {MeshFactory} from '../../backend/v2/cabinet_assets/planner/module-mesh.mjs';
import {WardrobeMotion} from '../../backend/v2/cabinet_assets/planner/wardrobe-motion.mjs';
import {Vector3} from '../../backend/v2/cabinet_assets/planner/vendor/three.module.js';
import {kitchenTopTrimPlans} from '../../backend/v2/cabinet_assets/planner/kitchen-top-trims.mjs';
import {fitSavedCornerPlinths,splitPlinths} from '../../backend/v2/cabinet_assets/planner/wardrobe-plinth-runs.mjs';
import {kitchenTrimPieces,putKitchenTrim} from '../../backend/v2/cabinet_assets/planner/kitchen-trims.mjs';
import {stockMezzaninePlans} from '../../backend/v2/cabinet_assets/planner/kitchen-stock-mezzanine.mjs';
import {DEFAULT_MATERIALS,DEFAULT_WORKTOP_ID,kitchenRuns,sourceProduction} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';

function project(width=2400,height=2700,settings){
 const state={items:[],room:{width,height,depth:3400,setup_complete:true},kitchenParameters:settings};
 let selection;
 return new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,template:()=>null,
  material:()=>null,selected:()=>state.items.find(i=>i.item_id===selection),select:id=>{selection=id;},refresh(){}});
}
function add(a,id,values={}){
 const f={...standardFields(a,id),...values},spec=kitchenSpec(f),box=surroundLayout(spec);
 const row=kitchenRowSpace(a.items,a.room,'A',id.startsWith('wall-')?'wall':'base');
 return saveKitchen(a,{fields:f,rowPosition:nextKitchenPosition(row,box.width,box.depth,kitchenWallOffset(spec,box),spec.elevation),fixture:null});
}

test('quick layouts retain equipment across size thresholds and always account for every millimetre',()=>{
 for(let length=1600;length<=6000;length++){
  const plans=quickKitchenLayouts(length);
  assert.ok(plans.length);
  assert.equal(new Set(plans.map(p=>p.key)).size,plans.length);
  for(const plan of plans){
   assert.equal(plan.lower.reduce((n,m)=>n+m.width,plan.left+plan.right),length);
   assert.ok(plan.right>=40&&plan.right<=1200);
  }
  if(length>=2500)assert.equal(plans[0].key,'working-450');
 }
 for(const [width,key] of [[2799,'working-450'],[2849,'compact'],[2999,'tower-800'],[2999,'working-450'],[3000,'working-600']]){
  const plan=quickKitchenLayouts(width).find(p=>p.key===key);
  const [next]=quickKitchenLayouts(width+1,plan);
  assert.deepEqual(next,{...plan,right:plan.right+1,length:width+1});
  assert.deepEqual(quickKitchenLayouts(width,next)[0],plan);
 }
 const wide=quickKitchenLayouts(3000).find(p=>p.key==='working-600');
 assert.deepEqual(quickKitchenLayouts(2985,wide)[0],{...wide,length:2985,left:45,right:40});
 assert.equal(quickKitchenLayouts(2979,wide).some(p=>p.key===wide.key),false);
});

function measuredKitchen(length,key,wall='A'){
 const a=project(length,2700,KITCHEN_PLANNING_DEFAULTS);
 a.room.depth=length;
 const plan=quickKitchenLayouts(length).find(p=>p.key===key);
 applyKitchenLayout(a,kitchenRowSpace(a.items,a.room,wall,'base'),plan);
 return a;
}

test('long ready kitchens split standard worktops and plinths at cabinet boundaries within trimmed stock',()=>{
 for(const [length,wall] of [[3000,'A'],[4700,'B'],[4700,'C'],[4700,'D']]){
  const a=measuredKitchen(length,'storage',wall);
  const plinths=a.items.filter(it=>it.item_id.endsWith(':plinth'));
  assert.ok(plinths.length>1&&plinths.every(it=>it.blank_length_mm<=2780));
  const [run]=kitchenRuns(a.items,a.room),parts=run.parts.filter(p=>p.role==='counter');
  assert.equal(parts.length,length===3000?1:2);
  assert.equal(run.countertopStockLengthMm,4100);
  assert.equal(parts.reduce((n,p)=>n+p.length,0),run.countertopActualLengthMm);
  assert.equal(run.countertopActualLengthMm,length);
  assert.equal(plinths.reduce((n,it)=>n+it.blank_length_mm,0),length);
  assert.ok(parts.every(p=>p.length>0&&p.length<=4080));
  const owners=parts.flatMap(p=>p.module_ids);
  assert.equal(new Set(owners).size,owners.length);
  assert.deepEqual([...owners].sort(),[...run.members].sort());
 }
});

test('an appliance tower and a shared plinth extend to both ends without changing their individual setbacks',()=>{
 const a=measuredKitchen(3000,'tower-800');
 const panels=()=>a.items.filter(p=>p.item_id.endsWith(':plinth')).sort((a,b)=>a.x-b.x);
 const [first,last]=panels();
 assert.equal(first.x-first.width/2,-1500);
 assert.equal(last.x+last.width/2,1500);
 assert.equal(panels().reduce((n,it)=>n+it.width,0),3000);
 const old=a.items.filter(it=>!it.kitchen_trim);
 const bare=splitPlinths(old);
 for(const it of panels())assert.equal(bare.find(p=>p.item_id===it.item_id).z,it.z);
 const legacy=[...bare,...a.items.filter(it=>it.kitchen_trim)];
 fitSavedCornerPlinths(legacy);
 const lengths=items=>items.filter(p=>p.item_id.endsWith(':plinth')).map(p=>[p.item_id,p.width,p.x,p.z]);
 assert.deepEqual(lengths(legacy),lengths(a.items));
 const checked=structuredClone(legacy);
 fitSavedCornerPlinths(legacy);assert.deepEqual(legacy,checked);
});

test('re-measurement keeps group IDs, fixtures, widths, saved edits and both rows fixed to the starting corner',()=>{
 for(const [width,key,wall] of [[2799,'working-450','A'],[2849,'compact','B'],[2999,'tower-800','C'],[2999,'tower-800','D']]){
  const a=measuredKitchen(width,key,wall),room={...a.room,width:width+1,depth:width+1};
  a.items[0].name='Ручная подпись';
  const before=structuredClone(a.items),fitted=refitKitchenAfterRoomChange(a,room);
  assert.deepEqual(a.items,before);
  assert.equal(fitted.length,before.length);
  for(const it of fitted){
   const old=before.find(p=>p.item_id===it.item_id);
   assert.ok(old);
   if(it.kitchen_trim){
    const w=it.kitchen_trim.side==='right'?100:50;
    assert.equal(it.width,it.kitchen_trim.component==='post'?18:w);assert.equal(it.kitchen_trim.width_mm,w);
   }else{
    assert.deepEqual(it.assistant_carcass.spec,old.assistant_carcass.spec);
    assert.equal(it.name,old.name);
    assert.equal(it.body_variant_id,old.body_variant_id);
   }
  }
  for(const tier of ['base','wall'])assert.deepEqual(kitchenRowSpace(fitted,room,wall,tier).members,kitchenRowSpace(before,a.room,wall,tier).members);
  const previous=a.room;a.state.room=room;a.state.items=fitted;
  assert.deepEqual(refitKitchenAfterRoomChange(a,previous),before);
 }
});

test('choose the left filler, share a reduction, reject impossible changes and leave partial rows alone',()=>{
 const a=measuredKitchen(3000,'working-600'),before=structuredClone(a.items);
 const change=width=>({...a.room,width});
 const left=kitchenRoomAdjustment(a,change(3010),'left');
 assert.deepEqual(left.next,{left:60,right:50});
 const moved=refitKitchenAfterRoomChange(a,change(3010),left);
 assert.equal(kitchenRowSpace(moved,change(3010),'A','base').members[0].start,60);
 assert.deepEqual(kitchenRoomAdjustment(a,change(2985)).next,{left:45,right:40});
 assert.deepEqual(kitchenRoomAdjustment(a,change(2980)).next,{left:40,right:40});
 for(const width of [2979,5301])assert.throws(()=>refitKitchenAfterRoomChange(a,change(width)),/40.*1200/);
 assert.deepEqual(a.items,before);
 const right=()=>a.items.filter(it=>it.item_id.endsWith(':plinth')).sort((p,q)=>q.x-p.x)[0];
 const original=right();
 for(const it of a.items.filter(it=>it.kitchen_trim?.side==='right'&&!it.kitchen_trim.component))a.remove(it.item_id);
 assert.equal(right().width,original.width-50);
 assert.equal(right().z,original.z);
 assert.equal(kitchenRoomAdjustment(a,change(3010)),null);
 assert.deepEqual(refitKitchenAfterRoomChange(a,change(3010)),a.items);
});

test('width preview keeps the left edge, separates obstacles from walls, and measures both corner shoulders',()=>{
 const a=project(4200);a.room.depth=3200;
 function place(kind,x,z){
  return saveKitchen(a,{fields:standardFields(a,kind),rowPosition:{x,z,rotation:0,elevation_mm:0}});
 }
 const cabinet=place('base-drawer-unit',-1100,-1272),neighbour=place('base-drawer-unit',-200,-1272);
 a.select(cabinet+':bottom');const selected=selectedCarcass(a);
 const preview=width=>{
  const spec=kitchenSpec({...kitchenFields('base-drawer-unit',selected.metadata.spec),width});
  return previewKitchenWallGaps(a,selected,spec,surroundLayout(spec))[0];
 };
 const before=structuredClone(a.items),clear=preview(750),over=preview(950);
 assert.deepEqual([clear.wall,clear.left,clear.right,clear.nearest.right.gap],['A',700,2750,150]);
 assert.deepEqual([over.right,over.nearest.right.gap],[2550,-50]);
 assert.equal(over.nearest.right.name,a.items.find(p=>p.item_id===neighbour+':bottom').assistant_carcass.name);
 assert.deepEqual(a.items,before);
 const deep={item_id:'deep',x:0,z:0,elevation_mm:0,rotation:0,module_type:'blank',base:'wall',width:600,height:700,depth:700};
 const shallow={...deep,item_id:'shallow',x:600,depth:200};
 const column={name:'Колонна',minX:1000,maxX:1100,minZ:240,maxZ:300,minY:0,maxY:2200};
 assert.deepEqual(kitchenWallGaps(a.room,deep,[deep,shallow],{obstacles:[column]}).nearest.right,{name:'Колонна',gap:700});
 const end=place('base-drawer-unit',1570,-1272);
 a.select(end+':bottom');const endSelection=selectedCarcass(a);
 const wide=kitchenSpec({...kitchenFields('base-drawer-unit',endSelection.metadata.spec),width:1000});
 assert.equal(previewKitchenWallGaps(a,endSelection,wide,surroundLayout(wide))[0].right,-170);

 const corner=project(4200),root=saveKitchen(corner,{fields:standardFields(corner,'base-corner'),rowPosition:{x:0,z:-400,rotation:0,elevation_mm:0}});
 saveKitchen(corner,{fields:standardFields(corner,'base-swing')});
 corner.select(root+':bottom');const current=selectedCarcass(corner),mate=cornerReturnFields(corner,root).fields;
 const fields={...kitchenFields('base-corner',current.metadata.spec),width:950};
 const spec=kitchenSpec(fitCornerOpening(fields,blindFromReturn(fields,mate),mate));
 const full=previewKitchenWallGaps(corner,current,spec,surroundLayout(spec));
 const short=previewKitchenWallGaps(corner,current,spec,surroundLayout(spec),{...mate,width:500});
 assert.deepEqual([full[0].wall,full[1].wall],['A','D']);
 assert.deepEqual(short[0],full[0]);
 assert.equal(short[1].left+short[1].right-full[1].left-full[1].right,100);
 assert.equal(cornerReturnFields(corner,root).fields.width,600);
});
function addLoft(a,host,values={}){
 const p=a.state.kitchenParameters.upperMezzanine;
 const fields=kitchenLoftFields({...standardFields(a,'wall-loft'),height:p.height},kitchenLoftHosts(a).find(candidate=>candidate.id===host),p.projection);
 return saveKitchen(a,{fields:{...fields,...values}});
}
const settings={...KITCHEN_PLANNING_DEFAULTS,upperLevelMode:'ceiling',upperTop:'trim',upperMezzanine:{height:400,projection:100}};
const adjust={wall:'A',side:'right',mount:'wall',width:60,thickness:18,projection:0,method:'spread',equal:false};

test('the preset reserves height, a loft is added manually, and the flat cornice follows its roof',()=>{
 const a=project(3000,2700,settings);
 assert.deepEqual(kitchenUpperDimensions(settings,a.room),{top:2700,elevation:1460,height:822,mezzanine:400,finish:18});
 const id=add(a,'wall-swing');
 const get=(group,k,items=a.items)=>items.find(i=>i.item_id===group+':'+k);
 assert.equal(get(id,'left').height,822);
 assert.ok(!get(id,'mezz-top'));
 assert.equal(kitchenTopTrimPlans(a.items,a.room,settings)[0].item.elevation_mm,2282);
 const loft=addLoft(a,id);
 assert.notEqual(loft,id);
 assert.equal(get(loft,'bottom').elevation_mm,2282);
 assert.equal(get(loft,'top').elevation_mm+18,2682);
 assert.equal(get(loft,'door-left').z-get(id,'door-left').z,100);
 assert.equal(get(loft,'door-left').assistant_carcass.spec.front.hinges,undefined);
 assert.ok(!kitchenLoftHosts(a).some(candidate=>candidate.id===id));
 const filler={cabinet_id:id,side:'right',mount:'wall',width_mm:60,height_mm:null,projection_mm:0};
 assert.equal(putKitchenTrim(a,{...filler,tier:'body'}).item.z,get(id,'door-left').z);
 assert.deepEqual(kitchenTopTrimPlans(a.items,a.room,settings).map(({item})=>[item.blank_axis,item.elevation_mm,item.height]),[['horizontal',2682,18]]);
 const refitted=refitKitchenAfterRoomChange(a,{...a.room,height:2800});
 assert.equal(get(id,'left',refitted).height,922);
 assert.equal(get(loft,'bottom',refitted).elevation_mm,2382);
 assert.equal(get(loft,'top',refitted).elevation_mm+18,2782);
 assert.equal(get(id,'left').height,822);
 const manual={...standardFields(a,'wall-swing'),height:680,kitchenOverrides:['height']};
 assert.equal(projectKitchenFields(manual,settings,a.room).height,680);
});

test('a pinned drying cabinet keeps its 600 mm width when the two adjustable upper facades shrink',()=>{
 const a=project(1800,2700);
 add(a,'wall-swing');
 const id='bazis.1ac4fadd97b7',model=sourceProduction({bazis_id:id});
 const draft={item_id:'dryer',name:'Шкаф с сушкой',module_type:'wall_cabinet',width:600,height:720,depth:317,
  x:0,z:-1541.5,rotation:0,elevation_mm:1458,base:'wall',base_height:0,body_height:720,shelves:[],
  bazis_id:id,bazis_file:model.source_file,bazis_sha256:model.source_sha256,layout:'doors',drawers:0,handles:'handles'};
 a.state.items.push(draft);
 add(a,'wall-swing');
 const plan=fitKitchenRowAdjustment(a,{...adjust,tier:'wall',equal:true});
 assert.deepEqual(plan.placements.map(m=>m.newWidth),[570,600,570]);
 assert.equal(plan.result.find(i=>i.item_id==='dryer').bazis_sha256,draft.bazis_sha256);
 assert.equal(plan.result.find(i=>i.kitchen_trim).width,60);
 const mounted=projectStockKitchen(draft,settings,a.room);
 assert.deepEqual(stockMezzaninePlans([mounted],a.room),[]);
 assert.equal(mounted.bazis_sha256,draft.bazis_sha256);
 const legacy=projectStockKitchen({...draft,kitchenMezzanine:settings.upperMezzanine},settings,a.room);
 assert.ok(stockMezzaninePlans([legacy],a.room).some(({item})=>item.name.includes('Антресоль')));
});

test('a right filler reduces the flexible bottom leaves equally and reserves the oven and 450 mm dishwasher',()=>{
 const a=project(2250,2700);
 const aId=add(a,'base-swing',{swing:'pair'}),bId=add(a,'base-oven');
 const cId=add(a,'base-dishwasher',{width:450}),dId=add(a,'base-swing');
 const plan=fitKitchenRowAdjustment(a,{...adjust,tier:'base'});
 assert.deepEqual(plan.placements.map(m=>[m.id,m.newWidth,m.fixed]),[[aId,560,false],[bId,600,true],[cId,450,true],[dId,580,false]]);
 assert.equal(plan.result.find(i=>i.kitchen_trim).width,60);
 assert.equal(a.items.find(i=>i.assistant_carcass?.group_id===aId).assistant_carcass.spec.width,600);
 a.state.items=plan.result;a.state.kitchenRowMargins={[plan.key]:plan.margins};
 const removed=fitKitchenRowAdjustment(a,{...adjust,tier:'base',width:0});
 assert.deepEqual(removed.placements.map(m=>m.newWidth),[600,600,450,600]);
 assert.ok(!removed.result.some(i=>i.kitchen_trim));
});

test('a tall filler splits at the workshop datum, extends the toe kick and exports every board',async()=>{
 const a=project(3000,2850);
 const tower={item_id:'tower',name:'Пенал',module_type:'tall_cabinet',x:0,z:-900,width:600,height:2850,depth:550,
  layout:'doors',drawers:0,rotation:0,base:'plinth',base_height:100,body_height:2750,body_variant_id:DEFAULT_MATERIALS.body_variant_id};
 a.state.items.push(tower);
 const setup={cabinet_id:tower.item_id,side:'right',mount:'wall',tier:'tall',start:'plinth',width_mm:60,height_mm:null,projection_mm:0,joints_mm:[2200]};
 const trim=putKitchenTrim(a,setup);
 assert.deepEqual(trim.items.filter(it=>!it.kitchen_trim.component).map(it=>[it.elevation_mm,it.height]),[[100,2100],[2200,650],[0,100]]);
 assert.deepEqual(kitchenTrimPieces(100,2850,[],2200),[{bottom:100,height:2100},{bottom:2200,height:650}]);
 assert.throws(()=>kitchenTrimPieces(0,3000,[2800]),/2700/);
 const model=JSON.parse(await nativeDocument({scene:{items:trim.next,room:a.room},name:'QA',exportedAt:'2026-12-09T12:00:00Z',
  materials:{[tower.body_variant_id]:{name:'Белый',article:'605 PO',thickness:18}}}));
 assert.equal(model.minimum_importer,'9.9.91');
 assert.equal(model.items.filter(p=>p.blank).length,7);
 const [front,,liner,post]=trim.items;
 assert.equal(front.z-front.depth/2,liner.z+liner.depth/2);
 assert.equal(post.z+40,liner.z-liner.depth/2);
 assert.deepEqual([front.width,liner.width,post.width,post.depth,post.x-post.width/2],[60,60,18,80,300]);
 a.state.items=trim.next;a.remove(trim.items[1].item_id);
 assert.deepEqual(a.items.map(i=>i.item_id),[tower.item_id]);
});

test('a manually added row of lofts exports its own cabinet parts and one wide horizontal cornice',async()=>{
 const a=project(3000,2700,{...settings,upperBack:'perimeter',upperBackOffset:10});
 const hosts=Array.from({length:3},()=>add(a,'wall-swing'));
 const lofts=hosts.map(id=>addLoft(a,id));
 const materials=Object.fromEntries(a.items.filter(i=>i.body_variant_id).map(i=>[i.body_variant_id,
  {name:'QA',article:'QA',thickness:i.blank_thickness_mm}]));
 const model=JSON.parse(await nativeDocument({scene:{items:a.items,room:a.room,kitchenParameters:a.state.kitchenParameters},
  name:'QA',exportedAt:'2026-12-09T12:00:00Z',materials}));
 assert.equal(model.minimum_importer,'9.9.91');
 const hangers=model.items.filter(it=>it.fitting_id==='cabinet-hanger');
 assert.equal(hangers.length,6);
 assert.ok(hangers.every(it=>it.article==='123813')); // existing custom 10 mm groove
 for(const id of lofts){
  assert.ok(model.items.some(row=>row.blank_item_id===id+':door-left'));
  const rows=model.items.filter(row=>row.joined_panel_id===id+':door-left');
  assert.deepEqual(rows.map(row=>[row.kitchen_loft_hardware,row.article,row.host_blank_id]),[
   ['hinge','112602',id+':top'],['hinge','112602',id+':top'],
   ['spring','115816',id+':left'],['spring','115816',id+':right']
  ]);
  assert.ok(rows.every(row=>!row.elastic_resize&&row.assembly_module?.number&&row.cabinet_block.id===id));
 }
 assert.ok(!model.items.some(row=>row.blank_item_id?.startsWith('kitchen-fascia-')));
 assert.deepEqual(model.items.filter(row=>row.blank_item_id?.startsWith('kitchen-cornice-')).map(row=>[row.blank.axis,row.target.width]),[['horizontal',1800]]);
});

test('a separate loft raises its lower edge and keeps its top hinge and side bracket in place',()=>{
 const a=project(3000,2700,settings),host=add(a,'wall-swing'),loft=addLoft(a,host,{loftLift:'115818',shelves:1});
 const door=a.items.find(it=>it.item_id===loft+':door-left');
 const {parts,issue}=planLoftHardware(door,a.items);
 assert.equal(issue,'');assert.deepEqual(parts.map(row=>row.article),['112602','112602','115818','115818']);
 const factory=new MeshFactory(a,()=>{});
 const group=factory.build(door);
 factory.position(group,door);
 const entries=new Map([[door.item_id,{group}]]),motion=new WardrobeMotion();
 const top=()=>group.localToWorld(new Vector3(0,door.height/1000,door.depth/2000));
 const lower=()=>group.localToWorld(new Vector3(0,0,door.depth/2000));
 const bracket=()=>group.userData.loftHardware[2].fixed.getWorldPosition(new Vector3());
 const hinge=top(),closed=lower(),installed=bracket();
 motion.show(loft);
 for(const degrees of [35,90]){
  motion.setDegrees(door.item_id,degrees);
  motion.pose(entries,[door]);
  assert.ok(top().distanceTo(hinge)<1e-8);
  assert.ok(bracket().distanceTo(installed)<1e-8);
  assert.ok(lower().y>closed.y+.05);
  assert.equal(group.rotation.x,-degrees*Math.PI/180);
 }
 assert.ok(Math.abs(lower().y-hinge.y)<1e-8);
 motion.close();motion.step(0,true);motion.pose(entries,[door]);
 assert.ok(lower().distanceTo(closed)<1e-8);
 assert.equal(door.assistant_carcass.spec.kitchenLiftArticle,'115818');
 factory.release(group);factory.dispose();
});

test('a short loft keeps the selected dimensions and uses only a lift that fits',()=>{
 for(const [height,articles] of [[225,['112602','112602','115817','115817']],[150,['112602','112602']]]){
  const a=project(3000,2700,settings),host=add(a,'wall-swing'),loft=addLoft(a,host,{height});
  const front=a.items.find(it=>it.item_id===loft+':door-left');
  assert.equal(front.height,height-3);
  const {parts,issue}=planLoftHardware(front,a.items);
  assert.deepEqual(parts.map(row=>row.article),articles);
  assert.equal(Boolean(issue),height===150);
 }
});

test('project base heights refit saved and new cabinets while retaining the finished worktop datum',async()=>{
 const a=project(3000,2700);
 const first=add(a,'base-swing'),upper=add(a,'wall-swing');
 const prefs={...KITCHEN_PLANNING_DEFAULTS,plinthHeight:150,worktopThickness:36};
 applyKitchenParameters(a,prefs,true);
 const get=(id,key)=>a.items.find(i=>i.item_id===id+':'+key);
 const bottom=get(first,'bottom');
 assert.equal(bottom.elevation_mm,150);
 assert.equal(get(first,'left').assistant_carcass.spec.height,674);
 assert.equal(get(first,'plinth').height,147);
 assert.equal(bottom.countertopThicknessMm,36);
 assert.notEqual(bottom.countertopMaterialId,DEFAULT_WORKTOP_ID);
 assert.equal(get(upper,'left').elevation_mm,1460);
 const second=add(a,'base-swing');
 assert.equal(get(second,'bottom').elevation_mm,150);
 assert.equal(get(second,'left').assistant_carcass.spec.height,674);
 const counter=kitchenRuns(a.items,a.room).flatMap(r=>r.parts).find(p=>p.role==='counter');
 assert.equal(counter.thickness,36);
 assert.equal(counter.position.y+counter.thickness/2,860);

 const next={...prefs,plinthHeight:135,worktopThickness:20};
 applyKitchenParameters(a,next,true);
 assert.equal(get(first,'bottom').elevation_mm,135);
 assert.equal(get(first,'left').assistant_carcass.spec.height,705);
 assert.equal(get(first,'plinth').height,132);
 assert.equal(get(first,'bottom').assistant_carcass.spec.feet.heightMm,135);
 assert.equal(get(first,'bottom').countertopThicknessMm,20);
 const materials=Object.fromEntries(a.items.filter(i=>i.body_variant_id).map(i=>[i.body_variant_id,
  {name:'QA',article:'QA',thickness:i.blank_thickness_mm}]));
 const payload=JSON.parse(await nativeDocument({scene:{items:a.items,room:a.room,kitchenParameters:next},name:'QA',
  exportedAt:'2026-12-10T00:00:00Z',materials}));
 const exported=payload.kitchen_production.runs.flatMap(r=>r.parts).find(p=>p.role==='counter');
 assert.equal(exported.thickness,20);
 assert.equal(exported.position.y+exported.thickness/2,860);
 assert.ok(payload.items.some(i=>i.blank_item_id===first+':bottom'&&i.production_note.includes('135 мм')));
 assert.ok(!payload.items.some(i=>i.host_blank_id===first+':bottom'&&i.article==='86502'));
});

test('project plinth and worktop settings preserve the library donor and resize its site geometry',()=>{
 const a=project(1800,2700);
 const id='bazis.3079d0656398',p=sourceProduction({bazis_id:id});
 const base={item_id:'native',name:'НМД2',module_type:'base_cabinet',width:600,height:820,depth:510,
  x:0,z:-1395,rotation:0,base:'plinth',base_height:100,body_height:720,worktop_thickness:38,
  bazis_id:id,bazis_file:p.source_file,bazis_sha256:p.source_sha256,layout:'doors',drawers:0,handles:'handles',shelves:[]};
 const result=projectStockKitchen(base,{...KITCHEN_PLANNING_DEFAULTS,plinthHeight:150,worktopThickness:36},a.room);
 assert.equal(result.bazis_sha256,base.bazis_sha256);
 assert.deepEqual([result.body_height,result.base_height,result.worktop_thickness,result.height],[674,150,36,824]);
});

test('VMD2 keeps separately assigned finishes after plinth is changed from 50 to 65',()=>{
 const a=project(1800,2700);
 const id='bazis.1ac4fadd97b7',model=sourceProduction({bazis_id:id});
 const draft={item_id:'dryer',name:'Шкаф с сушкой',module_type:'wall_cabinet',width:600,height:720,depth:317,
  x:0,z:-1541.5,rotation:0,elevation_mm:1458,base:'wall',base_height:0,body_height:720,shelves:[],
  bazis_id:id,bazis_file:model.source_file,bazis_sha256:model.source_sha256,layout:'doors',drawers:0,handles:'handles'};
 a.state.items.push(draft);
 const body='00000000-0000-4000-8000-000000000001',front='00000000-0000-4000-8000-000000000002';
 Object.assign(draft,{body_variant_id:body,front_variant_id:front});
 const old={...KITCHEN_PLANNING_DEFAULTS,plinth:50,upperHeight:720,upperTop:'open',lowerHeight:858,apron:600};
 a.state.kitchenParameters=old;
 applyKitchenParameters(a,{...old,plinth:65},true);
 const current=a.items.find(it=>it.item_id==='dryer');
 assert.equal(current.body_variant_id,body);
 assert.equal(current.front_variant_id,front);
 assert.equal(current.bazis_sha256,draft.bazis_sha256);
});
