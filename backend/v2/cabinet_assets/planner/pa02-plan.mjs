import {paFill} from './pa02-fill.mjs';
// Modus PA 02, https://modusline.by/site/files/1/tehnichka_rb_web_2025_gs.pdf
// Local origin is the rear left of the reserved footprint. All dimensions in mm.
// 25 x 50 post; the workshop's trial KPP 01 pad is Ø44, overhanging each end by 9.5.
export const paShapes={straight:'Прямая',left:'Г-образная слева',right:'Г-образная справа',u:'П-образная',parallel:'Параллельная'};
export const paMounts={ceiling:'Пол — потолок',adjust:'Пол — потолок с регулировкой',wall:'Пол — стена'};
export const paColors={A26:'Чёрный матовый',A00:'Серебро',A21:'Латунь'};
export const paMetal={A26:'#292d2c',A00:'#bcc2c4',A21:'#ba9355'};
export const paSides={straight:['back'],left:['back','left'],right:['back','right'],u:['back','left','right'],parallel:['back','front']};
const names={back:'Основной ряд',front:'Напротив',left:'Слева',right:'Справа'};
const requirePA=(ok,msg)=>{if(!ok)throw Error(msg)};
const whole=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const known=(o,v)=>typeof v==='string'&&Object.hasOwn(o,v);
const exact=(o,list)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===list.length&&list.every(k=>Object.hasOwn(o,k));
export const paDepth=row=>Math.max(...row.map(a=>a.depth));
export const paSpan=row=>44+25*row.length+row.reduce((s,b)=>s+b.clear,0);
export const paSpanFor=(side,w,d,back)=>['left','right'].includes(side)?d-back:w;
export function paDistribute(length,count,old=[],depth=500){
  requirePA(whole(length,89,5800),'Для ряда не хватает места. Увеличьте размер или измените форму.');
  if(count==null){
    const score=n=>{
      const c=(length-44)/n-25;
      return Math.max(0,600-c,c-1000)*10+Math.abs(c-800);
    };
    count=1;
    for(let n=2;n<=12;n++)if(score(n)<score(count))count=n;
  }
  const span=length-44-25*count;
  requirePA(whole(count,1,12)&&span>=20*count,'Опоры KPP 01 пересекаются. Уменьшите число секций.');
  requirePA(!old.slice(count).some(b=>b.fill?.length),'Сначала перенесите или очистите наполнение удаляемых секций.');
  return Array.from({length:count},(_,i)=>({...old[i],clear:Math.round((i+1)*span/count)-Math.round(i*span/count),depth:old[i]?.depth??depth}));
}
export function paLayout(shape,w,d,depth=500,previous=null){
  requirePA(known(paSides,shape),'Выберите форму гардеробной.');
  if(previous)for(const [j,key] of paSides[previous.shape].entries())
    requirePA(paSides[shape].includes(key)||!previous.rows[j].some(b=>b.fill?.length),'Сначала перенесите или очистите наполнение убираемого ряда.');
  const rows=[];
  for(const side of paSides[shape]){
    const i=previous?paSides[previous.shape].indexOf(side):-1;
    const prev=i>=0?previous.rows[i]:[];
    const span=paSpanFor(side,w,d,rows.length?paDepth(rows[0]):0);
    rows.push(prev.length&&span===paSpan(prev)?structuredClone(prev):paDistribute(span,prev.some(v=>v.fill?.length)?prev.length:null,prev,depth));
  }
  return {shape,finish:previous?.finish??'A26',mount:previous?.mount??'ceiling',rows};
}
// A moved divider only changes its two adjacent openings. Their total is invariant.
export function paMove(row,at,delta){
  requirePA(whole(at,1,row.length-1)&&Number.isInteger(delta),'Выберите промежуточную стойку.');
  const left=row[at-1].clear+delta,right=row[at].clear-delta;
  requirePA(Math.min(left,right)>=20,'Опоры KPP 01 пересекутся. Оставьте между стойками минимум 20 мм.');
  row[at-1].clear=left;row[at].clear=right;
}
export function paSetClear(row,i,value){
  requirePA(whole(i,0,row.length-1)&&whole(value,20,5731),'Укажите просвет целым числом в миллиметрах.');
  if(row.length===1){row[0].clear=value;return;}
  if(i===row.length-1)paMove(row,i,row[i].clear-value);
  else paMove(row,i+1,value-row[i].clear);
}
export function paPoint(run,u,z){
  const [x0,z0,c,s]=run.basis;
  return {x:x0+c*u-s*z,z:z0+s*u+c*z};
}
export function paPlan(W,H,D,r){
  requirePA(exact(r,['shape','mount','finish','rows'])&&known(paShapes,r.shape)&&known(paMounts,r.mount)&&known(paColors,r.finish),'Проверьте схему, опоры и цвет PA 02.');
  requirePA(whole(W,89,5800)&&whole(D,400,5800)&&whole(H,250,3000),'Проверьте габариты PA 02. Высота 250–3000 мм, длина ряда до 5800 мм.');
  const sides=paSides[r.shape],wall=r.mount==='wall',upper=r.mount==='adjust'?31:wall?0:13;
  requirePA(Array.isArray(r.rows)&&r.rows.length===sides.length,'Число рядов отличается от выбранной схемы.');
  const runs=[],posts=[],zones=[],warnings=[],cuts=new Map();
  let bays=0;
  const cut=(len,mitre)=>cuts.set(len+':'+mitre,{len,mitre,qty:(cuts.get(len+':'+mitre)?.qty||0)+1});
  for(const [i,row] of r.rows.entries()){
    const side=sides[i],name=names[side];
    requirePA(Array.isArray(row)&&whole(row.length,1,12),name+' · от 1 до 12 секций.');
    for(const [j,b] of row.entries()){
      requirePA((exact(b,['clear','depth'])||exact(b,['clear','depth','fill']))&&whole(b.clear,20,5731),name+' · секция '+(j+1)+' · проверьте расстояние между опорами.');
      requirePA(whole(b.depth,400,600),name+' · глубина секции '+(j+1)+' от 400 до 600 мм.');
      if(b.clear<600||b.clear>1000)warnings.push(name+' · секция '+(j+1)+' · '+b.clear+' мм в свету. Modus рекомендует 600–1000 мм.');
    }
    const length=paSpan(row),depth=paDepth(row),back=runs[0]?.depth??depth;
    requirePA(length===paSpanFor(side,W,D,back),name+' · сумма просветов и опор не совпадает с длиной ряда.');
    const basis={back:[0,0,1,0],front:[W,D,-1,0],left:[0,D,0,-1],right:[W,back,0,1]}[side];
    const run={i,side,name,basis,length,depth,bays:[],posts:[]},axis=depth/2;
    let u=22;
    const zone=(lo,hi,z0,z1,bay)=>{
      const a=paPoint(run,lo,z0),b=paPoint(run,hi,z1);
      const x=Math.min(a.x,b.x),z=Math.min(a.z,b.z),w=Math.abs(b.x-a.x),d=Math.abs(b.z-a.z);
      requirePA(x>=0&&z>=0&&x+w<=W&&z+d<=D,name+' · секция выходит за габарит.');
      zones.push({x,z,w,d,row:i,bay});
    };
    for(let j=0;j<=row.length;j++){
      const post={...paPoint(run,u,axis),u,row:i,index:j,height:H-84-upper,arm:wall?axis+12:0};
      posts.push(post);run.posts.push(post);
      cut(post.height,wall);if(wall)cut(post.arm,true);
      zone(u-22,u+22,wall?0:axis-38,axis+38,j);
      if(j===row.length)break;
      const b=row[j];
      run.bays.push({...b,start:u+12.5});
      zone(u+12.5,u+12.5+b.clear,axis-b.depth/2,axis+b.depth/2,j);
      u+=25+b.clear;bays++;
    }
    runs.push(run);
  }
  if(r.shape==='straight')requirePA(D===runs[0].depth,'Глубина изделия должна совпадать с самой глубокой секцией.');
  const aisle=r.shape==='parallel'?D-runs[0].depth-runs[1].depth:r.shape==='u'?W-runs[1].depth-runs[2].depth:null;
  if(aisle!==null){
    requirePA(aisle>0,'Противоположные ряды перекрывают проход. Увеличьте расстояние или уменьшите глубину.');
    if(aisle<800)warnings.push('Проход '+aisle+' мм. Проверьте проход и место для открывания.');
  }
  const count=posts.length,top=r.mount==='adjust'?'KPP 03':'KPP 02',cutlist=[...cuts.values()];
  const bill=[...cutlist.map(({len,mitre,qty})=>({name:'PA 02 '+r.finish+' · '+len+' мм'+(mitre?' · один торец 45°':''),qty,unit:'шт.'})),
    ...[['KPP 01',count],[top,count],['М5×8',count*(top==='KPP 02'?6:4)],...(wall?[['UPA',count],['М4×8 · в комплекте UPA',8*count]]:[])].map(([name,qty])=>({name,qty,unit:'шт.'}))];
  const metres=cutlist.reduce((s,b)=>s+b.len*b.qty,0)/1000;
  return paFill({W,H,D,wall,top,runs,posts,zones,bays,aisle,warnings,cutlist,bill,metres,title:'Гардеробная Modus PA 02 · '+paShapes[r.shape]},r,paPoint);
}
export function paRoomIssue(it,room,plan=paPlan(it.width,it.height,it.depth,it.modus_pa02)){
  if((it.elevation_mm??0)!==0||![0,90,180,270].includes(it.rotation??0))return 'Установите стойки PA 02 на пол вдоль стены.';
  if(!plan.wall)return it.height!==room.height?'Для опоры в потолок задайте высоту комнаты или выберите «Пол — стена».':'';
  const i=(it.rotation||0)/90,c=[1,0,-1,0][i],s=[0,1,0,-1][i];
  const x=it.x*c+it.z*s,z=it.z*c-it.x*s,w=i%2?room.depth:room.width,d=i%2?room.width:room.depth;
  const gaps={back:(d-it.depth)/2+z,front:(d-it.depth)/2-z,left:(w-it.width)/2+x,right:(w-it.width)/2-x};
  for(const row of plan.runs)if(Math.abs(gaps[row.side])>.5)return row.name+' · крепление KPP 02 должно примыкать к стене. Измените габарит или положение.';
  return '';
}
// Longest continuous interval on one wall, after projection of the room and
// existing furniture into the same local coordinates as the rack.
export function paFreeRun(room,rotation,depth,height,boxes){
  const i=rotation/90,c=[1,0,-1,0][i],s=[0,1,0,-1][i];
  const w=i%2?room.depth:room.width,d=i%2?room.width:room.depth;
  const edge=(x,z)=>[x*c+z*s+w/2,z*c-x*s+d/2];
  const spans=[];
  for(const b of boxes.flatMap(b=>b.areas||[b])){
    const [x,z]=edge(b.minX,b.minZ),[X,Z]=edge(b.maxX,b.maxZ);
    if(b.minY>=height||b.maxY<=0||Math.min(z,Z)>=depth||Math.max(z,Z)<=0)continue;
    spans.push([Math.max(0,Math.floor(Math.min(x,X))),Math.min(w,Math.ceil(Math.max(x,X)))]);
  }
  let start=0,width=0,last=0;
  spans.push([Math.floor(w),w]);
  for(const [a,b] of spans.sort((a,b)=>a[0]-b[0])){
    if(a-last>width){start=last;width=a-last}
    last=Math.max(last,b);
  }
  if(width<89||width>=w)return null;
  width=Math.min(width,5800);
  return {width,anchor:w===width?0:2*start/(w-width)-1};
}
export function paNative(it){
  paPlan(it.width,it.height,it.depth,it.modus_pa02);
  return {source_file:'PA 02 - Стойка 2503.fr3d',source_sha256:'fb59f69e34582924a4efeb37603d622962afeb62209d4a3f7d8159468388b75f',
    name:it.name,production_note:it.production_note||'',width:it.width,height:it.height,depth:it.depth,
    rotation:it.rotation,x:it.x,z:it.z,modus_pa02:it.modus_pa02};
}
globalThis.MF_PA02={paPlan,paRoomIssue,paNative};
