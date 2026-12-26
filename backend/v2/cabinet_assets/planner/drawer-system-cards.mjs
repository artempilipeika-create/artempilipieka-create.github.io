import {metalDrawerSystems,drawerLengthLabel} from './workshop-drawer-kits.mjs';

const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const root='/account/planner/';
export function drawerSeriesPhoto(key){
 if(key.startsWith('legrabox'))return root+'drawer-kit-photos/'+key+'.jpeg';
 if(key.startsWith('aq'))return root+'drawer-kit-photos/aq.webp';
 return root+'drawer-kit-photos/slimbox.webp';
}
export function updateDrawerSystemFits(box,fit){
 for(const card of box.querySelectorAll('button[data-drawer-system]:not([data-drawer-system=""])')){
  const detail=card.querySelector('[data-drawer-fit]');
  try{
   detail.textContent=drawerLengthLabel(fit(card.dataset.drawerSystem));
   card.dataset.unavailable='false';card.hidden=false;card.disabled=false;card.style.display='';
  }catch(error){
   detail.textContent=error.message.replace(/^.*? · /,'');
   card.dataset.unavailable='true';card.disabled=true;
   card.hidden=card.getAttribute('aria-pressed')!=='true';card.style.display=card.hidden?'none':'';
   if(!card.hidden)detail.textContent+=' Выберите замену.';
  }
 }
}

export function drawerSystemCards(parent,{inside=false,selected='',apply,wood=true,title='Система шуфляды',alwaysOpen=false,fit,hidden=false}){
 const box=el(alwaysOpen?'fieldset':'details');box.className='drawer-system-cards';
 const active=metalDrawerSystems[selected];
 const caption=active?.name??(wood?'Деревянный короб':'Выбрать систему');
 box.append(el(alwaysOpen?'legend':'summary',alwaysOpen?title:title+' · '+caption));
 if(alwaysOpen&&!hidden)box.append(el('p','Одна система для всех шуфляд в тумбах стола. Длина зависит от глубины корпуса.'));
 const list=el('div');list.className='drawer-system-grid';
 const products=Object.entries(metalDrawerSystems).filter(([id,p])=>p.inside===inside&&
  (hidden?Boolean(p.hiddenOnly||id==='slimbox-inner'||id.startsWith('legrabox-inner-')):!p.hiddenOnly));
 for(const [key,p] of [...(wood?[['',{name:'Деревянный короб',finish:'Шариковые направляющие'}]]:[]),...products]){
  const b=el('button');b.type='button';b.dataset.drawerSystem=key;b.setAttribute('aria-label',p.name+(key?'':' · '+p.finish));b.setAttribute('aria-pressed',String((selected??'')===key));
  const img=el('img');img.src=key?drawerSeriesPhoto(key):root+'execution-card-images/drawer-drawer-system-ball.webp';img.alt='';img.loading=alwaysOpen?'eager':'lazy';
  img.addEventListener('error',()=>{img.hidden=true;},{once:true});
  b.append(img,el('strong',p.name),el('small',p.finish+(key?' · Фото серии':'')));
  if(fit&&key){const detail=el('small');detail.dataset.drawerFit='';b.append(detail);}
  if(hidden)b.setAttribute('aria-label',p.name+' · '+p.finish);
  b.onclick=()=>apply(key||null);list.append(b);
 }
 box.append(list);parent.append(box);
 if(fit)updateDrawerSystemFits(box,fit);
 return box;
}
