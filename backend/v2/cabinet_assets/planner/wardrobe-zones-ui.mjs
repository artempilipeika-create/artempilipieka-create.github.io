import {changePartition} from './wardrobe-partition-ui.mjs';
import {measuredRooms} from './wardrobe-gola-shelves.mjs';
import {columnSlots,openingSlot,splitAt,columnWidths,postLayout,columnRoom,columnOpenings,branchLayout,branchSlot} from './wardrobe-layout.mjs';
import {nicheOpenings,nicheSlot,trimBanks,secureNicheSupports} from './wardrobe-niches.mjs';
import {setClearHeight,setClearWidth} from './wardrobe-cells.mjs';
import {wardrobeSpec,canFollowBodyStock} from './wardrobe-questionnaire.mjs';
import {sectionWidths} from './carcass-model.mjs';
import {footHeight} from './plinth-options.mjs';

const element=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text??''});
function action(text,onclick){
 const button=element('button',text);button.type='button';button.onclick=onclick;return button;
}
function number(parent,title,value,min,max,fn,commitOnChange=false){
 const label=element('label',title),input=element('input');
 Object.assign(input,{type:'number',min,max,step:1,value:value??''});input.setAttribute('aria-label',title);
 input[commitOnChange?'onchange':'oninput']=()=>{if(input.value&&input.validity.valid)fn(input.valueAsNumber);};
 label.append(input);parent.append(label);return input;
}
function sizes(parent,name,count,current,fn){
 const nav=element('div');nav.className='wardrobe-subsections';nav.setAttribute('aria-label',name);
 for(let i=0;i<count;i++){
   const b=action(count>2?'Колонка '+(i+1):i?'Правая':'Левая',()=>fn(i));b.setAttribute('aria-pressed',String(i===current));nav.append(b);
 }
 parent.append(nav);
}

