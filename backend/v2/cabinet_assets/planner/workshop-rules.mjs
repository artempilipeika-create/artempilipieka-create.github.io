import {projectBackMount} from './panel-machining.mjs';
import {plinthFeet} from './plinth-options.mjs';
import {hingeCatalogue} from './wardrobe-hinge-layout.mjs';

export const tiers={lower:'Нижние тумбы',upper:'Верхние шкафы',tall:'Пеналы',loft:'Антресоли'};
export const tierOf=id=>id==='wall-loft'?'loft':id.startsWith('base-')?'lower':id.startsWith('tall-')?'tall':'upper';
export const basic16=['base-swing','base-sink','wall-swing','tall-storage','tall-open'];
const metal=['legrabox','aq','slimbox','slimbox-push'];
export const isMetal=family=>metal.includes(family);
export const defaultHdf={layout:'row',thickness:3,width:4,depth:5,offset:18,above:'auto',below:false};
export const defaultShelfRule={gap:1,setback:5,fixing:'module',count:4,front:37,rear:37};
export const defaultDrawerRule={family:'module',side:0,length:0,fixing:'auto',clearance:10};
export function applySizes(p){
 const r=p.standards;if(!r)return p;
 if(r.lower?.height)p.lowerHeight=r.lower.height+(p.plinthHeight??100)+(p.worktopThickness??38);
 if(r.apron)p.apron=r.apron;
 if(r.loft?.height){
  p.upperLevelMode??='ceiling';
  p.upperMezzanine={height:r.loft.height,projection:r.projection??0};
 }else if(p.upperMezzanine&&r.projection!=null)p.upperMezzanine={...p.upperMezzanine,projection:r.projection};
 if(r.upper?.height){
  p.upperLevelMode='height';p.upperTop='open';p.upperHeight=r.upper.height;
  p.upperLine=p.lowerHeight+p.apron+p.upperHeight+(p.upperMezzanine?.height??0);
 }
 return p;
}
export function boardRequests(standards){
 const result=new Map();
 for(const tier of Object.keys(tiers)){
  const t=standards?.[tier];if(!t)continue;
  const add=(id,mm)=>{
   if(!id)return;
   if(result.has(id)&&result.get(id)!==mm)throw Error('Для одного материала указаны разные толщины.');
   result.set(id,mm);
  };
  if(t.body)add(t.body.id,t.body.thickness);
  if(t.rear)add(t.rear.material,t.rear.thickness);
  if(t.drawer)add(t.drawer.bottom,isMetal(t.drawer.family)?16:t.drawer.family.startsWith('prime')?18:3);
 }
 return result;
}
export async function fetchBoards(bridge,standards){
 for(const [id,mm] of boardRequests(standards)){
  let card=bridge.material(id);
  if(!card){card=await bridge.request('/catalogue/materials/'+encodeURIComponent(id));bridge.cacheMaterial(card);}
  if(!card||Number(card.thickness)!==mm)throw Error('Проверьте материал '+mm+' мм в вашем стандарте. Карточка недоступна или её толщина изменилась.');
 }
}
export function mountFromRule(r,current){
 const b=r.layout==='row'?current:projectBackMount(r.layout,r.offset);
 if(!b)return null;
 if(r.width<r.thickness)throw Error('Ширина паза меньше толщины задней стенки.');
 return {...b,width:r.width,depth:r.depth};
}
export function setRear(fields,r){
 if(!r||r.layout==='module')return;
 if(fields.id==='tall-appliance'){
  fields.workshop={...fields.workshop,upperBack:r.above,lowerBack:r.below};
  return;
 }
 if(r.layout==='board'){
  fields.backThickness=r.thickness;fields.backMount=null;
 }else{
  delete fields.backThickness;
  fields.backMount=mountFromRule(r,fields.backMount);
 }
}
export function pickShelf(values,fixing){
 if(!values||!fixing||fixing==='module')return values;
 return values.map(v=>v?.startsWith('board/')?'board/'+fixing:v);
}
export function applyTier(f,p,original,previous){
 const tier=tierOf(f.id),rules=p.standards?.[tier]??{},old=previous?.standards?.[tier];
 const inherits=k=>!f.kitchenOverrides?.includes(k)&&!(k==='drawers'&&f.kitchenOverrides?.includes('drawerRule'));
 const local=structuredClone(original.workRules??{});
 const wall=tier==='upper'||tier==='loft';
 if(inherits('depth')&&rules.depth&&tier!=='loft')f.depth=rules.depth;
 if(inherits('height')&&rules.height&&['tall','loft'].includes(tier))f.height=rules.height;
 if(inherits('worktopDepth')&&tier==='lower'&&p.standards?.worktopDepth)f.worktopDepth=p.standards.worktopDepth;
 if(rules.foot&&inherits('feet')&&!wall){
  const leg=plinthFeet.find(x=>x.article===rules.foot);
  if(!leg||p.plinthHeight!=null&&leg.height!==p.plinthHeight)
   throw Error('Высота опоры '+rules.foot+' не совпадает с цоколем. Измените артикул опоры или выберите «Авто».');
  f.feet=leg.article;delete f.plinthHeight;
 }
 if(inherits('body')){
  if(rules.body){
   const {thickness,id}=rules.body;
   if(thickness===16&&(!basic16.includes(f.id)||f.sinkDrawer||f.basketKey||f.kitchenModusFit||f.mezzanine))
    throw Error('Для этого узла требуется корпус 18 мм. Задайте индивидуальный корпус или измените материал ряда.');
   if(f.kitchenKB&&(f.kitchenKB.sku==='KB 94'?16:18)!==thickness)
    throw Error(f.kitchenKB.sku+' не подходит к толщине плиты '+thickness+' мм.');
   if(thickness!==(original.bodyThickness??18)&&Object.keys(f.materials.parts??{}).some(k=>!/^door-|^back$|^drawer-|^appliance-back-/.test(k)))
    throw Error('Перед сменой толщины проверьте индивидуальные материалы деталей корпуса.');
   f.bodyThickness=thickness;f.materials.body=id;
  }else if(old?.body&&original.materials?.body===old.body.id&&!f.kitchenKB){
   f.bodyThickness=18;f.materials.body=globalThis.MF_FURNITURE_CORE.DEFAULT_MATERIALS.body_variant_id;
  }
 }
 for(const [key,flag] of [['rear','back'],['shelf','shelf'],['drawer','drawers']]){
  if(!inherits(flag))continue;
  if(rules[key])local[key]=structuredClone(rules[key]);else if(old?.[key])delete local[key];
 }
 if(inherits('back')&&rules.rear){
  setRear(f,rules.rear);
  if(wall&&f.hanger==='84457'&&f.backMount)throw Error('Для навеса 84457 выберите накладную заднюю стенку.');
 }
 if(inherits('back')&&old?.rear&&!rules.rear){
  if(old.rear.layout==='board')delete f.backThickness;
  if(tier==='tall'&&f.id!=='tall-appliance')f.backMount=null;
 }
 if(inherits('shelf')&&rules.shelf&&rules.shelf.fixing!=='module'){
  f.shelfFixing=rules.shelf.fixing;
  f.shelfChoices=pickShelf(f.shelfChoices,f.shelfFixing);
 }
 if(inherits('lift')&&tier==='upper'&&p.standards?.loft?.lift)f.upperSpring=p.standards.loft.lift;
 if(inherits('lift')&&tier==='loft'&&rules.lift)f.loftLift=rules.lift;
 if(inherits('drawers')&&rules.drawer&&['base-drawer-unit','tall-appliance'].includes(f.id)){
  const d=rules.drawer;
  if(d.family!=='module'&&!f.drawerPins?.some(Boolean)){
   f.drawerSeries=isMetal(d.family)?d.family:'';
   f.drawerLengths=[];f.drawerHeights=[];f.drawerSystems=[];
  }
 }
 const simple=['base-swing','base-sink','wall-swing','tall-storage','tall-appliance'].includes(f.id);
 if(simple&&inherits('hinge')&&!f.sinkDrawer&&!f.kitchenModusFit&&!f.kitchenKB){
  const push=rules.push&&inherits('handle')&&f.id!=='tall-appliance';
  const wanted=rules.hinge??(tier==='lower'?p.lowerHinge:null);
  const oldKeys=Object.values(f.hingeSettings??{});
  if(!oldKeys.some(h=>h.manual||h.special||h.push&&!old?.push||h.modusFrame||hingeCatalogue[h.article]?.kind!=='overlay')){
   if(push){
    const article=(wanted??f.hinge)==='71B3550'?'70T3550.TL':'112706';
    f.hinge=article;f.handle='none';f.handlePosition=null;
    f.hingeSettings=Object.fromEntries((f.swing==='pair'?['left','right']:[f.swing]).map(side=>['door-'+side,{article,push:{article:rules.push,mount:'auto',support:'auto',heightMm:1050}}]));
   }else if(wanted||old?.push){
    f.hinge=wanted??'112595';f.hingeSettings=null;
    if(old?.push&&inherits('handle')){
     const pull=p[tier+'Handle'];if(pull){f.handle=pull.article;f.handlePosition=['none','118124'].includes(f.handle)?null:{...pull};if(f.handlePosition)delete f.handlePosition.article;}
    }
   }
  }
 }
 if(Object.keys(local).length)f.workRules=local;else delete f.workRules;
 return f;
}
export function applyBox(s,bank,d){
 if(!bank||!d||d.family==='module'||bank.faces.some(f=>f.manualBox))return;
 const wood=!isMetal(d.family);
 delete bank.railFamily;delete bank.opening;delete bank.faceFixing;
 if(wood){
  if(bank.hidden||bank.faces.some(f=>f.dryer))throw Error('Скрытая шуфляда или сушка требует совместимой серии.');
  delete bank.series;
  if(d.family.startsWith('prime')){
   bank.railFamily='concealed';bank.opening=d.family==='prime'?'soft':'push';
   bank.faceFixing=d.fixing==='auto'?'cam':d.fixing;
  }
 }else bank.series=d.family;
 for(const face of bank.faces){
  if(face.dryer)continue;
  if(wood){delete face.system;delete face.guideLength;delete face.boxHeight;continue;}
  if(d.length&&!face.guideLength)face.guideLength=d.length;
 }
}
