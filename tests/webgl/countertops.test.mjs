import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {CORNER_VARIANTS,PRODUCTION_MODELS as models,normalizeKitchen,kitchenRuns,kitchenSettings,heights,dimensionPatch,cornerReturnPlacement,rotateXZ} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import {MeshFactory} from '../../backend/v2/cabinet_assets/planner/module-mesh.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {kitchenPriceBreakdown} from '../../backend/v2/cabinet_assets/planner/pricing.mjs';
const C=globalThis.MF_COUNTERTOPS,room={width:10000,depth:10000,height:3000};
function item(id='bazis.0211e4f77fc4',patch={}){
 const p=models[id];return normalizeKitchen({item_id:crypto.randomUUID(),bazis_id:id,bazis_sha256:p.source_sha256,bazis_file:p.source_file,module_type:'base_cabinet',name:p.label,
  width:p.native_defaults.width,height:820,body_height:720,base_height:100,depth:510,base:'plinth',x:0,z:0,rotation:0,...patch});
}
const corner=side=>item(CORNER_VARIANTS.find(v=>v.side===side&&v.purpose==='sink'&&v.door_count===1).id);
const groups=items=>C.assemblies(kitchenRuns(items,room));
const tops=items=>kitchenRuns(items,room).flatMap(r=>r.parts.filter(p=>p.role==='counter'));
test('Seven immutable donors include the corrected left file, native contours and elastic axes',()=>{
 assert.equal(C.variants.length,7);
 for(const v of C.variants){
  const b=fs.readFileSync(new URL('../../backend/v2/cabinet_assets/planner/countertop-sources/'+v.source_file,import.meta.url));
  assert.equal(crypto.createHash('sha256').update(b).digest('hex'),v.source_sha256);
  assert.equal(v.source_default.height,38);assert.ok(v.elastic_planes.some(p=>p.axis==='x'));
  assert.equal(v.panels.length,v.shape==='straight'?1:v.shape==='u'?3:2);
 }
 assert.equal(C.source('left','standard').source_file,'Столешница_Обычная_Лево_38мм.(1).fr3d');
 assert.equal(C.source('straight','euro').joint,'standard');
});
test('First cabinet gets a top; continuous automatic row grows and shrinks with modules',()=>{
 const a=item(),b=item(undefined,{x:600});
 assert.equal(tops([a])[0].length,600);assert.equal(tops([a,b])[0].length,1200);
 assert.equal(groups([a,b])[0].shape,'straight');assert.equal(tops([a])[0].size.y,38);
 assert.equal(groups([a,b])[0].native_supported,true);
 assert.equal(C.nativeItems(kitchenRuns([a,b],room))[0].target.width,1200);
});
test('Off switch cuts a real gap; plinth and body heights stay unchanged and re-enable restores thickness',()=>{
 const a=item(undefined,{x:-600}),b=item(),c=item(undefined,{x:600});
 const off=dimensionPatch(b,{countertopEnabled:false});assert.equal(heights(off).overall_height_with_worktop,820);
 assert.equal(off.height,820);assert.equal(off.body_height,720);assert.equal(off.countertopThicknessMm,38);
 assert.deepEqual(tops([a,off,c]).map(p=>p.length),[600,600]);assert.equal(groups([a,off,c]).length,2);
 assert.equal(kitchenRuns([a,off,c],room)[0].parts.filter(p=>p.role==='plinth').length,1);
 const on=dimensionPatch(off,{countertopEnabled:true});assert.equal(heights(on).overall_height_with_worktop,858);
 assert.equal(tops([a,on,c]).length,1);
 for(const leg of [80,100,150]){const moved=dimensionPatch(off,{legHeightMm:leg});assert.equal(moved.body_height,720);assert.equal(moved.countertopThicknessMm,38);}
});
for(const side of ['left','right'])for(const rotation of [0,90,180,270])test(`Automatic ${side} corner at ${rotation} degrees, standard/euro and disabled return`,()=>{
 const a={...corner(side),rotation},b=cornerReturnPlacement(a,item());
 const standard=groups([a,b]);assert.equal(standard.length,1);assert.equal(standard[0].shape,side);assert.equal(standard[0].joint_count,1);assert.equal(standard[0].native_supported,true);
 const items=[a,b].map(it=>({...it,countertopJoint:'euro'})),e=groups(items)[0];
 assert.equal(e.shape,side);assert.equal(e.source.joint,'euro');assert.equal(e.euro_joint_count,1);assert.equal(e.native_supported,true);
 assert.ok(tops(items).every(p=>p.contour?.length>4));
 assert.ok(tops(items).every(p=>p.euro_bores?.length===2));
 assert.deepEqual(C.nativeEuroHoles(C.nativeItems(kitchenRuns(items,room))),[],'the native L donor already drills four cups');
 assert.ok(tops([a,b]).every(p=>!p.euro_bores));
 const off=groups([a,{...b,countertopEnabled:false}]);assert.equal(off.length,1);assert.equal(off[0].shape,'straight');assert.equal(off[0].joint_count,0);
 const factory=new MeshFactory({room,template:it=>({production:models[it.bazis_id]}),material:()=>null},()=>{}),g=factory.dress(items);
 let count=0;g.traverse(m=>{if(m.userData.part?.role==='counter'){count++;assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));}});assert.equal(count,2);factory.release(g);factory.dispose();
});
function uKitchen(){
 const left={...corner('left'),x:-1000},right={...corner('right'),x:1000},middle=item('bazis.3079d0656398',{width:1000});
 return [left,middle,right,cornerReturnPlacement(left,item()),cornerReturnPlacement(right,item())];
}
test('U shape has two real seams; unequal arms follow cabinets, and disabled middle splits the assembly',()=>{
 const items=uKitchen().map(it=>({...it,countertopJoint:'euro'})),u=groups(items)[0];
 assert.equal(groups(items).length,1);assert.equal(u.shape,'u');assert.equal(u.euro_joint_count,2);assert.equal(u.native_supported,true);
 const long=items.map((it,i)=>i===4?cornerReturnPlacement(items[2],{...it,width:900}):it);
 const uneven=groups(long)[0];assert.equal(uneven.shape,'u');assert.notEqual(uneven.arms.left,uneven.arms.right);assert.equal(uneven.native_supported,true);
 assert.equal(C.nativeEuroHoles(C.nativeItems(kitchenRuns(long,room))).length,8);
 assert.equal(uneven.native_segments.length,3);assert.ok(uneven.native_segments.every(p=>p.euro_outline));
 const off=items.map((it,i)=>i===1?{...it,countertopEnabled:false}:it);assert.equal(groups(off).length,2);assert.deepEqual(groups(off).map(g=>g.shape).sort(),['left','right']);
});
test('Joint cost uses actual corner count once and validates unit/currency, without invented rates',()=>{
 const items=uKitchen().map(it=>({...it,countertopJoint:'euro'})),lookup=it=>({production:models[it.bazis_id]});
 const b=kitchenPriceBreakdown(items,room,lookup);const e=b.extras.find(r=>r.key==='operation:countertop-euro');
 const ties=b.extras.find(r=>r.article==='13267');
 assert.equal(ties.quantity,4);assert.equal(ties.amountMinor,848);
 assert.ok(!kitchenPriceBreakdown(items.map(i=>({...i,countertopJoint:'standard'})),room,lookup).extras.some(r=>r.article==='13267'));
 assert.equal(e.quantity,2);assert.equal(e.unit,'joint');assert.equal(e.amountMinor,null);
 const priced=kitchenPriceBreakdown(items,room,lookup,()=>null,{rates:{'operation:countertop-euro':{unit:'joint',currency:'BYN',unitPriceMinor:12500}}});
 assert.equal(priced.extras.find(r=>r.key===e.key).amountMinor,25000);
 assert.ok(!kitchenPriceBreakdown([item()],room,lookup).extras.some(r=>r.key===e.key));
});
test('Project joint preference applies to future cabinets; saved false stays false',()=>{
 const p=models['bazis.0211e4f77fc4'],adapter=new StateAdapter({state:()=>({countertopSettings:{joint:'euro'},items:[]}),catalogue:{bazisModules:[{id:'bazis.0211e4f77fc4',module_type:'base_cabinet',source_sha256:p.source_sha256,source_file:p.source_file,label:p.label,production:p,defaults:{w:600,h:820,d:510,layout:'doors',base:'plinth'}}]}});
 const draft=adapter.createDraft({bazis:'bazis.0211e4f77fc4'});assert.equal(draft.countertopJoint,'euro');assert.equal(draft.countertopEnabled,true);
 assert.equal(kitchenSettings(normalizeKitchen(JSON.parse(JSON.stringify({...draft,countertopEnabled:false})))).countertopEnabled,false);
});

