import catalogue from './modus-kitchen.json' with {type:'json'};
import {layoutModusKitchen} from './modus-kitchen.mjs';
import {blankItem} from './blanks-model.mjs';
import {localPoint,worldPoint} from './blank-bindings.mjs';

export const kbCodes=['KB 93','KB 94','KB 97'];
export const kbProfiles=catalogue.profiles;
export const kbThickness=sku=>sku==='KB 94'?16:18;
export const kbModel=id=>['wall-swing','wall-vitrine','wall-dryer'].includes(id);
export const kbDrop=20;
export const kbInset=s=>s?.kitchenKB?.mount==='bottom'?kbProfiles[s.kitchenKB.sku].sub:0;
const mm=x=>Math.round(x*1000)/1000;

export function kbFit(kb,thickness,span,depth){
 if(!kbCodes.includes(kb.sku)||!['false','bottom'].includes(kb.mount))throw Error('Выберите профиль KB и способ монтажа.');
 if(kbThickness(kb.sku)!==thickness)throw Error(kb.sku+' подходит для корпуса '+kbThickness(kb.sku)+' мм.');
 const layout=layoutModusKitchen(catalogue,kb.sku,{span,depth,thickness,color:kb.color,light:kb.light,feed:kb.feed});
 // Align the centre of the rib with the centre of the board. The lip must clear the original bottom.
 const origin=((kb.sku==='KB 94'?19.3:18.2)-thickness)/2;
 const gap=kb.mount==='false'?(kb.sku==='KB 94'?2:1.5):0;
 const groove=layout.ops[0];
 const note=layout.code+' · паз в переднем торце '+groove.width+' × '+groove.depth+' мм, ось '+groove.axis+' мм'+
  (gap?' · монтажный зазор над фальшдном '+gap+' мм':'')+
  (layout.light?' · '+layout.ledPlan.note+' · лента 8 мм, белый рассеиватель':'');
 return {layout,origin,gap,groove,note};
}

export function kbFields(fields,setting,body16,body18){
 const t=setting?kbThickness(setting.sku):18;
 if((fields.bodyThickness??18)!==t&&fields.materials){
  const retained=Object.keys(fields.materials.parts??{}).filter(k=>!/^door-|^back$|^mezz-/.test(k));
  if(retained.length)throw Error('Перед сменой толщины проверьте индивидуальные материалы деталей корпуса.');
  fields.materials={...fields.materials,body:t===16?body16:body18};
 }
 fields.bodyThickness=t;
 fields.kitchenKB=setting?{...setting}:null;
 if(setting){
  fields.handle='none';fields.handlePosition=null;
 }
 return fields;
}

// Always derive the run from physical boards. Saved projects contain the settings only.
export function kitchenKBPlans(items){
 const rows=[],bottoms=[];
 for(const board of items){
  const meta=board.assistant_carcass,s=meta?.spec,kb=s?.kitchenKB;
  if(!kb||board.item_id!==meta.group_id+':bottom')continue;
  const {rotation,elevation_mm:base}=board,t=s.thickness,id=meta.group_id;
  const pt=localPoint(board,rotation);
  if(kb.mount==='bottom'){
   bottoms.push({item:board,fit:kbFit(kb,t,board.width,mm(board.depth+kbInset(s))),kb,members:[id],tier:'wall'});
   continue;
  }
  const front=mm(pt.z+board.depth/2),body=s.kitchenMaterials?.body??board.body_variant_id;
  const signature=JSON.stringify([rotation,base,front,s.depth,t,body,kb.sku,kb.color,!!kb.light,kb.feed??'left',s.edging]);
  rows.push({signature,kb,rotation,base,front,body,s,t,lo:pt.x-s.width/2,hi:pt.x+s.width/2,members:[id]});
 }
 const runs=[];
 for(const row of rows.sort((a,b)=>a.signature.localeCompare(b.signature)||a.lo-b.lo)){
  const prev=runs.at(-1);
  // One joint at a cabinet boundary when a 2800 mm sheet (10 mm trim per side) runs out.
  if(prev&&prev.signature===row.signature&&Math.abs(prev.hi-row.lo)<.001&&row.hi-prev.lo<=2780){
   prev.hi=row.hi;prev.members.push(...row.members);
  }else runs.push(row);
 }
 const boards=runs.map(({kb,rotation,base,front,body,s,t,lo,hi,members},i)=>{
  const length=mm(hi-lo),fit=kbFit(kb,t,length,s.depth),depth=fit.layout.panel.depth;
  const center=worldPoint({x:(lo+hi)/2,z:mm(front-s.depth+depth/2)},rotation);
  const item=blankItem({...center,rotation,item_id:'kitchen-false-bottom-'+i,name:'Фальшдно · '+kb.sku,
   elevation:base-t-fit.gap,length,partWidth:depth,thickness:t,axis:'horizontal',body_variant_id:body,
   edging:s.edging,edges:s.edging?.mode==='premium'?'1111':'1011',blank_edge_thickness_mm:s.edgeThickness??1});
  item.production_note=fit.note;
  return {item,fit,kb,members,tier:'wall',falseBottom:true};
 });
 return [...bottoms,...boards];
}

export function nativeKB(plan){
 const {kb,fit}=plan;
 return {sku:kb.sku,color:fit.layout.shade,mount:kb.mount,light:Boolean(kb.light)};
}
