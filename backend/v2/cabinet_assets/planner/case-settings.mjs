import {mousePreferences} from './cabinet-workspace.mjs';
import {activeLeafKeys,hingeCatalogue,hingeProduct,settingFor} from './wardrobe-hinge-layout.mjs';
import {standardBuild} from './case-fasteners.mjs';

import {applySizes} from './workshop-rules.mjs';
const caseKeys=['workRules','thickness','back','backThickness','backMount','edging','edgePolicy','edgeThickness','topFit','bottomFit','braceOffset'];
const kitchenKeys={
 case:['profile','surface','plinth','back','upperBack','backOffset','upperBackOffset','edging','lowerEdging','upperEdging'],
 hardware:['lowerHinge','lowerDrawers','upperHanger','lowerHandle','upperHandle','upperKB','lowerKB','tallKB','tallHandle','penalLowerHandle'],
 joints:[]
};
const ends=['topFit','bottomFit'],tiers=['lower','upper','tall'];
const copy=(source,keys)=>structuredClone(Object.fromEntries(keys.filter(k=>source?.[k]!=null).map(k=>[k,source[k]])));
const without=(s,keys)=>copy(s,Object.keys(s).filter(k=>!keys.includes(k)));
export function kitchenSettingsFor(p,part){
 const result=copy(p,kitchenKeys[part]);
 if(part!=='hardware'){
  result.builds={};
  for(const tier of tiers){
   const b={...standardBuild(),...p.builds?.[tier]};
   result.builds[tier]=part==='case'?copy(b,ends):without(b,ends);
  }
 }
 return result;
}
export function mergeKitchenSettings(p,part,data){
 if(part==='production'){
  const result=categories.reduce((v,k)=>mergeKitchenSettings(v,k,data[k]),p);
  delete result.standards;
  Object.assign(result,copy(data,['plinthHeight','worktopThickness','frontMaterialId','facadeGaps','standards']));
  return result;
 }
 const result={...without(p,kitchenKeys[part]),...structuredClone(data)};
 if(part!=='hardware'){
  result.builds={};
  for(const tier of tiers){
   const current={...standardBuild(),...p.builds?.[tier]};
   result.builds[tier]={...(part==='case'?without(current,ends):copy(current,ends)),...structuredClone(data.builds[tier])};
  }
 }
 return result;
}
import {categories,prefer,profilePicker} from './production-profile.mjs';
import {standardGaps} from './facade-gaps.mjs';
const preferred=product=>prefer(globalThis.MF_CASE_DEFAULTS,product);
export function kitchenProfile(p){
 const groups=Object.fromEntries(categories.map(k=>[k,kitchenSettingsFor(p,k)]));
 return {...groups,...(p.standards?{standards:structuredClone(p.standards)}:{}),plinthHeight:p.plinthHeight??100,worktopThickness:p.worktopThickness??38,frontMaterialId:p.frontMaterialId,
  facadeGaps:Object.fromEntries(tiers.map(k=>[k,{...standardGaps,...p.facadeGaps?.[k]}]))};
}
export function productProfile(f){
 const groups=Object.fromEntries(categories.map(k=>[k,collectSettings(f,k)]));
 if(f.facadeGaps)groups.facadeGaps=structuredClone(f.facadeGaps);
 return groups;
}
export function newKitchenSettings(base){
 return applySizes(preferred('kitchen').reduce((p,d)=>mergeKitchenSettings(p,d.part,d.settings),structuredClone(base)));
}

export function productOf(ui){
 return ui.isDesk?'desk':ui.isDresser?ui.preset==='bedside'?'bedside':'dresser':ui.isCoupe?'coupe':'wardrobe';
}
export function collectSettings(f,part){
 if(part==='case')return {...copy(f,caseKeys),back:!!f.back};
 if(part==='joints'){
  const joints=f.joints??(f.desk?{top:'cam_dowel',bottom:'none'}:standardBuild());
  return structuredClone({joints,assembly:f.assembly??{},dividerJoints:f.dividerJoints??[],drawerFixing:f.drawerFixing??'confirmat'});
 }
 const hinges={},handleGroups={},systems={...f.savedSystems};
 for(const k of Object.keys(f.handleGroups??{}))handleGroups[k]=copy(f.handleGroups[k],['article','floorHeight','install']);
 if(f.front&&!f.dresser)for(const key of activeLeafKeys(f.front)){
  const setting=settingFor(f.front,key),fit=hingeProduct(f.front,key);
  if(!setting.push&&!setting.special&&!fit.frame&&['overlay','half','inset'].includes(fit.kind))hinges[fit.kind]??=setting.article;
 }
 for(const bank of f.drawerBanks??[])if(bank?.faces[0]?.system)systems[bank.kind]=bank.faces[0].system;
 if(f.deskDrawerSystem)systems.external=f.deskDrawerSystem;
 return {feet:structuredClone(f.feet??null),handleGroups,hinges:{...f.savedHinges,...hinges},systems};
}

