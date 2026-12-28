import * as THREE from './vendor/three.module.js';
import {fittingCatalogue,slidesStraight} from './wardrobe-fittings.mjs';

export const straightModel=f=>Boolean(fittingCatalogue[f?.variant]&&slidesStraight(fittingCatalogue[f.variant]));
export const strokeName=f=>'AKS '+fittingCatalogue[f.variant].article;
const format=mm=>Number(mm.toFixed(1)).toLocaleString('ru-RU');
export function strokeMessage(result){
 const {fit,stroke,travel,contact}=result;
 return strokeName(fit)+' · ход '+format(travel)+' из '+stroke+' мм'+
  (contact?' · мешает '+contact.obstacle+' · остаток '+format(stroke-travel)+' мм':'');
}

// Only show the moving envelope. Factory meshes contain fixed rails and
// moving members without separate kinematic metadata. No geometry is saved.
export function posePullouts(group,states,roof){
 const old=new Map((group.children??[]).filter(p=>p.userData?.pulloutEnvelope).map(p=>[p.userData.pulloutEnvelope,p]));
 for(const [id,state] of states??[]){
  if(!state.current)continue;
  const [a,b]=state.box;
  let outline=old.get(id);
  if(!outline){
   const box=new THREE.BoxGeometry(1,1,1),edges=new THREE.EdgesGeometry(box);box.dispose();
   outline=new THREE.LineSegments(edges,new THREE.LineBasicMaterial({color:0x168fd1,depthTest:false,transparent:true,opacity:.88}));
   outline.userData={pulloutEnvelope:id,visualOnly:true};
   outline.raycast=()=>{};outline.renderOrder=90;group.add(outline);
  }
  outline.scale.set((b[0]-a[0])*.001,(b[1]-a[1])*.001,(b[2]-a[2])*.001);
  outline.position.set((b[0]+a[0])*.0005,((b[1]+a[1])/2-roof)*.001,((b[2]+a[2])/2+state.current)*.001);
  old.delete(id);
 }
 for(const outline of old.values()){
  group.remove(outline);outline.geometry.dispose();outline.material.dispose();
 }
}
