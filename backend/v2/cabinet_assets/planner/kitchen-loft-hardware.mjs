import {compactValid} from './aventos-compact.mjs';
import {singleLabel,singleParts,singleValid} from './aventos-single.mjs';
import {hfLabel,hfParts,checkHFPart} from './hf-top.mjs';
import {hkLabel,hkParts,checkHKPart} from './hk-top.mjs';
import prime from './wardrobe-prime-hinges.json' with {type:'json'};
import kit from './kitchen-loft-hardware.json' with {type:'json'};
import {localPoint,worldPoint} from './blank-bindings.mjs';

export const loftSpringOptions = Object.entries(kit.springs)
 .sort(([,a],[,b])=>a.mount.localeCompare(b.mount)||a.force-b.force)
 .map(([article,p])=>[article,'AKS '+p.force+' Н'+(p.mount==='short'?' · короткий':'')+' · '+article]);

// Cabinet coordinates, left to right. Preserve the two original outer leaf IDs.
export function upperLeaves(width,u){
 const mark=i=>u.leaves<=2?width*i/u.leaves:Math.round(width*i/u.leaves);
 return Array.from({length:u.leaves},(_,i)=>{
  const side=u.leaves===1?u.side:i===0?'left':i===u.leaves-1?'right':u.leaves===4&&i===1?'right':'left';
  const inner=i>0&&i<u.leaves-1;
  return {index:i,side,key:'mezz-door-'+(inner?i+'-':'')+side,
   width:mark(i+1)-mark(i)-3,x:(mark(i)+mark(i+1)-width)/2,
   left:mark(i)-width/2,right:mark(i+1)-width/2};
 });
}
export const upperPost=(i,n)=>i===0?'left':i===n?'right':i===n/2?'divider':'divider-'+i;

