// Only catalogue insertions and explicit "+" actions use this workflow.
// Imports, layout generators and edits still create exactly their supplied parts.
import {kitchenFields,kitchenSpec} from './ai-kitchen.mjs';
import {standardFields,detachedAdapter,saveKitchen,alignUpperCorner,upperCornerTargets,
 blindFromReturn,fitCornerOpening,CORNER_REAR_GAP} from './ai-kitchen-project.mjs';
import {selectedCarcass} from './assistant-model.mjs';
import {cabinetEnvelope,cabinetPlacementItems,cabinetChange} from './cabinet-actions.mjs';
import {cornerReturnPlacement,cornerSpec,rotateXZ,elevation,placementError} from './furniture-core.mjs';
import {layoutJoints} from './corner-layout.mjs';
import {rearProjection} from './panel-machining.mjs';
import {upperOpeningMax} from './kitchen-workshop.mjs';
import {kitchenOpeningReport} from './project-checks.mjs';

const owner=p=>p?.assistant_carcass?.group_id??p?.item_id;
const part=(items,id)=>items.find(p=>owner(p)===id);
const model=p=>p?.assistant_carcass?.spec.kitchenModel;
const joints=a=>layoutJoints(cabinetPlacementItems(a.items),a.room);
export const cornerMate=(a,id)=>joints(a).find(j=>j.kind==='corner'&&j.a===id)?.b??null;
export const cornerParent=(a,id)=>joints(a).find(j=>j.kind==='corner'&&j.b===id)?.a??null;
function publish(a,items,id){
 const active=part(items,id);
 if(!active)throw Error('Не удалось выбрать шкаф. Проверьте состав угла.');
 a.state.items=items;a.select(active.item_id);a.notify();
 return id;
}
const footprint=f=>cabinetEnvelope({group_id:'proposed-cabinet',spec:kitchenSpec(f),
 position:{x:0,z:0,elevation_mm:f.elevation,rotation:0}},f.worktopDepth);
