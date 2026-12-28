import {columnWidths,splitAt,nicheSlot,sectionWidths} from './wardrobe-layout.mjs';
import {measuredRooms} from './wardrobe-gola-shelves.mjs';
import {rearClearance} from './panel-machining.mjs';
import {removePanels} from './wardrobe-custom-commands.mjs';

export function nicheVolume(s,p,levels){
 const all=sectionWidths(s),zone=splitAt(s,p.section,p.level),index=p.column??0;
 if(p.section>=s.sections||!!zone!==(p.column!=null)||zone&&!zone.columns?.[index])
   throw Error('Для собственной детали изменилась секция или перегородка. Проверьте её нишу.');
 const widths=zone?columnWidths(zone,all[p.section]):[all[p.section]];
 const room=measuredRooms(s,p.section,p.level,p.column,levels)[zone?p.opening:p.level];
 const bank=s.drawerBanks?.[nicheSlot(p.section,p.level,index)];
 if(!room||bank&&(bank.columnOpening==null||bank.columnOpening===p.opening))
   throw Error('Выберите свободную нишу для своей детали.');
 const left=widths.slice(0,index).reduce((v,w)=>v+w+18,0);
 const rear=rearClearance(s,'upper')+(s.bottomFit==='none'&&s.sections>1?s.thickness:0);
 return {left,width:widths[index],bottom:room.bottom,height:room.top-room.bottom,depth:s.depth-rear};
}

export function installPanels(s,levels,supports,parts,add){
 if(!s.nichePanels?.length)return;
 if(s.nichePanels.length>32||s.kitchenModel||s.desk||s.dresser||s.coupeMS161)throw Error('Для распашного шкафа предусмотрено до 32 собственных деталей.');
 const keys=new Set();
 for(const p of s.nichePanels){
   if(!/^[a-f0-9]{10}$/.test(p.id)||keys.has(p.id)||!p.name?.trim()||p.name.length>70||
       !['horizontal','side','back'].includes(p.axis)||![p.left,p.floor,p.front,p.length,p.width].every(n=>Number.isInteger(n)&&n>=0)||
       Math.min(p.length,p.width)<1)throw Error('Проверьте название, размеры и отступы своей детали.');
   keys.add(p.id);
   const v=nicheVolume(s,p,levels),support=supports[p.section];
   const t=s.thickness,w=p.axis==='side'?t:p.length,h=p.axis==='side'?p.length:p.axis==='back'?p.width:t,d=p.axis==='back'?t:p.width;
   if(p.left+w>v.width||p.floor+h>v.height||p.front+d>v.depth)throw Error('Деталь «'+p.name+'» выходит за границы ниши. Доступно '+v.width+' × '+v.height+' × '+v.depth+' мм.');
   const x=support.x+support.width/2+v.left+p.left+w/2;
   const other=parts.map(p=>p.item);
   const item=add('custom-'+p.id,p.name,p.axis,p.length,p.width,t,x,v.bottom+p.floor,s.depth/2-p.front-d/2,'1000');
   const conflict=other.find(q=>Math.abs(q.x-item.x)<(q.width+item.width)/2-.001&&
     Math.abs(q.z-item.z)<(q.depth+item.depth)/2-.001&&q.elevation_mm<item.elevation_mm+item.height-.001&&item.elevation_mm<q.elevation_mm+q.height-.001);
   if(conflict)throw Error('Деталь «'+p.name+'» пересекает «'+conflict.name+'».');
 }
}

const node=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const button=(text,run)=>Object.assign(node('button',text),{type:'button',onclick:run});
export function panelEditor(ui,cell,spec,apply,selected=null){
 ui.form.querySelector('.mf-own-panel')?.remove();
 const box=node('fieldset'),title=node('legend','Собственная деталь'),form=node('div'),info=node('small');
 box.className='cell-editor mf-own-panel';box.append(title);
 const status=node('p');status.setAttribute('role','status');
 const run=(p,remove=false)=>apply(fields=>{
   const items=fields.nichePanels??=[];
   const index=items.findIndex(i=>i.id===p.id);
   if(remove){
    if(index<0)throw Error('Деталь уже удалена.');
    removePanels(fields,[p.id]);
   }else if(index<0)items.push(p);else items[index]=p;
 });
 function edit(existing=null){
  form.replaceChildren();
  const loc=existing||cell;
  const v=nicheVolume(spec,loc,ui.previewBuilt?.installedLevels);
  info.textContent='Секция '+(loc.section+1)+' · ниша '+(loc.level+1)+' · '+v.width+' × '+v.height+' × '+v.depth+' мм. Плита корпуса '+spec.thickness+' мм. Крепёж отдельно.';
  const id=existing?.id??crypto.randomUUID().replaceAll('-','').slice(0,10);
  const fields={};
  const field=(key,text,value,number=true)=>{
   const label=node('label',text),input=node('input');label.append(input);form.append(label);
   if(number)Object.assign(input,{type:'number',step:'1',min:'0'});else input.maxLength=70;
   input.value=value;fields[key]=input;
  };
  field('name','Название детали',existing?.name??'Дополнительная деталь',false);
  const axis=node('select'),caption=node('label','Положение плиты');
  for(const [key,name] of [['horizontal','Горизонтально'],['side','Вертикально по глубине'],['back','Вертикально вдоль задней стенки']])
    axis.add(new Option(name,key));
  axis.value=existing?.axis??'horizontal';caption.append(axis);form.append(caption);
  const dimensions=node('div');form.append(dimensions);
  const refresh=()=>{
   for(const k of ['length','width'])fields[k]?.parentElement.remove();
   const same=existing?.axis===axis.value,side=axis.value==='side',back=axis.value==='back';
   field('length',side?'Высота, мм':'Ширина, мм',same?existing.length:Math.floor(side?v.height:v.width));
   field('width',back?'Высота, мм':'Глубина, мм',same?existing.width:Math.floor(back?v.height:v.depth));
   dimensions.replaceChildren(fields.length.parentElement,fields.width.parentElement);
  };
  axis.onchange=refresh;refresh();
  field('left','От левой границы, мм',existing?.left??0);
  field('floor','От низа ниши, мм',existing?.floor??0);
  field('front','От переднего торца, мм',existing?.front??0);
  form.append(button(existing?'Применить размеры':'Добавить в нишу',()=>{
    const p={id,section:loc.section,level:loc.level,opening:loc.opening??0,axis:axis.value};
    if(loc.column!=null)p.column=loc.column;
    for(const [key,input] of Object.entries(fields))p[key]=key==='name'?input.value.trim():input.valueAsNumber;
    if(!run(p))status.textContent=ui.output.textContent;
  }));
  if(existing)form.append(button('Удалить деталь',()=>{if(!run(existing,true))status.textContent=ui.output.textContent;}));
 }
 for(const p of ui.fields.nichePanels??[])box.append(button(p.name+' · секция '+(p.section+1),()=>{
  status.replaceChildren();
  try{edit(p);}catch(e){
   info.textContent=p.name;
   status.textContent=e.message;
   form.append(button('Удалить деталь',()=>{if(!run(p,true))status.textContent=ui.output.textContent;}));
  }
 }));
 box.append(info,form,status,button('Закрыть',()=>box.remove()));
 ui.form.prepend(box);
 try{edit(selected);}catch(e){status.textContent=e.message;}
 if(selected)form.querySelector('input')?.select();
 box.scrollIntoView({block:'nearest'});form.querySelector('input')?.focus({preventScroll:true});
}
