import {magnet,screenKey as isScreen,railKey,fixing,centers} from './hood-fixings.mjs';
import {localPoint,worldPoint} from './blank-bindings.mjs';

// Two fittings per bearing edge. Directions point from the
// outer face of the host towards the end grain of the joined board.
const suffix=p=>p.item_id.slice(p.assistant_carcass.group_id.length+1);
const isPost=k=>/^vent-(mezz-)?(?:[lr]\d+|turn-[lr])$/.test(k);
const camEdge=(k,s)=>k==='hood-face'&&s.kitchenHood?.shieldMount?false:isScreen(k)&&fixing(s,k)?fixing(s,k)==='cam':!!s.kitchenHood?.construction&&(isScreen(k)||isPost(k)||/^hood-(left|right|face)$/.test(k));
const camSide=k=>/(?:right|r\d+|turn-r)$/.test(k)?-1:1;
export function ductJointPanel(p){
 const s=p.assistant_carcass?.spec;
 if(!s?.kitchenHood&&!s?.kitchenVent)return false;
 const k=suffix(p);
 if(isScreen(k)||railKey(k)||isPost(k)||/^hood-(left|right|face)$/.test(k))return true;
 if(/^shelf-(hood|vent)-/.test(k))return p.blank_shelf==='board/confirmat';
 return !!s.kitchenHood&&(/^(mezz-)?top$/.test(k)||k==='mezz-bottom'||s.topFit==='overlay'&&/^(left|right)$/.test(k));
}
const eps=.02;
function bounds(p){
 const {x,z}=localPoint(p,p.rotation||0),y=p.elevation_mm;
 return {p,lo:[x-p.width/2,y,z-p.depth/2],hi:[x+p.width/2,y+p.height,z+p.depth/2]};
}
function clearsCut(box,path){
 const cut=box.p.blank_vent;
 if(!cut)return true;
 // Project the whole screw into the cut plane, including its buried tip.
 const gap=(axis,center)=>Math.max(0,path.lo[axis]-center,center-path.hi[axis]);
 const side=box.p.blank_axis==='side',back=box.p.blank_axis==='back';
 const u=back?gap(1,box.hi[1]-cut.u):gap(2,box.lo[2]+cut.u);
 const v=side?gap(1,box.lo[1]+cut.v):gap(0,box.lo[0]+cut.v);
 return Math.hypot(u,v)>=cut.diameter/2+8;
}
function drill(at,axis,sign,t,cam){
 const a=at.slice(),b=at.slice();
 a[axis]-=sign*(cam?12:t);b[axis]+=sign*(cam?42:50-t);
 return {cam,lo:a.map((x,i)=>Math.min(x,b[i])),hi:a.map((x,i)=>Math.max(x,b[i]))};
}
function clearsOther(a,b){
 return Math.hypot(...a.lo.map((v,i)=>Math.max(0,v-b.hi[i],b.lo[i]-a.hi[i])))>=(a.cam||b.cam?16:12);
}
function edges(k,s){
 if(k==='hood-face'&&s.kitchenHood?.shieldMount)return [[1,1]];
 const rail=railKey(k);
 if(rail)return [[1,rail[1]==='top'?1:-1]];
 if(k==='left'||k==='right')return [[1,1]];
 if(k==='top'&&s.topFit==='overlay')return [];
 if(isPost(k)||isScreen(k)&&s.kitchenVent?.insertMount&&!s.kitchenHood)return [[1,-1],[1,1]];
 if(/^hood-(left|right)$/.test(k))return [[1,1]];
 const ends=[[0,-1],[0,1]];
 if(isScreen(k))ends.push([1,-1],[1,1]);
 if(k==='hood-face')ends.push([1,1]);
 return ends;
}

