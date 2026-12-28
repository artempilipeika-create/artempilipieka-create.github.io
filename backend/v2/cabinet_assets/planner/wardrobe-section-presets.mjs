import {imageFor,readySectionControls} from './wardrobe-ready-ui.mjs';
import {sectionContents} from './wardrobe-ready-layouts.mjs';
import {cellGeometry,insertShelves,keysAfterInsertion,setClearHeight} from './wardrobe-cells.mjs';
import {isFittedRod} from './wardrobe-fittings.mjs';
import {wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {captureSection,fillSection} from './wardrobe-library.mjs';
import {sectionWidths,columnWidths,writeColumnWidths} from './wardrobe-layout.mjs';
import {fitRodDepth,newRod,planRods,rodCatalogue,rodRoom,sameRodCell} from './wardrobe-rods.mjs';

const schemes=[
 {id:'long',name:'Длинная одежда',description:'Верхняя полка и штанга под ней'},
 {id:'shirts',name:'Рубашки в два яруса',description:'Две штанги на разной высоте'}
];

function rodsInCell(fields,cell){
 return [...(fields.rods??[]),...(fields.fittings??[]).filter(isFittedRod)].filter(r=>sameRodCell(r,cell));
}

// Stagger only the new holders when rails meet on opposite faces of a divider.
function addRod(fields,rod,room,placed){
 const result=fitRodDepth(fields,rod,room,placed);
 if(!result)throw Error('Держатели штанг пересекаются. Измените положение соседней штанги или выберите другую нишу.');
 fields.rods.push(result.rod);placed.push(result.fitted);
}

export function prepareSectionPreset(fields,cell,scheme,sourceKeys=null,replaceRods=false){
 if(!schemes.some(s=>s.id===scheme))throw Error('Выберите схему наполнения.');
 const draft=structuredClone(fields);
 rodRoom(draft,cell);
 const previous=draft.rods??[];
 if(!replaceRods&&rodsInCell(draft,cell).length)throw Error('В выбранной нише уже установлены штанги.');
 draft.rods=previous.filter(r=>!sameRodCell(r,cell));
 if(replaceRods&&draft.fittings){
   draft.fittings=draft.fittings.filter(r=>!isFittedRod(r)||!sameRodCell(r,cell));
   if(!draft.fittings.length)delete draft.fittings;
 }
 const rodCount=scheme==='shirts'?2:1;
 if(draft.rods.length+rodCount>128)throw Error('В шкафу может быть до 128 штанг.');
 let keys=sourceKeys;
 const geometry=cellGeometry(draft,cell);
 const hasShelfAbove=geometry.index<geometry.sizes.length-1||cell.level<draft.sectionShelves[cell.section];
 if(scheme==='long'&&!hasShelfAbove){
   insertShelves(draft,cell,1);
   const {sizes,index}=cellGeometry(draft,cell);
   const clear=sizes[index]+sizes[index+1];
   const upper=Math.max(60,Math.min(300,Math.round(clear*0.16)));
   setClearHeight(draft,cell,clear-upper);
   keys=keysAfterInsertion(keys,cell,1);
 }
 const room=rodRoom(draft,cell),top=newRod(cell,room);
 const placed=planRods(draft);
 addRod(draft,top,room,placed);
 if(scheme==='shirts'){
   const below=room.high-room.low-top.offset;
   const lower={...newRod(cell,room),anchor:'bottom',offset:Math.round(below/2)};
   const [minY,maxY]=rodCatalogue[top.article].bounds;
   if(below-lower.offset<maxY-minY)throw Error('В этой нише недостаточно высоты для двух ярусов штанг.');
   addRod(draft,lower,room,placed);
 }
 wardrobeSpec(draft);
 return {fields:draft,keys,rodId:top.id};
}

const el=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text??''});
const button=(label,run)=>Object.assign(el('button',label),{type:'button',onclick:run});

function diagram(scheme){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 svg.setAttribute('viewBox','0 0 60 76');svg.setAttribute('aria-hidden','true');
 function path(d,style){
   const p=document.createElementNS(ns,'path');p.setAttribute('d',d);p.setAttribute('class',style);svg.append(p);
 }
 path('M8 3h44v70H8z','preset-case');
 if(scheme==='long')path('M9 17h42','preset-shelf');
 for(const y of scheme==='long'?[24]:[11,43]){
   path('M12 '+y+'h36','preset-rail');
   for(const x of [22,38]){
     path('M'+x+' '+y+'v4l-6 4 -2 5 3 1 2-3 v'+(scheme==='long'?24:12)+' h6 v-'+(scheme==='long'?24:12)+' l2 3 3-1 -2-5 -6-4','preset-garment');
   }
 }
 return svg;
}

