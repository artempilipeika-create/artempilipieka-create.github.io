import {meshReady} from './mesh-source.mjs';
import * as THREE from './vendor/three.module.js';
import {physicalPanelUV} from './material-visuals.mjs';
import {paPoint} from './pa02-plan.mjs';
import {paRods,paShelves} from './pa02-fill.mjs';
import {originalMesh} from './wardrobe-fitting-mesh.mjs';
import shapes from './wardrobe-fitting-meshes.json' with {type:'json'};
import fittings from './wardrobe-fittings.json' with {type:'json'};

// Local section coordinates, mm, outer ring followed by cavities.
const sections={"PK 01":[[[21.699,56.0],[9.3,56.0],[9.3,1.161],[9.2,0.711],[8.951,0.34],[8.583,0.09],[8.135,0.0],[1.165,0.0],[0.707,0.09],[0.339,0.34],[0.09,0.711],[0.0,1.161],[0.0,56.377],[0.09,56.813],[0.339,57.171],[0.707,57.413],[1.165,57.5],[13.844,57.5],[21.699,56.832],[21.91,56.745],[22.0,56.552],[21.98,56.174]],[[1.344,1.371],[7.956,1.371],[7.956,30.057],[7.916,30.257],[7.627,30.397],[6.193,29.977],[5.775,29.947],[4.7,30.117],[3.744,30.597],[2.977,31.338],[2.23,32.599],[1.404,32.599],[1.344,32.339]],[[5.775,53.938],[4.959,53.808],[4.242,53.428],[3.734,52.747],[3.545,51.726],[3.604,51.276],[3.774,50.855],[4.301,50.165],[4.471,49.744],[4.311,49.324],[3.923,49.104],[3.425,49.294],[3.047,49.704],[2.718,50.185],[2.469,50.715],[2.28,51.496],[2.151,51.656],[1.981,51.746],[1.623,51.756],[1.374,51.536],[1.344,43.239],[7.956,43.239],[7.956,48.804],[7.747,49.124],[7.289,49.254],[7.099,49.514],[7.07,49.855],[7.777,50.855],[7.936,51.276],[7.996,51.726],[7.826,52.637],[7.348,53.338],[6.641,53.788]],[[7.777,34.401],[7.07,35.412],[7.099,35.752],[7.289,36.012],[7.856,36.212],[7.956,36.463],[7.956,42.028],[1.344,42.028],[1.344,33.94],[2.34,33.94],[2.469,34.541],[3.047,35.562],[3.425,35.972],[3.923,36.162],[4.311,35.942],[4.471,35.522],[4.301,35.101],[3.774,34.401],[3.604,33.99],[3.545,33.54],[3.734,32.519],[4.242,31.838],[4.959,31.458],[5.775,31.328],[6.641,31.478],[7.348,31.929],[7.826,32.629],[7.996,33.54],[7.936,33.99]]],"PK 02":[[[21.699,26.3],[9.3,26.3],[9.3,1.173],[9.2,0.712],[8.951,0.341],[8.583,0.09],[8.135,0.0],[1.165,0.0],[0.707,0.09],[0.339,0.341],[0.09,0.712],[0.0,1.173],[0.0,26.675],[0.09,27.117],[0.339,27.473],[0.707,27.713],[1.165,27.8],[13.844,27.8],[21.699,27.127],[21.91,27.04],[22.0,26.848],[21.98,26.473]],[[7.777,4.5],[7.07,5.523],[7.099,5.853],[7.289,6.124],[7.856,6.324],[7.956,6.575],[7.956,12.188],[1.344,12.188],[1.344,4.029],[1.474,3.678],[1.792,3.568],[2.151,3.698],[2.28,3.859],[2.469,4.641],[2.718,5.182],[3.047,5.673],[3.425,6.074],[3.923,6.274],[4.311,6.054],[4.471,5.633],[4.301,5.202],[3.764,4.5],[3.604,4.079],[3.545,3.628],[3.734,2.596],[4.242,1.914],[4.959,1.523],[5.775,1.393],[6.641,1.544],[7.348,1.995],[7.826,2.706],[8.006,3.628],[7.936,4.079]],[[5.775,24.215],[4.959,24.085],[4.242,23.704],[3.734,23.012],[3.545,21.98],[3.604,21.529],[3.764,21.108],[4.301,20.407],[4.471,19.986],[4.311,19.555],[3.923,19.334],[3.425,19.535],[3.047,19.935],[2.718,20.427],[2.469,20.968],[2.28,21.75],[2.151,21.91],[1.981,22.01],[1.623,22.01],[1.374,21.79],[1.344,13.421],[7.956,13.421],[7.956,19.033],[7.747,19.364],[7.289,19.494],[7.099,19.755],[7.07,20.086],[7.777,21.108],[7.936,21.529],[8.006,21.98],[7.826,22.902],[7.348,23.614],[6.641,24.065]]],"TP":[[[13.57,2.18],[13.57,1.27],[12.25,0.41],[12.14,0.3],[12.21,0.05],[14.02,0.0],[14.43,0.08],[14.74,0.3],[14.93,0.6],[15.0,0.94],[15.0,29.14],[14.91,29.46],[14.67,29.73],[14.34,29.93],[13.98,30.0],[1.01,30.0],[0.66,29.93],[0.33,29.73],[0.09,29.46],[0.0,29.14],[0.0,0.94],[0.07,0.6],[0.26,0.3],[0.57,0.08],[0.98,0.0],[2.79,0.05],[2.85,0.3],[2.75,0.41],[1.43,1.27],[1.43,2.18]],[[13.57,28.51],[13.57,3.61],[1.43,3.61],[1.43,28.51]]],"TR 01":[[[14.76,19.362],[15.1,17.8078],[14.76,16.3639],[15.1,14.7997],[14.76,13.2355],[15.1,11.7816],[14.76,10.2375],[15.1,9.2448],[15.09,7.069],[14.96,6.0061],[14.63,5.7153],[14.79,5.3945],[14.77,5.1739],[14.4,4.8831],[14.52,4.5622],[14.48,4.3417],[14.05,4.0709],[14.13,3.6999],[14.06,3.4894],[13.6,3.2888],[13.66,2.9379],[13.57,2.7373],[13.07,2.5769],[13.03,2.1157],[12.84,1.9452],[12.47,1.9252],[12.44,1.5843],[12.31,1.4138],[11.8,1.3737],[11.69,1.0027],[11.54,0.8523],[11.07,0.8924],[10.96,0.5715],[10.8,0.4412],[10.3,0.5114],[9.97,0.0802],[9.57,0.0],[9.37,0.2005],[9.37,0.9124],[10.8,1.5542],[10.8,3.5997],[4.3,3.5997],[4.3,1.5542],[5.73,0.9124],[5.73,0.2005],[5.63,0.0401],[5.33,0.0],[4.97,0.2206],[4.8,0.5114],[4.43,0.4211],[4.19,0.5114],[4.03,0.8924],[3.56,0.8523],[3.41,1.0027],[3.3,1.3737],[2.91,1.3637],[2.69,1.504],[2.63,1.9252],[2.15,2.0054],[2.04,2.1959],[2.03,2.5769],[1.64,2.6571],[1.46,2.8476],[1.5,3.2888],[1.04,3.4894],[0.97,3.6999],[1.05,4.0709],[0.62,4.3417],[0.58,4.5622],[0.7,4.8831],[0.33,5.1739],[0.31,5.3945],[0.47,5.7153],[0.14,6.0061],[0.06,6.3871],[0.0,9.2448],[0.34,10.2375],[0.0,11.7816],[0.34,13.2355],[0.0,14.7997],[0.34,16.3639],[0.0,17.8078],[0.34,19.362],[0.0,20.3546],[0.01,22.5305],[0.14,23.5833],[0.47,23.8841],[0.31,24.205],[0.33,24.4256],[0.7,24.7063],[0.58,25.0372],[0.62,25.2578],[1.05,25.5285],[0.97,25.8995],[1.04,26.1001],[1.5,26.3006],[1.44,26.6616],[1.53,26.8621],[2.03,27.0225],[2.07,27.4838],[2.26,27.6542],[2.63,27.6643],[2.66,28.0152],[2.79,28.1857],[3.3,28.2157],[3.41,28.5867],[3.56,28.7371],[4.03,28.7071],[4.19,29.0881],[4.43,29.1783],[4.82,29.068],[5.14,29.429],[5.66,29.3087],[5.91,29.5894],[6.29,29.7298],[8.15,29.8],[8.97,29.6697],[9.45,29.3287],[9.96,29.4491],[10.26,29.058],[10.8,29.1583],[10.96,29.0279],[11.07,28.7071],[11.42,28.7773],[11.65,28.6569],[11.8,28.2157],[12.31,28.1857],[12.44,28.0152],[12.47,27.6643],[12.95,27.5941],[13.06,27.4036],[13.07,27.0225],[13.46,26.9423],[13.64,26.7418],[13.6,26.3006],[14.06,26.1001],[14.13,25.8995],[14.05,25.5285],[14.48,25.2578],[14.52,25.0372],[14.4,24.7063],[14.77,24.4256],[14.79,24.205],[14.63,23.8841],[14.96,23.5833],[15.09,22.5305],[15.1,20.3546]],[[13.67,23.6234],[12.87,25.5987],[11.5,27.183],[9.68,28.2258],[7.55,28.6068],[5.42,28.2258],[3.6,27.183],[2.23,25.5987],[1.43,23.6234],[1.43,5.9861],[1.73,5.0135],[13.37,5.0135],[13.67,5.9861]]],"PO":[[[54.05,4.08],[54.07,4.41],[54.3,4.5],[56.14,4.08],[56.17,4.41],[56.25,4.48],[56.58,4.47],[58.24,4.08],[58.27,4.38],[58.5,4.49],[60.0,3.83],[60.0,3.17],[58.5,2.51],[58.27,2.62],[58.24,2.92],[56.39,2.5],[56.17,2.59],[56.14,2.92],[54.3,2.5],[54.07,2.59],[54.05,2.92],[52.22,2.5],[51.99,2.59],[51.97,2.89],[50.13,2.89],[50.13,0.0],[49.59,0.05],[49.39,0.17],[49.25,0.33],[49.0,1.0],[48.67,1.39],[48.21,1.66],[47.68,1.75],[0.0,1.75],[0.0,5.25],[47.68,5.25],[48.21,5.34],[48.67,5.6],[49.0,6.0],[49.25,6.66],[49.39,6.83],[49.59,6.95],[50.13,7.0],[50.13,4.1],[51.97,4.1],[51.99,4.41],[52.22,4.5]]]};
function extruded(loops,length){
  const paths=loops.map(r=>r.map(([z,y])=>new THREE.Vector2(-z/1000,y/1000)));
  const shape=new THREE.Shape(paths[0]);
  shape.holes=paths.slice(1).map(l=>new THREE.Path(l));
  return new THREE.ExtrudeGeometry(shape,{depth:length/1000,bevelEnabled:false}).rotateY(Math.PI/2);
}
function garment(h){
  const layers=[[0,12,8],[42,180,13],[84,210,22],[250,195,27],[h-42,174,31],[h,186,29]];
  const points=[],indices=[];
  for(const [j,[y,w,r]] of layers.entries())for(let i=0;i<16;i++){
    const a=2*Math.PI*i/16;
    points.push(r*Math.cos(a)/1000,-y/1000,w*Math.sin(a)/1000);
    const k=j*16+i,l=j*16+(i+1)%16;
    if(j)indices.push(k,l,l-16,k,l-16,k-16);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));geo.setIndex(indices);geo.computeVertexNormals();return geo;
}
export function buildContents(factory,group,plan,metal,ghost){
  const motions=[],lifts=[];
  for(const e of plan.contents){
    const row=plan.runs[e.row],g=e.clear,d=e.depth,y=e.y,[,,c,s]=row.basis,angle=-Math.atan2(s,c);
    const item=e.row+'-'+e.bay+'-'+e.index;
    const add=(id,make,x,h,z,color=metal,kind='frame',move=0,tilt=0)=>{
      const key='pa02-fill/'+id,geo=factory.acquire(key,make);
      const at=paPoint(row,e.start+x,e.z+z);
      const m=factory.mesh(group,'frame',geo,key,at.x-plan.W/2,h,at.z-plan.D/2,null,ghost);
      m.rotation.set(tilt,angle,0,'YXZ');
      m.userData.modus={kind,color,door:-1,home:m.position.x};
      m.userData.paElement=item;
      if(move)motions.push({m,dir:new THREE.Vector3(-s,0,c),at:m.position.clone(),item,distance:e.travel/1000,move});
      return m;
    };
    const box=(x,h,z,w,t,l,color=metal,kind='frame',move=0,tilt=0)=>
      add([w,t,l],()=>new THREE.BoxGeometry(w/1000,t/1000,l/1000),x,h,z,color,kind,move,tilt);
    const section=(id,x,h,z,l,rev=false)=>{
      const loops=sections[id],w=Math.max(...loops[0].map(p=>p[0])),t=Math.max(...loops[0].map(p=>p[1]));
      add([id,l,rev],()=>extruded(loops.map(a=>a.map(([u,v])=>[rev?w-u:u,t-v])),l),x,h,z);
    };
    for(const a of e.parts){
      const t=a.tilt,cos=Math.cos(t),sin=Math.sin(t);
      const center=[a.x+a.w/2,a.y+(a.h*cos-a.d*sin)/2,a.z+(a.h*sin+a.d*cos)/2];
      if(a.material.id){
        const {w,h,d,axis}=a;
        const m=add(['laminate',w,h,d,axis],()=>{
          const geo=new THREE.BoxGeometry(w/1000,h/1000,d/1000);
          physicalPanelUV(geo,{x:w,y:h,z:d},axis==='flat'?'x':'y');return geo;
        },...center,a.material.color,'board',a.drawer,t);
        m.userData.modus.variant=a.material.id;
      }else box(...center,a.w,a.h,a.d,a.material.color,a.glass?'glass':'board',a.drawer,t);
    }
    if(e.kind==='frame'){
      const back=(d-e.frameDepth)/2;
      section('PK 01',5.5,y,back,g-11);section('PK 02',5.5,y,back+e.frameDepth-22,g-11,true);
      for(const x of [3,g-3])box(x,y+29.25,d/2,5,58.5,e.frameDepth);
    }else if(paShelves.includes(e.kind)||e.kind==='trousers'){
      const h=e.kind==='trousers'?e.hi-18:y,tilt=e.parts[0].tilt;
      for(const side of [1,-1]){
        const x=side===1?0:g;
        box(x+side*12.5,h-1.5,d/2,25,3,160,metal,'frame',0,tilt);
        box(x+side*1.5,h-30,d/2,3,53,22);
        if(e.kind==='glass')box(x+side*9.5,h+e.t+3.5,d/2,19,3,160);
      }
      if(e.stop){
        const dist=d/2-e.inset,py=y-dist*Math.sin(tilt)+e.t*Math.cos(tilt),pz=d/2+dist*Math.cos(tilt)+e.t*Math.sin(tilt);
        add(['PO',e.stop],()=>extruded(sections.PO.map(loop=>loop.map(([u,v])=>[v-3.5,50-u])),e.stop),
          (g-e.stop)/2,py,pz,metal,'frame',0,tilt);
      }
    }else if(paRods.includes(e.kind)){
      section(e.kind==='oval'?'TR 01':'TP',(g-e.span)/2,y-15,d/2-7.5,e.span);
      for(const x of [1.5,g-1.5])box(x,y,d/2,3,48,21);
      if(e.drop){
        const n=Math.max(1,Math.min(11,Math.floor(g/87)));
        for(let i=0;i<n;i++){
          const x=g*(i+1)/(n+1),len=e.drop-56-(i%3)*15;
          box(x,y-20,d/2,3,74,3,'#9b9d96');
          add(['clothes',len],()=>garment(len),x,y-56,d/2,['#9da9b4','#d4c6b8','#a1b7b2','#506471','#f1eada'][i%5],'cloth');
        }
      }
    }
    if(e.support==='K 46')for(const x of [6.25,g-6.25])box(x,e.hi-80,d/2,12.5,38,46);
    if(e.runner){
      for(const face of e.parts.filter(a=>a.drawer&&a.axis==='front'&&a.name.startsWith('Фасад'))){
        const h=face.y+face.h/2,l=e.runner.length,ball=e.rail==='ball';
        for(const x of [ball?37.25:52,ball?g-37.25:g-52]){
          box(x,face.y+(ball?78.5:35),face.z-(e.rail==='push'?4:0)-l/2,ball?13.5:24,ball?45:13,l,'#9b9d96');
        }
        if(e.grip){
          const depth=e.grip.depth;
          for(const sign of [-1,1])box(g/2+sign*e.grip.pitch/2,h,d+depth/2-4,9,10,depth-8,'#535856','rail',face.drawer);
          box(g/2,h,d+depth-4,e.grip.length,e.handle==='79080'?10:17.5,8,e.handle==='79080'?'#adb3b4':'#292d2c','rail',face.drawer);
        }
      }
    }
    if(e.elite){
      const {width:w,h}=e.elite,x=(g-w)/2,low=y+30,z=d-241.5;
      for(const side of [x+12,g-x-12]){
        box(side,low+12,z,24,24,483);
        box(side,low+h-6,z,18,12,483,metal,'rail',1);
      }
      for(const a of [z-235,z+235])for(const v of [10,h/2,h-6])box(g/2,low+v,a,w-24,8,7,metal,'rail',1);
      for(let u=35;u<w-25;u+=42){
        box(x+u,low+9,z,5,5,470,metal,'rail',1);
        for(const a of [z-235,z+235])box(x+u,low+h/2,a,5,h-8,5,metal,'rail',1);
      }
    }
    if(e.variant&&meshReady(factory,shapes)){
      const v=fittings[e.variant],delta=v.span?e.cabinet.inner-v.reference:0;
      const [x,h,z]=e.mount.map((n,i)=>n-v.anchor[i]);
      for(const [i,t] of shapes.models[e.variant].entries()){
        const mesh=add(['kit',e.variant,i,t.stretch?delta:0],()=>originalMesh(t,delta,v.pitch),x+(t.f||0)*delta,h,z,
          t.color==='chrome'?'#aab0b1':'#353f3f','rail',e.kind==='trousers'&&i===1?1:0);
        if(e.kind==='lift'&&i>=2)lifts.push({mesh,item,i,angle,position:mesh.position.clone()});
      }
    }
  }
  group.paOpen=(amount,id=null,drawer=1)=>{
    // The VENTO bases stay bolted to the sides. The pull hangs vertically
    // while the arms pivot around their lower axis. Preview, not a CNC datum.
    for(const {mesh,item,i,angle,position} of lifts){
      const theta=id&&item!==id?0:amount*Math.PI/2;
      const pivot=new THREE.Vector3(0,.242,.236);
      const delta=i===5?new THREE.Vector3(0,.625*(Math.cos(theta)-1),.625*Math.sin(theta)):
        pivot.clone().sub(pivot.clone().applyAxisAngle(new THREE.Vector3(1,0,0),theta));
      mesh.position.copy(position).add(delta.applyAxisAngle(new THREE.Vector3(0,1,0),angle));
      mesh.rotation.set(i===5?0:theta,angle,0,'YXZ');
    }
    for(const a of motions)a.m.position.copy(a.at).addScaledVector(a.dir,(!id||id===a.item)&&a.move===drawer?amount*a.distance:0);
  };
}
