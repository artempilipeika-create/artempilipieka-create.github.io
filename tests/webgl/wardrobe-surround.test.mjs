import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCarcass,placeCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {prepareAssistantPlan,applyAssistantPlan,selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {surroundDrawing} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround-drawing.mjs';
import {alignSavedTrimReturns,nativeTrimRows} from '../../backend/v2/cabinet_assets/planner/wardrobe-trim-native.mjs';
import {fitSavedMezzanineBacks} from '../../backend/v2/cabinet_assets/planner/wardrobe-surround.mjs';
import {defaultBackMount} from '../../backend/v2/cabinet_assets/planner/panel-machining.mjs';
import {nativeCarcassJoints} from '../../backend/v2/cabinet_assets/planner/carcass-joints.mjs';
import {localPoint,worldPoint} from '../../backend/v2/cabinet_assets/planner/blank-bindings.mjs';
import {viewingDoor,hingePose,clearanceSession} from '../../backend/v2/cabinet_assets/planner/wardrobe-clearance.mjs';
import {WardrobeMotion} from '../../backend/v2/cabinet_assets/planner/wardrobe-motion.mjs';

const upper={height:540,divider:true,leaves:2,side:'left',opening:'swing',push:{article:'70787',mount:'auto',support:'auto',heightMm:1050}};
const surround={
 left:{kind:'filler',width:100,heightMode:'custom',height:2000,bottom:0},
 right:{kind:'end',depth:100,projection:20,heightMode:'full',bottom:0},
 upper,cap:{height:80}
};
const spec=(changes={})=>wardrobeSpec({width:1000,height:2080,depth:580,thickness:18,sections:1,sectionShelves:[0],back:true,clearLayout:true,surround,...changes});
const body='71118e45-0ce3-534b-ad68-db1238304f18',front='389a2abc-c6e2-5214-a41b-60054320d0ff';
const options={idPrefix:'wardrobe',bodyMaterialId:body,frontMaterialId:front};
const part=(b,key)=>b.parts.find(p=>p.key===key).item;
const frontEdge=it=>it.z+it.depth/2;

test('assembled envelope, donor boards and edge schedules match the agreed questionnaire',()=>{
 const b=buildCarcass(spec(),options),g=b.envelope;
 assert.deepEqual([b.width,g.height,b.depth],[1118,2700,603]);
 const side=part(b,'right'),post=part(b,'trim-right-end'),left=part(b,'trim-left-face'),base=part(b,'trim-cap-base');
 assert.equal(frontEdge(post)-frontEdge(side),20);
 assert.deepEqual([left.body_variant_id,left.width,left.height,left.depth,left.blank_edge_code,left.blank_edge_thickness_mm],[front,100,2000,18,'1111',1]);
 const spacer=part(b,'trim-left-return');assert.deepEqual([spacer.body_variant_id,spacer.depth,spacer.x,spacer.blank_edge_code],[body,82,-509,'0111']);
 assert.deepEqual([post.width,post.depth,post.height,post.body_variant_id],[18,100,2620,front]);
 const door=part(b,'mezz-door-left'),cap=part(b,'trim-cap-face');
 assert.deepEqual([frontEdge(door)-frontEdge(side),cap.elevation_mm,frontEdge(cap),base.blank_edge_code],[20,2620,frontEdge(door),'1011']);
 assert.deepEqual([door.width,door.height,door.elevation_mm,door.blank_edge_thickness_mm],[497,537,2081.5,1]);
 assert.equal(part(b,'mezz-bottom').elevation_mm,2080);
 assert.deepEqual([part(b,'mezz-divider').blank_length_mm,part(b,'mezz-divider').elevation_mm],[504,2098]);
 assert.match(surroundDrawing(b,'surround').caption,/1118 − 100 − 18 = 1000 мм/);
 for(const rotation of [0,90,180,270]){
  const rows=placeCarcass(b,{x:1000,z:1300,elevation_mm:0,rotation});
  const bounds=prop=>{const dims=rotation%180===0?['width','depth']:['depth','width'];const dim=dims[prop==='x'?0:1];return [Math.min(...rows.map(it=>it[prop]-it[dim]/2)),Math.max(...rows.map(it=>it[prop]+it[dim]/2))];};
  assert.equal((bounds('x')[0]+bounds('x')[1])/2,1000);assert.equal((bounds('z')[0]+bounds('z')[1])/2,1300);
 }
});

test('both returns touch the cabinet at every width, rotation and segment, including reopened wall-edge assemblies',()=>{
 const source={left:['right','6021bf08e71f565041b181a01e3b8db350e1d1fa767f5fc26665aef391918604'],
  right:['left','30be270bbfac56f50a29e10319db4d64a03afe46e58abca0b46d265458078dd1']};
 for(const width of [40,100,1200]){
  const filler=w=>({kind:'filler',width:w,split:'equal',heightMode:'body',start:'floor'});
  const b=buildCarcass(spec({surround:{left:filler(width),right:filler(1240-width)}}),options);
  const drawing=surroundDrawing(b,'surround').svg;
  for(const side of ['left','right'])assert.match(drawing,new RegExp('data-filler-plan="'+side+'"'));
  for(const rotation of [0,90,180,270]){
   const boards=placeCarcass(b,{x:1421.5,z:1733,elevation_mm:54,rotation})
    .map(it=>({...it,assistant_carcass:{group_id:options.idPrefix,spec:b.spec}}));
   const get=key=>boards.find(p=>p.item_id==='wardrobe:'+key);
   const lookup=name=>({name,thickness:18});
   const rows=nativeTrimRows(boards,lookup);
   const current=structuredClone(boards);
   for(const [side,sign] of [['left',-1],['right',1]]){
    const wall=get(side),outer=localPoint(wall,rotation).x+sign*wall.width/2;
    for(const suffix of ['','-2']){
     const prefix='trim-'+side+suffix,face=get(prefix+'-face'),spacer=get(prefix+'-return');
     const f=localPoint(face,rotation),r=localPoint(spacer,rotation);
     assert.equal(r.x-sign*spacer.width/2,outer);
     assert.equal(f.x-sign*face.width/2,outer);
     assert.equal(r.z+spacer.depth/2,f.z-face.depth/2);
     const row=rows.get(face.item_id);
     assert.deepEqual([row.wardrobe_trim.kind,row.source_sha256],source[side]);
     const origin=localPoint(row.position,rotation).x-row.target.width/2;
     assert.equal(origin+(side==='left'?row.target.width:0),outer);
     Object.assign(spacer,worldPoint({x:f.x+sign*(face.width-spacer.width)/2,z:r.z},rotation));
    }
   }
   alignSavedTrimReturns(boards);
   assert.deepEqual(boards,current);
   alignSavedTrimReturns(boards);
   assert.deepEqual(boards,current);
   const detached=get('trim-left-return');
   detached.z+=3;
   const moved=structuredClone(boards);
   alignSavedTrimReturns(boards);
   assert.deepEqual(boards,moved);
   assert.throws(()=>nativeTrimRows(boards,lookup),/взаимное положение/);
  }
 }
});

test('end projection is independent of doors, end depth, side and feet',()=>{
 const left={kind:'end',depth:480,projection:20,heightMode:'body',bottom:90};
 for(const front of [undefined,{swing:'pair',offset:90,autoHinges:true}]){
  const b=buildCarcass(spec({front,feet:{layout:'width',article:'118779',front:50,rear:50},surround:{left}}),options);
  const rows=placeCarcass(b,{x:0,z:0,rotation:0,elevation_mm:100});
  const get=k=>rows.find(i=>i.item_id==='wardrobe:'+k);
  assert.equal(frontEdge(get('trim-left-end'))-frontEdge(get('left')),20);
  assert.deepEqual([get('trim-left-end').elevation_mm,get('trim-left-end').height],[190,2000]);
  assert.equal(b.envelope.height,2090);
 }
});

test('the parent survives JSON save/reopen; fixed and automatic heights update separately',()=>{
 let state={room:{width:5000,height:3000,depth:4500,setup_complete:true},items:[]};
 const adapter=new StateAdapter({supportsElevation:true,state:()=>state,projectId:()=>null,selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),select:id=>state.selected_item_id=id,refresh(){},material:()=>null});
 const apply=(action,s)=>applyAssistantPlan(adapter,prepareAssistantPlan(adapter,{action,spec:s},{id:'wardrobe',selectedMaterials:{body,front}}));
 apply('create',spec());state=JSON.parse(JSON.stringify(state));adapter.select('wardrobe:trim-right-end');assert.deepEqual(selectedCarcass(adapter).metadata.spec.surround,surround);
 apply('update',spec({height:2180}));assert.ok(adapter.items.every(it=>it.assistant_carcass.group_id==='wardrobe'));
 const get=key=>adapter.items.find(i=>i.item_id==='wardrobe:'+key);
 assert.deepEqual([get('trim-left-face').height,get('trim-right-end').height,get('trim-cap-face').elevation_mm],[2000,2720,2720]);
 apply('update',spec({surround:undefined}));assert.ok(adapter.items.every(it=>!/(mezz|trim)-/.test(it.item_id)));
 assert.equal(selectedCarcass(adapter).metadata.spec.surround,undefined);
});

