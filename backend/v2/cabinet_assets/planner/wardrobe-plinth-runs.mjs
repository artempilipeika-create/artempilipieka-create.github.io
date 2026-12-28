import {rowToeMode,mergeRowToes,unmergeRowToes} from './wardrobe-plinth-link.mjs';
import {mergeCaps,unmergeCaps} from './wardrobe-cap-link.mjs';
import {halfMm} from './part-size.mjs';
import {localPoint,worldPoint} from './blank-bindings.mjs';
import {updateBlank} from './blanks-model.mjs?v=20261211-corner-plinth';
import {plinthFoot,plinthPanel} from './plinth-options.mjs';
import {cabinetPlacementItems} from './wardrobe-surround.mjs';
import {layoutJoints} from './corner-layout.mjs';
import {cornerSpec,DEFAULT_MATERIALS,plinthExtensions} from './furniture-core.mjs';

const isCarcassPlinth=it=>Boolean(it.assistant_carcass&&it.item_id===it.assistant_carcass.group_id+':plinth');
const autoPlinth=it=>isCarcassPlinth(it)&&!it.production_note&&!it.blank_machining?.length&&!it.blank_hook&&!it.blank_binding&&it.blank_edge_code==='1111';
const millimetres=value=>Math.round(value*1000)/1000;

function span(item,start,width){
 const p=localPoint(item,item.rotation);
 return updateBlank(item,{blank_length_mm:width,...worldPoint({x:start+width/2,z:p.z},item.rotation)});
}

// Reconstruct editable cabinet segments before resizing a cabinet in an existing row.
export function splitPlinths(items,include=()=>true){
 items=unmergeCaps(items,include,span);
 // Earlier generated boards had either no clearance or a 2 mm clearance.
 items=items.map(item=>{
  const meta=item.assistant_carcass;
  if(!meta||item.item_id!==meta.group_id+':plinth'||!include(item))return item;
  const leg=plinthFoot(meta.spec);
  if(!leg||meta.spec.feet.toeMode==='none'||![0,2].includes(leg.height-item.height)||item.blank_width_mm!==item.height)return item;
  return updateBlank(item,{blank_width_mm:plinthPanel(meta.spec).height});
 });
 items=unmergeRowToes(items,include,span);
 if(!items.some(it=>it.blank_plinth_run?.length||it.blank_plinth_joint))return items;
 const groups=new Map(items.filter(it=>it.assistant_carcass).map(it=>[it.assistant_carcass.group_id,it.assistant_carcass]));
 return items.flatMap(item=>{
  if(!include(item)||!item.blank_plinth_run?.length&&!item.blank_plinth_joint)return [item];
  const {blank_plinth_run:members,blank_plinth_joint:joint,...board}=item;
  const ids=members??[board.assistant_carcass.group_id];
  let start=localPoint(item,item.rotation).x-item.width/2+(joint?.start_mm??0);
  const segments=ids.map(id=>{
   const meta=groups.get(id),panel=meta&&plinthPanel(meta.spec);
   if(!panel)throw Error('Для общего цоколя отсутствует корпус. Восстановите шкаф в проекте.');
   const it=span({...board,item_id:id+':plinth',assistant_carcass:meta},start,panel.width);
   start+=panel.width;return it;
  });
  const nominal=millimetres(item.width+(joint?.end_mm??0)-(joint?.start_mm??0));
  if(segments.reduce((sum,it)=>sum+it.width,0)!==nominal)throw Error('Длина общего цоколя изменена вручную. Проверьте его перед пересборкой.');
  return segments;
 });
}

