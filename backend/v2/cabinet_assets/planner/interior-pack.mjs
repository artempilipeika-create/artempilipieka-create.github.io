import {PROPS} from './interior-catalog.mjs';

// Each web mesh is a position/colour stream (6 x uint8) and uint16 indices.
// Named records can be reordered without changing a living project's geometry.
const MAGIC=0x3149464d;
export function encodePack(entries){
  let bytes=8;
  for(const [id,m] of entries){
    if(!Object.hasOwn(PROPS,id)||id.length>15||m.vertices.length%6||m.faces.length%3)throw Error('Invalid interior asset');
    bytes+=24+m.vertices.byteLength+m.faces.byteLength;
  }
  const raw=new ArrayBuffer(bytes),view=new DataView(raw),u8=new Uint8Array(raw);
  view.setUint32(0,MAGIC,true);view.setUint32(4,entries.size,true);
  let p=8;
  for(const [id,m] of entries){
    u8.set(new TextEncoder().encode(id),p);
    view.setUint32(p+16,m.vertices.length/6,true);view.setUint32(p+20,m.faces.length,true);
    p+=24;u8.set(m.vertices,p);p+=m.vertices.byteLength;
    new Uint16Array(raw,p,m.faces.length).set(m.faces);p+=m.faces.byteLength;
  }
  return raw;
}
export function readPack(raw){
  const v=new DataView(raw),n=v.getUint32(4,true),map=new Map();
  if(v.getUint32(0,true)!==MAGIC||n>Object.keys(PROPS).length||raw.byteLength>24*1024*1024)throw Error('Invalid interior pack');
  let p=8;
  for(let i=0;i<n;i++){
    const id=new TextDecoder().decode(new Uint8Array(raw,p,16)).split('\0')[0];
    const count=v.getUint32(p+16,true),length=v.getUint32(p+20,true);p+=24;
    if(!Object.hasOwn(PROPS,id)||map.has(id)||count<3||count>65535||length<3||length%3||length>600000)throw Error('Invalid mesh');
    const vertices=new Uint8Array(raw,p,6*count);p+=vertices.byteLength;
    const faces=new Uint16Array(raw,p,length);p+=faces.byteLength;
    if(faces.some(x=>x>=count))throw Error('Invalid indices');
    map.set(id,{vertices,faces});
  }
  if(p!==raw.byteLength)throw Error('Unexpected mesh data');
  return map;
}

// Cluster original vertices in physical space. Preserve the average sampled
// colour and silhouette of every occupied cell. No external conversion service.
export function simplify(positions,colors,indices,res=58){
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<positions.length;i++){
    const a=i%3,x=positions[i];lo[a]=Math.min(lo[a],x);hi[a]=Math.max(hi[a],x);
  }
  const size=hi.map((x,i)=>x-lo[i]);
  if(!size.every(x=>Number.isFinite(x)&&x>0))throw Error('Пустая геометрия');
  const scale=size.map(x=>Math.max(12,Math.round(res*x/Math.max(...size))));
  const cells=new Map(),vertices=new Float64Array(65535*7),map=new Uint16Array(positions.length/3);
  for(let i=0;i<positions.length;i+=3){
    const x=(positions[i]-lo[0])/size[0],y=(positions[i+1]-lo[1])/size[1],z=(positions[i+2]-lo[2])/size[2];
    const key=Math.round(x*scale[0])+128*Math.round(y*scale[1])+16384*Math.round(z*scale[2]);
    let j=cells.get(key);
    if(j==null){
      j=cells.size;
      if(j>=23000&&res>18)return simplify(positions,colors,indices,Math.floor(res*.8));
      if(j>=65535)throw Error('Слишком много вершин');
      cells.set(key,j);
    }
    map[i/3]=j;const k=j*7;
    vertices[k]+=x*255;vertices[k+1]+=y*255;vertices[k+2]+=z*255;
    for(let d=0;d<3;d++)vertices[k+3+d]+=colors[i+d];
    vertices[k+6]++;
  }
  const packed=new Uint8Array(cells.size*6);
  for(let i=0;i<cells.size;i++)for(let d=0;d<6;d++)packed[i*6+d]=Math.round(vertices[i*7+d]/vertices[i*7+6]);
  const tri=[],seen=new Set();
  for(let i=0;i<indices.length;i+=3){
    const a=map[indices[i]],b=map[indices[i+1]],c=map[indices[i+2]];
    if(a===b||b===c||a===c)continue;
    const l=Math.min(a,b,c),r=Math.max(a,b,c),key=l*4294967296+(a+b+c-l-r)*65536+r;
    if(seen.has(key))continue;
    seen.add(key);tri.push(a,b,c);
  }
  if(!tri.length)throw Error('Нет граней');
  return {vertices:packed,faces:new Uint16Array(tri)};
}
