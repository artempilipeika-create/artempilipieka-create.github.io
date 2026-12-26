import {fittingEditor} from './modus-install-ui.mjs';
import {sectionPicker} from './modus-section-picker.mjs';
import {articleChoices} from './article-picker.mjs';
import pulls,{brandOf,floorAllowed,upright,modusLabel,pullCaption} from './pull-catalogue.mjs';
import {baseWardrobeDoors,drawerFacades,handlePlacement,mirrorHandle,isFacadeProfile} from './wardrobe-door-layout.mjs';
import {hingeProduct} from './wardrobe-hinge-layout.mjs';
import {drawerSections} from './wardrobe-drawers.mjs';
import {sectionWidths} from './wardrobe-layout.mjs';
import {footHeight} from './plinth-options.mjs';
import {isEdgePull,validateEdgePull} from './wardrobe-edge-pulls.mjs';
import {kitchenHandleLabel} from './kitchen-handles.mjs';

const labels={doors:'Основные двери',upper:'Антресоли и верхние створки',drawers:'Наружные шуфляды'};
const groupOf=leaf=>leaf.slot!=null?'drawers':leaf.key?.startsWith('door-upper-')?'upper':'doors';
const face=(s,l)=>s.drawerBanks?.[l.slot]?.faces[l.index];
const valueOf=(s,l)=>l.slot!=null?face(s,l)?.handle:s.front?.handles?.[l.key];
const blocked=(s,l)=>{
 if(l.internal||s.coupeMS161||isFacadeProfile(valueOf(s,l)))return true;
 if(l.slot!=null)return !face(s,l)||s.drawerBanks[l.slot].opening==='push';
 const f=s.front,h=f?.hinges?.[l.key];
 return !f||h?.push||h?.special||h?.modusFrame||hingeProduct(f,l.key).frame||f.topProfile||
  f.division?.gola||f.edgeProfiles?.[l.key]?.length;
};
const baseOf=(s,l)=>(s.elevation??0)+footHeight(s)+l.bottom;
const sideOf=l=>l.side==='left'?'right':'left';
export function pullSetting(l,article,floorHeight,edge,install){
 const extras=install?{install:{...install}}:{};
 if(article==='none')return null;
 const p=pulls[article];
 if(!p||isFacadeProfile({article}))throw Error('Выберите ручку из каталога.');
 const where=edge??(l.slot!=null?'top':groupOf(l)==='upper'?'bottom':sideOf(l));
 if(isEdgePull({article}))return {...extras,article,edge:where};
 return {...extras,article,edge:where,from:'center',offset:0,inset:p.mount==='surface'?50:0,
  ...(floorHeight!=null?{floorHeight}:{})};
}
function writePull(s,l,h){
 if(l.slot!=null){
  if(h)face(s,l).handle=h;else delete face(s,l).handle;
 }else if(h)(s.front.handles??={})[l.key]=h;
 else if(s.front?.handles){
  delete s.front.handles[l.key];
  if(!Object.keys(s.front.handles).length)delete s.front.handles;
 }
}
export function flagPullOverride(s,l,manual=true){
 const g=s.handleGroups?.[groupOf(l)];
 if(g)g.manual=[...new Set([...(g.manual??[]).filter(k=>k!==l.key),...(manual?[l.key]:[])])];
}
function install(s,changes){
 for(const [l,h] of changes){
  if(blocked(s,l))throw Error('Фасад занят профилем, рамкой или открыванием нажатием.');
  if(isEdgePull(h)){
   const error=validateEdgePull(h,l.width,l.height,18,l.side);
   if(error)throw Error(error);
  }else if(h)handlePlacement(l,h,baseOf(s,l));
 }
 for(const [l,h] of changes)writePull(s,l,h);
}
export function applyPullGroup(s,leaves,group,choice,replace=false){
 const rows=leaves.filter(l=>groupOf(l)===group&&!blocked(s,l));
 if(!rows.length)return;
 const previous=s.handleGroups?.[group];
 const manual=replace?[]:previous?.manual??rows.filter(l=>valueOf(s,l)).map(l=>l.key);
 const selected=rows.filter(l=>!manual.includes(l.key));
 if(!selected.length&&rows.length)throw Error('У всех фасадов свои ручки. Выберите «Заменить и ручные настройки» для этой группы.');
 install(s,selected.map(l=>[l,pullSetting(l,choice.article,choice.floorHeight,undefined,choice.install)]));
 (s.handleGroups??={})[group]={...choice,manual};
}
export function refreshPullGroups(s){
 if(!s.handleGroups||s.coupeMS161)return;
 const banks=drawerSections(s,sectionWidths(s));
 const leaves=[...baseWardrobeDoors(s,banks),...drawerFacades(s,banks)];
 for(const l of leaves){
  const g=s.handleGroups[groupOf(l)];
  if(!g||g.manual?.includes(l.key)||blocked(s,l))continue;
  writePull(s,l,pullSetting(l,g.article,g.floorHeight,undefined,g.install));
 }
}
export function pairFor(rows,l){
 if(l.slot!=null)return;
 return rows.find(p=>p.slot==null&&p!==l&&p.side!==l.side&&Math.abs(p.bottom-l.bottom)<1&&
  Math.abs(p.height-l.height)<1&&Math.abs(l.side==='left'?p.left-l.left-l.width:l.left-p.left-p.width)<=5);
}
export function applyPullOverride(s,l,pair,h,reset=false){
 const group=s.handleGroups?.[groupOf(l)];
 const changes=[l,...(pair?[pair]:[])].map((row,i)=>[row,reset?
  pullSetting(row,group.article,group.floorHeight,undefined,group.install):i&&h?mirrorHandle(h):h]);
 install(s,changes);
 for(const [row] of changes)flagPullOverride(s,row,!reset);
}
function node(tag,text){const n=document.createElement(tag);if(text)n.textContent=text;return n;}
function field(parent,text,control){
 const label=node('label',text);control.setAttribute('aria-label',text);label.append(control);parent.append(label);return control;
}
function select(box,name,options,value){
 const e=field(box,name,node('select'));
 for(const [k,v] of options)e.add(new Option(v,k));
 e.value=value;
 return e;
}
const entries=Object.entries(pulls).filter(([,p])=>p.mount==='surface'||p.family==='monblan'||isEdgePull(p));
export function fitsPull(leaf,article,edge){
 if(!leaf||!Number.isFinite(leaf.width)||!Number.isFinite(leaf.height))return true;
 try{
  const h=pullSetting(leaf,article,null,edge);
  if(isEdgePull(h))return !validateEdgePull(h,leaf.width,leaf.height,18,leaf.side);
  handlePlacement(leaf,h);return true;
 }catch{return false;}
}
export function gripSelector(box,initial,defaultEdge,individual=false,allowInset=true,targets=[]){
 const brand=select(box,'Производитель ручки',[['AKS','AKS'],['Modus','Modus'],['none','Без ручки']],initial?.article?initial.article==='none'?'none':brandOf(initial.article):'AKS');
 const model=select(box,'Модель ручки',[],'');
 const edge=individual?select(box,'Установка',[['left','Слева'],['right','Справа'],['top','Сверху'],['bottom','Снизу']],initial?.edge??defaultEdge):null;
 const anchor=select(box,'Отсчёт высоты',[['local','По фасаду'],['floor','От чистового пола']],initial?.floorHeight==null?'local':'floor');
 const floor=field(box,'Центр ручки от пола, мм',Object.assign(node('input'),{type:'number',step:.5,min:0,max:8000,value:initial?.floorHeight??1000}));
 const fitting=fittingEditor(box,initial,undefined,model);
 const note=node('small');box.append(note);
 function update(){
  const p=pulls[model.value],where=edge?.value??defaultEdge;
  fitting.show(model.value);
  sectionPicker(model,{title:'Ручка Modus'});
  const allowed=floorAllowed(p,where);
  anchor.parentNode.hidden=anchor.disabled=!allowed;
  floor.parentNode.hidden=floor.disabled=!allowed||anchor.value!=='floor';
  if(edge)edge.parentNode.hidden=edge.disabled=!p;
  note.textContent=!p||['RT','TW 06'].includes(p.series)||p.series?.startsWith('RP ')?'':isEdgePull(p)?'Высоту задаёт торец. Вычет из фасада '+p.edgeRise+' мм.':
   p.modus?'Цеховая проба · '+(p.mount==='surface'?'сквозное Ø5 мм, шаг '+p.pitch+' мм':'с тыла Ø3 × 3 мм'):
   'Длина '+p.length+' мм';
 }
 const fits=sku=>targets.every(leaf=>fitsPull(leaf,sku,edge?.value??(leaf.side?undefined:defaultEdge)));
 function list(){
  const previous=model.value||initial?.article;
  const choices=entries.filter(([sku,p])=>brandOf(sku)===brand.value&&(allowInset||p.mount==='surface')&&fits(sku));
  model.replaceChildren(...choices.map(([sku,p])=>new Option(p.modus?modusLabel(sku):kitchenHandleLabel(sku),sku)));
  if(choices.some(([sku])=>sku===previous))model.value=previous;
  model.parentNode.hidden=model.disabled=!choices.length;
  update();
  if(!choices.length&&brand.value!=='none'){
   note.textContent='Для выбранного торца нет подходящих размеров. Измените установку или производителя.';
   if(edge)edge.parentNode.hidden=edge.disabled=false;
  }
  if(initial?.article&&initial.article!=='none'&&brandOf(initial.article)===brand.value&&!fits(initial.article))
   note.textContent='Сохранённая ручка '+initial.article+' не подходит. Выберите замену.';
  articleChoices(model,entries.filter(([sku,p])=>(allowInset||p.mount==='surface')&&fits(sku)).map(([code])=>[code,kitchenHandleLabel(code),()=>{
   brand.value=brandOf(code);list();model.value=code;update();
  }]));
 }
 brand.onchange=list;model.onchange=anchor.onchange=update;if(edge)edge.onchange=list;list();
 return ()=>{
  if(!model.value&&brand.value!=='none')throw Error('Для этой установки нет подходящих ручек.');
  if(!floor.disabled&&!Number.isFinite(floor.valueAsNumber))throw Error('Укажите высоту центра от пола.');
  return {...fitting.read(),article:model.value||'none',...(edge?{edge:edge.value}:{}),...(!floor.disabled?{floorHeight:floor.valueAsNumber}:{})};
 };
}
export function groupControls(ui,box,rows,l){
 const s=ui.fields;
 if(ui.isDesk||s.coupeMS161||!rows.length)return;
 const eligible=rows.filter(row=>!blocked(s,row));
 if(!eligible.length)return;
 const wrap=node('fieldset');wrap.className='pull-groups';wrap.append(node('legend','Ручки AKS и Modus'));
 const action=(parent,text,fn)=>{
  const b=node('button',text);b.type='button';
  const warning=node('small');warning.setAttribute('role','alert');
  b.onclick=()=>{try{fn();ui.changed(true);}catch(e){warning.textContent=e.message;}};
  parent.append(b,warning);
 };
 // Dresser bays own their own handles, including their drawer faces.
 if(!ui.isDresser)for(const [k,label] of Object.entries(labels)){
  const list=eligible.filter(row=>groupOf(row)===k);if(!list.length)continue;
  const current=s.handleGroups?.[k];
  const manual=list.filter(row=>current?current.manual?.includes(row.key):valueOf(s,row)).length;
  const details=node('details');details.dataset.pullGroup=k;
  const name=current?.article==='none'?'без ручки':current?pullCaption(current):list.length+' шт.';
  details.append(node('summary',label+' · '+name+(manual?' · вручную '+manual:'')));
  const controls=node('div');details.append(controls);wrap.append(details);
  const read=gripSelector(controls,current??valueOf(s,list[0]),k==='doors'?'right':k==='drawers'?'top':'bottom',false,true,list);
  const replace=Object.assign(node('input'),{type:'checkbox'});
  if(manual)field(controls,'Заменить и ручные настройки',replace);
  action(controls,'Применить к группе',()=>applyPullGroup(s,rows,k,read(),replace.checked));
 }
 if(eligible.includes(l)){
  const own=valueOf(s,l),g=s.handleGroups?.[groupOf(l)],pair=ui.isDresser?null:pairFor(eligible,l);
  const details=node('details');details.dataset.pullSingle='';
  details.open=!!(ui.isDresser&&pulls[own?.article]?.modus);
  details.append(node('summary','Выбранный фасад'+(own?' · '+pullCaption(own):' · без ручки')));
  const controls=node('div');details.append(controls);wrap.append(details);
  const scope=pair?select(controls,'Применить к',[['one','Одна створка'],['pair','Пара · зеркально']],'one'):null;
  const read=gripSelector(controls,own,l.slot!=null?'top':sideOf(l),true,true,[l]);
  action(controls,'Установить ручку',()=>{
   const p=read();
   applyPullOverride(s,l,scope?.value==='pair'&&pair,pullSetting(l,p.article,p.floorHeight,p.edge,p.install));
  });
  if(g)action(controls,'Как в группе',()=>applyPullOverride(s,l,scope?.value==='pair'&&pair,null,true));
 }
 if(eligible.length<rows.length||s.surround?.upper)wrap.append(node('small','Рамки, профили Gola, открывание нажатием и внутренние шуфляды сохраняют свои настройки.'));
 box.append(wrap);
}
