import {bounds,openingError,openingTitles} from './panel-openings.mjs';
import {mountingMarks} from './panel-opening-hardware.mjs';
import {openingContacts,contactLabel} from './panel-opening-checks.mjs';

// This is the operator's acknowledgement of specific dimensions, not a workshop signature.
// Preserve the actual values so a saved review can be compared after an edit or a round trip.
function canonical(value){
 if(Array.isArray(value))return value.map(canonical);
 if(!value||typeof value!=='object')return value;
 return Object.fromEntries(Object.keys(value).sort().filter(key=>value[key]!=null).map(key=>[key,canonical(value[key])]));
}
const keyOf=value=>JSON.stringify(canonical(value));
const cutsOf=cuts=>(cuts??[]).map(op=>({r:0,...op}));
const specKey=spec=>keyOf(Object.fromEntries(Object.entries(spec??{}).map(([k,ops])=>[k,cutsOf(ops)])));
const label=n=>String(Number(n.toFixed(5))).replace('.',',');
export function openingDescription(op,W,L){
 const [x,y]=bounds(op,W,L);
 const r=op.kind==='round'?op.w:op.kind==='circle'?op.w/2:op.r;
 const tape=Object.entries(op.bands??{}).filter(([,t])=>t>0).map(([id,t])=>id+' '+label(t)+' мм').join(', ');
 return [openingTitles[op.kind],'X '+label(x)+' · Y '+label(y),label(op.w)+' × '+label(op.h)+' мм',r?'R '+label(r):'',
  op.cutterDiameter?'фреза Ø '+label(op.cutterDiameter):'',op.kind==='oval'?'48 прямых участков по чертежу':'',
  op.vertices?.map(([u,v])=>'('+label(x+(op.fromX?op.w-u:u))+' / '+label(y+(op.fromY?op.h-v:v))+')').join(' '),
  tape?'ПВХ на участках '+tape:'без ПВХ'].filter(Boolean).join(' · ');
}

function review(item,marks,unchecked,problem){
 const {blank_width_mm:W,blank_length_mm:L,blank_thickness_mm:T}=item;
 const cuts=cutsOf(item.blank_cutouts),notes=[],descriptions=[];
 problem ||= openingError(item);
 if(!problem&&(item.module_type!=='blank'||item.blank_vent||item.blank_ceiling_step||item.blank_plinth_notch||
   item.blank_edge_pull||item.blank_lamination||item.blank_site_trim||item.blank_gola_runs?.length||item.blank_hanger||
   /:drawer-\d+-spacer-/.test(item.item_id)))problem='Проверьте сочетание вырезов со специальной обработкой детали.';
 if(!problem){
  for(const [i,op] of cuts.entries()){
   descriptions.push(openingDescription(op,W,L));
   for(const hit of openingContacts(item,op,marks)){
    const info='Вырез №'+(i+1)+' · '+contactLabel(hit);
    if(hit.type==='edge')notes.push(info);
    else problem ||= info+'. Устраните пересечение до передачи.';
   }
  }
  if(unchecked.size)notes.push('Проверьте вручную · '+[...unchecked].join(', ')+'.');
 }
 const stamp=keyOf({v:1,id:item.item_id,W,L,T,axis:item.blank_axis,material:item.body_variant_id,grain:item.blank_grain,
  cuts,edge:item.blank_edge_code,thickness:item.blank_edge_thickness_mm,edges:item.blank_edge_materials,
  shelf:item.blank_shelf,binding:item.blank_binding?.mounting,
  machining:(item.blank_machining??[]).map(op=>({start:0,end:0,...op})),
  marks:marks.map(keyOf).sort(),unchecked:[...unchecked].sort()});
 if(stamp.length>65536)problem='Слишком много данных для подтверждения. Сверьте деталь в цехе.';
 return {item,problem,stamp,descriptions,notes,approved:!problem&&item.blank_opening_review===stamp};
}

export function openingReviews(items){
 const groups=new Map(),rows=[];
 for(const item of items){
  const group=item.assistant_carcass;
  if(!group?.group_id){
   if(item.blank_cutouts?.length)rows.push(review(item,[],new Set(),'Согласование доступно на деталях распашного шкафа и купе.'));
   continue;
  }
  if(!groups.has(group.group_id))groups.set(group.group_id,[]);
  groups.get(group.group_id).push(item);
 }
 for(const [id,parts] of groups){
  const targets=parts.filter(p=>p.blank_cutouts?.length);
  if(!targets.length&&!parts.some(p=>Object.keys(p.assistant_carcass.spec?.cutouts??{}).length))continue;
  const expected=Object.fromEntries(targets.map(p=>[p.item_id.slice(id.length+1),p.blank_cutouts]));
  const signature=specKey(expected);
  let problem='';
  if(Object.keys(expected).length!==targets.length||targets.some(p=>!p.item_id.startsWith(id+':'))||
    parts.some(p=>signature!==specKey(p.assistant_carcass.spec?.cutouts)))
   problem='Вырезы в анкете и деталях не совпадают. Откройте и проверьте шкаф.';
  else if(parts.some(p=>{
   const s=p.assistant_carcass.spec;
   return !['divided','shelves'].includes(s.recipe)||s.kitchenModel||s.desk||s.dresser;
  }))problem='Согласование доступно на деталях распашного шкафа и купе.';
  const {marks,unchecked}=problem?{marks:new Map(),unchecked:new Set()}:mountingMarks(parts);
  for(const p of targets.length?targets:[parts[0]])rows.push(review(p,marks.get(p.item_id)??[],unchecked,problem));
 }
 return rows;
}

export function assertApprovedOpenings(items){
 const approved=new Map();
 for(const row of openingReviews(items)){
  if(!row.approved)throw Error('БАЗИС · '+row.item.name+' · '+(row.problem||
   (row.item.blank_opening_review?'Деталь изменилась. ':'')+'Подтвердите согласование вырезов с цехом в окне «Проверить проект».'));
  approved.set(row.item,row);
 }
 return approved;
}
