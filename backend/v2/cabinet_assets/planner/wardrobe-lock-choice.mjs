// Every suggestion is an independent, complete draft. The editor keeps its
// last accepted geometry until the user picks a checked solution.
import {cellGeometry,writeHeights,insertShelves,minimumClearWidth} from './wardrobe-cells.mjs';
import {writeColumnWidths,sectionWidths,nicheSlot} from './wardrobe-layout.mjs';
import {wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {buildCarcass} from './carcass-model.mjs';
import {verifyOpening} from './cabinet-openings.mjs';
import {refitFrontWidths} from './wardrobe-row-fronts.mjs';
import {prepareHeightFields,updateBodySize} from './wardrobe-trim-layout.mjs';

const mm=n=>n.toLocaleString('ru-RU',{useGrouping:false,maximumFractionDigits:3})+' мм';
const place=(s,l,c)=>'Секция '+(s+1)+(l==null?'':' · ниша '+(l+1))+(c==null?'':' · колонка '+(c+1));
const validate=f=>{
 const s=wardrobeSpec(f),built=buildCarcass(s,{idPrefix:'lock-check'});
 verifyOpening(built);
 for(const key of ['lighting','machining','cutouts','partFits'])for(const [id,value] of Object.entries(f[key]??{}))
  if(value&&(!Array.isArray(value)||value.length)&&!s[key]?.[id])
   throw Error('Размер несовместим с настройкой детали «'+id+'».');
 for(const [key,setting] of Object.entries(f.front?.hinges??{}))for(const [index,n] of (setting.lockedAxes??[]).entries())
  if(n!=null&&!built.hingeLocations?.some(h=>h.key===key&&h.index===index&&Math.abs(h.fromBottom-n)<.001))
   throw Error('Проверьте зафиксированные оси петель.');
 return built;
};
const simple=f=>!f.kitchenModel&&!f.desk&&!f.dresser;
const pair=(n,i)=>[i,i===n-1?i-1:i+1];
function widthLocks(f,g){
 if(!g.local)return (f.widthLocks??[]).flatMap((n,i)=>n==null?[]:[i]);
 return g.zone.columnLocks??(g.zone.lockedLeft?[0]:g.zone.lockedRight!=null?[1]:[]);
}
// A direct drag can update the value of a lock and leave the lock in place.
// Never drop an unrelated lock to force a divider to a particular position.
export function cellLockChoices(fields,cell,width,value,adjustment=0){
 if(!simple(fields)||!Number.isInteger(value))return [];
 const source=cellGeometry(fields,cell),i=width?source.widthIndex:source.index;
 const sizes=width?source.widths:source.sizes;
 if(sizes.length<2||!Number.isInteger(i)||value===sizes[i])return [];
 const [first,other]=pair(sizes.length,i);
 const locks=width?widthLocks(fields,source):source.locks;
 const touched=locks.filter(index=>index===first||index===other);
 const cabinet=width&&!source.local;
 if(!touched.length&&!(cabinet&&locks.length))return [];
 const changes=[],next=sizes.slice();
 next[other]-=value-next[i];next[i]=value;
 const min=width?minimumClearWidth(fields,source.local):60;
 if(value<min||next[other]<min||cabinet&&fields.front?.widthMode&&fields.dividerPositions)return [];
 if(!width&&!source.column){
  const legacy=fields.drawerBanks?.[nicheSlot(cell.section,0)];
  if(legacy&&!legacy.layout||fields.drawerBanks?.[nicheSlot(cell.section,other)])return [];
 }
 for(const retain of [true,false]){
  if(!retain&&!touched.length)continue;
  const f=structuredClone(fields),g=cellGeometry(f,cell);
  const fixed=retain?[...locks]:locks.filter(k=>!touched.includes(k));
  let added=false;
  try{
   if(cabinet){
    if(fixed.length){
     // The existing cabinet solver shares the remainder among unlocked
     // sections. If the requested width was free, offer a new explicit lock.
     if(retain&&!fixed.includes(i)){fixed.push(i);added=true;}
     f.widthLocks=next.map((n,j)=>fixed.includes(j)?n:null);
     const spans=sectionWidths(f);
     if(spans.some((n,k)=>n!==next[k]))continue;
    }else delete f.widthLocks;
    let x=0;f.dividerPositions=next.slice(0,-1).map(w=>{x+=w+f.thickness;return x-f.thickness;});
   }else if(width)writeColumnWidths(g.zone,next,fixed);
   else{
    if(g.column)g.column.locks=fixed;else f.gapLocks[cell.section]=fixed;
    writeHeights(f,cell.section,g.column,next,fixed);
   }
   const built=validate(f),data=cellGeometry(f,cell,built.installedLevels);
   const actual=width?data.widths:data.sizes;
   if(Math.abs(actual[i]-value-adjustment)>.001)continue;
   const note=touched.map(k=>(width?(cabinet?'Секция ':'Колонка '):'Проём ')+(k+1)+' · '+mm(sizes[k])+' → '+mm(next[k]));
   if(added)note.push('Закрепить ширину секции '+(i+1)+' · '+mm(value));
   changes.push({fields:f,note:note.join('. '),label:retain?(added?'Применить с фиксацией':'Обновить размеры и сохранить замки'):'Снять только затронутые замки'});
  }catch{/* An invalid alternative must never appear as an available action. */}
 }
 return changes;
}

// A new shelf replaces one opening with two or more. Pinning the resulting
// gaps keeps the outside boundaries in place on subsequent height changes.
export function shelfInsertionChoices(source,cell,count){
 if(!simple(source)||!Number.isInteger(count)||count<1||count>10)return [];
 const {index,locks,sizes,column}=cellGeometry(source,cell);
 if(!locks.includes(index))return [];
 const choices=[];
 for(const retain of [true,false]){
  try{
   const fields=structuredClone(source),before=cellGeometry(fields,cell);
   const unlocked=locks.filter(i=>i!==index);
   if(column)before.column.locks=unlocked;else fields.gapLocks[cell.section]=unlocked;
   insertShelves(fields,cell,count);
   const g=cellGeometry(fields,cell);
   const gaps=g.sizes.slice(index,index+count+1);
   if(gaps.reduce((sum,n)=>sum+n,0)+count*fields.thickness!==sizes[index])continue;
   if(retain){
    const adjusted=[...g.locks,...gaps.map((_,i)=>index+i)].sort((a,b)=>a-b);
    if(column)g.column.locks=adjusted;else fields.gapLocks[cell.section]=adjusted;
    writeHeights(fields,cell.section,g.column,g.sizes,adjusted);
   }
   const built=validate(fields),shown=cellGeometry(fields,cell,built.installedLevels).sizes;
   if(shown.some((n,i)=>n!==g.sizes[i]))continue;
   choices.push({fields,label:retain?'Зафиксировать новые проёмы':'Оставить новые проёмы свободными',
    note:'Высота '+mm(sizes[index])+'. Новые проёмы снизу вверх · '+gaps.map(mm).join(', ')+'.'});
  }catch{/* No safe way to divide this opening. */}
 }
 return choices;
}

export function lockedUpperChoices(source,height){
 const current=source.surround?.upper;
 if(current?.heightLock!=='upper'||!simple(source)||!Number.isInteger(height)||height===current.height||height<150||height>1500)return [];
 const choices=[];
 for(const retain of [true,false]){
  try{
   const fields=structuredClone(source);
   if(fields.overallHeight==null)prepareHeightFields(fields);
   const upper=fields.surround.upper;
   upper.height=height;
   if(!retain)delete upper.heightLock;
   updateBodySize(fields);refitFrontWidths(fields);validate(fields);
   choices.push({fields,label:retain?'Зафиксировать новую высоту':'Применить и снять замок антресоли',
    note:'Антресоль '+mm(current.height)+' → '+mm(height)+'. Корпус '+mm(source.height)+' → '+mm(fields.height)+'.'});
  }catch{/* Keep the original joint when either compartment no longer fits. */}
 }
 return choices;
}

function cabinetLocks(fields,width,body){
 const list=[];
 const add=(name,change)=>list.push({name,change});
 if(width){
  (fields.widthLocks??[]).forEach((value,i)=>{
   if(value!=null)add('Ширина секции '+(i+1)+' · '+mm(value),f=>{
    f.widthLocks[i]=null;
    if(f.widthLocks.every(n=>n==null)){delete f.widthLocks;delete f.dividerPositions;}
   });
  });
 }else{
  if(body&&fields.surround?.upper?.heightLock==='body')add('Высота основного корпуса · '+mm(fields.height),f=>delete f.surround.upper.heightLock);
  for(const [s,locks] of (fields.gapLocks??[]).entries())for(const k of locks??[]){
   const last=k===fields.sectionShelves[s],n=last?fields.topGaps?.[s]:fields.shelfLevels?.[s]?.[k]?.mm;
   if(n==null||!last&&fields.shelfLevels[s][k].mode!=='gap')continue;
   add(place(s,k)+' · высота '+mm(n),f=>{
    f.gapLocks[s]=f.gapLocks[s].filter(i=>i!==k);
    if(last)f.topGaps[s]=null;else f.shelfLevels[s][k]=null;
   });
  }
 }
 for(const [i,z] of (fields.nicheSplits??[]).entries()){
  if(width){
   if(z.lockedLeft&&z.leftWidth!=null||z.lockedRight!=null)add(place(z.section,z.level)+' · ширина '+(z.lockedLeft?'слева ':'справа ')+mm(z.lockedRight??z.leftWidth),f=>{
    const row=f.nicheSplits[i];delete row.lockedLeft;delete row.lockedRight;delete row.leftWidth;
   });
   for(const c of z.columnLocks??[])if(z.columnSizes?.[c]!=null)
    add(place(z.section,z.level,c)+' · ширина '+mm(z.columnSizes[c]),f=>{
     const row=f.nicheSplits[i];row.columnSizes[c]=null;
     row.columnLocks=row.columnLocks.filter(j=>j!==c);if(!row.columnLocks.length)delete row.columnLocks;
    });
  }else for(const [c,col] of (z.columns??[]).entries())for(const j of col.locks??[])if(col.gaps?.[j]!=null)
    add(place(z.section,z.level,c)+' · проём '+(j+1)+' · высота '+mm(col.gaps[j]),f=>{
     const target=f.nicheSplits[i].columns[c];target.gaps[j]=null;
     target.locks=target.locks.filter(k=>k!==j);if(!target.locks.length)delete target.locks;
    });
 }
 for(const [key,setting] of Object.entries(fields.front?.hinges??{}))for(const [i,n] of (setting.lockedAxes??[]).entries()){
  if(n==null)continue;
  const door=(key.includes('upper')?'верхняя ':key.includes('lower')?'нижняя ':'')+(key.endsWith('left')?'левая':key.endsWith('right')?'правая':'№ '+(Object.keys(fields.front.hinges).indexOf(key)+1));
  add('Дверь '+door+' · петля '+(i+1)+' · снизу '+mm(n),f=>{
   const assignment=f.front.hinges[key],a=assignment.lockedAxes;
   a[i]=null;while(a.length&&a.at(-1)==null)a.pop();if(!a.length)delete assignment.lockedAxes;
  });
 }
 return list;
}
export function lockAlternatives(source,propose,{width=false,body=false,check}={}){
 if(!simple(source))return [];
 const locks=cabinetLocks(source,width,body);
 if(!locks.length)return [];
 const attempt=remove=>{
  try{
   const draft=structuredClone(source);
   for(const lock of remove)lock.change(draft);
   const f=propose(draft)??draft,built=validate(f);check?.(f,built);
   return f;
  }catch{return null;}
 };
 if(attempt([]))return [];
 const choices=[],offer=(fields,changes)=>{
  choices.push({fields,note:changes.map(c=>c.name).join('. '),label:changes.length>1?'Снять перечисленные замки и применить':'Снять этот замок и применить'});
 };
 // Try the least disruptive options first. Avoid a combinatorial search
 // when many hinges and every opening of a large cabinet were pinned.
 for(const lock of locks.slice(0,16)){
  const fields=attempt([lock]);
  if(fields)offer(fields,[lock]);
  if(choices.length===3)return choices;
 }
 if(choices.length||locks.length<2||locks.length>32)return choices;
 let affected=locks,fields=attempt(affected);
 if(!fields)return [];
 for(const lock of locks){
  const reduced=affected.filter(item=>item!==lock),candidate=attempt(reduced);
  if(candidate){fields=candidate;affected=reduced;}
 }
 if(affected.length)offer(fields,affected);
 return choices;
}

export function showLockChoice(ui,title,choices,{host=ui.drawing?.parentElement,commit,cancel}={}){
 if(!host||!choices.length)return false;
 const source=ui.fields,stamp=JSON.stringify(source),box=document.createElement('div');
 host.querySelector('[data-lock-choice]')?.remove();
 box.className='partition-choice';box.dataset.lockChoice='';box.setAttribute('role','group');box.setAttribute('aria-label','Конфликт зафиксированных размеров');
 const text=(tag,label)=>Object.assign(document.createElement(tag),{textContent:label});
 const run=fn=>{
   if(ui.busy)return;
   if(!box.isConnected||source!==ui.fields||stamp!==JSON.stringify(ui.fields)){
    box.remove();ui.output.textContent='Анкета изменилась. Проверьте размер повторно.';return;
   }
   try{fn();box.remove();}catch(e){ui.output.textContent=e.message;}
 };
 const button=(label,fn)=>Object.assign(text('button',label),{type:'button',onclick:()=>run(fn)});
 box.append(text('p',title+'. Размеры и замки пока сохранены.'));
 const back=button('Оставить как было',()=>{cancel?.();ui.output.textContent='Размеры и замки сохранены.';});box.append(back);
 for(const choice of choices){
  const action=button(choice.label,()=>{
   ui.acceptingLockChoice=true;
   try{
    if(commit)commit(choice.fields);
    else{ui.fields=choice.fields;ui.changed(true);}
   }finally{delete ui.acceptingLockChoice;}
  });
  action.setAttribute('aria-label',choice.label+' · '+choice.note);
  box.append(text('p',choice.note),action);
 }
 box.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();back.click();}};
 host.append(box);back.focus({preventScroll:true});box.scrollIntoView?.({block:'nearest'});
 return true;
}
export function wireBodyLockChoice(ui,input,key){
 const width=key==='overallWidth';
 if(!width&&key!=='overallHeight'||!simple(ui.fields)||!cabinetLocks(ui.fields,width,false).length)return;
 let state;
 const capture=()=>{
  if(state)return;
  state={anchor:ui.rememberLayout(),undo:[...ui.layoutUndo??[]],redo:[...ui.layoutRedo??[]]};
 };
 input.addEventListener('input',capture,true);
 input.addEventListener('change',()=>{
  const saved=state;state=null;
  if(!saved||!input.isConnected||!input.validity.valid||ui.busy)return;
  const value=input.valueAsNumber,old=saved.anchor.fields;
  if(value===old[key]||value!==ui.fields[key])return;
  const propose=f=>{
   if(!width&&f.surround?.upper?.heightLock==='body')f.surround.upper.height+=value-f.overallHeight;
   f[key]=value;updateBodySize(f);refitFrontWidths(f);return f;
  };
  const max=ui.app?.adapter?.room?.height;
  const choices=lockAlternatives(old,propose,{width,check(f){
   if(max&&f.overallHeight>max)throw Error('Шкаф выше помещения.');
  }});
  if(!choices.length)return;
  ui.layoutUndo=saved.undo;ui.layoutRedo=saved.redo;ui.restoreLayout(saved.anchor);
  const host=ui.form;
  showLockChoice(ui,(width?'Общая ширина ':'Общая высота ')+mm(value)+' несовместима с фиксацией',choices,{host});
 });
}
