import {assembledWorktopMember,bounds,rotateXZ,sourceProduction} from './furniture-core.mjs';
import {doorHinges} from './wardrobe-hinges.mjs';
import {nicheEnvelope,nichePlacement} from './room-niche.mjs';
import {checkLift,installationBox} from './installation-layout.mjs';

const appliances={dishwasher:'ПММ',oven:'Духовка',microwave:'СВЧ',refrigerator:'Холодильник'};
const dimensions={width:'Ширина',height:'Высота',depth:'Глубина'};
const completeNiche=niche=>niche&&Object.keys(dimensions).every(key=>Number.isFinite(niche[key])&&niche[key]>0);
const finite=value=>Number.isFinite(value);
const format=value=>String(Math.round(value*10)/10);

export function installationKinds(item){
  if(!item||item.kitchen_trim)return {kinds:[],lift:false};
  const source=sourceProduction(item),spec=item.assistant_carcass?.spec,model=spec?.kitchenModel;
  const kinds=[];
  if(source?.dishwasher||model==='base-dishwasher')kinds.push('dishwasher');
  if(source?.constraints?.niche_height_mm||source?.tall?.family==='appliance'||['base-oven','tall-appliance'].includes(model))kinds.push('oven');
  if(source?.tall?.microwave_height_mm||spec?.workshop?.microwave||item.appliance_details?.microwave?.model)kinds.push('microwave');
  if(source?.modern?.family==='fridge'||model==='tall-fridge')kinds.push('refrigerator');
  const upper=spec?.surround?.upper,mezzanine=!!item.kitchenMezzanine||!!upper||model==='wall-loft';
  const lift=!!item.kitchenMezzanine||model==='wall-loft'||upper?.opening==='lift'||
    Boolean(source?.doors?.some(door=>door.hinge_side==='up'||door.side==='up')||source?.carcass?.opening==='lift');
  return {kinds,lift,mezzanine};
}

function moduleRecords(items){
  const indexed=new Map();
  for(const item of items){
    if(item.kitchen_trim)continue;
    const key=item.assistant_carcass?.group_id||item.item_id;
    if(!indexed.has(key))indexed.set(key,[]);
    indexed.get(key).push(item);
  }
  return indexed;
}

function primary(parts){
  return parts.find(item=>item.installation_checks)??parts.find(item=>item.item_id.endsWith(':dishwasher-face'))??parts[0];
}

export function nearestPlinth(item,frontZ,plans){
  const rotation=item.rotation||0,positions=[];
  for(const plan of plans){
    if(plan.error||!plan.position)continue;
    for(const {size,position}of plan.parts||[]){
      const corners=[];
      for(const x of [-size.x/2,size.x/2])for(const z of [-size.z/2,size.z/2]){
        const rotated=rotateXZ(position.x+x,position.z+z,plan.rotation||0);
        corners.push(rotateXZ(plan.position.x+rotated.x-item.x,plan.position.z+rotated.z-item.z,-rotation));
      }
      if(Math.min(...corners.map(point=>point.x))>=item.width/2-.5||Math.max(...corners.map(point=>point.x))<=-item.width/2+.5)continue;
      const edge=Math.max(...corners.map(point=>point.z)),rear=Math.min(...corners.map(point=>point.z));
      // Check the board on the same row, including a return from a neighbouring cabinet.
      if(rear>frontZ+50||edge < -item.depth/2)continue;
      positions.push({setback:frontZ-edge,height:plan.position.y+position.y+size.y/2-(item.elevation_mm||0)});
    }
  }
  return positions.length?{setback:Math.min(...positions.map(row=>row.setback)),height:Math.max(...positions.map(row=>row.height))}:null;
}

function floorDeltas(profile,lo,hi){
  const points=profile.levels.slice().sort((a,b)=>a.offset_mm-b.offset_mm);
  if(points.length<2||hi<points[0].offset_mm||lo>points.at(-1).offset_mm)return [];
  const deltaAt=offset=>{
    const right=points.findIndex(point=>point.offset_mm>=offset),b=points[right],a=points[Math.max(0,right-1)];
    if(a===b)return b;
    const fraction=(offset-a.offset_mm)/(b.offset_mm-a.offset_mm);
    return {floor_delta_mm:a.floor_delta_mm+(b.floor_delta_mm-a.floor_delta_mm)*fraction,
      ceiling_delta_mm:a.ceiling_delta_mm+(b.ceiling_delta_mm-a.ceiling_delta_mm)*fraction};
  };
  return [deltaAt(Math.max(lo,points[0].offset_mm)),deltaAt(Math.min(hi,points.at(-1).offset_mm)),
    ...points.filter(point=>point.offset_mm>lo&&point.offset_mm<hi)];
}

