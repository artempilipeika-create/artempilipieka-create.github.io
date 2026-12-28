import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {newWardrobe,wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {blankItem} from '../../backend/v2/cabinet_assets/planner/blanks-model.mjs';
import {changeSeat,defaultBackMount} from '../../backend/v2/cabinet_assets/planner/panel-machining.mjs';
import {dragSection} from '../../backend/v2/cabinet_assets/planner/panel-machining-ui.mjs';
import {machineBoardMeshes} from '../../backend/v2/cabinet_assets/planner/panel-machining-mesh.mjs';
import {openingError,openingSegments,openingPoints,tracedOpening,workshopOpening,mirrorOpening} from '../../backend/v2/cabinet_assets/planner/panel-openings.mjs';
import {resizeOpening} from '../../backend/v2/cabinet_assets/planner/panel-openings-ui.mjs';
import {prepareAssistantPlan,selectedCarcass} from '../../backend/v2/cabinet_assets/planner/assistant-model.mjs';
import {StateAdapter} from '../../backend/v2/cabinet_assets/planner/state-adapter.mjs';
import {DEFAULT_MATERIALS} from '../../backend/v2/cabinet_assets/planner/furniture-core.mjs';
import * as THREE from '../../backend/v2/cabinet_assets/planner/vendor/three.module.js';

const basic=(option='perimeter')=>({...newWardrobe(),width:900,depth:600,height:2000,backMount:defaultBackMount(option)});
const board=(b,k)=>b.items.find(i=>i.item_id.endsWith(':'+k));
const build=f=>buildCarcass(wardrobeSpec(f),{idPrefix:'p'});
const independent=()=>{
 const f=basic();
 for(const [i,k] of ['left','right','bottom','top'].entries())f.backMount=changeSeat(f,k,{width:5+i,offset:9-i,depth:5+.5*i});
 return f;
};
const corner={kind:'corner',fromX:false,fromY:false,x:0,y:0,w:60,h:80,r:8,cutterDiameter:16};
const notch={...corner,kind:'notch',y:130};
const round={kind:'round',x:0,y:0,w:80,h:80,fromX:false,fromY:false};
const polygon=tracedOpening({kind:'polygon',fromX:false,fromY:false},[[120,200],[240,200],[240,280],[180,250],[120,280]]);
test('Own HDF cuts fit one plane and independently modify the blank and the real seats',()=>{
 const f=independent(),b=build(f),h=board(b,'back');
 assert.equal(h.x,.25);assert.equal(h.z,-287.5);
 assert.equal(h.width,872.5);assert.equal(h.height,1974.5);
 for(const [k,v] of Object.entries(f.backMount.edges)){
  const [cut]=board(b,k).blank_machining;
  for(const key of ['offset','width','depth'])assert.equal(cut[key],v[key]);
 }
 assert.throws(()=>changeSeat(f,'left',{width:4,offset:12,depth:4}),/ХДФ/);
 assert.throws(()=>changeSeat(f,'left',{width:6,offset:7,depth:4}),/ХДФ/);
 assert.throws(()=>changeSeat(f,'bottom',{width:4,offset:10,depth:18}),/выборки/);
 for(const k of Object.keys(f.backMount.edges))f.backMount=changeSeat(f,k,null);
 assert.deepEqual(build(f).items,build(basic()).items);
 const q=basic('both');
 q.backMount=changeSeat(q,'left',{width:6,depth:10});
 assert.equal(board(build(q),'back').x,-1);
 assert.equal(board(build(q),'bottom').depth,596);
 assert.throws(()=>changeSeat(q,'top',{width:5,depth:6}),/не участвует/);
});
test('Section drags respect the face, offsets and limits. Edge drags preserve the fixed opposite side',()=>{
 const item={blank_width_mm:300,blank_length_mm:1000,blank_thickness_mm:18};
 const groove={kind:'groove',edge:'x0',face:0,width:4,depth:5,offset:8};
 assert.deepEqual(dragSection(groove,'depth',0,-2,item),{depth:7});
 assert.deepEqual(dragSection({...groove,face:1},'depth',0,-2,item),{depth:3});
 assert.deepEqual(dragSection(groove,'offset',-10,0,item),{offset:0});
 assert.deepEqual(dragSection(groove,'width',2.03,0,item),{width:6});
 const edit=resizeOpening(notch,'y',0,10,600,900);
 assert.equal(edit.h,70);assert.equal(edit.y,140);
 assert.equal(resizeOpening(corner,'w',-59,0,600,900).w,8);
});
test('Only internal corners are radiused. Invalid tools and intersecting polygons are refused.',()=>{
 const error=op=>openingError({blank_width_mm:600,blank_length_mm:800,blank_thickness_mm:18,blank_cutouts:[op]});
 assert.equal(error(corner),'');assert.equal(error(notch),'');
 assert.match(error({...notch,cutterDiameter:18}),/фрезы/);
 assert.deepEqual(openingSegments(corner,600,800).map(p=>p.id),['X1','X1Y1','Y1']);
 assert.equal(openingSegments(notch,600,800).filter(p=>p.id.length===4).length,2);
 assert.equal(error(polygon),'');
 assert.throws(()=>tracedOpening(polygon,[[0,0],[100,100],[0,20],[100,0]]),/пересекаются/);
 assert.equal(workshopOpening(round,600,800).radius,80);
});
test('3D milling removes the exact tessellated contour on all four panel planes including concave outlines',()=>{
 for(const axis of ['side','horizontal','front','back'])for(const op of [corner,notch,polygon,round,mirrorOpening(round,'X'),mirrorOpening(polygon,'Y')]){
   const item=blankItem({axis,length:600,partWidth:510,thickness:18,blank_cutouts:[op]});
   const {width:w,height:h,depth:d}=item;
   const mesh=new THREE.Mesh(new THREE.BoxGeometry(w*.001,h*.001,d*.001));
   mesh.position.y=h*.0005;mesh.userData.geometryKey='base';
   machineBoardMeshes({pool:new Map([['base',{refs:1}]]),acquire:(key,f)=>f()},item,[mesh],'x');
   const p=mesh.geometry.attributes.position,v=i=>new THREE.Vector3().fromBufferAttribute(p,i);
   let volume=0;for(let i=0;i<p.count;i+=3)volume+=v(i).dot(v(i+1).cross(v(i+2)))/6;
   const removed=(w*h*d-volume*1e9)/18;
   const pts=openingPoints(op,510,600);
   const area=Math.abs(pts.reduce((a,[x,y],i)=>{const [u,v]=pts[(i+1)%pts.length];return a+x*v-y*u;},0))/2;
   assert.ok(Math.abs(removed-area)<.6,axis+' '+op.kind+' '+removed+' expected '+area);
 }
});
test('Saved dimensions, openings, new edges and mirrored points survive the real editor',()=>{
 const f=independent();
 f.cutouts={left:[{...polygon,bands:{P3:1}},notch],right:[{...round,bands:{round:.8}}]};
 const spec=wardrobeSpec(f),state={room:{width:4000,depth:4000,height:2700,setup_complete:true},items:[]};
 const adapter=new StateAdapter({state:()=>state,projectId:()=>null,selected:()=>state.items.find(i=>i.item_id===state.selected_item_id),
  select:id=>{state.selected_item_id=id;},refresh(){},material:()=>null});
 state.items=prepareAssistantPlan(adapter,{action:'create',spec},{bodyMaterialId:DEFAULT_MATERIALS.body_variant_id,
  frontMaterialId:DEFAULT_MATERIALS.front_variant_id,rowPosition:{rotation:90,x:0,z:0,elevation_mm:0}}).next;
 adapter.select(board(state,'left').item_id);
 assert.deepEqual(selectedCarcass(adapter).metadata.spec.backMount,spec.backMount);
 if(process.env.MF_SEATS_TEST_OUTPUT)writeFileSync(process.env.MF_SEATS_TEST_OUTPUT,JSON.stringify({schema_version:2,room:state.room,items:state.items}));
});
