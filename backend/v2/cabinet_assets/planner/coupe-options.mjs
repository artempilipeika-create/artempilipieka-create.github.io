import {wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {buildCarcass} from './carcass-model.mjs';
import {nicheSlot,levelOf,sectionOf,isRightBank,sectionWidths} from './wardrobe-layout.mjs';
import {tracks,msCabinetPlan} from './modus-ms161.mjs';
import {accessWindows,bestAccess,coupeReport,safeGap,mmLabel} from './coupe-access.mjs';

export function sectionAccess(spec){
 const plan=msCabinetPlan(spec),windows=accessWindows(plan,spec.coupeMS161.travel);
 let x=0;
 return sectionWidths(spec).map(w=>{
   const fit=bestAccess(plan,windows,x+1.5,x+w-1.5);
   x+=w+spec.thickness;
   return fit;
 });
}

const moveSlot=(slot,exchange)=>nicheSlot(exchange(sectionOf(slot)),levelOf(slot),Number(isRightBank(slot)));
function swapContents(f,exchange){
 for(const key of ['sectionShelves','shelfChoices','shelfLevels','topGaps','gapLocks']){
   if(f[key])f[key]=Array.from({length:f.sections},(_,i)=>f[key][exchange(i)]??(key==='topGaps'?null:[]));
 }
 for(const key of ['rods','fittings','nicheSplits'])for(const x of f[key]??[])x.section=exchange(x.section);
 if(f.drawerBanks){
   const banks=[];
   f.drawerBanks.forEach((b,i)=>{if(b)banks[moveSlot(i,exchange)]=b;});
   f.drawerBanks=Array.from(banks,b=>b??null);
 }
}
export function setPads(fields,slot,left,right){
 const f=structuredClone(fields),bank=f.drawerBanks[slot];
 for(const [key,n] of [['coupeLeft',left],['coupeRight',right]]){
   if(n)bank[key]=n;else delete bank[key];
 }
 return f;
}
export function evaluateLayout(fields){
 const spec=wardrobeSpec(fields),built=buildCarcass(spec,{idPrefix:'check',bodyMaterialId:'check'});
 const issue=built.drawerIssues?.[0]||built.rodIssues?.[0];
 if(issue)throw Error(issue);
 return {built,rows:coupeReport(built.spec,built.items,built.fittings)};
}
const padLabel=n=>n===50?'50 мм в торец':n===18?'18 мм плашмя':'без проставки';
export const padTitle=(a,b)=>a===b?'С обеих сторон · '+padLabel(a):
 [a?'Слева '+padLabel(a):'',b?'Справа '+padLabel(b):''].filter(Boolean).join(' · ');
export function suggestions(fields,row,rows){
 if(row.status==='ok')return [];
 const result=[],s=row.section,slot=row.slot;
 const bank=fields.drawerBanks?.[slot];
 const canSwap=!['machining','lighting','edging'].some(k=>Object.keys(fields[k]??{}).length);
 const test=(f,title,kind,exchange=i=>i)=>{
   try{
     const {built,rows:next}=evaluateLayout(f);
     // A fix must clear this entire bank and preserve access everywhere else.
     let best=Infinity,after;
     for(const old of rows){
       const key=old.slot==null?old.key:moveSlot(old.slot,exchange)+'-'+old.index;
       const updated=next.find(item=>item.key===key);
       if(!updated)return false;
       if(old.key===row.key)after=updated;
       if(old.key===row.key||slot!=null&&slot===old.slot){
         if(updated.status!=='ok')return false;
         best=Math.min(best,updated.gap);
       }else if(updated.gap+.00001<Math.min(safeGap,old.gap))return false;
     }
     if(!after||next.length!==rows.length)return false;
     const b=built.drawerBanks?.[after.slot];
     const face=b?.faces[after.index];
     const details=face?(face.metal?' · проём '+mmLabel(b.mountWidth):' · фасад '+mmLabel(face.width))+
       ' · направляющая '+mmLabel(face.metal?.kit.length??b.rail.length):'';
     result.push({fields:f,title,kind,after,info:'Запас '+mmLabel(best)+details});
     return true;
   }catch{return false;} // A candidate can be invalid for locked shelves, inserts or a specific rail.
 };
 if(bank?.kind==='internal'){
   const combos=[];
   for(const a of [0,18,50])for(const b of [0,18,50]){
     const left=bank.coupeLeft??0,right=bank.coupeRight??0;
     if(a<left||b<right||a===left&&b===right||a>left&&row.a>=safeGap||b>right&&row.b>=safeGap)continue;
     combos.push([a,b]);
   }
   for(const [a,b] of combos.sort(([a,b],[c,d])=>a+b-c-d)){
     if(a!==b&&row.a<safeGap&&row.b<safeGap&&Math.abs(row.a-row.b)<.01)continue;
     test(setPads(fields,slot,a,b),padTitle(a,b),'pads');
   }
 }
 const l=Math.max(0,Math.ceil(safeGap-row.a-.00001)),r=Math.max(0,Math.ceil(safeGap-row.b-.00001));
 if((l||r)&&Math.max(l,r)<=50&&(!l||s>0)&&(!r||s<fields.sections-1)){
   const f=structuredClone(fields),widths=sectionWidths(f);
   let pos=0;
   f.dividerPositions=widths.slice(0,-1).map(w=>{pos+=w+f.thickness;return pos-f.thickness;});
   if(l)f.dividerPositions[s-1]+=l;
   if(r)f.dividerPositions[s]-=r;
   test(f,'Сдвинуть перегородки · секции '+sectionWidths(f).join(' / ')+' мм','dividers');
 }
 if(canSwap)for(let i=0;i<fields.sections;i++)if(i!==s){
   const f=structuredClone(fields),exchange=j=>j===s?i:j===i?s:j;
   swapContents(f,exchange);
   const title='Поменять наполнение секций '+(s+1)+' и '+(i+1);
   if(test(f,title,'swap',exchange))continue;
   // Adjacent hanging sections can now share both mounting holes.
   for(const rod of f.rods??[])if(rod.section===s&&rod.anchor==='top'){
     rod.offset+=16;
     if(test(f,title+' · опустить штангу в секции '+(s+1)+' на 16 мм','swap',exchange))break;
     rod.offset-=16;
   }
 }
 // Preserve existing leaves, finishes and hardware. Never reset a measured stop.
 if(!fields.coupeMS161.travel?.some(pair=>pair.some(x=>x!=null))){
   for(let n=fields.coupeMS161.leaves.length;n<=5;n++){
     for(const pattern of tracks[n]){
       if(pattern===fields.coupeMS161.pattern)continue;
       const f=structuredClone(fields),kit=f.coupeMS161;
       kit.pattern=pattern;
       while(kit.leaves.length<n)kit.leaves.push(structuredClone(kit.leaves.at(-1)));
       if(kit.travel)delete kit.travel;
       if(test(f,'Дверей '+n+' · дорожки '+[...pattern].map(v=>Number(v)+1).join('–'),'doors'))break;
     }
   }
 }
 return result;
}
