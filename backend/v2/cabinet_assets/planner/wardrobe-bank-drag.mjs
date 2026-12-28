import {address,bankCell,cellTitle,destinations,liftBank,relocateBank} from './wardrobe-bank-move.mjs';
import {nicheSlot,splitAt} from './wardrobe-layout.mjs';

const element=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const action=(text,onclick)=>Object.assign(element('button',text),{type:'button',onclick});
const supported=ui=>!ui.busy&&!ui.pending&&!ui.isDesk&&!ui.isDresser&&!ui.isCoupe&&ui.step===2&&ui.view==='sections';
const number=v=>Math.round(v*1000)/1000;

export function drawerMoveHandle(slot,left,right,top,bottom,scale,side=0){
 const x=left+(right-left)*(side ? .72 : .28),y=(top+bottom)/2;
 const r=Math.max(3,Math.min(7,(right-left)*.15,(bottom-top)*.27));
 return '<g data-drawer-move="'+slot+'" data-scale="'+scale+'" data-box="'+[left,top,right-left,bottom-top].map(number).join(' ')+
  '" role="button" tabindex="0" aria-label="Переместить блок шуфляд" transform="translate('+number(x)+' '+number(y)+')">'+
  '<title>Перенести весь блок. Чтобы скопировать, удерживайте Ctrl</title>'+
  '<rect x="'+(-r-1)+'" y="'+(-r-1)+'" width="'+(r*2+2)+'" height="'+(r*2+2)+'" rx="3" fill="#146149" stroke="white" stroke-width=".8"/>'+
  '<path d="M0 -5V5M-5 0H5M-2 -3L0 -5 2 -3M-2 3L0 5 2 3M-3 -2L-5 0 -3 2M3 -2L5 0 3 2" transform="scale('+number(r/7)+
  ')" stroke="white" fill="none" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/></g>';
}

function commit(ui,next){
 const {section,level,column,opening}=next.cell;
 ui.fields=next.fields;ui.sourceKeys=next.keys;
 ui.activeSection=section;ui.nicheIndex=level;ui.column=column??0;
 ui.gapIndex=column==null?level:opening;ui.interior='drawer';
 ui.chosenShelf=null;ui.shelfScopes={};ui.shelfDrafts={};ui.wholeWidth=false;
 ui.changed(true);
 ui.output.textContent=cellTitle(next.cell)+(next.added?' · добавлена опорная полка':'')+'. Изменение можно отменить одним шагом.';
}

const dimensions=bank=>number(bank.mountWidth)+' × '+number(bank.top-bank.base)+' мм';
export function bankMoveDialog(ui,slot,request={}){
 if(!supported(ui))return;
 let source,options;
 try{source=bankCell(ui.fields,slot);options=destinations(ui.fields,slot);}
 catch(error){ui.output.textContent=error.message;return;}
 const initial=ui.fields,stamp=JSON.stringify(initial);
 const dialog=element('dialog'),heading=element('h2','Перемещение блока шуфляд'),info=element('p',cellTitle(source));
 dialog.className='mf-bank-move';dialog.setAttribute('aria-label',heading.textContent);
 const mode=element('select'),target=element('select'),shift=element('input');
 const field=(title,node)=>{
  const label=element('label',title);label.append(node);node.setAttribute('aria-label',title);return label;
 };
 for(const [key,title] of [['move','Перенести в свободный проём'],['copy','Скопировать в свободный проём'],['lift','Сдвинуть блок вместе с полками']])
  mode.add(new Option(title,key));
 mode.value=request.delta!=null||!options.length&&!request.to?'lift':request.copy?'copy':'move';
 const destination=field('Куда переместить',target);
 Object.assign(shift,{type:'number',step:'1',min:'-3000',max:'3000',value:String(request.delta??0)});
 const rise=field('Смещение вверх, мм',shift);
 const help=element('small','Чтобы опустить блок, укажите отрицательное число. Для подъёма от дна новая опорная полка добавится автоматически.');
 const result=element('div');result.setAttribute('role','status');
 const buttons=element('div'),apply=action('Применить',()=>{});
 buttons.append(action('Отменить',()=>dialog.close()),apply);
 dialog.append(heading,info,field('Действие с блоком',mode),destination,rise,help,result,buttons);
 const byId=new Map(options.map(cell=>[address(cell),cell]));
 if(request.to)byId.set(address(request.to),request.to);
 const changed=()=>!supported(ui)||ui.fields!==initial||JSON.stringify(initial)!==stamp;
 function calculate(){
   apply.disabled=true;
   const lift=mode.value==='lift',copy=mode.value==='copy',to=byId.get(target.value);
   try{
    if(changed())throw Error('Наполнение изменилось. Выберите блок заново.');
    if(!lift&&!to)throw Error('Свободного проёма нет. Освободите нишу или измените высоту.');
    const next=lift?liftBank(initial,slot,shift.valueAsNumber,ui.sourceKeys):
      relocateBank(initial,slot,to,ui.sourceKeys,copy);
    const bank=next.built.drawerBanks[nicheSlot(next.cell.section,next.cell.level,next.cell.column??0)];
    const before=ui.previewBuilt?.drawerBanks?.[slot];
    const message=(before?dimensions(before)+' → ':'')+dimensions(bank);
    result.replaceChildren(element('strong',cellTitle(next.cell)),element('p','Ширина установки × высота блока · '+message),
      element('p','Шуфляд · '+bank.faces.length+(bank.rail?.length?' · направляющая '+bank.rail.length+' мм':'')+
       (next.added?'. Добавится опорная полка.':'.')+(!lift&&!copy?' Прежний проём останется свободным.':'')));
    result.dataset.valid='yes';apply.disabled=false;
    apply.onclick=()=>{
     if(changed()){calculate();return;}
     dialog.close();commit(ui,next);
    };
   }catch(error){result.textContent=error.message;result.dataset.valid='no';}
 }
 function update(){
  const lift=mode.value==='lift',copy=mode.value==='copy';
  destination.hidden=lift;rise.hidden=help.hidden=!lift;
  const previous=target.value;target.replaceChildren();
  for(const [key,cell] of byId){
   if(copy&&nicheSlot(cell.section,cell.level,cell.column??0)===slot)continue;
   target.add(new Option(cellTitle(cell),key));
  }
  if([...target.options].some(o=>o.value===previous))target.value=previous;
  apply.textContent=lift?'Переместить по высоте':copy?'Создать копию':'Перенести в проём';
  calculate();
 }
 mode.onchange=update;target.onchange=calculate;shift.oninput=calculate;
 dialog.addEventListener('keydown',e=>{
   e.stopPropagation();
   if(e.key==='Enter'&&e.target===shift){e.preventDefault();apply.click();}
 });
 const parentClosed=()=>dialog.close();
 ui.dialog.addEventListener('close',parentClosed,{once:true});
 dialog.addEventListener('close',()=>{ui.dialog.removeEventListener('close',parentClosed);dialog.remove();},{once:true});
 ui.dialog.append(dialog);update();
 if(request.to&&mode.value!=='lift'){target.value=address(request.to);calculate();}
 dialog.showModal();
 if(mode.value==='lift'){shift.focus();shift.select();}
}

