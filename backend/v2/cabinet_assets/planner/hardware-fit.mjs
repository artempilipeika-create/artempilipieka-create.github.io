import {buildCarcass} from './carcass-model.mjs';
import {wardrobeSpec} from './wardrobe-questionnaire.mjs';

export function checkHinge(ui,key,setting){
 if(ui.probeHinge)return requireFit(ui.probeHinge(key,setting));
 if(!ui.fields?.sectionShelves||ui.isDesk)return;
 const draft=structuredClone(ui.fields);
 (draft.front.hinges??={})[key]=setting;
 return requireFit(buildCarcass(wardrobeSpec(draft),{idPrefix:'hinge-fit'}));
}
// Run the production calculation for this bank, with spacers, inset doors,
// rear clearances and any push synchronizer included in the opening.
export function railSetting(bank,family,opening='soft'){
 const next={...bank,railFamily:family};
 if(family==='concealed'){
  next.opening=opening;
  next.faceFixing??='cam';
 }else{delete next.opening;delete next.faceFixing;}
 return next;
}
export function checkRail(fields,slot,family,opening){
 if(!Number.isFinite(fields.width)||!Number.isFinite(fields.depth))return;
 const draft=structuredClone(fields);
 draft.drawerBanks[slot]=railSetting(draft.drawerBanks[slot],family,opening);
 return requireFit(buildCarcass(wardrobeSpec(draft),{idPrefix:'rail-fit'})).drawerBanks[slot];
}
// Probe a proposed fitting on a disposable draft. An invalid existing choice
// stays in the project until the operator explicitly changes it.
export function fitIssue(probe){
 try{probe();return '';}catch(error){return error.message||'Проверьте размеры и крепление.';}
}
export function fitNotice(parent,text){
 const note=document.createElement('p');
 note.setAttribute('role','status');note.setAttribute('data-fit-notice','');
 note.className='wardrobe-height-result';note.setAttribute('data-warning','true');
 note.textContent=text;parent.append(note);return note;
}
export function availableRows(rows,current,probe,parent){
 const good=[];
 for(const row of rows){
  const issue=fitIssue(()=>probe(row[0]));
  if(!issue)good.push(row);
  else if(String(row[0])===String(current)){
   good.unshift([row[0],row[1]+' · требуется замена',true]);
   if(parent)fitNotice(parent,issue);
  }
 }
 return good;
}
export function requireFit(built){
 const issue=built.drawerIssues?.[0]||built.rodIssues?.[0];
 if(issue)throw Error(issue);
 return built;
}
