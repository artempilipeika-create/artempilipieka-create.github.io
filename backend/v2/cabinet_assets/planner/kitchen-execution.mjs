import {previewVariant} from './execution-options.mjs?v=20261210-horizontal-lift';
import {projectBackMount} from './panel-machining.mjs';
import {sourceHasBack,alignKitchenChange} from './furniture-core.mjs';
import {hingeCatalogue,withMountingPlate} from './wardrobe-hinge-layout.mjs';
import {hingePhotoCard} from './hardware-photos.mjs';
import {productSelect} from './kitchen-pickers.mjs';
import {plateControls} from './wardrobe-hinge-ui.mjs';

export function lowerExecution(it){
 if(it?.module_type!=='base_cabinet')return null;
 const choices=[['dryer',globalThis.MF_PULLOUT_DRYERS?.info(it)],['cargo',globalThis.MF_CARGO?.info(it)],['drawer',globalThis.MF_DRAWERS?.familyInfo(it)],['base',globalThis.MF_GOLA?.baseInfo(it)]];
 for(const [family,v] of choices)if(v)return {family,mode:v.execution};
 const dish=globalThis.MF_FURNITURE_CORE.PRODUCTION_MODELS[it.bazis_id]?.dishwasher;
 return dish?{family:'dishwasher',mode:dish.variant}:null;
}
export function reviewGola(it){
 const p=globalThis.MF_FURNITURE_CORE.PRODUCTION_MODELS[it?.bazis_id];
 return Boolean(p)&&p.source_sha256===it?.bazis_sha256&&(p.corner||p.constraints?.niche_height_mm===595)&&it.module_type==='base_cabinet';
}
export function defaultLowerGola(it,catalogue){
 const v=lowerExecution(it);
 if(!v)return reviewGola(it)?{...it,kitchenGolaReview:true}:it;
 if(v.mode==='gola')return it;
 return alignKitchenChange(it,previewVariant(it,v.family,'execution','gola',catalogue));
}
function vitrineSource(it){
 const v=globalThis.MF_VITRINE?.info(it)??globalThis.MF_WALL_SPECIAL?.info(it);
 return v?.hardware_items?.some(h=>(h.article||'').startsWith('70T950A.TL'))?v:null;
}
export function nativeZ1Rows(it,rows){
 const choice=it.kitchenVitrineHinge;if(!choice)return rows;
 const h=withMountingPlate(hingeCatalogue[choice.article],choice.plate);
 return rows.filter(r=>h.closing==='springless'||r.article!=='09.0016').map(r=>{
  if((r.article||'').startsWith('70T950A.TL'))return {...r,article:h.sku,name:'Петля Blum '+h.series+' 95° для рамки Z1 · '+h.finish,source_url:h.url};
  if((r.article||'').startsWith('175H3100'))return {...r,article:h.plate.sku,name:'Ответная планка Blum H0 · '+(h.plate.shape==='cross'?'крестообразная':'прямая')+' · '+h.finish,source_url:h.plate.url};
  return r;
 });
}
globalThis.MF_KITCHEN_Z1_ROWS=nativeZ1Rows;

