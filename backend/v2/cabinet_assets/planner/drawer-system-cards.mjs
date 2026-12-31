import {metalDrawerSystems,drawerLengthLabel} from './workshop-drawer-kits.mjs';

import {runnerInfo} from './mf-supplier.mjs';
const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const root='/account/planner/';
export function drawerSeriesPhoto(key){
 if(key.startsWith('av-')){
  const h=Number(key.slice(3)),top=80-h*.14;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 104"><rect width="180" height="104" fill="#eef2f4"/><g stroke="#53616c" stroke-linejoin="round"><path fill="#d0dbe1" d="M20 70l59-28 81 13-59 30z"/><path fill="#fff" d="M20 70V${top-15}l59-28v${85-top}zM79 42V${top-43}l81 13v${85-top}z"/><path fill="#fdfefe" d="M101 85V${top}l59-30v${85-top}z"/><path fill="#e1e9ed" d="M20 70V${top-15}l81 15v${85-top}z"/><path d="M103 89l56-29" stroke-width="3"/></g></svg>`;
  return 'data:image/svg+xml,'+encodeURIComponent(svg);
 }
 if(key.startsWith('legrabox'))return root+'drawer-kit-photos/'+key+'.jpeg';
 if(key.startsWith('aq'))return root+'drawer-kit-photos/aq.webp';
 return root+'drawer-kit-photos/slimbox.webp';
}
export const drawerMaker=id=>id.startsWith('av-')?'Hettich':id.startsWith('legrabox')?'Blum':id.startsWith('aq-')?'Westline':id.startsWith('slimbox')?'AKS':'';
function filterCards(box){
 const maker=box.dataset.filterMaker||'';
 for(const card of box.querySelectorAll('button[data-drawer-system]')){
  const unavailable=card.dataset.unavailable==='true';
  card.hidden=(unavailable&&card.getAttribute('aria-pressed')!=='true')||
    Boolean(maker&&drawerMaker(card.dataset.drawerSystem)!==maker);
  card.style.display=card.hidden?'none':'';
 }
 for(const button of box.querySelectorAll('[data-maker-filter]')){
  const key=button.dataset.makerFilter;
  button.setAttribute('aria-pressed',String(maker===key));
  button.disabled=Boolean(key&&![...box.querySelectorAll('button[data-drawer-system]')].some(card=>
    drawerMaker(card.dataset.drawerSystem)===key&&card.dataset.unavailable!=='true'));
 }
 // A depth change can remove the last fitting kit in the selected brand.
 if(maker&&box.querySelector('[data-maker-filter][aria-pressed="true"]')?.disabled){
  box.dataset.filterMaker='';filterCards(box);
 }
}
const adjustable=new WeakMap();
export function* runnerAlternatives(card,match){
 const box=card.closest('.drawer-system-cards'),config=adjustable.get(box);
 if(!config||box.closest('[hidden]'))return;
 const id=card.dataset.drawerSystem,product=metalDrawerSystems[id];
 const current=JSON.parse(card.dataset.runnerSkus||'[]'),seen=new Set();
 for(const size of product?.sizes??[])for(const kit of size.kits){
  if(kit.missing||seen.has(kit.length))continue;
  const codes=runnerInfo({kit}).codes.filter(code=>!current.includes(code)&&match(code));
  if(!codes.length)continue;
  try{
   const next=config.fit(id,kit.length),info=runnerInfo(next);
   if(next.kit.length!==kit.length)continue;
   seen.add(kit.length);
   for(const code of info.codes.filter(c=>!current.includes(c)&&match(c))){
    const label=product.name+' · '+kit.length+' мм · дно '+info.size;
    yield {code,label,brand:drawerMaker(id),kind:'Ящики',run:()=>{
     const now=config.fit(id,kit.length);
     if(!runnerInfo(now).codes.includes(code)||runnerInfo(now).size!==info.size)throw Error('Размеры изменились. Повторите поиск.');
     const prev=box.querySelector('[aria-pressed="true"][data-drawer-system]');
     const old=[prev?.getAttribute('aria-label'),prev?.dataset.runnerSize].filter(Boolean).join(' · ');
     if(confirm('Заменить комплект и пересчитать детали и присадку?\\n'+old+' → '+label+'\\n'+code))config.apply(id,kit.length);
    }};
   }
  }catch{/* This length does not fit the current cabinet. */}
 }
}
export function updateDrawerSystemFits(box,fit){
 if(adjustable.has(box))adjustable.get(box).fit=fit;
 for(const card of box.querySelectorAll('button[data-drawer-system]:not([data-drawer-system=""])')){
  const detail=card.querySelector('[data-drawer-fit]');
  try{
   const choice=fit(card.dataset.drawerSystem);
   const {codes,size}=runnerInfo(choice);
   card.dataset.runnerSkus=JSON.stringify(codes);
   card.dataset.runnerSize=size;
   card.dataset.runnerBrand=drawerMaker(card.dataset.drawerSystem);
   detail.textContent=drawerLengthLabel(choice);
   const source=choice.kit.fragment??choice.product;
   if(source?.source)detail.title='Фрагмент БАЗИС · '+source.source;
   card.dataset.unavailable='false';card.hidden=false;card.disabled=false;card.style.display='';
  }catch(error){
   delete card.dataset.runnerSkus;delete card.dataset.runnerSize;
   detail.title='';detail.textContent=error.message.replace(/^.*? · /,'');
   card.dataset.unavailable='true';card.disabled=true;
   card.hidden=card.getAttribute('aria-pressed')!=='true';card.style.display=card.hidden?'none':'';
   if(!card.hidden)detail.textContent+=' Выберите замену.';
  }
 }
 filterCards(box);
}

