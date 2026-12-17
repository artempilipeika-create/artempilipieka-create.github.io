import test from 'node:test';
import assert from 'node:assert/strict';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {Interaction} from '../../backend/v2/cabinet_assets/planner/interaction.mjs';
import {History} from '../../backend/v2/cabinet_assets/planner/history.mjs';
import {cabinetChange,cabinetPlacementItems,commitCabinet} from '../../backend/v2/cabinet_assets/planner/cabinet-actions.mjs';
import {kitchenFeet,kitchenFields,kitchenSpec} from '../../backend/v2/cabinet_assets/planner/ai-kitchen.mjs';
import {applyAssistantPlan,prepareAssistantPlan,selectedCarcass,fitSavedBlindHinges} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {applyKitchenParameters,saveKitchen,standardFields,lowerMembers,cornerReturnFields,cornerWorktopFit,blindFromReturn,fitSavedCornerStrips} from '../../backend/v2/cabinet_assets/planner/ai-kitchen-project.mjs';
import {fixturePlans} from '../../backend/v2/cabinet_assets/planner/worktop-fixtures.mjs';
import {kitchenRowSpace} from '../../backend/v2/cabinet_assets/planner/kitchen-row.mjs';
import {applyKitchenLayout,kitchenLayouts} from '../../backend/v2/cabinet_assets/planner/kitchen-layouts.mjs';
import {KITCHEN_PLANNING_DEFAULTS,KITCHEN_HANDLE_DEFAULT} from '../../backend/v2/cabinet_assets/planner/kitchen-planning.mjs';
import {rotateXZ,kitchenRuns,MM_TO_WORLD,normalizeKitchen,PRODUCTION_MODELS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {boardProfileCuts,cornerFaceStep,nativeDoorHardware} from '../../backend/v2/cabinet_assets/planner/wardrobe-door-hardware.mjs';
import {nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {nativeDoorHinges} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinges.mjs';
import {hingeCatalogue} from '../../backend/v2/cabinet_assets/planner/wardrobe-hinge-layout.mjs';
import {findSpace,snapItem} from '../../backend/v2/cabinet_assets/planner/placement.mjs';
import {applyChanges} from '../../backend/v2/cabinet_assets/planner/mobility.mjs';
import {fitSavedCornerPlinths,splitPlinths} from '../../backend/v2/cabinet_assets/planner/wardrobe-plinth-runs.mjs';
import {surroundLayout} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround.mjs';
import {nativeFeet,panelFeet} from '../../backend/v2/cabinet_assets/planner/wardrobe-feet.mjs';
import {MeshFactory} from '../../backend/v2/cabinet_assets/planner/module-mesh.mjs';
import '../../backend/v2/cabinet_assets/planner/blanks-native.mjs';

function project(){
 let state={room:{width:5000,depth:3600,height:2700,setup_complete:true},items:[]};
 const adapter=new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,material:()=>null,
   selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),select:id=>{state.selected_item_id=id;},refresh(){},status(){},
   snapshot:()=>({name:'QA',scene:structuredClone(state)}),restore:s=>{state=structuredClone(s.scene);}});
 return adapter;
}
function add(a,kind,fields={},position){
 return saveKitchen(a,{fields:{...standardFields(a,kind),...fields},rowPosition:position});
}
const local=(it,r)=>rotateXZ(it.x,it.z,-r);
const runBack=(a)=>kitchenRuns(a.items,a.room).map(r=>[r.members,local(r.position,r.rotation).z]);
const snapOpts={threshold:40,autoRotate:false,allowElevation:false};

test('perpendicular plinths join with a foot 50 mm inside the shortened end and split on disconnection',()=>{
 for(const [swing,rotation] of [['right',0],['left',90]]){
  const a=project(),sign=swing==='right'?1:-1;
  const offsets={profile:.5,surface:20,plinth:80};
  const stock=(id,patch)=>({...standardFields(a,id),handle:'92253',offsets,...patch});
  function place(id,width,x){
   const fields=stock(id,{width,swing});
   const {centerZ}=surroundLayout(kitchenSpec(fields));
   return saveKitchen(a,{fields,rowPosition:{...rotateXZ(x*sign,-1193+centerZ,rotation),rotation,elevation_mm:0},fixture:null});
  }
  place('base-sink',600,-391.5);place('base-drawer-unit',600,208.5);
  const root=place('base-corner',800,908.5);
  a.select(root+':left');const current=selectedCarcass(a);
  saveKitchen(a,{current,fields:kitchenFields('base-corner',current.metadata.spec),
   returnFields:stock('base-swing',{width:600,depth:300,worktopDepth:400,rearGap:12})});
  const pick=items=>items.filter(p=>p.item_id.endsWith(':plinth'));
  function dimensions(items){
   const [main,turn]=pick(items).sort((a,b)=>b.width-a.width),m=local(main,rotation),r=local(turn,rotation);
   assert.deepEqual([main.width,main.height,main.depth,main.blank_edge_code,main.blank_plinth_run.length],[1768,97,18,'1111',3]);
   assert.deepEqual([turn.width,turn.height,turn.depth,turn.blank_edge_code],[730,97,18,'1111']);
   assert.equal(sign*m.x+main.width/2,sign*r.x+turn.depth/2);
   assert.equal(m.z+main.depth/2,r.z-turn.width/2);
   const native=globalThis.MF_BLANKS_NATIVE.nativeItems([main,turn],()=>({name:'ЛДСП',thickness:18}));
   assert.deepEqual(native.map(p=>[p.target.width,p.position.y,p.blank.edge_code]),[[1768,0,'1111'],[730,0,'1111']]);
   const bottom=items.find(p=>p.item_id===root+':bottom'),stock=panelFeet(bottom),installed=panelFeet(bottom,items);
   assert.equal(stock.length,4);assert.deepEqual(installed.slice(0,4),stock);
   assert.equal(installed.length,5);assert.ok(installed[4].cornerPlinth);
   assert.deepEqual(panelFeet(bottom,items.filter(p=>p!==main)),stock);
   const feet=nativeFeet(items).filter(foot=>foot.host_blank_id===bottom.item_id),extra=feet.find(foot=>foot.name.startsWith('Дополнительная опора цоколя'));
   const end=m.x+sign*main.width/2,axis=local(extra.position,rotation);
   assert.deepEqual([feet.length,extra.article,axis.x,axis.z,extra.position.y],[5,'86502',end-sign*50,-1048,100]);
  }
  dimensions(a.items);
  const bottom=a.items.find(p=>p.item_id===root+':bottom'),factory=new MeshFactory(a,()=>{});
  const group=factory.build(bottom),extra=group.children.filter(n=>n.userData.cornerPlinth);
  assert.equal(extra.length,1);
  assert.equal(extra[0].position.x/MM_TO_WORLD,panelFeet(bottom,a.items).at(-1).x);
  factory.dispose();
  const old=splitPlinths(a.items);
  assert.deepEqual(pick(old).map(p=>p.width).sort((a,b)=>a-b),[600,600,600,800]);
  fitSavedCornerPlinths(old);dimensions(old);
  const reopened=structuredClone(old);
  fitSavedCornerPlinths(old);assert.deepEqual(old,reopened);
  a.restore({scene:{...a.state,items:old}});
  const {id:mate}=cornerReturnFields(a,root),away=rotateXZ(0,250,rotation);
  commitCabinet(a,mate,{dx:away.x,dz:away.z});
  assert.deepEqual(pick(a.items).map(p=>p.width).sort((a,b)=>a-b),[600,2000]);
  assert.ok(pick(a.items).every(p=>!p.blank_plinth_joint));
  assert.equal(nativeFeet(a.items).filter(foot=>foot.host_blank_id===root+':bottom').length,4);
 }
});