export function measuredCeiling(room,box,wall,maxGap=5){
  const survey=room.measurements;
  if(!survey?.confirmation)return room.height;
  const profile=survey.walls.find(row=>row.wall===wall);
  if(!profile)return room.height;
  const byWall={a:[box.minZ+room.depth/2,box.minX+room.width/2,box.maxX+room.width/2],
    b:[room.width/2-box.maxX,box.minZ+room.depth/2,box.maxZ+room.depth/2],
    c:[room.depth/2-box.maxZ,box.minX+room.width/2,box.maxX+room.width/2],
    d:[box.minX+room.width/2,box.minZ+room.depth/2,box.maxZ+room.depth/2]};
  const [gap,lo,hi]=byWall[wall];
  if(gap>maxGap)return room.height;
  return Math.min(room.height,...floorDeltas(profile,lo,hi).map(point=>room.height+point.ceiling_delta_mm-Math.max(point.floor_delta_mm,0)));
}

function envelope(parts,room){
  const boxes=parts.map(part=>bounds(part,room));
  return {minX:Math.min(...boxes.map(box=>box.minX)),maxX:Math.max(...boxes.map(box=>box.maxX)),
    minZ:Math.min(...boxes.map(box=>box.minZ)),maxZ:Math.max(...boxes.map(box=>box.maxZ)),
    minY:Math.min(...boxes.map(box=>box.minY)),maxY:Math.max(...boxes.map(box=>box.maxY))};
}

