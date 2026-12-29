import * as THREE from './vendor/three.module.js';
import {wallPanels} from './room-plan.mjs';
import {contourWalls,wallPieces} from './room-contour.mjs';
import {roomDaylight,daylightSurface,wallShell} from './room-daylight.mjs';
import {roomSurfaceTexture} from './studio-environment.mjs';
import {finishSurface} from './room-surface-details.mjs';
import {interiorPalette,addWallInterior,interiorCeiling,marbleFloor} from './room-interiors.mjs';
import {wallCoating} from './render-rooms/catalogue.mjs';

const S=.001;
const trimHeight=65,trimDepth=8;

// Clip the footprint to the thin strip along the wall before projecting it.
// A bounding box projected onto a diagonal wall alone would remove too much.
export function skirtingSpans(edge,panels,boxes){
  const {x,z,dx,dz,nx,nz,length}=edge;
  const cuts=[];
  for(const b of boxes){
    if(b.minY>=trimHeight||b.maxY<=0)continue;
    const corners=[[b.minX,b.minZ],[b.maxX,b.minZ],[b.maxX,b.maxZ],[b.minX,b.maxZ]].map(([u,v])=>
      [(u-x)*dx+(v-z)*dz,(u-x)*nx+(v-z)*nz]);
    const hits=[];
    for(let i=0;i<4;i++){
      const [u,v]=corners[i],[s,t]=corners[(i+1)%4];
      if(v>=0&&v<=trimDepth)hits.push(u);
      for(const depth of [0,trimDepth])if((v<depth)!==(t<depth))
        hits.push(u+(s-u)*(depth-v)/(t-v));
    }
    if(hits.length)cuts.push([Math.min(...hits),Math.max(...hits)]);
  }
  cuts.sort((a,b)=>a[0]-b[0]);
  const result=[];
  for(const p of panels){
    if(p.elevation!==0)continue;
    let start=p.offset-length/2;
    const end=start+p.width;
    for(const [a,b] of cuts){
      if(a>=end||start>=end)break;
      if(b<=start)continue;
      if(a-start>.01)result.push([start,a]);
      start=Math.max(start,b);
    }
    if(end-start>.01)result.push([start,end]);
  }
  return result;
}

