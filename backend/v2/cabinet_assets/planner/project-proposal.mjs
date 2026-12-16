import {StateAdapter} from './state-adapter.mjs';
import {selectedCarcass} from './assistant-model.mjs';
import {kitchenFields} from './ai-kitchen.mjs';
import {saveKitchen,applyKitchenFacadeMaterial,materialRole} from './ai-kitchen-project.mjs?v=20261212-smart-wall';
import {carriesWorktop,DEFAULT_MATERIALS,DEFAULT_WORKTOP_ID} from './furniture-core.mjs';
import {metalDrawerSystems} from './workshop-drawer-kits.mjs';

export function proposalAdapter(adapter){
  const state=structuredClone(adapter.state);
  let selected=adapter.selected?.item_id;
  return new StateAdapter({...adapter.bridge,state:()=>state,selected:()=>state.items.find(i=>i.item_id===selected),
    select:id=>{selected=id;},refresh(){}});
}

export function commitProposal(app,state,label){
  app.interaction?.cancel();
  app.history.run(label,()=>{
    const snapshot=app.adapter.snapshot();
    for(const key of ['items','kitchenParameters','plinths','estimateDecisions'])if(key in state)snapshot.scene[key]=state[key];
    if(!state.items.some(it=>it.item_id===snapshot.selectedId)){
      snapshot.selectedId=state.items[0]?.item_id??null;
      snapshot.scene.selected_item_id=snapshot.selectedId;
    }
    app.adapter.restore(snapshot);
  });
  app.sync();
}

function modules(items,models){
  const groups=new Map();
  for(const item of items){
    const meta=item.assistant_carcass;
    if(models.includes(meta?.spec.kitchenModel))groups.set(meta.group_id,meta);
  }
  return [...groups.values()];
}

export function rebuild(adapter,groupId,change){
  adapter.select(adapter.items.find(it=>it.assistant_carcass?.group_id===groupId).item_id);
  const current=selectedCarcass(adapter),spec=current.metadata.spec;
  const top=current.items.find(it=>it.countertopDepthMm!=null);
  const fields=kitchenFields(spec.kitchenModel,spec,adapter.state.kitchenShelfFixing,top?.countertopDepthMm);
  change(fields);
  saveKitchen(adapter,{current,fields});
}

export function priceVariant(adapter,choices){
  const copy=proposalAdapter(adapter);
  for(const choice of choices){
    const {kind,material,groups,system}=choice;
    if(kind==='front'){
      if(!applyKitchenFacadeMaterial(copy,material.variant_id))throw Error('В проекте нет фасадов кухни 18 мм.');
    }else if(kind==='countertop'){
      const targets=copy.items.filter(it=>carriesWorktop(it)&&(!choice.plan||choice.plan.members.includes(it.item_id)));
      if(choice.plan&&(targets.length!==choice.plan.members.length||targets.some(it=>
        !it.assistant_carcass?.spec.kitchenModel||(it.countertopMaterialId??DEFAULT_WORKTOP_ID)!==choice.plan.variant||
        (it.countertopThicknessMm??38)!==Number(material.thickness)))){
        throw Error('Состав столешницы изменился. Откройте расчёт заново.');
      }
      for(const item of targets){
        item.countertopMaterialId=material.variant_id;
        item.countertopStockLengthMm=Number(material.length);
      }
    }else for(const id of groups)rebuild(copy,id,fields=>{
      if(kind==='drawer')fields.drawerSystems=Array(fields.workshop.drawers).fill(system);
      if(kind==='shelf'){
        fields.autoShelves=false;
        fields.shelves--;
        fields.shelfChoices=fields.shelfChoices.slice(0,fields.shelves);
      }
    });
  }
  return copy.state;
}

async function finishes(bridge,family,thickness,preferred,query){
  const result=await bridge.request('/catalogue/materials?q='+encodeURIComponent(query)+'&family='+family+'&thickness='+thickness+'&limit=24');
  const list=result.items.filter(m=>m.variant_id&&Number(m.thickness)===thickness);
  if(preferred&&!query){
    const basic=bridge.material(preferred)??await bridge.request('/catalogue/materials/'+encodeURIComponent(preferred)).catch(()=>null);
    if(Number(basic?.thickness)===thickness)list.unshift(basic);
  }
  const unique=[...new Map(list.map(m=>[m.variant_id,m])).values()];
  for(const m of unique)bridge.cacheMaterial(m);
  return unique;
}

