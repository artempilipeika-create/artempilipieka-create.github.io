import {framePlan,frameSetting,frameInfo} from './modus-frame.mjs';
import {resolveAxes,selection,glass,colors,mountNames,drawPane} from './modus-options.mjs';
import {profileUrl,notifyPreferences,accountLink} from './production-profile.mjs';

export const frameProducts={kitchen:'Кухни',wardrobe:'Распашные шкафы'};
export const preferredFrame=product=>globalThis.MF_CASE_DEFAULTS?.find(d=>d.product===product&&d.part==='modus')?.settings;

// Store choices and the two sample dimensions. No host, customer, scene,
// hinge coordinates, hardware IDs or project-specific fields are copied.
export function frameSample(code,handle,option,{width,height}){
 const {finish,mount,glass}=selection(code,handle,option);
 const resolved=resolveAxes(code,height,handle);
 framePlan(code,width,height,false,null,resolved);
 return {width,height,hinge:structuredClone(frameSetting(code,resolved,{finish,mount,glass}))};
}
export function fitSample(settings,leaf,mounts,mass){
 const {modusFrame:code,modusHandle:handle,modusOptions:option}=settings.hinge;
 if(!frameInfo(code)||!option)throw Error('Выберите рамку Modus.');
 if(!mounts.includes(option.mount))throw Error('Створке не подходит посадка «'+mountNames[option.mount]+'». Выберите другой вариант.');
 const target=frameSample(code,handle,option,leaf);
 framePlan(code,leaf.width,leaf.height,false,mass,target.hinge.modusHandle);
 return target.hinge;
}
export function describeSample(sample){
 const {modusFrame,modusHandle:h,modusOptions:o,article}=sample.hinge;
 return [modusFrame,colors[o.finish][0]+' '+o.finish,article,h?.style,
  h?.divs?(h.even?'Равные вставки':'Оси от низа '+h.divs.join(' / ')+' мм'):null,
  o.glass.map(v=>glass[v][0]).join(' / ')].filter(Boolean).join(' · ');
}

export async function savedFrames(api){
 const all=await Promise.all(Object.keys(frameProducts).map(async product=>{
  const {items}=await api(profileUrl(product,'modus'));
  notifyPreferences(product,'modus',items);
  return items;
 }));
 return all.flat();
}
const endpoint='/constructor-presets';
export async function storeFrame(api,row,values){
 if(!values.name.trim())throw Error('Задайте название варианта.');
 const url=row?endpoint+'/'+row.id+'?version='+row.version:endpoint;
 return api(url,row?'PUT':'POST',{...values,name:values.name.trim(),part:'modus'});
}
export function deleteFrame(api,row){
 return api(endpoint+'/'+row.id+'?version='+row.version,'DELETE');
}
export function tag(parent,kind,text=''){
 const e=document.createElement(kind);e.textContent=text;parent.append(e);return e;
}
export function action(parent,label,click){
 const e=tag(parent,'button',label);
 e.type='button';e.className='secondary';e.onclick=click;return e;
}
// Compact face view for the saved sample, using its actual panes and pull.
export function previewFrame(parent,sample){
 const {width:w,height:h,hinge}=sample;
 const {modusFrame:code,modusHandle:handle,modusOptions:o}=hinge;
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 let plan;
 try{plan=framePlan(code,w,h,false,null,handle);}catch{return;}
 svg.setAttribute('viewBox',[-4,-4,w+8,h+8].join(' '));
 svg.setAttribute('aria-hidden','true');
 svg.style.cssText='display:block;width:40px;height:58px;flex-shrink:0;margin-right:8px;float:left';
 const box=(x,y,width,height,fill)=>{
  const rect=document.createElementNS(svg.namespaceURI,'rect');
  for(const [key,value] of Object.entries({x,y:h-y-height,width,height,fill}))rect.setAttribute(key,value);
  svg.append(rect);return rect;
 };
 const outer=box(0,0,w,h,colors[o.finish][1]);
 outer.setAttribute('stroke','#75857f');outer.setAttribute('stroke-width',4);
 const border=Math.max(12,w*.028,plan.glass.x);
 for(const [i,p] of plan.panes.entries()){
  const y=Math.max(border,p.y),top=Math.min(h-border,p.y+p.height);
  drawPane(box,border,y,w-2*border,Math.max(1,top-y),o.glass[i]);
 }
 if(plan.pull)box(plan.pull.x,plan.pull.y-14,80,28,'#b6510b');
 if(plan.handle)box(w-border,plan.handle.y,border,250,'#b6510b');
 parent.prepend(svg);
}

