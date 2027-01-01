import {selectablePulls,kitchenHandleCategory,kitchenHandleLabel} from './kitchen-handles.mjs?v=20261211-constructive-fixes';
import {profile,priceFor} from './mf-supplier.mjs';
import {runnerAlternatives,applyRunnerCode} from './drawer-system-cards.mjs';
import {brandOf} from './pull-catalogue.mjs';

export const articleKey=value=>String(value??'').normalize('NFKC').toLowerCase().replace(/ё/g,'е')
 .replace(/[х×]/g,'x').replace(/[^a-zа-я0-9+]/g,'');
export function articleScore(query,sku,title){
 const q=articleKey(query),code=articleKey(sku);
 if(!q)return 0;
 return code===q?4:code.startsWith(q)?3:code.includes(q)?2:articleKey(title).includes(q)?1:0;
}

// A filter can hide a compatible SKU. Register its original action with the editor,
// keeping the same availability, validation and manual override rules.
import {family,withStar,favouritePanel} from './favourites.mjs';
const alternatives=new WeakMap();
export function articleChoices(editor,rows){
 alternatives.set(editor,rows);
 editor.dataset.articleChoices='';
}
function choose(field,value){
 if(!field||field.disabled||![...field.options].some(o=>o.value===value&&!o.disabled))
  throw Error('Для этого изделия вариант недоступен.');
 field.value=value;
 field.dispatchEvent(new Event('change',{bubbles:true}));
}
export function rowPullChoices(brand,category,model,products=selectablePulls){
 articleChoices(model,products.map(([code,p])=>[code,kitchenHandleLabel(code),()=>{
  const maker=brandOf(code),type=kitchenHandleCategory(p);
  if(brand.value!==maker)choose(brand,maker);
  if(category.value!==type)choose(category,type);
  choose(model,code);
 }]));
}
const attributes=['sku','hingeArticle','plateArticle','pullArticle','railArticle','foot','finish','fittingVariant','drawerSystem','pull'];
function* options(scope,q){
 for(const el of scope.querySelectorAll('select,button,[data-article-choices]')){
  if(el.closest('.article-search,.case-presets,.case-joints')||el.matches(':disabled')&&!alternatives.has(el)&&!el.dataset.drawerSystem)continue;
  const title=el.getAttribute('aria-label')||el.closest('label')?.firstChild?.textContent||'';
  const group=el.closest('details')?.querySelector(':scope > summary')?.textContent||
   el.closest('fieldset')?.querySelector(':scope > legend')?.textContent||'';
  const context=[group,title].filter(Boolean).join(' · ');
  if(alternatives.has(el)&&el.dataset.unavailable!=='true'){
   for(const [code,label,run,meta] of alternatives.get(el))yield {el,code,label,run,context,...meta};
  }
  if(el.dataset.drawerSystem&&q.length>=3){
   for(const item of runnerAlternatives(el,code=>articleKey(code).includes(q)))yield {el,context:group+' · '+el.dataset.drawerSystem,...item};
  }
  if(el.dataset.runnerSkus&&el.dataset.unavailable!=='true'&&!el.matches(':disabled')&&!el.parentElement.closest('[hidden]')){
   const box=el.closest('.drawer-system-cards'),prev=box?.querySelector('[aria-pressed="true"][data-drawer-system]');
   const describe=b=>[b?.getAttribute('aria-label'),b?.dataset.runnerLength?b.dataset.runnerLength+' мм':'',b?.dataset.runnerSize?'дно '+b.dataset.runnerSize:''].filter(Boolean).join(' · ');
   for(const code of JSON.parse(el.dataset.runnerSkus)){
    yield {el,code,label:describe(el),brand:el.dataset.runnerBrand,kind:'Ящики',context:group+' · '+el.dataset.drawerSystem,run:()=>{
     if(el.disabled||el.dataset.unavailable==='true'||!JSON.parse(el.dataset.runnerSkus||'[]').includes(code))throw Error('Размеры изменились. Повторите поиск.');
     if(prev!==el&&!confirm('Заменить комплект и пересчитать детали и присадку?\n'+(describe(prev)||'Без системы')+' → '+describe(el)+'\n'+code))return;
     if(el.hidden)box.querySelector('[data-maker-filter=""]')?.click();
     applyRunnerCode(el,code);
    }};
   }
  }
  if(el.closest('[hidden]')||el.matches(':disabled'))continue;
  if(el.tagName==='SELECT'){
   for(const option of el.options){
    const code=option.value,label=option.text;
    if(option.disabled||!code||!(/\d{4}|[a-zа-я]\s*\d.*\d/i.test(code+' '+label)||
     /петл|направляющ|механизм|опор|ручк|крепл|планк|карго|шуфляд|сушк|подъём|подвес|штанг|толкател/i.test(title)))continue;
    yield {el,code,label,context,run:()=>choose(el,code)};
   }
  }else if(el.tagName==='BUTTON'){
   const key=attributes.find(k=>el.dataset[k]);
   if(!key||el.dataset.unavailable==='true')continue;
   const code=el.dataset[key],label=title||el.querySelector('figcaption')?.textContent||el.textContent;
   yield {el,code,label,context:group,run:()=>el.click()};
  }
 }
}
export function* pullIndex(){
 for(const [code] of selectablePulls)yield [code,kitchenHandleLabel(code)];
}
export function articleSearch(parent,scope=parent,directory){
 const wrap=document.createElement('div'),input=document.createElement('input'),list=document.createElement('div');
 wrap.className='article-search';input.type='search';input.autocomplete='off';
 input.setAttribute('aria-label','Поиск фурнитуры по артикулу');input.placeholder='Поиск фурнитуры по артикулу или названию';
 list.hidden=true;list.className='article-results';list.setAttribute('aria-label','Найденная фурнитура');
 wrap.append(input,list);parent.append(wrap);
 if(globalThis.MF_FAVOURITES_OWNER){
  const browse=document.createElement('button');browse.type='button';browse.textContent='Справочник фурнитуры';
  browse.style.cssText='background:transparent;color:inherit;border:0;text-decoration:underline;font-size:12px;cursor:pointer;padding:4px 0';
  browse.onclick=async()=>{
   const {browseArticles}=await import('./mf-directory-ui.mjs');
   browseArticles(input.value,code=>{input.value=code;input.dispatchEvent(new Event('input'));input.focus()});
  };
  wrap.append(browse);
 }
 const refresh=favouritePanel(wrap,code=>{
  input.value=code;input.dispatchEvent(new Event('input'));input.focus();
 });
 const clear=()=>{input.value='';list.hidden=true;list.replaceChildren();};
 input.onkeydown=e=>{
  if(e.key==='Enter'){e.preventDefault();list.querySelector('button')?.focus();}
  if(e.key==='Escape'&&input.value){e.preventDefault();e.stopPropagation();clear();}
 };
 input.oninput=()=>{
  const q=articleKey(input.value);
  list.replaceChildren();list.hidden=!q;if(!q)return;
  if(q.length<2){list.textContent='Введите хотя бы два символа.';return;}
  const hits=[],seen=new Set(),pref=profile();
  const brands=globalThis.MF_PLANNER_BRIDGE?.state?.()?.hardwareBrands??{};
  if(brands.hinges)pref.brands['Петли']=brands.hinges;
  if(brands.drawers)pref.brands['Ящики']=pref.brands['Направляющие']=brands.drawers;
  if(brands.glass)pref.brands['Полкодержатели']=brands.glass;
  for(const item of options(scope,q)){
   const {code,label,context}=item,score=articleScore(q,code,label);
   const id=context+'|'+code;
   const system=item.el?.dataset?.drawerSystem;
   const current=system&&item.el.closest('.drawer-system-cards')?.querySelector('[aria-pressed="true"][data-drawer-system]')?.dataset.drawerSystem;
   const same=current&&current.replace(/-q$/,'')===system.replace(/-q$/,'');
   if(!score||seen.has(id))continue;
   const priority=item.brand&&(pref.brands[item.kind]===item.brand||item.kind==='Ящики'&&pref.brands['Направляющие']===item.brand);
   const price=item.brand?priceFor(pref,item.brand,code):'';
   seen.add(id);hits.push({...item,score:score+(priority?.25:0)+(same ? .15 : 0),context:[system&&item.brand?context.split(' · '+system)[0]:context,priority?'Мой производитель':'',price].filter(Boolean).join(' · ')});
  }
  // A directory result only changes the editor. Installation still requires
  // a compatible choice in the target section and an explicit click.
  if(directory){
   const present=new Set(hits.map(h=>h.code));
   for(const [code,label,section,visit] of directory()){
    const score=articleScore(q,code,label);
    if(!score||present.has(code))continue;
    present.add(code);
    hits.push({el:wrap,code,label,context:'Открыть раздел · '+section,score,run:()=>{
     visit();
     const destination=scope.querySelector('.article-search input');
     if(!destination||destination===input)return;
     destination.value=code;destination.dispatchEvent(new Event('input'));
     destination.focus();destination.scrollIntoView({block:'center'});
    }});
   }
  }
  if(!hits.length){list.textContent='На этом шаге совпадений нет. Откройте раздел нужной фурнитуры и проверьте тип изделия.';return;}
  for(const {el,run,code,label,context} of hits.sort((a,b)=>b.score-a.score).slice(0,hits.some(h=>h.kind==='Ящики'&&articleKey(h.code)===q)?120:30)){
   const btn=document.createElement('button'),sub=document.createElement('small');btn.type='button';
   btn.textContent=(/\d/.test(code)&&!articleKey(label).includes(articleKey(code))?code+' · ':'')+label;
   sub.textContent=context;btn.append(sub);
   btn.onclick=()=>{
    if(!el.isConnected)return clear();
    for(let d=el.closest('details');d;d=d.parentElement?.closest('details'))d.open=true;
    try{
     run();clear();
     if(el.isConnected){el.focus({preventScroll:true});el.scrollIntoView({block:'center'});}
    }catch(error){list.textContent=error.message;}
   };
   list.append(withStar(btn,family(label,context,code),code,label,refresh));
  }
  if(hits.length>30)list.append('Показаны первые 30. Уточните артикул.');
 };
}
