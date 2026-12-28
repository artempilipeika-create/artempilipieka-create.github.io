import {localPoint,worldPoint} from './blank-bindings.mjs';
import {nativeCarcassJoints} from './carcass-joints.mjs';
import {nativeShelfSupports} from './sekura.mjs';
import {panelFeet,feetCatalogue} from './wardrobe-feet.mjs';
import {centralFoot} from './decor-feet.mjs';
import {doorHinges} from './wardrobe-hinges.mjs';
import {hingeProduct} from './wardrobe-hinge-layout.mjs';
import {openingPoints} from './panel-openings.mjs';
import {fastenerFace,rodAxes} from './room-access.mjs';

// Project existing fitting axes into the panel's machining coordinates.
// A zero radius denotes an axis only. This check is not a drilling program.
export function mountingMarks(items){
 const marks=new Map(),index=new Map(items.map(item=>[item.item_id,item])),unchecked=new Set();
 const add=(id,point,name,r=0,edge=false)=>{
  const panel=index.get(id);if(!panel||!point)return;
  const {x,z}=localPoint({x:point.x-panel.x,z:point.z-panel.z},panel.rotation);
  const W=panel.blank_width_mm,L=panel.blank_length_mm,y=point.y-panel.elevation_mm;
  let uv={side:[z+W/2,y],horizontal:[z+W/2,x+L/2],front:[x+W/2,y],back:[W-y,x+L/2]}[panel.blank_axis];
  if(!uv||!uv.every(Number.isFinite))return;
  if(edge&&panel.blank_axis==='horizontal')uv[1]=Math.max(0,Math.min(L,uv[1]));
  const [u,v]=uv;if(u<-.01||u>W+.01||v<-.01||v>L+.01)return;
  if(!marks.has(id))marks.set(id,[]);
  marks.get(id).push({u,v,r,name});
 };
 for(const [get,name] of [[nativeCarcassJoints,'крепёж корпуса'],[nativeShelfSupports,'полкодержатели']]){
  try{
   for(const p of get(items,{checkOpposing:false})){
    add(p.host_blank_id,p.position,name,p.joint_part==='dowel'?4:p.joint_part==='confirmat'?5:p.shelf_blank_id?2.5:0);
    add(p.joined_panel_id??p.shelf_blank_id,p.position,name,0,!!p.shelf_blank_id);
    if(p.joint_part==='cam'){
     const face=fastenerFace(p,index.get(p.joined_panel_id),index.get(p.host_blank_id));
     if(face)add(p.joined_panel_id,face.q,'чашка эксцентрика Ø15',7.5);
     else unchecked.add('чашки эксцентриков');
    }
   }
  }catch{unchecked.add(name);}
 }
 try{
  for(const axis of rodAxes(items))add(axis.host_blank_id,axis.position,'держатель штанги '+axis.article);
 }catch{unchecked.add('держатели штанг');}
 for(const item of items){
  const meta=item.assistant_carcass;
  if(!meta?.spec)continue;
  const s=meta.spec,key=item.item_id.slice(meta.group_id.length+1);
  if(s.feet)try{
   const leg=feetCatalogue.find(f=>f.article===s.feet.article);
   for(const ft of panelFeet(item,items)){
    const off=worldPoint(ft,item.rotation),def=ft.centre?centralFoot(leg.height):leg;
    add(item.item_id,{x:item.x+off.x,z:item.z+off.z,y:item.elevation_mm},'опора '+def.article,
        def.category==='end'?def.diameter/2:def.radius??0);
   }
  }catch{unchecked.add('опоры');}
  if(item.blank_axis==='front'&&s.front&&/^door-/.test(key))try{
   const fit=hingeProduct(s.front,key);
   if(!fit.plate?.pilots?.length){unchecked.add('петли');continue;}
   for(const h of doorHinges(item,items)){
    for(const [dz,dy] of fit.plate.pilots){
     const delta=worldPoint({x:0,z:-dz},h.rotation);
     add(h.host_blank_id,{x:h.position.x+delta.x,y:h.position.y+dy,z:h.position.z+delta.z},'планка петли '+fit.plate.sku,1);
    }
   }
  }catch{unchecked.add('петли');}
 }
 return {marks,unchecked};
}

export function previewMounts(built,part){
 if(!built?.parts?.length)return {points:[],unchecked:[]};
 const group_id=part.item.item_id.slice(0,-part.key.length-1);
 const items=built.parts.map(p=>({...p.item,assistant_carcass:{spec:built.spec,group_id}}));
 const {marks,unchecked}=mountingMarks(items);
 return {points:marks.get(part.item.item_id)??[],unchecked:[...unchecked]};
}

export function hitOpening(points,{u,v,r=0}){
 let inside=false;
 for(let i=0;i<points.length;i++){
  const [x,y]=points[i],[a,b]=points[(i+1)%points.length],dx=a-x,dy=b-y;
  const t=Math.max(0,Math.min(1,((u-x)*dx+(v-y)*dy)/(dx*dx+dy*dy||1)));
  if(Math.hypot(u-x-t*dx,v-y-t*dy)<=r+.00001)return true;
  if((y>v)!==(b>v)&&u<x+dx*(v-y)/dy)inside=!inside;
 }
 return inside;
}

const mm=x=>String(+x.toFixed(2)).replace('.',',');
export function openingWarning(item,op,marks){
 if(!marks?.length)return '';
 const contour=openingPoints(op,item.blank_width_mm,item.blank_length_mm);
 const hits=marks.filter(m=>hitOpening(contour,m));if(!hits.length)return '';
 const list=hits.slice(0,3).map(p=>p.name+' · X '+mm(p.u)+' · Y '+mm(p.v)+' мм');
 return 'Проверьте пересечение выреза с крепежом. '+list.join(' / ')+(hits.length>3?' и ещё '+(hits.length-3):'')+'.';
}
export function openingAlerts(items){
 const groups=new Map(),alerts=[];
 for(const item of items)if(item.blank_cutouts?.length&&item.assistant_carcass)
  groups.set(item.assistant_carcass.group_id,[]);
 if(!groups.size)return alerts;
 for(const item of items)groups.get(item.assistant_carcass?.group_id)?.push(item);
 for(const group of groups.values()){
  const {marks,unchecked}=mountingMarks(group);
  for(const item of group){
   for(const [i,op] of (item.blank_cutouts??[]).entries()){
    const warning=openingWarning(item,op,marks.get(item.item_id));
    if(warning)alerts.push({item,message:item.name+' · вырез '+(i+1)+'. '+warning});
   }
  }
  if(unchecked.size)alerts.push({item:group.find(i=>i.blank_cutouts?.length),
   message:'Сверьте вручную пересечения с вырезами. Не удалось проверить все оси · '+[...unchecked].join(', ')+'.'});
 }
 return alerts;
}
