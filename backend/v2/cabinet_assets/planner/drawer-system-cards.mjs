import {metalDrawerSystems,drawerLengthLabel} from './workshop-drawer-kits.mjs';

import {runnerInfo,kitSearchCodes,drawerBoardText} from './mf-supplier.mjs';
const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const root='/account/planner/';
export function drawerSeriesPhoto(key){
 const photo=metalDrawerSystems[key]?.photo;
 if(key.startsWith('blum-')||metalDrawerSystems[key]?.box)return root+'drawer-kit-photos/'+photo+'.jpg';
 if(photo)return root+'drawer-kit-photos/'+photo+'.png';
 if(key.startsWith('legrabox'))return root+'drawer-kit-photos/'+key+'.jpeg';
 if(key.startsWith('aq'))return root+'drawer-kit-photos/aq.webp';
 return root+'drawer-kit-photos/slimbox.webp';
}
export const drawerMaker=id=>id.startsWith('av-')||id.startsWith('ht-')?'Hettich':id.startsWith('legrabox')||id.startsWith('blum-')||metalDrawerSystems[id]?.box?'Blum':id.startsWith('aq-')?'Westline':id.startsWith('slimbox')?'AKS':'';
function filterCards(box){
 const maker=box.dataset.filterMaker||'';
 const tabs=box.querySelector('[data-blum-series]');
 if(tabs){tabs.hidden=maker!=='Blum';tabs.style.display=tabs.hidden?'none':'';}
 const series=maker==='Blum'?box.dataset.blumFilter:'';
 const finishes=box.querySelector('[data-drawer-finishes]');
 if(finishes){finishes.hidden=maker!=='Hettich';finishes.style.display=finishes.hidden?'none':'';}
 const value=maker==='Hettich'?box.dataset.finishFilter:'';
 for(const card of box.querySelectorAll('button[data-drawer-system]')){
  const unavailable=card.dataset.unavailable==='true';
  card.hidden=(unavailable&&card.getAttribute('aria-pressed')!=='true')||
    Boolean(maker&&drawerMaker(card.dataset.drawerSystem)!==maker)||
    Boolean(series&&!(metalDrawerSystems[card.dataset.drawerSystem]?.name??'').toUpperCase().includes(series==='TANDEM'?'TANDEM ':series))||
    Boolean(value&&!metalDrawerSystems[card.dataset.drawerSystem]?.finish.startsWith(value));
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
  const codes=kitSearchCodes({kit}).filter(code=>!current.includes(code)&&match(code));
  if(!codes.length)continue;
  try{
   const next=config.fit(id,kit.length),info=runnerInfo(next);
   if(next.kit.length!==kit.length)continue;
   seen.add(kit.length);
   for(const code of kitSearchCodes(next).filter(c=>!current.includes(c)&&match(c))){
    const label=product.name+' · '+product.finish+' · '+kit.length+(product.shelf?' мм · полка ':' мм · дно ')+info.size;
    yield {code,label,brand:drawerMaker(id),kind:'Ящики',run:()=>{
     const now=config.fit(id,kit.length);
     if(!kitSearchCodes(now).includes(code)||runnerInfo(now).size!==info.size)throw Error('Размеры изменились. Повторите поиск.');
     const prev=box.querySelector('[aria-pressed="true"][data-drawer-system]');
     const old=[prev?.getAttribute('aria-label'),prev?.dataset.runnerSize].filter(Boolean).join(' · ');
     if(confirm('Заменить комплект и пересчитать детали и присадку?\\n'+old+' → '+label+'\\n'+code))config.apply(id,kit.length);
    }};
   }
  }catch{/* This length does not fit the current cabinet. */}
 }
}
// Pin the entered part number even when it happens to be the automatic length today.
export function applyRunnerCode(card,code){
 const config=adjustable.get(card.closest('.drawer-system-cards'));
 if(!config||!card.dataset.runnerLength)return card.click();
 const id=card.dataset.drawerSystem,length=Number(card.dataset.runnerLength);
 const now=config.fit(id,length);
 if(now.kit.length!==length||!kitSearchCodes(now).includes(code)||runnerInfo(now).size!==card.dataset.runnerSize)
  throw Error('Размеры изменились. Повторите поиск.');
 config.apply(id,length);
}