// Estimate opening moment per spring. The installation drawing determines
// the moving bracket's lever arm. Actual finished mass can be entered per leaf.
export function upperMass(u,width){
 const parts=u.liftMass;
 if(!parts)return u.massKg??width*(u.height-3)*18*700/1e9;
 const {density,panelG,glassG,profileG,handleG,extraG}=parts;
 if(u.massKg!=null||(panelG==null)===(density==null)||
    density!=null&&(!Number.isInteger(density)||density<1||density>5000)||
    panelG!=null&&(!Number.isInteger(panelG)||panelG<0||panelG>22000)||
    [glassG,profileG,handleG,extraG].some(v=>!Number.isInteger(v)||v<0||v>22000))
   throw Error('Укажите плотность полотна или его массу и массы комплектующих в граммах без повторного учёта.');
 const base=panelG??width*(u.height-3)*18*density/1e6;
 const result=(base+glassG+profileG+handleG+extraG)/1000;
 if(result<.1||result>22)throw Error('Суммарная масса одной створки должна быть от 0,1 до 22 кг.');
 return result;
}
export function liftSides(u,leaf,choice){
 if(choice.count===2)return ['left','right'];
 return [u.springSide??leaf.side];
}
const perSpring=(mass,h,mount,count)=>Math.ceil(mass*9.81*h*1.1/(2*mount.movingDrop*count));
const countsFor=u=>u.springSide?[u.springSide==='both'?2:1]:u.leaves===1?[2]:[1,2];
export function upperLiftPlan(u,width){
 if(u.liftAngle!=null&&(!Number.isInteger(u.liftAngle)||u.liftAngle<1||u.liftAngle>90))throw Error('Для проверки подъёма задайте угол от 1 до 90°.');
 if(u.springSide!=null&&!['left','right','both'].includes(u.springSide))throw Error('Выберите сторону установки газлифта.');
 const h=u.height-3,mass=upperMass(u,width);
 const allowed=Object.entries(kit.springs).filter(([id,s])=>u.height-36>=kit.mounts[s.mount].clearHeight&&
  (!u.spring||u.spring===id)).sort(([,a],[,b])=>a.mount.localeCompare(b.mount)||a.force-b.force);
 const choices=[];
 const counts=countsFor(u);
 for(const count of counts){
  for(const [article,spring] of allowed){
   const mount=kit.mounts[spring.mount];
   const needed=perSpring(mass,h,mount,count);
   if(spring.force>=needed)choices.push({article,spring,mount,count,mass,needed});
  }
 }
 return choices[0]??null;
}
// Compare the existing catalogue choices on each individual front. Keep the
// established mounting and count preference; do not infer a catalogue load.
export function upperLiftComparison(u,width){
 const leaves=upperLeaves(width,u),clear=u.height-36;
 return loftSpringOptions.map(([article])=>{
  const spring=kit.springs[article],mount=kit.mounts[spring.mount];
  const rows=leaves.map(leaf=>{
   const choice=upperLiftPlan({...u,spring:article},leaf.width);
   const mass=upperMass(u,leaf.width),count=choice?.count??Math.max(...countsFor(u));
   const needed=perSpring(mass,u.height-3,mount,count);
   const issue=clear<mount.clearHeight?'нужен проём от '+mount.clearHeight+' мм, не хватает '+(mount.clearHeight-clear)+' мм':
     !choice?'не хватает '+(needed-spring.force)+' Н на газлифт':'';
   return {index:leaf.index,width:leaf.width,mass,count,needed,issue,sides:choice?liftSides(u,leaf,choice):[]};
  });
  return {article,force:spring.force,short:spring.mount==='short',rows,valid:rows.every(r=>!r.issue)};
 });
}
export function upperPosts(width,u){
 const posts=new Map();
 const add=(i,x)=>posts.set(upperPost(i,u.leaves),x);
 if(u.divider&&u.leaves!==3)posts.set('divider',0);
 for(const leaf of upperLeaves(width,u)){
  const choice=u.opening==='lift'&&upperLiftPlan(u,leaf.width);
  const sides=choice?liftSides(u,leaf,choice):[leaf.side];
  if(sides.includes('left')&&leaf.index)add(leaf.index,leaf.left);
  if(sides.includes('right')&&leaf.index<u.leaves-1)add(leaf.index+1,leaf.right);
 }
 return posts;
}
export function upperLiftNote(u,width){
 const worst=width/(u.leaves||1),w=u.leaves>2?Math.ceil(worst)-3:worst-3;
 let plan;
 try{plan=upperLiftPlan(u,w);}catch(e){return e.message;}
 if(!plan)return u.height-36<185?'Для короткого газлифта AKS нужен проём от 185 мм.':'Проверьте массу и высоту фасада. Усилия выбранных газлифтов недостаточно. Попробуйте две стороны или автоматический подбор.';
 return 'На створку до '+w+' мм · '+plan.mass.toFixed(3)+' кг · '+plan.count+' × AKS '+plan.article+' ('+plan.spring.force+' Н). Расчётный минимум '+plan.needed+' Н на газлифт. Сверьте с паспортом по массе готового фасада.';
}

export function isLoftFront(door){
 const meta=door.assistant_carcass;
 if(door.blank_axis==='front'&&meta&&!meta.spec.kitchenModel&&(meta.spec.liftFront??meta.spec.surround?.upper)?.opening==='lift'&&door.item_id.startsWith(meta.group_id+':mezz-door-'))return true;
 if(meta?.spec.kitchenHF)return door.blank_axis==='front'&&/^door-(upper|lower)-left$/.test(door.item_id.slice(meta.group_id.length+1));
 return door.blank_axis==='front'&&meta?.spec.kitchenModel==='wall-loft'&&
  /^door-(left|right)$/.test(door.item_id.slice(meta.group_id.length+1));
}
// A preview must never imply a drilling template. Accept only the native
// fragment for the exact side, article and mount in the supplied catalogue.
export function loftFragmentIssue(parts){
 for(const row of parts){
  if(!row.host_blank_id||!row.joined_panel_id)return 'Проверьте крепление механизма к обеим деталям.';
  if(row.kitchen_loft_hardware==='compact'){
   if(!compactValid(row))return 'AVENTOS · проверьте монтажный файл, артикул и сторону.';
   continue;
  }
  if(row.kitchen_loft_hardware==='single-top'){
   if(!singleValid(row))return 'AVENTOS · не совпадают комплект или проём шкафа.';
   continue;
  }
  if(row.kitchen_loft_hardware==='hf-top'){
   if(!checkHFPart(row))return 'HF top · не совпадают артикул, сторона или монтажный файл.';
   continue;
  }
  if(row.kitchen_loft_hardware==='hk-top'){
   if(!checkHKPart(row))return 'HK top · не совпадают сторона и монтажный фрагмент.';
   continue;
  }
  let file,sha;
  if(row.kitchen_loft_hardware==='spring'){
   const s=kit.springs[row.article],side=row.loft_side;
   if(s&&['left','right'].includes(side)){
    file=s.file+' (установка '+(side==='left'?'слева':'справа')+').fr3d';sha=s[side];
   }
  }else if(row.kitchen_loft_hardware==='hinge'){
   const h=row.article===kit.hinge.article?kit.hinge:prime.find(p=>p.article==='112706'&&p.article===row.article);
   file=h?.file;sha=h?.sha;
  }
  if(!file||!sha||row.source_file!==file||row.source_sha256!==sha)
   return 'Нет подтверждённого фрагмента для выбранной стороны. Производственная присадка заблокирована.';
 }
 return '';
}

