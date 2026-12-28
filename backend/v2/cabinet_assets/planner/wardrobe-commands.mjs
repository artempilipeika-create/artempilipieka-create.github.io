const commandLabels={
 shelf:'Добавить полку',split:'Перегородка',drawer:'Шуфляда',
 rod:'Выбор штанги',front:'Фасады',lighting:'Подсветка',fitting:'Фурнитура'
};
const names=Object.keys(commandLabels);
const storeKey='mf.wardrobe.niche.shortcuts.v1';
export function nicheBindings(value){
 const keys=names.map((_,i)=>String(i+1));
 return Array.isArray(value)&&value.length===keys.length&&value.every(k=>keys.includes(k))&&new Set(value).size===keys.length?[...value]:keys;
}
export function nicheCommand(event,bindings){
 if(event.defaultPrevented||event.repeat||event.isComposing||event.altKey||event.metaKey||event.ctrlKey||event.shiftKey)return;
 const number=/^(?:Digit|Numpad)([1-7])$/.exec(event.code)?.[1];
 if(number&&event.key===number)return names[nicheBindings(bindings).indexOf(number)];
}
function read(){
 try{return nicheBindings(JSON.parse(localStorage.getItem(storeKey)));}catch{return nicheBindings();}
}
function el(tag,text=''){const node=document.createElement(tag);node.textContent=text;return node;}
function action(text,fn){
 const b=el('button',text);b.type='button';b.onclick=fn;return b;
}
export function nicheKeySettings(ui,box){
 ui.nicheKeys??=read();
 const details=el('details');details.className='mf-niche-keys';
 details.append(el('summary','Клавиши ниши · 1–7'));
 const grid=el('div'),fields=[];
 const status=el('small','Цифры работают в разделе «Ниша» вне полей ввода. Здесь можно поменять их местами.');
 function set(values){
   ui.nicheKeys=nicheBindings(values);
   fields.forEach((v,i)=>{v.value=ui.nicheKeys[i];});
   try{
     localStorage.setItem(storeKey,JSON.stringify(ui.nicheKeys));
     status.textContent='Назначения сохранены в этом браузере.';
   }catch{status.textContent='Назначения действуют до закрытия страницы.';}
 }
 names.forEach((key,i)=>{
   const label=el('label',commandLabels[key]),v=el('select');
   for(const number of nicheBindings())v.append(new Option(number,number));
   v.value=ui.nicheKeys[i];v.setAttribute('aria-label','Клавиша · '+commandLabels[key]);
   v.onchange=()=>{
     const updated=ui.nicheKeys.slice(),j=updated.indexOf(v.value);
     [updated[j],updated[i]]=[updated[i],updated[j]];set(updated);
   };
   fields.push(v);label.append(v);grid.append(label);
 });
 details.append(status,grid,action('Вернуть 1–7',()=>set()));box.append(details);
}
export function wireNicheCommands(ui,commands){
 const enabled=()=>!ui.busy&&!ui.isDesk&&!ui.isDresser&&!ui.isCoupe&&ui.step===2&&ui.view==='sections'&&!ui.pending;
 ui.dialog.addEventListener('keydown',e=>{
   if(!enabled()||ui.interior!=='cell'||e.target.closest('input,textarea,select,[contenteditable=true],.mf-niche-popup,.drawing-editor')||
     ui.dialog.querySelector('.partition-choice,.mf-niche-popup,.mf-measure'))return;
   const name=nicheCommand(e,ui.nicheKeys);
   if(name){e.preventDefault();e.stopPropagation();commands.run(name);}
 });
 ui.drawing.addEventListener('contextmenu',e=>{
   if(!enabled()||e.shiftKey||typeof HTMLElement.prototype.showPopover!=='function')return;
   const hit=e.target.closest('[data-shelf-index],.niche-target,[data-post-end],.divider-handle,[data-opening][data-niche]');
   if(!hit||!hit.dataset.section||hit.dataset.rodId||hit.dataset.fittingId)return;
   const d=hit.dataset,post=d.postEnd!=null||d.dragMm==='width',shelf=d.shelfIndex!=null;
   const cell={section:Number(d.section),level:Number(d.niche??d.shelfIndex),column:Number(d.column??0),opening:Number(d.opening??0)};
   if(!Number.isInteger(cell.level))return;
   e.preventDefault();e.stopPropagation();
   ui.dialog.querySelector('.mf-niche-popup:popover-open')?.hidePopover();
   const menu=el('div');menu.popover='manual';menu.className='mf-niche-popup';
   menu.setAttribute('role','group');
   menu.setAttribute('aria-label','Действия на чертеже');
   const title=(post?'Перегородка':shelf?'Полка '+(Number(d.shelfIndex)+1):'Ниша '+(cell.level+1))+' · секция '+(cell.section+1);
   menu.append(el('strong',title));
   const add=(text,fn)=>menu.append(action(text,()=>{
     menu.hidePopover();
     if(!enabled()||!ui.drawing.contains(hit))return;
     commands.select(cell,shelf,post);
     fn();
   }));
   if(post){
     add('Настроить перегородку',()=>commands.run(d.splitSection!=null||d.postEnd!=null?'editSplit':'editWidth'));
   }else{
     add('Редактировать',()=>commands.run('editHeight'));
     if(shelf){
       add('Копировать',()=>commands.run('copy'));
       add('Дублировать ниже',()=>commands.run('duplicate'));
       add('Фиксация высоты ниши',()=>commands.run('lock'));
       add('Подсветка полки',()=>commands.run('lighting'));
       add('Обработка детали',()=>commands.run('machining'));
       add('Удалить полку',()=>commands.run('remove'));
     }else{
       for(const key of names)add(commandLabels[key],()=>commands.run(key));
     }
     if(ui.shelfClip)add('Вставить полку',()=>commands.run('paste'));
   }
   menu.append(action('Закрыть',()=>menu.hidePopover()));
   const dismiss=new AbortController(),close=()=>{if(menu.matches(':popover-open'))menu.hidePopover();};
   document.addEventListener('pointerdown',event=>{if(!menu.contains(event.target))close();},{capture:true,signal:dismiss.signal});
   document.addEventListener('keydown',event=>{
     if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();}
   },{capture:true,signal:dismiss.signal});
   ui.dialog.addEventListener('close',close,{signal:dismiss.signal});
   menu.ontoggle=ev=>{if(ev.newState==='closed'){dismiss.abort();menu.remove();}};
   ui.dialog.append(menu);menu.showPopover();
   const b=menu.getBoundingClientRect();
   menu.style.left=Math.max(6,Math.min(e.clientX,innerWidth-b.width-6))+'px';
   menu.style.top=Math.max(6,Math.min(e.clientY,innerHeight-b.height-6))+'px';
   menu.querySelector('button').focus({preventScroll:true});
 });
}