test('a corner plinth foot clears the unchanged support rows by moving only the middle front one',()=>{
 function fitted(swing,rotation,depth,rearGap=112,worktopDepth=600){
  const a=project();a.room.depth=a.room.width;
  const sign=swing==='right'?1:-1;
  const root=add(a,'base-corner',{width:1050,depth,swing,handle:'92253',
   ...(depth===200?{worktopDepth:300,rearGap:50,shelves:0}:{})},
  {...rotateXZ(sign*1975,-1460.5,rotation),rotation,elevation_mm:0});
  a.select(root+':bottom');const current=selectedCarcass(a);
  saveKitchen(a,{current,fields:kitchenFields('base-corner',current.metadata.spec),
   returnFields:{...standardFields(a,'base-swing'),width:500,depth:450,rearGap,worktopDepth,handle:'92253'}});
  return {a,sign,bottom:a.items.find(p=>p.item_id===root+':bottom')};
 }
 for(const [swing,rotation] of [['right',0],['left',90]]){
  const {a,sign,bottom}=fitted(swing,rotation,510);
  const stock=panelFeet(bottom),installed=panelFeet(bottom,a.items),extra=installed.find(f=>f.cornerPlinth);
  const centre=stock.find(f=>f.x===0&&f.z===extra.z);
  assert.equal(stock.length,6);assert.equal(installed.length,7);
  assert.equal(Math.abs(extra.x-centre.x),37);
  const shifted=installed.find(f=>f.x===0&&f.z===centre.z-58);
  assert.ok(shifted);assert.equal(shifted.x,centre.x);
  assert.deepEqual(installed.filter(f=>f!==extra&&f!==shifted),stock.filter(f=>f!==centre));
  for(const [i,foot] of installed.entries())for(const other of installed.slice(i+1))
   assert.ok(Math.abs(foot.x-other.x)>=57.2||Math.abs(foot.z-other.z)>=58);
  const exported=nativeFeet(a.items).find(f=>f.host_blank_id===bottom.item_id&&f.name.startsWith('Дополнительная опора цоколя'));
  assert.equal(local(exported.position,rotation).x,sign*1938);
 }
 const clear=fitted('right',0,510,140,650);
 const free=panelFeet(clear.bottom,clear.a.items);
 assert.deepEqual(free.slice(0,-1),panelFeet(clear.bottom));
 assert.equal(Math.abs(free.at(-1).x),65);
 const close=fitted('right',0,510,35);
 const crowded=panelFeet(close.bottom,close.a.items),front=crowded.at(-1);
 assert.equal(Math.abs(front.x),40);
 assert.ok(crowded.some(f=>f.x===0&&f.z===front.z-58));
 const {a,bottom}=fitted('right',0,200);
 assert.deepEqual(panelFeet(bottom,a.items),panelFeet(bottom));
 assert.throws(()=>nativeFeet(a.items),/Недостаточно места между передним и задним рядами опор/);
});

test('a compact automatic corner saves and reopens without narrowing the door or changing a connected cabinet',()=>{
 for(const swing of ['left','right']){
  const a=project(),root=add(a,'base-corner',{swing,width:850},{x:0,z:-400,rotation:0,elevation_mm:0});
  const part=(gid,key)=>a.items.find(p=>p.item_id===gid+':'+key);
  const spec=()=>part(root,'left').assistant_carcass.spec;
  function edit(patch,returnFields){
   a.select(root+':left');const current=selectedCarcass(a);
   return saveKitchen(a,{current,fields:{...kitchenFields('base-corner',spec()),...patch},returnFields});
  }
  assert.deepEqual([spec().width,spec().workshop.blind,part(root,'door-'+swing).width,part(root,'corner-filler').width],[850,550,297,120]);
  a.restore(JSON.parse(JSON.stringify(a.snapshot())));
  edit({width:830});assert.equal(spec().workshop.blind,530);
  edit({width:1000,workshop:{...spec().workshop,blind:670,blindMode:'manual'}});
  assert.throws(()=>edit({width:950}),/дверной проём 300–600/);
  assert.equal(spec().workshop.blind,670);
  edit({width:950,workshop:{...spec().workshop,blindMode:'auto'}},standardFields(a,'base-swing'));
  const {id:mate}=cornerReturnFields(a,root);
  assert.ok(mate);assert.equal(spec().workshop.blind,619.5);
  assert.throws(()=>edit({width:919}),/от 920 до/);
  edit({width:920});
  assert.equal(part(mate,'left').depth,510);
  assert.equal(kitchenRuns(a.items,a.room).find(r=>r.members.includes(root+':bottom')).corner_joints[0].return_id,mate+':bottom');
  commitCabinet(a,mate,{dx:0,dz:250});
  assert.equal(cornerReturnFields(a,root).id,null);
  edit({width:850});assert.equal(spec().workshop.blind,550);
  assert.equal(spec().workshop.returnDepth,undefined);
  assert.equal(part(mate,'left').depth,510);
 }
});

test('switching a compact corner to the other hand and back retains the measured return datum',()=>{
 const a=project(),root=add(a,'base-corner',{}, {x:0,z:-400,rotation:0,elevation_mm:0}),mate=add(a,'base-swing');
 const part=(gid,key)=>a.items.find(p=>p.item_id===gid+':'+key);
 const spec=()=>part(root,'left').assistant_carcass.spec;
 const arm=()=>cornerReturnFields(a,root);
 function edit(patch={},workshop={},returnFields){
  a.select(root+':bottom');const current=selectedCarcass(a);
  const fields={...kitchenFields('base-corner',spec()),...patch,workshop:{...spec().workshop,...workshop}};
  return saveKitchen(a,{current,fields,returnFields});
 }
 edit({},{},{...arm().fields,depth:400,worktopDepth:500});
 edit({shelves:0},{cornerFinish:'applied',sink:true});
 edit({swing:'right',shelves:1},{cornerFinish:'edge',sink:false});
 assert.equal(arm().id,null);
 edit({swing:'left'});
 assert.deepEqual([arm().id,spec().workshop.blind,spec().workshop.returnDepth],[mate,509.5,400]);
 applyKitchenParameters(a,{...KITCHEN_PLANNING_DEFAULTS,back:'perimeter'},true);
 a.restore(JSON.parse(JSON.stringify(a.snapshot())));
 edit({},{cornerLayout:'handles'});
 assert.deepEqual([arm().id,spec().workshop.blind,spec().workshop.returnDepth,part(mate,'left').depth],[mate,549.5,400,400]);
 const runs=kitchenRuns(a.items,a.room);
 assert.equal(runs.find(r=>r.members.includes(root+':bottom')).corner_joints[0].return_id,mate+':bottom');
 assert.equal(runs.find(r=>r.members.includes(mate+':bottom')).countertopDepthMm,500);
});

