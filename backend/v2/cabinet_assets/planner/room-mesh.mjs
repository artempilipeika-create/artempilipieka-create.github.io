import * as THREE from './vendor/three.module.js';
import {FEATURES,featureBox,featureWall,socketCount,socketSurface,ROOM_APPLIANCES,roomDoorPose} from './room-plan.mjs';
import {fridgeKind} from './refrigerators.mjs';
import {SocketAssets,socketRotation,socketLayout} from './socket-asset.mjs';
import {finishSettings} from './room-state.mjs';
import {finishSurface} from './room-surface-details.mjs';
import {wallCoating} from './render-rooms/catalogue.mjs';
import {allSegments,surfaceOffset,normals} from './wall-finishes.mjs';
import {equipmentFallback,attachRoomEquipment,windowEquipment} from './room-equipment-mesh.mjs';
import {nicheEnvelope,nicheOutline,nicheWallPoint} from './room-niche.mjs';
const S=.001;
export function measuredFeatures(scene){
  const r=scene.adapter.room,entries=[],settings=finishSettings(scene.adapter.state?.displaySettings);
  const box=(parent,w,h,d,x,y,z,color)=>{const material=new THREE.MeshStandardMaterial({color,roughness:.8}),m=new THREE.Mesh(scene.factory.geometry,material);m.scale.set(w*S,h*S,d*S);m.position.set(x*S,y*S,z*S);m.userData.ownMaterial=true;parent.add(m);return m;};
  const badge=(parent,text,color,x,y,z)=>{
    const c=document.createElement('canvas');c.width=64;c.height=64;const ctx=c.getContext('2d');ctx.fillStyle='#fcfcf6';ctx.beginPath();ctx.arc(32,32,28,0,Math.PI*2);ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=5;ctx.stroke();ctx.fillStyle='#263b30';ctx.font='bold 29px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,32,33);
    const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;const material=new THREE.SpriteMaterial({map,depthTest:false});const s=new THREE.Sprite(material);s.userData={ownMaterial:true,ownMap:true};s.position.set(x*S,y*S,z*S);s.scale.set(.15,.15,1);s.renderOrder=9;parent.add(s);return s;
  };
  for(const [i,f]of (r.features||[]).entries()){
    const color=FEATURES[f.kind][1],group=new THREE.Group(),plan=new THREE.Group();scene.roomRoot.add(group,plan);
    group.userData={roomFeatureId:f.id,kind:f.kind,hostWall:socketSurface(f,r)?.host.wall};plan.userData={roomFeatureId:f.id,plan:true};
    const wall=featureWall(f,r),horizontal=['a','c'].includes(wall),axis=horizontal?'z':'x',sign=['a','d'].includes(wall)?-1:1;
    const b=featureBox(f.kind==='window'?{...f,projection:0}:f,r,['shaft','column','window'].includes(f.kind)||fridgeKind(f.kind)?0:8),extras=[];group.position.set(b.x*S,b.y*S,b.z*S);group.rotation.y=horizontal?0:Math.PI/2;
    if(f.kind==='window'){
      group.position.copy(new THREE.Vector3(b.x*S,b.y*S,b.z*S));group.rotation.y=socketRotation(f.wall);group.add(windowEquipment(f,scene.factory.geometry,scene.roomPalette));
    }else if(f.kind==='door'){
      // Keep the measured doorway clear. Its casing sits outside the opening.
      const trim=30;
      group.rotation.y=socketRotation(f.wall);
      const leaf=roomDoorPose(f,r);
      if(leaf){
        const a=group.rotation.y,dx=leaf.x-b.x,dz=leaf.z-b.z;
        const slab=box(group,leaf.width,leaf.height,leaf.thickness,dx*Math.cos(a)-dz*Math.sin(a),0,dx*Math.sin(a)+dz*Math.cos(a),'#be9c78');
        slab.rotation.y=leaf.yaw-a;slab.castShadow=true;
        finishSurface(slab,settings.doorFinish,leaf.width,leaf.height,()=>scene.invalidate?.());
        box(plan,leaf.width,8,leaf.thickness,leaf.x,12,leaf.z,color).rotation.y=leaf.yaw;
      }
      for(const x of [-(f.width+trim)/2,(f.width+trim)/2])box(group,trim,f.height,14,x,0,1,'#dfded7');
      box(group,f.width+2*trim,trim,14,0,(f.height+trim)/2,1,'#dfded7');
    }else if(ROOM_APPLIANCES.includes(f.kind)){
      const fallback=equipmentFallback(f.kind,scene.factory.geometry);fallback.scale.set(f.width*S,f.height*S,Math.max(1,f.projection)*S);group.add(fallback);attachRoomEquipment(scene,group,f,fallback);
    }else if(f.kind==='pipe'){
      const pipe=new THREE.Mesh(new THREE.CylinderGeometry(.5,.5,1,32),new THREE.MeshStandardMaterial({color,roughness:.5}));
      pipe.scale.set(f.width*S,f.height*S,f.projection*S);pipe.castShadow=true;
      pipe.userData={ownGeometry:true,ownMaterial:true};group.add(pipe);
    }else if(f.kind==='curtain'){
      const n=Math.max(2,Math.round(f.width/56)),pitch=f.width/n;
      for(let j=0;j<n;j++)box(group,pitch,f.height,f.projection*.75,pitch*(j+.5)-f.width/2,0,(j%2?1:-1)*.125*f.projection,color);
    }else if(f.kind==='ventilation'&&f.width===f.height){
      const bore=new THREE.Mesh(new THREE.CylinderGeometry(f.width*S/2,f.width*S/2,.01,48),new THREE.MeshStandardMaterial({color:'#34423f'}));
      bore.rotation.x=Math.PI/2;bore.userData={ownMaterial:true,ownGeometry:true};group.add(bore);
    }else if(f.kind==='shaft'||f.kind==='column'){
      const solid=box(group,f.width,f.height,f.projection,0,0,0,wallCoating(settings,wall)?.color||settings.wallColor);solid.castShadow=true;solid.receiveShadow=true;solid.material.roughness=.92;
      if(f.elevation===0){const depth=f.projection,trimHeight=Math.min(65,f.height),y=-f.height/2+trimHeight/2;
        box(group,f.width,trimHeight,9,0,y,-sign*(depth/2+4),'#edece7');
        for(const x of[-f.width/2-4,f.width/2+4])box(group,9,trimHeight,depth,x,y,0,'#edece7');}
    }else if(f.kind==='socket'){
      const n=normals[wall],projection=Math.max(8,f.projection),point={x:b.x-n.x*projection/2,z:b.z-n.z*projection/2};
      const cover=surfaceOffset(allSegments(scene.adapter.state),point,n,f.width,f.elevation,f.height);
      group.position.x+=n.x*cover*S;group.position.z+=n.z*cover*S;
      group.rotation.y=socketRotation(wall);
      if(socketCount(f)>1){const depth=Math.max(8,f.projection);box(group,f.width,f.height,Math.min(4,depth),0,0,-depth/2+Math.min(4,depth)/2,'#f1f0e9');}
      const fallback=new THREE.Group();group.add(fallback);
      for(const slot of socketLayout(f)){
        box(fallback,slot.width,slot.height,Math.max(8,f.projection),slot.x,0,0,'#f1f0e9');
        for(const x of[-slot.width*.18,slot.width*.18])box(fallback,Math.min(10,slot.width/10),Math.min(10,slot.height/10),1,slot.x+x,0,Math.max(8,f.projection)/2+.5,'#576559');
      }
      const root=scene.roomRoot;
      scene.socketAssets??=new SocketAssets(()=>{scene.renderer.shadowMap.needsUpdate=true;scene.invalidate();});
      scene.socketAssets.attach(group,fallback,f,()=>!scene.dead&&scene.roomRoot===root&&group.parent===root);
    }else{
      box(group,f.width,f.height,Math.max(8,f.projection),0,0,0,color);
      if(f.kind==='radiator')for(let x=-f.width/2+25;x<f.width/2;x+=60)box(group,8,f.height*.85,Math.max(10,f.projection+2),x,0,0,'#f0e8df');
    }
    const marker=badge(group,String(i+1),color,0,f.height/2+95,0);
    const p=featureBox(f,r,['shaft','column'].includes(f.kind)?0:70);box(plan,p.w,7,p.d,p.x,6,p.z,color);badge(plan,String(i+1),color,p.x,80,p.z);
    entries.push({group,plan,axis,sign,extras,marker});
  }
  for(const row of r.measurements?.walls||[]){
    if(!row.niche&&row.levels.length<2)continue;
    const {wall,niche:n}=row,horizontal=wall==='a'||wall==='c',axis=horizontal?'z':'x',sign=['a','d'].includes(wall)?-1:1;
    const group=new THREE.Group(),marker=new THREE.Group(),plan=new THREE.Group();
    group.add(marker);scene.roomRoot.add(group,plan);
    // The survey follows the same cutaway and presentation visibility as
    // measurement badges. It never changes the collision mesh or a saved part.
    const draw=(pairs,color,depth=7)=>{
      const cross=sign*((horizontal?r.depth:r.width)/2-depth),span=horizontal?r.width:r.depth;
      const points=pairs.map(([u,h])=>new THREE.Vector3(horizontal?u-span/2:cross,h,horizontal?cross:u-span/2).multiplyScalar(S));
      const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color}));
      line.userData={ownGeometry:true,ownMaterial:true};marker.add(line);
    };
    if(n){
      const e=nicheEnvelope(n),point=([x,y])=>[nicheWallPoint(n,wall,x),y];
      draw(nicheOutline(n).map(point),'#af6625');
      draw([[e.left,e.bottom],[e.left,e.top],[e.right,e.top],[e.right,e.bottom],[e.left,e.bottom]].map(point),'#297150',Math.max(9,e.rear));
    }
    if(row.levels.length>=2){
      const byOffset=row.levels.slice().sort((a,b)=>a.offset_mm-b.offset_mm);
      draw(byOffset.map(p=>[p.offset_mm,p.floor_delta_mm]),'#206e92');
      draw(byOffset.map(p=>[p.offset_mm,r.height+p.ceiling_delta_mm]),'#206e92');
    }
    entries.push({group,plan,axis,sign,extras:[],marker});
  }
  return entries;
}