export function assignHinges(f){
 if(!f.savedHinges||!f.front)return;
 const front=f.front;
 for(const key of activeLeafKeys(front)){
  const old=settingFor(front,key),fit=hingeProduct(front,key);
  const article=f.savedHinges[fit.kind];
  if(!article||!hingeCatalogue[article]||fit.frame||old.push||old.special||old.manual||old.modusFrame)continue;
  if(!front.hinges?.[key])(front.hinges??={})[key]={article};
 }
}
export function useSettings(fields,part,data){
 if(part==='production'){
  const result=categories.reduce((v,k)=>useSettings(v,k,data[k]),fields);
  if(data.facadeGaps)result.facadeGaps=structuredClone(data.facadeGaps);else delete result.facadeGaps;
  return result;
 }
 const f=structuredClone(fields),p=structuredClone(data);
 if(part==='case'){
  const keys=f.desk?['edging','edgePolicy','edgeThickness','workRules']:f.dresser?caseKeys.filter(k=>k!=='topFit'):caseKeys;
  for(const k of keys){delete f[k];if(p[k]!=null)f[k]=p[k];}
 }else if(part==='joints'){
  f.assembly=p.assembly;f.joints=p.joints;f.drawerFixing=p.drawerFixing;
  delete f.dividerJoints;
  if(f.sections>1)f.dividerJoints=Array.from({length:f.sections-1},(_,i)=>p.dividerJoints[i]??{
   top:p.assembly.dividerTop??p.joints.top,bottom:p.assembly.dividerBottom??p.joints.bottom});
 }else{
  if(!f.desk&&f.dresser?.installation!=='wall'){
   if(p.feet)f.feet=p.feet;else delete f.feet;
  }
  f.savedSystems=p.systems;f.savedHinges=p.hinges;
  if(f.dresser&&p.systems?.external){
   for(const bay of f.dresser.bays)if(['drawers','mixed'].includes(bay.kind)&&!bay.drawerSystem&&!bay.rail)
    bay.drawerSystem=p.systems.external;
  }
  if(f.desk)f.deskDrawerSystem=p.systems?.external??null;
  if(!f.coupeMS161&&!f.desk&&!f.dresser){
   for(const [k,g] of Object.entries(p.handleGroups??{})){
    const hand=f.handleGroups?.[k]?.manual??[];
    if(!f.handleGroups?.[k]){
     if(k==='drawers'){
      for(const [slot,bank] of (f.drawerBanks??[]).entries())bank?.faces.forEach((face,i)=>{
       if(face.handle)hand.push('drawer-'+slot+'-'+i+'-face');
      });
     }else for(const id of Object.keys(f.front?.handles??{}))if(id.startsWith('door-upper-')===(k==='upper'))hand.push(id);
    }
    (f.handleGroups??={})[k]={...g,manual:hand};
   }
   for(const [k,setting] of Object.entries(f.front?.hinges??{})){
    const fit=hingeCatalogue[setting.article];
    if(fit&&!fit.frame&&!setting.manual&&!setting.special&&!setting.push&&!setting.modusFrame&&p.hinges?.[fit.kind])
      f.front.hinges[k]={article:p.hinges[fit.kind]};
   }
   assignHinges(f);
  }
 }
 return f;
}
export const newSettings=(ui,fields)=>preferred(productOf(ui)).reduce((f,d)=>useSettings(f,d.part,d.settings),fields);