test('a workshop corner exposes 20 mm of the 120 mm false panel beyond the perpendicular closed door',()=>{
 for(const rotation of [0,90,180,270])for(const swing of ['left','right'])for(const sink of [false,true])for(const finish of ['edge','applied']){
  const a=project(),id=add(a,'base-corner',{swing,workshop:{blind:550,sink,cornerFinish:finish},shelves:sink?0:1,width:950,depth:450,worktopDepth:600},
   {...rotateXZ(0,-400,rotation),rotation,elevation_mm:0});
  const mate=add(a,'base-swing',{width:450}),part=(group,key)=>a.items.find(p=>p.item_id===group+':'+key);
  const footprint=gid=>cabinetPlacementItems(a.items).find(p=>p.item_id===gid);
  const measure=()=>{
   const fp=part(id,'corner-filler'),strip=part(id,finish==='edge'?'corner-strip-edge-face':'corner-strip-inner');
   const face=p=>local(p,rotation).z+p.depth/2;
   const side=Math.min(...['left','right'].map(key=>{
    const p=part(mate,key);return local(p,rotation).z-p.width/2;
   }));
   const along=p=>local(p,rotation).x,sign=swing==='left'?1:-1;
   const mateDoor=part(mate,'door-left'),fpEdge=along(fp)+sign*fp.width/2,mateFace=along(mateDoor)+sign*mateDoor.depth/2;
   assert.equal(fp.width,120);assert.equal(sign*(fpEdge-mateFace),20);
   assert.equal(side-face(fp),18);assert.equal(side-face(strip),0);
   assert.equal(part(id,'corner-return'),undefined);
   const movingDoor=part(id,'door-'+swing);
   assert.equal(sign*(along(movingDoor)-sign*movingDoor.width/2-fpEdge),1.5);
   assert.equal(Boolean(part(id,'rail-rear-lower')),sink);
   assert.equal(Boolean(part(id,'back')),!sink);
   assert.equal(a.items.some(p=>p.item_id.startsWith(id+':shelf-')),!sink);
   const runs=kitchenRuns(a.items,a.room);
   const joint=runs.flatMap(run=>run.corner_joints??[]);
   assert.equal(joint.length,1);assert.equal(joint[0].front_reveal_mm,20);assert.equal(joint[0].joint_finish,finish);
   const tops=globalThis.MF_COUNTERTOPS.assemblies(runs);
   assert.equal(tops.length,1);assert.equal(tops[0].shape,swing==='left'?'left':'right');
   assert.ok(tops[0].native_supported);
  };
  assert.equal(footprint(mate).rotation,(rotation+(swing==='left'?270:90))%360);
  measure();a.restore(JSON.parse(JSON.stringify(a.snapshot())));measure();
  for(const [moving,fixed] of [[mate,id],[id,mate]]){
   const start=footprint(moving),peer=footprint(fixed);
   const away=rotateXZ(0,moving===mate?120:-120,rotation);
   commitCabinet(a,moving,{dx:away.x,dz:away.z});
   const near={...start,x:start.x+12,z:start.z-9};
   const capture=snapItem(near,[peer],a.room,snapOpts);
   assert.equal(capture.error,'');assert.equal(capture.anchors.corner,fixed);
   assert.match(capture.guides[0].text,/ФП.*20 мм/);
   assert.deepEqual([capture.item.x,capture.item.z],[start.x,start.z]);
   assert.equal(snapItem({...near,x:start.x+55,z:start.z},[peer],a.room,snapOpts,capture.anchors).anchors.corner,fixed);
   assert.equal(snapItem({...near,x:start.x+85},[peer],a.room,snapOpts,capture.anchors).anchors.corner,undefined);
   assert.equal(snapItem(near,[peer],a.room,{...snapOpts,enabled:false}).anchors.corner,undefined);
   const displaced=footprint(moving);
   commitCabinet(a,moving,{dx:capture.item.x-displaced.x,dz:capture.item.z-displaced.z,rotation:capture.item.rotation});
   measure();
  }
  for(const [gid,width] of [[mate,500],[id,1000]]){
   a.select(part(gid,'left').item_id);
   const current=selectedCarcass(a),s=current.metadata.spec;
   saveKitchen(a,{current,fields:{...kitchenFields(s.kitchenModel,s),width}});
   assert.equal(footprint(gid).width,width);measure();
  }
 }
});

test('a saved earlier corner keeps its boards until rebuilt, and a native cabinet can join its false panel',()=>{
 const a=project(),s={...kitchenSpec(standardFields(a,'base-corner')),kitchenStandard:2};
 s.front.hinges={'door-left':{article:'112595'}};delete s.workshop.cornerFinish;delete s.workshop.edgeDepth;
 const plan=prepareAssistantPlan(a,{action:'create',spec:s},{id:'old-corner',rowPosition:{x:0,z:0,rotation:0,elevation_mm:0}});
 applyAssistantPlan(a,plan);
 const panel=()=>a.items.find(it=>it.item_id==='old-corner:corner-filler');
 a.restore(JSON.parse(JSON.stringify(a.snapshot())));
 assert.equal(panel().width,64);
 const current=selectedCarcass(a);
 saveKitchen(a,{current,fields:kitchenFields(s.kitchenModel,current.metadata.spec)});
 assert.equal(panel().width,120);
 const [corner]=cabinetPlacementItems(a.items),id='bazis.0211e4f77fc4',donor=PRODUCTION_MODELS[id];
 const native=normalizeKitchen({item_id:'native',name:'Нижний шкаф',module_type:'base_cabinet',bazis_id:id,
  bazis_sha256:donor.source_sha256,base:'plinth',base_height:100,height:820,body_height:720,depth:510,width:600,x:0,z:0,rotation:0});
 const joined=findSpace(native,[corner],a.room,corner);
 assert.equal(joined.rotation,90);
 assert.equal(joined.z-joined.width/2-(panel().z+panel().depth/2),18);
 const obstacle={...joined,item_id:'occupied'};
 assert.equal(snapItem(joined,[corner,obstacle],a.room,snapOpts).anchors.corner,undefined);
 assert.equal(snapItem({...joined,rotation:0},[corner],a.room,snapOpts).anchors.corner,undefined);
});

test('an existing corner follows Blum once, respects manual AKS and switches back with the kitchen',()=>{
 for(const pinned of [false,true]){
  const a=project(),id=add(a,'base-corner',{hinge:'18845',kitchenOverrides:pinned?['hinge']:[]},{x:0,z:0,elevation_mm:0,rotation:0});
  const hinge=()=>nativeDoorHinges(a.items.find(it=>it.item_id.startsWith(id+':door-')),a.items)[0].article;
  const settings={...KITCHEN_PLANNING_DEFAULTS,lowerHinge:'71B3550'};
  assert.equal(hinge(),'18845');
  assert.equal(fitSavedBlindHinges(a.items,settings),!pinned);
  assert.equal(hinge(),pinned?'18845':'79B9550');
  assert.equal(fitSavedBlindHinges(a.items,settings),false);
  applyKitchenParameters(a,{...settings,lowerHinge:'112595'},true);
  assert.equal(hinge(),'18845');
  applyKitchenParameters(a,settings,true);
  assert.equal(hinge(),pinned?'18845':'79B9550');
 }
});

test('blind hinge fragment origins place the cup on the moving door and both plate screws inside the fixed face',()=>{
 for(const article of ['18845','117003','65559','79B9550'])for(const swing of ['left','right'])for(const rotation of [0,90,180,270]){
  const a=project(),id=add(a,'base-corner',{swing,hinge:article},{x:0,z:0,elevation_mm:0,rotation});
  const board=k=>a.items.find(p=>p.item_id===id+':'+k),door=board('door-'+swing),face=board('corner-filler'),sign=swing==='left'?1:-1;
  const hinges=nativeDoorHinges(door,a.items);
  assert.equal(hinges.length,2);
  for(const h of hinges){
   assert.equal(h.article,article);assert.equal(h.source_sha256,hingeCatalogue[article].sha);
   assert.equal(h.host_blank_id,face.item_id);assert.equal(h.joined_panel_id,door.item_id);
   const p=local(h.position,rotation),lf=local(face,rotation),ld=local(door,rotation);
   assert.equal(p.x,ld.x-sign*door.width/2);assert.equal(p.z,lf.z-face.depth/2);
   const plate=p.x-sign*(article==='18845'?37:article==='79B9550'?21.5:28),cup=p.x+sign*(article==='18845'?24.5:25.5);
   assert.ok(Math.abs(plate-lf.x)<face.width/2-2);assert.ok(Math.abs(cup-ld.x)<=door.width/2-17.5);
  }
 }
});