export function buildRoomSurfaces(r,settings,boxGeometry,anisotropy,invalidate) {
  const root=new THREE.Group(),daylight=roomDaylight(r,settings);
  const palette=settings.renderRoomId?null:interiorPalette(settings);
  const manager=new THREE.LoadingManager();
  let ready=Promise.resolve(),resolve;
  manager.onStart=()=>{ready=new Promise(done=>{resolve=done;});};
  manager.onLoad=()=>resolve?.();
  let floorTexture=null,surfaceTexture=null,plasterMap=null,clientFloor=null,ceiling=null;
  const make=(w,h,d,x,y,z,color)=>{const material=new THREE.MeshStandardMaterial({color,roughness:.82});const m=new THREE.Mesh(boxGeometry,material);m.userData.ownMaterial=true;m.scale.set(w*S,h*S,d*S);m.position.set(x*S,y*S,z*S);m.receiveShadow=true;root.add(m);return m;};
  const floor=make(r.width,20,r.depth,0,-12,0,settings.floorMaterial==='oak'?'#ffffff':settings.floorMaterial==='concrete'?'#b8b7b3':'#d9d8d1');
  const walls=[],skirts=[];
  // Only decorative room trim is shortened. Measured obstacles and furniture
  // plinths belong to the project and are kept in their original coordinates.
  const syncSkirting=boxes=>{
    for(const {surface,edge,panels,pieces} of skirts){
      const spans=skirtingSpans(edge,panels,boxes);
      while(pieces.length>spans.length){
        const m=pieces.pop();surface.remove(m);m.material.dispose();
      }
      spans.forEach(([start,end],i)=>{
        if(!pieces[i]){
          const m=make(1,trimHeight,trimDepth,0,trimHeight/2,trimDepth/2,palette?.trim||'#edece7');
          m.userData.roomSkirting=true;
          surface.add(m);pieces.push(m);
        }
        pieces[i].scale.x=(end-start)*S;
        pieces[i].position.x=(start+end)*.5*S;
      });
    }
  };
  floor.material.roughness=settings.floorMaterial==='oak'?.78:.84;daylightSurface(floor.material,daylight,'floor');
  const contour=r.measurements?.contour;
  if(contour?.closed){
    const shape=new THREE.Shape(contour.points.map(([x,z])=>new THREE.Vector2((x-r.width/2)*S,(r.depth/2-z)*S)));
    const geometry=new THREE.ShapeGeometry(shape);
    const uv=geometry.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/(r.width*S)+.5,uv.getY(i)/(r.depth*S)+.5);
    geometry.rotateX(-Math.PI/2);
    floor.geometry=geometry;floor.scale.setScalar(1);floor.position.y=-.002;
    if(palette||settings.renderRoomId||settings.ceilingFinish){
      ceiling=new THREE.Mesh(geometry.clone(),new THREE.MeshStandardMaterial({color:palette?.ceiling||'#e2e1db',side:THREE.BackSide}));
      ceiling.userData.ownMaterial=true;ceiling.position.y=r.height*S;root.add(ceiling);
    }
  }
  if(settings.floorMaterial==='marble'&&!contour?.closed){
    floor.material.color.set('#bab9b3');
    clientFloor=marbleFloor(r,daylight,anisotropy,invalidate,manager);
    root.add(clientFloor);
  }else if(settings.floorMaterial!=='oak'){
    surfaceTexture=roomSurfaceTexture(r.width*S,r.depth*S);
    floor.material.bumpMap=surfaceTexture;floor.material.bumpScale=.0012;
    floor.material.color.set(settings.floorMaterial==='concrete'?'#c7c4bd':'#ddd8cd');
  }
  if(settings.floorMaterial==='oak'){
    const texture=new THREE.TextureLoader(manager).load('/account/planner/materials/egger-h1180-st37.jpg',invalidate,undefined,()=>{if(floorTexture===texture){for(const m of [floor,clientFloor].filter(Boolean)){m.material.map=null;m.material.color.set('#bca585');m.material.needsUpdate=true;}invalidate();}});
    texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(r.width/1300,r.depth/2800);texture.anisotropy=anisotropy;floor.material.map=texture;floorTexture=texture;
    if(!contour?.closed){
    // Environment floor only: 190 x 1200 mm staggered boards, UVs in physical
    // millimetres of the existing scan. One draw call, no new decor assets.
    const positions=[],uvs=[],colors=[],width=190,length=1200;
    for(let col=0,x=-r.width/2;x<r.width/2;col++,x+=width){
      let row=0;for(let z=-r.depth/2-(col%3)*400;z<r.depth/2;row++,z+=length){
        const x0=x+.5,x1=Math.min(x+width,r.width/2)-.5,z0=Math.max(z,-r.depth/2)+.5,z1=Math.min(z+length,r.depth/2)-.5;
        const u=(col*431+row*193)%1100,v=(col*733+row*557)%1500,tint=.965+((col*7+row*3)%5)*.007;
        for(const [px,pz]of [[x0,z0],[x0,z1],[x1,z1],[x0,z0],[x1,z1],[x1,z0]]){
          positions.push(px*S,-.001,pz*S);uvs.push((px-x+u)/r.width,(pz-z+v)/r.depth);colors.push(tint,tint,tint);
        }
      }
    }
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
    const material=new THREE.MeshStandardMaterial({color:'#e2dcd1',map:texture,roughness:.80,metalness:0,vertexColors:true});
    daylightSurface(material,daylight,'floor');clientFloor=new THREE.Mesh(geometry,material);clientFloor.userData={ownMaterial:true,visualOnly:true,plankSizeMm:[width,length],scanSizeMm:[1300,2800]};clientFloor.receiveShadow=true;clientFloor.raycast=()=>{};root.add(clientFloor);
  }
    }
  if(contour){
    for(const edge of contourWalls(r)){
      const {x,z,dx,dz,wall,length}=edge;
      const panels=wallPieces(edge,wall?wallPanels(r,wall):[],r);
      const finish=wall?wallCoating(settings,wall):null;
      const material=new THREE.MeshStandardMaterial({color:finish?.color||settings.wallColor,roughness:.88});
      daylightSurface(material,daylight,'wall');
      const surface=new THREE.Mesh(wallShell(length,panels),material);
      surface.rotation.y=-Math.atan2(dz,dx);
      surface.position.set(x*S,0,z*S);
      surface.userData={wall,ownMaterial:true,plane:{nx:-dz,nz:dx,x:x*S,z:z*S}};
      surface.receiveShadow=true;root.add(surface);walls.push(surface);
      skirts.push({surface,panels,edge:{x,z,dx,dz,length,nx:-dz,nz:dx},pieces:[]});
    }
  }else for(const wall of ['a','b','c','d']){
    const horizontal=['a','c'].includes(wall),axis=horizontal?'z':'x',sign=['a','d'].includes(wall)?-1:1;
    const length=horizontal?r.width:r.depth,edge=sign*(horizontal?r.depth:r.width)/2;
    const coating=wallCoating(settings,wall);
    const panels=wallPanels(r,wall),material=new THREE.MeshStandardMaterial({color:coating?.color||settings.wallColor,roughness:coating?.surface==='plaster'?.96:.86,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:4});
    if(coating?.surface==='plaster'){
      plasterMap??=roomSurfaceTexture(1,1);
      plasterMap.anisotropy=anisotropy;
      material.bumpMap=plasterMap;
      material.bumpScale=.0013;
    }
    daylightSurface(material,daylight,'wall');
    const surface=new THREE.Mesh(wallShell(length,panels),material);
    surface.rotation.y={a:0,b:-Math.PI/2,c:Math.PI,d:Math.PI/2}[wall];
    surface.scale.x=['c','d'].includes(wall)?-1:1;surface.position[axis]=edge*S;
    surface.userData={wall,axis,sign,ownMaterial:true};surface.receiveShadow=true;root.add(surface);walls.push(surface);
    if(palette&&!coating)addWallInterior(surface,{style:settings.environmentPreset,wall,length,height:r.height,panels,
      openings:(r.features||[]).filter(f=>f.wall===wall&&['window','door'].includes(f.kind))},palette,daylight,anisotropy,invalidate,manager);
    const basis=horizontal?{x:0,z:edge,dx:1,dz:0,nx:0,nz:-sign}:{x:edge,z:0,dx:0,dz:1,nx:-sign,nz:0};
    skirts.push({surface,panels,edge:{...basis,length},pieces:[]});
  }
  if(!ceiling&&(palette||settings.renderRoomId||settings.ceilingFinish)){ceiling=interiorCeiling(r,palette?.ceiling||'#e2e1db');root.add(ceiling);}
  finishSurface(ceiling,settings.ceilingFinish,r.width,r.depth,invalidate,manager);
  if(settings.floorTint)for(const m of [floor,clientFloor].filter(Boolean))m.material.color.multiply(new THREE.Color(settings.floorTint));
  syncSkirting([]);
  return {root,walls,syncSkirting,roomFloorBase:floor,clientFloor,ceiling,floorTexture,palette,ready,
    disposeMaps(){for(const texture of [floorTexture,surfaceTexture,plasterMap])texture?.dispose();}};
}

export function wallVisible(wall,room,eye){
  const p=wall.userData.plane;
  if(p)return (eye.x-p.x)*p.nx+(eye.z-p.z)*p.nz>.02;
  const {axis,sign}=wall.userData;
  return eye[axis]*sign<(axis==='x'?room.width:room.depth)*S/2-.02;
}