import {keySettings} from './wardrobe-commands.mjs';
import {installationGapSettings} from './room-niche.mjs';
const endpoint='/constructor-presets';
const names={case:'Конструктив',joints:'Крепёж',hardware:'Фурнитура'};
export function element(tag,text=''){const e=document.createElement(tag);e.textContent=text;return e;}
export function button(text,run){
 const b=element('button',text);b.type='button';b.onclick=run;return b;
}
export function personalBar(parent,bridge,product,get,apply){
 profilePicker(parent,bridge,product,apply);
 const block=element('section');block.className='case-presets';
 block.append(element('strong','Мои настройки'));
 for(const [key,title] of Object.entries(names)){
  const b=button(title,()=>picker(key));b.dataset.casePart=key;b.setAttribute('aria-label','Мои настройки · '+title);block.append(b);
 }
 if(product!=='kitchen')block.append(button('Клавиши',()=>keySettings(parent)));
 block.append(button('Монтажные зазоры',()=>installationGapSettings(parent,bridge)));
 block.append(button('Чертёж и мышь',()=>mousePreferences(parent)));
 parent.append(block);
 function picker(part){
  const dialog=element('dialog');dialog.className='case-picker';dialog.setAttribute('aria-label','Мои настройки · '+names[part]);
  const list=element('select'),name=element('input'),preferred=element('input'),label=element('label'),message=element('p');
  const help=element('p',part==='case'?'Дно, крыша, плита, кромка и задняя стенка. Размеры и наполнение сохранятся.':
   part==='hardware'?['dresser','bedside'].includes(product)?'Опоры и системы новых шуфляд. Ручные назначения сохраняются.':
    product==='desk'?'Система направляющих для шуфляд стола.':
    product==='coupe'?'Опоры и системы новых шуфляд. Настройки раздвижных дверей сохраняются.':
    'Группы ручек, петли, опоры и направляющие. Ручные исключения сохраняются.':'Крепёж соединений, видимые стойки и расположение отверстий.');
  const field=(t,e)=>{const l=element('label',t);e.setAttribute('aria-label',t);l.append(e);return l;};
  message.setAttribute('role','status');name.maxLength=80;name.placeholder='Например, для спальни';
  preferred.type='checkbox';label.append(preferred,' По умолчанию для новых изделий');
  const close=button('Закрыть',()=>dialog.close());
  let rows=[],busy=false;
  const row=()=>rows.find(r=>r.id===list.value);
  const url=r=>endpoint+'/'+encodeURIComponent(r.id)+'?version='+r.version;
  const active=()=>dialog.open&&parent.isConnected;
  function show(e){
   message.textContent=({403:'Нужен доступ к конструктору.',409:'Вариант изменился или достигнут лимит. Откройте список заново.',422:'Проверьте название и параметры изделия.'})[e.status]||e.message||'Не удалось открыть список.';
  }
  async function run(task){
   if(busy)return;
   busy=true;message.textContent='';controls.disabled=true;
   try{await task();}catch(e){show(e);}finally{busy=false;controls.disabled=false;sync();}
  }
  function sync(){
   const selected=!!row();
   for(const b of [use,replace,remove,edit])b.disabled=!selected;
  }
  const marked=element('div');
  function displayRows(id){
   const saved=r=>bookmarked('pattern',r.id);
   const order=[...rows].sort((a,b)=>Number(saved(b))-Number(saved(a)));
   list.replaceChildren(new Option('Новый вариант',''),...order.map(r=>new Option((saved(r)?'★ ':'')+r.name+(r.preferred?' · по умолчанию':''),r.id)));
   list.value=id??'';
  }
  list.onchange=()=>{
   const r=row();name.value=r?.name??'';preferred.checked=!!r?.preferred;message.textContent='';sync();
   marked.replaceChildren();
   if(r)marked.append(star('pattern',r.id,r.name,()=>displayRows(r.id)),' Избранные варианты идут первыми');
  };
  async function load(id){
   const data=await bridge.request(endpoint+'?product='+product+'&part='+part);
   if(!active())return;
   rows=data.items;
   displayRows(id);list.onchange();
   const other=(globalThis.MF_CASE_DEFAULTS??[]).filter(r=>r.product!==product||r.part!==part);
   globalThis.MF_CASE_DEFAULTS=other.concat(rows.filter(r=>r.preferred).map(({settings})=>({product,part,settings})));
  }
  const save=(update,metadata=false)=>run(async()=>{
   if(!name.value.trim())throw Error('Введите название варианта.');
   const r=row(),payload={name:name.value.trim(),part,product,preferred:preferred.checked,settings:metadata?r.settings:get(part)};
   const result=await bridge.request(update?url(r):endpoint,update?'PUT':'POST',payload);
   await load(result.id);
   message.textContent='Сохранено в вашем кабинете.';
  });
  const use=button('Применить вариант',()=>{
   try{if(active()&&row()){apply(part,structuredClone(row().settings));dialog.close();}}catch(e){show(e);}
  });
  const add=button('Сохранить как новый',()=>save(false));
  const edit=button('Изменить имя и выбор по умолчанию',()=>save(true,true));
  const replace=button('Обновить из изделия',()=>{if(confirm('Заменить параметры варианта «'+row().name+'» текущими?'))save(true);});
  const remove=button('Удалить вариант',()=>{const r=row();if(confirm('Удалить вариант «'+r.name+'»?'))run(async()=>{
   await bridge.request(url(r),'DELETE');await load();message.textContent='Вариант удалён. Сохранённые изделия не изменены.';
  });});
  const controls=element('fieldset');
  controls.append(field('Сохранённые варианты',list),marked,use,field('Название варианта',name),label,add,edit,replace,remove);
  dialog.append(element('h2','Мои настройки · '+names[part]),help,controls,message,close);
  document.body.append(dialog);dialog.onclose=()=>dialog.remove();dialog.showModal();
  run(()=>load());
 }
}
import {star,bookmarked} from './favourites.mjs';