test('sink boards carry PVC around the perimeter and blind hinges clear the actual front rail on either hand',async()=>{
 const {blankNativeItem,BLANK_SOURCES}=await import('../../backend/v2/cabinet_assets/planner/blanks-native.mjs');
 const {hingeGeometry}=await import('../../backend/v2/cabinet_assets/planner/wardrobe-hinge-mesh.mjs');
 const material={name:'ЛДСП',thickness:18};
 for(const swing of ['left','right'])for(const article of ['18845','65559','117003','79B9550'])for(const rotation of [0,90,180,270]){
  for(const [height,depth] of [[650,400],[720,510],[900,490]]){
   const a=project(),id=add(a,'base-corner',{width:1050,height,depth,handle:'118124',swing,hinge:article,shelves:0,workshop:{sink:true}},
    {x:400,z:-250,elevation_mm:0,rotation});
   const part=k=>a.items.find(it=>it.item_id===id+':'+k),door=part('door-'+swing),rail=part('rail-front');
   const hinges=nativeDoorHinges(door,a.items);
   assert.equal(hinges[0].position.y,door.elevation_mm+120);
   const upper=hinges.at(-1),sign=swing==='left'?1:-1;
   const top=Math.max(...['cup','body'].map(piece=>{
    const mesh=hingeGeometry(article,sign,piece);mesh.computeBoundingBox();const y=mesh.boundingBox.max.y*1000;mesh.dispose();return y;
   }));
   assert.ok(rail.elevation_mm-upper.position.y-top>=2.5-1e-5);
   assert.ok(upper.position.y<=door.elevation_mm+door.height-120+1e-5);
   assert.equal(upper.host_blank_id,part('corner-filler').item_id);
   for(const p of a.items.filter(it=>it.assistant_carcass?.group_id===id)){
    const loaded=normalizeKitchen({...p,blank_edge_code:'1000'},a.room);
    assert.equal(p.blank_edge_code,'1111');assert.equal(loaded.blank_edge_code,'1111');
    const row=blankNativeItem(loaded,material,a.items);
    assert.equal(row.source_sha256,BLANK_SOURCES['1111'].sha256);
    assert.equal(row.blank.cut.width,row.blank.width-2*row.blank.edge_thickness);
    assert.equal(row.blank.cut.length,row.blank.length-2*row.blank.edge_thickness);
   }
  }
 }
 const a=project(),id=add(a,'base-sink');
 assert.ok(a.items.filter(p=>p.assistant_carcass?.group_id===id).every(p=>p.blank_edge_code==='1111'));
 const dry=add(a,'base-swing');
 assert.notEqual(a.items.find(p=>p.item_id===dry+':rail-front').blank_edge_code,'1111');
});

test('a saved Gola row keeps its rear edge, facade clearance, appliance and snap positions',()=>{
 for(const [wall,rotation] of [['A',0],['B',90],['C',180],['D',270]]){
  const a=project(),span=rotation%180?a.room.width:a.room.depth;
  const row=()=>kitchenRowSpace(a.items,a.room,wall,'base');
  const plan=kitchenLayouts(3000).find(p=>p.lower.some(m=>m.tall));
  applyKitchenLayout(a,row(),plan);
  const before=kitchenRuns(a.items,a.room),membership=row().members;
  const fixtures=fixturePlans(a.items,a.room);
  assert.equal(before.length,1);assert.equal(local(before[0].position,rotation).z,-span/2);
  assert.equal(membership.length,plan.lower.length);
  assert.deepEqual(fixtures.map(f=>f.kind),['hob','sink']);
  // The scene API serializes optional, unset worktop depths as JSON null.
  a.state.items=a.items.map(it=>({...it,countertopDepthMm:null}));
  assert.deepEqual(kitchenRuns(a.items,a.room),before);
  assert.deepEqual(row().members,membership);
  assert.deepEqual(fixturePlans(a.items,a.room),fixtures);
  const sink=fixtures.find(f=>f.kind==='sink').itemId.split(':')[0];
  const front=a.items.find(i=>i.item_id===sink+':door-left');
  const carrier=a.items.find(i=>i.item_id===sink+':bottom');
  for(const depth of [600,650]){
   carrier.countertopDepthMm=depth;
   const run=kitchenRuns(a.items,a.room).find(r=>r.members.includes(carrier.item_id));
   const top=run.parts.find(p=>p.role==='counter');
   assert.equal(top.size.z,depth);
   assert.equal(local(run.position,rotation).z+top.position.z+top.size.z/2-(local(front,rotation).z+front.depth/2),depth-600+.5);
  }
 }
});

test('a dishwasher with decorative feet snaps by its footprint and previews its actual door',()=>{
 const a=project(),feet=kitchenFeet.find(foot=>foot.category==='decor').article;
 add(a,'base-swing');
 const id=add(a,'base-dishwasher',{feet});
 const footprints=cabinetPlacementItems(a.items),body=footprints.find(it=>it.item_id===id);
 const snap=snapItem({...body,x:body.x+8},footprints.filter(it=>it!==body),a.room,snapOpts);
 assert.ok(snap.anchors.neighbour);
 const {moved}=cabinetChange(a,id,{dx:snap.item.x-body.x,dz:snap.item.z-body.z});
 assert.equal(moved.length,1);
 let shown;
 Interaction.prototype.preview.call({scene:{showPreview:it=>{shown=it;}}},{...snap,items:moved});
 assert.equal(shown.item_id,id+':dishwasher-face');
});

