import {caseError} from './blum-case.mjs';
import {angleLimit,clearanceSession,viewingDoor,viewingDoorLabel} from './wardrobe-clearance.mjs';
import {frameInfo} from './modus-frame.mjs';
import {approachGaps,accessMessages,plateAxes,rodAxes} from './room-access.mjs';
import {grainIssues} from './part-grain.mjs';
import {mountedPlan} from './modus-runs.mjs';
import {integralFront,pullBoxes,workshopFronts,machineBoxes} from './kitchen-openings.mjs?v=20261210-loft-hardware';
import {productionParts,productionHardware,bounds,overlaps,elevation,rotateXZ,placementError,dimensionError,kitchenRuns,kitchenSettings,tallShelfAdjustment} from './furniture-core.mjs';
import {finishError,resolvedPanels,resolvedFinishError} from './wall-finishes.mjs';
import {modulePriceBreakdown,kitchenPriceBreakdown} from './pricing.mjs';
import {roomError,featureBox,FEATURES,roomDoorPose} from './room-plan.mjs';
import {openingAlerts} from './panel-opening-hardware.mjs';
import {blankNativeItem} from './blanks-native.mjs';
import {msPlan} from './modus-ms161.mjs';
import {blankMaterialError} from './blanks-model.mjs';
import {installationIssues} from './module-installation.mjs?v=20261212-assist';
import {nativeCarcassJoints} from './carcass-joints.mjs?v=20261212-assist';
import {executionDraftReasons} from './special-executions.mjs';

