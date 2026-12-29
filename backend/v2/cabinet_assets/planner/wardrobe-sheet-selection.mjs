import {removeSheetDrawer,supportRemoval} from './wardrobe-sheet-model.mjs';
import {changePartition} from './wardrobe-partition-ui.mjs';
import {splitAt} from './wardrobe-layout.mjs';
import {deleteShelf} from './wardrobe-cells.mjs';
import {checkedBank} from './wardrobe-bank-move.mjs';

// The questionnaire redraws the SVG after selecting a rod, post or light.
// Keep only a current, visible node from that drawing as the Delete target.
const targets=['.divider-handle','[data-post-index][data-post-end]','[data-rod-id]','[data-fitting-id]',
 '[data-light-row]','[data-branch-move]'];
export function selectSheetPart(ui,e,pick){
 const match=targets.find(s=>e.target.closest?.(s));
 if(!match)return false;
 const hit=e.target.closest(match),root=ui.drawing;
 if(!hit.closest('[data-view=sections],[data-view=lighting]'))return false;
 const part=hit.closest('[data-cut-part]')?.dataset.cutPart;
 const identity=['section','niche','column','postIndex','postEnd','nestedIndex','branchSide','branchMove','branchLevel','rodId','fittingId','lightRow'];
 e.preventDefault();e.stopImmediatePropagation();
 ui.pickShelf(e);
 const current=[...root.querySelectorAll(match)].find(v=>
  v.closest('[data-cut-part]')?.dataset.cutPart===part&&identity.every(key=>hit.dataset[key]===v.dataset[key]));
 pick(current);
 return true;
}

export function deleteSheetPart(ui,hit,apply){
 const d=hit.dataset,section=Number(d.section),level=Number(d.niche??d.shelfIndex);
 const column=d.column==null?null:Number(d.column),opening=Number(d.opening??0);
 const cell={section,level,column,opening};
 if(d.lightRow!=null){
  const key=hit.closest('[data-cut-part]').dataset.cutPart,index=Number(d.lightRow);
  if(ui.view!=='lighting'||ui.partKey!==key||ui.lightIndex!==index)return;
  const rows=ui.fields.lighting?.[key],row=rows?.[index];
  if(!row)return;
  const lights=structuredClone(ui.fields.lighting);
  lights[key].splice(index,1);
  // A mirrored pair becomes an independent line on the untouched side.
  for(const [part,list] of Object.entries(lights)){
   if(!list.length)delete lights[part];
   if(row.pairId)for(const line of list)if(line.pairId===row.pairId)delete line.pairId;
  }
  if(Object.keys(lights).length)ui.fields.lighting=lights;else delete ui.fields.lighting;
  ui.lightIndex=0;ui.changed(true);return;
 }
 if(d.sheetDrawer!=null){
  const result=removeSheetDrawer(ui.fields,Number(d.sheetDrawer),Number(d.row),ui.sourceKeys);
  apply(result,result.cell,'cell');return;
 }
 if(d.branchMove){
  const branch={id:Number(d.nestedIndex)};
  if(d.branchMove==='width')branch.remove=true;
  else Object.assign(branch,{column:Number(d.branchSide),removeShelf:Number(d.branchLevel)});
  changePartition(ui,{section,level,branch});return;
 }
 if(d.postEnd||hit.matches('.divider-handle')){
  if(d.nestedIndex!=null){
   changePartition(ui,{section,level,branch:{id:Number(d.nestedIndex),remove:true}});return;
  }
  const main=d.mainPost!=null||(!d.postEnd&&d.splitSection==null);
  const zone=main?null:splitAt(ui.fields,section,level);
  const multi=zone?.columns?.length>2;
  changePartition(ui,{section,level,main,remove:true,dropCaps:false,
   ...(multi?{removeColumn:Number(d.postIndex??d.column)}:{})});
  return;
 }
 const fields=structuredClone(ui.fields);
 let keys=ui.sourceKeys;
 if(d.shelfIndex!=null){
  const support=supportRemoval(fields,cell);
  if(support){changePartition(ui,support);return;}
  keys=deleteShelf(fields,cell,keys);
 }else{
  const id=d.rodId??d.fittingId,field=d.rodId?'rods':'fittings';
  if(!id)return;
  const list=fields[field],i=list?.findIndex(r=>r.id===id);
  if(!(i>=0))return;
  list.splice(i,1);
  if(!list.length)delete fields[field];
  ui.rodId=null;ui.rodDraft=null;ui.fameId=undefined;ui.replaceRodId=null;
 }
 checkedBank(fields);
 apply({fields,keys},cell,'cell');
}
