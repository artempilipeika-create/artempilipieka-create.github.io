import files from './hf-top.json' with {type:'json'};
import {localPoint,worldPoint} from './blank-bindings.mjs';
// Blum TD-142/3 EN 06.26 pp 2-4,9-11, symmetric fronts with screw-on hinges.
// https://d2.blum.com/services/BEC003/me55579279_td_dok_bau_%24sen_%24aof_%24v3.pdf
// Series photo © Blum, https://www.blum.com/hk/en/products/liftsystems/aventos-hf-top/assembly/
// https://www.blum.com/images/600/400/4255898/corporate/media/bilder/produkte/klappensysteme/aventos-top/94b_hf-top_3:2.jpg
export const hfImage='/account/planner/drawer-kit-photos/aventos-hf-top.jpg';
export const hfOptions=[['22F2201',1350,6750],['22F2501',2700,13500],['22F2801',10000,19300]];
export function hfChoice(spec){
 const {width:w,height:h,depth,facadeGaps:g,kitchenHF:q,front}=spec;
 if(!q||spec.kitchenModel!=='wall-loft'||spec.kitchenHK||spec.kitchenLiftArticle||
  front?.swing!=='left'||front.division||front.hinges||front.handles||front.topProfile||spec.thickness!==18||
  spec.shelves||spec.kitchenHood||spec.kitchenVent||spec.kitchenModusFit||spec.surround)
  throw Error('HF top · выберите отдельный верхний шкаф 18 мм без полок, ручек и других механизмов.');
 if(![h,w,depth].every(Number.isInteger)||h<480||h>1200||w<300||w>1200||depth<264)
  throw Error('HF top · ширина 300–1200, высота 480–1200 мм, глубина боковины от 264 мм.');
 if(g?.top!==2||g.bottom!==2||g.between!==4||g.side!==1.5)
  throw Error('HF top · для этих петель нужны зазоры сверху и снизу 2 мм, по бокам 1,5 мм и между створками 4 мм.');
 if(!Number.isInteger(q.gramsM2)||q.gramsM2<1000||q.gramsM2>50000||!Number.isInteger(q.handleG)||q.handleG<0||q.handleG>3000)
  throw Error('HF top · проверьте массу 1 м² и ручки.');
 const width=w-3,height=(h-8)/2,mass=2*width*height*q.gramsM2/1e9+q.handleG/1000,lf=h*mass;
 const match=hfOptions.filter(([,a,b])=>lf>=a&&lf<=b).at(-1);
 if(!match)throw Error('HF top · LF '+lf.toFixed(1)+
  ' вне диапазона 1350–19300 для доступных механизмов.');
 const [article]=match;
 if(q.choice!=='auto'&&q.choice!==article)throw Error('HF top · при LF '+lf.toFixed(1)+' выберите '+article+' или автоподбор. При пересечении диапазонов используем более мощный механизм.');
 const series=h<520?0:h<600?1:h<840?2:3;
 const arm=files['arm'+series+'_left'].article;
 const count=mass>=20?4:w>=1200||mass>=12?3:2;
 const margin=Math.min(105,Math.floor(w/4));
 const axes=Array.from({length:count},(_,i)=>Math.round(2*(-w/2+margin+(w-2*margin)*i/(count-1)))/2);
 return {width,height,mass,lf,article,series,arm,count,axes,z:series===0?170:189,above:28,reach:Math.ceil(height*.9+62)};
}
export function hfLabel(s){
 const r=hfChoice(s);
 return 'Blum AVENTOS HF top · 2 × '+r.width+' × '+r.height+' мм · вместе с ручкой '+r.mass.toFixed(2)+' кг · LF '+r.lf.toFixed(1)+' · '+r.article+(r.article==='22F2201'?' × 2 · монтажная модель · ':' × 2 · ')+r.arm+' × 2 · '+r.count+' верхних и '+r.count+' средних петель. При 88° оставьте сверху 28 мм, спереди '+r.reach+' мм.';
}
export function hfLeaves(spec,rows){
 const r=hfChoice(spec);
 if(rows.length!==1)throw Error('Для HF top нужна одна секция фасадов.');
 return ['upper','lower'].map((level,i)=>({...rows[0],key:'door-'+level+'-left',label:'HF top · '+(i?'нижний':'верхний')+' фасад',
  left:1.5,width:r.width,height:r.height,bottom:i?2:spec.height/2+2,faceOffset:19.5}));
}
export function checkHFPart(row){
 const k=row.hf_part,f=Object.hasOwn(files,k)&&files[k],id=String(row.host_blank_id).split(':')[0]+':';
 const hinge=k==='hinge',centre=k==='centre',side=hinge||centre?null:row.loft_side;
 return !!f&&f.article===row.article&&f.file===row.source_file&&f.sha===row.source_sha256&&row.elastic_resize===false&&
  (hinge||centre||(['left','right'].includes(side)&&k.endsWith('_'+side)))&&
  row.host_blank_id===id+(hinge?'top':centre?'door-upper-left':side)&&row.joined_panel_id===id+(hinge?'door-upper-left':'door-lower-left');
}
export function hfParts(door,items){
 const {group_id:id,spec}=door.assistant_carcass,r=hfChoice(spec),rot=door.rotation??0;
 const at=p=>localPoint(p,rot),part=k=>items.find(p=>p.item_id===id+':'+k);
 const up=part('door-upper-left'),low=part('door-lower-left'),roof=part('top'),posts=[part('left'),part('right')];
 const near=(a,b)=>Math.abs(a-b)<.01;
 if(![up,low,roof,...posts].every(p=>p&&(p.rotation??0)===rot)||![up,low].every(p=>p.width===r.width&&p.height===r.height&&p.depth===18)||
  roof.height!==18||roof.width!==spec.width-36||roof.depth<264)throw Error('HF top · нарушены размеры или состав корпуса.');
 const {x,z:zc}=at(up),z=zc-10.5,y=roof.elevation_mm,mid=y+18-spec.height/2;
 if(!near(at(low).x,x)||!near(at(low).z,zc)||!near(at(roof).z+roof.depth/2,z)||!near(at(roof).x,x)||
   !near(up.elevation_mm,mid+2)||!near(low.elevation_mm+r.height,mid-2)||
   !posts.every((p,i)=>p.width===18&&p.depth>=264&&near(at(p).z+p.depth/2,z)&&near(at(p).x,x+(i?1:-1)*(spec.width/2-9))&&near(p.elevation_mm+p.height,y+18)))
  throw Error('HF top · проверьте общую ось фасадов, зазоры и торцы верхнего шкафа.');
 const parts=[],upper=door.item_id===up.item_id;
 function add(k,title,host,X,Y,Z,side){
  const f=files[k];
  parts.push({name:'Blum HF top · '+title,article:f.article,kitchen_loft_hardware:'hf-top',hf_part:k,hf_load:{...spec.kitchenHF},
   ...(side?{loft_side:side}:{}),source_file:f.file,source_sha256:f.sha,elastic_resize:false,
   host_blank_id:host.item_id,joined_panel_id:door.item_id,rotation:rot,position:{...worldPoint({x:X,z:Z},rot),y:Y}});
 }
 for(const axis of r.axes){
  if(upper)add('hinge','верхняя петля + 173L6100',roof,x+axis,y,z);
  else add('centre','средняя петля + 173L6100',up,x+axis,mid+2,z+1.5);
 }
 if(!upper)for(const [i,side] of ['left','right'].entries()){
  const X=x+(i?1:-1)*(spec.width/2-18);
  if(r.article!=='22F2201')add(r.article+'_'+r.series+'_'+side,'силовой механизм',posts[i],X,y+(r.series ? 0.5 : 0),z,side);
  add('arm'+r.series+'_'+side,'рычаг + 175H3100',posts[i],X,mid,z+1.5,side);
  if(r.article==='22F2201')parts[parts.length-1].hf_generated=r.article;
 }
 return {parts,issue:''};
}