const rectangle=b=>[{x:b.minX,z:b.minZ},{x:b.maxX,z:b.minZ},{x:b.maxX,z:b.maxZ},{x:b.minX,z:b.maxZ}];
const extent=points=>({minX:Math.min(...points.map(p=>p.x)),maxX:Math.max(...points.map(p=>p.x)),minZ:Math.min(...points.map(p=>p.z)),maxZ:Math.max(...points.map(p=>p.z))});
const vertical=(a,b)=>a.minY<b.maxY-.5&&a.maxY>b.minY+.5;
const isFiller=item=>item.kitchen_trim||/:(?:corner-(?:strip-|filler)|trim-(?:left|right))/.test(item.item_id);
// Separating-axis test avoids false positives at corners of rotated doors.
export function polygonsOverlap(a,b,tolerance=.5){
  for(const polygon of [a,b])for(let i=0;i<polygon.length;i++){
    const p=polygon[i],q=polygon[(i+1)%polygon.length],dx=q.x-p.x,dz=q.z-p.z,n=Math.hypot(dx,dz);if(!n)continue;
    const axis={x:-dz/n,z:dx/n},aa=a.map(v=>v.x*axis.x+v.z*axis.z),bb=b.map(v=>v.x*axis.x+v.z*axis.z);
    if(Math.max(...aa)<=Math.min(...bb)+tolerance||Math.max(...bb)<=Math.min(...aa)+tolerance)return false;
  }
  return true;
}
function hull(points){
  const sorted=points.slice().sort((a,b)=>a.x-b.x||a.z-b.z),cross=(o,a,b)=>(a.x-o.x)*(b.z-o.z)-(a.z-o.z)*(b.x-o.x);
  const half=values=>{const out=[];for(const p of values){while(out.length>1&&cross(out.at(-2),out.at(-1),p)<=0)out.pop();out.push(p);}return out;};
  return [...half(sorted).slice(0,-1),...half(sorted.reverse()).slice(0,-1)];
}
function world(points,it){return points.map(p=>{const v=rotateXZ(p.x,p.z,it.rotation||0);return{x:v.x+it.x,z:v.z+it.z};});}
function liftEnvelope(pivot,shape,angle,height){
  const radians=angle*Math.PI/180, sin=Math.sin(radians),cos=Math.cos(radians);
  const {minX,maxX,minZ,maxZ}=extent(shape.polygon), ys=[],zs=[];
  for(const y of [shape.y.minY,shape.y.maxY])for(const z of [minZ,maxZ]){
    const dy=y-height-pivot.y,dz=z-pivot.z;
    ys.push(height+pivot.y+dy*cos+dz*sin);
    zs.push(pivot.z-dy*sin+dz*cos);
  }
  return {minX,maxX,minZ:Math.min(...zs),maxZ:Math.max(...zs),minY:Math.min(...ys),maxY:Math.max(...ys)};
}
function solidFeatures(room){
  const doors=(room.features||[]).filter(f=>f.kind==='door'&&f.door_leaf).map(f=>{
    const {x,z,y,yaw,thickness,width,height}=roomDoorPose(f,room),c=Math.cos(yaw),s=Math.sin(yaw);
    const polygon=rectangle({minX:-width/2,maxX:width/2,minZ:-thickness/2,maxZ:thickness/2})
      .map(p=>({x:x+c*p.x+s*p.z,z:z-s*p.x+c*p.z}));
    return {...extent(polygon),minY:y-height/2,maxY:y+height/2,id:f.id,polygon,
      name:(f.label||'Межкомнатная дверь')+' · '+f.door_leaf.angle+'°'};
  });
  return doors.concat((room.features||[]).filter(f=>f.projection>0&&!['window','door'].includes(f.kind)).map(f=>{
    const b=featureBox(f,room);return {id:f.id,name:f.label||FEATURES[f.kind]?.[0]||'Объект помещения',
      minX:b.x-b.w/2,maxX:b.x+b.w/2,minZ:b.z-b.d/2,maxZ:b.z+b.d/2,minY:b.y-b.h/2,maxY:b.y+b.h/2};
  }));
}
export function installedPulls(items,room,resolve){
  return items.flatMap(it=>{
    const t=resolve(it),parts=it.module_type==='blank'?[]:productionParts(it,t)??[];
    return [...pullBoxes(it,t?.production,parts),...machineBoxes(it)].map(b=>({...extent(world(rectangle(b),it)),minY:elevation(it,room)+b.minY,maxY:elevation(it,room)+b.maxY,id:it.item_id,group:it.assistant_carcass?.group_id,name:(b.label??'ручка')+' · '+(it.assistant_carcass?.name??it.name)}));
  });
}
function referenceOpening(part,travel,room,obstacles){
  const minZ=part.depth/2;
  const polygon=world(rectangle({minX:-part.width/2,maxX:part.width/2,minZ,maxZ:minZ+travel}),part);
  const floor=elevation(part,room),box={...extent(polygon),minY:floor,maxY:floor+part.height};
  const obstacle=obstacles.find(other=>vertical(box,other)&&overlaps(box,other)&&polygonsOverlap(polygon,other.polygon??rectangle(other)));
  if(obstacle)return 'объект «'+obstacle.name+'»';
  return polygon.some(p=>Math.abs(p.x)>room.width/2+.5||Math.abs(p.z)>room.depth/2+.5)?'стену помещения':null;
}
export function openingCheck(it,template,items,room,parts=productionParts(it,template)||[],handles=installedPulls(items,room,item=>({production:globalThis.MF_FURNITURE_CORE.PRODUCTION_MODELS[item.bazis_id]}))){
  const own=it.assistant_carcass?.group_id;
  if(own&&viewingDoor(it)&&frameInfo(it.blank_front_frame)){
    const motion={id:own,degrees:()=>0,externalPulls:handles.filter(h=>h.id!==it.item_id)};
    const session=clearanceSession(items,null,room,motion),limit=angleLimit(it);
    const {degrees,contact}=session.swing(it,0,limit);
    const collisions=[];
    if(contact){
      const extra=session.wallAllowance(it,contact.obstacle,limit);
      const text=contact.moving+' · '+String(degrees).replace('.',',')+'° из '+limit+'° · '+contact.obstacle;
      const tip=extra>0?'Увеличьте зазор у стены минимум на '+extra+' мм или измените сторону открывания.':
        /ручка/i.test(contact.moving+' '+contact.obstacle)?'Сместите ручку по высоте или выберите меньший выступ. Проверьте открывание повторно.':
        'Проверьте положение препятствия, ручку и сторону открывания.';
      collisions.push({kind:'door',target:contact.obstacle,targetId:contact.targetId??null,text,tip,degrees,moving:contact.moving,
        ...(extra>0?{fix:{extra,wall:contact.obstacle.split(' ')[1]}}:{})});
    }
    return {checked:1,collisions,unknown:[]};
  }
  const obstacles=[...items.filter(x=>x.item_id!==it.item_id&&(!own||x.assistant_carcass?.group_id!==own)).map(x=>{
    const filler=isFiller(x);
    return {...bounds(x,room),id:x.item_id,group:x.assistant_carcass?.group_id,name:filler?x.name:x.assistant_carcass?.name??x.name,filler};
  }),
    ...handles.filter(h=>h.id!==it.item_id&&(!own||h.group!==own)),...solidFeatures(room)];
  const collisions=new Map(),unknown=[];let checked=0;
  let appliance='';
  const inspect=(polygon,y,kind,moving)=>{
    const pull=moving?{moving,tip:'Измените отступ или сторону установки ручки. При необходимости выберите менее выступающий профиль.'}:{};
    const prefix=kind+':'+appliance+':';
    for(const point of polygon){
      for(const axis of ['x','z']){
        const half=(axis==='x'?room.width:room.depth)/2,over=Math.abs(point[axis])-half;
        if(!(over>.5))continue;
        const sign=Math.sign(point[axis]),key=prefix+'wall:'+axis+sign;
        const extra=Math.ceil(over);
        if(collisions.get(key)?.fix.extra>=extra)continue;
        const lateral=(axis==='x')===((it.rotation||0)%180===0);
        const edge=(sign>0?'max':'min')+axis.toUpperCase();
        const members=own?items.filter(i=>i.assistant_carcass?.group_id===own):[it];
        const gap=half-Math.max(...members.map(i=>sign*bounds(i,room)[edge]));
        const wall=axis==='x'?(sign>0?'B':'D'):(sign>0?'C':'A');
        collisions.set(key,{kind,...pull,...(appliance?{appliance}:{}),target:'стена помещения',targetId:null,fix:{extra,gap,lateral,wall}});
      }
    }
    const box={...extent(polygon),...y};
    for(const b of obstacles)if(vertical(y,b)&&overlaps(box,b)&&polygonsOverlap(polygon,b.polygon??rectangle(b)))collisions.set(prefix+(b.group||b.id)+':'+b.name,
      {kind,...pull,...(appliance?{appliance}:{}),target:b.name,targetId:b.id,...(b.filler?{targetKind:'filler'}:{})});
  };
  const integral=it.blank_axis==='front'?integralFront(it):null;
  const special=workshopFronts(it,items);
  let fronts=integral?[integral]:special??parts.filter(p=>p.facade&&!p.fixed);
  if(template?.production?.vitrine){
    const side=template.production.vitrine.opening;
    fronts=[{size:{x:it.width-4,y:it.height-104,z:20.5},position:{x:0,y:(it.height+100)/2,z:it.depth/2+12.25},
      hinge_side:side,open_angle:template.production.doors[0].open_angle,pivot:{x:(side==='left'?-1:1)*(it.width/2-2),z:it.depth/2+2}}];
  }
  if(!fronts.length&&!parts.length&&!special)unknown.push('Нет данных о механизмах открывания этого модуля.');
  for(const part of fronts){
    appliance=part.name&&special?part.name:'';
    const {size:s,position:p}=part,y={minY:elevation(it,room)+p.y-s.y/2,maxY:elevation(it,room)+p.y+s.y/2};
    const closed=rectangle({minX:p.x-s.x/2,maxX:p.x+s.x/2,minZ:p.z-s.z/2,maxZ:p.z+s.z/2});
    const movingPulls=(part.grips??pullBoxes(it,template?.production,[part])).map(b=>({moving:b.label,polygon:rectangle(b),y:{minY:elevation(it,room)+b.minY,maxY:elevation(it,room)+b.maxY}}));
    const moving=[{polygon:closed,y},...movingPulls];
    if(part.facade?.kind==='drawer'){
      const travel=part.travel??productionHardware(it,template?.production)?.slide_length_mm;
      if(!Number.isFinite(travel)||travel<=0){unknown.push('Для проверки ящика нужна длина направляющих.');continue;}
      checked++;for(const m of moving){const b=extent(m.polygon);inspect(world(rectangle({...b,maxZ:b.maxZ+travel}),it),m.y,'drawer',m.moving);}continue;
    }
    if(!part.pivot||!['left','right','up','down'].includes(part.hinge_side)||!Number.isFinite(part.open_angle)||part.open_angle<=0){unknown.push('Угол или ось открывания фасада не заданы; проверить механизм вручную.');continue;}
    checked++;
    if(part.hinge_side==='up'||part.hinge_side==='down'){
      const height=elevation(it,room);
      for(const m of moving){
        let previous=liftEnvelope(part.pivot,m,0,height);
        for(let angle=1;angle<=Math.ceil(part.open_angle);angle++){
          const next=liftEnvelope(part.pivot,m,(part.hinge_side==='down'?-1:1)*Math.min(angle,part.open_angle),height);
          const top=Math.max(previous.maxY,next.maxY);
          if(part.hinge_side==='down'&&next.minY<-.5)collisions.set('floor:'+appliance,{kind:'door',target:'пол',targetId:null,appliance});
          if(top>room.height+.5)collisions.set('door:ceiling',{kind:'door',target:'потолок',targetId:null});
          inspect(hull([...world(rectangle(previous),it),...world(rectangle(next),it)]),
            {minY:Math.min(previous.minY,next.minY),maxY:top},'door',m.moving);
          previous=next;
        }
      }
      continue;
    }
    const polygonAt=(shape,degrees)=>{
      const a=degrees*Math.PI/180*(part.hinge_side==='left'?1:-1),c=Math.cos(a),s=Math.sin(a),v=part.pivot;
      return world(shape.map(p=>({x:v.x+(p.x-v.x)*c-(p.z-v.z)*s,z:v.z+(p.x-v.x)*s+(p.z-v.z)*c})),it);
    };
    for(const m of moving){
      let previous=polygonAt(m.polygon,0);
      for(let angle=1;angle<=Math.ceil(part.open_angle);angle++){
        const next=polygonAt(m.polygon,Math.min(angle,part.open_angle));inspect(hull([...previous,...next]),m.y,'door',m.moving);previous=next;
      }
    }
  }
  return {collisions:[...collisions.values()],unknown:[...new Set(unknown)],checked};
}

