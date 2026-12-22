import {magnet,centers,fixing} from './hood-fixings.mjs';
import {ductLevels} from './opening-heights.mjs';
import {checkDuctHangers} from './cabinet-hangers.mjs';
import {rearClearance} from './panel-machining.mjs';

// All duct coordinates are measured from the left, bottom and rear of the body.
// A projected mezzanine has the same rear datum as the body below it.
export const hoodTypes={builtIn:'Встраиваемая',telescopic:'Телескопическая',custom:'По монтажной карте'};
export function newHood(width=600){
 return {kind:'builtIn',bay:Math.min(600,width),align:'center',offset:0,rise:288,
  diameter:160,channel:200,coverDepth:220,levels:1,construction:'split',fullShelves:false,symmetric:true};
}
export function hoodDimensions(s){
 const h=s.kitchenHood,t=s.thickness,space=s.width-h.bay;
 if(s.kitchenModel!=='wall-swing'||s.sections!==1||s.kitchenKB||s.kitchenModusFit||s.bottomFit==='overlay'||s.lighting?.bottom)
  throw Error('Для вытяжки выберите прямой верхний шкаф без накладного дна, профиля KB и подсветки дна.');
 for(const [k,min,max,label] of [['bay',300,s.width,'Ширина секции вытяжки'],['rise',120,s.height-2*t-100,'Высота ниши'],
  ['diameter',80,315,'Диаметр выреза'],['channel',h.diameter+10,h.bay-4*t,'Ширина канала в свету'],
  ['coverDepth',rearClearance(s)+h.diameter+t+10,s.depth-5,'Глубина зашивки от стены'],['levels',0,4,'Полки']])
  if(!Number.isInteger(h[k])||h[k]<min||h[k]>max)throw Error(label+' · от '+min+' до '+max+(k==='levels'?'':' мм')+'.');
 if(h.deviceDepth!=null&&(h.kind!=='custom'||!Number.isInteger(h.deviceDepth)||h.deviceDepth<100||h.deviceDepth>s.depth-t-18))
  throw Error('Для вытяжки за лицевой планкой доступно '+(s.depth-t-18)+' мм по глубине. Проверьте карту прибора.');
 if(h.construction!=null&&!['split','through'].includes(h.construction))throw Error('Выберите конструкцию полок ВМД2.');
 if(h.construction==='through'&&h.independent)throw Error('У цельной полки единая отметка.');
 const start=h.align==='left'?0:h.align==='right'?space:h.align==='custom'?h.offset:Math.floor(space/2);
 if(!Number.isInteger(start)||start<0||start>space)throw Error('Смещение секции от левого края от 0 до '+space+' мм.');
 const gaps=[start,space-start].map(v=>v?v-t:0);
 if(gaps.some((v,i)=>[start,space-start][i]&&v<80))throw Error('Боковому отсеку нужно 80 мм в свету. Сместите вытяжку к краю или увеличьте корпус.');
 const x=start+h.bay/2,rear=rearClearance(s),z=Math.round((h.coverDepth-t+rear)/2);
 if(h.deviceDepth!=null&&h.deviceDepth+5<z+h.diameter/2)
  throw Error('Вырез воздуховода выходит за габарит прибора по глубине. Нужна глубина от '+Math.ceil(z+h.diameter/2-5)+' мм или другая глубина зашивки.');
 return {start,gaps,x,z,rear};
}
export function verticalRoute(s){
 const {x,z}=hoodDimensions(s),{diameter,channel,coverDepth}=s.kitchenHood;
 const base={x,z,y:0,diameter,channel,coverDepth,exit:'top',cover:'box'};
 return [{...base,tier:'body',entry:'hood'},...(s.surround?.upper?[{...base,tier:'mezz',entry:'bottom'}]:[])];
}
export const ductSegments=s=>s.kitchenVent?.runs??(s.kitchenHood?verticalRoute(s):[]);
const fail=message=>{throw Error(message);};
const near=(x,y)=>Math.abs(x-y)<.01;
export function ventCut(part,u,v,diameter){
 const r=diameter/2;
 if(!part||!Number.isFinite(u+v)||Math.min(u,v,part.blank_width_mm-u,part.blank_length_mm-v)<r+3)
  fail('Вырез Ø'+diameter+' не помещается на детали «'+(part?.name??'панель')+'». Проверьте ось канала и высоту.');
 if(part.blank_vent)fail('Второй вырез на одной панели требует проверки.');
 for(const op of part.blank_machining??[]){
  const q=op.edge[0]==='x'?u:v,dim=op.edge[0]==='x'?part.blank_width_mm:part.blank_length_mm;
  const offset=op.offset??0;
  if(Math.abs((op.edge[1]==='0'?q:dim-q)-offset-op.width/2)<r+op.width/2+2)
   fail('Вырез попадает в паз детали «'+part.name+'». Измените глубину зашивки.');
 }
 part.blank_vent={u,v,diameter};
}

