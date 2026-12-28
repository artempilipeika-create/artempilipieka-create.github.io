import {fitIssue,fitNotice} from './hardware-fit.mjs';
import {adjustableHeight,defaultFitting,fittingCatalogue,isFittedRod,planFitting,planFittings,touchingStandardRod,supportedFame} from './wardrobe-fittings.mjs';
import {planRods,sameRodCell,rodRoom} from './wardrobe-rods.mjs';
import {fittingTransfer,oppositeFitting} from './wardrobe-fittings.mjs';
import {splitAt} from './wardrobe-layout.mjs';

const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const button=(text,onclick)=>Object.assign(el('button',text),{type:'button',onclick});
function card(key,p,select){
 const b=button('',select);b.dataset.fittingVariant=key;b.dataset.sku=p.article;b.setAttribute('aria-label',p.name+' · AKS '+p.article);
 const img=new Image();img.src='/account/planner/wardrobe-fitting-photos/'+p.photo+'.webp';img.alt='';img.loading='lazy';
 const photos=el('span');photos.className='wardrobe-fitting-photos';photos.append(img);
 for(const component of p.components??[])if(component.photo){
   const holder=new Image();holder.src='/account/planner/wardrobe-fitting-photos/'+component.photo+'.webp';
   holder.alt=component.name+' · '+component.sku;holder.title=holder.alt;holder.loading='lazy';photos.append(holder);
 }
 b.append(photos,el('span',p.name),el('small','AKS '+p.article+(p.seriesPhoto?' · Фото серии':'')));return b;
}
function number(box,label,value,max,save){
 const field=el('label',label),input=el('input');input.type='number';input.min=0;input.max=max;input.step=1;input.value=value;input.setAttribute('aria-label',label);
 input.onchange=()=>{if(input.value!==''&&input.reportValidity())save(input.valueAsNumber);};field.append(input);box.append(field);
}
const categories=[
 ['lifts','Пантографы VENTO'],['hangers','Выдвижные вешалки GRIDLI и BRUNO'],
 ['trousers','Брючницы GRIDLI и BRUNO'],['ties','Вешалки для галстуков BRUNO'],
 ['trays','Полки-органайзеры BRUNO'],['ironing','Гладильные доски']
];
export function fittingControls(ui,parent,cell,fame=false){
 const f=ui.fields,message=el('p');message.setAttribute('role','status');const installed=el('div');
 const inCell=(f.fittings??[]).filter(x=>sameRodCell(x,cell)&&isFittedRod(x)===fame);
 const selected=fame&&ui.fameId!==null?(inCell.find(x=>x.id===ui.fameId)??inCell[0]):null;
 const levels=ui.previewBuilt?.installedLevels;
 function transfer(v,target,action){
  try{
   const next=fittingTransfer(f,v,target,action,levels);
   commit(next.fittings,next.id);
  }catch(e){message.textContent=e.message;ui.output.textContent=e.message;}
 }
 function draggable(node,v,action){
  if(!ui.drawing?.addEventListener)return;
  node.draggable=true;
  for(const image of node.querySelectorAll('img'))image.draggable=false;
  node.ondragstart=e=>{
   const ctrl=new AbortController(),options={signal:ctrl.signal};
   e.dataTransfer.effectAllowed=action==='move'?'move':'copy';
   e.dataTransfer.setData('application/x-mf-fitting',v.variant);
   let last=null;
   const clear=()=>{last?.classList.remove('mf-fitting-target');last=null;};
   const stop=()=>{clear();ctrl.abort();};
   node.addEventListener('dragend',stop,options);
   ui.drawing.addEventListener('dragover',ev=>{
    const hit=ev.target.closest?.('.niche-target[data-section][data-niche]');
    if(hit!==last){clear();last=hit;hit?.classList.add('mf-fitting-target');}
    if(hit){ev.preventDefault();ev.dataTransfer.dropEffect=action==='move'?'move':'copy';}
   },options);
   ui.drawing.addEventListener('drop',ev=>{
    const hit=ev.target.closest?.('.niche-target[data-section][data-niche]');
    stop();if(!hit||!node.isConnected)return;
    ev.preventDefault();ev.stopPropagation();
    const d=hit.dataset;
    const target={section:Number(d.section),level:Number(d.niche)};
    if(d.column!=null){target.column=Number(d.column);target.opening=Number(d.opening??0);}
    transfer(v,target,action);
   },options);
  };
 }
 if(!fame&&ui.app?.bridge?.userId?.()){
  const personal=el('details'),head=el('summary','Моя фурнитура · примерка'),area=el('div');
  personal.append(head,area);parent.append(personal);
  personal.ontoggle=async()=>{
   if(!personal.open||area.childElementCount)return;
   try{
    const room=rodRoom(f,cell,levels);
    const {hardwareFitting}=await import('./personal-hardware-ui.mjs');
    if(personal.isConnected)await hardwareFitting(area,()=>ui.app.bridge.userId(),{
     width:room.width,height:room.high-room.low,depth:room.usableDepth
    });
   }catch(e){area.textContent=e.message;}
  };
 }
 let replaceRod=ui.replaceRodId??'';
 if(!fame||selected||!f.rods?.some(r=>sameRodCell(r,cell)&&r.id===replaceRod))replaceRod='';
 function commit(next,selectedId){
   try{
     const rods=(f.rods??[]).filter(r=>r.id!==replaceRod);
     const spec={...f,fittings:next,rods},planned=planFittings(spec,levels);
     const rod=fame&&planned.find(v=>v.id===selectedId);
     if(rod&&touchingStandardRod(rod,planRods(spec,levels)))throw Error('Штанги пересекаются. Выберите замену установленной штанги или измените её положение.');
     if(replaceRod){if(rods.length)f.rods=rods;else delete f.rods;}
     if(next.length)f.fittings=next;else delete f.fittings;
     if(fame){ui.fameId=selectedId;ui.replaceRodId=null;}
     ui.changed(true);
   }catch(e){message.textContent=e.message;}
 }
 if(fame&&inCell.length){
   ui.select(parent,'Штанга FAME в нише',[...inCell.map((v,i)=>[v.id,(i+1)+'. '+fittingCatalogue[v.variant].name]),['new','Добавить ещё одну штангу']],
     selected?.id??'new',id=>{ui.fameId=id==='new'?null:id;ui.render();});
 }
 const ordinary=(f.rods??[]).filter(v=>sameRodCell(v,cell));
 if(fame&&!selected&&ordinary.length)ui.select(parent,'Как установить FAME',[['','Добавить отдельной штангой'],
   ...ordinary.map((v,i)=>[v.id,'Заменить штангу '+(i+1)+' · AKS '+v.article])],replaceRod,value=>{ui.replaceRodId=value;ui.render();});
 for(const v of fame?(selected?[selected]:[]):inCell){
   const p=fittingCatalogue[v.variant],box=el('fieldset');box.dataset.installedFitting=v.variant;
   box.append(el('legend',p.name+' · '+p.article));
   const edit=(field,n)=>commit(f.fittings.map(x=>x.id===v.id?{...x,[field]:n}:x),v.id);
   if(adjustableHeight(p))number(box,p.mount==='tray'?'От низа ниши, мм':'От верха ниши, мм',v.offset,3000,n=>edit('offset',n));
   const plan=ui.previewBuilt?.fittings?.find(x=>x.id===v.id);
   number(box,'От переднего края, мм',v.frontInset??plan?.depth??0,1200,n=>edit('frontInset',n));
   if(!replaceRod){
    const pair=oppositeFitting(v.variant);
    if(pair)box.append(button('Отзеркалить · '+fittingCatalogue[pair].article,()=>transfer(v,cell,'mirror')));
    const dock=el('details');dock.append(el('summary','Скопировать или переместить'));
    const options=[];
    for(let section=0;section<f.sections;section++)for(let level=0;level<=(f.sectionShelves?.[section]??0);level++){
     const zone=splitAt(f,section,level);
     const add=target=>{
      if(sameRodCell(v,target))return;
      options.push({target,title:'Секция '+(section+1)+' · ниша '+(level+1)+(target.column==null?'':' · колонка '+(target.column+1)+' · проём '+(target.opening+1))});
     };
     if(!zone)add({section,level});
     else if(zone.columns)zone.columns.forEach((column,i)=>column.gaps.forEach((_,opening)=>add({section,level,column:i,opening})));
    }
    if(options.length){
     const where=el('select');where.setAttribute('aria-label','Ниша для '+p.article);
     for(const [i,opt] of options.entries())where.add(new Option(opt.title,String(i)));
     dock.append(where);
     for(const [action,label] of [['copy','Копировать'],['move','Переместить']]){
      const b=button(label,()=>transfer(v,options[Number(where.value)].target,action));
      draggable(b,v,action);dock.append(b);
     }
     dock.append(el('small','Выберите проём выше или перетащите кнопку на нишу чертежа.'));
     box.append(dock);
    }
   }
   box.append(button('Убрать из ниши',()=>commit(f.fittings.filter(x=>x.id!==v.id))));installed.append(box);
 }
 parent.append(installed,message);
 if(!fame)parent.append(button('Штанги FAME',()=>{ui.interior='rod';ui.rodFamily='fame';ui.fameId=undefined;ui.render();}));
 if(!selected&&!replaceRod)parent.append(el('small','Модель можно перетащить в другую нишу на чертеже. Перед установкой проверяются размеры этого проёма.'));
 const groups=fame?[['spanSide','FAME · крепление к боковинам'],['spanTop','FAME · крепление под полкой или крышей']]:categories;
 const supported=fame?supportedFame(f,cell,levels):[];
 const offer=el('div');if(supported.length)parent.append(offer);
 for(const [id,name] of groups){
   const group=el('details');group.append(el('summary',name));
   group.open=id===(fame?(ui.fameMount??(selected?fittingCatalogue[selected.variant].mount:'spanSide')):ui.fittingCategory);
   group.ontoggle=()=>{if(group.isConnected&&group.open){if(fame)ui.fameMount=id;else ui.fittingCategory=id;}};
   const grid=el('div');grid.className='wardrobe-handle-cards';
   const matches=Object.entries(fittingCatalogue).filter(([,p])=>fame?p.category==='rods'&&p.mount===id:p.category===id);
   for(const [key,p] of matches.sort((a,b)=>a[1].name.localeCompare(b[1].name,'ru',{numeric:true}))){
     const candidate=()=>{
       if(!selected&&(f.fittings?.length??0)>=128)throw Error('В шкафу уже 128 механизмов.');
       const item=defaultFitting(key,cell);
       if(selected){
         item.id=selected.id;
         if(selected.frontInset!=null)item.frontInset=selected.frontInset;
         if(p.mount===fittingCatalogue[selected.variant].mount)item.offset=selected.offset;
       }else if(fame&&replaceRod){
         const old=planRods({...f,rods:ordinary.filter(v=>v.id===replaceRod)},levels)[0];
         if(p.mount==='spanSide')item.offset=Math.max(0,Math.round(old.high-old.y));
         item.frontInset=Math.round(old.rear+old.usableDepth-old.z);
       }else if(fame&&inCell.length){
         const previous=ui.previewBuilt?.fittings?.filter(v=>sameRodCell(v,cell)&&v.p.category==='rods')??[];
         if(p.mount==='spanSide')item.offset=Math.round(Math.max(item.offset,...previous.map(v=>v.room.high-v.box[0][1]))+100);
         else if(previous.length)item.frontInset=Math.max(20,Math.min(...previous.map(v=>v.depth))-55);
       }
       if(fame&&!selected&&!replaceRod&&ordinary.length&&p.mount==='spanSide'){
         const rods=planRods({...f,rods:ordinary},levels);
         for(let i=0;i<rods.length;i++){
           const placed=planFitting(f,item,levels),hit=touchingStandardRod(placed,rods);
           if(!hit)break;
           item.offset+=Math.ceil(placed.box[1][1]-hit.y-hit.product.bounds[0])+1;
         }
       }
       const next=selected?f.fittings.map(v=>v.id===selected.id?item:v):[...(f.fittings??[]),item];
       const spec={...f,fittings:next,rods:(f.rods??[]).filter(r=>r.id!==replaceRod)};
       const planned=planFittings(spec,levels).find(x=>x.id===item.id);
       if(fame&&touchingStandardRod(planned,planRods(spec,levels)))throw Error('Штанги пересекаются.');
       return {next,item,planned};
     };
     const issue=fitIssue(candidate);
     if(issue){
      if(selected?.variant===key)fitNotice(group,p.article+' · '+issue);
      continue;
     }
     const pick=card(key,p,()=>{
       const {next,item}=candidate();
       if(fame)ui.fameMount=id;else ui.fittingCategory=id;
       commit(next,item.id);
     });
     if(!selected&&!replaceRod)draggable(pick,{variant:key},'add');
     const fitted=candidate().planned;
     const size=fitted.box[1].map((n,i)=>Number((n-fitted.box[0][i]).toFixed(2))).join(' × ')+' мм';
     pick.append(el('small',size));
     if(fame)pick.setAttribute('aria-pressed',String(key===selected?.variant));
     if(supported.includes(key)){
       const {planned}=candidate();
       const holder=p.components.find(c=>c.name.includes('FAME/2'));
       const support=planned.host==='top'?'к крыше':'к верхней полке';
       if(!offer.childElementCount){
         offer.append(el('p','Проём '+planned.width+' мм. Есть комплект с промежуточной опорой FAME/2. Крепление '+support+'.'),
           button('Показать комплекты с промежуточной опорой',()=>{
             group.open=true;group.scrollIntoView({block:'nearest'});pick.focus({preventScroll:true});
           }));
       }
       pick.append(el('small','Проходной держатель · '+holder.sku+' × '+holder.qty));
       pick.dataset.fameSupport=holder.sku;
     }
     grid.append(pick);
   }
   if(!grid.childElementCount)group.append(el('small','Для этой ниши подходящих моделей нет. Проверьте ширину, высоту, глубину и уже установленную фурнитуру.'));
   group.append(grid);parent.append(group);
 }
}
export function doorFittingControls(ui,parent,leaf,framed){
 const f=ui.fields,key=leaf.key,old=f.doorFittings?.[key];
 if(framed&&!old)return;
 const group=el('details');group.open=Boolean(old);group.append(el('summary','Выравниватель фасада FLAT'));
 const grid=el('div');grid.className='wardrobe-handle-cards';
 function set(value){
   const records={...f.doorFittings};if(value)records[key]=value;else delete records[key];
   if(Object.keys(records).length)f.doorFittings=records;else delete f.doorFittings;
   ui.changed(true);
 }
 for(const [variant,p] of Object.entries(fittingCatalogue).filter(([,v])=>v.mount==='door')){
   const b=card(variant,p,()=>set({variant,quantity:old?.quantity??1}));b.setAttribute('aria-pressed',String(old?.variant===variant));b.disabled=framed;grid.append(b);
 }
 group.append(grid);
 if(old){
   const p=fittingCatalogue[old.variant];group.append(el('p',p.manual+' Артикул и количество входят в закупку.'));
   ui.select(group,'Количество на створку',[[1,'1 шт.'],[2,'2 шт.']],old.quantity,v=>set({...old,quantity:Number(v)}));
   group.append(button('Убрать выравниватель',()=>set(null)));
 }
 parent.append(group);
}
