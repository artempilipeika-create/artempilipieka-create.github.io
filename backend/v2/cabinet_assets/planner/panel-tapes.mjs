// The four slots use the existing blank edge order (X1, X2, Y1, Y2).
// Automatic choices are resolved on demand and never saved as manual stock.
export const tapeSlots=['X1','X2','Y1','Y2'];
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const valid=(s,limit)=>typeof s==='string'&&s.trim()&&s.length<=limit&&!/[\x00-\x1f]/.test(s);
export function tapeSnapshot(edge){
 const {edge_id,article,name}=edge??{},width=Number(edge?.width),thickness=Number(edge?.thickness);
 if(!uuid.test(edge_id)||!valid(name,320)||!valid(article,160)||!(width>=10&&width<=200)||!(thickness>=.4&&thickness<=3))
  throw Error('У кромки нет проверенного артикула или размера ПВХ.');
 return {edge_id,article,name,width,thickness};
}
export function tapeIssue(item,code=item.blank_edge_code,gauge=item.blank_edge_thickness_mm??1,thickness=item.blank_thickness_mm){
 const stock=item.blank_edge_materials;
 if(!stock)return '';
 if(!Array.isArray(stock)||stock.length!==4||!stock.some(Boolean))return 'Проверьте назначения ПВХ на детали.';
 for(const [i,edge] of stock.entries())if(edge){
  let row;
  try{row=tapeSnapshot(edge);}catch(e){return e.message;}
  const name=tapeSlots[i]+' · '+row.article+'. ';
  if(code?.[i]!=='1')return name+'Снимите назначение в режиме «Кромление» перед отключением торца.';
  if(row.thickness!==gauge)return name+'Назначена толщина '+row.thickness+' мм. Сначала верните автоподбор для этого торца.';
  if(row.width<thickness||thickness<10)return name+'Ширина кромки не подходит для выбранной плиты.';
 }
 return '';
}
export function withTape(item,side,edge){
 if(!Number.isInteger(side)||side<0||side>3)throw Error('Выберите торец.');
 const next={...item},slots=[...(item.blank_edge_materials??[null,null,null,null])];
 slots[side]=edge?tapeSnapshot(edge):null;
 if(slots.some(Boolean))next.blank_edge_materials=slots;
 else delete next.blank_edge_materials;
 const issue=tapeIssue(next);if(issue)throw Error(issue);
 return next;
}
export function sideTape(item,index,material){
 const manual=item.blank_edge_materials?.[index];
 if(manual)return manual;
 const t=Number(item.blank_edge_thickness_mm??1);
 const auto=material?.auto_edges?.[t];
 return auto&&Number(auto.width)>=item.blank_thickness_mm&&Number(auto.thickness)===t?auto:null;
}
export function manualTapeNote(it){
 const labels=(it.blank_edge_materials??[]).flatMap((e,i)=>e?[tapeSlots[i]+' · '+e.article+' · '+e.width+' × '+e.thickness+' мм']:[]);
 return labels.length?'ПВХ по каталогу · '+labels.join(', '):'';
}
export function tapeIdentity(item,i,material){
 const tape=sideTape(item,i,material),thickness=item.blank_edge_thickness_mm??1;
 if(tape)return {key:[tape.edge_id??tape.article,tape.width,thickness].join('/'),label:tape.article+' · '+tape.width+' × '+thickness+' мм',name:tape.name};
 const name=material?.name||'Декор не выбран';
 return {key:['auto',item.body_variant_id??'',thickness].join('/'),label:(material?.article??name)+' · '+thickness+' мм · уточнить ПВХ',name};
}
export function finishPalette(items,lookup){
 const rows=new Map();
 for(const it of items){
  if(it.module_type!=='blank'||it.blank_thickness_mm<10||!it.blank_edge_code?.includes('1'))continue;
  const board=lookup(it.body_variant_id);
  for(const [i,bit] of [...it.blank_edge_code].entries())if(bit==='1'){
   const data=tapeIdentity(it,i,board);
   if(!rows.has(data.key))rows.set(data.key,{...data,manual:false,panels:new Set()});
   rows.get(data.key).manual ||= !!it.blank_edge_materials?.[i];
   rows.get(data.key).panels.add(it.item_id);
  }
 }
 const list=[...rows.values()].sort((a,b)=>a.key.localeCompare(b.key));
 for(const [i,row] of list.entries()){
  const hue=(i*137.508+157)%360;
  row.color='hsl('+hue.toFixed(2)+' 69% '+[34,43,38,47][i%4]+'%)';
 }
 return {list,color:(it,i)=>rows.get(tapeIdentity(it,i,lookup(it.body_variant_id)).key)?.color};
}