export function installationIssues(scene,plans=[]){
  const issues=[],room=scene.room;
  const add=(code,severity,message,item,fix)=>issues.push({code,severity,message,item,...(fix?{fix}:{})});
  for(const parts of moduleRecords(scene.items||[]).values()){
    const item=primary(parts),{kinds,lift,mezzanine}=installationKinds(item),settings=item.installation_checks;
    const group=item.assistant_carcass,spec=group?.spec;
    if(group&&room.measurements?.walls.some(row=>row.niche)){
      const wall=['a','b','c','d'][(group.position.rotation||0)/90];
      const box=installationBox(parts,room),result=nichePlacement(room,wall,box);
      if(result?.problems.length)add('niche-fit','warning','Ниша на стене '+wall.toUpperCase()+' · не хватает места. '+result.problems.join(' · ')+'.',item);
      if(result?.assembly==='lift'){
        const n=room.measurements.walls.find(row=>row.wall===wall).niche;
        const ceiling=Math.min(measuredCeiling(room,box,wall,Infinity),nicheEnvelope(n).top);
        const path=checkLift(room,parts,scene.items,wall,ceiling);
        if(path.problems.length)add('niche-lift','warning','Подъём шкафа на спинке, верх у стены '+wall.toUpperCase()+' · '+path.problems.join(' · ')+'. Сверьте габарит с опорами и порядок сборки.',item);
      }
    }
    if(mezzanine){
      const box=envelope(parts,room),wall=({0:'a',90:'b',180:'c',270:'d'})[item.rotation||0];
      const ceiling=measuredCeiling(room,box,wall,Math.max(5,item.rearServiceGapMm??0)+.5);
      if(item.kitchenMezzanine)box.maxY+=item.kitchenMezzanine.height;
      if(box.maxY>ceiling+.5)add('mezzanine-ceiling','error',
        `Антресоль до ${format(box.maxY)} мм пересекает потолок на отметке ${format(ceiling)} мм.`,item);
    }
    if(spec?.front&&spec.drawerBanks?.some(Boolean)){
      for(const part of parts.filter(part=>part.blank_axis==='front'))try{
        doorHinges(part,parts);
      }catch(error){
        if(!error.hingeConflict)continue;
        add('drawer-hinge','error',error.message,item,{...error.hingeConflict,doorId:part.item_id});
      }
    }
    for(const kind of kinds){
      const rule=settings?.appliances?.[kind],name=appliances[kind];
      if(!rule?.model?.trim()||!rule?.documentation_url?.trim()||!completeNiche(rule.required_niche)){
        add('appliance-layout','info',`${name} · укажите модель, монтажную схему и необходимые размеры ниши.`,item);
        continue;
      }
      let actual=rule.actual_niche,plinth=null;
      if(kind==='dishwasher'){
        const placement=assembledWorktopMember(item,parts)||item;
        const source=sourceProduction(item),frontZ=source?.dishwasher?
          Math.max(...globalThis.MF_ACCESSORIES.parts(item,source).map(part=>part.position.z+part.size.z/2)):
          placement.depth/2+(placement.assemblyFrontProjection??0);
        actual={width:placement.width,height:placement.height,depth:placement.depth};
        plinth=nearestPlinth(placement,frontZ,plans);
        if(plinth){
          if(!finite(rule.plinth_setback)||!finite(rule.plinth_max_height))
            add('dishwasher-plinth-data','info','ПММ · укажите отступ и предельную высоту цоколя из монтажной схемы.',item);
          else if(plinth.setback+.5<rule.plinth_setback||plinth.height>rule.plinth_max_height+.5)
            add('dishwasher-plinth','error',`Фасад ПММ и цоколь · по схеме высота до ${rule.plinth_max_height} мм, отступ от ${rule.plinth_setback} мм. В проекте высота ${format(plinth.height)} мм, отступ ${format(plinth.setback)} мм.`,item,
              {...plinth,minSetback:rule.plinth_setback,maxHeight:rule.plinth_max_height});
        }
      }
      if(!completeNiche(actual))add('appliance-layout','info',`${name} · укажите размеры фактического проёма для сверки со схемой.`,item);
      else{
        const mismatch=Object.entries(dimensions).filter(([axis])=>actual[axis]+.5<rule.required_niche[axis])
          .map(([axis,label])=>label.toLowerCase()+' '+format(actual[axis])+' мм, по схеме от '+rule.required_niche[axis]+' мм');
        if(mismatch.length)add('appliance-niche','error',`${name} · ниша меньше монтажного размера. ${mismatch.join(' · ')}.`,item);
      }
    }
    if(lift){
      const rule=settings?.lift;
      if(!rule?.article?.trim()||!rule?.documentation_url?.trim()||![rule.front_mass_kg,rule.min_mass_kg,rule.max_mass_kg].every(finite))
        add('lift-data','info','Подъёмник · укажите артикул, данные производителя и массу фасада.',item);
      else if(rule.front_mass_kg<rule.min_mass_kg||rule.front_mass_kg>rule.max_mass_kg)
        add('lift-load','error',`Подъёмник ${rule.article} · фасад ${rule.front_mass_kg} кг, допустимый диапазон ${rule.min_mass_kg}–${rule.max_mass_kg} кг.`,item);
    }
  }
  return issues;
}

const node=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
function detailPane(title){const pane=node('details');pane.append(node('summary',title));return pane;}
function field(pane,text,attributes){
  const label=node('label',text),input=Object.assign(node('input'),attributes);label.append(input);pane.append(label);return input;
}
function nicheFields(pane,title,niche){
  const group=node('fieldset');group.append(node('legend',title));pane.append(group);
  const inputs=Object.entries(dimensions).map(([key,label])=>[key,field(group,label+', мм',{
    type:'number',min:1,max:key==='height'?5000:3000,step:1,value:niche?.[key]??'',
  })]);
  return ()=>{
    if(inputs.every(([,input])=>input.value===''))return undefined;
    if(inputs.some(([,input])=>input.value===''||!input.checkValidity()))throw Error('Заполните все три размера ниши.');
    return Object.fromEntries(inputs.map(([key,input])=>[key,input.valueAsNumber]));
  };
}

