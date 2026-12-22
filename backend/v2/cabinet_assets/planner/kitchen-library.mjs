import {cleanSpec} from './assistant-model.mjs';
import {kitchenFields} from './ai-kitchen.mjs';
import {KITCHEN_MANUAL_FIELDS} from './kitchen-planning.mjs';
import {fetchBoards,tierOf} from './workshop-rules.mjs';

const api='/wardrobe-library';
const endpoint=r=>api+'/'+encodeURIComponent(r.id)+'?version='+r.version;
const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const action=(text,onclick)=>Object.assign(el('button',text),{type:'button',onclick});
const size=s=>[s.width,s.height,s.depth].join(' × ')+' мм';

export function moduleSnapshot(raw){
 const s=structuredClone(cleanSpec(raw));
 if(!s.kitchenModel||!s.kitchenMaterials)throw Error('Для сохранения выберите кухонный модуль с материалами.');
 // A library entry describes the cabinet, never its neighbours or the room.
 delete s.kitchenTallAlignment;
 delete s.kitchenVent;
 if(s.workshop)delete s.workshop.alignment;
 delete s.kitchenUpperTop;
 // Preserve the saved drawer rule and its fitted dimensions. A manual box
 // override disables that rule and is distinct from pinning it to this copy.
 const useRule=s.workRules?.drawer&&!s.kitchenOverrides?.includes('drawers');
 s.kitchenOverrides=KITCHEN_MANUAL_FIELDS.filter(k=>k!=='elevation').map(k=>useRule&&k==='drawers'?'drawerRule':k);
 return s;
}
export function moduleFields(raw,planning){
 const s=moduleSnapshot(raw),f=kitchenFields(s.kitchenModel,s,undefined,s.kitchenWorktop?.depth);
 if(f.id.startsWith('wall-')&&f.id!=='wall-loft'){
  f.upperTop='open';f.topFiller=0;
  if(planning?.lowerHeight!=null)f.elevation=planning.lowerHeight+planning.apron;
 }
 return f;
}
export async function listKitchenModules(bridge){
 const result=[],ids=new Set();
 for(;;){
  const page=await bridge.request(api+'?kind=kitchen&offset='+result.length+'&q=');
  const next=page.items.filter(item=>!ids.has(item.id));
  if(!next.length&&page.more)throw Error('Библиотека изменилась. Загрузите список заново.');
  next.forEach(item=>{ids.add(item.id);result.push(item);});
  if(!page.more)return result;
 }
}
export async function prepareModules(bridge,plan){
 const used=new Set([...plan.lower,...plan.upper].map(u=>u?.source).filter(Boolean));
 for(const item of used)await materials(bridge,item.spec);
}
async function materials(bridge,s){
 const m=s.kitchenMaterials;
 await fetchBoards(bridge,{[tierOf(s.kitchenModel)]:{...s.workRules,body:{id:m.body,thickness:s.thickness}}});
 for(const id of new Set([m.front,m.drawer,...Object.values(m.parts??{})])){
  if(!id||bridge.material(id))continue;
  const card=await bridge.request('/catalogue/materials/'+encodeURIComponent(id));
  if(!card)throw Error('Один из материалов модуля недоступен. Проверьте каталог.');
  bridge.cacheMaterial(card);
 }
}
function popup(title){
 const d=el('dialog'),heading=el('header'),h=el('h2',title);
 d.className='kitchen-library';d.setAttribute('aria-label',title);
 heading.append(h,action('Закрыть',()=>d.close()));d.append(heading);
 document.body.append(d);d.onclose=()=>d.remove();d.showModal();return d;
}
function notice(){
 const n=el('p');n.setAttribute('role','status');return n;
}
export function saveModule(ui){
 if(!ui.form.reportValidity())return;
 let spec;
 try{spec=moduleSnapshot(ui.build().spec);}catch(e){ui.status.textContent=e.message;return;}
 const source=ui.moduleSource,d=popup('Сохранить в «Мои изделия»'),form=el('form'),n=notice();
 const name=Object.assign(el('input'),{required:true,maxLength:80,value:source?.name??ui.title.textContent});
 name.setAttribute('aria-label','Название модуля');
 const submit=Object.assign(el('button',source?'Сохранить копию':'Сохранить модуль'),{type:'submit'});
 form.append(name,submit);
 const request=async update=>{
  if(!name.value.trim()){n.textContent='Укажите название модуля.';return;}
  if(update&&!confirm('Заменить образец «'+source.name+'»? Установленные копии не изменятся.'))return;
  for(const b of form.querySelectorAll('button'))b.disabled=true;
  try{
   const item=await ui.app.bridge.request(update?endpoint(source):api,update?'PUT':'POST',{kind:'kitchen',name:name.value.trim(),spec});
   if(!d.open)return;
   ui.moduleSource={...item,name:name.value.trim()};ui.status.textContent='Сохранено в «Мои изделия» · '+name.value.trim();d.close();
  }catch(e){n.textContent=e.message;for(const b of form.querySelectorAll('button'))b.disabled=false;}
 };
 form.onsubmit=e=>{e.preventDefault();request(false);};
 if(source)form.append(action('Обновить образец',()=>request(true)));
 d.append(el('p',size(spec)+' · В следующих кухнях модуль вставляется отдельной копией.'),form,n);
 name.focus();name.select();
}
export function openModules(ui,gallery){
 const d=popup('Мои модули'),form=el('form'),q=Object.assign(el('input'),{type:'search',placeholder:'Название модуля',maxLength:100});
 q.setAttribute('aria-label','Поиск модуля');
 const list=el('section'),n=notice();
 form.append(q,Object.assign(el('button','Найти'),{type:'submit'}));
 d.append(form,n,list);
 let seq=0;
 async function show(offset){
  const key=++seq;n.textContent='Загружаем…';list.replaceChildren();
  try{
   const result=await ui.app.bridge.request(api+'?kind=kitchen&offset='+offset+'&q='+encodeURIComponent(q.value.trim()));
   if(!d.open||key!==seq)return;
   n.textContent=result.items.length?'':q.value?'Совпадений нет.':'Откройте настройки тумбы или шкафа и нажмите «Сохранить модуль».';
   for(const r of result.items){
    const row=el('article'),label=el('div');label.append(el('strong',r.name),el('small',size(r.spec)));
    const copy=action('Использовать',async()=>{
     copy.disabled=true;
     try{
      await materials(ui.app.bridge,r.spec);
      if(!d.open||key!==seq)return;
      ui.open(null,'size',false,r.spec.kitchenModel,null,r);d.close();gallery.close();
     }catch(e){n.textContent=e.message;copy.disabled=false;}
    });
    const del=action('Удалить',async()=>{
     if(!confirm('Удалить модуль «'+r.name+'» из библиотеки? Копии в проектах сохранятся.'))return;
     del.disabled=true;
     try{await ui.app.bridge.request(endpoint(r),'DELETE');if(key===seq)show(result.items.length>1?offset:Math.max(0,offset-12));}
     catch(e){n.textContent=e.message;del.disabled=false;}
    });
    row.append(label,copy,del);list.append(row);
   }
   if(offset)list.append(action('Назад',()=>show(Math.max(0,offset-12))));
   if(result.more)list.append(action('Далее',()=>show(offset+result.items.length)));
  }catch(e){if(key===seq)n.textContent=e.message;}
 }
 form.onsubmit=e=>{e.preventDefault();show(0);};show(0);q.focus();
}