test('a lift front pivots at its top even on rotated cabinets; the closed board stays in the saved model',()=>{
 const upperLift={...upper,divider:false,leaves:1,opening:'lift',side:'right'};
 const s=spec({surround:{upper:upperLift}}),b=buildCarcass(s,options);
 assert.ok(!b.parts.some(p=>p.key==='mezz-divider'));
 const it={...part(b,'mezz-door-right'),rotation:90,assistant_carcass:{spec:s,group_id:'wardrobe'}},saved=structuredClone(it);
 const g={position:{},rotation:{},children:[],userData:{}},entries=new Map([[it.item_id,{group:g}]]);
 const motion=new WardrobeMotion();motion.show('wardrobe');motion.step(100,true);motion.pose(entries,[it]);
 assert.equal(viewingDoor(it),'right');
 assert.equal(g.rotation.x,-Math.PI/2);
 const pose=hingePose(it,90);assert.ok(Math.abs(pose.dy-(it.height-9))<1e-7);
 assert.ok(Math.abs(g.position.x-it.x/1000+(it.height+9)/1000)<1e-7);
 assert.equal(clearanceSession([it],null,null,motion).swing(it,0,90).degrees,90);
 motion.close();motion.step(101,true);motion.pose(entries,[it]);assert.equal(g.rotation.x,0);assert.deepEqual(it,saved);
});