// A deep main run and a shallow return, with the overlap already clipped by kitchenRuns.
test('Independent depths preserve the joint, worktop extent and the two real R15 arcs in BAZIS',()=>{
 const script=fs.readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url),'utf8');
 const path=Function(script.slice(script.indexOf('function euroWorktopPath('),script.indexOf('function fitEuroWorktop('))+';return euroWorktopPath;')();
 const C=globalThis.MF_COUNTERTOPS;
 for(const side of ['left','right'])for(const rotation of [0,90,180,270])for(const [d,b] of [[600,469],[510,600],[495,363]]){
  const sign=side==='left'?-1:1;
  const make=(key,x,z,length,depth,r)=>{
   const p=rotateXZ(x,z,rotation);
   return {rotation:r,position:{...p,y:0},members:[key],parts:[{part_id:key,role:'counter',module_ids:[key],thickness:38,material:{variant_id:'test'},
    size:{x:length,y:38,z:depth},position:{x:0,y:881,z:depth/2},length,width:depth}]};
  };
  const main=make('main',0,0,2380,d,rotation),arm=make('arm',sign*1190,d+298,596,b,(rotation+360+sign*90)%360);
  main.corner_joints=[{corner_id:'main',return_id:'arm',side,joint:'euro',countertop_enabled:true}];
  const runs=[arm,main];C.decorate(runs,runs.map(r=>({item_id:r.members[0],countertopJoint:'euro'})),globalThis.MF_FURNITURE_CORE);
  const items=C.nativeItems(runs);assert.equal(items.length,2);
  assert.deepEqual(items.map(i=>[i.target.width,i.target.depth]),[[611,b],[2380,d]]);
  const area=p=>Math.abs(p.reduce((a,[x,y],i)=>{const [u,v]=p[(i+1)%p.length];return a+x*v-y*u;},0)/2);
  assert.ok(Math.abs(items.reduce((a,i)=>a+area(i.euro_worktop),0)-2380*d-596*b)<.01);
  assert.equal(main.countertop_operations.length,1);
  const holes=C.nativeEuroHoles(items);
  assert.equal(holes.length,4);
  const coords=holes.map(h=>rotateXZ(h.position.x,h.position.z,-rotation));
  assert.deepEqual(coords.map(h=>h.z).sort((a,b)=>a-b),[d-65,d-65,d+35,d+35]);
  assert.deepEqual([...new Set(coords.map(h=>h.x))].sort((a,b)=>a-b),side==='left'?[-1090,-1190+b-100]:[1190-b+100,1090]);
  assert.ok(holes.every(row=>row.position.y===862&&row.source_file==='Отверстия для еврозапила.fr3d'));
  for(const item of items){
   assert.equal(item.source_sha256,C.source('straight','standard').source_sha256);
   for(const direction of [1,-1]){
    const segments=path(item.euro_worktop,item.target,direction);
    assert.equal(segments.filter(s=>s.length===3).length,1);
   }
   assert.throws(()=>path(item.euro_worktop,{...item.target,depth:6000},1),/еврозапила/);
  }
 }
});

