import {StateAdapter} from './state-adapter.mjs';
import {assistantStamp,prepareAssistantPlan,reviewedUpperItems,selectedCarcass} from './assistant-model.mjs';
import {kitchenMaterials,saveKitchen} from './ai-kitchen-project.mjs';
import {startKitchenPlanning} from './kitchen-planning.mjs';
import {hoodRow,planHood,ventTargets} from './hood-route.mjs';
import {nativeCarcassJoints} from './carcass-joints.mjs';
import {nativeShelfSupports} from './sekura.mjs';

export function draftKitchen(adapter){
 const state={...adapter.state,items:structuredClone(adapter.items)};
 let selected=adapter.selected?.item_id;
 return new StateAdapter({...adapter.bridge,state:()=>state,selected:()=>state.items.find(i=>i.item_id===selected),
  select:id=>{selected=id;},refresh(){}});
}

// Change only the involved cabinets in a detached scene. The caller publishes
// the whole scene in one undo action once the manager approves the schematic.
export function routeDraft(adapter,owner,options=null){
 const a=draftKitchen(adapter);
 const model=options&&planHood(a.items,a.room,owner,options);
 const jobs=model?.jobs??new Map(),changed=new Set(jobs.keys());
 for(const p of a.items){
  const m=p.assistant_carcass;
  if(m?.spec.kitchenVent?.owner===owner)changed.add(m.group_id);
 }
 for(const id of changed){
  a.select(id+':left');
  const current=selectedCarcass(a);
  if(!current)throw Error('Не найдена левая стенка корпуса. Проверьте проект.');
  const m=kitchenMaterials(current),meta=current.metadata;
  const spec=structuredClone(meta.spec);
  if(jobs.has(id)){
   spec.kitchenVent=jobs.get(id);
   if(spec.kitchenHood?.shieldMount){
    if(spec.kitchenVent.shieldOverrides)spec.kitchenHood.shieldOverrides={...spec.kitchenVent.shieldOverrides};
    else delete spec.kitchenHood.shieldOverrides;
   }
  }
  else delete spec.kitchenVent;
  try{
   const {next}=prepareAssistantPlan(a,{action:'update',spec},{cabinetName:meta.name,rowPosition:meta.position,
    bodyMaterialId:m.body,frontMaterialId:m.front,backMaterialId:current.items.find(p=>p.item_id===id+':back')?.body_variant_id});
   a.state.items=next;
  }catch(e){throw Error((model?.row.find(b=>b.id===id)?.code??meta.name)+' · '+e.message);}
 }
 const panels=a.items.filter(i=>changed.has(i.assistant_carcass?.group_id));
 nativeCarcassJoints(panels);
 nativeShelfSupports(panels);
 return {items:a.items,model,panels,owner,parameters:a.state.kitchenParameters,fixing:a.state.kitchenShelfFixing};
}

// Preserve an existing turn while changing shelves. A different inlet must
// be re-routed first, otherwise the editor would display the previous bore.
export function sameDuct(candidate,previous){
 return !!previous.kitchenHood&&['width','depth','height','elevation'].every(k=>candidate[k]===previous[k])&&
  ['align','offset','bay','channel','coverDepth','diameter','shieldMount'].every(k=>candidate.kitchenHood[k]===previous.kitchenHood[k]);
}
export function previewHood(adapter,args,planning){
 const draft=draftKitchen(adapter),fields=structuredClone(args.fields);
 if(args.current?.review){
  draft.state.items=structuredClone(reviewedUpperItems(adapter,args.current,args.stamp));
  args={...args,current:selectedCarcass(draft)};
 }
 const previous=args.current?.metadata.spec;
 if(previous?.kitchenVent&&sameDuct(fields,previous))fields.kitchenVent=structuredClone(previous.kitchenVent);
 else delete fields.kitchenVent;
 if(!args.current&&planning&&!draft.state.kitchenParameters)startKitchenPlanning(draft);
 const id=saveKitchen(draft,{...args,fields,stamp:undefined});
 return {draft,id};
}

export function commitHood(adapter,snapshot,stamp){
 if(assistantStamp(adapter)!==stamp)throw Error('Проект изменился. Откройте схему заново.');
 adapter.state.items=snapshot.items;
 adapter.state.kitchenParameters=snapshot.parameters;
 if(snapshot.fixing)adapter.state.kitchenShelfFixing=snapshot.fixing;
 const first=snapshot.items.find(p=>p.assistant_carcass?.group_id===snapshot.owner);
 if(first)adapter.select(first.item_id);
 adapter.notify();
 return snapshot.owner;
}

// For a shaft the height is adjustable. Prefer legal routes with less
// lost storage space near the roof. A measured wall hole never moves.
export function proposals(adapter,owner,choice){
 const f=ventTargets(adapter.room).find(v=>v.id===choice.target);
 const {source,row}=hoodRow(adapter.items,owner);
 const r=source.spec.kitchenHood.diameter/2;
 const shaft=f?.kind==='shaft';
 const heights=shaft&&!choice.height?[...new Set(row.flatMap(b=>[
  Math.floor(b.top-136-r),Math.floor((b.top+b.base)/2),Math.floor(b.top-80-r)
 ]).filter(y=>y>source.base&&y+r<=f.height))]:[choice.height||0];
 const variants=[],errors=[];
 for(const height of heights){
  try{
   const result=routeDraft(adapter,owner,{...choice,height});
   const cuts=result.panels.filter(p=>p.blank_vent).length;
   const loss=result.panels.filter(p=>p.item_id.includes(':vent-')).reduce((n,p)=>n+p.width*p.depth*p.height,0);
   const turnHeight=result.model.route.find(e=>e.run.exit!=='top')?.box.top;
   const distance=turnHeight?turnHeight-height:0;
   variants.push({...result,cuts,loss,distance});
  }catch(error){if(!errors.includes(error.message))errors.push(error.message);}
 }
 if(!variants.length)throw Error(errors[0]??'Шахта ниже вытяжки. Проверьте высоту и положение.');
 return variants.sort((a,b)=>a.distance-b.distance||a.cuts-b.cuts||a.loss-b.loss||b.model.cy-a.model.cy);
}