test('upper back fits its own box, inherits HDF machining or the board and exports paired fasteners',()=>{
 for(const setting of [{back:false},{back:true,backThickness:18},{back:true,backThickness:16},{back:true},
  ...['sides','perimeter','left','right','both','groove','rabbet'].map(kind=>({back:true,backMount:defaultBackMount(kind)}))]){
  const b=buildCarcass(spec(setting),{...options,backMaterialId:'rear-decor'});
  const panel=part(b,'mezz-back'),floor=part(b,'mezz-bottom'),divider=part(b,'mezz-divider');
  const thickness=setting.back?(setting.backThickness??3):18;
  assert.equal(panel.blank_thickness_mm,thickness);assert.equal(panel.blank_edge_code,'0000');
  assert.equal(panel.body_variant_id,setting.back?'rear-decor':body);
  assert.equal(panel.z+thickness/2<=divider.z-divider.depth/2,true);
  assert.equal(frontEdge(divider),290);
  if(setting.back){
   const lower=part(b,'back');
   assert.deepEqual([panel.width,panel.z,panel.elevation_mm-floor.elevation_mm],[lower.width,lower.z,lower.elevation_mm]);
   for(const key of ['left','right','bottom','top']){
    assert.deepEqual(part(b,'mezz-'+key).blank_machining,part(b,key).blank_machining);
    assert.equal(part(b,'mezz-'+key).depth,part(b,key).depth);
   }
  }
  const tagged=placeCarcass(b,{x:1000,z:1200,elevation_mm:0,rotation:90})
   .map(it=>({...it,assistant_carcass:{group_id:options.idPrefix,spec:b.spec}}));
  const joints=nativeCarcassJoints(tagged).filter(i=>i.joined_panel_id.endsWith(':mezz-back'));
  if(thickness===3)assert.equal(joints.length,0);
  else{
   assert.equal(joints.filter(i=>i.joint_part==='cam').length,joints.filter(i=>i.joint_part==='dowel').length);
   assert.deepEqual(new Set(joints.map(i=>i.host_blank_id.split(':').pop())),new Set(['mezz-left','mezz-right','mezz-top','mezz-bottom']));
  }
 }
});

test('opening an old rotated upper updates only the factory-sized panels and keeps notes and selected decors',()=>{
 for(const rotation of [0,90,180,270]){
  const b=buildCarcass(spec({backMount:defaultBackMount('sides')}),{...options,backMaterialId:'blue HDF'});
  const position={x:760,z:311,elevation_mm:45,rotation};
  const items=placeCarcass(b,position).map(it=>({...it,assistant_carcass:{group_id:options.idPrefix,name:'Шкаф',spec:b.spec,position}}));
  const expected=items.find(it=>it.item_id.endsWith(':mezz-back'));
  const old=items.filter(it=>it!==expected);
  const anchor=localPoint(old.find(it=>it.item_id.endsWith(':mezz-left')),rotation);
  for(const it of old.filter(it=>/:mezz-(left|right|top|bottom|divider)$/.test(it.item_id))){
   Object.assign(it,worldPoint({x:localPoint(it,rotation).x,z:anchor.z},rotation),{depth:b.spec.depth,blank_width_mm:b.spec.depth});
   delete it.blank_machining;
  }
  const top=old.find(it=>it.item_id.endsWith(':mezz-top'));top.production_note='Моя подпись';top.body_variant_id='other';
  const edited=structuredClone(old);edited.find(it=>it.item_id===top.item_id).x+=3;
  fitSavedMezzanineBacks(edited);assert.ok(!edited.some(it=>it.item_id===expected.item_id));
  fitSavedMezzanineBacks(old);
  const added=old.find(it=>it.item_id===expected.item_id);
  for(const prop of ['x','z','rotation','height','width','elevation_mm','body_variant_id'])assert.equal(added[prop],expected[prop]);
  assert.equal(top.production_note,'Моя подпись');assert.equal(top.body_variant_id,'other');
  const once=structuredClone(old);fitSavedMezzanineBacks(old);assert.deepEqual(old,once);
 }
});
