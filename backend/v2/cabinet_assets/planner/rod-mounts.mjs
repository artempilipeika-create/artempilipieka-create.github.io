import catalogue from './wardrobe-rods.json' with {type:'json'};
import {openingPoints} from './panel-openings.mjs';
import {panelMachiningPlan} from './panel-machining.mjs';
import {footHeight} from './plinth-options.mjs';

// Dimensions below identify the contacts of the complete FR3D only. They
// are never exported as drilling instructions, pilot depths or diameters.
const pin=p=>JSON.stringify([p.file,p.sha,p.family,p.holderArticle,p.axisY,p.axisZ,p.cutAllowance,p.holes,p.bounds]);
const supplied=new Map(Object.entries(catalogue).map(([id,p])=>[id,pin(p)]));
export function verifiedRod(r){
 const p=r.product;
 if(!p||supplied.get(r.article)!==pin(p)||!p.file.endsWith('.fr3d')||!/^[a-f0-9]{64}$/.test(p.sha)||
   !p.holderArticle||!p.holes?.length||r.cut!==r.width-p.cutAllowance||
   ['source_file','source_sha256','installation','fragment','drilling','personal'].some(k=>r[k]!=null))
  throw Error('Для штанги AKS '+r.article+' не подтверждён исходный комплект с держателями. Передача в производство остановлена.');
 // Same span range as placeWardrobeRod() in the workshop importer.
 if(!Number.isInteger(r.width)||r.width<100||r.width>2400)
  throw Error('Штанга AKS '+r.article+' · исходный комплект рассчитан на целую ширину в свету 100–2400 мм.');
 return {file:p.file,sha:p.sha};
}
export function rodContacts(r){
 const top=r.p?.mount==='spanTop',result=[];
 if(r.p&&r.p.series!=='FAME')return result;
 const room=r.room??r,article=r.p?.article??r.article;
 const contact=(key,face,sku,x,y,z)=>result.push({key,article,sku,x,y,z,face,top});
 if(top){
  // FAME/1 and FAME/2 centres in the bottom face of the supporting panel,
  // confirmed by the original moving parts of WARDROBE_FITTING_SOURCES.
  const ends=r.p.components.find(c=>c.name.includes('FAME/1'));
  const mid=r.p.components.find(c=>c.name.includes('FAME/2'));
  contact(r.host,0,ends.sku,room.left+6,r.y,r.z);
  if(mid)contact(r.host,0,mid.sku,room.left+room.width/2,r.y,r.z);
  contact(r.host,0,ends.sku,room.left+room.width-6,r.y,r.z);
 }else{
  const holes=r.product?.holes??[[0,0],[-20,0]];
  const holder=r.product?.holderArticle??r.p.components.find(c=>c.name.includes('FAME/3')).sku;
  for(const [dy,dz] of holes){
   contact(room.lhs,0,holder,room.left,r.y+dy,r.z+dz);
   contact(room.rhs,1,holder,room.left+room.width,r.y+dy,r.z+dz);
  }
 }
 return result;
}
function contains(points,u,v){
 let inside=false;
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  const [x,y]=points[i],[a,b]=points[j];
  if((y>v)!==(b>v)&&u<x+(a-x)*(v-y)/(b-y))inside=!inside;
 }
 return inside;
}
function recess(panel,face,u,v){
 const W=panel.blank_width_mm,L=panel.blank_length_mm,T=panel.blank_thickness_mm;
 for(const op of panel.blank_cutouts??[]){
  if(contains(openingPoints(op,W,L),u,v))return 'сквозной вырез';
 }
 const vent=panel.blank_vent;
 if(vent&&Math.hypot(u-vent.u,v-vent.v)<=vent.diameter/2)return 'отверстие вентиляции';
 for(const op of panel.blank_machining??[]){
  if(op.face!==face)continue;
  const {name,profile}=panelMachiningPlan(op,W,L,T);
  const x=op.edge.startsWith('x'),along=x?v:u,span=x?L:W;
  const edge={x0:u,x1:W-u,y0:v,y1:L-v}[op.edge];
  const across=profile.map(p=>p[0]);
  if(edge>=Math.min(...across)&&edge<=Math.max(...across)&&along>=(op.start??0)&&along<=span-(op.end??0))
   return name.toLowerCase();
 }
 return '';
}
const mm=value=>Number(value.toFixed(2)).toLocaleString('ru-RU');
const eq=(a,b)=>Math.abs(a-b)<=.05;
export function mountRows(r,parts,base){
 return rodContacts(r).map(pt=>{
  const {key,top,face,x,y,z,sku}=pt;
  const row=parts.find(p=>p.key===key),q=row?.item,label=row?.label??q?.name??key;
  const name='AKS '+sku+' · '+label;
  if(!q||q.blank_axis!==(top?'horizontal':'side')||q.blank_shelf&&!q.blank_shelf.startsWith('board/'))
   throw Error(name+' · для крепления нужна опора из плиты.');
  const u=z-q.z+q.depth/2,v=top?x-q.x+q.width/2:y+base-q.elevation_mm;
  if(![u,v].every(Number.isFinite)||u<-.05||u>q.depth+.05||v<-.05||v>(top?q.width:q.height)+.05)
   throw Error(name+' · ось держателя выходит за опорную деталь. Проверьте высоту и глубину.');
  if(r.product){
   const [low,high,back,front]=r.product.bounds;
   const depth=r.z-q.z+q.depth/2,height=r.y+base-q.elevation_mm;
   if(depth+back<-.05||depth+front>q.depth+.05||height+low<-.05||height+high>q.height+.05)
    throw Error(name+' · габарит держателя выходит за опорную деталь. Проверьте высоту и глубину.');
  }
  if(!(top?eq(y+base,q.elevation_mm):eq(x,q.x+(face?-.5:.5)*q.width)))
   throw Error(name+' · опорная плоскость смещена относительно крепления.');
  const issue=recess(q,face,u,v);
  if(issue)throw Error(name+' · на оси крепления расположен '+issue+'. Измените отступ или положение держателя.');
  return {...pt,u,v,label,T:q.blank_thickness_mm};
 });
}
export function checkRodMounts(fittings,rods,parts,base){
 const seen=new Map();
 for(const r of [...rods,...fittings.filter(f=>f.p.series==='FAME')]){
  for(const row of mountRows(r,parts,base)){
   const existing=seen.get(row.key)??[];
   // Only the side kits have confirmed 3.5 × 16 fasteners. For top
   // holders compare the centres only, without assuming hole sizes.
   const other=existing.find(p=>(p.face===row.face||row.T<32)&&Math.hypot(p.u-row.u,p.v-row.v)<(row.top ? .05 : 3.5-.001));
   if(other)throw Error(row.label+' · совпадают крепления штанг AKS '+other.article+' и '+row.article+'. Измените высоту или глубину одной штанги.');
   existing.push(row);seen.set(row.key,existing);
  }
 }
}
export function mountDetails(root,r,parts,s){
 if(!parts?.length)return;
 const element=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
 const details=element('details','');
 details.dataset.rodMounts=r.id;
 details.append(element('summary','Сверить точки крепления'));
 try{
  const rows=mountRows(r,parts,(s.elevation??0)+footHeight(s));
  if(!rows.length)return;
  for(const label of new Set(rows.map(row=>row.key))){
   const group=rows.filter(row=>row.key===label);
   const p=group[0];
   details.append(element('p',p.label+' · '+(p.top?'нижняя':p.face?'левая':'правая')+' пласть'));
   for(const a of group)details.append(element('small','AKS '+a.sku+' · от заднего края '+mm(a.u)+' мм · '+(a.top?'слева ':'снизу ')+mm(a.v)+' мм'));
  }
  details.append(element('small','Точки отсчёта даны для проверки положения держателей. Присадка берётся только из штатного фрагмента БАЗИС.'));
 }catch(error){details.open=true;details.append(element('p',error.message));}
 root.append(details);
}
