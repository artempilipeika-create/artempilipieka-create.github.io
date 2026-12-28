import {localPoint,worldPoint} from './blank-bindings.mjs';
import {bankSupportKey,returnSide} from './wardrobe-layout.mjs';
import {endMethod} from './case-fasteners.mjs';
import {railSeat} from './wardrobe-hinge-fit.mjs';
import {metalTravel} from './workshop-drawer-kits.mjs';
import {fixedShelfScheme} from './shelf-choices.mjs';

const near=(x,y)=>Math.abs(x-y)<.01;
const sides=['left','right'];
const hasReturn=b=>b?.coupeReturn||b?.swingReturn&&b.hingeInsetMm;

// All coordinates are in the assembled cabinet's local axes. Use the same
// drilling positions for the drawing, visible cams and native fragments.
function choose(lo,hi,target,allowed,label){
 const start=Math.round(Math.max(lo,Math.min(hi,target)));
 for(let delta=0;delta<=hi-lo+1;delta++){
  for(const p of [start-delta,start+delta])if(p>=lo&&p<=hi&&allowed(p))return p;
 }
 throw Error('Г-образная проставка · нет места для '+label+'. Проверьте высоту ниши, крепёж полок и расположение направляющих.');
}

export function returnJoints(items,existing,fittings,confirmats){
 const byId=new Map(items.map(p=>[p.item_id,p])),out=[];
 const groups=new Map();
 for(const it of items){
  const g=it.assistant_carcass;
  if(g?.spec.drawerBanks?.some(hasReturn)&&!groups.has(g.group_id))groups.set(g.group_id,g.spec);
 }
 for(const [id,s] of groups){
  const get=key=>byId.get(id+':'+key);
  const angle=get('left')?.rotation??0,at=p=>localPoint(p,angle);
  const members=items.filter(p=>p.assistant_carcass?.group_id===id);
  const occupied=existing.filter(j=>byId.get(j.host_blank_id)?.assistant_carcass?.group_id===id).map(j=>({
   host:j.host_blank_id,part:j.joined_panel_id,y:j.position.y,...at(j.position),kind:j.joint_part
  }));
  function joint(kind,host,part,x,y,z,yaw,roll=0,back=false){
   const stock=host.blank_thickness_mm;
   if(![16,18,25].includes(stock)&&!(kind!=='confirmat'&&stock>=18))
    throw Error('Г-образная проставка · проверьте толщину детали «'+host.name+'» для крепежа.');
   const [source_file,source_sha256]=(kind==='confirmat'&&confirmats[stock])||fittings[kind];
   out.push({name:source_file.slice(0,-5)+' · '+part.name,joint_part:kind,source_file,source_sha256,
    host_blank_id:host.item_id,joined_panel_id:part.item_id,position:{...worldPoint({x,z},angle),y},
    rotation:(angle+yaw)%360,joint_roll_deg:roll,...(back?{joint_back_face:true}:{}),elastic_resize:false});
   occupied.push({host:host.item_id,part:part.item_id,kind,x,y,z});
  }
  for(const [slot,bank] of s.drawerBanks.entries()){
   if(!hasReturn(bank))continue;
   const prefix='drawer-'+slot+'-';
   const rails=bank.faces.map((face,i)=>{
    const key=prefix+i+'-',floor=get(key+'bottom'),box=get(key+'side-left');
    const kit=floor?.drawer_kit&&metalTravel(floor);
    if(kit)return {bottom:kit.axis-24,top:kit.axis+24,front:kit.front,length:kit.length};
    if(!box)throw Error('Для проверки присадки проставки нужна боковина шуфляды.');
    const guide=face.guide??bank;
    const concealed=guide.railFamily==='concealed',push=concealed&&guide.opening==='push';
    return {...railSeat(bank,box),front:at(box).z+box.depth/2-(push?4:0),length:box.depth+(concealed?10:0)};
   });
   for(const side of sides){
    if(!returnSide(bank,side))continue;
    const width=bank.coupeReturn?(side==='left'?bank.coupeLeft:bank.coupeRight):(side==='left'?bank.spacerLeftMm:bank.spacerRightMm);
    if(!width)continue;
    const left=side==='left',sign=left?1:-1,hostKey=bankSupportKey(s,slot,side);
    const wall=get(hostKey),post=get(prefix+'spacer-'+side),nose=get(prefix+'spacer-'+side+'-nose');
    const error='Г-образная проставка '+(left?'слева':'справа')+' · проверьте прилегание планки, опоры и направляющих.';
    if(!wall||!post||!nose||[wall,post,nose].some(p=>(p.rotation??0)!==angle))throw Error(error);
    const edge=at(wall).x+sign*wall.width/2,x=at(post).x,z=at(nose).z;
    const bottom=post.elevation_mm,h=post.height,top=bottom+h,front=z-9;
    if(post.width!==18||nose.width!==width||nose.depth!==18||nose.height!==h||nose.elevation_mm!==bottom||
       !near(at(nose).x,edge+sign*width/2)||!near(x,edge+sign*(width-9))||!near(at(post).z+post.depth/2,front)||
       bottom<wall.elevation_mm||top>wall.elevation_mm+wall.height||Math.abs(z-at(wall).z)+9>wall.depth/2+.01||
       rails.some(r=>r.front>front+.01||r.front-r.length<front-post.depth-.01))throw Error(error);

    // Both members of each pair enter the FRONT edge of the post. They
    // share an insertion axis so the post can slide onto the fixed strip.
    // Move the entire 32 mm pair out of the guide and its mounting screws.
    const inset=Math.min(80,Math.floor(h/4)),postYs=[];
    for(const dir of [1,-1]){
     const offsets=[0,dir*32];
     const y=choose(14,h-14,dir===1?inset:h-inset,v=>offsets.every(d=>{
      const a=v+d;
      return a>=14&&a<=h-14&&postYs.every(b=>Math.abs(a-b)>=18)&&
       rails.every(r=>bottom+a<r.bottom-9||bottom+a>r.top+9);
     }),'двух пар «эксцентрик и шкант» между планкой и опорой');
     for(const d of offsets){
      postYs.push(y+d);
      joint(d?'dowel':'cam',nose,post,x,bottom+y+d,front,left?90:270,left?180:0,true);
     }
    }
    const visible=endMethod(s,'confirmat',hostKey)==='cam_dowel',wallYs=[];
    for(const dir of [1,-1]){
     const offsets=visible?[0,dir*32]:[0];
     const y=choose(14,h-14,dir===1?inset:h-inset,v=>offsets.every(d=>{
      const a=v+d;
      return a>=14&&a<=h-14&&wallYs.every(b=>Math.abs(a-b)>=18)&&
       (width>=65||postYs.every(b=>Math.abs(a-b)>=15))&&
       occupied.every(p=>p.host!==wall.item_id||Math.hypot(p.y-bottom-a,p.z-z)>=12);
     }),'крепления лицевой планки к стойке');
     for(const d of offsets){
      wallYs.push(y+d);
      joint(visible?(d?'dowel':'cam'):'confirmat',wall,nose,edge,bottom+y+d,z,0,left?0:180,true);
     }
    }
    // Keep both ends of the strip free. Only the post is screwed through
    // the horizontals. Stagger opposing seats on shared shelves.
    for(const [y,dir] of [[bottom,1],[top,-1]]){
     // MS shelves can be set back farther than the drawer face. Only
     // the post needs to bear on them. The strip has no vertical pins.
     const supportFront=bank.coupeReturn?front:z+9;
     const horizontal=members.find(p=>p.blank_axis==='horizontal'&&(p.rotation??0)===angle&&
      (p===get('bottom')||fixedShelfScheme(p))&&near(p.elevation_mm+(dir===1?p.height:0),y)&&
      Math.abs(x-at(p).x)+9<=p.width/2+.01&&supportFront<=at(p).z+p.depth/2+.01&&
      (bank.coupeReturn?front-post.depth:z-9)>=at(p).z-p.depth/2-.01);
     if(!horizontal)throw Error('Г-образная проставка · '+(dir===1?'снизу':'сверху')+' нужна закреплённая горизонтальная деталь под '+(bank.coupeReturn?'опорой направляющих.':'обеими частями.'));
     const clear=(cx,cz)=>occupied.every(p=>{
      if(p.host===horizontal.item_id)return Math.hypot(cx-p.x,cz-p.z)>=14;
      if(p.part!==horizontal.item_id)return true;
      // The shelf's cam is 34 mm from its mating edge.
      const dx=Math.abs(cx-p.x),dz=Math.abs(cz-p.z);
      if(p.kind==='cam'&&Math.hypot(dx-34,dz)<13)return false;
      return dx>=(p.kind==='dowel'?30:41)||dz>=10;
     });
     for(const target of [70,post.depth-70]){
      const depth=choose(50,post.depth-25,target,v=>clear(x,front-v)&&
        Math.abs(front-v-at(horizontal).z)+10<=horizontal.depth/2&&
        rails.every(r=>r.bottom>y+34||r.top<y-34||Math.abs(front-v-(r.front-37))>10),'конфирматов опоры');
      joint('confirmat',horizontal,post,x,y,front-depth,0,dir*90);
     }
    }
   }
  }
 }
 return out;
}