export function templateTools(area,product,get,apply,probe){
 const api=globalThis.MF_PLANNER?.bridge?.request;
 if(!api)return;
 const box=tag(area,'details');box.dataset.frameLibrary='';
 box.style.cssText='grid-column:1/-1;background:#f2f6f2;border:1px solid #d5e0d9;border-radius:10px;padding:10px;margin:6px 0;min-width:0';
 tag(box,'summary','Мои рамки Modus').style.cssText='font-weight:700;cursor:pointer;color:#154536';
 const status=tag(box,'p');status.setAttribute('role','status');
 const list=tag(box,'div');list.style.cssText='display:grid;gap:8px;max-height:230px;overflow:auto';
 const controls=tag(box,'div');controls.style.cssText='display:flex;align-items:end;gap:6px;flex-wrap:wrap;margin:10px 0';
 const label=tag(controls,'label','Название варианта');
 const name=tag(label,'input');name.type='text';name.maxLength=80;name.placeholder='Например, витрина с бронзой';
 name.style.cssText='width:100%;margin-top:5px';
 label.style.cssText='flex:1 1 155px;min-width:0';
 let rows=[],busy=false;
 const save=action(controls,'Сохранить рамку',async()=>{
  if(busy||!box.isConnected)return;
  busy=true;save.disabled=true;
  try{
   if(rows.some(r=>r.product===product&&r.name.toLowerCase()===name.value.trim().toLowerCase()))throw Error('Название занято. Измените его или отредактируйте вариант в кабинете.');
   const settings=get();
   await storeFrame(api,null,{product,name:name.value,settings,preferred:false});
   name.value='';
   await load('Рамка сохранена. Назначить её основной можно в кабинете.');
  }catch(e){status.textContent=e.message;}finally{busy=false;save.disabled=false;}
 });
 controls.hidden=!get;
 if(!get)controls.style.display='none';
 name.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();save.click();}};
 const a=tag(box,'a','Моё производство · Настроить рамки ↗');
 a.href=accountLink('modus');a.target='_blank';a.rel='noopener';
 async function load(notice){
  status.textContent='Загружаем варианты…';save.disabled=true;
  try{
   rows=await savedFrames(api);if(!box.isConnected)return;
   list.replaceChildren();
   status.textContent=notice||(rows.length?'Применится копия. Габариты и сторона открывания сохранятся.':'Вариантов пока нет. Настройте профиль и сохраните свою первую рамку.');
   for(const r of rows){
    if(probe){try{probe(r.settings);}catch{continue;}}
    const btn=action(list,r.name+' · '+frameProducts[r.product]+(r.preferred?' ★':''),()=>{
     try{apply(r.settings);}catch(e){status.textContent=e.message;}
    });
    btn.style.cssText='text-align:left;overflow-wrap:anywhere;white-space:normal;height:auto;padding:8px;display:flow-root;width:100%';
    previewFrame(btn,r.settings);
    tag(btn,'small',describeSample(r.settings)).style.cssText='display:block;font-weight:400;margin-top:3px';
   }
   if(rows.length&&!list.childElementCount)status.textContent='Сохранённые рамки не подходят к этой створке.';
   save.disabled=false;
  }catch{status.textContent='Не удалось загрузить варианты. Закройте и снова раскройте список.';}
 }
 box.ontoggle=()=>{if(box.open&&!busy)load();};
}
