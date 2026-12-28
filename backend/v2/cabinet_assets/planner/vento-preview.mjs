// Operating preview only. All nine supplied VENTO meshes share the same
// 6-part layout. The lower joint is estimated from the end of the arm inside
// the side case. These coordinates are never used for machining or pricing.
export const isVento=f=>/^123(?:79[3-9]|80[01])$/.test(f?.variant);
const y0=259,z0=235.5,barY=867,barZ=235.6;
const role=['fixed','fixed','bar','arm','arm','grip'];
export function ventoTransform(i,degrees){
 const a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 const y=y0*(1-c)+z0*s,z=z0*(1-c)-y0*s;
 if(role[i]==='grip')return {pitch:0,y:y+barY*(c-1)-barZ*s,z:z+barY*s+barZ*(c-1)};
 return !role[i]||role[i]==='fixed'?{pitch:0,y:0,z:0}:{pitch:a,y,z};
}
export function ventoPreviewPart(mesh,r,i){
 if(!mesh.position||!isVento(r)||!['arm','bar','grip'].includes(role[i]))return;
 mesh.userData.vento={id:r.id,index:i,y:mesh.position.y,z:mesh.position.z};
}
export function poseVento(group,states){
 for(const mesh of group.children??[]){
  const part=mesh.userData?.vento;
  if(!part)continue;
  const delta=ventoTransform(part.index,states?.get(part.id)?.current??0);
  mesh.rotation.x=delta.pitch;
  mesh.position.y=part.y+delta.y*.001;mesh.position.z=part.z+delta.z*.001;
 }
}
// Bounding boxes from the supplied model in the same local axes as the mesh.
// Telescopic width moves only the right arm, grip and end of the rail.
export function ventoPieces(f,degrees){
 const w=f.width,x=f.x,y=f.y-f.p.anchor[1],z=f.z-f.p.anchor[2];
 return [
  [[38,856,224.6],[w-38,878,246.6]],
  [[23.5,242,218.5],[56,884,252.5]],
  [[w-56,242,218.5],[w-23.5,884,252.5]],
  [[w/2-10,2.9,214.4],[w/2+11,883.6,262.2]]
 ].map(([lo,hi],i)=>{
  const t=ventoTransform(i+2,degrees);
  return {lo,hi,pitch:t.pitch,origin:[x,y+t.y,z+t.z]};
 });
}