// Build into the regular blank list, so shelf supports, BOM, hinges and exports
// operate on the very same panels. Keys remain stable when the route changes.
export function installDuct(s,parts,add,binding,includeMezz=false){
 if(!s.kitchenVent&&!s.kitchenHood)return;
 const t=s.thickness,W=s.width,D=s.depth,H=s.height,rear=rearClearance(s);
 const find=key=>parts.find(p=>p.key===key)?.item;
 const fromLeft=p=>p.x+(W-p.width)/2,fromRear=p=>p.z+(D-p.depth)/2;
 const h=s.kitchenHood,origin=h&&hoodDimensions(s);
 const runs=ductSegments(s);
 if(h&&!runs.some(a=>a.entry==='hood'&&a.tier==='body'))fail('Перестройте канал от вытяжки.');
 for(const a of runs){
  const upper=a.tier==='mezz';
  if(includeMezz!==upper)continue;
  const p=upper?'mezz-':'',key=upper?'vent-mezz-':'vent-',inlet=a.entry==='hood',rise=inlet||a.entry==='bottom';
  const base=upper?H:0,limit=base+(upper?s.surround?.upper?.height:H);
  const left=find(p+'left'),right=find(p+'right'),top=find(p+'top'),back=find(p+'back');
  if(!left||!right||!top||!limit||!['wall-swing','wall-vitrine','wall-loft','wall-dryer'].includes(s.kitchenModel)||
     !upper&&s.kitchenDryer||upper&&s.surround.upper.divider)fail('Канал требует прямого свободного верхнего шкафа или антресоли.');
  const {x,z,diameter:d,coverDepth:depth,channel}=a,turn=a.exit!=='top',y=a.y+base;
  const front=left.z+left.depth/2+D/2;
  if(inlet&&(!origin||!near(origin.x,x)||!near(origin.z,z)||h.diameter!==d||depth!==h.coverDepth||h.channel!==channel))
   fail('Размер вытяжки изменился. Перестройте короб.');
  if(depth>front-5||z-d/2<rear+3||z+d/2>depth-t-3||channel<d+6||rise&&Math.min(x,W-x)<channel/2+2*t)
   fail('Канал не помещается между стенкой, фасадом и стойками. Проверьте глубину зашивки и ось вытяжки.');
  if(turn&&(y-d/2<base+t+8||y+d/2>limit-t-8))fail('Поворот попадает на стык ярусов. Проверьте высоту вентиляции.');
  const bore=part=>ventCut(part,z-fromRear(part),x-fromLeft(part),d);
  const boreSide=part=>ventCut(part,z-fromRear(part),y+s.elevation-part.elevation_mm,d);
  const slab=(id,name,lo,hi,at,start,end,hosts,fastener=null,gap=0)=>{
   const middle=(start+end-D)/2;
   return add(id,name,'horizontal',hi-lo-2*gap,end-start,t,(lo+hi-W)/2,at,middle,'1111',
     hosts?binding(...hosts,gap,middle-hosts[0].z):null,fastener);
  };
  const face=(id,name,lo,hi,at,height,end)=>add(id,name,'back',hi-lo,height,t,(lo+hi-W)/2,at,end-(D+t)/2,'1111');
  const post=(id,name,cx,at,height,end)=>add(id,name,'side',height,end-rear,t,cx-W/2,at,(end+rear-D)/2,'1111');
  const screen=(id,name,lo,hi,at,height,end)=>{
   const mode=fixing(s,id),xs=centers(mode,hi-lo);
   if(!xs.length)return face(id,name,lo,hi,at,height,end);
   const inner=end-t,seat=inner-Math.max(t,magnet.depth);
   if(height<2*(magnet.rail+magnet.height+1))
    fail('Для щита с магнитами нужно 108 мм в свету. Измените высоту полок или выберите эксцентрики.');
   if(seat<z+d/2+2)fail('Воздуховод задевает бруски магнитов. Увеличьте глубину зашивки или выберите эксцентрики.');
   for(const top of [false,true]){
    const where=top?'верхний':'нижний';
    face(id+'-rail-'+(top?'top':'bottom'),'Брусок под магниты · '+where,lo,hi,top?at+height-magnet.rail:at,magnet.rail,inner);
   }
   return face(id,'Съёмный щит · '+name,lo+1,hi-1,at+1,height-2,end);
  };
  const across=(id,name,at,end)=>slab('shelf-'+key+id,name,t,W-t,at,rear,end,[left,right],'board/confirmat');
  let low=base+t;
  if(inlet){
   const {start,gaps}=origin;
   for(const [i,side] of ['left','right'].entries()){
    const width=gaps[i];if(!width)continue;
    const edge=i?start+h.bay:start;
    const divider=post('hood-'+side,'Перегородка ниши '+(i?'справа':'слева'),edge+(i?-t/2:t/2),0,h.rise,D-5);
    const lo=i?W-t-width:t;
    slab('shelf-hood-floor-'+side,'Дно бокового отсека',lo,lo+width,0,rear,D-5,i?[divider,right]:[left,divider],'board/confirmat');
   }
   if(h.shieldMount){
    // Separate the free L from the fixed, bored shelf that supports the duct.
    // The short return ends ahead of the duct so it can slide out intact.
    const lo=start+t,hi=start+h.bay-t,at=h.rise-1-t;
    const lip=Math.min(80,Math.floor(D-5-Math.max(z+d/2+3,2*z-8)));
    if(lip<40)fail('Для верха выдвижного короба нужно 40 мм перед каналом. Увеличьте глубину шкафа или уменьшите глубину зашивки.');
    face('hood-face','Свободный короб вытяжки · передний щит',lo,hi,0,at,D-5);
    slab('hood-slide-top','Свободный короб вытяжки · верх',lo,hi,at,D-5-lip,D-5);
   }else face('hood-face','Лицевая зашивка вытяжки',start+t,start+h.bay-t,0,h.rise,D-5);
   bore(across('hood-cap',h.shieldMount?'Несущая полка над свободным коробом':'Щит над вытяжкой',h.rise,D-5));
   low=h.rise+t;
  }else if(rise)bore(find(p+'bottom'));
  if(!turn)bore(top);
  for(const side of ['left','right'])if(a.entry===side||a.exit===side)boreSide(find(p+side));
  if(a.exit==='back'&&a.cover!=='horizon'){
   if(!back)fail('Для выхода в стену проверьте наличие задней стенки.');
   ventCut(back,back.elevation_mm+back.height-s.elevation-y,(a.outlet??x)-fromLeft(back),d);
  }
  const ceiling=limit-t;
  // Clear the inward cam on the shorter, bored cheek behind the two rails.
  const railTurn=turn&&rise&&a.cover!=='horizon'&&['left','right'].includes(a.exit)&&fixing(s,key+'screen')?.startsWith('magnet');
  const bendClearance=railTurn?16:8;
  let under=turn?Math.floor(y-d/2-bendClearance-t):ceiling;
  const over=turn?Math.ceil(y+d/2+bendClearance):ceiling;
  if(under<low||turn&&over>ceiling)fail('Отвод не помещается над вытяжкой. Проверьте высоту подключения.');
  const lowered=turn&&a.cover==='horizon';
  if(turn){
   checkDuctHangers(s,a,ceiling-base,Math.ceil(y+d/2+8)-base);
   if(lowered){
    if(!upper&&s.topFit==='overlay'||!near(top.width,W-2*t)||s.backMount?.layout==='perimeter')
     fail('Для опущенного горизонта нужна вкладная крыша без кругового паза. Выберите отдельную зашивку.');
    top.elevation_mm=s.elevation+under;top.name=top.name.replace(/Крыша|крыша/,'Опущенный горизонт');
    if(back){
     const delta=ceiling-under;
     back.height-=delta;back.body_height=back.height;back.blank_width_mm-=delta;
     if(back.height<100)fail('Недостаточная высота задней стенки под горизонтом.');
    }
    if(rise)bore(top);
   }else{
    if(under-low<100&&rise){
     // The existing bottom (or appliance shield) closes a shallow elbow.
     under=low-t;
    }else{
     const panel=across('floor','Горизонт под воздуховодом',under,depth);
     if(rise)bore(panel);
    }
    const capY=ceiling-over<2*t+10?ceiling:over;
    if(capY!==ceiling)across('roof','Верх короба воздуховода',capY,depth);
    const elbow=s.kitchenHood?.construction&&rise&&['left','right'].includes(a.exit);
    if(elbow){
     const dir=a.exit==='left'?-1:1;
     const cheek=post(key+'turn-'+(dir>0?'r':'l'),'Г-образный вкладыш · стойка с проходом',x+dir*(channel+t)/2,under+t,capY-under-t,depth-t-(fixing(s,key+'screen')?.startsWith('magnet')?t:0));
     boreSide(cheek);
    }
    screen(key+'screen',elbow?'Г-образный вкладыш · передняя зашивка':'Зашивка горизонтального канала',t,W-t,under+t,capY-under-t,depth);
   }
   const shelves=upper?[]:parts.filter(p=>/^shelf-\d+-\d+$/.test(p.key)).map(p=>p.item);
   const clearAbove=!lowered&&ceiling-over>=2*t+10;
   const lower=shelves.filter(b=>!clearAbove||b.elevation_mm-s.elevation<over+2*t+12);
   if(lower.some(b=>b.elevation_mm+b.height-s.elevation>under-12)){
    if(s.shelfLevels?.[0]?.some(v=>v!=null)||s.topGaps)fail('Полка с заданной высотой пересекает короб. Измените отметку полки.');
    const pitch=(under-low+t)/(lower.length+1);
    if(pitch-t<40)fail('Под коробом недостаточно места для полок. Уменьшите их количество.');
    lower.sort((a,b)=>a.elevation_mm-b.elevation_mm).forEach((b,i)=>{
     b.elevation_mm=s.elevation+Math.floor(low+(i+1)*pitch-t);
    });
   }
  }
  if(!rise)continue;
  const a0=x-channel/2,a1=x+channel/2;
  const through=inlet&&h.construction==='through';
  const full=inlet&&(through||h.fullShelves);
  const end=full?D-5:depth;
  const count=inlet?h.levels:0;
  let below=count;
  if(turn&&count&&!lowered){
   const after=over+t;
   const lowerSlots=Math.max(0,Math.floor((under-low-60)/(100+t)));
   const upperSlots=Math.max(0,Math.floor((ceiling-after-60)/(100+t)));
   below=Math.min(count,lowerSlots);
   if(count-below>upperSlots)fail('Для полок не хватает места над отводом или под ним. Измените высоту или число полок.');
   for(let i=0;i<count-below;i++){
    const at=ductLevels(after,ceiling,count-below,t,h.openings?.above)[i];
    across('above-'+i,'Полка над поворотом трубы',at,end);
   }
  }
  if(inlet&&h.openings?.above&&below===count)fail('При смене отвода проверьте проёмы над ним. Сбросьте отметки полок или верните маршрут.');
  if(under<=low){if(below)fail('Под отводом нет места для выбранных полок.');continue;}
  const custom=inlet?h.openings:null;
  if(custom?.right&&turn)fail('Для бокового отвода нужны общие полки. Объедините уровни у короба.');
  if(custom?.left&&!below)fail('Отвод перекрыл заданный проём. Проверьте уровни у короба.');
  const levels=custom?.left?ductLevels(low,under,below,t,custom.left):Array.from({length:below},(_,i)=>Math.floor(low+(under-low+t)*(i+1)/(below+1)-t));
  const other=custom?.right?ductLevels(low,under,below,t,custom.right):levels;
  if(levels.some((v,i)=>v-(levels[i-1]??(low-t))-t<100))fail('Между полками у вытяжки осталось меньше 100 мм. Уменьшите количество полок.');
  const solid=inlet&&(turn||through)?levels:[];
  const stops=[...solid,under];
  let prev=low,hosts=[];
  for(const [i,stop] of stops.entries()){
   if(stop>prev){
    if(stop-prev<40)fail('Для боковин короба нужно 40 мм по высоте. Измените высоту поворота.');
    const span=stop-prev;
    hosts=[post(key+'l'+i,'Короб трубы · левая стойка',a0-t/2,prev,span,through?depth:end),
           post(key+'r'+i,'Короб трубы · правая стойка',a1+t/2,prev,span,through?depth:end)];
    screen(key+'face'+i,through?'Вкладыш '+(i+1)+' · лицевая зашивка трубы':'Лицевая зашивка трубы',a0,a1,prev,span,depth);
   }
   if(solid.includes(stop))bore(across('fixed-'+i,'Полка с вырезом под трубу',stop,end));
   prev=stop+t;
  }
  if(!turn&&inlet&&!through)for(const [i,at] of levels.entries()){
   for(const [side,lo,hi,pair] of [['left',t,a0-t,[left,hosts[0]]],['right',a1+t,W-t,[hosts[1],right]]]){
    if(hi-lo<82)fail('Полке у короба нужно 82 мм с зазорами. Уменьшите ширину канала или уберите полки.');
    slab('shelf-vent-'+side+'-'+i,'Полка на конфирматах у короба '+(side==='left'?'слева ':'справа ')+(i+1),lo,hi,side==='right'?other[i]:at,rear,end,pair,'board/confirmat');
   }
  }
 }
}