const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
function button(parent,label,fn,selected){const b=el('button',label);b.type='button';b.onclick=fn;if(selected!==undefined)b.setAttribute('aria-pressed',String(selected));parent.append(b);return b;}
export class KitchenExecutionUI{
 constructor(app,container){this.app=app;this.root=el('section');this.root.className='mf3d-control-card';this.root.hidden=true;container.prepend(this.root);}
 sync(it){
  const root=this.root,source=it&&vitrineSource(it),lower=it?.module_type==='base_cabinet',key=JSON.stringify([it?.item_id,it?.bazis_id,it?.bazis_sha256,it?.width,it?.height,it?.depth,it?.kitchenVitrineHinge,it?.kitchenGolaReview,it?.kitchenBackMount,it?.kitchenFilling?.kind]);
  if(key===this.key)return;this.key=key;root.replaceChildren();root.hidden=!source&&!lower;if(root.hidden)return;
  const a=this.app.adapter;
  const change=(title,fn)=>this.app.interaction.change(title,()=>{const current=a.selected;if(current?.item_id!==it.item_id)throw Error('Выберите модуль заново.');const next=fn(structuredClone(current));const err=a.validate(next);if(err)throw Error(err);this.app.interaction.replaceConnectedVariant(current,next);});
  if(lower){
   root.append(el('h3','Ручки нижнего модуля'));
   const state=lowerExecution(it);
   if(state){
    for(const [mode,label] of [['gola',['dryer','drawer'].includes(state.family)?'Gola L и C между фасадами':'Gola L'],['standard','Обычное исполнение']]){
     const b=button(root,label,()=>change('Ручки нижнего модуля',cur=>alignKitchenChange(cur,previewVariant(cur,state.family,'execution',mode,this.app.bridge.catalogue.bazisModules))),state.mode===mode);
     b.disabled=state.mode===mode;
    }
   }else if(reviewGola(it)){
    button(root,'Gola · на согласование',()=>change('Запрос Gola для технолога',cur=>({...cur,kitchenGolaReview:true})),Boolean(it.kitchenGolaReview));
    button(root,'Исполнение исходника',()=>change('Исполнение исходника',cur=>{delete cur.kitchenGolaReview;return cur;}),!it.kitchenGolaReview);
    root.append(el('p',it.kitchenGolaReview?'В заказе записан запрос Gola. Для расчёта профиля и присадки нужен проверенный вариант корпуса. '+(it.bazis_id==='bazis.9e77f4333545'?'Сохранить нишу духовки 595 мм.':'Проверить примыкание бленды.'):'Исходный корпус с накладной ручкой.'));
   }
  }
  if(lower&&sourceHasBack(it)&&!it.kitchenFilling){
   const label=el('label','Задняя стенка нижнего корпуса'),method=el('select');label.append(method);root.append(label);
   for(const [id,title] of [['overlay','Накладная ХДФ'],['sides','В паз боковин'],['perimeter','В паз по кругу'],['quarter','В четверть обеих боковин']])method.add(new Option(title,id));
   const b=it.kitchenBackMount;method.value=b?.kind==='rabbet'?'quarter':b?.layout??'overlay';
   method.onchange=()=>change('Задняя стенка корпуса',cur=>{
    const mount=projectBackMount(method.value);if(mount)cur.kitchenBackMount=mount;else delete cur.kitchenBackMount;
    return cur;
   });
  }
  if(!source)return;
  root.append(el('h3','Петли витрины Blum Z1'));
  const current=it.kitchenVitrineHinge??{article:'70T950A.TL',plate:'175H3100'},fit=withMountingPlate(hingeCatalogue[current.article],current.plate);
  const grid=el('div');grid.className='wardrobe-prime-cards';root.append(grid);
  const apply=(article,plate)=>change('Петли и планки витрины',cur=>({...cur,kitchenVitrineHinge:{article,plate}}));
  for(const h of Object.values(hingeCatalogue).filter(h=>h.frame==='Z1'&&h.kind==='overlay')){
   const b=button(grid,'',()=>apply(h.article,current.plate),h.article===fit.article);b.dataset.hingeArticle=h.article;b.append(hingePhotoCard(h.article));
  }
  productSelect(grid,'Модель петли','data-hinge-article',fit.article);
  plateControls(root,fit,plate=>apply(fit.article,plate));
  productSelect(root.querySelector('[data-plate-article]').parentElement,'Ответная планка Blum','data-plate-article',fit.plate.sku);
  root.append(el('small','Накладная рамка исходного корпуса. Выбор входит в смету. При замене комплекта требуется перестановка фурнитуры и проверка присадки в БАЗИС.'));
 }
}
