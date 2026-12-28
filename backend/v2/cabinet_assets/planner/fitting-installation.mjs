import catalogue from './wardrobe-fittings.json' with {type:'json'};
import {panelThickness} from './wardrobe-layout.mjs';

// Only the original installation table may select a source file. In particular
// two short FAME profiles have a separate, catalogue-approved mounting model.
const packageKey=p=>JSON.stringify([p.article,p.category,p.series,p.mount,p.manual,p.file,p.sha,p.installation,p.anchor,
 p.bounds,p.span,p.reference,p.components?.map(c=>[c.sku,c.qty])]);
const supplied=new Map(Object.entries(catalogue).map(([id,p])=>[id,packageKey(p)]));
const sources=new Map(Object.values(catalogue).map(p=>[p.file,{sha:p.sha,mount:p.mount}]));
export function verifiedInstallation(placed){
 const {p,variant}=placed,source=p.installation??p,original=sources.get(source.file);
 if(p.manual||p.mount==='door'||!supplied.has(variant)||packageKey(p)!==supplied.get(variant)||!original||original.mount!==p.mount||
   original.sha!==source.sha||!/^[a-f0-9]{64}$/.test(source.sha)||!source.file.endsWith('.fr3d')||
   ['source_file','source_sha256','fragment','drilling','installation','personal'].some(k=>placed[k]!=null))
  throw Error('Для этого механизма не подтверждены исходный фрагмент и установка. Передача в производство остановлена.');
 return {file:source.file,sha:source.sha};
}
export function fittingSupport(placed,parts,spec){
 if(placed?.p?.category!=='rods'){
  if(!placed||!parts?.length||!spec)return [];
  const {p,box,x,y,host,joined,room}=placed;
  const roof=parts.find(row=>row.key==='top')?.item;
  if(!roof)throw Error('Проверьте опорные детали для '+p.name+'.');
  const base=roof.elevation_mm-spec.height+panelThickness(spec,'top'),flat=['top','bottom'].includes(p.mount);
  return [...new Set([host,joined])].map(key=>{
   const row=parts.find(v=>v.key===key),q=row?.item;
   const label=row?.label??q?.name??key;
   if(!q||q.blank_axis!==(flat?'horizontal':'side')||q.blank_shelf&&!q.blank_shelf.startsWith('board/'))
    throw Error('Для крепления AKS '+p.article+' нужна опора из плиты · '+label+'.');
   // Only the known reference plane is checked. A housing envelope
   // cannot give us the location or depth of an individual pilot.
   const left=key===room.lhs;
   const delta=flat?q.elevation_mm+(p.mount==='bottom'?q.height:0)-base-y:
    q.x+(left ? .5 : -.5)*q.width-room.left-(left?0:room.width);
   const outside=flat?Math.abs(x-q.x)>q.width/2+.05:
    box[1][1]+base<q.elevation_mm||box[0][1]+base>q.elevation_mm+q.height;
   if(!Number.isFinite(delta)||Math.abs(delta)>.05||outside||q.z+q.depth/2<box[0][2]||q.z-q.depth/2>box[1][2])
    throw Error('AKS '+p.article+' · опорная деталь «'+label+'» смещена относительно крепления.');
   return label;
  });
 }
 const {p,room,box,host}=placed,top=p.mount==='spanTop';
 const intermediate=p.components.find(c=>c.name.includes('FAME/2'));
 const ends=p.components.find(c=>c.name.includes(top?'FAME/1':'FAME/3'));
 if(ends?.qty!==2||intermediate&&(!top||intermediate.qty!==1))
  throw Error('Для этой штанги не подтверждён комплект держателей.');
 const mounts=top?[host]:[room.lhs,room.rhs];
 const labels=mounts.map(key=>{
  const part=parts?.find(row=>row.key===key);
  if(!parts?.length)return key;
  if(!part)throw Error('Проверьте наличие опорной детали '+key+'.');
  const q=part.item,name=part.label??key;
  if(q.blank_axis!==(top?'horizontal':'side'))throw Error('Нужна опорная плита для '+ends.sku+'.');
  if(q.z-q.depth/2>box[0][2]+.05||q.z+q.depth/2<box[1][2]-.05)
   throw Error(name+' не перекрывает глубину держателя '+ends.sku+'. Измените отступ от переднего края.');
  if(top){
   // End holders occupy 12 mm each along the span. Check their centres
   // against the reduced shelf width, allowing the ordinary shelf reveal.
   const anchors=[room.left+6,room.left+room.width-6];
   if(intermediate)anchors.push(room.left+room.width/2);
   if(anchors.some(x=>x<q.x-q.width/2-.05||x>q.x+q.width/2+.05))
    throw Error(name+' не перекрывает все опоры комплекта FAME.');
  }else{
   const roof=parts.find(row=>row.key==='top')?.item;
   const base=roof&&spec?roof.elevation_mm-spec.height+panelThickness(spec,'top'):null;
   if(base!=null&&q.elevation_mm-base>box[0][1]+.05)
    throw Error('Держатель ниже опоры «'+name+'». Измените высоту.');
   if(base!=null&&q.elevation_mm+q.height-base<box[1][1]-.05)
    throw Error('Держатель выше опоры «'+name+'». Измените высоту.');
  }
  return name;
 });
 return labels;
}
