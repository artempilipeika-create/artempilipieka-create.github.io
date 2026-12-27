import * as THREE from './vendor/three.module.js';
import {MeshFactory} from './module-mesh.mjs?v=20261211-unified-upper';
import {localPoint,worldPoint} from './blank-bindings.mjs';
import {furniture,idOf} from './furniture-placement.mjs';

const vec=(x,y,z)=>new THREE.Vector3(x*.001,y*.001,z*.001);
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
const mm=v=>Number(v.toFixed(2)).toLocaleString('ru-RU',{useGrouping:false});
const stroke=(c,a,b,color,width=1)=>{
 c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();
};
function badge(c,x,y,label,color='#205840',fill='#f9fff9'){
 c.font='600 12px Arial';const w=c.measureText(label).width+14;
 x=clamp(x,w/2+2,c.canvas.clientWidth-w/2-2);y=clamp(y,13,c.canvas.clientHeight-13);
 c.fillStyle=fill;c.strokeStyle=color+'77';c.lineWidth=1;c.beginPath();c.roundRect(x-w/2,y-11,w,22,5);c.fill();c.stroke();
 c.fillStyle=color;c.fillText(label,x,y+.5);
}
export class PlacementView{
 constructor(ui){
  this.ui=ui;this.canvas=ui.canvas;this.app=ui.app;this.entries=new Map();this.reset();
  this.resize=new ResizeObserver(()=>this.invalidate());this.resize.observe(this.canvas);
  const c=this.canvas;
  const point=e=>{const b=c.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]};
  c.onwheel=e=>{e.preventDefault();this.zoom=clamp(this.zoom*Math.exp(-Math.sign(e.deltaY)*.14),.65,5);this.invalidate()};
  c.ondblclick=()=>{this.reset();this.invalidate()};
  c.onpointerdown=e=>{
   if(e.button!==0||this.drag)return;
   const [x,y]=point(e),id=this.hit(x,y);c.setPointerCapture(e.pointerId);
   this.drag={id,x,y,yaw:this.yaw,pitch:this.pitch,px:this.px,py:this.py,ptr:e.pointerId};
  };
  c.onpointermove=e=>{
   const d=this.drag;if(!d||d.ptr!==e.pointerId)return;
   const [x,y]=point(e),dx=x-d.x,dy=y-d.y;
   if(!d.moved&&Math.hypot(dx,dy)<5)return;
   d.moved=true;
   if(ui.view==='3d'){
    this.yaw=d.yaw-dx*.009;this.pitch=clamp(d.pitch+dy*.008,-.25,1.35);
   }else if(ui.view==='top'&&d.id&&ui.stage==='select'){
    d.move=worldPoint({x:Math.round(dx/this.scale),z:Math.round(dy/this.scale)},this.rot);
    ui.dragPreview(d.id,d.move,e.altKey);
   }else{this.px=d.px+dx;this.py=d.py+dy;}
   this.invalidate();
  };
  c.onpointerup=e=>{
   const d=this.drag;if(!d||d.ptr!==e.pointerId)return;this.drag=null;
   if(d.move)ui.dragEnd(d.id);else if(!d.moved&&d.id)ui.select(d.id,e.ctrlKey||e.shiftKey||e.metaKey);
   this.invalidate();
  };
  c.onpointercancel=()=>{this.drag=null;ui.ghost=null;ui.render()};
 }
 reset(){this.zoom=1;this.yaw=.24;this.pitch=.14;this.px=0;this.py=0;this.lock=null}
 invalidate(){
  if(!this.frame&&this.ui.dialog.open)this.frame=requestAnimationFrame(()=>{
   this.frame=0;try{this.render()}catch(e){this.ui.notice(e.message,true);}
  });
 }
 init(){
  const owner=this.app.scene,app=this.app;
  if(this.owner===owner&&this.factory)return;
  this.release();this.owner=owner;
  this.scene=new THREE.Scene();this.scene.background=new THREE.Color('#e5e4dd');
  this.scene.environment=owner.scene.environment;this.scene.environmentIntensity=.78;
  this.scene.add(new THREE.HemisphereLight('#fffaf0','#c8c0b7',1.18));
  const sun=new THREE.DirectionalLight('#fff6ef',1.67);sun.position.set(-3,4,4);this.scene.add(sun);
  const rim=new THREE.DirectionalLight('#e7f2ff',.6);rim.position.set(3,2,2);this.scene.add(rim);
  this.adapter={room:app.adapter.room,items:[],get state(){return app.adapter.state;},template:()=>null,material:id=>app.adapter.material(id)};
  this.plankTint=new THREE.MeshStandardMaterial({color:'#1d775b',roughness:.78});
  this.postTint=new THREE.MeshStandardMaterial({color:'#d2a263',roughness:.8});
  this.profileLine=new THREE.LineBasicMaterial({color:'#65380d'});
  this.factory=new MeshFactory(this.adapter,()=>this.invalidate());
  this.factory.onGeometryReady=()=>this.invalidate();
  this.target=new THREE.WebGLRenderTarget(1,1,{depthBuffer:true,samples:Math.min(2,owner.renderer.capabilities.maxSamples)});
  this.target.texture.colorSpace=THREE.SRGBColorSpace;
  this.floor=new THREE.Mesh(new THREE.PlaneGeometry(40,18),new THREE.MeshStandardMaterial({color:'#c7b9a6',roughness:1}));
  this.floor.rotation.x=-Math.PI/2;this.floor.position.y=-.002;this.scene.add(this.floor);
  this.shadowMap=document.createElement('canvas');this.shadowMap.width=this.shadowMap.height=128;
  const ctx=this.shadowMap.getContext('2d');ctx.filter='blur(8px)';ctx.fillStyle='#2d211ebb';ctx.fillRect(13,15,102,98);
  this.shadowTexture=new THREE.CanvasTexture(this.shadowMap);
  this.shadows=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:this.shadowTexture,transparent:true,opacity:.46,depthWrite:false}),100);
  this.scene.add(this.shadows);
 }
 real(units,camera,c,w,h){
  this.init();
  const ui=this.ui,items=units.flatMap(u=>u.parts),ids=new Set(items.map(i=>i.item_id));
  this.adapter.items=items;this.adapter.room=this.app.adapter.room;
  for(const [id,e] of this.entries)if(!ids.has(id)){this.factory.release(e.group);this.entries.delete(id)}
  const rear=Math.min(...units.map(o=>o.t)),floorZ=worldPoint({x:0,z:rear+8940},this.rot);
  this.floor.position.set(floorZ.x/1000,-.002,floorZ.z/1000);this.floor.rotation.order='YXZ';this.floor.rotation.y=-this.rot*Math.PI/180;
  this.shadows.visible=!ui.detail;this.shadows.count=units.length;
  for(const [i,o] of units.entries()){
   const t=new THREE.Object3D();t.position.set(o.pos.x*.001,-.0005,o.pos.z*.001);
   t.rotation.order='YXZ';t.rotation.x=-Math.PI/2;t.rotation.y=-o.r*Math.PI/180;
   t.scale.set(o.box.width*.00132,o.box.depth*.0015,1);t.updateMatrix();this.shadows.setMatrixAt(i,t.matrix);
  }
  this.shadows.instanceMatrix.needsUpdate=true;this.shadows.frustumCulled=false;
  for(const it of items){
   const key=this.factory.signature(it);
   let e=this.entries.get(it.item_id);
   if(!e||e.key!==key){
    if(e)this.factory.release(e.group);
    e={key,group:this.factory.build(it)};this.entries.set(it.item_id,e);this.scene.add(e.group);
    const panel=e.group.children.find(m=>m.isMesh&&String(m.userData.geometryKey||'').startsWith('wardrobe-cut:'));
    if(it.blank_plinth_notch&&panel){
     e.outline=new THREE.LineSegments(new THREE.EdgesGeometry(panel.geometry,3),this.profileLine);
     e.outline.userData.ownGeometry=true;panel.add(e.outline);
    }
   }
   this.factory.position(e.group,it);this.factory.updateAppearance(e.group,it);
   if(e.outline)e.outline.visible=ui.stage==='toe';
   if(ui.stage==='toe'&&ui.sel.includes(idOf(it))){
    const board=/:plinth(?:-|$)/.test(it.item_id);
    if(board||it.blank_plinth_notch)e.group.traverse(m=>{
     if(m.isMesh&&(board||String(m.userData.geometryKey||'').startsWith('wardrobe-cut:')))m.material=board?this.plankTint:this.postTint;
    });
   }
   if(ui.detail&&ui.explode){
    const seam=units.filter(o=>ui.sel.includes(o.id))[ui.joint];
    const side=units.find(o=>o.id===idOf(it)).cx<=seam.cx?-1:1;
    const dx=worldPoint({x:side*95,z:0},this.rot);
    e.group.position.x+=dx.x*.001;e.group.position.z+=dx.z*.001;
   }
   e.group.visible=!(ui.hideToe&&/:plinth(?:-|$)/.test(it.item_id))&&!(ui.hideFront&&it.blank_axis==='front');
  }
  const renderer=this.owner.renderer,old=renderer.getRenderTarget(),shadows=renderer.shadowMap.enabled;
  try{
   renderer.shadowMap.enabled=false;
   if(!this.image||this.target.width!==w||this.target.height!==h){
    this.target.setSize(w,h);this.pixels=new Uint8Array(w*h*4);this.image=c.createImageData(w,h);
   }
   renderer.setRenderTarget(this.target);renderer.render(this.scene,camera);
   renderer.readRenderTargetPixels(this.target,0,0,w,h,this.pixels);
   const count=w*4;
   for(let y=0;y<h;y++)this.image.data.set(this.pixels.subarray((h-y-1)*count,(h-y)*count),y*count);
   c.putImageData(this.image,0,0);
  }finally{renderer.setRenderTarget(old);renderer.shadowMap.enabled=shadows}
 }
 hit(x,y){
  const found=this.hits?.slice().reverse().find(q=>x>=q.l&&x<=q.r&&y>=q.t&&y<=q.b);
  return found?.id;
 }
 render(){
  const ui=this.ui,top=ui.view==='top',front=ui.view==='front',units=furniture(ui.visible()),room=this.app.adapter.room;
  const canvas=this.canvas,w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h||!units.length)return;
  const c=canvas.getContext('2d'),ratio=Math.min(2,Math.max(1,devicePixelRatio||1));
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  c.setTransform(ratio,0,0,ratio,0,0);c.textAlign='center';c.textBaseline='middle';
  const focus=units.find(i=>i.id===ui.anchor)??units[0],r=this.rot=ui.direction??focus.r;
  const body=units.map(o=>{
   const p=localPoint(o.pos,r),swap=!!((o.r-r)%180),width=swap?o.box.depth:o.box.width,depth=swap?o.box.width:o.box.depth;
   return {...o,l:p.x-width/2,rgt:p.x+width/2,t:p.z-depth/2,b:p.z+depth/2,cx:p.x,cz:p.z};
  }).sort((a,b)=>a.l-b.l);
  const pick=ui.detail?body.filter(o=>ui.sel.includes(o.id)):body,visible=pick.length?pick:body;
  const minX=Math.min(...visible.map(i=>i.l)),maxX=Math.max(...visible.map(i=>i.rgt)),minZ=Math.min(...visible.map(i=>i.t)),maxZ=Math.max(...visible.map(i=>i.b));
  const left=-(r%180?room.depth:room.width)/2,wall=-(r%180?room.width:room.depth)/2;
  const maxY=Math.max(...visible.map(i=>i.pos.elevation_mm+i.box.height));
  const center=(minX+maxX)/2,d=(minZ+maxZ)/2;
  this.hits=[];let project;
  if(top){
   const depth=maxZ-minZ,scale=Math.min((w-(w<460?32:85))/(maxX-minX),(h-114)/depth)*this.zoom;
   if(!this.drag?.move||!this.lock)this.lock={scale,center,d};
   const lock=this.lock,s=this.scale=lock.scale;
   const X=x=>w/2+this.px+(x-lock.center)*s,Z=z=>h/2+this.py+(z-lock.d)*s;
   const z0=Z(wall),x0=X(left),x1=X(-left);
   c.fillStyle='#e2e5df';c.fillRect(0,0,w,h);
   c.fillStyle='#f6f5ee';c.fillRect(x0,z0,x1-x0,Z(-wall)-z0);
   const step=s*(s<.1?500:250);
   for(let x=X(0)%step;x<w;x+=step)stroke(c,[x,z0],[x,h],'#6677601a');
   for(let y=z0%step;y<h;y+=step)if(y>z0)stroke(c,[0,y],[w,y],'#6677601a');
   c.strokeStyle='#7b897c';c.lineWidth=2;c.strokeRect(x0,z0,x1-x0,Z(-wall)-z0);
   for(const [i,o] of body.entries()){
    const l=X(o.l),t=Z(o.t),right=X(o.rgt),b=Z(o.b);
    const on=ui.sel.includes(o.id),target=ui.snap?.target===o.id;
    c.fillStyle=target?'#d4eadc':on?'#d7e9fc':o.spec.dresser?'#ddded1':'#e5d6c3';
    c.fillRect(l,t,right-l,b-t);c.strokeStyle=target?'#217653':on?'#2874c5':'#8d846f';c.lineWidth=on||target?2:1;c.strokeRect(l,t,right-l,b-t);
    const projectLocal=(x,z)=>{const a=localPoint(worldPoint({x,z},o.r),r);return [X(a.x),Z(a.z)]};
    const m=o.x-o.box.centerX,L=m-o.spec.width/2,R=m+o.spec.width/2;
    const edge=(x,z,X1,z1,color,width)=>stroke(c,projectLocal(x,z),projectLocal(X1,z1),color,width);
    edge(L,o.face,R,o.face,'#3f453a',3);
    for(const f of o.parts.filter(f=>f.blank_axis==='front')){
     const p=localPoint(f,o.r);edge(p.x-f.width/2,o.face,p.x+f.width/2,o.face,on?'#2066ad':'#71583a',2);
    }
    const a=projectLocal(m,o.face),v=projectLocal(m,o.face+18);
    stroke(c,a,v,'#3b463c',2);
    if(ui.stage==='toe'&&!ui.hideToe)for(const p of o.parts.filter(p=>/:plinth(?:-|$)/.test(p.item_id))){
     const at=localPoint(p,o.r);edge(at.x-p.width/2,at.z,at.x+p.width/2,at.z,'#097047',4);
    }
    if(ui.dims){
     const depth=mm(o.face-o.back);
     c.fillStyle='#233f33';c.font='600 '+(w<500?11:13)+'px Arial';
     if(right-l>38&&b-t>18)c.fillText(right-l>128?mm(o.box.width)+' × '+depth+' мм':depth+' мм',(l+right)/2,(b+t)/2);
     if(o.r===r&&o.t-wall>.1&&t-z0>10&&t-z0<100&&z0>0){
      const x=l+(right-l)*.18;
      c.save();c.beginPath();c.rect(l,z0,right-l,t-z0);c.clip();c.fillStyle='#f6cf8854';c.fillRect(l,z0,right-l,t-z0);
      for(let j=l-100;j<right;j+=10)stroke(c,[j,t],[j+t-z0,z0],'#bc751f40');c.restore();
      stroke(c,[x,z0],[x,t],'#9c501c',1.3);
      if(t-z0>23&&right-l>70)badge(c,(x+right)/2,(t+z0)/2,mm(o.t-wall)+' мм','#904710','#fff4df');
      else if(right-l>50){c.font='600 11px Arial';c.fillStyle='#84410f';c.fillText(mm(o.t-wall),(x+right)/2,(t+z0)/2);}
     }
     const prev=body[i-1];
     if(prev&&o.r===r&&prev.r===r&&o.l-prev.rgt>.01){
      const x=X(prev.rgt),y=Math.max(Z(prev.b),b)+11;
      stroke(c,[x,y],[l,y],'#9c501c',1.3);
      for(const xx of [x,l])stroke(c,[xx,y-4],[xx,y+4],'#9c501c');
      badge(c,(x+l)/2,y+15,mm(o.l-prev.rgt)+' мм','#914815','#fff7e6');
     }
    }
    this.hits.push({id:o.id,l,r:right,t,b,y:Math.min(t,z0>=54&&t-z0<95?z0:t)});
   }
   if(body.length>1&&body.every((o,i)=>o.r===r&&(!i||Math.abs(o.l-body[i-1].rgt)<.01)&&Math.abs(o.face-body[0].face)<.01)){
    const y=Z(body[0].face);
    stroke(c,[X(minX)-11,y],[X(maxX)+11,y],'#087750',2);
    stroke(c,[X(center),y],[X(center),y+17],'#087750');
    badge(c,X(center),y+27,'Линия фасадов');
   }
  }else{
   const detail=ui.detail&&ui.stage==='toe',seam=visible[ui.joint??0]??visible[0];
   const tx=detail?(visible.length>1?seam.rgt:seam.l+90):center;
   const tz=detail?seam.base-60:d,ty=detail?87:maxY/2;
   const yaw=(front?0:this.yaw)-r*Math.PI/180,pitch=front?0:this.pitch;
   const span=detail?Math.max(.54,.32*w/h):Math.max((maxX-minX)*.001*Math.abs(Math.cos(this.yaw))+(maxZ-minZ)*.001*Math.abs(Math.sin(this.yaw)),(maxY*.001+(maxZ-minZ)*.00022)*w/h, (maxX-minX)*.001)*1.24;
   const k=span/this.zoom,kh=k*h/w,cam=new THREE.OrthographicCamera(-k/2,k/2,kh/2,-kh/2,.01,80);
   const at=worldPoint({x:tx,z:tz},r),look=vec(at.x,ty,at.z);
   cam.position.copy(look).addScaledVector(new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)),30);
   cam.lookAt(look);cam.updateMatrixWorld();cam.translateX(-this.px*k/w);cam.translateY(this.py*kh/h);cam.updateMatrixWorld();
   this.real(body,cam,c,canvas.width,canvas.height);
   project=(x,y,z,rot)=>{const q=worldPoint({x,z},rot),p=vec(q.x,y,q.z).project(cam);return [(p.x+1)*w/2,(1-p.y)*h/2,p.z]};
   for(const o of body){
    const Y=o.pos.elevation_mm,H=o.box.height+Y;
    const a=project(o.left,Y,o.face,o.r),b=project(o.right,Y,o.face,o.r),d=project(o.left,H,o.face,o.r),e=project(o.right,H,o.face,o.r);
    const pts=[a,b,e,d],xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1]);
    this.hits.push({id:o.id,l:Math.min(...xs),r:Math.max(...xs),b:Math.max(...ys),t:Math.min(...ys),y:Math.min(...ys),depth:a[2]+b[2]});
    const target=o.id===ui.snap?.target;
    if(!detail&&(ui.sel.includes(o.id)||target)){
     c.beginPath();pts.forEach(([x,y])=>c.lineTo(x,y));c.closePath();
     c.strokeStyle=target?'#176943':'#2773ba';c.lineWidth=2;c.stroke();
    }
    if(ui.dims&&!detail&&Math.abs(a[0]-b[0])>68)badge(c,(a[0]+b[0])/2,Math.max(a[1],b[1])+18,mm(o.box.width)+' мм');
   }
   this.hits.sort((a,b)=>b.depth-a.depth);
  }
  ui.tags(this.hits,w,h);
  canvas.setAttribute('aria-label',body.map(o=>o.label+' · ширина '+o.box.width+' мм, глубина по фасаду '+mm(o.face-o.back)+' мм').join('. '));
 }
 release(){
  cancelAnimationFrame(this.frame);this.frame=0;
  if(!this.factory)return;
  for(const e of this.entries.values())this.factory.release(e.group);
  this.entries.clear();this.factory.dispose();this.factory=null;this.target.dispose();this.image=null;
  for(const o of [this.shadows,this.floor]){o.geometry.dispose();o.material.dispose()}
  this.shadows.dispose();this.shadowTexture.dispose();this.plankTint.dispose();this.postTint.dispose();this.profileLine.dispose();
 }
 dispose(){this.resize.disconnect();this.release()}
}
