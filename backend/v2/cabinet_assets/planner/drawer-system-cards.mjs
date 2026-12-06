import {metalDrawerSystems} from './workshop-drawer-kits.mjs';

const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const root='/account/planner/';
function photo(key){
 if(key.startsWith('legrabox'))return root+'drawer-kit-photos/'+key+'.jpeg';
 if(key.startsWith('aq'))return root+'drawer-kit-photos/aq.webp';
 return root+'drawer-kit-photos/slimbox.webp';
}
export function drawerSystemCards(parent,{inside=false,selected='',apply,wood=true,title='Система шуфляды'}){
 const box=el('details');box.className='drawer-system-cards';
 const active=metalDrawerSystems[selected];box.append(el('summary',title+' · '+(active?.name??'Деревянный короб')));
 const list=el('div');list.className='ai-hinge-grid';
 const products=Object.entries(metalDrawerSystems).filter(([,p])=>p.inside===inside);
 for(const [key,p] of [...(wood?[['',{name:'Деревянный короб',finish:'Шариковые направляющие'}]]:[]),...products]){
  const b=el('button');b.type='button';b.dataset.drawerSystem=key;b.setAttribute('aria-pressed',String((selected??'')===key));
  const img=el('img');img.src=key?photo(key):root+'execution-card-images/drawer-drawer-system-ball.webp';img.alt='';img.loading='lazy';
  b.append(img,el('strong',p.name),el('small',p.finish+(key?' · Фото серии':'')));
  b.onclick=()=>apply(key||null);list.append(b);
 }
 box.append(list);parent.append(box);return box;
}
