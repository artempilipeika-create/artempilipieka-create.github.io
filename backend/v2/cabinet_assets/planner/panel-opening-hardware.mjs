import {localPoint,worldPoint} from './blank-bindings.mjs';
import {nativeCarcassJoints} from './carcass-joints.mjs';
import {nativeShelfSupports} from './sekura.mjs';
import {panelFeet,feetCatalogue} from './wardrobe-feet.mjs';
import {centralFoot} from './decor-feet.mjs';
import {doorHinges} from './wardrobe-hinges.mjs';
import {hingeProduct} from './wardrobe-hinge-layout.mjs';
import {openingWarning} from './panel-opening-checks.mjs';
export {hitOpening,openingWarning} from './panel-opening-checks.mjs';
import {fastenerFace,rodAxes} from './room-access.mjs';

// Project existing fitting axes into the panel's machining coordinates.
// A zero radius denotes an axis only. This check is not a drilling program.
export function mountingMarks(items){
 const marks=new Map(),index=new Map(items.map(item=>[item.item_id,item])),unchecked=new Set();
 const add=(id,point,name,r=0,edge=false,span=0)=>{
  const panel=index.get(id);if(!panel||!point)return;
  const {x,z}=localPoint({x:point.x-panel.x,z:point.z-panel.z},panel.rotation);
  const W=panel.blank_width_mm,L=panel.blank_length_mm,y=point.y-panel.elevation_mm;
  let uv={side:[z+W/2,y],horizontal:[z+W/2,x+L/2],front:[x+W/2,y],back:[W-y,x+L/2]}[panel.blank_axis];
  if(!uv||!uv.every(Number.isFinite))return;
  if(edge&&panel.blank_axis==='horizontal')uv[1]=Math.max(0,Math.min(L,uv[1]));
  const [u,v]=uv;if(u<-.01||u>W+.01||v<-.01||v>L+.01)return;
  if(!marks.has(id))marks.set(id,[]);
  const mark={u,v,r,name};
  // Side view of a fitting entering the short end of a shelf or post.
  // Project its installed envelope, not an assumed boring depth.
  if(span&&['side','horizontal'].includes(panel.blank_axis)&&(Math.abs(v)<.01||Math.abs(v-L)<.01)){
   const end=Math.min(span,L);
   mark.rect=[u-r,v<L/2?0:L-end,u+r,v<L/2?end:L];
  }
  marks.get(id).push(mark);
 };
 for(const [get,name] of [[nativeCarcassJoints,'крепёж корпуса'],[nativeShelfSupports,'полкодержатели']]){
  try{
   for(const p of get(items,{checkOpposing:false})){
    const kind=p.joint_part,host=index.get(p.host_blank_id);
    const label={dowel:'шкант Ø8',confirmat:'конфирмат 7×50',cam:'ось эксцентрика'}[kind]??name;
    add(p.host_blank_id,p.position,kind==='confirmat'?'головка конфирмата Ø10':label,
        kind==='dowel'?4:kind==='confirmat'?5:p.shelf_blank_id?2.5:0);
    // The model places the centre of the 35 mm dowel 5 mm inside the
    // joined board. The screw spans the host. Cam axis ends at the cup.
    const span=kind==='dowel'?35/2+5:kind==='confirmat'?50-host?.blank_thickness_mm:kind==='cam'?34-7.5:0;
    add(p.joined_panel_id??p.shelf_blank_id,p.position,label,kind==='dowel'?4:kind==='confirmat'?3.5:0,!!p.shelf_blank_id,span);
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
   if(!fit.plate?.pilots?.length)unchecked.add('планки петель');
   for(const h of doorHinges(item,items)){
    if(!item.blank_front_frame&&!h.previewApplication&&fit.kind!=='blind'&&Number.isFinite(fit.cupFromHostMm)){
     const d=worldPoint({x:(h.door_side==='left'?1:-1)*fit.cupFromHostMm,z:0},h.rotation);
     const diameter=fit.cupDiameter??35;
     add(item.item_id,{x:h.position.x+d.x,y:h.position.y,z:h.position.z+d.z},'чашка петли Ø'+diameter,diameter/2);
    }
    for(const [dz,dy] of fit.plate?.pilots??[]){
     const delta=worldPoint({x:0,z:-dz},h.rotation);
     add(h.host_blank_id,{x:h.position.x+delta.x,y:h.position.y+dy,z:h.position.z+delta.z},'планка петли '+fit.plate.sku,(fit.plate.pilotDiameter??2)/2);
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
