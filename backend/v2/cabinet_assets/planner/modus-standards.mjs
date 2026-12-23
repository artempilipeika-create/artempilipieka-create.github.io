import {framePicker} from './modus-frame-ui.mjs';
import {frameSetting} from './modus-frame.mjs';
import {adaptOptions,resolveAxes} from './modus-options.mjs';
import {action,tag,previewFrame,frameProducts,describeSample,frameSample,storeFrame,deleteFrame,savedFrames} from './modus-templates.mjs';

export async function frameStandards(area,api,dirty){
 const endpoint=tag(area,'div');
 const status=tag(endpoint,'p','Загружаем рамки…');status.setAttribute('role','status');
 const container=tag(endpoint,'div');container.className='mp-layout';
 let records=[],edited=false,busy=false;
 function changed(value=true){edited=value;dirty(value,busy);}
 function show(record,copy=false){
  if(busy||edited&&!confirm('Закрыть несохранённый вариант рамки?'))return;
  changed(false);
  const current=copy?null:record;
  let fit=structuredClone(record?.settings.hinge??frameSetting('MZ 01',null,adaptOptions('MZ 01')));
  container.replaceChildren();
  const aside=tag(container,'aside');aside.className='mp-side';
  tag(aside,'h2','Мои рамки Modus');
  action(aside,'+ Новая рамка',()=>show(null));
  for(const [product,title] of Object.entries(frameProducts)){
   tag(aside,'h3',title);
   const group=records.filter(r=>r.product===product);
   if(!group.length)tag(aside,'small','Пока нет вариантов');
   for(const r of group){
    const select=action(aside,(r.preferred?'★ ':'')+r.name,()=>show(r));
    select.classList.add('mp-item');select.setAttribute('aria-pressed',String(r.id===current?.id));
    previewFrame(select,r.settings);
    tag(select,'small',r.settings.hinge.modusFrame+' · '+r.settings.hinge.modusOptions.finish).style.display='block';
    select.title=describeSample(r.settings);
   }
  }
  const editor=tag(container,'section');editor.className='mp-panel';
  tag(editor,'h2',current?'Настройки рамки':'Новая рамка Modus');
  const field=(title,type,value)=>{
   const label=tag(editor,'label',title),el=tag(label,'input');
   el.type=type;el.value=value;el.required=true;
   return el;
  };
  const name=field('Название варианта','text',(record?.name??'')+(copy?' · копия':''));
  name.maxLength=80;
  const product=tag(tag(editor,'label','Назначение'),'select');
  product.setAttribute('aria-label','Назначение');
  for(const [id,title] of Object.entries(frameProducts))product.add(new Option(title,id));
  product.value=record?.product??'kitchen';product.disabled=!!current;
  const pref=tag(tag(editor,'label','Основной вариант для новых рамок'),'input');
  pref.type='checkbox';pref.checked=Boolean(current?.preferred);
  const note=tag(editor,'p');
  const describe=()=>{
   note.textContent=(product.value==='kitchen'?'Основной вариант применяется к новым кухонным витринам.':
    'Основной вариант применяется при выборе типа фасада Modus в шкафу.')+
    ' Сохранённые изделия не изменятся. Размеры ниже нужны для проверки образца. В проекте остаются размеры створки.';
  };
  describe();
  const width=field('Ширина образца, мм','number',record?.settings.width??400);
  const height=field('Высота образца, мм','number',record?.settings.height??720);
  for(const input of [width,height]){input.min=1;input.step='0.001';input.max=input===width?600:2750;}
  const area=tag(editor,'div');area.dataset.modusEditor='';
  area.style.cssText='max-width:100%;min-width:0;overflow-wrap:anywhere';
  const leaf=()=>({width:width.valueAsNumber,height:height.valueAsNumber,key:'door-left'});
  const render=()=>{
   area.replaceChildren();
   if(!width.checkValidity()||!height.checkValidity()){tag(area,'p','Проверьте размеры образца.');return;}
   const ui={modusStandalone:true,modusProduct:product.value,fields:{sections:1,front:{swing:'left',hinges:{'door-left':fit}}},
    select(parent,title,options,value,apply){
     const input=tag(tag(parent,'label',title),'select');
     input.setAttribute('aria-label',title);
     for(const [key,text,disabled] of options){const opt=new Option(text,key);opt.disabled=!!disabled;input.add(opt);}
     input.value=value;input.onchange=()=>apply(input.value);return input;
    }};
   framePicker(ui,area,fit.modusFrame,(code,handle,option)=>{
    fit=frameSetting(code,handle,option);changed();render();
   },leaf());
   area.firstElementChild.style.minWidth='0';
  };
  width.onchange=height.onchange=render;
  product.onchange=()=>{describe();changed();render();};
  editor.oninput=()=>changed();render();
  const msg=tag(editor,'p');msg.setAttribute('role','status');
  const controls=tag(editor,'div');controls.className='mp-tabs';
  const saveButton=action(controls,current?'Сохранить изменения':'Сохранить рамку',()=>write(false));
  saveButton.className='mp-save-modus';
  if(current){
   action(controls,'Сделать копию',()=>show(current,true));
   action(controls,'Удалить',()=>{if(confirm('Удалить вариант «'+current.name+'»? Рамки в проектах сохранятся.'))write(true);});
  }
  async function write(remove){
   if(busy||!container.isConnected)return;
   try{
    if(!remove&&records.some(r=>r.id!==current?.id&&r.product===product.value&&r.name.toLowerCase()===name.value.trim().toLowerCase()))
     throw Error('Такое название уже есть. Укажите другое.');
    busy=true;changed(edited);container.inert=true;
    const saved=remove?await deleteFrame(api,current):await storeFrame(api,current,{
     product:product.value,name:name.value,preferred:pref.checked,settings:frameSample(fit.modusFrame,
      resolveAxes(fit.modusFrame,leaf().height,fit.modusHandle),fit.modusOptions,leaf())});
    records=await savedFrames(api);
    busy=false;changed(false);if(!container.isConnected)return;
    show(records.find(r=>r.id===saved?.id)??records[0]);
    status.textContent=remove?'Вариант удалён.':'Рамка сохранена. Открытый конструктор получит новые настройки после обновления списка «Мои рамки Modus».';
    status.scrollIntoView({block:'nearest'});
   }catch(e){msg.textContent=e.status===409?'Список изменился. Откройте настройки заново.':e.message;}
   finally{container.inert=false;busy=false;changed(edited);}
  }
 }
 try{
  records=await savedFrames(api);if(!container.isConnected)return;
  status.textContent='Используйте любой вариант в кухне или шкафу. Звезда отмечает основной вариант.';
  show(records[0]);
 }catch(e){status.textContent='Не удалось загрузить варианты рамок. '+e.message;}
}