export function springPlan(spec){
 const clearHeight=spec.height-2*spec.thickness;
 const article=spec.kitchenLiftArticle??(clearHeight>=kit.mounts.standard.clearHeight?'115816':'115817');
 const spring=kit.springs[article], mount=spring&&kit.mounts[spring.mount];
 return mount&&clearHeight>=mount.clearHeight&&spec.depth>=50?{article,spring,mount}:null;
}

export function loftHardwareNote(spec){
 if(spec.kitchenSingle)return singleLabel(spec);
 if(spec.kitchenHF)return hfLabel(spec);
 if(spec.kitchenHK)return hkLabel(spec);
 const choice=springPlan(spec);
 return choice?'Газлифт AKS '+choice.article+' · '+choice.spring.force+' Н. Усилие сверяется по весу фасада.':
  'Для выбранного газлифта проверьте высоту проёма. Короткому AKS требуется от 185 мм в свету.';
}

export function planLoftHardware(door,items){
 if(!isLoftFront(door))return {parts:[],issue:''};
 const {group_id:id,spec}=door.assistant_carcass;
 if(spec.kitchenSingle)return singleParts(door,items);
 if(spec.kitchenHF)return hfParts(door,items);
 if(spec.kitchenHK)return hkParts(door,items);
 const upper=!spec.kitchenModel&&(spec.liftFront??spec.surround?.upper);
 const rotation=door.rotation??0, parts=[], prefix=id+(upper&&!spec.liftFront?':mezz-':':');
 const at=item=>localPoint(item,rotation);
 const roof=items.find(item=>item.item_id===prefix+'top');
 if(!roof||roof.rotation!==rotation)return {parts,issue:'Для петель подъёмного фасада нужна крыша.'};
 const leaf=at(door),top=at(roof), y=roof.elevation_mm,z=leaf.z-door.depth/2;
 if(z-37-4<top.z-roof.depth/2||z-37+4>top.z+roof.depth/2)
  return {parts,issue:'Крепёж верхних петель выходит за крышу.'};
 const low=Math.max(top.x-roof.width/2+28,leaf.x-door.width/2+32);
 const high=Math.min(top.x+roof.width/2-28,leaf.x+door.width/2-32);
 const margin=Math.min(106,door.width/4);
 const left=Math.max(low,leaf.x-door.width/2+margin),right=Math.min(high,leaf.x+door.width/2-margin);
 if(right-left<64)return {parts,issue:'Для двух верхних петель нужно больше места на крыше.'};
 const row=(source,role,x,host,extra)=>({
  name:role==='hinge'?'Петля PRIME · '+source.article:'Газлифт AKS · '+source.article,article:source.article,
  source_file:source.file,source_sha256:source.sha,kitchen_loft_hardware:role,elastic_resize:false,
  host_blank_id:host.item_id,joined_panel_id:door.item_id,rotation,position:{...worldPoint({x,z},rotation),y},...extra
 });
 const hinge=upper?prime.find(p=>p.article==='112706'):kit.hinge;
 for(const x of [left,right])parts.push(row(hinge,'hinge',x,roof));
 const choice=upper?upperLiftPlan(upper,door.width):springPlan(spec);
 if(upper&&!choice)return {parts,issue:upperLiftNote(upper,spec.width)};
 if(!choice)return {parts,issue:loftHardwareNote(spec)};
 if(!upper&&spec.shelves&&spec.shelfSetback<50)return {parts,issue:'Для газлифта нужен свободный отступ у переднего края полки 50 мм.'};
 const {article,spring,mount}=choice;
 // The paired fronts share a carcass. Each gas spring mounts to its outer side.
 const panel=upper&&upperLeaves(spec.width,upper).find(p=>door.item_id===id+':'+p.key);
 if(upper&&!panel)return {parts,issue:'Проверьте створки антресоли.'};
 const sides=panel?liftSides(upper,panel,choice):spec.front.swing==='pair'?[door.item_id.slice(prefix.length+5)]:['left','right'];
 let issue='';
 for(const side of sides){
  const post=panel?upperPost(panel.index+Number(side==='right'),upper.leaves):side;
  const middle=spec.liftFront&&post==='divider';
  const host=middle?items.find(item=>item.item_id.startsWith(id+':divider-')&&item.blank_axis==='side'&&Math.abs(at(item).x-top.x)<.01):
   items.find(item=>item.item_id===(upper?.sharedSides&&['left','right'].includes(post)?id+':':prefix)+post);
  if(middle&&!host){issue='Для газлифта на стыке створок нужна перегородка точно по центру антресоли. Выберите две равные секции.';continue;}
  if(!host||host.rotation!==rotation){issue='Для газлифта нужна боковина.';continue;}
  const wall=at(host),sign=side==='left'?1:-1,x=wall.x+sign*host.width/2;
  const fixedY=y-mount.fixedDrop,movingX=x+15*sign,movingY=y-mount.movingDrop;
  if(fixedY-12<host.elevation_mm||fixedY+12>host.elevation_mm+host.height||
     z-mount.setback-12<wall.z-host.depth/2||z-mount.setback+12>wall.z+host.depth/2||
     Math.abs(movingX-leaf.x)+8>door.width/2||movingY-16<door.elevation_mm){
   issue='Проверьте место для крепления газлифта в этом корпусе.';continue;
  }
  const obstruction=items.some(item=>{
   if(!item.item_id.startsWith(prefix+'shelf-')||item.blank_axis!=='horizontal')return false;
   const shelf=at(item);
   return item.elevation_mm<y-25&&item.elevation_mm+item.height>fixedY-12&&
    shelf.z+item.depth/2>z-49.5&&Math.abs(shelf.x-(x+12*sign))<item.width/2+10;
  });
  if(obstruction){issue='Для газлифта нужен свободный отступ у переднего края полки 50 мм.';continue;}
  const file=spring.file+' (установка '+(side==='left'?'слева':'справа')+').fr3d';
  parts.push(row({article,file,sha:spring[side]},'spring',x,host,{loft_side:side}));
 }
 return {parts,issue:issue||loftFragmentIssue(parts)};
}

export function loftHardwarePoints(row,door){
 const at=localPoint({x:row.position.x-door.x,z:row.position.z-door.z},door.rotation);
 const y=row.position.y-door.elevation_mm;
 if(row.kitchen_loft_hardware==='hinge')return {base:[at.x,y,at.z-37],face:[at.x,y-12,at.z]};
 if(row.kitchen_loft_hardware==='hk-top'){
  const sign=row.loft_side==='right'?-1:1;
  return {base:[at.x+sign*14,y-39,at.z-93],face:[at.x+sign*12.5,y-110,at.z]};
 }
 const spring=kit.springs[row.article],m=kit.mounts[spring.mount],sign=row.loft_side==='left'?1:-1;
 return {base:[at.x,y-m.fixedDrop,at.z-m.setback],face:[at.x+15*sign,y-m.movingDrop,at.z]};
}
