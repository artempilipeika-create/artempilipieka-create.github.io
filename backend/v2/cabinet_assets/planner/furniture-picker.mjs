import {paPicture,paPhotos} from './pa02-ui.mjs';
import {partitionPicture,partitionPhotos} from './partition-ui.mjs';
import {deskLayouts} from './desk-layout.mjs';
import {dresserTemplates,setDresserLayout} from './dresser-layout.mjs';

const el=(tag,text)=>Object.assign(document.createElement(tag),text===undefined?{}:{textContent:text});
function button(text,run){
 const b=el('button',text);b.type='button';b.onclick=run;return b;
}
const picture=(file,fallback)=>globalThis.MF_CHOICE_CARDS.studioCard(file,'wardrobe-layout-images',
 '/account/planner/wardrobe-layout-images/'+fallback+'.webp');

export function deskPicture(layout,hutch=false,built=null){
 const canvas=el('canvas'),scale=built?4:1;canvas.width=260*scale;canvas.height=146*scale;canvas.setAttribute('aria-hidden','true');
 const c=canvas.getContext('2d');c.scale(scale,scale);c.fillStyle='#eeeae2';c.fillRect(0,0,260,146);
 c.fillStyle='#a07850';c.fillRect(26,35,208,10);
 c.fillStyle='#f9f8f3';c.fillRect(33,45,11,69);c.fillRect(216,45,11,69);c.fillRect(44,45,172,12);
 if(hutch){c.fillRect(93,12,74,23);c.fillStyle='#a07850';c.fillRect(96,16,68,17);}
 if(layout==='center'){
  const width=208*(built?.spec.deskPedestal.width??420)/(built?.width??1400),left=(260-width)/2;
  const scale=69/((built?.spec.height??750)-18);
  const faces=built?.drawerBanks[1].faces??[0,1,2].map(i=>({height:201,y:120+i*204}));
  c.fillStyle='#f9f8f3';c.fillRect(left,45,width,69);
  c.fillStyle='#a07850';
  for(const face of faces)c.fillRect(left+3,114-(face.y+face.height)*scale,width-6,face.height*scale);
 }
 for(const left of layout==='both'?[44,160]:layout==='left'?[44]:layout==='right'?[160]:[]){
  c.fillStyle='#f9f8f3';c.fillRect(left,45,56,69);
  for(let n=0;n<3;n++){
   c.fillStyle='#a07850';c.fillRect(left+2,46+n*21,52,19);
  }
 }
 return canvas;
}
export function deskCardPhoto(layout){
 return globalThis.MF_CHOICE_CARDS.studioCard('desk-'+layout,'wardrobe-layout-images',()=>deskPicture(layout));
}
function dresserPicture({width,height,sections,drawers,elevation}){
 const canvas=el('canvas');canvas.width=260;canvas.height=146;canvas.setAttribute('aria-hidden','true');
 const c=canvas.getContext('2d'),scale=Math.min(204/width,98/height),w=width*scale,h=height*scale;
 const left=(260-w)/2,bottom=elevation?106:119,top=bottom-h;
 c.fillStyle='#eeeae2';c.fillRect(0,0,260,146);
 c.fillStyle='#ccd3c9';c.fillRect(20,129,220,1);
 c.fillStyle='#f9f8f3';c.fillRect(left,top,w,h);
 if(!elevation){c.fillRect(left+5,bottom,8,10);c.fillRect(left+w-13,bottom,8,10);}
 c.fillStyle='#a07850';c.fillRect(left-3,top,w+6,5);
 const bay=(w-6)/sections,front=(h-8)/drawers;
 for(let i=0;i<sections;i++)for(let j=0;j<drawers;j++)
  c.fillRect(left+4+i*bay,top+6+j*front,bay-2,front-2);
 return canvas;
}
// Offline fallback only. The main card uses the same studio as the hinged wardrobe.
function slidingWardrobe(){
 const canvas=el('canvas');canvas.width=canvas.height=420;canvas.setAttribute('aria-hidden','true');
 const c=canvas.getContext('2d');
 const rect=(x,y,w,h,fill)=>{c.fillStyle=fill;c.fillRect(x,y,w,h);};
 const grad=(x,y,u,v,a,b)=>{const g=c.createLinearGradient(x,y,u,v);g.addColorStop(0,a);g.addColorStop(1,b);return g;};
 const metal='#272c2a';
 rect(0,0,420,420,grad(0,0,360,360,'#faf9f6','#e4ded5'));
 rect(0,342,420,78,'#d7cabc');
 c.shadowColor='#43301e55';c.shadowBlur=22;c.shadowOffsetX=8;c.shadowOffsetY=8;
 rect(50,42,320,322,'#b19b7c');c.shadowColor='transparent';
 rect(50,42,320,312,'#efe5d3');
 for(const i of [0,2]){
  const x=58+i*100;
  rect(x,50,104,296,metal);
  rect(x+5,55,94,283,grad(x,0,x+100,0,'#ba916a','#d9b891'));
  for(let n=0;n<31;n++)rect(x+6+3*n,55,1,283,'rgba(109,68,31,'+(.055+.055*Math.sin(n*17))+')');
  rect(x+5,126,94,3,metal);
 }
 rect(155,49,110,299,metal);
 rect(160,54,100,286,grad(160,60,260,307,'#d8e3e3','#98acb0'));
 c.fillStyle='#ffffff63';c.beginPath();c.moveTo(160,200);c.lineTo(260,82);c.lineTo(260,121);c.lineTo(160,239);c.fill();
 rect(58,346,304,3,'#9b9d97');rect(158,350,104,2,metal);
 return canvas;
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
   ['planner-wardrobe','Распашной шкаф',picture('wardrobe','hall'),go('wardrobe')],
   ['planner-coupe','Шкаф-купе',globalThis.MF_CHOICE_CARDS.studioCard('coupe','wardrobe-layout-images',slidingWardrobe),go('wardrobe','ms161')],
   ['planner-pa02','Гардеробная',globalThis.MF_CHOICE_CARDS.studioCard(paPhotos.straight,'wardrobe-layout-images',paPicture),()=>{
    dialog.close();ui.app.modus.pa02.open(null);
   }],
   ['planner-partitions','Межкомнатные перегородки',globalThis.MF_CHOICE_CARDS.studioCard(partitionPhotos.TS2,'wardrobe-layout-images',partitionPicture),()=>{
    dialog.close();ui.app.modus.partition.open(null,'room');
   }],
   ['planner-dresser','Комод',picture('dresser','dresser-classic-closed'),()=>{
    cards(dialog,'Выберите комод',[
     ['planner-dresser-standard','Комод',picture('dresser','dresser-classic-closed'),go('dresser')],
     ...Object.entries(dresserTemplates).map(([id,preset])=>['planner-dresser-'+id,preset.title,
      globalThis.MF_CHOICE_CARDS.studioCard('dresser-'+id,'wardrobe-layout-images',()=>dresserPicture(preset)),go('dresser',id)]),
     ['planner-dresser-tv','ТВ-тумба',picture('tv','dresser-media-closed'),go('dresser','tv')]
    ]);
   }],
   ['planner-desk','Письменный стол',deskCardPhoto('straight'),()=>{
    cards(dialog,'Выберите письменный стол',deskLayouts.map(([id,label])=>['planner-desk-'+id,label,deskCardPhoto(id),go('desk',id)]));
   }]
  ]);
  if(ui.library){
   const saved=button('Мои изделия · шкафы',()=>{dialog.close();ui.library.browse('wardrobe');});
   saved.className='ward-library-picker';dialog.append(saved);
  }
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