export class InstallationUI{
  constructor(app){
    this.app=app;this.root=node('section');this.root.className='mf3d-control-card mf-installation';
    document.getElementById('kitchen-controls').before(this.root);
  }
  sync(selected){
    const group=selected?.assistant_carcass?.group_id;
    const item=group?primary(this.app.adapter.items.filter(part=>part.assistant_carcass?.group_id===group)):selected;
    const {kinds,lift}=installationKinds(item);
    const key=JSON.stringify([item?.item_id,kinds,lift,item?.installation_checks,item?.appliance_details]);
    if(this.key===key)return;
    this.key=key;this.root.replaceChildren();this.root.hidden=!kinds.length&&!lift;
    if(this.root.hidden)return;
    this.root.append(node('h3','Монтаж по схеме производителя'));
    for(const kind of kinds)this.appliance(item,kind);
    if(lift)this.lift(item);
  }
  save(item,update){
    try{
      const saved=this.app.adapter.items.find(part=>part.item_id===item.item_id);
      if(!saved)throw Error('Выберите модуль заново.');
      const next=structuredClone(saved.installation_checks||{appliances:{}});update(next);
      this.app.interaction.change('Монтажная схема модуля',()=>{
        this.app.adapter.replace({...saved,installation_checks:next});this.app.bridge.refresh();
      });
    }catch(error){this.app.adapter.status(error.message);}
  }
  appliance(item,kind){
    const saved=item.installation_checks?.appliances?.[kind]||{},reference=item.appliance_details?.[kind];
    const pane=detailPane(appliances[kind]);this.root.append(pane);
    const model=field(pane,'Модель',{maxLength:200,value:saved.model??reference?.model??''});
    const url=field(pane,'Ссылка на монтажную схему',{type:'url',maxLength:500,value:saved.documentation_url??reference?.documentation_url??''});
    const required=nicheFields(pane,'Ниша по схеме производителя',saved.required_niche);
    const actual=kind==='dishwasher'?null:nicheFields(pane,'Фактические размеры ниши',saved.actual_niche);
    const plinth=kind==='dishwasher'?[
      ['plinth_setback',field(pane,'Минимальный отступ цоколя от фасада, мм',{type:'number',min:0,max:500,step:1,value:saved.plinth_setback??''})],
      ['plinth_max_height',field(pane,'Предельная высота цоколя, мм',{type:'number',min:0,max:300,step:1,value:saved.plinth_max_height??''})],
    ]:[];
    this.button(pane,item,()=>({model:model.value.trim(),documentation_url:linkValue(url),required_niche:required(),actual_niche:actual?.(),
      ...Object.fromEntries(plinth.map(([key,input])=>[key,numericValue(input)])),
    }), (next,value)=>{next.appliances[kind]=value;});
  }
  lift(item){
    const saved=item.installation_checks?.lift||{},pane=detailPane('Подъёмник');this.root.append(pane);
    const article=field(pane,'Артикул',{maxLength:100,value:saved.article??''});
    const url=field(pane,'Ссылка на данные производителя',{type:'url',maxLength:500,value:saved.documentation_url??''});
    const masses=[['front_mass_kg','Масса фасада, кг',.01],['min_mass_kg','Минимальная масса по схеме, кг',0],['max_mass_kg','Максимальная масса по схеме, кг',.01]]
      .map(([key,name,min])=>[key,field(pane,name,{type:'number',min,max:100,step:.01,value:saved[key]??''})]);
    this.button(pane,item,()=>{
      const values=Object.fromEntries(masses.map(([key,input])=>[key,numericValue(input)]));
      if(values.min_mass_kg>values.max_mass_kg)throw Error('Нижний предел массы выше верхнего.');
      return {article:article.value.trim(),documentation_url:linkValue(url),...values};
    },(next,value)=>{next.lift=value;});
  }
  button(pane,item,read,update){
    const save=node('button','Сохранить монтажные данные');save.type='button';pane.append(save);
    save.onclick=()=>this.save(item,data=>update(data,read()));
  }
}

function numericValue(input){
  if(!input.checkValidity())throw Error('Проверьте числовое значение в монтажной схеме.');
  return input.value===''?undefined:input.valueAsNumber;
}

function linkValue(input){
  if(!input.value.trim())return '';
  if(!input.checkValidity()||!/^https?:\/\//i.test(input.value.trim()))throw Error('Укажите ссылку на документ производителя.');
  return input.value.trim();
}