test('Importer rebuilds and checks the real arc and front notch on a transformed native worktop panel',()=>{
 const script=fs.readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url),'utf8');
 const fit=Function('historyOperations','profilePoint','distance','childAt','vector','PLACEMENT_TOLERANCE_MM',
  script.slice(script.indexOf('function euroWorktopPath('),script.indexOf('function fitStraightWorktop('))+';return fitEuroWorktop;')(
  {RegisterObjectChanging(){}},(_,panel,p)=>panel.ToGlobal(p),(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z),(list,i)=>list.Objects[i],p=>p,.05);
 const panels=C.source('left','euro').panels;
 const frame={min:{x:-900,y:0,z:-300}},root={ToGlobal:p=>p};
 for(const mirror of [1,-1])for(const src of panels){
  const main=src.role==='main';
  const panel={ToObject:p=>({x:p.x,y:mirror*p.z,z:p.y}),ToGlobal:p=>({x:p.x,y:p.z,z:p.y*mirror}),Build(){},
    Contour:{Objects:[],get Count(){return this.Objects.length;},Clear(){this.Objects=[];},
    AddLine(x,y,u,v){this.Objects.push({Pos1:{x,y},Pos2:{x:u,y:v}});},AddArc3(a,b,c){this.Objects.push({Pos1:a,Pos2:c,mid:b});}}};
  const item={target:{width:main?2380:469,depth:main?600:611},
   euro_worktop:src.points.map(([x,z])=>[x===0?0:x===1800?2380:x-131,z-(main?0:585)-(z===1200?4:0)])};
  const ends=[[0,0],[1800,0],[1800,600],[0,600]].flatMap((p,i,ps)=>[p,ps[(i+1)%4]]).map(([x,z])=>({x:x-900,y:0,z:z-300}));
  const verify=fit(root,panel,ends,frame,item);
  verify();
  const arc=panel.Contour.Objects.find(it=>it.mid);
  assert.ok(Math.abs(Math.hypot(arc.Pos1.x-arc.Pos2.x,arc.Pos1.y-arc.Pos2.y)-30*Math.sin(Math.PI/8))<.0001);
  arc.Pos2.x+=1;
  assert.throws(verify,/контур еврозапила/);
 }
});
test('Euro grooves use the bottom face and the native 8 × 20 section in both panel orientations',()=>{
 const script=fs.readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url),'utf8');
 const code=script.slice(script.indexOf('function addEuroGrooves('),script.indexOf('function fitEuroWorktop('));
 const contour=()=>({Objects:[],get Count(){return this.Objects.length;},AddLine(x,y,u,v){this.Objects.push({Pos1:{x,y},Pos2:{x:u,y:v}});}});
 const operations={cutType:{freeForm:1},AddCut(panel,CutType,Name){
  const cut={Name,CutType,Trajectory:contour(),Contour:contour()};panel.Cuts.Cuts.push(cut);return cut;
 }};
 const check=script.slice(script.indexOf('function verifyPanelMachining('),script.indexOf('function resizeAndPlaceBlank('));
 const {add,verify}=Function('panelOperations','vector',code+check+';return {add:addEuroGrooves,verify:verifyPanelMachining};')(operations,p=>p);
 const item={target:{width:1000,depth:600},euro_bores:[100,500].map(x=>({x,z:535,end_x:x,end_z:585}))};
 for(const reverse of [false,true]){
  const panel={ToObject:p=>({x:p.x,y:-p.z,z:reverse?38-p.y:p.y}),Cuts:{Cuts:[],get Count(){return this.Cuts.length;}}};
  const frame={min:{x:-900,y:0,z:-300}},root={ToGlobal:p=>p};
  const cuts=add(root,panel,frame,item);
  assert.equal(cuts.length,2);
  cuts.forEach(verify);
  assert.deepEqual(cuts[0].plan.line,[-800,-285,-800,-235]);
  const low=reverse?18:0;
  assert.deepEqual(cuts[1].plan.profile,[[-4,low],[4,low],[4,low+20],[-4,low+20]]);
  assert.throws(()=>add(root,panel,frame,{...item,euro_bores:item.euro_bores.map(p=>({...p,z:510}))}),/стяжки/);
 }
});

