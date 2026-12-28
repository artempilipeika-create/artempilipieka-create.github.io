import test from 'node:test';
import assert from 'node:assert/strict';
import {blankItem} from '../../backend/v2/cabinet_assets/planner/blanks-model.mjs';
import {blankNativeItem} from '../../backend/v2/cabinet_assets/planner/blanks-native.mjs';
import {bounds,mirrorOpening,nearestOpeningSegment,openingError,openingSegments,workshopOpening} from '../../backend/v2/cabinet_assets/planner/panel-openings.mjs';
import {machineBoardMeshes} from '../../backend/v2/cabinet_assets/planner/panel-machining-mesh.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {blankWorkshop} from '../../backend/v2/workshop_panel_geometry.mjs';
import {throughControls} from '../../backend/v2/cabinet_assets/planner/panel-openings-ui.mjs';
import * as THREE from '../../backend/v2/cabinet_assets/planner/vendor/three.module.js';

const cut={kind:'rect',w:90,h:60,x:50,y:80,fromX:true,fromY:false};
const panel=op=>blankItem({axis:'side',item_id:'unit:left',length:600,partWidth:510,thickness:18,blank_cutouts:[op]});
test('Fillets are tangent on internal corners, stay on the same vertex after mirroring and retain edging',()=>{
 const op={...cut,kind:'polygon',r:6,cutterDiameter:12,bands:{A1:.8,P1:1},
  vertices:[[0,0],[90,0],[90,30],[50,30],[50,60],[0,60]]};
 const part=panel(op);
 assert.equal(openingError(part),'');
 const segments=openingSegments(op,510,600);
 assert.equal(segments.length,11);
 assert(!segments.some(s=>s.id==='A4'));
 assert.deepEqual(segments.find(s=>s.id==='P1').points,[[454,80],[376,80]]);
 const mirror=mirrorOpening(op,'X');
 assert.deepEqual(openingSegments(mirror,510,600).find(s=>s.id==='P1').points,[[56,80],[134,80]]);
 const shape=workshopOpening(op,510,600);
 assert.equal(shape.radius,6);assert.equal(shape.bands.length,2);
 assert.match(shape.title,/Ø12/);assert(shape.outline.length>30);
 for(const change of [{r:16},{cutterDiameter:13},{bands:{A4:1}},{r:0}]){
  assert(openingError({...part,blank_cutouts:[{...op,...change}]}));
 }
 const triangle={...op,vertices:[[0,0],[90,0],[0,60]]};
 assert.equal(openingError({...part,blank_cutouts:[triangle]}),'');
 assert(openingSegments(triangle,510,600).find(s=>s.id==='P1').points[1][0]>376);
});
test('cutout editor opens independently, applies and removes a cut without changing a previous groove',()=>{
 class Node{
  constructor(tag){this.tag=tag;this.children=[];}
  get childElementCount(){return this.children.length;}
  append(...nodes){this.children.push(...nodes);}
  prepend(node){this.children.unshift(node);}
  replaceChildren(...nodes){this.children=nodes;}
  setAttribute(name,value){this[name]=value;}
  getContext(){return new Proxy({},{get:()=>()=>{}});}
  *all(){yield this;for(const child of this.children)yield* child.all();}
 }
 const original=globalThis.document;
 try{
  globalThis.document={createElement:tag=>new Node(tag)};
  const item=panel(cut);delete item.blank_cutouts;
  const part={item,key:'left',label:'Стойка'};
  const groove={kind:'groove',edge:'x0',face:0,width:4,depth:5,offset:18};
  item.blank_machining=[groove];
  let focused;
  const options=new Map();
  const ui={fields:{machining:{left:[groove]}},select(parent,label,choices,value,change){
   options.set(label,change);
   return {focus(){focused=label;this.onfocus?.();}};
  },changed(){}};
  const root=new Node('div');
  throughControls(ui,root,part,[part]);const details=root.children[0];
  details.open=true;details.ontoggle();
  const find=text=>[...root.all()].find(node=>node.textContent===text);
  const canvas=[...root.all()].find(n=>n.tag==='canvas');
  canvas.getBoundingClientRect=()=>({left:0,top:0,width:600,height:374});
  canvas.setPointerCapture=()=>{};
  const click={clientX:226.56,clientY:257.56,pointerId:1,preventDefault(){}};
  canvas.onpointerdown(click);canvas.onpointerup(click);
  assert.equal(focused,'Кромка · X0 · задний');
  options.get(focused)('0.8');
  options.get('Кромка · Y1 · верхний')('0');
  find('Добавить вырез').onclick();
  assert.equal(ui.fields.cutouts.left.length,1);
  assert.deepEqual(ui.fields.cutouts.left[0].bands,{X0:.8,Y1:0});
  root.replaceChildren();throughControls(ui,root,part,[part]);
  const reopen=[...root.all()].find(n=>n.tag==='canvas');
  reopen.getBoundingClientRect=canvas.getBoundingClientRect;reopen.setPointerCapture=()=>{};
  reopen.onpointerdown(click);reopen.onpointerup(click);
  assert.ok(find('Сохранить вырез'));
  options.get('Кромка · X0 · задний')('2');
  find('Отмена').onclick();
  assert.equal(ui.fields.cutouts.left[0].bands.X0,.8);
  find('Удалить').onclick();
  assert.deepEqual(ui.fields,{machining:{left:[groove]}});
 }finally{if(original===undefined)delete globalThis.document;else globalThis.document=original;}
});