test('a pointer grab on an oven drawer joins the entire assembly, holds the join, and undo restores every board',()=>{
 const a=project(),first=add(a,'base-swing',{height:800}),second=add(a,'base-oven',{height:800});
 const initial=cabinetPlacementItems(a.items).find(it=>it.item_id===second);
 commitCabinet(a,second,{dx:150,dz:70});
 const before=structuredClone(a.items),lookup=id=>a.items.find(it=>it.item_id===id);
 const part=lookup(second+':drawer-0-0-face'),history=new History(a);
 const i=Object.create(Interaction.prototype),lastFeedback=[];
 Object.assign(i,{adapter:a,history,options:()=>({enabled:true,alignment:'front',autoRotate:true}),touches:new Set(),gesture:null,
   editable:()=>true,consume(){},feedback:r=>{if(r)lastFeedback.push(r);},preview(){},
   scene:{pick:()=>({id:part.item_id,point:{y:.2}}),makePlane:()=>({}),planePoint:(x,z)=>({x:x*MM_TO_WORLD,z:z*MM_TO_WORLD}),
     pixelThreshold:()=>40,controls:{enabled:true},clearPreview(){}},
   canvas:{setPointerCapture(){},hasPointerCapture(){return false;},style:{}}});
 const event=(x,z)=>({button:0,pointerId:1,pointerType:'mouse',clientX:x,clientY:z});
 i.down(event(0,0));i.move(event(-135,-60)); // 15 mm from the side and 10 mm from the row.
 assert.deepEqual(a.items,before);
 assert.ok(lastFeedback.at(-1).guides.some(g=>g.text.includes('Стык боковин')));
 i.move(event(-95,-60)); // 55 mm: outside capture, within the held join.
 assert.equal(i.gesture.result.item.x,initial.x);
 i.up(event(-95,-60));assert.equal(history.undoStack.length,1);
 const installed=cabinetPlacementItems(a.items).find(it=>it.item_id===second);
 assert.deepEqual([installed.x,installed.z],[initial.x,initial.z]);
 const front=gid=>{const p=a.items.find(it=>it.assistant_carcass?.group_id===gid&&it.blank_axis==='front');return p.z+p.depth/2;};
 assert.equal(front(first),front(second));
 const runs=kitchenRuns(a.items,a.room);
 assert.equal(runs.length,1);assert.equal(runs[0].countertopActualLengthMm,1200);
 const saved=a.snapshot();a.restore(JSON.parse(JSON.stringify(saved)));assert.deepEqual(a.items,saved.scene.items);
 history.undo();assert.deepEqual(a.items,before);history.redo();assert.deepEqual(a.items,saved.scene.items);
});
test('whole-cabinet snapping works on every wall, from either side, with a different depth and a separate upper row',()=>{
 for(const r of [0,90,180,270]){
  const a=project(),here=rotateXZ(0,-500,r);
  const aId=add(a,'base-swing',{}, {...here,rotation:r,elevation_mm:0});
  const bId=add(a,'base-oven',{}, {...rotateXZ(1000,-480,r),rotation:r,elevation_mm:0});
  const upperId=add(a,'wall-swing',{}, {...here,rotation:r,elevation_mm:1458});
  const occupied=cabinetPlacementItems(a.items),moving=occupied.find(x=>x.item_id===bId),fixed=occupied.find(x=>x.item_id===aId);
  const neighbours=occupied.filter(x=>x.item_id!==bId),p=local(fixed,r);
  const depth=p.z+fixed.depth/2-moving.depth/2;
  for(const sign of [-1,1]){
    const raw={...moving,...rotateXZ(p.x+sign*(600+12),depth+9,r)};
    const locked=snapItem(raw,neighbours,a.room,snapOpts);
    assert.equal(locked.error,'');assert.equal(locked.anchors.neighbour,aId);assert.notEqual(locked.anchors.neighbour,upperId);
    assert.deepEqual(local(locked.item,r),{x:p.x+sign*600,z:depth});
    const free=snapItem(raw,neighbours,a.room,{...snapOpts,enabled:false});
    assert.equal(free.item.x,raw.x);assert.equal(free.item.z,raw.z);
    const far=snapItem({...moving,...rotateXZ(p.x+sign*690,depth,r)},neighbours,a.room,snapOpts,locked.anchors);
    assert.equal(far.anchors.neighbour,undefined);
  }
  commitCabinet(a,bId,{dx:0,dz:0,rotation:(r+90)%360});
  const current=a.items.filter(it=>it.assistant_carcass?.group_id===bId);
  assert.ok(current.every(it=>it.rotation===(r+90)%360&&it.assistant_carcass.position.rotation===(r+90)%360));
 }
});
test('a recessed bottom keeps the countertop, its appliance and the row fixed, including for a Gola oven without a drawer',()=>{
 for(const r of [0,90,180,270])for(const [kind,handle] of [['base-oven','118124'],['base-sink','79080']]){
  const a=project(),id=add(a,kind,{handle,height:800},{...rotateXZ(0,-300,r),rotation:r,elevation_mm:0});
  const carrier=a.items.find(it=>it.item_id===id+':bottom'),savedDepth=carrier.depth;
  const before=runBack(a),hardware=fixturePlans(a.items,a.room)[0],row=lowerMembers(a.items)[0];
  assert.ok(!hardware.error);const v=rotateXZ(0,-10,r);
  Object.assign(carrier,{depth:savedDepth-20,blank_width_mm:savedDepth-20,x:carrier.x+v.x,z:carrier.z+v.z});
  for(const withFront of kind==='base-oven'?[true,false]:[true]){
    if(!withFront)a.state.items=a.items.filter(it=>!it.item_id.includes(':drawer-'));
    assert.deepEqual(runBack(a),before);
    assert.equal(lowerMembers(a.items)[0].back,row.back);
    const hob=fixturePlans(a.items,a.room)[0];assert.ok(!hob.error);
    assert.deepEqual([hob.x,hob.y,hob.z],[hardware.x,hardware.y,hardware.z]);
    const side=a.items.find(it=>it.item_id===id+':left');
    const bodyFront=local(side,r).z+side.depth/2;
    if(handle==='118124')assert.equal(before[0][1]+600-bodyFront,18.5);
  }
 }
});

test('unequal worktop depths fit the shoulder, keep the full corner width and resize the opening after reopening',()=>{
 for(const swing of ['left','right'])for(const finish of ['edge','applied'])for(const rotation of [0,90,180,270]){
  const a=project(),id=add(a,'base-corner',{swing,handle:'none'},rotation?{...rotateXZ(0,-450,rotation),rotation,elevation_mm:0}:undefined);
  const ret={...standardFields(a,'base-swing'),depth:142,worktopDepth:200,rearGap:10,width:795,swing:'pair',handle:'none'};
  const part=(gid,key)=>a.items.find(p=>p.item_id===gid+':'+key);
  function edit(gid,patch,arm){
   a.select(part(gid,'left').item_id);
   const current=selectedCarcass(a),s=current.metadata.spec;
   return saveKitchen(a,{current,fields:{...kitchenFields(s.kitchenModel,s),...patch},returnFields:arm});
  }
  edit(id,{width:750,workshop:{...part(id,'left').assistant_carcass.spec.workshop,cornerFinish:finish}},ret);
  const mate=a.items.find(p=>p.assistant_carcass?.spec.kitchenModel==='base-swing').assistant_carcass.group_id;
  const section=run=>{const p=run.parts.find(p=>p.role==='counter');return [p.length,p.width];};
  function inspect(body,top,neighborDepth,neighborTop,blind){
   const runs=kitchenRuns(a.items,a.room),main=runs.find(r=>r.members.includes(id+':bottom')),returned=runs.find(r=>r.members.includes(mate+':bottom'));
   const dir=swing==='left'?1:-1,fp=part(id,'corner-filler'),strip=part(id,finish==='edge'?'corner-strip-edge-face':'corner-strip-inner'),door=part(id,'door-'+swing);
   const across=p=>rotateXZ(p.x,p.z,-rotation);
   const face=Math.max(...['door-left','door-right'].map(k=>dir*across(part(mate,k)).x+part(mate,k).depth/2));
   assert.equal(main.corner_joints.length,1);assert.equal(section(main)[1],top);assert.equal(section(returned)[1],neighborTop);
   assert.equal(fp.width,120);assert.equal(dir*across(fp).x+60-face,20);
   assert.equal(across(strip).z+strip.depth/2,Math.min(...['left','right'].map(k=>across(part(mate,k)).z-9)));
   assert.equal(part(id,'left').depth,body);assert.equal(fp.assistant_carcass.spec.width,750);
   assert.equal(door.width,750-blind-3);assert.equal(part(mate,'left').depth,neighborDepth);
   const exported=globalThis.MF_COUNTERTOPS.nativeItems(runs);
   assert.ok(exported.some(it=>it.rectangular_worktop&&it.target.depth===neighborTop));
   return section(returned)[0];
  }
  assert.equal(inspect(510,600,142,200,190),finish==='edge'?823:791);
  a.restore(JSON.parse(JSON.stringify(a.snapshot())));
  edit(id,{depth:490});inspect(490,600,142,200,190);
  edit(mate,{depth:160});inspect(490,600,160,200,208);
  const before=a.snapshot();assert.throws(()=>edit(id,{width:1100},ret),/проём/);
  assert.deepEqual(a.items,before.scene.items);
 }
});
test('a shallower Gola corner keeps its selected countertop depth and moves its return by the body depth change',()=>{
 const a=project(),id=add(a,'base-corner'),mate=add(a,'base-swing');
 const p=k=>a.items.find(row=>row.item_id===id+':'+k),neighbor=()=>a.items.find(row=>row.item_id===mate+':left');
 const before={rear:p('left').z-p('left').depth/2,fp:p('corner-filler').z,side:neighbor().z};
 a.select(p('left').item_id);const c=selectedCarcass(a);
 saveKitchen(a,{current:c,fields:{...kitchenFields('base-corner',c.metadata.spec),depth:490}});
 assert.equal(p('left').z-p('left').depth/2,before.rear);assert.equal(p('corner-filler').z,before.fp-20);assert.equal(neighbor().z,before.side-20);
 const runs=kitchenRuns(a.items,a.room),main=runs.find(r=>r.members.includes(id+':bottom'));
 assert.equal(main.countertopDepthMm,600);assert.equal(main.corner_joints[0].front_reveal_mm,20);
});
test('a standard cabinet can continue a shallow return and resizing the return leaves the next cabinet depth alone',()=>{
 const a=project(),root=add(a,'base-corner',{width:750,workshop:{blind:300}});
 const part=(gid,key)=>a.items.find(p=>p.item_id===gid+':'+key);
 const ret={...standardFields(a,'base-swing'),depth:142,worktopDepth:200,rearGap:19.5,width:795,swing:'pair'};
 function fit(r){
  a.select(part(root,'left').item_id);const c=selectedCarcass(a);
  saveKitchen(a,{current:c,fields:kitchenFields('base-corner',c.metadata.spec),returnFields:r});
 }
 fit(ret);
 const first=a.items.find(p=>p.assistant_carcass?.spec.kitchenModel==='base-swing').assistant_carcass.group_id;
 assert.equal(part(root,'left').assistant_carcass.spec.workshop.blind,199.5);
 a.select(part(first,'left').item_id);const next=add(a,'base-swing');
 const p1=part(first,'left'),p2=part(next,'left');assert.equal(p2.depth,142);assert.equal(p1.rotation,p2.rotation);
 let r=kitchenRuns(a.items,a.room).find(r=>r.members.includes(next+':bottom'));
 assert.equal(r.members.length,2);assert.equal(r.countertopDepthMm,200);
 fit({...ret,depth:160});
 r=kitchenRuns(a.items,a.room).find(r=>r.members.includes(next+':bottom'));
 assert.equal(r.members.length,2);assert.equal(r.countertopDepthMm,200);
 assert.equal(part(next,'left').depth,142);assert.equal(part(first,'left').depth,160);
 assert.equal(part(first,'left').assistant_carcass.spec.width,795);
 assert.equal(part(root,'left').assistant_carcass.spec.workshop.blind,217.5);
});