export function updateDrawerSystemFits(box,fit){
 if(adjustable.has(box))adjustable.get(box).fit=fit;
 for(const card of box.querySelectorAll('button[data-drawer-system]:not([data-drawer-system=""])')){
  const detail=card.querySelector('[data-drawer-fit]');
  try{
   const key=card.dataset.drawerSystem;
   delete card.dataset.proposedLength;
   let choice;
   try{choice=fit(key)}catch(problem){
    // For example, a 500 mm pin has no exact match in the 551H range.
    // Preview a new length only on an alternative card. Never mutate the
    // selected drawer or an explicitly requested SKU when it does not fit.
    if(!adjustable.has(box)||(metalDrawerSystems[key]?.stock!==18&&!metalDrawerSystems[key]?.box)||card.getAttribute('aria-pressed')==='true')throw problem;
    choice=fit(key,null);
    card.dataset.proposedLength=String(choice.kit.length);
   }
   const {size}=runnerInfo(choice);
   card.dataset.runnerSkus=JSON.stringify(kitSearchCodes(choice));
   card.dataset.runnerLength=String(choice.kit.length);
   card.dataset.runnerSize=size;
   card.dataset.runnerBrand=drawerMaker(card.dataset.drawerSystem);
   detail.textContent=(card.dataset.proposedLength?'Смена длины · ':'')+drawerLengthLabel(choice)+(choice.kit.boards.bottom?.h===8?' · дно 8 мм':'');
   if(['AKS','Blum'].includes(card.dataset.runnerBrand)){
    const {size,back}=drawerBoardText(choice);
    const side=kitSearchCodes(choice).find(s=>/^770[MCF]/.test(s));
    if(side)detail.textContent+=' · царга '+side;
    if(size)detail.textContent+=' · дно '+size;
    if(back)detail.textContent+=' · задняя стенка '+back;
   }
   if(choice.product.box){
    detail.textContent+=' · дно '+size+' · задняя стенка '+drawerBoardText(choice).back;
    if(choice.product.series==='METABOX')detail.textContent+=' · ход на экране условный, 75%';
    if(choice.kit.fragment.faceGap)detail.textContent+=' · зазор '+choice.kit.fragment.faceGap+' мм';
   }else if(choice.product.stock===18){
    detail.textContent+=choice.kit.shop?' · Собирали в цехе':' · Проверено в БАЗИСе · Нужна пробная сборка';
    if(/^blum-tandem-55[01]/.test(choice.system))detail.textContent+=' · ход на экране условный, 75%';
    if(choice.kit.spring)detail.textContent+=' · '+choice.kit.spring;
    if(choice.product.touch)detail.textContent+=' · зазор '+choice.kit.fragment.faceGap+' мм';
   }
   const source=choice.kit.fragment?.runner??choice.kit.fragment??choice.product;
   if(source?.source)detail.title='Фрагмент БАЗИС · '+source.source;
   card.dataset.unavailable='false';card.hidden=false;card.disabled=false;card.style.display='';
  }catch(error){
   delete card.dataset.runnerSkus;delete card.dataset.runnerSize;delete card.dataset.runnerLength;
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
 const caption=(active?.photo?active.name+' · '+active.finish:active?.name)??(wood?'Деревянный короб':'Выбрать систему');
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
 if(makers.includes('Blum')){
  const row=el('div');row.dataset.blumSeries='';row.className='drawer-maker-filter';row.hidden=true;row.style.display='none';
  row.setAttribute('role','group');row.setAttribute('aria-label','Серия Blum');
  for(const series of ['','TANDEMBOX','LEGRABOX','METABOX','MOVENTO','TANDEM']){
   if(series&&!products.some(([,p])=>p.name.toUpperCase().includes(series==='TANDEM'?'TANDEM ':series)))continue;
   const b=el('button',series||'Все серии');b.type='button';b.setAttribute('aria-pressed',String(!series));
   b.onclick=()=>{box.dataset.blumFilter=series;for(const c of row.children)c.setAttribute('aria-pressed',String(c===b));filterCards(box)};
   row.append(b);
  }
  box.append(row);
 }
 if(makers.includes('Hettich')){
  const row=el('div');row.dataset.drawerFinishes='';row.className='drawer-maker-filter';row.hidden=true;row.style.display='none';
  row.setAttribute('role','group');row.setAttribute('aria-label','Исполнение Hettich');
  for(const finish of ['','Белый','Антрацит','Серебристый','ЛДСП']){
   const b=el('button',finish||'Все исполнения');b.type='button';
   b.setAttribute('aria-pressed',String(!finish));
   b.onclick=()=>{
    box.dataset.finishFilter=finish;
    for(const choice of row.children)choice.setAttribute('aria-pressed',String(choice===b));
    filterCards(box);
   };
   row.append(b);
  }
  box.append(row);
 }
 for(const [key,p] of [...(wood?[['',{name:'Деревянный короб',finish:'Шариковые направляющие'}]]:[]),...products]){
  const b=el('button');b.type='button';b.dataset.drawerSystem=key;b.setAttribute('aria-label',p.name+(!key||p.photo?' · '+p.finish:''));b.setAttribute('aria-pressed',String((selected??'')===key));
  const img=el('img');img.src=key?drawerSeriesPhoto(key):root+'execution-card-images/drawer-drawer-system-ball.webp';img.alt='';img.loading=alwaysOpen?'eager':'lazy';
  if(p.photoSource)img.dataset.source=p.photoSource;
  img.addEventListener('error',()=>{img.hidden=true;},{once:true});
  b.append(img,el('strong',(drawerMaker(key)==='Westline'?'Westline ':'')+p.name),el('small',p.finish+(key?' · Фото серии':'')));
  if(fit&&key){const detail=el('small');detail.dataset.drawerFit='';b.append(detail);}
  if(hidden)b.setAttribute('aria-label',p.name+' · '+p.finish);
  b.onclick=()=>b.dataset.proposedLength?apply(key,Number(b.dataset.proposedLength)):apply(key||null);list.append(b);
 }
 box.append(list);parent.append(box);
 if(fit)updateDrawerSystemFits(box,fit);
 return box;
}
