import {compactChoice,compactParts,compactLabel,compactRanges} from './aventos-compact.mjs';
import assets from './aventos-single.json' with {type:'json'};
import {localPoint,worldPoint} from './blank-bindings.mjs';
// Blum TD-144/4 p.2, 5–6 and TD-145/3 p.2–3,5–7.
// https://d2.blum.com/services/BEC003/me55579283_td_dok_bau_%24sen_%24aof_%24v4.pdf
// https://d2.blum.com/services/BEC003/me55579287_td_dok_bau_%24sen_%24aof_%24v3.pdf
// Series photos © Blum, https://www.blum.com/hk/en/products/liftsystems/aventos-hs-top/assembly/
// https://www.blum.com/images/600/400/4255898/corporate/media/bilder/produkte/klappensysteme/aventos-top/65_b_hs-top_3:2.jpg
// https://www.blum.com/hk/en/products/liftsystems/aventos-hl-top/assembly/
// https://www.blum.com/images/600/400/4255898/corporate/media/bilder/produkte/klappensysteme/aventos-top/98_b_hl-top_3:2.jpg
export const liftOptions={
 HS:[['22S2201',350,450,2,11.50],['22S2201',450,540,2.50,12.50],['22S2501',480,660,2.75,15.25],['22S2801',650,800,3.50,18.50]],
 HL:[['22L3201',300,339,1.50,9,113,112,272.5,155.5],['22L3501',340,389,1.75,10,153,140.5,340,195],
  ['22L3801',390,540,2,12.25,203,176,425,245],['22L3901',480,580,2.5,14,256,214.5,517,297.5]]
};
export function singleChoice(spec){
 if(Object.hasOwn(compactRanges,spec.kitchenSingle?.family))return compactChoice(spec);
 const {width:w,height:h,depth,facadeGaps:g,kitchenSingle:q,front}=spec;
 if(!q||!Object.hasOwn(liftOptions,q.family)||spec.kitchenModel!=='wall-loft'||spec.kitchenHF||spec.kitchenHK||spec.kitchenLiftArticle||
  front?.swing!=='left'||front.division||front.hinges||front.handles||front.topProfile||spec.thickness!==18||
  spec.shelves||spec.kitchenHood||spec.kitchenVent||spec.kitchenModusFit||spec.surround)
  throw Error('Для подъёмника нужен отдельный верхний шкаф 18 мм с одним фасадом без полок и других механизмов.');
 const {family,gramsM2,handleG,choice}=q,hl=family==='HL';
 if(![h,w,depth].every(Number.isInteger)||w<336||w>1200||depth<264)
  throw Error(family+' top · ширина 336–1200 мм, глубина боковины от 264 мм.');
 if(g?.top!==2||g.bottom!==2||g.side!==1.5)
  throw Error(family+' top · оставьте зазоры сверху и снизу 2 мм, по бокам по 1,5 мм.');
 if(!Number.isInteger(gramsM2)||gramsM2<1000||gramsM2>50000||!Number.isInteger(handleG)||handleG<0||handleG>3000)
  throw Error('Проверьте массу 1 м² и ручки.');
 const width=w-3,height=h-4,mass=width*height*gramsM2/1e9+handleG/1000;
 const sizes=liftOptions[family].filter(([,lo,hi])=>lo<=h&&h<=hi);
 if(!sizes.length)throw Error(family+' top · высота шкафа '+(hl?'300–580':'350–800')+' мм.');
 const fits=sizes.filter(([,,,lo,hi])=>lo<=mass&&mass<=hi);
 if(!fits.length)throw Error(family+' top · фасад с ручкой '+mass.toFixed(2)+' кг. При высоте '+h+' мм допустимо от '+Math.min(...sizes.map(r=>r[3]))+' до '+Math.max(...sizes.map(r=>r[4]))+' кг.');
 const match=choice==='auto'?fits.at(-1):fits.find(r=>r[0]===choice);
 if(!match)throw Error('Для этого размера и массы подходят '+[...new Set(fits.map(r=>r[0]))].join(', ')+'.');
 const [sku,,,,,z=195,a=0,b=140,c=0]=match;
 const lift=hl?h<390?'22L2201':'22L2501':sku,arm=hl?sku:'22S3501';
 return {family,width,height,mass,lift,arm,z,a,b,c,bar:hl?w-151:null,available:[...new Set(fits.map(a=>a[0]))]};
}
export function singleLabel(spec){
 if(Object.hasOwn(compactRanges,spec.kitchenSingle?.family))return compactLabel(compactChoice(spec));
 const r=singleChoice(spec);
 return 'Blum AVENTOS '+r.family+' top · '+r.width+' × '+r.height+' мм, '+r.mass.toFixed(2)+' кг · '+r.lift+' × 2 · '+r.arm+' × 2 · 20S4201 × 2'+(r.bar?' · стабилизатор 22Q1076U, рез '+r.bar+' мм. Запас сверху от '+Math.ceil(r.b)+' мм.':' · проверьте карниз и оставьте над шкафом 160 мм с запасом.')+' Проверьте зазор у стены от 5 мм.';
}
export function singlePose(spec,degrees){
 if(Object.hasOwn(compactRanges,spec.kitchenSingle?.family)){
  const r=compactChoice(spec),pitch=-Math.min(r.limit,Math.max(0,degrees))*Math.PI/180,c=Math.cos(pitch),s=Math.sin(pitch);
  return {a:0,dx:0,pitch,dy:r.height*(1-c)+9*s,dz:9*(1-c)-r.height*s};
 }
 const plan=singleChoice(spec),t=Math.max(0,Math.min(1,degrees/90));
 if(plan.bar){
  // Fit a circular sweep to the published closed, open and peak-reach dimensions.
  const {a,b,c}=plan;
  let lo=c/2,hi=b+c;
  const chord=(r,v)=>Math.sqrt(Math.max(0,2*v*r-v*v));
  for(let i=0;i<32;i++){
   const r=(lo+hi)/2;
   if(chord(r,c)+chord(r,c-a)>b)hi=r;else lo=r;
  }
  const r=(lo+hi)/2,alpha=Math.acos(1-c/r),beta=Math.acos(1-(c-a)/r),angle=-alpha+t*(alpha+beta);
  return {a:0,dx:0,pitch:0,dy:r*(Math.sin(angle)+Math.sin(alpha)),dz:c+r*(Math.cos(angle)-1)};
 }
 // Only a preview. The rear face at the top reaches 57 mm behind the front edge.
 const pitch=-t*Math.acos(.298),y=spec.height-4;
 const rise=142*Math.sin(t*Math.PI/2),reach=84*Math.sin(t*Math.PI)-58.5*t*t;
 return {a:0,dx:0,pitch,dy:y*(1-Math.cos(pitch))+rise-9*Math.sin(pitch),
  dz:reach-y*Math.sin(pitch)+9*(Math.cos(pitch)-1)};
}
export function singleValid(row){
 const file=Object.hasOwn(assets,row.article)&&assets[row.article],id=row.host_blank_id?.split(':')[0];
 return !!file&&file.file===row.source_file&&file.sha===row.source_sha256&&row.elastic_resize===false&&
  row.host_blank_id===id+':left'&&row.joined_panel_id===id+':door-left'&&row.second_post_id===id+':right'&&
  Number.isInteger(row.lift_opening)&&row.lift_opening>=300&&row.lift_opening<=1164;
}
export function singleParts(door,items){
 const {group_id:id,spec}=door.assistant_carcass,q=singleChoice(spec);
 const rotation=door.rotation??0,get=k=>items.find(p=>p.item_id===id+':'+k),at=p=>localPoint(p,rotation);
 const left=get('left'),right=get('right'),roof=get('top'),opening=spec.width-36;
 const close=(a,b)=>Math.abs(a-b)<.01;
 if(![left,right,roof].every(p=>p&&(p.rotation??0)===rotation)||door.item_id!==id+':door-left'||
   q.width!==door.width||q.height!==door.height||door.depth!==18||roof.width!==opening||roof.height!==18||
   !close(roof.elevation_mm-door.elevation_mm,q.height-16))
  throw Error('Изменились размеры подъёмного шкафа.');
 const leaf=at(door),z=leaf.z-10.5,y=roof.elevation_mm,x=leaf.x-opening/2;
 if(![left,right].every((p,i)=>p.width===18&&p.depth>=(q.xs?125:q.compact&&!q.ki?200:264)&&close(at(p).z+p.depth/2,z)&&close(at(p).x,x+(i?opening+9:-9)))||
    !close(at(roof).x,leaf.x)||!close(at(roof).z+roof.depth/2,z))throw Error('Проверьте передний край крыши и ширину проёма.');
 if(q.ki)return {parts:[],issue:''};
 if(q.compact)return compactParts(q,id,(s,dy,dz)=>({
   ...worldPoint({x:typeof s==='object'?leaf.x+s.at:leaf.x-s*opening/2,z:z+dz},rotation),y:y+dy
 }),rotation,spec.kitchenSingle);
 const row=(article,title,offsetX=0,offsetZ=0)=>({
   name:'Blum '+q.family+' top · '+title,article,kitchen_loft_hardware:'single-top',
   source_file:assets[article].file,source_sha256:assets[article].sha,elastic_resize:false,
   host_blank_id:left.item_id,joined_panel_id:door.item_id,second_post_id:right.item_id,
   lift_opening:opening,lift_spec:{...spec.kitchenSingle},rotation,
   position:{...worldPoint({x:x+offsetX,z:z+offsetZ},rotation),y}
 });
 const parts=[row(q.lift,'пара механизмов',q.family==='HS'?-.05:0),row(q.arm,'пара рычагов + 20S4201',0,1.5)];
 if(q.bar)parts.push(row('22Q1076U','стабилизатор '+q.bar+' мм'));
 return {parts,issue:''};
}
