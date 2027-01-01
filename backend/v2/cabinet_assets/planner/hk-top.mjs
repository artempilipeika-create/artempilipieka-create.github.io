import pairs from './hk-top.json' with {type:'json'};
import {localPoint,worldPoint} from './blank-bindings.mjs';
export const hkOptions=Object.entries(pairs).sort((a,b)=>a[1].lo-b[1].lo);
// Series photo © Blum, https://www.blum.com/hk/en/products/liftsystems/aventos-hk-top/assembly/
// https://www.blum.com/images/600/400/4255898/corporate/media/bilder/produkte/klappensysteme/aventos-top/96_b_hk-top_3:2.jpg
export const hkImage='/account/planner/drawer-kit-photos/aventos-hk-top.jpg';
// https://publications.blum.com/2026/catalogue/en/38/ and /40/.
// The suffix 1 identifies an individual mechanism. Each kit (suffix 0)
// also needs one separate pair of screw-on front brackets.
export function hkChoice(s){
 const hk=s.kitchenHK;
 if(!hk)return null;
 const {height,width}=s;
 const g=s.facadeGaps??{};
 if(s.kitchenModel!=='wall-loft'||s.kitchenLiftArticle||s.front?.swing!=='left'||s.front.hinges||s.front.handles||s.thickness!==18)
  throw Error('HK top · выберите один цельный фасад 18 мм без петель и газлифтов.');
 if(s.shelves||s.kitchenHood||s.kitchenVent||s.kitchenModusFit||s.front.topProfile)
  throw Error('HK top · освободите корпус от полок и встроенных механизмов.');
 if(height<209||height>600||width<200||width>1200||s.depth<261)
  throw Error('HK top · высота корпуса 209–600 мм, ширина 200–1200 мм, глубина боковины от 261 мм.');
 if((g.top??1.5)<2)throw Error('HK top · нужен зазор над фасадом от 2 мм.');
 const w=width-2*(g.side??1.5),h=height-g.top-(g.bottom??1.5);
 const mass=w*h*hk.gramsM2/1e9,weight=mass+2*hk.handleG/1000,lf=weight*height;
 if(!Number.isInteger(hk.gramsM2)||hk.gramsM2<1000||hk.gramsM2>50000||!Number.isInteger(hk.handleG)||hk.handleG<0||hk.handleG>3000)
  throw Error('Проверьте массу 1 м² фасада и массу ручки.');
 if(weight>18||!Number.isFinite(lf)||lf<420||lf>9000)
  throw Error('HK top · коэффициент мощности '+lf.toFixed(1)+' вне рабочего диапазона либо масса с учётом ручки выше 18 кг.');
 const fits=hkOptions.filter(([,p])=>p.lo<=lf&&lf<=p.hi);
 const [article,pair]=fits.at(-1);
 if(hk.choice!=='auto'&&hk.choice!==article)
  throw Error('HK top · для LF '+lf.toFixed(1)+' выберите '+article+' или автоподбор.'+(fits.length>1?' В пересечении диапазонов рекомендуем более мощный механизм.':''));
 return {article,pair,lf,mass,w,h};
}
export function hkLabel(s){
 const {article,pair,lf,mass}=hkChoice(s);
 return 'Blum AVENTOS HK top · '+article+' × 2 · комплект '+pair.pair+' · крепления 20S4200 · фасад '+mass.toFixed(2)+' кг · LF '+lf.toFixed(1)+' ('+pair.lo+'–'+pair.hi+')';
}
export function checkHKPart(row){
 const side=row.loft_side,part=pairs[row.article]?.[side],prefix=row.host_blank_id?.split(':')[0];
 return !!part&&['left','right'].includes(side)&&row.host_blank_id===prefix+':'+side&&row.joined_panel_id===prefix+':door-left'&&
  row.source_file===part.file&&row.source_sha256===part.sha&&row.elastic_resize===false;
}
export function hkParts(door,items){
 const {spec,group_id:id}=door.assistant_carcass;
 const {article,pair,w,h}=hkChoice(spec),rotation=door.rotation??0,at=it=>localPoint(it,rotation);
 const panel=key=>items.find(p=>p.item_id===id+':'+key);
 const roof=panel('top'),leaf=at(door);
 if(!roof||door.item_id!==id+':door-left'||door.depth!==18||door.width!==w||door.height!==h||roof.height!==18)
  throw Error('HK top · размеры выбранного фасада или крыши изменены вручную.');
 const y=roof.elevation_mm,z=leaf.z-door.depth/2;
 const parts=['left','right'].map(side=>{
  const post=panel(side),sign=side==='left'?1:-1;
  if(!post||post.rotation!==rotation||post.width!==18||post.depth<261||Math.abs(at(post).z+post.depth/2-z)>.01||
     y-post.elevation_mm-18<173||Math.abs(y+18-door.elevation_mm-h-spec.facadeGaps.top)>.01)
   throw Error('HK top · проверьте глубину боковины, высоту проёма и наложение.');
  const x=at(post).x+sign*post.width/2;
  if(Math.abs(x-leaf.x+sign*(spec.width/2-18))>.01||Math.abs(x+12.5*sign-leaf.x)>w/2-5||y-158<=door.elevation_mm+5)
   throw Error('HK top · проверьте наложение фасада и положение боковин.');
  return {name:'Blum AVENTOS HK top · '+article+' + 20S4201 · '+(sign>0?'слева':'справа'),article,
   source_file:pair[side].file,source_sha256:pair[side].sha,kitchen_loft_hardware:'hk-top',loft_side:side,elastic_resize:false,
   host_blank_id:post.item_id,joined_panel_id:door.item_id,rotation,position:{...worldPoint({x,z},rotation),y}};
 });
 return {parts,issue:''};
}
