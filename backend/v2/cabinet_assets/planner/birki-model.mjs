// The same BAZIS transforms drive the workshop drawings and the 3D highlight.
export function vertex(p,x,y,z){
  return p.matrix.map(r=>r[0]*x+r[1]*y+r[2]*z+r[3]);
}
export function projectPick(parts,open){
  if(!open)return;
  const neighbors=new Set(parts.filter(p=>p.neighbor).map(p=>p.pick));
  return (n,mode)=>open(n,mode||(neighbors.has(n)?'unit':''));
}
function bounds(points){
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(const v of points)for(let k=0;k<v.length;k++){
    lo[k]=Math.min(lo[k],v[k]);hi[k]=Math.max(hi[k],v[k]);
  }
  return {lo,hi,size:hi.map((x,i)=>x-lo[i]),mid:hi.map((x,i)=>(x+lo[i])/2)};
}
export function geometry(parts){
  const rows=parts.map(p=>({p,xyz:[0,p.dim[2]].map(z=>p.rings[0].map(([x,y])=>vertex(p,x,y,z)))}));
  const box=bounds(rows.flatMap(r=>r.xyz.flat()));
  const face=parts.find(p=>(p.kind==='Фасад'||p.front)&&Math.abs(p.matrix[1][2])<.1);
  let turn=box.size[2]>box.size[0]?Math.PI/2:0;
  if(face){
    const c=vertex(face,face.dim[0]/2,face.dim[1]/2,face.dim[2]/2);
    if(Math.abs(face.matrix[0][2])>.9)turn=c[0]<box.mid[0]?-Math.PI/2:Math.PI/2;
    if(Math.abs(face.matrix[2][2])>.9)turn=c[2]<box.mid[2]?Math.PI:0;
  }
  const picked=rows.find(r=>r.p.selected);
  if(!picked)return {rows,box,turn,picked:null,position:''};
  const a=bounds(picked.xyz.flat()).mid;
  const horizontal=(a[0]-box.mid[0])*Math.cos(turn)-(a[2]-box.mid[2])*Math.sin(turn);
  const half=Math.abs(Math.cos(turn))>.5?box.size[0]:box.size[2];
  const column=Math.abs(horizontal)<half*.12?'по центру':horizontal<0?'слева':'справа';
  const position=(Math.abs(a[1]-box.mid[1])<box.size[1]*.08?'средний ряд':a[1]>box.mid[1]?'верхний ряд':'нижний ряд')+' · '+column;
  return {rows,box,turn,picked,position};
}
export function projection(g,mode,width=660,az=-.48,el=.44){
  const group=mode==='unit',front=mode==='front',target=g.picked?.p,colour=mode==='colour';
  let rows=g.rows.filter(r=>(!group||r.p.unit===target?.unit)&&(!r.p.guide||r.p.selected&&!colour));
  if(!rows.length)rows=g.rows;
  if(rows.length===1&&g.rows.length>1)rows=g.rows;
  const boxes=rows.map(r=>bounds(r.xyz.flat())),total=bounds(rows.flatMap(r=>r.xyz.flat()));
  const W=Math.max(235,Math.round(width)),H=Math.max(225,Math.min(480,W*.63));
  const angle=(front?0:az)+g.turn,C=Math.cos(angle),S=Math.sin(angle),up=front?0:el;
  const plane=([x,y,z])=>[x*C-z*S,-y*Math.cos(up)+(x*S+z*C)*Math.sin(up),(x*S+z*C)*Math.cos(up)+y*Math.sin(up)];
  const faces=[],pts=[];
  let at;
  for(const [j,{p,xyz}] of rows.entries()){
    if(front&&!p.selected&&p.kind==='Фасад')continue;
    const push=boxes[j].mid.map((v,k)=>group?(v-total.mid[k])*.28:0);
    const [a,b]=xyz.map(r=>r.map(v=>plane(v.map((x,k)=>x+push[k]))));
    pts.push(...a,...b);
    if(p.selected)at=bounds([...a,...b]).mid;
    for(const q of [a,b,...a.map((v,i)=>[v,a[(i+1)%a.length],b[(i+1)%b.length],b[i]])]){
      if(q.length<3)continue;
      const tone=p.finish?.colour||p.colour;
      faces.push({q,pick:Number(p.pick)||0,s:!colour&&p.selected,tone:/^#[0-9a-f]{6}$/i.test(tone)?tone:'#e0e9ed',z:q.reduce((s,v)=>s+v[2],0)/q.length});
    }
  }
  const area=bounds(pts);
  const k=Math.min((W-38)/Math.max(area.size[0],1),(H-58)/Math.max(area.size[1],1));
  const px=x=>W/2+(x-area.mid[0])*k,py=y=>H/2+(y-area.mid[1])*k;
  const path=faces.sort((a,b)=>Number(Boolean(a.s))-Number(Boolean(b.s))||a.z-b.z).map(({s,q,tone,pick})=>{
    const xy=q.map(([x,y])=>px(x).toFixed(2)+','+py(y).toFixed(2)).join(' ');
    return '<polygon data-pick="'+pick+'" points="'+xy+'" fill="'+(s?'#155fdd':tone)+'" fill-opacity="'+(colour?1:s?.9:group?.64:.16)+'" stroke="'+(s?'#0c48aa':'#525f64')+'" stroke-opacity="'+(s?1:group?.77:.43)+'" stroke-width="'+(s?1.45:.8)+'"/>';
  }).join('');
  if(colour||!at||!target?.pos)return '<svg role="img" aria-label="Общий вид" viewBox="0 0 '+W+' '+H+'">'+path+'</svg>';
  const x=px(at[0]),y=py(at[1]),tx=Math.max(40,Math.min(W-40,x+(x<W/2?39:-39))),ty=y>H/2?H-18:18;
  return '<svg role="img" aria-label="Положение выбранной панели" viewBox="0 0 '+W+' '+H+'">'+path+
   '<line x1="'+x+'" y1="'+y+'" x2="'+tx+'" y2="'+ty+'" stroke="#1057ce" stroke-width="1.6"/>'+
   '<text x="'+tx+'" y="'+(ty>H/2?ty+14:ty-5)+'" text-anchor="middle" fill="#114fab" font-size="12" font-weight="600">№ '+
   String(target.pos||'—').replace(/[^\dМMЦСТ .-]/g,'')+'</text></svg>';
}
export function grainUV(x,y,z,axis,side,size,angle=0){
  const u=(side===0?z:side===1?x:axis===1?y:x)/size[0];
  const v=(side===0?y:side===1?z:axis===1?x:y)/size[1];
  return [u*Math.cos(angle)-v*Math.sin(angle),u*Math.sin(angle)+v*Math.cos(angle)];
}

export async function show3d(holder,g,controls,alive){
  const [THREE,{OrbitControls}]=await Promise.all([import('./vendor/three.module.js'),import('./vendor/OrbitControls.js')]);
  if(!alive())return;
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  const canvas=renderer.domElement;
  canvas.setAttribute('aria-label','Вращение и масштабирование изделия');
  holder.replaceChildren(canvas);
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(33,1,.1,1e6);
  const orbit=new OrbitControls(camera,canvas);
  const max=Math.max(1,...g.box.size);
  const angle=g.turn-.34;
  const resources=new Set(),solids=[],finishes=new Map(),assets=new Map();
  let dead=false,mode=controls.mode||'xray';
  const keep=x=>{resources.add(x);return x};
  const paint=o=>keep(new THREE.MeshBasicMaterial({side:THREE.DoubleSide,...o}));
  const trace=o=>keep(new THREE.LineBasicMaterial(o));
  const blue=paint({color:0x1862e1,transparent:true,opacity:.96,depthTest:false,depthWrite:false});
  const focus=trace({color:0x073f9d,transparent:true,depthTest:false,depthWrite:false});
  const outline=trace({color:0x2d3536,transparent:true,opacity:.37,depthWrite:false});
  const edge=trace({color:0x2d4d52,transparent:true,opacity:.68,depthWrite:false});
  const hidden=trace({color:0x819993,transparent:true,opacity:.32,depthWrite:false});
  const drawerEdge=trace({color:0x99512c,transparent:true,opacity:.69,depthWrite:false});
  const frontEdge=trace({color:0x00826b,transparent:true,opacity:.47,depthWrite:false});
  const ghost=paint({color:0xbed0cd,transparent:true,opacity:.105,depthWrite:false});
  const drawer=paint({color:0xd9a05f,transparent:true,opacity:.16,depthWrite:false});
  const metal=paint({color:0x647571,transparent:true,opacity:.19,depthWrite:false});
  const door=paint({color:0x18927e,transparent:true,opacity:.052,depthWrite:false});
  scene.add(new THREE.HemisphereLight(0xfffefa,0xf5f7fa,2.13));
  const sun=new THREE.DirectionalLight(0xffffff,1.43);
  sun.position.set(Math.sin(g.turn+.76),1.2,Math.cos(g.turn+.76));scene.add(sun);
  const pins=[];
  function badge(point,name,select,cls){
    const b=document.createElement(select?'button':'span');
    b.className='scene-pin '+cls;
    if(select){b.type='button';b.onclick=select;b.setAttribute('aria-label',name)}
    b.textContent=select?'П':name;b.title=name;
    holder.append(b);
    pins.push({b,point:new THREE.Vector3(...point.map((v,i)=>v-g.box.mid[i])),hinge:!!select});
  }
  function render(){
    if(dead||!alive())return;
    renderer.render(scene,camera);
    const occupied=[];
    for(const {b,point,hinge} of pins){
      const {x,y,z}=point.clone().project(camera);
      const u=(x+1)*canvas.clientWidth/2,v=(1-y)*canvas.clientHeight/2;
      b.hidden=(hinge&&mode==='colour')||Math.abs(z)>1||Math.abs(x)>1||Math.abs(y)>1;
      if(b.hidden)continue;
      // Keep hinge taps and the actual datum fixed. Place edge captions alongside busy corners.
      const free=(x,y)=>!occupied.some(([a,c])=>Math.abs(x-a)<31&&Math.abs(y-c)<25);
      let left=u,top=v;
      if(!hinge&&!free(u,v)){
        const offsets=[[0,-27],[0,27],[-33,0],[33,0]];
        const spot=offsets.find(([dx,dy])=>u+dx>=15&&v+dy>=12&&u+dx<canvas.clientWidth-15&&v+dy<canvas.clientHeight-12&&free(u+dx,v+dy));
        if(spot){left+=spot[0];top+=spot[1]}
      }
      b.hidden=!free(left,top);
      if(!b.hidden){
        b.style.left=left+'px';b.style.top=top+'px';occupied.push([left,top]);
        if(!hinge){
          b.style.setProperty('--pin-x',(u-left)+'px');
          b.style.setProperty('--pin-y',(v-top)+'px');
        }
      }
    }
  }
  function finish(p){
    const f=p.finish||{},colour=f.colour||p.colour||'#b6beba';
    const key=[colour,f.image,!!f.glass,f.roughness,!!p.profile].join('|');
    if(finishes.has(key))return finishes.get(key);
    const mat=keep(new THREE.MeshStandardMaterial({color:colour,roughness:f.roughness||.79,
      side:THREE.DoubleSide,transparent:!!f.glass,opacity:f.glass?.32:1,depthWrite:!f.glass,
      polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1}));
    finishes.set(key,mat);
    if(f.image&&/^\/account\/planner\/materials\/[\w-]+\.(?:jpe?g|png|webp)$/.test(f.image)){
      if(!assets.has(f.image)){
        const tex=keep(new THREE.TextureLoader().load(f.image,loaded=>{
          if(dead||!alive())return;
          loaded.colorSpace=THREE.SRGBColorSpace;
          loaded.wrapS=loaded.wrapT=THREE.RepeatWrapping;
          loaded.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
          for(const item of assets.get(f.image).materials){
            item.map=loaded;item.color.setHex(0xffffff);item.needsUpdate=true;
          }
          render();
        },undefined,()=>{if(!dead&&alive())controls.warning?.('Для части материалов не загрузилось изображение. Показан средний цвет образца.')}));
        assets.set(f.image,{tex,materials:[]});
      }
      assets.get(f.image).materials.push(mat);
    }
    return mat;
  }
  function transform(p){
    const mat=new THREE.Matrix4().set(...p.matrix.flat(),0,0,0,1);
    mat.premultiply(new THREE.Matrix4().makeTranslation(...g.box.mid.map(v=>-v)));
    return mat;
  }
  function applyMode(next){
    mode=next;
    const colour=mode==='colour';
    for(const {mesh,lines,p,normal} of solids){
      const on=!colour&&p.selected;
      mesh.visible=!p.guide||on;
      const front=p.front||p.kind==='Фасад';
      mesh.material=colour?normal:on?blue:front?door:p.drawer?drawer:!lines?metal:ghost;
      mesh.renderOrder=on?5:0;
      if(lines){
        lines.visible=mesh.visible;
        lines.material=colour?outline:on?focus:p.profile?hidden:front?frontEdge:p.drawer?drawerEdge:edge;
        lines.renderOrder=on?6:2;
      }
    }
    render();
  }
  function dispose(){
    if(dead)return;
    dead=true;
    orbit.dispose();
    pins.forEach(({b})=>b.remove());
    for(const obj of resources)obj.dispose();
    renderer.dispose();renderer.forceContextLoss();
  }
  try{
    for(const {p} of g.rows){
      const loops=p.rings.map(points=>points.map(([x,y])=>new THREE.Vector2(x,y)));
      const shape=new THREE.Shape(loops[0]);
      shape.holes=loops.slice(1).map(l=>new THREE.Path(l));
      const obj=keep(new THREE.ExtrudeGeometry(shape,{depth:p.dim[2],bevelEnabled:false,steps:1}));
      if(p.finish?.image){
        const {position,normal,uv}=obj.attributes;
        const axis=p.grain||(p.dim[0]>p.dim[1]?1:2),size=p.finish.size,angle=(p.finish.rotation||0)*Math.PI/180;
        for(let i=0;i<position.count;i++){
          const side=Math.abs(normal.getZ(i))>.5?2:Math.abs(normal.getX(i))>.7?0:1;
          uv.setXY(i,...grainUV(position.getX(i),position.getY(i),position.getZ(i),axis,side,size,angle));
        }
      }
      obj.applyMatrix4(transform(p));
      const normal=finish(p),mesh=new THREE.Mesh(obj,normal);
      const lines=new THREE.LineSegments(keep(new THREE.EdgesGeometry(obj,12)),outline);
      scene.add(mesh,lines);solids.push({mesh,lines,p,normal});
    }
    const geometryCache=new Map();
    for(const p of g.instances||[]){
      if(!geometryCache.has(p.mesh)){
        const obj=keep(new THREE.BufferGeometry());
        obj.setAttribute('position',new THREE.Float32BufferAttribute(g.meshes[p.mesh],3));
        obj.computeVertexNormals();geometryCache.set(p.mesh,obj);
      }
      const normal=finish(p),mesh=new THREE.Mesh(geometryCache.get(p.mesh),normal);
      mesh.applyMatrix4(transform(p));
      scene.add(mesh);solids.push({mesh,normal,p});
    }
  }catch(e){dispose();throw e}
  if(controls.pick){
    // Orbit gestures and two-finger zoom do not select a part.
    const ray=new THREE.Raycaster(),start=new Map(),targets=new Map();
    let moved=false;
    for(const {mesh,p} of solids)if(p.pick&&!p.guide)targets.set(mesh,p);
    canvas.addEventListener('pointerdown',e=>{
      if(!start.size)moved=false;
      start.set(e.pointerId,[e.clientX,e.clientY]);if(start.size>1)moved=true;
    });
    canvas.addEventListener('pointermove',e=>{
      const a=start.get(e.pointerId);
      if(a&&Math.hypot(e.clientX-a[0],e.clientY-a[1])>6)moved=true;
    });
    canvas.addEventListener('pointercancel',e=>start.delete(e.pointerId));
    canvas.addEventListener('pointerup',e=>{
      if(!start.delete(e.pointerId)||moved||dead||e.button!==0)return;
      const rect=canvas.getBoundingClientRect();
      ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},camera);
      const hits=[...new Set(ray.intersectObjects([...targets.keys()],false).map(v=>targets.get(v.object)))];
      if(mode==='xray')hits.sort((a,b)=>Number(!!a.front)-Number(!!b.front));
      if(hits.length)controls.pick(hits[0].pick);
    });
    for(const pin of g.pins||[])badge(pin.point,pin.caption,()=>controls.pick(pin.pick,'hinge'),'hinge-pin');
  }
  const selected=g.picked?.p;
  if(selected?.compass){
    const [w,h,d]=selected.dim;
    const pt=(a,b)=>vertex(selected,a,b,d);
    badge(pt(0,0),'0',null,'zero-pin');
    for(const [a,b,name] of [[w/2,0,'L1'],[w/2,h,'L2'],[0,h/2,'W1'],[w,h/2,'W2']])badge(pt(a,b),name,null,'axis-pin');
    const ink=trace({color:0xfbb046,depthTest:false,transparent:true});
    for(const band of selected.edges){
      const line=new THREE.Line(keep(new THREE.BufferGeometry().setFromPoints(band.points.map(([a,b])=>
        new THREE.Vector3(...pt(a,b).map((v,i)=>v-g.box.mid[i]))))),ink);
      line.renderOrder=9;scene.add(line);
    }
    controls.face=side=>{
      const local=(k,sign)=>new THREE.Vector3(...selected.matrix.map(r=>sign*r[k]));
      orbit.target.set(...bounds(g.picked.xyz.flat()).mid.map((v,i)=>v-g.box.mid[i]));
      camera.up.copy(local(1,1));
      camera.position.copy(orbit.target).addScaledVector(local(2,side===2?1:-1),Math.max(w/camera.aspect,h)*2+d);
      camera.lookAt(orbit.target);orbit.update();render();
    };
  }
  // Fit actual transformed vertices at the current aspect, including panoramic kitchens.
  function fit(front=false){
    camera.up.set(0,1,0);
    const w=holder.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    renderer.setSize(w,h,false);camera.aspect=w/h;
    camera.near=max*.0001;camera.far=max*200;camera.updateProjectionMatrix();
    orbit.target.set(0,0,0);
    const a=front?g.turn:angle;
    camera.position.set(Math.sin(a),front?0:.32,Math.cos(a)).normalize();
    camera.lookAt(orbit.target);
    const inv=camera.quaternion.clone().invert(),tan=Math.tan(camera.fov*Math.PI/360);
    let distance=1;
    const v=new THREE.Vector3();
    for(const r of g.rows)for(const ring of r.xyz)for(const point of ring){
      v.set(...point.map((n,i)=>n-g.box.mid[i])).applyQuaternion(inv);
      distance=Math.max(distance,v.z+Math.max(Math.abs(v.x)/camera.aspect,Math.abs(v.y))/tan);
    }
    orbit.minDistance=max*.025;orbit.maxDistance=Math.max(max*12,distance*3);
    camera.position.multiplyScalar(distance*1.105);
    orbit.update();render();
  }
  orbit.addEventListener('change',render);
  controls.move=step=>{
    camera.position.sub(orbit.target).applyAxisAngle(new THREE.Vector3(0,1,0),step*.34).add(orbit.target);
    orbit.update();render();
  };
  controls.focus=()=>{
    if(!g.picked)return;
    const mid=bounds(g.picked.xyz.flat()).mid;
    orbit.target.set(...mid.map((v,i)=>v-g.box.mid[i]));
    const dist=Math.max(...g.picked.p.dim)*2.1/Math.min(1,camera.aspect);
    camera.position.set(Math.sin(angle),.47,Math.cos(angle)).normalize().multiplyScalar(dist).add(orbit.target);
    orbit.update();render();
  };
  controls.reset=()=>fit();controls.front=()=>fit(true);controls.change=applyMode;
  applyMode(controls.mode||mode);
  const ro=new ResizeObserver(()=>fit());ro.observe(holder);fit();
  return ()=>{ro.disconnect();dispose()};
}