export function drawerSystemCards(parent,{inside=false,selected='',apply,wood=true,title='Система шуфляды',alwaysOpen=false,fit,hidden=false,byLength=false}){
 const box=el(alwaysOpen?'fieldset':'details');box.className='drawer-system-cards';
 if(byLength&&fit)adjustable.set(box,{apply,fit});
 const active=metalDrawerSystems[selected];
 const caption=active?.name??(wood?'Деревянный короб':'Выбрать систему');
 box.append(el(alwaysOpen?'legend':'summary',alwaysOpen?title:title+' · '+caption));
 if(alwaysOpen&&!hidden)box.append(el('p','Одна система для всех шуфляд в тумбах стола. Длина зависит от глубины корпуса.'));
 const list=el('div');list.className='drawer-system-grid';
 const products=Object.entries(metalDrawerSystems).filter(([id,p])=>p.inside===inside&&
  (hidden?Boolean(p.hiddenOnly||id==='slimbox-inner'||id.startsWith('legrabox-inner-')):!p.hiddenOnly));
 const makers=[...new Set(products.map(([id])=>drawerMaker(id)).filter(Boolean))];
 if(makers.length>1){
  const filters=el('div');filters.className='drawer-maker-filter';
  filters.setAttribute('role','group');filters.setAttribute('aria-label','Показать системы производителя');
  for(const key of ['',...makers]){
   const b=el('button',key||'Все');b.type='button';b.dataset.makerFilter=key;
   b.setAttribute('aria-pressed',String(!key));
   b.onclick=()=>{box.dataset.filterMaker=key;filterCards(box);};
   filters.append(b);
  }
  box.append(filters);
 }
 for(const [key,p] of [...(wood?[['',{name:'Деревянный короб',finish:'Шариковые направляющие'}]]:[]),...products]){
  const b=el('button');b.type='button';b.dataset.drawerSystem=key;b.setAttribute('aria-label',p.name+(key?'':' · '+p.finish));b.setAttribute('aria-pressed',String((selected??'')===key));
  const img=el('img');img.src=key?drawerSeriesPhoto(key):root+'execution-card-images/drawer-drawer-system-ball.webp';img.alt='';img.loading=alwaysOpen?'eager':'lazy';
  img.addEventListener('error',()=>{img.hidden=true;},{once:true});
  b.append(img,el('strong',(drawerMaker(key)==='Westline'?'Westline ':'')+p.name),el('small',p.finish+(key.startsWith('av-')?' · Схема':key?' · Фото серии':'')));
  if(fit&&key){const detail=el('small');detail.dataset.drawerFit='';b.append(detail);}
  if(hidden)b.setAttribute('aria-label',p.name+' · '+p.finish);
  b.onclick=()=>apply(key||null);list.append(b);
 }
 box.append(list);parent.append(box);
 if(fit)updateDrawerSystemFits(box,fit);
 return box;
}