function hitCell(ui,event){
 const root=ui.drawing;
 for(const element of document.elementsFromPoint(event.clientX,event.clientY)){
  const hit=element.closest('.niche-target');
  if(!hit||!root.contains(hit))continue;
  const d=hit.dataset,section=Number(d.section),level=Number(d.niche),zone=splitAt(ui.fields,section,level);
  if(zone&&d.column==null)continue;
  return {hit,cell:{section,level,column:zone?Number(d.column):null,opening:Number(d.opening??0)}};
 }
 return null;
}

export function wireBankMoves(ui){
 const root=ui.drawing;let drag;
 function clear(){
  if(!drag)return;
  const {mark,frame,id}=drag;drag=null;
  mark?.removeAttribute('data-bank-drop');frame.remove();
  if(root.hasPointerCapture?.(id))root.releasePointerCapture(id);
 }
 root.addEventListener('keydown',e=>{
  const hit=e.target.closest('[data-drawer-move]');
  if(hit&&['Enter',' '].includes(e.key)&&supported(ui)){
   e.preventDefault();e.stopImmediatePropagation();bankMoveDialog(ui,Number(hit.dataset.drawerMove));
  }
 },true);
 root.addEventListener('pointerdown',e=>{
  const node=e.target.closest('[data-drawer-move]');
  if(!node||drag||e.button!==0||!supported(ui))return;
  const matrix=node.parentNode.getScreenCTM()?.inverse();if(!matrix||!Number.isFinite(matrix.a))return;
  const slot=Number(node.dataset.drawerMove),source=bankCell(ui.fields,slot);
  e.preventDefault();e.stopImmediatePropagation();root.setPointerCapture(e.pointerId);
  const frame=document.createElementNS('http://www.w3.org/2000/svg','rect');
  const box=node.dataset.box.split(' ');
  for(const [i,name] of ['x','y','width','height'].entries())frame.setAttribute(name,box[i]);
  frame.setAttribute('data-bank-shadow','');frame.setAttribute('pointer-events','none');node.parentNode.append(frame);
  drag={slot,source,id:e.pointerId,x:e.clientX,y:e.clientY,matrix,scale:Number(node.dataset.scale),fields:ui.fields,copy:e.ctrlKey||e.metaKey,frame};
 },true);
 root.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  e.preventDefault();e.stopImmediatePropagation();
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y,m=drag.matrix;
  const target=hitCell(ui,e);
  drag.frame.setAttribute('transform','translate('+(m.a*dx+m.c*dy)+' '+(m.b*dx+m.d*dy)+')');
  if(drag.mark!==target?.hit){drag.mark?.removeAttribute('data-bank-drop');drag.mark=target?.hit;drag.mark?.setAttribute('data-bank-drop','');}
 },true);
 root.addEventListener('pointerup',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  e.preventDefault();e.stopImmediatePropagation();
  const {slot,source,fields,x,y,matrix:m,scale,copy}=drag;
  const dx=e.clientX-x,dy=e.clientY-y,hit=hitCell(ui,e);
  clear();ui.suppressDiagramClick=true;setTimeout(()=>{ui.suppressDiagramClick=false;},0);
  if(fields!==ui.fields)return;
  if(Math.hypot(dx,dy)<5){bankMoveDialog(ui,slot);return;}
  if(!hit){ui.output.textContent='Перетащите блок внутрь свободного проёма.';return;}
  const request=address(source)===address(hit.cell)?{delta:Math.round(-(m.b*dx+m.d*dy)/scale)}:{to:hit.cell,copy:copy||e.ctrlKey||e.metaKey};
  bankMoveDialog(ui,slot,request);
 },true);
 for(const type of ['pointercancel','lostpointercapture'])root.addEventListener(type,e=>{if(drag?.id===e.pointerId)clear();});
 ui.dialog.addEventListener('close',clear);
 ui.dialog.addEventListener('keydown',e=>{
  if(drag&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();clear();}
 },true);
}
