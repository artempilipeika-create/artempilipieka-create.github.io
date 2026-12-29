import * as THREE from './vendor/three.module.js';
import {ROOM_STYLES} from './room-styles.mjs';

// Wall shell UVs are in metres. Use the same tiling and seed in every shot.
function wallPattern(key){
  if(!['loft','classic','lux'].includes(key))return null;
  const c=document.createElement('canvas');
  c.width=512;c.height=key==='classic'?1024:512;
  const g=c.getContext('2d');
  let seed=217;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  g.fillStyle=ROOM_STYLES[key].wall;g.fillRect(0,0,c.width,c.height);
  if(key==='loft'){
    g.fillStyle='#b8aa9b';g.fillRect(0,0,512,512);
    for(let row=0;row<16;row++)for(let col=-1;col<4;col++){
      const x=col*128+row%2*64+2,y=row*32+2;
      g.fillStyle=['#a96346','#8e5342','#b57255','#9e5e47','#a96d56'][Math.floor(rand()*5)];
      g.fillRect(x,y,124,28);
      g.fillStyle='rgba(55,28,12,.24)';g.fillRect(x,y,124,2);
      g.fillStyle='rgba(255,235,205,.2)';g.fillRect(x,y+26,124,2);
    }
  }else if(key==='classic'){
    for(const [y,h] of [[54,606],[725,255]]){
      for(const [inset,colour] of [[0,'#788f97'],[3,'#d9e3e3'],[7,'#c9d8d8'],[12,'#8ba0a2'],[15,'#d5e0e0']]){
        g.strokeStyle=colour;g.lineWidth=4;g.strokeRect(38+inset,y+inset,436-2*inset,h-2*inset);
      }
    }
    g.fillStyle='#839999';g.fillRect(0,695,512,5);
    g.fillStyle='#dae5e5';g.fillRect(0,685,512,10);
  }else{
    for(let n=0;n<16;n++){
      g.beginPath();let x=rand()*512;
      for(let y=0;y<=512;y+=4){
        x+=rand()*14-4;g.lineTo(x,y);
      }
      g.strokeStyle=n%4?'rgba(147,196,176,.17)':'rgba(252,232,193,.47)';
      g.lineWidth=.3+rand();g.stroke();
    }
  }
  const pixels=g.getImageData(0,0,c.width,c.height);
  for(let i=0;i<pixels.data.length;i+=4){
    const grain=(rand()-.5)*(key==='loft'?45:7);
    for(let n=0;n<3;n++)pixels.data[i+n]+=grain;
  }
  g.putImageData(pixels,0,0);
  const map=new THREE.CanvasTexture(c);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  map.wrapS=map.wrapT=key==='lux'?THREE.MirroredRepeatWrapping:THREE.RepeatWrapping;
  map.repeat.set(...(key==='classic'?[1/1.26,1/2.75]:key==='loft'?[1/1.04,1/1.2]:[.5,.5]));
  return map;
}

// Only the visual room shell is swapped. The original materials remain alive
// (including pending texture loads), so a reset restores those exact instances.
export class RoomStyleView{
  constructor(){this.patterns=new Map();this.undo=[];}
  reset(){
    for(const restore of this.undo)restore();
    this.undo.length=0;
  }
  dispose(){
    this.reset();
    for(const texture of this.patterns.values())texture?.dispose();
    this.patterns.clear();
  }
  material(mesh){
    const original=mesh.material,copy=original.clone();
    copy.onBeforeCompile=original.onBeforeCompile;
    copy.customProgramCacheKey=original.customProgramCacheKey;
    this.undo.push(()=>{mesh.material=original;copy.dispose();});
    mesh.material=copy;
    return copy;
  }
  apply(surfaces,key){
    this.reset();
    if(!surfaces||key==='project'||!Object.hasOwn(ROOM_STYLES,key))return;
    const style=ROOM_STYLES[key];
    if(!this.patterns.has(key))this.patterns.set(key,wallPattern(key));
    const pattern=this.patterns.get(key);
    for(const wall of surfaces.walls){
      const m=this.material(wall);
      m.color.set(pattern?'#ffffff':style.wall);
      m.map=pattern;
      if(pattern&&key!=='lux'){m.bumpMap=pattern;m.bumpScale=.003;}
      m.roughness=key==='lux'?.31:.89;
      for(const child of wall.children){
        if(!child.userData.visualOnly||!child.visible)continue;
        this.undo.push(()=>{child.visible=true;});
        child.visible=false;
      }
    }
    for(const floor of [surfaces.roomFloorBase,surfaces.clientFloor]){
      if(!floor)continue;
      const m=this.material(floor);
      if(key==='minimal'){m.map=null;m.vertexColors=false;m.roughness=.83;}
      m.color.set(style.floor);
    }
  }
}
