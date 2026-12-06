import {deskLayouts} from './desk-layout.mjs';
import {setDresserLayout} from './dresser-layout.mjs';

const el=(tag,text)=>Object.assign(document.createElement(tag),text===undefined?{}:{textContent:text});
function button(text,run){
 const b=el('button',text);b.type='button';b.onclick=run;return b;
}
const picture=(file,fallback)=>globalThis.MF_CHOICE_CARDS.studioCard(file,'wardrobe-layout-images',
 '/account/planner/wardrobe-layout-images/'+fallback+'.webp');

export function deskPicture(layout){
 const canvas=el('canvas');canvas.width=260;canvas.height=146;canvas.setAttribute('aria-hidden','true');
 const c=canvas.getContext('2d');c.fillStyle='#eeeae2';c.fillRect(0,0,260,146);
 c.fillStyle='#a07850';c.fillRect(26,35,208,10);
 c.fillStyle='#c19a71';c.fillRect(33,45,11,69);c.fillRect(216,45,11,69);
 c.fillStyle='#a07850';c.fillRect(44,45,172,12);
 if(layout!=='straight'){
  const left=layout==='left'?44:160;
  c.fillStyle='#b88f64';c.fillRect(left,45,56,69);
  for(let n=0;n<3;n++){
   c.fillStyle='#ddbd94';c.fillRect(left+2,46+n*21,52,19);
   c.fillStyle='#4b4338';c.fillRect(left+21,52+n*21,14,2);
  }
 }
 return canvas;
}
export function deskCardPhoto(layout){
 return globalThis.MF_CHOICE_CARDS.studioCard('desk-'+layout,'wardrobe-layout-images',()=>deskPicture(layout));
}
function cards(dialog,title,options){
 dialog.replaceChildren();
 const head=el('header');head.className='assistant-head';head.append(el('h2',title),button('Закрыть',()=>dialog.close()));
 const list=el('div');list.className='furniture-choice-grid';
 for(const [id,label,illustration,action] of options){
  const card=button('',action);card.id=id;card.append(illustration,el('strong',label));list.append(card);
 }
 dialog.setAttribute('aria-label',title);dialog.append(head,list);
 list.firstElementChild?.focus();
}

export function furniturePicker(ui){
 const dialog=el('dialog');dialog.className='assistant-wizard furniture-choice-dialog';document.body.append(dialog);
 const go=(product,preset)=>()=>{dialog.close();ui.open('create',product,preset);};
 const show=()=>{
  cards(dialog,'Собрать мебель',[
   ['planner-wardrobe','Шкаф',picture('wardrobe','hall'),go('wardrobe')],
   ['planner-dresser','Комод',picture('dresser','dresser-classic-closed'),()=>{
    cards(dialog,'Выберите комод',[
     ['planner-dresser-standard','Комод',picture('dresser','dresser-classic-closed'),go('dresser')],
     ['planner-dresser-tv','ТВ-тумба',picture('tv','dresser-media-closed'),go('dresser','tv')]
    ]);
   }],
   ['planner-desk','Письменный стол',deskCardPhoto('straight'),()=>{
    cards(dialog,'Выберите письменный стол',deskLayouts.map(([id,label])=>['planner-desk-'+id,label,deskCardPhoto(id),go('desk',id)]));
   }]
  ]);
  if(!dialog.open){dialog.showModal();dialog.querySelector('#planner-wardrobe')?.focus();}
 };
 return {dialog,show};
}

export function tvDresser(fields){
 fields.width=1600;fields.height=460;fields.depth=430;
 setDresserLayout(fields,['drawers','media','shelves'],2);
 fields.dresser.bays[1].cable='center';
 return fields;
}