test('a 500 mm return worktop requires fitting the body, while older negative overhangs can reopen',()=>{
 const a=project(),root=add(a,'base-corner',{width:1050,handle:'92253',workshop:{blind:600,cornerFinish:'edge',cornerLayout:'handles'}});
 const arm={...standardFields(a,'base-swing'),width:500,depth:450,rearGap:112,handle:'92253'};
 function editCorner(returnFields){
  a.select(root+':left');const current=selectedCarcass(a);
  return saveKitchen(a,{current,fields:kitchenFields('base-corner',current.metadata.spec),returnFields});
 }
 editCorner(arm);
 const {id:mate}=cornerReturnFields(a,root),saved=()=>cornerReturnFields(a,root).fields;
 const part=(gid,key)=>a.items.find(p=>p.item_id===gid+':'+key);
 const smaller={...saved(),worktopDepth:500};
 assert.equal(cornerWorktopFit(saved()).overhang,20);
 assert.equal(cornerWorktopFit(smaller).overhang,-80);
 const before=structuredClone(a.items);
 assert.throws(()=>editCorner(smaller),/на 80 мм/);
 assert.deepEqual(a.items,before);
 // Reopen a project written before this check, then verify both cabinet edit entry points.
 for(const p of a.items.filter(it=>it.assistant_carcass?.group_id===mate)){
  const {spec}=p.assistant_carcass;
  p.assistant_carcass={...p.assistant_carcass,spec:{...spec,kitchenWorktop:{...spec.kitchenWorktop,depth:500}}};
  if(p.item_id===mate+':bottom')p.countertopDepthMm=500;
 }
 a.restore(JSON.parse(JSON.stringify(a.snapshot())));
 editCorner();
 assert.equal(cornerWorktopFit(saved()).overhang,-80);
 a.select(mate+':left');
 assert.throws(()=>saveKitchen(a,{current:selectedCarcass(a),fields:{...saved(),depth:430}}),/на 60 мм/);
 const {maxBodyDepth}=cornerWorktopFit(saved(),20);
 editCorner({...saved(),depth:maxBodyDepth});
 assert.equal(cornerWorktopFit(saved()).overhang,20);
 assert.equal(part(root,'left').depth,510);
 assert.equal(part(mate,'left').depth,350);
 const runs=kitchenRuns(a.items,a.room);
 assert.equal(runs.find(r=>r.members.includes(root+':bottom')).corner_joints[0].return_id,mate+':bottom');
 assert.ok(globalThis.MF_COUNTERTOPS.nativeItems(runs).some(it=>it.rectangular_worktop&&it.target.depth===500));
});

test('changing the common handle does not introduce or deepen an existing corner worktop shortfall',()=>{
 const a=project(),root=add(a,'base-corner',{width:1050});
 a.select(root+':left');const current=selectedCarcass(a);
 saveKitchen(a,{current,fields:kitchenFields('base-corner',current.metadata.spec),
  returnFields:{...standardFields(a,'base-swing'),width:500,depth:470,worktopDepth:500,rearGap:11.5}});
 const {id:mate}=cornerReturnFields(a,root),initial=a.snapshot();
 const common={...KITCHEN_PLANNING_DEFAULTS,lowerHandle:{...KITCHEN_HANDLE_DEFAULT,article:'none'}};
 const check=overhang=>{
  applyKitchenParameters(a,common,true);
  const after=cornerReturnFields(a,root);
  assert.equal(after.id,mate);assert.equal(after.fields.handle,'none');
  assert.equal(after.fields.depth,470);assert.equal(after.fields.rearGap,11.5);
  assert.equal(cornerWorktopFit(after.fields).overhang,overhang);
 };
 check(.5);
 a.restore(initial);
 for(const p of a.items.filter(it=>it.assistant_carcass?.group_id===mate)){
  const {spec}=p.assistant_carcass;
  p.assistant_carcass={...p.assistant_carcass,spec:{...spec,kitchenWorktop:{...spec.kitchenWorktop,depth:480}}};
  if(p.item_id===mate+':bottom')p.countertopDepthMm=480;
 }
 assert.equal(cornerWorktopFit(cornerReturnFields(a,root).fields).overhang,-19.5);
 check(-19.5);
});