export function gapEditor(ui,parent,section,zone=null){
 const f=ui.fields,col=zone?.columns[ui.column??0];
 function activeBounds(levels){
   return measuredRooms(f,section,zone?.level??0,col?ui.column??0:null,levels);
 }
 const count=col?col.gaps.length-1:f.sectionShelves[section],index=Math.min(ui.gapIndex??0,count);
 let bounds,installed;
 try{bounds=activeBounds();installed=activeBounds(ui.previewBuilt?.installedLevels);}catch(error){parent.append(element('p',error.message));}
 const title=i=>i===count?'Верхний проём':i===0?'Нижний проём':'Между полками '+i+' и '+(i+1);
 const locks=col?(col.locks??=[]):((f.gapLocks??=Array.from({length:f.sections},()=>[]))[section]??=[]);
 const current=i=>col?col.gaps[i]:i===count?f.topGaps?.[section]:f.shelfLevels?.[section]?.[i];
 const measured=i=>bounds?bounds[i].top-bounds[i].bottom:col?col.gaps[i]:i===count?f.topGaps?.[section]:f.shelfLevels?.[section]?.[i]?.mode==='gap'?f.shelfLevels[section][i].mm:null;
 function write(i,mm,mode='gap'){
   if(col)col.gaps[i]=mm;
   else if(i===count){f.topGaps??=Array(f.sections).fill(null);f.topGaps[section]=mm;}
   else{
     f.shelfLevels??=f.sectionShelves.map(n=>Array(n).fill(null));
     f.shelfLevels[section][i]=mm==null?null:{mode,mm};
   }
 }
 const box=element('fieldset');box.append(element('legend','Чистая высота проёмов'));parent.append(box);
 ui.select(box,'Выберите проём',Array.from({length:count+1},(_,i)=>[i,title(i)]),index,v=>{ui.gapIndex=Number(v);ui.render();});
 const actual=installed?installed[index].top-installed[index].bottom:measured(index),adjustment=actual-measured(index);
 const size=number(box,title(index)+', мм',actual,60+Math.ceil(-adjustment)+adjustment,3000+adjustment,v=>{
   change(ui,next=>setClearHeight(next,{section,level:zone?zone.level:index,column:zone?ui.column??0:null,opening:index},v-adjustment));
 },true);size.dataset.clearGap=String(index);
 const lock=action('',()=>{
   if(locks.includes(index))locks.splice(locks.indexOf(index),1);
   else{if(current(index)==null){if(measured(index)==null)return;write(index,measured(index));}locks.push(index);}
   ui.changed(true);
 });
 const remaining=element('output');remaining.className='niche-result';
 function refresh(){
   const locked=locks.includes(index);lock.textContent=locked?'Снять фиксацию':'Зафиксировать размер';lock.setAttribute('aria-pressed',String(locked));
   try{remaining.textContent='Проёмы снизу вверх · '+activeBounds(ui.previewBuilt?.installedLevels).map(b=>b.top-b.bottom).join(' / ')+' мм';}catch(error){remaining.textContent=error.message;}
 }
 box.append(lock,action('Расставить полки равномерно',()=>{
   Array.from({length:count+1},(_,i)=>i).forEach(i=>{
     if(locks.includes(i))return;
     const structural=!col&&i<count&&[i,i+1].some(j=>f.drawerBanks?.[nicheSlot(section,j)]?.layout||splitAt(f,section,j));
     if(structural&&bounds)write(i,bounds[i].top+(f.elevation??0)+footHeight(f),'floor');else write(i,null);
   });
   ui.changed(true);
 }),action('Снять все фиксации и разделить поровну',()=>{
   locks.length=0;for(let i=0;i<=count;i++)write(i,null);ui.changed(true);
 }),remaining);refresh();
 if(!col&&index<count){
   const more=element('details');more.append(element('summary','Монтажная отметка от пола'));
   number(more,'От пола до низа полки, мм',bounds?bounds[index].top+(f.elevation??0)+footHeight(f):f.shelfLevels?.[section]?.[index]?.mode==='floor'?f.shelfLevels[section][index].mm:null,0,5000,v=>{write(index,v,'floor');ui.changed();refresh();});
   box.append(more);
 }
}
function change(ui,fn){
 try{const f=structuredClone(ui.fields);fn(f);secureNicheSupports(f);wardrobeSpec(f);ui.fields=f;ui.changed(true);}catch(error){ui.output.textContent=error.message;}
}
function branchControls(ui,box,zone,room,width){
 const {section,level}=zone,t=ui.fields.thickness;
 const on=branch=>changePartition(ui,{section,level,branch});
 const col=ui.column,bounds=columnRoom(zone,col,room,t);
 const openings=columnOpenings(bounds.bottom,bounds.top,zone.columns[col],t);
 const selected=Math.max(0,Math.min(ui.gapIndex??0,openings.length-1));
 const tree=branchLayout(zone,room,t,width);
 const sub=element('details');sub.dataset.branchControls='';
 sub.append(element('summary','Вложенные ниши · колонка '+(col+1)));
 const occupied=(parent,column,i)=>parent==null&&ui.fields.drawerBanks?.[openingSlot(ui.fields,section,level,column,i)]?.columnOpening===i||
   zone.branches?.some(b=>b.parent===parent&&b.column===column&&b.opening===i);
 const choices=(parent,column,rooms)=>rooms.flatMap((r,i)=>{
   const h=r.top-r.bottom;
   return h<100||occupied(parent,column,i)?[]:[[i,'Проём '+(i+1)+' снизу · '+h+' мм']];
 });
 function insert(parent,column,rooms,label,target){
   const options=choices(parent,column,rooms);
   if(!options.length)return;
   let opening=parent==null&&options.some(p=>p[0]===selected)?selected:options[0][0];
   ui.select(target,'Место перегородки'+label,options,opening,v=>{opening=Number(v);});
   const add=action('Разделить только этот проём'+label,()=>on({add:true,parent,column,opening}));
   add.dataset.addBranch=parent==null?'root':parent+'-'+column;
   target.append(add);
 }
 insert(undefined,col,openings,'',sub);
 sub.append(element('small','Границами станут ближайшие полки из ЛДСП, они получат жёсткий крепёж. Высота перегородки меняется вместе с проёмом.'));
 for(const {b,root,widths,w,bottom,top} of tree.nodes){
   if(root!==col)continue;
   const id=b.id,detail=element('details');detail.dataset.branchIndex=id;
   detail.append(element('summary','Вложенная ниша '+(id+1)+' · '+widths.join(' / ')+' мм · высота '+(top-bottom)+' мм'));
   number(detail,'Слева от вложенной перегородки '+(id+1)+', мм',widths[0],100,w-100-(zone.postStock??18),leftWidth=>on({id,leftWidth}),true);
   detail.append(action('Разделить ширину поровну',()=>on({id,leftWidth:null})));
   ui.select(detail,'Крепёж вложенной перегородки '+(id+1),[['cam_dowel','Эксцентрик + шкант'],['confirmat','Конфирмат'],
     ['confirmat_dowel','Конфирмат + шкант'],['cam','Эксцентрик']],b.fixing,fixing=>on({id,fixing}));
   for(const column of [0,1]){
     const side=column?' справа':' слева',part=tree.cells.get(branchSlot(id,column));
     const label=side+' · ниша '+(id+1);
     const maximum=Math.min(10,Math.floor((top-bottom-60)/(60+t)));
     const picker=ui.select(detail,'Полок'+label,Array.from({length:Math.max(part.rooms.length,maximum+1)},(_,i)=>[i,String(i)]),
       part.rooms.length-1,v=>on({id,column,count:Number(v)}));
     if(picker)picker.dataset.branchShelves=id+'-'+column;
     for(const [opening,r] of part.rooms.slice(0,-1).entries())
       number(detail,'Просвет '+(opening+1)+label+', мм',r.top-r.bottom,60,top-bottom,
          height=>on({id,column,opening,height}),true);
     if(part.rooms.length>1)detail.append(action('Выровнять проёмы'+side,()=>on({id,column,equal:true})));
     if(!zone.postStock&&!columnSlots(ui.fields,section,level,root).length&&part.rooms.some((_,i)=>!occupied(id,column,i)))
      detail.append(action('Шуфляды'+side+' от перегородки '+(id+1),()=>{
       ui.branchDrawerTarget={id,side:column};ui.interior='drawer';ui.render();
       ui.form.querySelector('[data-branch-drawers]')?.scrollIntoView?.({block:'nearest'});
      }));
     if(part.w>=200+(zone.postStock??18))insert(id,column,part.rooms,side,detail);
   }
   detail.append(action('Убрать вложенную перегородку '+(id+1),()=>on({id,remove:true})));
   sub.append(detail);
 }
 box.append(sub);
}
export function splitControls(ui,parent,section){
 const f=ui.fields,count=f.sectionShelves[section],level=Math.min(ui.nicheIndex??0,count),slot=nicheSlot(section,level);
 const box=element('fieldset');box.append(element('legend','Перегородка в выбранной нише'));parent.append(box);
 ui.select(box,'Ниша для перегородки',Array.from({length:count+1},(_,i)=>[i,'Ниша '+(i+1)+' снизу']),level,v=>{ui.nicheIndex=Number(v);ui.gapIndex=0;ui.render();});
 const zone=splitAt(f,section,level);
 if(!zone){
   if(f.drawerBanks?.[slot]?.layout){
     box.append(action('Разделить шуфляды на левый и правый блок',()=>change(ui,next=>{
       (next.nicheSplits??=[]).push({kind:'drawers',section,level,edge:'open'});
       const bank=next.drawerBanks[slot];next.drawerBanks[nicheSlot(section,level,1)]=structuredClone(bank);
       for(const b of [bank,next.drawerBanks[nicheSlot(section,level,1)]])b.faces.forEach(face=>delete face.width);
       next.drawerBanks=trimBanks(next.drawerBanks,next.sections);ui.column=0;
     })));
   }else{
     let end=level;
     ui.select(box,'Верх перегородки',Array.from({length:count-level+1},(_,j)=>[j+level,j+level===count?'До крыши':'До полки '+(j+level+1)]),end,v=>{end=Number(v);});
     box.append(action('Добавить перегородку для полок',()=>changePartition(ui,{section,level,through:end})));
   }
   return;
 }
 const stock=zone.postStock??18,w=sectionWidths(f)[section],left=zone.lockedRight!=null?w-stock-zone.lockedRight:zone.leftWidth??Math.ceil((w-stock)/2),right=w-left-stock;
 if(f.thickness===16&&(zone.postStock||canFollowBodyStock(f,zone)))
  ui.select(box,'Толщина перегородок ниши',[[16,'Как у корпуса · 16 мм'],[18,'Отдельная плита · 18 мм']],stock,value=>change(ui,next=>{
    const z=splitAt(next,section,level);
    if(Number(value)===16)z.postStock=16;else delete z.postStock;
  }));
 const total=zone.columns?.length??2,multi=total>2;
 ui.column=Math.min(ui.column??0,total-1);
 if(multi){
  try{
   const widths=columnWidths(zone,w),i=ui.column,other=i<total-1?i+1:i-1;
   box.append(element('output','Ширины слева направо · '+widths.join(' / ')+' мм'));
   number(box,'Ширина колонки '+(i+1)+', мм',widths[i],100,widths[i]+widths[other]-100,
     value=>change(ui,next=>setClearWidth(next,{section,level,column:i,opening:0},value)),true);
  }catch(error){box.append(element('p',error.message));}
  box.append(action('Распределить ширину колонок поровну',()=>change(ui,next=>{
   const z=splitAt(next,section,level);
   z.columnSizes=z.columns.map((_,i)=>z.columnLocks?.includes(i)?z.columnSizes[i]:null);
   columnWidths(z,w);
  })));
 }else{
 const locked=zone.lockedLeft||zone.lockedRight!=null;
 if(locked)box.append(action('Снять фиксацию ширины · '+(zone.lockedLeft?'слева '+left:'справа '+right)+' мм',()=>{
   delete zone.lockedLeft;delete zone.lockedRight;zone.leftWidth=left;ui.changed(true);
 }));
 else ui.select(box,'Ширина ниш',[['equal','Поровну'],['manual','Задать левую ширину']],zone.leftWidth==null?'equal':'manual',v=>{if(v==='equal')delete zone.leftWidth;else zone.leftWidth=left;ui.changed(true);});
 const widthNote=element('output','Справа '+right+' мм');
 if(!locked&&zone.leftWidth!=null)number(box,'Чистая ширина слева, мм',left,100,w-100-stock,v=>{zone.leftWidth=v;widthNote.textContent='Справа '+(w-stock-v)+' мм';ui.changed();});
 box.append(widthNote);
 }
 if(zone.kind==='drawers'){
   ui.select(box,'Передний торец общей стойки',[['open','Открыт · по 1,5 мм'],['overlay','Перекрыт фасадами · стык 3 мм']],zone.edge,v=>{zone.edge=v;ui.changed();});
   box.append(action('Настроить левый и правый блоки',()=>{ui.interior='drawer';ui.render();}));
 }else{
   const room=nicheOpenings(f,section)[level],floor=footHeight(f)+(f.elevation??0);
   const edges=element('details');edges.append(element('summary',multi?'Высоты и крепёж перегородок':'Границы и крепёж перегородки · '+(room.top-room.bottom)+' мм'));
   if(multi||zone.postRanges){
    edges.dataset.postRanges='';
    for(let i=0;i<total-1;i++){
     const r=zone.postRanges?.[i],bottom=room.bottom+(r?.bottom??0),top=r?.top!=null?room.bottom+r.top:room.top;
     const on=(end,mm)=>changePartition(ui,{section,level,end,mm,postIndex:i});
     edges.append(element('strong','Перегородка '+(i+1)));
     number(edges,'Высота перегородки '+(i+1)+', мм',top-bottom,100,room.top-bottom,
       v=>on('top',bottom+v),true);
     for(const [end,label,value] of [['bottom','Низ',bottom],['top','Верх',top]]){
       const input=number(edges,label+' перегородки '+(i+1)+' от пола, мм',floor+value,floor+room.bottom,floor+room.top,
        v=>on(end,v-floor),true);
       input.dataset.postBound=i+'-'+end;
     }
    }
    if(zone.postRanges){
     try{
      for(const b of postLayout(zone,room,f.thickness).bridges){
       const title='Полок '+(b.end==='top'?'над':'под')+' перегородкой '+(b.owner+1);
       const maximum=Math.min(10,Math.floor((b.to-b.from-60)/(60+f.thickness)));
       const field=ui.select(edges,title,Array.from({length:maximum+1},(_,i)=>[i,String(i)]),b.shelves.length,
         value=>changePartition(ui,{section,level,end:b.end,postIndex:b.owner,bridgeCount:Number(value)}));
       if(field)field.dataset.bridgeCount=b.owner+'-'+b.end;
       const request={section,level,end:b.end,postIndex:b.owner};
       const position=(b.end==='top'?'над':'под')+' перегородкой '+(b.owner+1);
       for(const [index] of b.shelves.entries()){
         const limit=b.gaps[index]+b.gaps[index+1]-60;
         const field=number(edges,'Просвет '+(index+1)+' '+position+', мм',b.gaps[index],60,limit,
           mm=>changePartition(ui,{...request,bridgeGap:index,mm}),true);
         field.dataset.bridgeHeight=[b.owner,b.end,index].join('-');
       }
       if(b.shelves.length){
         edges.append(element('small','Остаток над последней полкой · '+b.gaps.at(-1)+' мм.'));
         if(zone.postRanges[b.owner][b.side+'Gaps'])
          edges.append(action('Распределить полки поровну '+position,()=>changePartition(ui,{...request,equalBridge:true})));
       }
       const key=b.end+'Fixing';
       ui.select(edges,'Крепёж полки '+(b.end==='top'?'над':'под')+' перегородкой '+(b.owner+1),
         [['auto','По крепежу перегородки'],['cam_dowel','Эксцентрик + шкант'],['confirmat','Конфирмат'],['confirmat_dowel','Конфирмат + шкант']],
         zone.postRanges[b.owner][key]??'auto',value=>change(ui,next=>{
           const r=splitAt(next,section,level).postRanges[b.owner];
           if(value==='auto')delete r[key];else r[key]=value;
         }));
      }
     }catch(error){edges.append(element('p',error.message));}
     edges.append(action('Вернуть все перегородки на высоту ниши',()=>changePartition(ui,{section,level,resetHeights:true})));
    }
   }
   if(!zone.postRanges)for(const [end,label] of [['bottom','Низ'],['top','Верх']]){
     number(edges,label+(multi?' всех перегородок':' перегородки')+' от пола, мм',floor+room[end],floor,floor+f.height,
       v=>changePartition(ui,{section,level,end,mm:v-floor}),true);
   }
   const method=zone.fixing??f.assembly?.fixed??f.drawerFixing??'cam_dowel';
   for(let p=0;p<total-1;p++)ui.select(edges,multi?'Крепёж перегородки '+(p+1):'Крепёж этой перегородки',[['cam_dowel','Эксцентрик + шкант'],['confirmat','Конфирмат'],['confirmat_dowel','Конфирмат + шкант'],['cam','Эксцентрик']],
     zone.postFixings?.[p]??method,v=>change(ui,next=>{
       const z=splitAt(next,section,level);
       if(multi)(z.postFixings??=Array(total-1).fill(method))[p]=v;
       if(p===0)z.fixing=v;
     }));
   box.append(element('p',multi?'Синие точки меняют верх и низ каждой перегородки. Опорная полка дойдёт до ближайших стоек. Размеры можно ввести ниже.':'Тяните синие точки за верх или низ перегородки. В свободном проёме появится опорная полка.'),edges);
   sizes(box,'Колонка полок',total,ui.column??0,i=>{ui.column=i;ui.gapIndex=0;ui.render();});
   box.append(action('Разделить выбранную колонку ещё одной перегородкой',()=>changePartition(ui,{section,level,addColumn:ui.column})));
   const col=zone.columns[ui.column??0];
   if(!ui.isDresser&&!ui.isDesk&&f.bottomFit!=='none'){
    try{branchControls(ui,box,zone,room,w);}catch(error){box.append(element('small',error.message));}
   }
   const bank=f.drawerBanks?.[openingSlot(f,section,level,ui.column??0,ui.gapIndex??0)];
   if(bank?.columnOpening!=null)box.append(action('Настроить шуфляды в колонке',()=>{ui.interior='drawer';ui.render();}));
   ui.select(box,'Полок в выбранной колонке',Array.from({length:11},(_,i)=>[i,String(i)]),col.gaps.length-1,v=>{
     const n=Number(v);
     if(zone.branches?.some(b=>b.parent==null&&b.column===ui.column&&b.opening>=Math.min(n,col.gaps.length-1))){
       ui.render();ui.output.textContent='Последний проём удерживает вложенную перегородку.';return;
     }
     if(columnSlots(f,section,level,ui.column??0).some(i=>f.drawerBanks[i].columnOpening>=n)){
       ui.render();ui.output.textContent='Эта полка ограничивает шуфляды. Сначала уберите блок шуфляд.';return;
     }
     if(n<col.gaps.length-1&&[...(f.rods??[]),...(f.fittings??[])].some(r=>r.section===section&&r.level===level&&r.column===(ui.column??0)&&r.nested==null&&!r.bridge&&r.opening>=n)){
       ui.render();ui.output.textContent='Удаляемая полка ограничивает проём со штангой. Сначала уберите штангу.';return;
     }
     if(col.choices)col.choices=Array.from({length:n},(_,i)=>col.choices[i]??'board/95388');
     if(col.locks)col.locks=col.locks.filter(i=>i<n);
     col.gaps=[...Array.from({length:n},(_,i)=>i<col.gaps.length-1?col.gaps[i]:null),null];ui.changed(true);
   });
   gapEditor(ui,box,section,zone);
   if(multi){
     for(const i of [ui.column-1,ui.column])if(i>=0&&i<total-1)
       box.append(action('Убрать перегородку '+(i+1)+' и объединить колонки '+(i+1)+' и '+(i+2),()=>changePartition(ui,{section,level,removeColumn:i})));
   }else box.append(action('Убрать перегородку и продлить полки',()=>changePartition(ui,{section,level,remove:true})));
   return;
 }
 if(zone.emptySide){
  box.append(element('small','Чтобы убрать стойку, продлите шуфляду на всю ширину в настройках блока.'));
  return;
 }
 box.append(action('Убрать правый блок и перегородку',()=>change(ui,next=>{
   next.nicheSplits=next.nicheSplits.filter(z=>z.section!==section||z.level!==level);
   if(zone.kind==='drawers'){next.drawerBanks[nicheSlot(section,level,1)]=null;next.drawerBanks=trimBanks(next.drawerBanks,next.sections);}
   ui.column=0;
 })));
}