test('Fractional straight and right corner lengths use exact panel contours, including euro bores',()=>{
 const straight=C.nativeItems(kitchenRuns([item(undefined,{width:600.5}),item(undefined,{x:600.25})],room));
 assert.equal(straight[0].target.width,1200.5);
 assert.equal(straight[0].rectangular_worktop,true);
 for(const countertopJoint of ['standard','euro']){
  const a={...corner('right'),countertopJoint};
  a.width+=.5;
  const items=[a,{...cornerReturnPlacement(a,item()),countertopJoint}];
  const native=C.nativeItems(kitchenRuns(items,room));
  assert.equal(native.length,2);
  assert.ok(native.some(n=>n.target.width%1===.5));
  if(countertopJoint==='euro'){
   assert.ok(native.every(n=>n.euro_worktop));
   assert.equal(C.nativeEuroHoles(native).length,4);
  }else assert.ok(native.some(n=>n.rectangular_worktop));
 }
});

test('Correct a truncated fractional worktop end without moving the seam or losing slots',()=>{
 const script=fs.readFileSync(new URL('../../backend/v2/cabinet_assets/planner/bazis-drawers-import.js',import.meta.url),'utf8');
 const code=script.slice(script.indexOf('const CORNER_TOP_SHAPES'),script.indexOf('function euroWorktopPath('));
 const left={source_sha256:C.source('left','euro').source_sha256};
 const panel=points=>{
  const xy=([x,y])=>({x,y});
  const Contour=points.map((p,i)=>({Pos1:xy(p),Pos2:xy(points[(i+1)%points.length])}));
  return {Contour:Object.assign(Contour,{Count:Contour.length}),Cuts:{Count:2},Butts:{Count:3},Build(){},
    ToObject:({x,y,z})=>({x,y:z,z:y})};
 };
 const main=panel([[0,0],[2950,0],[2950,600],[600,600],[580,585],[0,585]]);
 const arm=panel([[0,585],[580,585],[600,600],[600,1217],[0,1217]]);
 const frame={Width:2950,Depth:1217},root={ToGlobal:p=>p};
 const readFrame=()=>({min:{x:0,y:0,z:0},size:{x:frame.Width,y:38,z:frame.Depth}});
 const env={
  readFrame,asList:()=>({Count:1,0:frame}),childAt:(list,i)=>list[i],isServiceFrame:c=>c===frame,
  walkPanels:(_,fn)=>[main,arm].forEach(fn),historyOperations:{RegisterObjectChanging(){}},
  profilePoint:(_,p,{x,y})=>({x,y:0,z:y}),vector:p=>p,PLACEMENT_TOLERANCE_MM:.05,
  fmtSize:String,distance:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
 };
 const fit=Function(...Object.keys(env),code+';return fitFractionalTop')(...Object.values(env));
 const initial=readFrame(),goal={x:2950,y:38,z:1217.5};
 const seam=JSON.stringify(arm.Contour.slice(0,2)),base=JSON.stringify(main.Contour);
 assert.equal(fit(root,{},goal,initial,[]),initial);
 assert.equal(fit(root,left,{...goal,z:1218.5},initial,[]),initial);
 assert.equal(frame.Depth,1217);
 assert.deepEqual(fit(root,left,goal,initial,[]).size,goal);
 assert.equal(frame.Depth,1217.5);
 assert.equal(JSON.stringify(main.Contour),base);
 assert.equal(JSON.stringify(arm.Contour.slice(0,2)),seam);
 assert.equal(arm.Contour[3].Pos1.y,1217.5);
 assert.equal(arm.Contour[3].Pos2.y,1217.5);
 arm.Build=()=>{arm.Cuts.Count=1;};
 assert.throws(()=>fit(root,left,{...goal,z:1217.75},readFrame(),[]),/пазы или кромка/);
});

test('Straight rows over stock length export separate elastic pieces with no overlap',()=>{
 const items=Array.from({length:8},(_,i)=>item(undefined,{x:i*600})),runs=kitchenRuns(items,room),native=C.nativeItems(runs);
 assert.deepEqual(native.map(i=>i.target.width),[4100,700]);
 assert.equal(native[0].position.x+native[0].target.width/2,native[1].position.x-native[1].target.width/2);
 assert.ok(native.every(i=>i.source_file===C.source('straight','standard').source_file));
 assert.equal(groups(items)[0].native_supported,true);
});
