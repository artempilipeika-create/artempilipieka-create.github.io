'use strict';
// Local GLB writer. Transforms in metres. Cameras, images of rooms, and prices are omitted.
const StudioGLB=(()=>{
 const {build,material,colors,posNames}=Furniture;
 const {presets,tex}=StudioDesign;
 function meshData(tube=false){
  const pos=[],norm=[],uv=[],indices=[];
  function face(p,n,coords=[[0,1],[1,1],[1,0],[0,0]]){
   const start=pos.length/3;
   for(let i=0;i<p.length;i++){
    pos.push(...p[i]);norm.push(...(Array.isArray(n[0])?n[i]:n));uv.push(...coords[i]);
    if(i>1)indices.push(start,start+i-1,start+i)
   }
  }
  if(tube){
   for(let i=0;i<24;i++){
    const a=2*Math.PI*i/24,b=a+Math.PI/12;
    const nv=r=>[0,Math.cos(r),Math.sin(r)],v=(x,r)=>[x,...nv(r).slice(1).map(x=>x*.5)];
    face([v(-.5,a),v(-.5,b),v(.5,b),v(.5,a)],[nv(a),nv(b),nv(b),nv(a)]);
    face([[.5,0,0],v(.5,a),v(.5,b)],[1,0,0]);face([[-.5,0,0],v(-.5,b),v(-.5,a)],[-1,0,0]);
   }
  }else{
   const pp=[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1],[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1]].map(p=>p.map(x=>x*.5));
   for(const [list,n] of [[[0,1,2,3],[0,0,1]],[[5,4,7,6],[0,0,-1]],[[1,5,6,2],[1,0,0]],[[4,0,3,7],[-1,0,0]],[[3,2,6,7],[0,1,0]],[[4,5,1,0],[0,-1,0]]])face(list.map(i=>pp[i]),n);
  }
  return {pos,norm,uv,indices}
 }
 async function file(s,getTexture=async u=>{
  const res=await fetch('/ui/studio/'+u);
  if(!res.ok)throw Error('texture');
  return new Uint8Array(await res.arrayBuffer());
 }){
  const parts=build(s), L=presets[s.type],enc=new TextEncoder();
  const {width,depth}=StudioDesign.dimensions(s),height=StudioDesign.fullHeight(s);
  const model={asset:{version:'2.0',generator:'Martin Forest / Designer Studio'},scene:0,scenes:[{name:L.name,nodes:[0]}],nodes:[{name:'Martin Forest · '+L.name,children:[],extras:{designPreview:true,dimensionsMm:[width,height,depth],sections:s.sections.map(a=>[StudioDesign.sectionName(s,a),a.w])}}],meshes:[],materials:[],images:[],textures:[],bufferViews:[],accessors:[],buffers:[]};
  const chunks=[];let size=0;
  function append(arr,target){
   const bytes=new Uint8Array(arr.buffer,arr.byteOffset,arr.byteLength);
   const id=model.bufferViews.push({buffer:0,byteOffset:size,byteLength:bytes.length,...(target?{target}:{})})-1;
   chunks.push(bytes);const pad=(4-bytes.length%4)%4;if(pad)chunks.push(new Uint8Array(pad));size+=bytes.length+pad;
   return id;
  }
  function access(values,dim,index=false,bounds=false){
   const bufferView=append(index?new Uint16Array(values):new Float32Array(values),index?34963:34962);
   const row={bufferView,componentType:index?5123:5126,count:values.length/dim,type:dim===1?'SCALAR':'VEC'+dim};
   if(bounds){row.min=[-.5,-.5,-.5];row.max=[.5,.5,.5]}
   return model.accessors.push(row)-1
  }
  const geo=[false,true].map(t=>{
   const g=meshData(t);
   return {attributes:{POSITION:access(g.pos,3,false,true),NORMAL:access(g.norm,3),TEXCOORD_0:access(g.uv,2)},indices:access(g.indices,1,true)};
  });
  const matIds={},meshes={},nodeGroups={};
  for(const m of new Set(parts.map(p=>p.m))){
   const rgb=colors[m].slice(1).match(/../g).map(v=>(parseInt(v,16)/255)**2.2);
   const pbr={baseColorFactor:[...rgb,1],metallicFactor:[5,6,7,10].includes(m)?(m===5?.78:.54):0,roughnessFactor:m===5?.1:m<5?.56:.35};
   if(m<5){
    const url=tex[m][0],image=await getTexture(url);
    const source=model.images.push({mimeType:url.endsWith('png')?'image/png':'image/jpeg',bufferView:append(image),name:tex[m][1]})-1;
    pbr.baseColorTexture={index:model.textures.push({source})-1};pbr.baseColorFactor=[1,1,1,1];
   }
   matIds[m]=model.materials.push({name:material(m),pbrMetallicRoughness:pbr})-1;
  }
  for(const b of parts){
   const tube=b.kind==='rail'?1:0,key=b.m+'-'+tube,group=b.door!==null?20+b.door:b.group;
   if(meshes[key]===undefined)meshes[key]=model.meshes.push({name:material(b.m),primitives:[{...geo[tube],material:matIds[b.m]}]})-1;
   if(nodeGroups[group]===undefined){
    const name=group<s.sections.length?(group+1)+' · '+StudioDesign.sectionName(s,s.sections[group]):b.door!==null?posNames[b.door]+' дверь':group>=7?'Верхний шкаф '+(group-6):'Общие детали';
    const id=model.nodes.push({name,children:[]})-1;nodeGroups[group]=id;model.nodes[0].children.push(id)
   }
   const dimensions=[b.w,b.h,b.d],id=model.nodes.push({name:b.name,mesh:meshes[key],scale:dimensions.map(a=>a/1000),
    translation:[(b.x+b.w/2-width/2)/1000,(b.y+b.h/2)/1000,(b.z+b.d/2-depth/2)/1000]})-1;
   model.nodes[nodeGroups[group]].children.push(id)
  }
  if(!model.images.length){delete model.images;delete model.textures}
  model.buffers.push({byteLength:size});
  const body=enc.encode(JSON.stringify(model)),space=(4-body.length%4)%4,jsonBytes=body.length+space,len=28+jsonBytes+size;
  const bytes=new Uint8Array(len),view=new DataView(bytes.buffer);
  const u=(off,n)=>view.setUint32(off,n,true);
  u(0,0x46546c67);u(4,2);u(8,len);u(12,jsonBytes);u(16,0x4e4f534a);
  bytes.set(body,20);bytes.fill(32,20+body.length,20+jsonBytes);
  u(20+jsonBytes,size);u(24+jsonBytes,0x004e4942);
  let ptr=28+jsonBytes;for(const chunk of chunks){bytes.set(chunk,ptr);ptr+=chunk.length}
  return bytes
 }
 return {file}
})();
if(typeof module!=='undefined')module.exports=StudioGLB;