function fitCornerSegments(items){
 const plinths=items.filter(it=>autoPlinth(it)&&!it.blank_plinth_joint&&!it.blank_plinth_run&&it.assistant_carcass.spec.kitchenModel?.startsWith('base-'));
 if(!plinths.some(it=>it.assistant_carcass.spec.kitchenModel==='base-corner'))return items;
 const members=cabinetPlacementItems(items),bodies=new Map(members.map(it=>[it.item_id,it]));
 const byGroup=new Map(plinths.filter(it=>{
  const meta=it.assistant_carcass,body=bodies.get(meta.group_id),panel=plinthPanel(meta.spec);
  const p=localPoint(it,it.rotation),at=localPoint(meta.position,it.rotation);
  return panel&&it.rotation===meta.position.rotation&&it.width===panel.width&&it.height===panel.height&&
   Math.abs(p.x-(at.x+panel.x-body.assemblyCenter.x))<.001&&Math.abs(p.z-(at.z+panel.z-body.assemblyCenter.z))<.001;
 }).map(it=>[it.assistant_carcass.group_id,it]));
 const replacements=new Map();
 function endFitting(it,side,limit){
  const board=replacements.get(it)??it,old=board.blank_plinth_joint??{start_mm:0,end_mm:0};
  const center=localPoint(board,board.rotation).x,start=center-board.width/2,end=center+board.width/2;
  // Keep the outside end fixed and take up fractional placement at the joint.
  const width=halfMm(side<0?end-limit:limit-start);
  const lo=side<0?end-width:start,hi=lo+width;
  if(width<100||width>3000)return null;
  const adjusted=span(board,lo,width),startDelta=millimetres(start+old.start_mm-lo),endDelta=millimetres(end+old.end_mm-hi);
  return startDelta||endDelta?{...adjusted,blank_plinth_joint:{start_mm:startDelta,end_mm:endDelta}}:adjusted;
 }
 for(const joint of layoutJoints(members).filter(j=>j.kind==='corner')){
  const main=byGroup.get(joint.a),turn=byGroup.get(joint.b);
  if(!main||!turn||main.elevation_mm!==turn.elevation_mm||main.height!==turn.height)continue;
  const sign=cornerSpec(bodies.get(joint.a)).side==='right'?1:-1;
  const mainEnd=localPoint(turn,main.rotation).x+sign*turn.depth/2;
  const mainFront=localPoint(main,main.rotation).z+main.depth/2;
  const jointPoint=worldPoint({x:mainEnd,z:mainFront},main.rotation);
  const turnSide=((turn.rotation-main.rotation+360)%360)===90?-1:1;
  const fittedMain=endFitting(main,sign,mainEnd),fittedTurn=endFitting(turn,turnSide,localPoint(jointPoint,turn.rotation).x);
  if(fittedMain&&fittedTurn){replacements.set(main,fittedMain);replacements.set(turn,fittedTurn);}
 }
 return items.map(it=>replacements.get(it)??it);
}

const kitchenPlinth=it=>autoPlinth(it)&&/^(base|tall)-/.test(it.assistant_carcass.spec.kitchenModel);
const stockLength=it=>!it.assistant_carcass.spec.kitchenModel?2780:it.body_variant_id===DEFAULT_MATERIALS.body_variant_id&&it.assistant_carcass.spec.kitchenModel?2780:3000;

function extendUnderTrims(items){
 const trims=items.filter(it=>it.kitchen_trim);
 if(!trims.length)return items;
 const covered=new Set();
 const fitted=items.map(it=>{
  if(!kitchenPlinth(it)||it.blank_plinth_run)return it;
  const {group_id:id,spec,position}=it.assistant_carcass,panel=plinthPanel(spec);
  const start=it.blank_plinth_joint?.start_mm??0,end=it.blank_plinth_joint?.end_mm??0;
  if(!panel||it.height!==panel.height||it.elevation_mm!==position.elevation_mm||
     millimetres(it.width+end-start)!==panel.width)return it;
  const x=localPoint(it,it.rotation).x,lo=x-it.width/2,hi=x+it.width/2;
  const extra=plinthExtensions(trims,id,it.rotation,lo,hi,it.elevation_mm+plinthFoot(spec).height);
  // A corner connection owns its end. Never lengthen through a floor-standing side.
  const left=start||spec.feet.left==='side'?0:extra.left;
  const right=end||spec.feet.right==='side'?0:extra.right;
  if(!left&&!right)return it;
  const width=millimetres(it.width+left+right);
  if(width>stockLength(it))throw Error('Цоколь с доборами длиннее '+stockLength(it)+' мм. Разделите добор или уменьшите ширину.');
  if(left)covered.add(id+':left');
  if(right)covered.add(id+':right');
  return {...span(it,lo-left,width),blank_plinth_joint:{start_mm:start+left,end_mm:end-right}};
 });
 // Earlier towers included a short duplicate under the first segment.
 return covered.size?fitted.filter(it=>it.kitchen_trim?.part!==-1||
  !covered.has(it.kitchen_trim.cabinet_id+':'+it.kitchen_trim.side)):items;
}

