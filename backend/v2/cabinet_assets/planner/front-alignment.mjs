import {doorLabel} from './wardrobe-door-layout.mjs';
import {settingFor,hingeProduct} from './wardrobe-hinge-layout.mjs';
import {wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {buildCarcass} from './carcass-model.mjs';
import {requireFit} from './hardware-fit.mjs';

const mm=n=>Number(n.toFixed(3));
const label=n=>String(mm(n)).replace('.',',')+' мм';
export function frontAlignment(built){
 const {spec:s,doors=[],envelope:g}=built;
 const faces=doors.map(d=>{
  const item=built.parts.find(p=>p.key===d.key)?.item;
  return {key:d.key,name:doorLabel(d.key,s.front),offset:mm(item?item.z+item.depth/2-s.depth/2:d.faceOffset??18)};
 });
 if(!faces.length)return null;
 const front=Math.max(...faces.map(f=>f.offset));
 const diff=mm(front-Math.min(...faces.map(f=>f.offset)));
 const details=[];
 if(diff)details.push('Перепад фасадов '+label(diff)+'. '+faces.map(f=>f.name[0].toUpperCase()+f.name.slice(1)+' '+label(f.offset)).join(', ')+'.');
 const cap=s.surround?.cap&&mm(g.capPlane-s.depth/2);
 if(cap!=null&&!s.surround?.upper){
  const high=Math.max(...doors.map(d=>d.bottom+d.height));
  if(doors.some(d=>Math.abs(high-d.bottom-d.height)<.001&&Math.abs(faces.find(f=>f.key===d.key).offset-cap)>.001))
   details.push('Общая закладная стоит на отметке '+label(cap)+' от корпуса. Совместите плоскости верхних створок.');
 }
 for(const side of ['left','right']){
  const t=g.sides[side];
  const delta=t?mm(t.front-s.depth/2-front):0;
  if(delta)details.push((side==='left'?'Слева':'Справа')+' боковая деталь '+(delta>0?'выступает':'утоплена')+' на '+label(Math.abs(delta))+' относительно передней створки.');
  if(cap!=null&&g.extensions[side]&&g.steps[s.surround.upper?'mezz-'+side:side]){
   const k=s.surround.upper?'mezz-'+side:side;
   const post=built.parts.find(p=>p.key===k)?.item;
   if(post&&Math.abs(post.z+post.depth/2+g.steps[k].projection-g.capPlane)>.001)details.push('Проверьте стык закладной со стойкой '+(side==='left'?'слева.':'справа.'));
  }
 }
 return {faces,diff,details};
}

// Offer only explicit, verified adjustments. Never transfer drilling, handles,
// plates, hinge articles or a different frame onto a neighbouring door.
export function alignmentChanges(fields,report){
 const choices=[];
 if(!report?.diff||report.faces.length!==2)return choices;
 for(const {key,name} of report.faces){
  const other=report.faces.find(f=>f.key!==key).key;
  const a=settingFor(fields.front,key),b=settingFor(fields.front,other);
  if(a.modusFrame||a.special||b.modusFrame||b.special||hingeProduct(fields.front,key).kind!==hingeProduct(fields.front,other).kind)continue;
  const change={...a};
  let text;
  if(a.push&&!b.push){delete change.push;text='отключить открывание нажатием';}
  else if(hingeProduct(fields.front,key).kind==='inset'&&a.recess!==b.recess){
   change.recess=b.recess??2;text='утопить на '+label(change.recess);
  }else continue;
  const draft=structuredClone(fields);
  (draft.front.hinges??={})[key]=change;
  try{
   const next=frontAlignment(requireFit(buildCarcass(wardrobeSpec(draft),{idPrefix:'alignment'})));
   if(next?.diff===0)choices.push({text:name+' · '+text,key,change});
  }catch{ /* manual adjustment required */ }
 }
 return choices;
}
export function showAlignment(ui,built){
 const panel=ui.alignment;
 panel.replaceChildren();panel.hidden=true;
 if(!built||ui.isDesk||ui.isDresser||ui.isCoupe)return;
 const report=frontAlignment(built);
 if(!report?.details.length)return;
 panel.hidden=false;panel.textContent=report.details.join(' ');
 const action=(title,fn)=>{
  const b=document.createElement('button');b.type='button';b.textContent=title;
  b.className='secondary';b.onclick=fn;panel.append(' ',b);
 };
 if(report.diff){
  for(const entry of alignmentChanges(ui.fields,report))action(entry.text,()=>{
   (ui.fields.front.hinges??={})[entry.key]=entry.change;ui.changed(true);
  });
  for(const f of report.faces)action('Настроить · '+f.name,()=>{
   ui.selectedDoor=f.key;ui.inspectInternalFronts=false;ui.go(3);
   ui.form.querySelector('[data-door-frame]')?.focus();
  });
 }
}
