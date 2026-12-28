import test from 'node:test';
import assert from 'node:assert/strict';
import {blankItem} from '../../backend/v2/cabinet_assets/planner/blanks-model.mjs';
import {blankNativeItem} from '../../backend/v2/cabinet_assets/planner/blanks-native.mjs';
import {bounds,openingError} from '../../backend/v2/cabinet_assets/planner/panel-openings.mjs';
import {machineBoardMeshes} from '../../backend/v2/cabinet_assets/planner/panel-machining-mesh.mjs';
import {buildCarcass} from '../../backend/v2/cabinet_assets/planner/carcass-model.mjs';
import {wardrobeSpec} from '../../backend/v2/cabinet_assets/planner/wardrobe-questionnaire.mjs';
import {blankWorkshop} from '../../backend/v2/workshop_panel_geometry.mjs';
import {throughControls} from '../../backend/v2/cabinet_assets/planner/panel-openings-ui.mjs';
import * as THREE from '../../backend/v2/cabinet_assets/planner/vendor/three.module.js';

const cut={kind:'rect',w:90,h:60,x:50,y:80,fromX:true,fromY:false};
const panel=op=>blankItem({axis:'side',item_id:'unit:left',length:600,partWidth:510,thickness:18,blank_cutouts:[op]});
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
  const ui={fields:{machining:{left:[groove]}},select(){},changed(){}};
  const root=new Node('div');
  throughControls(ui,root,part,[part]);const details=root.children[0];
  details.open=true;details.ontoggle();
  const find=text=>[...root.all()].find(node=>node.textContent===text);
  find('Добавить вырез').onclick();
  assert.equal(ui.fields.cutouts.left.length,1);
  root.replaceChildren();throughControls(ui,root,part,[part]);
  find('Удалить').onclick();
  assert.deepEqual(ui.fields,{machining:{left:[groove]}});
 }finally{if(original===undefined)delete globalThis.document;else globalThis.document=original;}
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