test('corrected workshop corner uses the two parallel 18 mm boards and complementary 45° Gola cuts from the installed bodies',()=>{
 for(const swing of ['left','right'])for(const rotation of [0,90,180,270]){
  const a=project(),id=add(a,'base-corner',{width:1050,swing},{x:0,z:0,rotation,elevation_mm:0});
  const mate=add(a,'base-swing',{depth:510,width:600});
  const part=(gid,key)=>a.items.find(p=>p.item_id===gid+':'+key);
  const blindSide=swing==='left'?'left':'right',outer=swing==='left'?'right':'left';
  const difference=(left,right)=>Math.abs(local(left,rotation).x-local(right,rotation).x);
  function verify(depth,doorWidth,mainLength){
   const s=part(id,'left').assistant_carcass.spec,fp=part(id,'corner-filler');
   assert.equal(s.width,1050);assert.equal(s.workshop.blind,1050-doorWidth-3);
   assert.equal(s.workshop.returnDepth,depth);assert.equal(part(id,'door-'+swing).width,doorWidth);
   assert.equal(part(id,'corner-strip-edge-body'),undefined);
   const face=part(id,'corner-strip-edge-face'),rear=part(id,'corner-strip-edge-end');
   for(const p of [face,rear]){
    assert.deepEqual([p.width,p.depth,p.blank_edge_thickness_mm],[50,18,1]);
    assert.equal(local(p,rotation).z-local(fp,rotation).z,18);
   }
   assert.equal(difference(face,rear),depth+18+.5-50);
   assert.deepEqual(boardProfileCuts(part(id,blindSide),a.items),[]);
   assert.equal(boardProfileCuts(part(id,outer),a.items)[0].depth,27);
   for(const [p,w] of [[fp,82],[face,31.5]])assert.deepEqual(cornerFaceStep(p,a.items),{side:swing,width:w,height:27});
   const rails=nativeDoorHardware(a.items).filter(it=>it.wardrobe_profile&&it.article==='118124');
   assert.equal(rails.length,2);
   const main=rails.find(it=>it.host_blank_id?.startsWith(id+':')),arm=rails.find(it=>it!==main);
   assert.deepEqual([main?.span_mm,arm.span_mm,main.mitre_end,arm.mitre_end],[mainLength,663,blindSide,outer]);
   // Rounding is taken up at the square ends, never at the angled joint.
   for(const [rail,carrier,exact] of [[main,part(id,'bottom'),978.5-depth+26.8],[arm,part(mate,'bottom'),600+36+26.8]]){
    const fromCentre=local(rail.position,rail.rotation).x-local(carrier,rail.rotation).x;
    const tip=fromCentre+(rail.mitre_end==='right'?rail.span_mm:0);
    const expected=(rail.mitre_end==='left'?1:-1)*(carrier.width/2-exact);
    assert.ok(Math.abs(tip-expected)<1e-6,JSON.stringify({tip,expected,rotation,swing,depth}));
   }
  }
  verify(510,427.5,495.5);
  const edit=(gid,patch)=>{
   a.select(part(gid,'left').item_id);
   const c=selectedCarcass(a);
   saveKitchen(a,{current:c,fields:{...kitchenFields(c.metadata.spec.kitchenModel,c.metadata.spec),...patch}});
  };
  edit(mate,{depth:400});verify(400,537.5,605.5);
  const physical=()=>a.items.map(p=>[p.item_id,p.x,p.z,p.width,p.depth,p.elevation_mm]).sort((a,b)=>a[0].localeCompare(b[0]));
  const before=physical();
   edit(mate,{worktopDepth:500});edit(id,{worktopDepth:610});
  assert.deepEqual(physical(),before);
  a.restore(JSON.parse(JSON.stringify(a.snapshot())));verify(400,537.5,605.5);
  const runs=kitchenRuns(a.items,a.room);
   assert.deepEqual(runs.map(r=>r.countertopDepthMm).sort(),[500,610]);
  const away=rotateXZ(0,100,rotation);commitCabinet(a,mate,{dx:away.x,dz:away.z});
  assert.ok(nativeDoorHardware(a.items).filter(p=>p.wardrobe_profile).every(p=>!p.mitre_end));
  assert.equal(cornerFaceStep(part(id,'corner-filler'),a.items),null);
 }
});
test('face-milled AKS end pulls use the flush 18 mm junction and route the door at either hand',()=>{
 for(const handle of ['67698','75975'])for(const swing of ['left','right']){
  const a=project(),id=add(a,'base-corner',{width:1050,swing,handle,orientation:'horizontal'});
  const mate=add(a,'base-swing',{handle,orientation:'horizontal',depth:400});
  const pick=(gid,key)=>a.items.find(p=>p.item_id===gid+':'+key);
  assert.equal(pick(id,'left').assistant_carcass.spec.workshop.blind,488);
  assert.equal(pick(id,'corner-strip-edge-face').depth,18);
  assert.equal(pick(id,'corner-strip-edge-body'),undefined);
  assert.equal(pick(id,'door-'+swing).blank_edge_pull.article,handle);
  assert.equal(pick(mate,'door-left').blank_edge_pull.article,handle);
  assert.deepEqual(boardProfileCuts(pick(id,swing),a.items),[]);
  assert.ok(!nativeDoorHardware(a.items).some(p=>p.wardrobe_profile));
 }
});

test('workshop wall corner uses the body finish on the blind return and front finish on the trim',()=>{
 const a=project(),fields=standardFields(a,'wall-corner');
 fields.workshop.returnDepth=340;
 const id=saveKitchen(a,{fields}),get=key=>a.items.find(it=>it.item_id===id+':'+key);
 const finishes=get('left').assistant_carcass.spec.kitchenMaterials;
 assert.equal(get('corner-blind').body_variant_id,finishes.body);
 assert.equal(get('corner-filler').body_variant_id,finishes.front);
 assert.notEqual(finishes.body,finishes.front);
});

test('paired corner strips are 50 mm finished with a separate 1.5 mm reveal on both shoulders',()=>{
 for(const swing of ['left','right'])for(const rotation of [0,90,180,270]){
  const a=project(),id=add(a,'base-corner',{swing,handle:'79080',shelves:0,workshop:{blind:600,cornerFinish:'edge',cornerLayout:'handles',sink:true}},{x:0,z:0,rotation,elevation_mm:0});
  const mate=add(a,'base-swing',{handle:'79080'});
  const p=(g,k)=>a.items.find(it=>it.item_id===g+':'+k),sign=swing==='left'?1:-1;
  const door=p(id,'door-'+swing),arm=p(mate,'door-left'),face=p(id,'corner-strip-edge-face');
  const body=p(id,'corner-strip-edge-body'),rear=p(id,'corner-strip-edge-end');
  const line=sign*local(arm,rotation).x+arm.depth/2,mainFace=local(door,rotation).z+door.depth/2;
  assert.equal(sign*local(door,rotation).x-door.width/2-line,51.5);
  assert.equal(local(arm,rotation).z-arm.width/2-mainFace,51.5);
  assert.equal(sign*local(face,rotation).x+face.width/2,line);
  assert.equal(sign*(local(face,rotation).x-local(body,rotation).x),18);
  for(const strip of [face,body,rear]){
   assert.deepEqual([strip.depth,strip.width,strip.height,strip.blank_edge_code],[50,18,face.height,'1111']);
   assert.equal(local(strip,rotation).z,mainFace+25);
  }
  const report=p(id,'left').assistant_carcass.spec.kitchenMaterials;
  assert.deepEqual([face,body,rear].map(p=>p.body_variant_id),[report.front,report.body,report.body]);
  const mateSide=p(mate,'left');
  assert.equal(sign*local(rear,rotation).x-9,sign*local(mateSide,rotation).x-mateSide.depth/2);
  const screws=nativeCarcassJoints(a.items);
  const pair=screws.filter(h=>h.joined_panel_id===face.item_id);
  assert.equal(pair.length,3);
  for(const h of pair){
   assert.equal(h.article,'12867');assert.equal(h.host_blank_id,body.item_id);
   assert.equal(sign*(local(h.position,rotation).x-local(body,rotation).x),-9);
   assert.equal(local(h.position,rotation).z,local(body,rotation).z);
   assert.equal(h.rotation,(rotation+(sign>0?270:90))%360);
  }
  for(const key of ['rail-rear','rail-rear-lower']){
   const rail=p(id,key),j=screws.filter(h=>h.joined_panel_id===rail.item_id);
   for(const side of ['left','right'])assert.deepEqual(j.filter(h=>h.host_blank_id===p(id,side).item_id).map(h=>h.position.y-rail.elevation_mm),[20,60]);
  }
  const shield=p(id,'corner-blind'),through=screws.filter(h=>h.host_blank_id===shield.item_id);
  assert.equal(through.length,2);
  assert.ok(through.every(h=>h.joined_panel_id===p(id,swing).item_id&&h.rotation===(rotation+270)%360));
  assert.equal(p(id,'back'),undefined);
 }
});