export function joinPlinths(items,include=autoPlinth){
 if(include===autoPlinth)items=mergeCaps(items,span);
 items=extendUnderTrims(fitCornerSegments(items));
 if(include===autoPlinth)items=mergeRowToes(items,span,autoPlinth);
 const rows=new Map(),replacements=new Map();
 for(const it of items){
  if(!include(it)||it.blank_plinth_run||rowToeMode(it)||it.assistant_carcass.spec.feet?.toeMode)continue;
  const p=localPoint(it,it.rotation);
  const row=JSON.stringify([it.rotation,p.z,it.elevation_mm,it.height,it.depth,it.body_variant_id,it.blank_edge_thickness_mm,it.blank_grain?.axis??'length']);
  if(!rows.has(row))rows.set(row,[]);
  rows.get(row).push({it,start:p.x-it.width/2});
 }
 for(const row of rows.values()){
  row.sort((a,b)=>a.start-b.start);
  let first,end,piece;
  for(const {it,start} of row){
   // Default kitchen plinths use BYSPAN 605 PO, 2800 mm less two 10 mm trims.
   // Keep the joint on a cabinet boundary and leave edited boards alone.
   if(!first||piece.blank_plinth_joint?.end_mm||it.blank_plinth_joint?.start_mm||
      Math.abs(start-end)>.001||millimetres(start+it.width-first.start)>stockLength(it)){first={it,start};piece=it;}
   else{
    const ids=piece.blank_plinth_run??[first.it.assistant_carcass.group_id];
    const startDelta=piece.blank_plinth_joint?.start_mm??0,endDelta=it.blank_plinth_joint?.end_mm??0;
    const {blank_plinth_joint,...board}=first.it;
    piece={...span(board,first.start,halfMm(start+it.width-first.start)),blank_plinth_run:[...ids,it.assistant_carcass.group_id]};
    if(startDelta||endDelta)piece.blank_plinth_joint={start_mm:startDelta,end_mm:endDelta};
    replacements.set(first.it,piece);replacements.set(it,null);
   }
   end=start+it.width;
  }
 }
 return items.flatMap(it=>replacements.has(it)?replacements.get(it)??[]:it);
}

// Rebuild from cabinet widths so repeated edits never accumulate an allowance.
export function refitTrimPlinths(items){
 if(!items.some(it=>it.kitchen_trim||it.blank_plinth_joint))return items;
 return joinPlinths(splitPlinths(items,kitchenPlinth),kitchenPlinth);
}

export function fitSavedCornerPlinths(items){
 if(items.some(it=>it.kitchen_trim)){
  try{
   const next=refitTrimPlinths(items);
   if(next.some(it=>it.blank_plinth_joint)||items.some(it=>it.blank_plinth_joint))items.splice(0,items.length,...next);
  }catch{ /* Preserve a manually resized common board on open. */ }
  return;
 }
 if(!items.some(it=>it.assistant_carcass?.spec.kitchenModel==='base-corner'||it.blank_plinth_joint))return;
 const groups=cabinetPlacementItems(items),byId=new Map(groups.map(it=>[it.item_id,it]));
 const related=new Set(layoutJoints(groups).filter(j=>j.kind==='corner'&&
  byId.get(j.a)?.assistant_carcass?.spec.kitchenModel==='base-corner'&&byId.get(j.b)?.assistant_carcass).flatMap(j=>[j.a,j.b]));
 if(!related.size&&!items.some(it=>it.blank_plinth_joint))return;
 try{
  const next=joinPlinths(splitPlinths(items,it=>autoPlinth(it)&&
   (it.blank_plinth_joint||related.has(it.assistant_carcass.group_id)||it.blank_plinth_run?.some(id=>related.has(id)))));
  if(next.some(it=>it.blank_plinth_joint)||items.some(it=>it.blank_plinth_joint))items.splice(0,items.length,...next);
 }catch{ /* A manually resized common board keeps its saved geometry. */ }
}
