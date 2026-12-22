import models from './modus-kitchen.json' with {type:'json'};
import pulls from './modus-pulls.json' with {type:'json'};
import {layoutModusKitchen} from './modus-kitchen.mjs';

export const pitches=p=>p?.series==='RT'?models.items[p.modus].pitch:[];
const rounded=n=>Math.round(n*1000)/1000;
const mm=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi&&Number.isInteger(2*v);
export function cutAxes({length,end,step}){
 if(!mm(length,60,3100)||!mm(end,8,200)||!mm(step,32,500)||length-2*end<16)
  throw Error('RP · отрезок 60–3100 мм, отступ 8–200 мм, между крайними осями от 16 мм, шаг 32–500 мм.');
 const span=length-2*end,n=Math.ceil(span/step);
 return Array.from({length:n+1},(_,i)=>rounded(end+span*i/n));
}
export function installedProduct(p,install){
 if(!install)return p;
 if(install.kind==='pitch'&&pitches(p).includes(install.pitch)){
  const a=(p.length-install.pitch)/2;
  return {...p,pitch:install.pitch,fix:[a,p.length-a],install};
 }
 if(install.kind==='cut'&&p?.series?.startsWith('RP ')){
  return {...p,length:install.length,fix:cutAxes(install),pitch:null,install};
 }
 if(['inner','outer'].includes(install.kind)&&p?.series==='TW 06'){
  if(install.kind==='inner'&&(!mm(install.length,40,5000)||!mm(install.offset,1,5000)))
   throw Error('TW 06 · укажите длину выреза от 40 мм и расстояние от края от 1 мм.');
  return {...p,install};
 }
 throw Error('Способ установки не подходит выбранной ручке. Проверьте серию и длину.');
}
export function insetPlan(h,span,across=720){
 const p=installedProduct(pulls[h.article],h.install);
 if(p?.series!=='TW 06'||!h.install)return null;
 const {kind,length,offset}=h.install;
 return layoutModusKitchen(models,'TW 06',{mode:kind,span:length??span,offset,width:span,height:across,thickness:18});
}
export function installNote(article,install,span){
 const p=installedProduct(pulls[article],install);
 if(!install||!p)return '';
 if(install.kind==='pitch')return 'RT · '+p.pitch+' мм между осями · Ø5 насквозь под М4';
 if(install.kind==='cut')return p.series+' '+p.color+' · отрезок '+p.length+' мм из 3100 · Ø3 × 3 с тыла · оси от начала '+p.fix.join(' / ')+' мм';
 const inner=install.kind==='inner';
 return (inner?'Вырез '+install.length+' × 28 мм от '+install.offset+' мм · паз 3 × 11 мм':'На весь торец · вычет 28 мм · паз 3 × 10 мм')+
  ' · ось 9,8 мм от лица · 2 '+(inner?'внутренние':'наружные')+' заглушки'+
  (inner||span?' · профиль '+rounded(inner?install.length-4:span-3.4)+' мм':' · профиль короче торца на 3,4 мм');
}
export function carryInstall(prev,next,install){
 if(!install)return;
 const a=pulls[prev],b=pulls[next];
 if(!a||!b||a.series!==b.series)return;
 if(install.kind==='pitch')return {kind:'pitch',pitch:pitches(b)[pitches(a).indexOf(install.pitch)]};
 return {...install};
}
