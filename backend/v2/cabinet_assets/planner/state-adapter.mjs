import {kitchenZ1Default} from './wardrobe-hinge-layout.mjs';
import {sceneCapacity} from './kitchen-workshop.mjs';
import {fitSourceCornerStrips} from './ai-kitchen-project.mjs';
import {fixtureError} from './worktop-fixtures.mjs';
import {resolveBlankBindings,assertRemovable} from './blank-bindings.mjs';
import {applyChanges} from './mobility.mjs';
import {validateBlank,geometryFromBlank,blankMaterialError} from './blanks-model.mjs?v=20261211-corner-plinth';
import {projectBackMount} from './panel-machining.mjs';
import {KITCHEN_PLANNING_DEFAULTS,currentKitchenSetup,projectStockKitchen,startKitchenPlanning} from './kitchen-planning.mjs';
import {fillingClearanceError} from './kitchen-filling-geometry.mjs';
import {refitTrimPlinths} from './wardrobe-plinth-runs.mjs?v=20261211-corner-plinth';
import {sameKitchenTrim} from './kitchen-trims.mjs';
import {KITCHEN_PARAMETERS,sourceHasBack,kitchenGroup,upperWorktopTop,productionParts,sourceOffsets,clone,elevation,mountedItems,tier,isTallModule,heights,dimensionError,placementError,normalizeKitchen,withDefaultMaterials,kitchenSettings,productionShelves,TALL_FAMILY,TALL_GOLA_FAMILY,APPLIANCE_TALL_FAMILY,tallDefaultId} from './furniture-core.mjs';
export class StateAdapter{
  constructor(bridge){this.bridge=bridge;}
  get state(){return this.bridge.state();}
  get items(){return this.state?.items||[];}
  get room(){return this.state?.room||{width:4200,depth:3200,height:2700};}
  get selected(){return this.bridge.selected();}
  get projectId(){return this.bridge.projectId();}
  template(it){return this.bridge.template(it);}
  material(id){return this.bridge.material(id);}
  ensureVisual(id){this.bridge.ensureVisual?.(id);}
  snapshot(){return clone(this.bridge.snapshot());}
  restore(value){this.bridge.restore(clone(value));}
  notify(){this.bridge.refresh();}
  select(id){this.bridge.select(id);}
  status(message){this.bridge.status(message);}
  createDraft(opt){
    const all=this.bridge.catalogue;
    for(const family of [TALL_FAMILY,TALL_GOLA_FAMILY,APPLIANCE_TALL_FAMILY])if(opt.bazis===family.default_id){opt={...opt,bazis:tallDefaultId(this.items,this.selected,family)};break;}
    const t=opt.bazis?all.bazisModules.find(x=>x.id===opt.bazis):opt.template?all.templates[opt.template]:null;
    if(opt.bazis&&!t)throw new Error('Исходный модуль БАЗИС не найден');
    const type=t?.module_type||opt.module||'chest',d=t?.defaults||all.moduleDefs[type];
    if(!d)throw new Error('Шаблон не найден');
    const name=t?.itemName||t?.catalogue_label||t?.label||d.name;
    const number=this.items.filter(x=>x.name===name||x.name.startsWith(name+' ')).length;
    const it={item_id:crypto.randomUUID(),module_type:type,template_id:opt.template||null,
      name:(name+(number?' '+(number+1):'')).slice(0,160),x:0,z:0,rotation:0,
      width:d.w,height:d.h,depth:d.d,layout:d.layout,drawers:d.drawers,base:d.base,handles:'handles',
      body_variant_id:null,front_variant_id:null};
    if(opt.bazis)Object.assign(it,{bazis_id:t.id,bazis_file:t.source_file,bazis_sha256:t.source_sha256,bazis_resize:Boolean(t.resize)});
    if(opt.bazis&&t.production){
      const p=t.production;
      if(p.modern&&(p.modern.family==='fridge'||p.modern.execution!=='handles')||p.wall_special&&p.wall_special.execution!=='handles'||p.tall?.execution==='gola'||p.cargo?.execution==='gola'||p.gola?.execution==='gola'||p.dishwasher?.variant==='gola'||p.upper&&p.upper.execution!=='handles'||p.vitrine||p.open_tall||p.metal_drawers?.opening==='push')it.handles='handleless';
      Object.assign(it,{height:p.body_height+p.base_height,depth:p.scene_depth??it.depth,
        body_height:p.body_height,base_height:p.base_height,worktop_thickness:p.worktop_thickness,doors_open:false});
      it.shelves=clone(productionShelves(it,p));
      // Only new, verified source variants. Keep explicit choices and existing projects intact.
      const source=globalThis.MF_VITRINE?.info(it)??globalThis.MF_WALL_SPECIAL?.info(it);
      if(source?.hardware_items?.some(h=>h.article?.startsWith('70T950A.TL')))it.kitchenVitrineHinge={...kitchenZ1Default};
    }else if(!opt.bazis){
      const base=it.base==='wall'?0:type==='base_cabinet'?100:it.base==='plinth'?80:60;
      Object.assign(it,{body_height:it.height-base,base_height:base,worktop_thickness:type==='base_cabinet'&&it.depth<=750?38:0});
    }
    if(type==='base_cabinet')it.countertopJoint=this.state?.countertopSettings?.joint||'standard';
    const newKitchen=this.room.setup_complete===true&&kitchenGroup(it)&&
      !this.items.some(i=>kitchenGroup(i)||i.assistant_carcass?.spec.kitchenModel);
    const parameters=this.state?.kitchenParameters??(newKitchen?currentKitchenSetup(this)??KITCHEN_PLANNING_DEFAULTS:KITCHEN_PARAMETERS);
    const back=projectBackMount(parameters.back);
    if(back&&!t?.production?.wall_special?.fixed_native&&sourceHasBack(it))it.kitchenBackMount=back;
    const draft=normalizeKitchen(withDefaultMaterials(sourceOffsets(it,parameters)));
    if(!kitchenGroup(it)||parameters.lowerHeight==null)return draft;
    const planned=projectStockKitchen(draft,parameters,this.room,id=>this.material(id));
    if(type==='wall_cabinet'&&this.state.upperMountingRule==='worktop600')
      planned.upper_mount_offset_mm=planned.elevation_mm-upperWorktopTop(planned,this.items)-600;
    return normalizeKitchen(planned);
  }
  persistent(it){const value=clone(it);if(!this.bridge.supportsElevation||!['wall_cabinet','blank','blum_case'].includes(it.module_type))delete value.elevation_mm;return value;}
  insert(it){
    if(!sceneCapacity([...this.items,it]))throw new Error('В одном проекте поддерживается до 100 модулей');
    const next=resolveBlankBindings([...this.items,it]),resolved=next.at(-1);
    if(it.blank_binding){const error=this.validate(resolved,next);if(error)throw Error(error);}
    if(this.room.setup_complete===true&&kitchenGroup(it))startKitchenPlanning(this);
    this.state.items=fitSourceCornerStrips(this,[...this.items,this.persistent(resolved)],[it]);
    this.bridge.select(it.item_id);
  }
  replace(it){if(!this.items.some(x=>x.item_id===it.item_id))return;applyChanges(this,[it]);}
  remove(id){
    if(this.items.some(i=>i.item_id===id&&i.assistant_carcass?.row?.capGroup))throw Error('Сначала разделите общую закладную в разделе «Шкафы вдоль стены».');
    assertRemovable(this.items,id);
    const idx=this.items.findIndex(x=>x.item_id===id),trim=this.items[idx]?.kitchen_trim;
    if(idx>=0){
      const next=this.items.filter(it=>it.item_id!==id&&it.kitchen_trim?.cabinet_id!==id&&
        !(trim&&it.kitchen_trim&&sameKitchenTrim(it.kitchen_trim,trim)));
      this.state.items=trim?refitTrimPlinths(next):next;
    }
    this.bridge.select(this.items[Math.min(idx,this.items.length-1)]?.item_id||null);
  }
  validate(it,items=this.items,{checkMaterial=true}={}){
    if(it.blum_case)return placementError(it,items,this.room);
    if(it.module_type==='blank'){
      const error=validateBlank(it,this.room);if(error)return error;
      const dimensions=geometryFromBlank(Number(it.blank_length_mm),Number(it.blank_width_mm),Number(it.blank_thickness_mm),it.blank_axis,it.blank_ceiling_step);
      if(['width','height','depth'].some(key=>Number(it[key])!==dimensions[key]))return 'Размеры заготовки не соответствуют её ориентации';
      if(checkMaterial&&it.body_variant_id){
        const mismatch=blankMaterialError(it,this.material(it.body_variant_id));if(mismatch)return mismatch;
        if(it.blank_backing_variant_id){
          const second=blankMaterialError(it,this.material(it.blank_backing_variant_id));
          if(second)return 'Второй слой · '+second;
        }
      }
      const metal=it.blank_front_frame&&it.blank_front_frame!=='Z1';
      const fine=metal||it.assistant_carcass?.spec.surround?.cap&&it.item_id.includes(':trim-cap-')||it.assistant_carcass?.spec.kitchenKB?.mount==='bottom'&&it.item_id.endsWith(':bottom');
      const precision=fine?20:it.blank_plinth_joint?8:it.blank_axis==='front'||it.assistant_carcass||it.kitchen_trim?4:2;
      const aligned=v=>fine?Math.abs(v*precision-Math.round(v*precision))<1e-6:Number.isInteger(v*precision);
      if(!aligned(it.x)||!aligned(it.z)||![0,90,180,270].includes(it.rotation))return 'Положение с шагом '+String(1/precision).replace('.',',')+' мм, поворот с шагом 90°';
      return placementError(it,items,this.room);
    }
    const tall=isTallModule(it);
    if(!['width','height'].every(k=>Number.isInteger(it[k]))||!Number.isInteger(it.depth*(tall?2:1))||!['x','z'].every(k=>Number.isInteger(it[k]*(tall?4:2))))return tall?'Ширина и высота — целые мм; глубина — с шагом 0,5 мм, координаты — 0,25 мм':'Размеры — целые миллиметры; координаты — с шагом 0,5 мм';
    if(it.elevation_mm!=null&&(!Number.isInteger(it.elevation_mm)||it.elevation_mm<0))return 'Высота навески — целое неотрицательное число миллиметров';
    if(this.state.upperMountingRule==='worktop600'){
      items=mountedItems([...items.filter(other=>other.item_id!==it.item_id),it]);
      it=items.find(other=>other.item_id===it.item_id);
      for(const upper of items.filter(other=>other.module_type==='wall_cabinet')){
        if(upper.elevation_mm+upper.height>this.room.height)return 'Верх шкафа выходит выше потолка. Уменьшите высоту шкафа.';
        const error=placementError(upper,items,this.room);if(error)return error;
      }
    }
    const worktopError=fixtureError(it);if(worktopError)return worktopError;
    const ruleError=dimensionError(it,this.template(it));if(ruleError)return ruleError;
    const h=heights(it);
    if(h.body_height<150||h.base_height<0||h.base_height>300||h.worktop_thickness<0||h.worktop_thickness>100||
      ['body_height','base_height','worktop_thickness'].some(k=>it[k]!=null&&!Number.isInteger(it[k]))||
      (it.body_height!=null&&it.body_height!==h.body_height))return 'Проверьте высоту корпуса, основания и столешницы';
    const kitchen=kitchenSettings(it);
    if(kitchen&&it.kitchenOffsets){
      const legs=globalThis.MF_FURNITURE_CORE.kitchenLegs(it),z=legs?.map(p=>p.position.z);
      if(z?.length&&(Math.abs(z[1]-z[0])<60||z[1]<z[0]||it.depth/2-z[1]<48))return 'Отступ цоколя выводит опору за корпус или сводит два ряда опор. Укажите другой размер.';
    }
    if(kitchen&&it.kitchenOffsets&&(kitchen.rearServiceGapMm<0||kitchen.rearServiceGapMm>300))return 'Проверьте глубину корпуса и столешницы для выбранного отступа фасада.';
    if(kitchen&&it.base==='wall')return 'Нижний модуль устанавливается на ножки; выберите их высоту в параметрах кухонного ряда';
    if(kitchen&&(![80,100,150].includes(kitchen.legHeightMm)||!Number.isInteger(kitchen.rearServiceGapMm*2)||(it.rearServiceGapMm!=null&&it.rearServiceGapMm!==kitchen.rearServiceGapMm)||
      !Number.isInteger(kitchen.countertopDepthMm)||kitchen.countertopDepthMm<300||kitchen.countertopDepthMm>1200||
      !Number.isInteger(kitchen.countertopStockLengthMm)||kitchen.countertopStockLengthMm<100||kitchen.countertopStockLengthMm>12000||
      kitchen.countertopStockLengthMm!==4100&&!kitchen.countertopMaterialId||
      !Number.isInteger(kitchen.countertopThicknessMm)||kitchen.countertopThicknessMm<12||kitchen.countertopThicknessMm>100))return 'Проверьте ножки, задний зазор и размеры столешницы';
    if(it.kitchenBackMount||it.kitchenFilling?.backMount){
      if(it.kitchenBackMount&&!sourceHasBack(it))return 'У этого корпуса нет задней стенки под ХДФ.';
      try{
        const parts=productionParts(it,this.template(it));
        if(!parts)return 'Не найдены детали нижнего корпуса.';
        const issue=fillingClearanceError(it,parts);if(issue)return issue;
      }catch(e){return e.message;}
    }
    const production=this.template(it)?.production;
    if(production?.dryer?.width_step_mm&&it.width%production.dryer.width_step_mm!==0)
      return 'Для сушки ширина модуля должна изменяться шагом '+production.dryer.width_step_mm+' мм';
    if(Array.isArray(it.shelves))for(const shelf of production?productionShelves(it,production):it.shelves){
      const thickness=Number(shelf?.thickness)||18,offset=Number(shelf?.offset_mm);
      if(shelf?.enabled!==false&&(!Number.isInteger(offset*2)||offset<(production?.carcass?.panel_thickness||0)+thickness/2||offset>h.body_height-(production?.carcass?.rail_height||0)-thickness/2))
        return 'Полка выходит за внутреннюю высоту корпуса';
      if(shelf?.enabled!==false&&(it.width-shelf.width_clearance<=0||it.depth-shelf.depth_clearance<=0))return 'Полка не помещается в корпус';
    }
    if(elevation(it,this.room)+h.overall_height_with_worktop>this.room.height)return it.module_type==='wall_cabinet'?'Верх шкафа выходит выше потолка. Уменьшите высоту шкафа.':'Столешница выходит за высоту помещения';
    if(it.modus_pa02)return placementError(it,items,this.room);
    if(it.modus_partition){
      try{
        const p=globalThis.MF_MODUS_PARTITION.partitionPlan(it.width,it.height,it.modus_partition);
        if(it.depth!==p.D||it.height>this.room.height)return 'Проверьте глубину перегородки и высоту проёма.';
      }catch(e){return e.message}
      return placementError(it,items,this.room);
    }
    if(it.modus_ms161){
      if(it.depth!==(Object.values(it.modus_ms161?.returns??{}).some(v=>v==='angle'||v==='strip')?100:80)||![0,90,180,270].includes(it.rotation))return 'У купе глубина 80 мм, с отбойниками 100 мм и поворот с шагом 90°.';
      try{globalThis.MF_MODUS_MS161.msPlan(it.width,it.height,it.modus_ms161)}catch(e){return e.message}
      return placementError(it,items,this.room);
    }
    const t=this.template(it),limits=t?.limits||{w:[300,3000],h:[300,3000],d:[200,1200]};
    for(const [k,axis]of[['width','w'],['height','h'],['depth','d']]){
      const offset=axis==='h'&&kitchen&&production?kitchen.legHeightMm-production.base_height:0;
      const range=limits[axis].map(v=>v+offset);
      if(!Number.isFinite(it[k])||it[k]<range[0]||it[k]>range[1])return 'Допустимый размер: '+range.join('–')+' мм';
    }
    if(![0,90,180,270].includes(it.rotation))return 'Допустим поворот с шагом 90°';
    if(t?.resize===false&&(it.width!==t.defaults.w||it.height!==t.defaults.h||it.depth!==t.defaults.d))return 'Этот модуль БАЗИС имеет фиксированный габарит';
    return placementError(it,items,this.room);
  }
  setElevation(){throw new Error('Отдельная высота навески недоступна в совместимом формате v2');}
}