export function duplicateSection(fields,source,target,mirror=false,keys=null){
 if(source===target)throw Error('Выберите другую секцию.');
 const spec=wardrobeSpec(fields),s=captureSection(spec,source);
 if(mirror){
  if(s.banks.length||s.fittings.length||Object.keys(s.lighting).length||Object.keys(s.machining).length||Object.keys(s.cutouts).length||Object.keys(s.partFits??{}).length)
   throw Error('Для секций с шуфлядами, механизмами, обработкой или подсветкой используйте обычную копию.');
  for(const z of s.splits){
   if(!z.columns)throw Error('Для этой ниши используйте обычную копию.');
   const widths=columnWidths(z,sectionWidths(spec)[target]),last=widths.length-1;
   const locks=(z.columnLocks??[]).map(c=>last-c);
   z.columns.reverse();z.postFixings?.reverse();
   for(const r of s.rods)if(r.level===z.level&&r.column!=null)r.column=last-r.column;
   if(z.lockedLeft)locks.push(1);
   if(z.lockedRight!=null)locks.push(0);
   writeColumnWidths(z,widths.reverse(),locks);
  }
 }
 return fillSection(fields,target,s,keys);
}
export function sectionPresetControls(ui,parent,cell){
 const wrap=el('div');wrap.className='section-presets';
 const panel=el('div');panel.id='wardrobe-section-presets';panel.hidden=true;
 const trigger=button('Заполнить секцию',()=>{
   panel.hidden=!panel.hidden;trigger.setAttribute('aria-expanded',String(!panel.hidden));
 });
 trigger.setAttribute('aria-controls',panel.id);trigger.setAttribute('aria-expanded','false');
 const summary=sectionContents(ui.fields,cell.section),section=cell.section+1;
 if(summary){
   const place='ниша '+(cell.level+1)+(cell.column==null?'':(cell.column?' справа':' слева')+', проём '+(cell.opening+1));
   panel.append(el('p','В секции '+section+' '+summary+'. Для схемы выбрана '+place+'.'));
 }
 const cards=el('div');cards.className='section-preset-cards';
 const feedback=el('div');feedback.setAttribute('role','status');
 if(summary&&ui.fields.sections>1&&!ui.fields.coupeMS161){
  const copy=el('details'),target=el('select');
  target.setAttribute('aria-label','Куда перенести копию');
  for(let i=0;i<ui.fields.sections;i++)if(i!==cell.section)target.append(new Option('Секция '+(i+1),String(i)));
  const ask=mirror=>{
   const i=Number(target.value);
   const apply=()=>{
    try{
     const result=duplicateSection(ui.fields,cell.section,i,mirror,ui.sourceKeys);
     ui.fields=result.fields;ui.sourceKeys=result.keys;ui.activeSection=i;
     ui.nicheIndex=ui.column=ui.gapIndex=0;ui.interior='cell';ui.shelfScopes={};ui.shelfDrafts={};
     ui.changed(true);ui.output.textContent=['Скопировано в секцию '+(i+1)+'.',...result.notes].join(' ');
    }catch(error){feedback.textContent=error.message;}
   };
   if(!sectionContents(ui.fields,i)){apply();return;}
   feedback.replaceChildren(button('Заменить наполнение секции '+(i+1),apply),button('Отмена',()=>feedback.replaceChildren()));
  };
  target.onchange=()=>feedback.replaceChildren();
  copy.append(el('summary','Скопировать наполнение'),target,button('Копировать',()=>ask(false)),button('Зеркально',()=>ask(true)));
  panel.append(copy);
 }
 function apply(scheme,replace=false){
   try{
     const result=prepareSectionPreset(ui.fields,cell,scheme.id,ui.sourceKeys,replace);
     ui.fields=result.fields;ui.sourceKeys=result.keys;ui.rodId=result.rodId;ui.rodDraft=null;
     delete ui.shelfScopes[cell.section];delete ui.shelfDrafts[cell.section];
     ui.interior='rod';ui.rodFamily='classic';ui.changed(true);
     ui.output.textContent='Схема «'+scheme.name+'» применена к секции '+section+'.';
     ui.form.querySelector('.section-presets > button')?.focus({preventScroll:true});
   }catch(error){feedback.textContent=error.message;}
 }
 for(const scheme of schemes){
   const select=button('',()=>{
     const rods=rodsInCell(ui.fields,cell);
     if(!rods.length){apply(scheme);return;}
     const confirm=button('Заменить штанги в этой нише',()=>apply(scheme,true));
     feedback.replaceChildren(el('p','Установлено штанг в выбранной нише — '+rods.length+'. Заменить их по схеме «'+scheme.name+'»?'),
       confirm,button('Оставить',()=>{feedback.replaceChildren();select.focus();}));
     confirm.focus();
   });
   const picture=el('span');picture.className='ready-card-art';
   const image=imageFor(scheme.id==='shirts'?'niche-shirts':scheme.id);
   image.onerror=()=>picture.replaceChildren(diagram(scheme.id));picture.append(image);
   const description=el('small',scheme.description);description.id=panel.id+'-'+scheme.id+'-description';
   select.setAttribute('aria-label',scheme.name);select.setAttribute('aria-describedby',description.id);
   select.append(picture,el('strong',scheme.name),description);cards.append(select);
 }
 const drawers=button('Шуфляды в выбранную нишу',()=>{ui.interior='drawer';ui.render();ui.form.querySelector('[data-add-bank], [data-niche-count]')?.focus({preventScroll:true});});
 panel.append(cards,drawers,feedback);readySectionControls(ui,panel,cell.section);wrap.append(trigger,panel);parent.append(wrap);
}
