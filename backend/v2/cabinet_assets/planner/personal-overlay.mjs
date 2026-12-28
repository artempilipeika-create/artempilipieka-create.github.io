import * as THREE from './vendor/three.module.js';
import {WardrobeMotion} from './wardrobe-motion.mjs';
import {trialBox} from './personal-trial.mjs';
import {fittingSweep} from './swing-view.mjs';
import {slidingNotice} from './coupe-travel.mjs';
import {rodDatum} from './wardrobe-rods.mjs';

// Temporary, non-pickable outlines in the questionnaire's own preview scene.
// They never enter its cabinet group, the project, renderer exports or parts.
export function privateOverlay(ui,bay,container){
 const preview=ui.livePreview,owner=ui.app.bridge.userId(),built=ui.previewBuilt;
 let layer,angle=ui.checkDoorAngle??90;
 const active=()=>container.isConnected&&container.open&&ui.app.bridge.userId()===owner&&ui.previewBuilt===built;
 function dispose(){
  if(!layer)return;
  layer.group.removeFromParent();
  layer.unit.dispose();layer.edges.dispose();
  for(const mat of layer.materials)mat.dispose();
  if(preview.privateOverlay===layer)preview.privateOverlay=null;
  layer=null;preview.invalidate();
 }
 function create(){
  preview.privateOverlay?.dispose();
  const group=new THREE.Group(),unit=new THREE.BoxGeometry(1,1,1),edges=new THREE.EdgesGeometry(unit);
  group.userData.visualOnly=true;
  const materials=[0x287a61,0x166ab1,0xc34012].flatMap(color=>[
   new THREE.MeshBasicMaterial({color,transparent:true,opacity:.21,depthWrite:false}),
   new THREE.LineBasicMaterial({color,transparent:true,opacity:.9,depthWrite:false,depthTest:false})]);
  preview.scene.add(group);
  layer=preview.privateOverlay={group,unit,edges,materials,active,dispose};
 }
 function paint(boxes,selected,distance=0,problem=false){
  if(!active()||!preview?.scene||!boxes.length){dispose();return;}
  const top=preview.adapter.items.find(x=>x.item_id.endsWith(':top'));
  if(!top)return;
  if(!layer)create();
  const origin=rodDatum(top,{fitting:true}),base=top.elevation_mm-origin.y;
  const {group,unit,edges,materials}=layer;
  while(group.children.length>boxes.length)group.remove(group.children.at(-1));
  for(const [i,b] of boxes.entries()){
   const [lo,hi]=trialBox(bay,b);
   let g=group.children[i];
   if(!g){
    g=new THREE.Group();
    g.add(new THREE.Mesh(unit,materials[0]),new THREE.LineSegments(edges,materials[1]));
    for(const piece of g.children){piece.userData.visualOnly=true;piece.raycast=()=>{};}
    g.children[1].renderOrder=97;group.add(g);
   }
   const index=i===selected?(problem?4:2):0;
   g.children[0].material=materials[index];g.children[1].material=materials[index+1];
   g.scale.set((hi[0]-lo[0])*.001,(hi[1]-lo[1])*.001,(hi[2]-lo[2])*.001);
   g.position.set((top.x-origin.x+(lo[0]+hi[0])/2)*.001,(base+(lo[1]+hi[1])/2)*.001,
    (top.z-origin.z+(lo[2]+hi[2])/2+(i===selected?distance:0))*.001);
  }
  preview.invalidate();
 }
 function test(box,stroke){
  if(!active())throw Error('Откройте примерку заново.');
  const pass=fittingSweep(ui,angle);
  const result=pass.session.trialStroke(trialBox(bay,box),stroke);
  if(layer){
   const id=preview.adapter.items[0].assistant_carcass.group_id;
   const pose=new WardrobeMotion();pose.show(id);pose.defaultDegrees=0;pose.door=1;
   for(const [key,degrees] of pass.angles)pose.angles.set(id+key.slice(key.indexOf(':')),degrees);
   if(result.coupeTarget){
    pose.coupeTarget=result.coupeTarget;pose.coupePose=result.coupeTarget.shift;
    pose.coupeBlocked=result.coupeTarget.contacts.map(c=>c.i);
   }
   layer.pose=pose;
  }
  return {...result,label:pass.label+slidingNotice(result.coupeTarget)};
 }
 function reset(){if(layer){layer.pose=null;preview.invalidate();}}
 return {dispose,paint,test,reset,coupe:!!built?.spec?.coupeMS161,get angle(){return angle;},set angle(value){angle=value;}};
}