const position=(p,f)=>({x:p.x,z:p.z,rotation:p.rotation,elevation_mm:f.elevation});
function attach(draft,cornerId,opposite=false){
 const root=cabinetPlacementItems(draft.items).find(p=>p.item_id===cornerId);
 if(!['base-corner','wall-corner'].includes(model(root)))throw Error('Выберите угловой шкаф.');
 const upper=model(root)==='wall-corner',s=root.assistant_carcass.spec;
 const fields=standardFields(draft,upper?'wall-swing':'base-swing');
 fields.width=600;
 // A new return should hinge away from the turn. Never rehang a saved neighbour.
 const side=cornerSpec(root).side;
 fields.swing=opposite?(side==='right'?'left':'right'):side;
 if(upper){
  fields.height=s.height;fields.elevation=s.elevation;
  const at=cornerReturnPlacement(root,footprint(fields));
  if(!at)throw Error('Проверьте стык верхних шкафов.');
  saveKitchen(draft,{fields,rowPosition:position(at,fields)});
 }else{
  // The joint solver sizes the blind panel and checks both worktops before
  // generating a single continuous plinth and the 50 mm front trim.
  const current=selectedCarcass(draft);
  const f=kitchenFields('base-corner',s,draft.state.kitchenShelfFixing,current.items.find(p=>p.countertopDepthMm!=null)?.countertopDepthMm);
  fields.rearGap=CORNER_REAR_GAP;
  saveKitchen(draft,{current,fields:f,returnFields:fields});
 }
 const mate=cornerMate(draft,cornerId);
 if(!mate)throw Error('Не удалось сохранить стык 90°. Проверьте свободное место на второй стене.');
 return mate;
}
export function addCornerMate(a,cornerId){
 const mate=cornerMate(a,cornerId);
 if(mate)return mate;
 const attempt=opposite=>{
  const draft=detachedAdapter(a,structuredClone(a.items),part(a.items,cornerId)?.item_id);
  const id=attach(draft,cornerId,opposite);
  const report=kitchenOpeningReport(draft.items,draft.room,it=>draft.bridge.template?.(it));
  const involved=h=>[cornerId,id].includes(h.owner)||[cornerId,id].includes(draft.items.find(i=>i.item_id===h.targetId)?.assistant_carcass?.group_id);
  const clear=report.modules.get(id)?.checked>0&&report.modules.get(cornerId)?.checked>0&&
   !report.hits.some(involved)&&!report.unknown.some(involved);
  return {draft,id,clear};
 };
 const first=attempt(false);
 if(!first.clear){
  try{
   const other=attempt(true);
   if(other.clear)return publish(a,other.draft.items,other.id);
  }catch{ /* Keep the initial layout and its visible conflict report. */ }
 }
 return publish(a,first.draft.items,first.id);
}
export function removeCornerMate(a,cornerId,mateId){
 if(!mateId||cornerMate(a,cornerId)!==mateId)throw Error('Состав угла изменился. Выберите его заново.');
 const {next}=cabinetChange(a,mateId,null);
 // A detached upper corner keeps its measured depth, but not a reference
 // to a cabinet which no longer exists in the project.
 for(const p of next){
  const m=p.assistant_carcass;
  if(m?.group_id!==cornerId||m.spec.workshop?.returnReference!==mateId)continue;
  const workshop={...m.spec.workshop};delete workshop.returnReference;
  p.assistant_carcass={...m,spec:{...m.spec,workshop}};
 }
 return publish(a,next,cornerId);
}
function sameTurn(root,box){
 const sign=cornerSpec(root).side==='left'?1:-1;
 const shift=rotateXZ(sign*(box.width-root.width)/2,
  (box.depth-root.depth)/2+box.assemblyWallOffset-root.assemblyWallOffset,root.rotation);
 return {x:root.x+shift.x,z:root.z+shift.z,rotation:root.rotation};
}
// Match an existing return only at an exact wall corner. A free-standing
// unit elsewhere in the room must never pull a new cabinet away from its wall.
function againstExisting(box,peer,room){
 if(!peer||Math.abs(elevation(box,room)-elevation(peer,room))>.5)return null;
 const right=cornerSpec(box).side==='right',rotation=(peer.rotation+(right?270:90))%360;
 const offset=cornerReturnPlacement({...box,rotation},peer);
 if(!offset)return null;
 const x=peer.x-offset.x,z=peer.z-offset.z,at=rotateXZ(x,z,-rotation);
 const span=rotation%180?room.depth:room.width,cross=rotation%180?room.width:room.depth;
 if(Math.abs(at.z+(cross-box.depth)/2-box.assemblyWallOffset)>.5||
    Math.abs(at.x+(right?-1:1)*(span-box.width)/2)>.5)return null;
 return {x,z,rotation};
}
export function insertCornerPair(a,id,{swing,rowPosition}={}){
 const upper=id==='wall-corner';
 if(!upper&&id!=='base-corner')throw Error('Выберите угловой шкаф.');
 const draft=detachedAdapter(a,structuredClone(a.items),a.selected?.item_id);
 const members=cabinetPlacementItems(draft.items),active=owner(draft.selected);
 const anchor=members.find(p=>p.item_id===active),parent=cornerParent(draft,active);
 const matching=members.filter(p=>model(p)===(upper?'base-corner':'wall-corner'));
 const other=matching.find(p=>p.item_id===parent||p.item_id===active)??(matching.length===1?matching[0]:null);
 let fields=standardFields(draft,id);
 fields.swing=swing??(other&&cornerSpec(other).side)??fields.swing;
 const mateFields=standardFields(draft,upper?'wall-swing':'base-swing');
 if(upper){
  const o=fields.workshop;
  if(!o.returnReference)o.returnDepth=mateFields.depth+rearProjection(kitchenSpec(mateFields));
  alignUpperCorner(fields,upperCornerTargets(draft));
  fields.width=Math.min(1200,Math.max(o.blind+300,Math.min(fields.width,o.blind+upperOpeningMax(o))));
 }else{
  fields.rearGap=mateFields.rearGap=CORNER_REAR_GAP;
  const blind=blindFromReturn(fields,mateFields);
  if(fields.width-blind>=300&&fields.width-blind<=600)fields=fitCornerOpening(fields,blind,mateFields);
 }
 if(!rowPosition){
  const box=footprint(fields);
  if(other&&cornerSpec(other).side===fields.swing){
   const at=sameTurn(other,box);
   if(!placementError({...box,...at},members,draft.room))rowPosition=at;
  }
  // With no explicit hand, an existing cabinet can define either turn.
  // Try the selected cabinet before looking at other free ends.
  const hands=[[fields.swing,box]];
  if(!rowPosition&&!swing&&members.length){
   const opposite=fields.swing==='left'?'right':'left';
   hands.push([opposite,footprint({...fields,swing:opposite})]);
  }
  if(!rowPosition){
   search:for(const p of new Set([anchor,...members]))for(const [hand,candidate] of hands){
    const at=againstExisting(candidate,p,draft.room);
    if(at&&!placementError({...candidate,...at},members,draft.room)){
     rowPosition=at;fields.swing=hand;break search;
    }
   }
  }
 }
 const cornerId=saveKitchen(draft,{fields,rowPosition:rowPosition&&position(rowPosition,fields)});
 let mateId=cornerMate(draft,cornerId),reason=null;
 const reused=!!mateId;
 if(!mateId){
  // Keep the accepted first unit if a wall, window, cabinet or assembly
  // limit prevents placement of its mate. Never relocate the second one.
  try{mateId=addCornerMate(draft,cornerId);}catch(e){reason=e.message;}
 }
 publish(a,draft.items,mateId??cornerId);
 return {cornerId,mateId,reused,reason};
}
