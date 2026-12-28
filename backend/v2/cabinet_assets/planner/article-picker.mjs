import {selectablePulls,kitchenHandleCategory,kitchenHandleLabel} from './kitchen-handles.mjs?v=20261211-constructive-fixes';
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
function* options(scope){
 for(const el of scope.querySelectorAll('select,button,[data-article-choices]')){
  if(el.closest('.article-search,.case-presets,.case-joints')||el.matches(':disabled')&&!alternatives.has(el))continue;
  const title=el.getAttribute('aria-label')||el.closest('label')?.firstChild?.textContent||'';
  const group=el.closest('details')?.querySelector(':scope > summary')?.textContent||
   el.closest('fieldset')?.querySelector(':scope > legend')?.textContent||'';
  const context=[group,title].filter(Boolean).join(' · ');
  if(alternatives.has(el)&&el.dataset.unavailable!=='true'){
   for(const [code,label,run] of alternatives.get(el))yield {el,code,label,run,context};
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
  const hits=[],seen=new Set();
  for(const item of options(scope)){
   const {code,label,context}=item,score=articleScore(q,code,label);
   const id=context+'|'+code;
   if(!score||seen.has(id))continue;
   seen.add(id);hits.push({...item,score});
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
  for(const {el,run,code,label,context} of hits.sort((a,b)=>b.score-a.score).slice(0,30)){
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