test('a saved 48.5 mm corner upgrades once, keeps its decors and fits the rear stop to the attached body',()=>{
 for(const swing of ['left','right']){
  const a=project(),f={...standardFields(a,'base-corner'),swing,workshop:{blind:600,cornerFinish:'edge',cornerLayout:'handles',sink:true},shelves:0};
  const arm=standardFields(a,'base-swing'),old={...kitchenSpec(f),kitchenStandard:5};
  Object.assign(old.workshop,{blind:blindFromReturn(f,arm)-1.5,returnDepth:arm.depth,returnProjection:18});
  const build=(spec,pos)=>{
   const plan=prepareAssistantPlan(a,{action:'create',spec},{bodyMaterialId:f.materials.body,frontMaterialId:f.materials.front,rowPosition:pos});
   applyAssistantPlan(a,plan);return plan.items[0].assistant_carcass.group_id;
  };
  const id=build(old,{x:0,z:-400,rotation:90,elevation_mm:0}),mate=build(kitchenSpec(arm));
  const pick=(group,key)=>a.items.find(p=>p.item_id===group+':'+key);
  const oldFace=pick(id,'corner-strip-edge-face'),oldSide=structuredClone(pick(mate,'left'));
  oldFace.production_note='Сохранить заметку';oldFace.body_variant_id='local-front';
  pick(id,'bottom').countertopDepthMm=575;
  pick(mate,'bottom').countertopDepthMm=550;
  assert.equal(oldFace.depth,48.5);
  assert.deepEqual(fitSavedCornerStrips(a.items,a.room,a.bridge),{updated:1,warnings:[]});
  const runs=kitchenRuns(a.items,a.room);
  assert.equal(pick(id,'bottom').assistant_carcass.spec.kitchenWorktop.depth,575);
  assert.equal(runs.find(r=>r.members.includes(id+':bottom')).countertopDepthMm,575);
  assert.equal(runs.find(r=>r.members.includes(mate+':bottom')).countertopDepthMm,550);
  assert.equal(pick(id,'left').assistant_carcass.spec.workshop.blind,old.workshop.blind+1.5);
  assert.equal(pick(id,'corner-strip-edge-face').body_variant_id,'local-front');
  assert.equal(pick(id,'corner-strip-edge-face').production_note,'Сохранить заметку');
  assert.equal(pick(id,'corner-strip-edge-body').body_variant_id,f.materials.body);
  assert.equal(local(pick(mate,'left'),90).z-local(oldSide,90).z,1.5);
  const snapshot=structuredClone(a.items);
  assert.deepEqual(fitSavedCornerStrips(a.items,a.room,a.bridge),{updated:0,warnings:[]});assert.deepEqual(a.items,snapshot);
  a.select(pick(mate,'left').item_id);
  const current=selectedCarcass(a);
  saveKitchen(a,{current,fields:{...kitchenFields('base-swing',current.metadata.spec),depth:400}});
  const side=pick(mate,'left'),rear=pick(id,'corner-strip-edge-end'),sign=swing==='left'?1:-1;
  assert.equal(sign*local(rear,90).x-9,sign*local(side,90).x-200);
  assert.equal(pick(id,'corner-strip-edge-body').depth,50);
 }
});

test('a catalogue return sets the rear stop by its side at insertion and after resizing',()=>{
 const a=project(),id=add(a,'base-corner',{workshop:{blind:600,cornerFinish:'edge',cornerLayout:'handles'}});
 const [root]=cabinetPlacementItems(a.items),key='bazis.0211e4f77fc4',donor=PRODUCTION_MODELS[key];
 const source=normalizeKitchen({item_id:'native',name:'Нижний шкаф',module_type:'base_cabinet',bazis_id:key,bazis_file:donor.source_file,
  bazis_sha256:donor.source_sha256,base:'plinth',base_height:100,height:820,body_height:720,depth:400,width:600,x:0,z:0,rotation:0});
 a.bridge.template=()=>null;
 a.insert(findSpace(source,[root],a.room,root));
 function verify(depth){
  const mate=a.items.find(p=>p.item_id==='native'),stop=a.items.find(p=>p.item_id===id+':corner-strip-edge-end');
  assert.equal(stop.assistant_carcass.spec.workshop.returnDepth,depth);
  assert.equal(stop.x-9,mate.x-depth/2);
  assert.equal(stop.z+25,mate.z-mate.width/2);
  assert.equal(mate.bazis_sha256,donor.source_sha256);return mate;
 }
 const mate=verify(400);
 applyChanges(a,[{...mate,depth:490,x:mate.x+45}]);verify(490);
});

test('project kitchen parameters keep the worktop datum and persist real plinth faces and back machining',()=>{
 const a=project(),base=add(a,'base-swing',{handle:'79080'}),sink=add(a,'base-sink');
 const piece=(id,k)=>a.items.find(p=>p.item_id===id+':'+k);
 const positions=()=>kitchenRuns(a.items,a.room).map(run=>local(run.position,run.rotation).z+run.countertopDepthMm);
 const before=positions(),snapshot=a.snapshot();
 const pref={profile:3.5,surface:27,plinth:60,back:'perimeter'};
 applyKitchenParameters(a,pref,false);assert.deepEqual(a.items,snapshot.scene.items);
 const f=standardFields(a,'base-swing');assert.equal(f.backMount.layout,'perimeter');assert.equal(f.offsets.plinth,60);
 applyKitchenParameters(a,pref,true);
 assert.deepEqual(positions(),before);
 for(const [id,gap] of [[base,27],[sink,3.5]]){
  const front=piece(id,'door-left'),plinth=piece(id,'plinth')??a.items.find(it=>it.blank_plinth_run?.includes(id)),axis=front.rotation;
  const plane=local(front,axis).z+front.depth/2;
  const run=kitchenRuns(a.items,a.room).find(r=>r.members.includes(id+':bottom'));
  assert.equal(local(run.position,axis).z+run.countertopDepthMm-plane,gap);
  assert.equal(plane-(local(plinth,axis).z+plinth.depth/2),60);
 }
 assert.equal(piece(base,'rail-rear').blank_machining[0].kind,'groove');
 assert.equal(piece(sink,'back'),undefined);
 a.restore(JSON.parse(JSON.stringify(a.snapshot())));
 assert.deepEqual(a.state.kitchenParameters,pref);
 applyKitchenParameters(a,{...pref,back:'quarter'},true);
 assert.equal(piece(base,'right').blank_machining[0].kind,'rabbet');
 applyKitchenParameters(a,{...pref,back:'overlay'},true);
 assert.equal(piece(base,'back').depth,3);assert.equal(piece(base,'right').blank_machining,undefined);
 const stable=a.snapshot();
 assert.throws(()=>applyKitchenParameters(a,{...pref,surface:150},true),/отступ|глубин/);
 assert.deepEqual(a.snapshot(),stable);
});