export async function budgetChoices(app,query={}){
  const {items}=app.adapter,choices=[],notes=[];
  const name=m=>[m.name,m.article].filter(Boolean).join(' · ');
  const shelves=modules(items,['base-swing','wall-swing']).filter(({spec})=>spec.shelves>0&&
    !spec.shelfChoices?.[0]?.some(v=>!v.startsWith('board/')));
  if(shelves.length)choices.push({kind:'shelf',groups:shelves.map(m=>m.group_id),
    title:'Наполнение · убрать по одной полке в '+shelves.length+' мод.',detail:shelves.map(m=>m.name+' '+m.spec.width+' мм · '+m.spec.shelves+' → '+(m.spec.shelves-1)).join(', ')});
  const drawers=modules(items,['base-drawer-unit']);
  for(const system of [null,'slimbox','aq-88']){
    const targets=drawers.filter(({spec})=>spec.drawerBanks?.[0]?.faces.some(f=>(f.system??null)!==system));
    if(targets.length)choices.push({kind:'drawer',system,groups:targets.map(m=>m.group_id),
      title:'Шуфляды · '+(metalDrawerSystems[system]?.name??'Деревянный короб'),
      photo:system?'drawer-kit-photos/'+(system==='aq-88'?'aq':'slimbox')+'.webp':'execution-card-images/drawer-drawer-system-ball.webp',
      detail:(system?metalDrawerSystems[system].finish+' · Фото серии':'Шариковые направляющие')+' · '+targets.map(m=>m.name+' '+m.spec.width+' мм').join(', ')});
  }
  const fronts=items.filter(item=>{
    const meta=item.assistant_carcass;
    if(!meta?.spec.kitchenModel||item.blank_thickness_mm!==18)return false;
    return materialRole(item.item_id.slice(meta.group_id.length+1),item)==='front';
  });
  const tops=items.filter(carriesWorktop);
  const thickness=it=>it.countertopThicknessMm??it.worktop_thickness??38;
  const families=[['front','sheet',18,DEFAULT_MATERIALS.body_variant_id]];
  if(tops.length&&tops.every(it=>thickness(it)===thickness(tops[0])))families.push(['countertop','countertop',thickness(tops[0]),DEFAULT_WORKTOP_ID]);
  for(const [kind,family,mm,preferred] of families){
    const front=kind==='front';
    const label=front?'Фасады':'Столешница';
    try{
      const materials=await finishes(app.bridge,family,mm,preferred,query[kind]??'');
      const suitable=materials.filter(m=>{
        if(front)return fronts.some(it=>it.body_variant_id!==m.variant_id);
        return tops.some(it=>it.countertopMaterialId!==m.variant_id)&&tops.every(it=>
          Number(m.width)>=(it.countertopDepthMm??it.assistant_carcass?.spec.kitchenWorktop?.depth??600)&&Number(m.length)>0);
      });
      for(const material of suitable.slice(0,3))choices.push({kind,material,title:label+' · '+name(material),
        detail:front?'Все кухонные фасады 18 мм, включая индивидуальные декоры.':'Все участки · '+[material.length,material.width,mm].join(' × ')+' мм'});
      if(!suitable.length)notes.push(label+' · нет совместимых вариантов по запросу.');
    }catch{notes.push(label+' · каталог временно недоступен.');}
  }
  return {choices,notes};
}

export function proposalPayload(source,state,bridge){
  const materialIdentities={...source.materialIdentities};
  for(const it of state.items)for(const id of [it.body_variant_id,it.front_variant_id,it.countertopMaterialId]){
    if(!id||materialIdentities[id])continue;
    const m=bridge.material(id);
    if(m)materialIdentities[id]={materialId:m.material_id??null,article:m.article??null,manufacturer:m.manufacturer||m.visual_identity?.manufacturer||null};
  }
  return {...source,items:state.items,kitchenParameters:state.kitchenParameters,plinths:state.plinths,materialIdentities};
}
