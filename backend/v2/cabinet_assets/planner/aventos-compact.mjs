import assets from './aventos-compact.json' with {type:'json'};
// Orders and mounting dimensions: https://publications.blum.com/2026/catalogue/en/48/ and /54/
// HK-S: edition .02 from shop library. HK-XS: MA-787. HKi: Blum me48605630, pp.28,30–32.
// Series images © Blum. https://www.blum.com/hk/en/products/liftsystems/aventos-hk-s/assembly/
// https://www.blum.com/hk/en/products/liftsystems/aventos-hk-xs/assembly/
// https://www.blum.com/hk/en/products/liftsystems/aventos-hki/assembly/
export const compactRanges={
 'HK-S':[['20K2A01.02',220,500],['20K2C01.02',400,1000],['20K2E01.02',960,2215]],
 'HK-XS':[['20K1101',200,1000],['20K1301',500,1500],['20K1501',800,1800]],
 'HKi':[['24K2300',420,1610],['24K2500',930,2800],['24K2700',1730,5200],['24K2800',2600,7800]]
};
export function compactChoice(spec){
 const {width:w,height:h,depth,facadeGaps:g,kitchenSingle:q,front}=spec;
 const {family,gramsM2,handleG,choice,side='auto'}=q||{},xs=family==='HK-XS',ki=family==='HKi';
 if(!Object.prototype.hasOwnProperty.call(compactRanges,family)||spec.kitchenModel!=='wall-loft'||spec.kitchenHF||spec.kitchenHK||spec.kitchenLiftArticle||
  front?.swing!=='left'||front.division||front.hinges||front.handles||front.topProfile||spec.thickness!==18||
  spec.shelves||spec.kitchenHood||spec.kitchenVent||spec.kitchenModusFit||spec.surround)
  throw Error('Для AVENTOS нужен отдельный верхний шкаф 18 мм с одним фасадом без полок и других механизмов.');
 const minD=ki?271:xs?125:200,minH=xs?240:ki?200:200;
 if(![h,w,depth].every(Number.isInteger)||h<minH||h>600||w<336||w>1200||depth<minD)
  throw Error(family+' · высота '+minH+'–600 мм, ширина 336–1200 мм, глубина боковины от '+minD+' мм.');
 if(g?.top!==2||g.bottom!==2||g.side!==1.5)throw Error('Для AVENTOS оставьте зазоры сверху и снизу 2 мм, по бокам по 1,5 мм.');
 if(!Number.isInteger(gramsM2)||gramsM2<1000||gramsM2>50000||!Number.isInteger(handleG)||handleG<0||handleG>3000||
  !(xs?['auto','left','right','both']:['auto']).includes(side))throw Error('Проверьте массу и сторону крепления AVENTOS.');
 const width=w-3,height=h-4,mass=width*height*gramsM2/1e9+handleG/1000,lf=h*(mass+handleG/1000);
 const pair=!xs||side==='both'||(side==='auto'&&lf>=1800);
 const sides=pair?['left','right']:[side==='right'?'right':'left'];
 const k=xs&&pair?2:1,valid=compactRanges[family].filter(([,lo,hi])=>lo*k<=lf&&lf<=hi*k);
 const fit=choice==='auto'?valid[valid.length-1]:valid.find(r=>r[0]===choice);
 if(!fit||mass>18)throw Error(family+' · LF '+lf.toFixed(1)+'. '+(valid.length?'Подходят '+valid.map(r=>r[0]).join(', ')+'.':xs&&!pair&&lf>1800?'Выберите установку с двух сторон.':'Нет подходящего комплекта. Проверьте вес и высоту.'));
 const n=xs?(w>=1200||lf>=2700?4:w>=900||lf>=1800?3:2):0;
 const margin=Math.min(105,Math.floor(w/4));
 const axes=Array.from({length:n},(_,i)=>Math.round(2*(-w/2+margin+(w-margin*2)*i/(n-1)))/2);
 const limit=xs?105:107;
 return {family,width,height,lf,mass,sides,axes,lift:fit[0],compact:true,xs,ki,limit,
  overhead:Math.ceil(xs?(height-34)*.3:height*.29-(ki?32:15)+18)};
}
export function compactLabel(r){
 const n=r.sides.length;
 return 'Blum AVENTOS '+r.family+' · '+r.width+' × '+r.height+' мм, '+r.mass.toFixed(2)+' кг · LF '+r.lf.toFixed(1)+' · '+r.lift+
  (r.ki?' · пара · 24K42E1 × 2 · 24K8000 · выборки 265 × 120 × 12 мм, R25. Монтажная модель, проверьте скрытые навесы.':
   ' × '+n+(r.xs?' · крепления 20K4101 и 20K5101 · петли 71B3550 + 173L6100 × '+r.axes.length+(n===1?' · механизм '+(r.sides[0]==='left'?'слева':'справа'):''):
   ' · 175H3100 и 20K8A01 × 2.'))+' Угол '+r.limit+'°, запас сверху от '+r.overhead+' мм.';
}
export function compactValid(row){
 const file=Object.prototype.hasOwnProperty.call(assets,row.compact_key)&&assets[row.compact_key],id=row.host_blank_id?.split(':')[0];
 return !!id&&!!file&&file.file===row.source_file&&file.article===row.article&&file.sha===row.source_sha256&&row.elastic_resize===false&&
  row.host_blank_id===id+':'+(row.compact_key.endsWith('_left')?'left':row.compact_key.endsWith('_right')?'right':'top')&&
  row.joined_panel_id===id+':door-left'&&[0,90,180,270].includes(row.rotation);
}
export function compactParts(r,id,position,rotation,settings){
 const parts=[];
 function add(key,host,x,y,z,label){
  const f=assets[key];parts.push({name:'Blum '+r.family+' · '+label,article:f.article,kitchen_loft_hardware:'compact',
    compact_key:key,compact_spec:{...settings},source_file:f.file,source_sha256:f.sha,elastic_resize:false,
    host_blank_id:id+':'+host,joined_panel_id:id+':door-left',position:position(x,y,z),rotation});
 }
 for(const side of r.sides){
  const s=side==='left'?1:-1;
  add(r.lift+'_'+side,side,s,r.xs?0:18,0,(side==='left'?'левый':'правый')+(r.xs?' + 20K5101 + 20K4101':' + 175H3100'));
  if(!r.xs)add('cap_'+side,side,s,18,0,'заглушка серая');
 }
 for(const at of r.axes){
  add('hinge','top',{at},0,1.5,'петля 110°');
  add('plate','top',{at},0,0,'крестовая планка');
 }
 return {parts,issue:''};
}
