import {edgeEdit,registerEdges} from './part-register.mjs';
import {withTape,tapeSnapshot,sideTape,tapeSlots} from './panel-tapes.mjs';

const element=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const button=(text,onclick)=>Object.assign(element('button',text),{type:'button',onclick});
const format=row=>row.article+' · '+row.name+' · '+row.width+' × '+row.thickness+' мм';
export function applyStock(panels,side,stock,gauge=null){
 if(!panels.length)throw Error('Выберите плиты для кромления.');
 const axis=panels[0].blank_axis;
 return panels.map(item=>{
  if(item.blank_axis!==axis)throw Error('Выберите детали с одинаковой ориентацией.');
  if(!stock)return withTape(item,side,null);
  const released=withTape(item,side,null);
  const next=edgeEdit(released,side,true,gauge);
  return withTape(next,side,stock);
 });
}

export function tapeLegend(reg,box){
 const label=element('label'),byArticle=element('input');
 byArticle.type='checkbox';byArticle.checked=!!reg.byArticle;
 byArticle.onchange=()=>{reg.byArticle=byArticle.checked;reg.draw();};
 label.append(byArticle,' Цвета по артикулу и толщине кромки');box.append(label);
 if(!reg.byArticle)return;
 const legend=element('div');legend.className='mf-reg-legend';
 for(const row of reg.palette.list){
  const key=element('span',row.label+(row.manual?' · назначено вручную':''));
  key.style.borderLeftColor=row.color;key.title=row.name+' · деталей '+row.panels.size;
  legend.append(key);
 }
 box.append(legend,element('small','Цвета схемы условные. Для торцов без совпадения указан декор плиты.'));
}
export function tapeCard(reg,it,targets,edge,mode){
 const {adapter,bridge}=reg.app,box=element('details'),head=element('summary','Кромка из каталога');
 box.dataset.panelTapes='';
 const query=element('input'),selected=element('p'),note=element('small'),list=element('div'),status=element('p');
 query.type='search';query.setAttribute('aria-label','Артикул или название кромки');
 query.placeholder='Артикул или название кромки';
 status.setAttribute('role','status');
 const buttonSearch=button('Найти кромку',()=>search(0)),nextPage=button('Ещё кромки',()=>search(offset));
 const reset=button('Вернуть подбор в цвет плиты',()=>commit(null));
 let serial=0,offset=0;
 const index=()=>Number(edge.value);
 const gauge=()=>mode.value==='keep'?null:Number(mode.value);
 const fits=row=>targets.every(panel=>Number(panel.blank_thickness_mm)<=row.width&&
  (gauge()??Number(panel.blank_edge_thickness_mm??1))===row.thickness);
 function clear(){
  serial++;list.replaceChildren();nextPage.hidden=true;status.textContent='';
 }
 function refresh(){
  clear();
  const i=index(),side=registerEdges(it).sides[i],stock=sideTape(it,i,adapter.material(it.body_variant_id));
  const manual=!!it.blank_edge_materials?.[i];
  selected.textContent=tapeSlots[i]+' · '+side.name+' · '+(!side.t?'без кромки':(manual?'вручную · ':'автоподбор · ')+(stock?format(stock):'нет точного совпадения'));
  reset.hidden=!targets.some(p=>p.blank_edge_materials?.[i]);
  const sizes=[...new Set(targets.map(p=>gauge()??Number(p.blank_edge_thickness_mm??1)))];
  buttonSearch.disabled=mode.value==='off'||sizes.length!==1;
  note.textContent=buttonSearch.disabled?'Для подбора укажите общую толщину ПВХ выше.':
   'Толщина '+sizes[0]+' мм для всех оклеенных торцов плиты. Декор меняется только на выбранном торце. Деталей · '+targets.length+'.';
 }
 function commit(stock){
  reg.edgeIndex=index();reg.edgeCatalogueOpen=true;
  reg.edit(stock?'Кромка из каталога':'Автоподбор кромки',()=>{
   if(!box.isConnected||targets.some(p=>!adapter.items.includes(p)))throw Error('Список деталей изменился. Откройте торец повторно.');
   return applyStock(targets,index(),stock,gauge());
  });
 }
 async function search(start){
  if(buttonSearch.disabled)return;
  if(!start)clear();
  const run=++serial,q=encodeURIComponent(query.value.trim());
  nextPage.hidden=true;status.textContent='Поиск по каталогу…';
  let cursor=start,pages=0,count=0,total=0;
  try{
   do{
    const reply=await bridge.request('/catalogue/edges?q='+q+'&limit=100&offset='+cursor);
    if(run!==serial||!box.isConnected)return;
    const rows=reply.items;total=Number(reply.total);
    if(!Array.isArray(rows)||!rows.length){cursor=total;break;}
    cursor+=rows.length;pages++;
    for(const entry of rows){
     let stock;try{stock=tapeSnapshot(entry);}catch{continue;}
     if(!fits(stock))continue;
     const pick=button(format(stock),()=>commit(stock));
     pick.dataset.tapeId=stock.edge_id;
     list.append(pick);count++;
    }
   }while(cursor<total&&!count&&pages<3);
   nextPage.hidden=cursor>=total;offset=cursor;
   status.textContent=list.childElementCount?'Найдено подходящих кромок · '+list.childElementCount+'. Нажмите на артикул для назначения.':
     cursor<total?'В этой части каталога подходящего размера нет. Продолжите поиск.':'Нет кромок такой толщины и ширины. Проверьте запрос или смените толщину.';
  }catch{if(run===serial)status.textContent='Каталог кромки недоступен. Проверьте подключение и доступ к каталогу.';}
 }
 query.oninput=clear;
 query.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();search(0);}};
 box.open=!!reg.edgeCatalogueOpen;box.ontoggle=()=>{if(box.isConnected)reg.edgeCatalogueOpen=box.open;};
 box.append(head,selected,reset,note,query,buttonSearch,status,list,nextPage);
 mode.addEventListener('change',refresh);refresh();
 reg.details.append(box);
 return refresh;
}
