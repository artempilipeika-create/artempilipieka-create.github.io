import {footHeight} from './plinth-options.mjs';
import {nicheOpenings} from './wardrobe-niches.mjs';
import {nicheSlot} from './wardrobe-layout.mjs';
import {heightLimits,setClearHeight} from './wardrobe-cells.mjs';
import {doorShelfOptions} from './wardrobe-door-layout.mjs';
import {wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {buildCarcass} from './carcass-model.mjs';

// Keep the reference shelf still. Change only the two clear openings next to
// each moving board, respecting height locks and fitted drawer banks.
export function alignmentChoices(fields){
 if(fields.sections<2||fields.sectionShelves.some(n=>!n))return [];
 const rows=fields.sectionShelves.map((_,section)=>nicheOpenings(fields,section).slice(0,-1).flatMap(({top},level)=>{
  const shelf=fields.shelfChoices?.[section]?.[level]??'board/95388';
  return shelf.startsWith('board/')?[{section,level,top}]:[];
 }));
 const results=[];
 for(const y of new Set(rows.flat().map(s=>s.top))){
  const moves=[];
  const possible=rows.every(boards=>{
   if(boards.some(b=>b.top===y))return true;
   for(const b of [...boards].sort((a,b)=>Math.abs(a.top-y)-Math.abs(b.top-y))){
    if(fields.drawerBanks?.[nicheSlot(b.section,b.level)])continue;
    const {reason,min,max,sizes,index}=heightLimits(fields,b);
    const value=sizes[index]+y-b.top;
    if(reason||!Number.isInteger(value)||value<min||value>max)continue;
    moves.push({...b,value,delta:y-b.top});return true;
   }
   return false;
  });
  if(possible&&moves.length)results.push({y,moves,distance:moves.reduce((sum,m)=>sum+Math.abs(m.delta),0)});
 }
 return results.sort((a,b)=>a.distance-b.distance||a.y-b.y);
}

export function alignedShelves(fields,proposal){
 const f=structuredClone(fields);
 for(const m of proposal.moves)setClearHeight(f,m,m.value);
 const anchor=doorShelfOptions(f,'all').find(o=>o.y===proposal.y)?.matches[0];
 if(!anchor)throw Error('Не удалось совместить полки. Проверьте зафиксированные размеры.');
 const {section,shelf}=anchor;
 if(f.front?.division&&f.front.division.axisMm==null)Object.assign(f.front.division,{section,shelf});
 return {fields:f,section,shelf};
}

export function validateAlignment(f){
 const spec=wardrobeSpec(f),built=buildCarcass(spec);
 const issue=built.drawerIssues[0]||built.rodIssues[0];
 if(issue)throw Error(issue);
 return f;
}

export function alignmentControls(parent,f,accept){
 if(f.sections<2||f.front?.division?.scope&&f.front.division.scope!=='all')return;
 const box=document.createElement('details'),head=document.createElement('summary');
 box.className='wardrobe-align-shelves';head.textContent='Выровнять полки для стыка фасадов';box.append(head);
 let options;
 try{
  options=alignmentChoices(f);
  box.open=!doorShelfOptions(f,'all').length;
 }catch{return;}
 if(!options.length&&!box.open)return;
 parent.append(box);
 const note=document.createElement('p');box.append(note);
 if(!options.length){
  note.textContent='Нужна полка ЛДСП в каждой секции. Проверьте фиксацию размеров, стеклянные полки и соседние шуфляды.';
  return;
 }
 const list=document.createElement('select'),apply=document.createElement('button'),status=document.createElement('small');
 list.setAttribute('aria-label','Высота стыка от пола');apply.type='button';apply.textContent='Выровнять полки';
 const base=(f.elevation??0)+footHeight(f);
 options.forEach(({y},i)=>list.append(new Option('Низ полки · '+(base+y)+' мм от пола',i)));
 const show=()=>{
  status.textContent='';
  note.textContent=options[list.value].moves.map(m=>'Секция '+(m.section+1)+' · полка '+(m.level+1)+' '+(m.delta>0?'вверх':'вниз')+' на '+Math.abs(m.delta)+' мм').join('. ')+'.';
 };
 apply.onclick=()=>{
  try{accept(alignedShelves(f,options[list.value]));}catch(e){status.textContent=e.message;}
 };
 list.onchange=show;box.append(list,apply,status);show();
}
