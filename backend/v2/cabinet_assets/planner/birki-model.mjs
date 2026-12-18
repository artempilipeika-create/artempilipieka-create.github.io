// The same BAZIS transforms drive the workshop drawings and the 3D highlight.
export function vertex(p,x,y,z){
  return p.matrix.map(r=>r[0]*x+r[1]*y+r[2]*z+r[3]);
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
  const face=parts.find(p=>p.kind==='Фасад'&&Math.abs(p.matrix[1][2])<.1);
  let turn=box.size[2]>box.size[0]?Math.PI/2:0;
  if(face){
    const c=vertex(face,face.dim[0]/2,face.dim[1]/2,face.dim[2]/2);
    if(Math.abs(face.matrix[0][2])>.9)turn=c[0]<box.mid[0]?-Math.PI/2:Math.PI/2;
    if(Math.abs(face.matrix[2][2])>.9)turn=c[2]<box.mid[2]?Math.PI:0;
  }
  const picked=rows.find(r=>r.p.selected);
  const a=bounds(picked.xyz.flat()).mid;
  const horizontal=(a[0]-box.mid[0])*Math.cos(turn)-(a[2]-box.mid[2])*Math.sin(turn);
  const half=Math.abs(Math.cos(turn))>.5?box.size[0]:box.size[2];
  const column=Math.abs(horizontal)<half*.12?'по центру':horizontal<0?'слева':'справа';
  const position=(Math.abs(a[1]-box.mid[1])<box.size[1]*.08?'средний ряд':a[1]>box.mid[1]?'верхний ряд':'нижний ряд')+' · '+column;
  return {rows,box,turn,picked,position};
}
export function projection(g,mode,width=660,az=-.48,el=.44){
  const group=mode==='unit',front=mode==='front',target=g.picked.p;
  let rows=g.rows.filter(r=>!group||r.p.unit===target.unit);
  if(rows.length===1&&g.rows.length>1)rows=g.rows;
  const boxes=rows.map(r=>bounds(r.xyz.flat())),total=bounds(rows.flatMap(r=>r.xyz.flat()));
  const W=Math.max(235,Math.round(width)),H=Math.max(225,Math.min(390,W*.59));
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
      faces.push({q,s:p.selected,z:q.reduce((s,v)=>s+v[2],0)/q.length});
    }
  }
  const area=bounds(pts);
  const k=Math.min((W-38)/Math.max(area.size[0],1),(H-58)/Math.max(area.size[1],1));
  const px=x=>W/2+(x-area.mid[0])*k,py=y=>H/2+(y-area.mid[1])*k;
  const path=faces.sort((a,b)=>Number(Boolean(a.s))-Number(Boolean(b.s))||a.z-b.z).map(({s,q})=>{
    const xy=q.map(([x,y])=>px(x).toFixed(2)+','+py(y).toFixed(2)).join(' ');
    return '<polygon points="'+xy+'" fill="'+(s?'#155fdd':'#e0e9ed')+'" fill-opacity="'+(s?.9:group?.64:.23)+'" stroke="'+(s?'#0c48aa':'#728991')+'" stroke-opacity="'+(s?1:group?.77:.43)+'" stroke-width="'+(s?1.45:.8)+'"/>';
  }).join('');
  const x=px(at[0]),y=py(at[1]),tx=Math.max(40,Math.min(W-40,x+(x<W/2?39:-39))),ty=y>H/2?H-18:18;
  return '<svg role="img" aria-label="Положение выбранной панели" viewBox="0 0 '+W+' '+H+'">'+path+
   '<line x1="'+x+'" y1="'+y+'" x2="'+tx+'" y2="'+ty+'" stroke="#1057ce" stroke-width="1.6"/>'+
   '<text x="'+tx+'" y="'+(ty>H/2?ty+14:ty-5)+'" text-anchor="middle" fill="#114fab" font-size="12" font-weight="600">№ '+
   String(target.pos||'—').replace(/[^\dМMЦСТ .-]/g,'')+'</text></svg>';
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
  const angle=g.turn-.43;
  const direction=new THREE.Vector3(Math.sin(angle),.47,Math.cos(angle)).normalize();
  const materials=[
    new THREE.MeshBasicMaterial({color:0xb1c5cb,transparent:true,opacity:.115,depthWrite:false,side:THREE.DoubleSide}),
    new THREE.MeshStandardMaterial({color:0x1464fa,roughness:.82,side:THREE.DoubleSide}),
    new THREE.LineBasicMaterial({color:0x587383,transparent:true,opacity:.42,depthWrite:false}),
    new THREE.LineBasicMaterial({color:0x003dba})
  ];
  scene.add(new THREE.HemisphereLight(0xffffff,0xc6d4fb,1.9));
  const sunlight=new THREE.DirectionalLight(0xffffff,1.7);
  sunlight.position.set(1,2,2);scene.add(sunlight);
  const shapes=[];
  for(const {p} of g.rows){
    const loops=p.rings.map(points=>points.map(([x,y])=>new THREE.Vector2(x,y)));
    const shape=new THREE.Shape(loops[0]);
    shape.holes=loops.slice(1).map(l=>new THREE.Path(l));
    const obj=new THREE.ExtrudeGeometry(shape,{depth:p.dim[2],bevelEnabled:false,steps:1});
    const mat=new THREE.Matrix4().set(...p.matrix.flat(),0,0,0,1);
    obj.applyMatrix4(mat);obj.translate(...g.box.mid.map(v=>-v));
    const edge=new THREE.EdgesGeometry(obj,12);shapes.push(obj,edge);
    const mesh=new THREE.Mesh(obj,materials[p.selected?1:0]);
    const lines=new THREE.LineSegments(edge,materials[p.selected?3:2]);
    mesh.renderOrder=p.selected?2:0;lines.renderOrder=3;
    scene.add(mesh,lines);
  }
  const render=()=>renderer.render(scene,camera);
  function fit(){
    const w=holder.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    renderer.setSize(w,h,false);camera.aspect=w/h;
    camera.near=max*.001;camera.far=max*100;camera.updateProjectionMatrix();
    orbit.target.set(0,0,0);orbit.minDistance=max*.15;orbit.maxDistance=max*12;
    camera.position.copy(direction).multiplyScalar(max*2.15/Math.min(1,camera.aspect));
    orbit.update();render();
  }
  orbit.addEventListener('change',render);
  controls.move=step=>{
    camera.position.sub(orbit.target).applyAxisAngle(new THREE.Vector3(0,1,0),step*.34).add(orbit.target);
    orbit.update();render();
  };
  controls.reset=fit;
  const ro=new ResizeObserver(fit);ro.observe(holder);fit();
  return ()=>{ro.disconnect();orbit.dispose();shapes.forEach(s=>s.dispose());materials.forEach(m=>m.dispose());renderer.dispose();renderer.forceContextLoss();};
}