test('only new contour segments accept tape, including rounded corners and continuous curves',()=>{
 const shape=op=>openingSegments(op,510,600).map(s=>s.id).sort();
 const round={...cut,r:10,bands:{X0:.4,X0Y1:2,Y0:0}};
 assert.deepEqual(shape(round),['X0','X0Y0','X0Y1','X1','X1Y0','X1Y1','Y0','Y1']);
 const segments=openingSegments(round,510,600);
 assert.equal(nearestOpeningSegment(segments,373,137,3),'X0Y1');
 assert.equal(nearestOpeningSegment(segments,400,110,3),null);
 assert.deepEqual(mirrorOpening(round,'X').bands,{X1:.4,X1Y1:2,Y0:0});
 assert.deepEqual(mirrorOpening(mirrorOpening(round,'Y'),'Y'),round);
 assert.deepEqual(shape({...cut,kind:'notch',x:0}),['X0','Y0','Y1']);
 assert.deepEqual(shape({...cut,kind:'corner',x:0,y:0}),['X0','Y1']);
 assert.deepEqual(shape({...cut,kind:'oval'}),['loop']);
 assert.deepEqual(shape({...cut,r:30}),['X0Y0','X0Y1','X1Y0','X1Y1','Y0','Y1']);
 assert.deepEqual(workshopOpening(round,510,600).bands.map(s=>s.id),['Y0','X0Y1','X0']);
 for(const bands of [{X0:1.2},{X0:'0.4'},{loop:2},{X0Y1:1},{X0:true},{}])
  assert.match(openingError(panel({...cut,bands})),/кромку/);
 assert.match(openingError(panel({...cut,kind:'notch',x:0,bands:{X1:1}})),/кромку/);
 assert.equal(openingError(panel(round)),'');
 const fields={width:600,height:2200,depth:510,thickness:18,sections:1,sectionShelves:[1],back:true,cutouts:{left:[round]}};
 const spec=JSON.parse(JSON.stringify(wardrobeSpec(fields)));
 const built=buildCarcass(spec,{idPrefix:'unit'}),item=built.parts.find(p=>p.key==='left').item;
 assert.deepEqual(item.blank_cutouts,[round]);
 assert.throws(()=>blankNativeItem(item,{name:'ЛДСП',thickness:18},built.items),/БАЗИС/);
});
test('cutouts coexist with grooves, stay relative to the selected edge and are blocked in unverified BAZIS exports',()=>{
 const groove={kind:'groove',edge:'x0',face:0,width:4,depth:5,offset:18};
 const fields={width:600,height:2200,depth:510,thickness:18,sections:1,sectionShelves:[1],back:true,
      machining:{left:[groove]},cutouts:{left:[cut]}};
 for(const depth of [510,650]){
  const spec=JSON.parse(JSON.stringify(wardrobeSpec({...fields,depth})));
  const built=buildCarcass(spec,{idPrefix:'unit'});
  const item=built.parts.find(p=>p.key==='left').item;
  assert.deepEqual(item.blank_cutouts,[cut]);
  assert.deepEqual(item.blank_machining,[groove]);
  assert.equal(bounds(cut,item.blank_width_mm,item.blank_length_mm)[2],item.blank_width_mm-50);
  assert.deepEqual(blankWorkshop(item,built.items).through[0].bounds,bounds(cut,item.blank_width_mm,item.blank_length_mm));
  assert.throws(()=>blankNativeItem(item,{name:'ЛДСП',thickness:18},built.items),/БАЗИС/);
 }
 assert.throws(()=>wardrobeSpec({...fields,cutouts:{left:[{...cut,w:700}]}}),/выреза/);
});

test('rejects invalid anchors, overlaps, circle diameters and stock overruns',()=>{
 assert.match(openingError(panel({...cut,x:0})),/отступы/);
 assert.match(openingError(panel({...cut,kind:'circle'})),/габариты/);
 assert.match(openingError(panel({...cut,w:480})),/габариты/);
 assert.match(openingError({...panel(cut),blank_cutouts:[cut,cut]}),/пересекаются/);
});

test('through cuts remove the intended volume from each mounted plane',()=>{
 for(const axis of ['side','horizontal','front','back']){
  for(const [op,area] of [[cut,5400],[{...cut,kind:'notch',x:0},5400],
      [{...cut,kind:'polygon',r:6,cutterDiameter:12,vertices:[[0,0],[90,0],[90,30],[50,30],[50,60],[0,60]]},4200-5*(1-Math.PI/4)*36],
      [{...cut,kind:'corner',x:0,y:0},5400],[{...cut,kind:'circle',w:60},900*Math.PI],
      [{...cut,kind:'oval'},1350*Math.PI],[{...cut,r:10},5400-(4-Math.PI)*100]]){
   const item=blankItem({axis,length:600,partWidth:510,thickness:18,blank_cutouts:[op]});
   const {width:w,height:h,depth:d}=item;
   const mesh=new THREE.Mesh(new THREE.BoxGeometry(w*.001,h*.001,d*.001));
   mesh.position.y=h*.0005;mesh.userData.geometryKey='base';
   machineBoardMeshes({pool:new Map([['base',{refs:1}]]),acquire:(key,f)=>f()},item,[mesh],'x');
   const p=mesh.geometry.attributes.position,v=i=>new THREE.Vector3().fromBufferAttribute(p,i);
   let volume=0;for(let i=0;i<p.count;i+=3)volume+=v(i).dot(v(i+1).cross(v(i+2)))/6;
   const removed=(w*h*d-volume*1e9)/18;
   assert.ok(Math.abs(removed-area)<Math.max(.5,area*.0031),axis+' '+op.kind+' '+removed);
  }
 }
});