// Many saved hoods have the generic wall-swing cabinet name. Keep the
// original name for navigation and identify the hood in the report only.
function openingName(it){
  const g=it.assistant_carcass,name=g?.name||it.name;
  return g?.spec.kitchenHood&&!/вытяж/i.test(name)?name+' · вытяжка ВМД2':name;
}

export function kitchenOpeningReport(items,room,template){
  const handles=installedPulls(items,room,template),result={checked:0,hits:[],unknown:[],modules:new Map()};
  for(const it of items){
    if(it.blum_case||it.modus_ms161||it.modus_partition||it.modus_pa02)continue;
    if(it.module_type==='blank'&&(!it.assistant_carcass?.spec.kitchenModel&&!frameInfo(it.blank_front_frame)||
       it.blank_axis!=='front'&&!machineBoxes(it).length))continue;
    const t=template(it),parts=productionParts(it,t)||[],r=openingCheck(it,t,items,room,parts,handles);
    const owner=it.assistant_carcass?.group_id??it.item_id;
    const info={id:it.item_id,name:openingName(it),owner};
    const module=result.modules.get(owner)??{name:info.name,checked:0};
    module.checked+=r.checked;result.modules.set(owner,module);result.checked+=r.checked;
    for(const c of r.collisions){
      const what=c.appliance||(c.kind==='drawer'?'Выдвижение':
        viewingDoor(it)?viewingDoorLabel(it)+' · до '+angleLimit(it)+'°':'Открывание');
      const target=c.fix?.wall&&c.fix.extra>0?'стена '+c.fix.wall+' · не хватает '+c.fix.extra+' мм':c.target;
      result.hits.push({...info,kind:c.kind,targetId:c.targetId,fix:c.fix,tip:c.tip,moving:c.moving,text:c.text??(what+' · '+(c.moving?c.moving+' · ':'')+target)});
    }
    result.unknown.push(...r.unknown.map(text=>({...info,text})));
  }
  return result;
}
export function checkProject(scene,{template,material=()=>null,priceList=null,estimate=null}){
  const issues=[],items=scene.items||[],room=scene.room;
  const add=(code,severity,message,it=null,detail='',fix)=>issues.push({id:code+':'+(it?.item_id||'project')+':'+issues.length,
    code,severity,message,detail,...(fix?{fix}:{}),itemId:it?.item_id||null,name:it?.assistant_carcass?.name||it?.name||'Проект'});
  try{
   for(const issue of mountedPlan(items).warnings)add('modus-row','warning',issue.message,issue.item,'Откройте настройки профиля Modus.');
  }catch(e){add('modus-row','error',e.message);}
  if(!items.length)add('empty','warning','В проекте ещё нет модулей.');
  const re=roomError(room);if(re)add('room','error',re);
  for(const issue of grainIssues(items,material))add('grain-group','error',issue.message,issue.item,'Отметьте фасады заново в деталировке или разделите группу.');
  if(room.setup_complete!==true)add('survey','warning','Подтвердите размеры помещения в замере.');
  if(room.survey==null)add('survey-detail','info','Расположение выступов и коммуникаций не подтверждено замером.');
  if(room.measurements?.walls.length&&!room.measurements.confirmation)
    add('survey-confirmation','warning','Подробный замер стен и проёмов ещё ждёт подтверждения замерщика.');
  const plinthPlans=globalThis.MF_ACCESSORIES?.plans(scene,material)||[];
  for(const issue of installationIssues(scene,plinthPlans))add(issue.code,issue.severity,issue.message,issue.item,'',issue.fix);
  const dividers=new Map();
  for(const {item,message} of openingAlerts(items))
   add('cutout-hardware','warning',message,item,'Откройте «Обработка детали» и выберите вырез. Сверьте паз, кромку и присадку на чертеже.');
  for(const item of items){
    const group=item.assistant_carcass;
    if(!group?.spec||!(group.spec.sections>1||group.spec.joints||group.spec.front||
      group.spec.rods?.length||group.spec.surround?.upper?.rods?.length))continue;
    if(!dividers.has(group.group_id))dividers.set(group.group_id,[]);
    dividers.get(group.group_id).push(item);
  }
  for(const parts of dividers.values()){
    try{
      const joints=nativeCarcassJoints(parts);
      if(!re&&parts[0]?.assistant_carcass?.spec?.front){
        try{joints.push(...plateAxes(parts));}
        catch(error){add('drill-check','warning','Проверьте доступ к ответным планкам.',parts[0],error.message);}
      }
      if(!re){
        try{joints.push(...rodAxes(parts));}
        catch(error){add('drill-check','warning','Проверьте доступ к держателям штанг.',parts[0],error.message);}
      }
      if(!re&&joints.length){
        const warnings=accessMessages(approachGaps(items,room,parts,joints));
        for(const issue of warnings)add('fastener-access','warning',issue.message,issue.item,'Уточните длину инструмента в окне «Доступ к крепежу».');
      }
    }catch(error){
      if(!(parts[0]?.assistant_carcass?.spec?.sections>1))continue;
      const conflict=error.drillConflict;
      if(conflict)add('opposing-drill','error',error.message,parts.find(i=>i.item_id===conflict.id),'',conflict);
      else add('drill-check','warning','Проверьте присадку вручную.',parts[0],error.message);
    }
  }
  for(const stock of estimate?.stockConflicts??[]){
    const item=items.find(i=>i.item_id===stock.itemId);
    if(item)add('stock-size','error',stock.name+' · деталь выходит за габариты листа.',item,
      stock.worktop?.message??'Размер заготовки '+stock.length+' × '+stock.width+' мм. После обрезки доступно '+stock.usableLength+' × '+stock.usableWidth+' мм.',stock);
  }
  const handles=installedPulls(items,room,template);
  let mechanisms=0;
  for(const it of items){
    const t=template(it),parts=productionParts(it,t,material),dim=dimensionError(it,t),placement=placementError(it,items,room);
    if(it.kitchenGolaReview)add('gola-review','warning','Согласуйте исполнение Gola и присадку до изготовления.',it);
    if(dim)add('dimensions','error',dim,it);
    if(placement)add('placement','error',placement,it);
    for(const b of solidFeatures(room))if(overlaps(bounds(it,room),b))add('room-object','error','Модуль пересекает объект: '+b.name,it);
    if(it.blum_case){
      try{const msg=caseError(it,items,room);if(msg)add('angled-door','error',msg,it);}
      catch(error){add('dimensions','error',error.message,it)}
      continue;
    }
    if(it.modus_pa02){
      try{
        const plan=globalThis.MF_PA02.paPlan(it.width,it.height,it.depth,it.modus_pa02);
        for(const hint of plan.warnings)add('dimensions','warning',hint,it);
        add('pa02-mount','warning','До монтажа сверьте крепления и высоту опор PA 02 по месту.',it);
      }catch(error){add('dimensions','error',error.message,it)}
      continue;
    }
    if(it.modus_partition){
      try{
        const plan=globalThis.MF_MODUS_PARTITION.partitionPlan(it.width,it.height,it.modus_partition);
        if(plan.D!==it.depth)throw Error('Проверьте глубину перегородки.');
        for(const hint of plan.warnings)add('dimensions','warning',hint,it);
        add('modus-closer','warning','Проверьте нагрузку на основание и фактическую массу дверей.',it,
          'Механизмы показаны схематично. Сверьте крепления с монтажной картой Modus.');
      }catch(error){add('dimensions','error',error.message,it)}
      continue;
    }
    if(it.modus_ms161){
      try{
        const plan=msPlan(it.width,it.height,it.modus_ms161);
        if(plan.system!=='off')add('modus-closer','warning','Проверьте фактический вес и монтаж доводчиков '+plan.system+'.',it,
          'Механизмы показаны схематично. Регулировка и присадка по инструкции Modus.');
      }catch(error){add('dimensions','error',error.message,it)}
      continue;
    }
    const blank=it.module_type==='blank';
    const glass=blank&&it.blank_shelf&&!it.blank_shelf.startsWith('board/');
    let needed;
    if(blank)needed=glass||it.blank_front_frame||it.blank_front_material?[]:[{name:it.name,material:{variant_id:it.body_variant_id}}];
    else if(parts)needed=parts.filter(p=>p.type==='panel'&&!p.optical_material);
    else needed=[{name:'Корпус',material:{variant_id:it.body_variant_id}},...(it.layout==='niche'?[]:[{name:'Фасад',material:{variant_id:it.front_variant_id}}])];
    const missing=needed.filter(p=>!p.material?.variant_id),unresolved=needed.filter(p=>p.material?.variant_id&&!material(p.material.variant_id));
    const backForReview=missing.filter(p=>p.role==='back'&&(t?.production?.modern||t?.production?.wall_special));
    for(const part of backForReview)missing.splice(missing.indexOf(part),1);
    if(backForReview.length)add('material-back-review','warning','Материал задней стенки уточнит менеджер.',it,
      'Требуемая толщина: '+[...new Set(backForReview.map(p=>p.thickness+' мм'))].join(', ')+'. В заказе материал останется неназначенным до проверки.');
    if(missing.length)add('material','error','Не назначен материал: '+[...new Set(missing.map(p=>p.name))].join(', ')+'.',it);
    if(unresolved.length)add('material-unavailable','warning','Материал назначен, но не найден в доступном каталоге.',it,[...new Set(unresolved.map(p=>p.name))].join(', '));
    if(estimate){
      const module=estimate.modules?.find(row=>row.id===(it.assistant_carcass?.group_id??it.item_id));
      if((module?.missing??estimate.missing)>0)add('price','warning','Цена модуля рассчитана частично.',it,'Откройте смету, чтобы увидеть позиции для уточнения.');
    }else{
      const price=modulePriceBreakdown(it,t,material,priceList);
      const missingPrices=[['Материалы',price.sheetMaterials],['Фурнитура',price.hardware],['Операции',price.operations],['Кромка',price.edging],['Дополнения',price.extras]]
        .map(([label,rows])=>[label,rows.filter(r=>r.status!=='PRICED').length]).filter(([,n])=>n).map(([label,n])=>label+' ('+n+')');
      if(price.totals.saleMinor===null)add('price','warning','Цена модуля не рассчитана полностью.',it,
        missingPrices.length?'Не заполнены цены или правила расчёта: '+missingPrices.join(', ')+'.':'Проверьте наценку и правила расчёта.');
    }
    if(blank){
      if(!missing.length&&!unresolved.length){
        const stock=material(it.body_variant_id),mismatch=blankMaterialError(it,stock);
        if(mismatch)add('material-thickness','error',mismatch,it);
        else try{blankNativeItem(it,stock);}catch(error){add('native-source','warning',error.message,it);}
      }
    }else if(!it.bazis_id||!it.bazis_file||!it.bazis_sha256)add('native-source','warning','Нет исходного фрагмента: модуль не попадёт в автоматическую сборку БАЗИС.',it);
    else if(t?.id!==it.bazis_id||t.source_sha256!==it.bazis_sha256)add('native-identity','warning','Исходный фрагмент отличается от текущего каталога. Проверьте файл перед передачей в БАЗИС.',it);
    const adjustment=t?.production?.wall_special?.fixed_native?globalThis.MF_WALL_SPECIAL.adjustment(it):
      t?.production?.vitrine?globalThis.MF_VITRINE.adjustment(it):tallShelfAdjustment(it,t?.production);
    if(adjustment?.requires_manual_native_adjustment)add('native-adjustment','warning',adjustment.note||'Полки нужно уточнить в БАЗИС.',it);
    const k=kitchenSettings(it);
    if(k&&t?.production&&k.legHeightMm!==t.production.base_height)add('native-legs','warning','Высота ножек изменена: проверить опоры и положение корпуса в БАЗИС.',it);
    if(blank&&it.blank_axis!=='front'&&!machineBoxes(it).length)continue;
    const opening=openingCheck(it,t,items,room,parts||[],handles);mechanisms+=opening.checked;
    for(const hit of opening.collisions){
      if(hit.text){
        add('modus-opening','warning',hit.text,it,hit.tip);
        continue;
      }
      const path=hit.moving?'Траектория · '+hit.moving:hit.appliance?'Открывание · '+hit.appliance:hit.kind==='drawer'?'Зона выдвижения шуфляды':'Траектория фасада';
      add(hit.targetKind==='filler'?'opening-filler':'opening',hit.targetKind==='filler'?'error':'warning',
        hit.targetKind==='filler'?path+' пересекает бленду «'+hit.target+'».':path+' пересекает объект «'+hit.target+'».',it,
        hit.tip?hit.tip:hit.kind==='drawer'?'Запас пространства рассчитан по длине направляющей. Уточните фактический ход.':'Проверено движение от закрытого положения до заданного угла.',
        {kind:hit.kind,target:hit.target,...hit.fix});
    }
    for(const text of opening.unknown)add('opening-unknown','info',text,it);
  }
  const drafts=new Set();
  for(const item of items){
    const draft=item.draft_execution,group=item.assistant_carcass?.group_id;
    if(!draft||drafts.has(group??item.item_id))continue;
    drafts.add(group??item.item_id);
    add('draft-execution','error',executionDraftReasons[draft.kind],item);
    if(!group||!['corner-mechanism','laundry'].includes(draft.kind))continue;
    const surrounding=items.filter(part=>part.assistant_carcass?.group_id!==group)
      .map(part=>({...bounds(part,room),name:part.assistant_carcass?.name??part.name}));
    const obstacles=[...surrounding,...handles.filter(p=>p.group!==group),...solidFeatures(room)];
    if(draft.kind==='corner-mechanism'){
      const face=items.find(part=>part.item_id===group+':mechanism-face');
      if(!face)continue;
      if(draft.opening_clearance===0){add('draft-opening','error','Перед выдвижным фасадом нет свободного места.',face);continue;}
      const hit=referenceOpening(face,draft.opening_clearance,room,obstacles);
      if(hit)add('draft-opening','error','Зона выдвижения фасада пересекает '+hit+'.',face);
      continue;
    }
    for(const [key,openDefault,label] of [['washer',1073,'Стиральная машина'],['dryer',1096,'Сушильная машина']]){
      const appliance=items.find(part=>part.item_id===group+':laundry-'+key);
      if(!appliance)continue;
      const travel=(draft[key+'_open_depth']??openDefault)-draft[key+'_closed_depth'];
      if(!Number.isFinite(travel)||travel<=0)continue;
      const hit=referenceOpening(appliance,travel,room,obstacles);
      if(hit)add('laundry-door-clearance','error',label+' · зона открытого люка '+travel+' мм пересекает '+hit+'.',appliance,
        'Проверен свободный объём перед техникой по введённым габаритам.');
    }
  }
  const runs=kitchenRuns(items,room,material),assemblies=globalThis.MF_COUNTERTOPS.assemblies(runs);
  for(const a of assemblies){
    const it=items.find(i=>a.members.includes(i.item_id));
    const fragments=runs.flatMap(r=>r.parts).filter(p=>p.countertop_assembly_id===a.id);
    if(fragments.some(p=>!p.material?.variant_id))add('counter-material','error','Не назначен материал одного или нескольких участков столешницы.',it);
    const joints=Math.max(a.joint_count,a.parts.length-1);
    if(joints)add('counter-joint','warning',`Столешница: ${joints} стык(а). Проверьте соединение и согласование с клиентом.`,it,
      a.joint==='euro'?'Выбран еврозапил; операции должны быть учтены в цене.':'Выбрано обычное соединение.');
    if(!a.native_supported)add('counter-native','warning','Столешница требует доработки в БАЗИС.',it,a.native_notes.join(' '));
  }
  for(const p of plinthPlans){
    if(p.error)add('plinth-row','error',p.error);
    else if(!p.material_id)add('plinth-material','error','Не назначен материал цоколя.',items.find(i=>p.members.includes(i.item_id)));
  }
  for(const [list,light]of [[resolvedPanels(scene),false],[scene.wallLights||[],true]])for(const p of list){const error=light?finishError(p,room,true):resolvedFinishError(p,room);if(error)add('wall-finish','error',error);}
  if(!estimate&&(scene.wallPanels?.length||scene.wallLights?.length))add('wall-finish-price','info','Стеновые панели и подсветка показаны для визуализации; в цену и распил не включены.');
  const shared=estimate?[]:kitchenPriceBreakdown(items,room,template,material,priceList,scene.plinths||[]).extras;
  if(estimate?.modules?.find(m=>m.id===null)?.missing || shared.some(r=>r.status!=='PRICED'))add('shared-price','warning','Не полностью рассчитана цена столешниц, цоколей или соединений.');
  issues.sort((a,b)=>({error:0,warning:1,info:2}[a.severity]-{error:0,warning:1,info:2}[b.severity]));
  return {issues,mechanisms,counts:Object.fromEntries(['error','warning','info'].map(s=>[s,issues.filter(i=>i.severity===s).length]))};
}