// The fragment origin is the rear left corner of the white body.
// Turn around its Z axis for the upper rail, keeping the keeper against the shield.
function addCatches(boxes,screen,mode,out,paths,strict){
 const {p,lo,hi}=screen,k=suffix(p),angle=p.rotation||0;
 const mount=centers(mode,p.width+2);
 for(const side of ['bottom','top']){
  const top=side==='top',sign=top?-1:1;
  const rail=boxes.find(b=>suffix(b.p)===k+'-rail-'+side);
  if(!rail||rail.p.rotation!==p.rotation||Math.abs(rail.hi[2]-lo[2])>eps||
    Math.abs(rail.lo[0]+1-lo[0])>eps||Math.abs(rail.hi[0]-1-hi[0])>eps||
    Math.abs(top?rail.hi[1]-hi[1]-1:lo[1]-rail.lo[1]-1)>eps||rail.p.height!==magnet.rail){
   if(strict)throw Error('Щит и бруски AKS смещены. Перестройте короб.');
   continue;
  }
  const y=top?rail.lo[1]:rail.hi[1],z=lo[2]-magnet.depth;
  for(const x of mount){
   const cx=rail.lo[0]+x,point=worldPoint({x:cx-sign*magnet.width/2,z},angle);
   out.push({name:'Магнит AKS 38440 с планкой · '+p.name,joint_part:'magnet',article:magnet.article,
    host_blank_id:rail.p.item_id,joined_panel_id:p.item_id,rotation:angle,...(top?{joint_roll_deg:180}:{}),
    position:{...point,y},elastic_resize:false,source_file:magnet.file,source_sha256:magnet.sha});
   // Reserve the screw axes in the rail, including the shank underneath the pilot.
   for(const dx of [-18.5,18.5])paths.push({lo:[cx+dx,y-(top?0:12),z+7],hi:[cx+dx,y+(top?12:0),z+7]});
  }
 }
}
export function ductJoints(items,strict=true){
 const groups=new Map(),out=[];
 for(const p of items){
  const g=p.assistant_carcass;
  if(!g?.spec.kitchenHood&&!g?.spec.kitchenVent)continue;
  if(!groups.has(g.group_id))groups.set(g.group_id,[]);
  groups.get(g.group_id).push(p);
 }
 for(const list of groups.values()){
  const boxes=list.map(bounds),paths=[];
  const selected=boxes.filter(b=>ductJointPanel(b.p)).sort((a,b)=>
   // Locate fasteners on the bored turn cheek before the adjacent plain posts.
   Number(!!b.p.blank_vent&&isPost(suffix(b.p))&&!!b.p.assistant_carcass.spec.kitchenHood?.shieldMount)-
   Number(!!a.p.blank_vent&&isPost(suffix(a.p))&&!!a.p.assistant_carcass.spec.kitchenHood?.shieldMount)||
   (a.p.blank_axis==='back')-(b.p.blank_axis==='back')||suffix(a.p).localeCompare(suffix(b.p),'en'));
  for(const b of selected){
   const k=suffix(b.p),mode=isScreen(k)&&fixing(b.p.assistant_carcass.spec,k);
   if(mode&&mode!=='cam')addCatches(boxes,b,mode,out,paths,strict);
  }
  for(const joined of selected){
   const {p,lo,hi}=joined,k=suffix(p),angle=p.rotation||0;
   if(isScreen(k)&&fixing(p.assistant_carcass.spec,k)?.startsWith('magnet'))continue;
   const face=p.blank_axis==='back',cam=camEdge(k,p.assistant_carcass.spec);
   const normal=face?-1:camSide(k);
   if(strict&&cam&&Math.min(hi[1]-lo[1],face?hi[0]-lo[0]:Infinity)<90)
    throw Error(p.name+' · для встречных эксцентриков требуется 90 мм. Измените высоту отвода.');
   for(const [axis,end] of edges(k,p.assistant_carcass.spec)){
    const sign=-end,seat=end<0?lo[axis]:hi[axis],along=face?1-axis:2,across=3-axis-along;
    const host=boxes.find(b=>b.p.rotation===p.rotation&&
     (suffix(b.p)==='hood-slide-top'?(k==='hood-face'):!(k==='hood-face'&&p.assistant_carcass.spec.kitchenHood?.shieldMount))&&b.p.blank_axis===(axis?'horizontal':'side')&&
     Math.abs((sign>0?b.hi:b.lo)[axis]-seat)<eps&&b.lo[across]<=lo[across]+eps&&
     b.hi[across]>=hi[across]-eps&&Math.min(hi[along],b.hi[along])-Math.max(lo[along],b.lo[along])>=40-eps);
    if(!host){
     if(!strict)continue;
     throw Error(p.name+' · нет опоры для крепежа. Перестройте канал.');
    }
    const t=host.p.blank_thickness_mm;
    const start=Math.max(lo[along],host.lo[along]),finish=Math.min(hi[along],host.hi[along]),span=finish-start;
    const inset=Math.min(50,Math.floor(span/4));
    for(const dir of [1,-1]){
     let fitted=false;
     for(let step=0;step<span;step++){
      const delta=inset+(step%2?1:-1)*Math.ceil(step/2);
      if(delta<10||delta>span/2-6)continue;
      const at=[];at[axis]=seat;at[across]=(lo[across]+hi[across])/2;
      at[along]=dir>0?start+delta:finish-delta;
      if(cam)at[across]=normal>0?hi[across]-9:lo[across]+9;
      const path=drill(at,axis,sign,t,cam);
      if(!clearsCut(host,path)||!clearsCut(joined,path)||!paths.every(b=>clearsOther(path,b)))continue;
      const point=worldPoint({x:at[0],z:at[2]},angle);
      // The native cup opens on local -Y, or on -Z for the face panel.
      // Reverse yaw at the opposite end so both cups open into the duct.
      if(cam)out.push({name:'Эксцентрик внутрь короба · '+p.name,joint_part:'cam',
       host_blank_id:host.p.item_id,joined_panel_id:p.item_id,...(face?{joint_back_face:true}:{}),
       rotation:(angle+(!face&&normal!==sign?180:0))%360,joint_roll_deg:axis?sign*90:sign>0?0:180,
       position:{...point,y:at[1]},elastic_resize:false});
      else out.push({name:'Конфирмат 7×50 · '+p.name,joint_part:'confirmat',host_blank_id:host.p.item_id,
       joined_panel_id:p.item_id,rotation:(angle+(!axis&&sign<0?180:0))%360,
       ...(axis?{joint_roll_deg:sign*90}:{}),position:{...point,y:at[1]},elastic_resize:false});
      paths.push(path);fitted=true;break;
     }
     if(!fitted&&strict)throw Error(p.name+' · крепёж пересекает вырез или встречную присадку. Измените размеры короба.');
    }
   }
  }
 }
 return out;
}
