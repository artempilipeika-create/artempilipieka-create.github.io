import {angleLimit,clearanceSession,hingePose,leafKey,viewingDoor,jointOptions} from './wardrobe-clearance.mjs';
import {hingeFace} from './modus-swing.mjs';
import {placeCarcass} from './carcass-model.mjs';
import {installedPulls} from './project-checks.mjs';

// Exact maxima over the entire swing. Include the intermediate tangencies,
// as a door opened past 90° needs more room than its final projection.
export function swingEnvelope(it,angle){
 const w=it.width/2,d=it.depth/2,rad=Math.PI/180;
 const face=hingeFace(it);
 const points=[[-w,-d],[w,-d],[w,face],[-w,face]];
 const pose=deg=>{
  const {a,dx,dz}=hingePose(it,deg),c=Math.cos(a),s=Math.sin(a);
  return points.map(([x,z])=>[dx+x*c+z*s,dz-x*s+z*c]);
 };
 const sign=Math.sign(hingePose(it,1).a),cx=sign*(w-1.5),cz=face;
 const closed=pose(0),open=pose(angle),extremes=[...closed,...open];
 for(const [x,z] of points){
  const bearing=Math.atan2(z-cz,x-cx)/rad;
  for(let n=-4;n<=4;n++){
   const a=(bearing-90*n)*sign;
   if(a>0&&a<angle)extremes.push(...pose(a));
  }
 }
 const xs=extremes.map(p=>p[0]),zs=extremes.map(p=>p[1]);
 const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
 const mm=n=>Math.max(0,Math.ceil(n-1e-8));
 return {closed,open,x0,x1,z0,z1,reach:mm(z1-face),left:mm(-x0-w),right:mm(x1-w),
  arc:Array.from({length:31},(_,i)=>pose(angle*i/30)[sign<0?2:3])};
}
export function swingSketch(it,angle){
 const {closed,open,x0,x1,z0,z1,reach,left,right,arc}=swingEnvelope(it,angle);
 const scale=Math.min(129/(x1-x0),111/(z1-z0));
 const map=list=>list.map(([x,z])=>[(76+(x-(x0+x1)/2)*scale).toFixed(2),(62+(z-(z0+z1)/2)*scale).toFixed(2)].join(',')).join(' ');
 const fold=it.assistant_carcass?.spec?.front?.hinges?.[leafKey(it)]?.special?.kind==='fold';
 return '<svg viewBox="0 0 345 138" display="block" width="100%" role="img" aria-label="Габарит распахивания, вид сверху">'+
  '<polygon points="'+map(closed)+'" stroke="#718083" fill="#e1e9e9"/>'+
  '<polyline points="'+map(arc)+'" fill="none" stroke="#246884" stroke-dasharray="3 2"/>'+
  '<polygon points="'+map(open)+'" stroke="#166f57" fill="#95cfbd"/>'+
  '<g fill="#203634" font-size="12">'+
  ['Вид сверху · '+Number(angle.toFixed(1)).toLocaleString('ru-RU')+'°','Ширина '+Number(it.width)+' мм','Спереди +'+reach+' мм',
    'Слева +'+left+' мм','Справа +'+right+' мм',fold?'Первая створка без ручки':'По полотну без ручки'].map((t,i)=>'<text x="155" y="'+(18+20*i)+'">'+t+'</text>').join('')+'</g></svg>';
}

// Freshly edited cabinet, with the room and neighbours only for a saved pose.
export function fittingSweep(ui,requested){
 const built=ui.previewBuilt,s=built.spec,id=built.items[0].item_id.split(':')[0];
 const adapter=ui.app?.adapter,saved=ui.mode?.value==='update'?ui.current?.metadata:null,placed=Boolean(saved?.position&&adapter?.items);
 const position={x:0,z:0,rotation:0,...saved?.position,elevation_mm:s.elevation??0};
 const meta={group_id:id,spec:s,position};
 const group=placeCarcass(built,position).map(it=>({...it,assistant_carcass:meta}));
 const others=placed?adapter.items.filter(it=>it.assistant_carcass?.group_id!==saved.group_id):[],room=placed?adapter.room:null;
 const angles=new Map(),motion={id,audit:true,open:true,vento:new Map(),pullouts:new Map(),degrees:key=>angles.get(key)??0};
 if(placed)motion.externalPulls=installedPulls(others,room,it=>it.module_type==='blank'?null:adapter.template(it));
 // The UI can rebuild before the previous preview's meshes are released.
 // Use its hardware meshes only when they belong to the same geometry.
 const entries=ui.livePreview?.tour?.built===built?ui.livePreview.entries:null;
 const session=clearanceSession([...group,...others],entries,room,motion);
 for(const leaf of group.filter(viewingDoor)){
  const upper=leaf.item_id.startsWith(id+':mezz-door-')&&(s.liftFront??s.surround?.upper);
  const target=upper?.opening==='lift'?upper.liftAngle??90:requested;
  angles.set(leaf.item_id,session.swing(leaf,0,Math.min(angleLimit(leaf),target)).degrees);
 }
 const opened=[...new Set([...angles.values()].map(n=>Number(n.toFixed(1)).toLocaleString('ru-RU')+'°'))];
 const options=jointOptions(group,motion);
 function together(candidate,companion){
  if(!candidate?.id||!candidate.travelMm||!options.some(row=>row.token===companion))
   throw Error('Выберите установленный механизм или дверь и задайте ход выдвижения.');
  const key='pullout:'+candidate.id;
  if(key===companion)throw Error('Для совместной проверки выберите другой механизм.');
  if((s.fittings??[]).some(row=>row.id===candidate.id))return session.joint([key,companion]);
  // Temporary copy of the active module only. The questionnaire, stored
  // cabinet, export metadata and installed neighbours are never modified.
  const row={};
  for(const field of ['id','variant','section','level','column','opening','bridge','nested','offset','frontInset','axisX','travelMm'])
   if(candidate[field]!=null)row[field]=candidate[field];
  const trial={...meta,spec:{...s,fittings:[...(s.fittings??[]),row]}};
  const parts=group.map(it=>({...it,assistant_carcass:trial}));
  return clearanceSession([...parts,...others],entries,room,motion).joint([key,companion]);
 }
 return {session,angles,options,together,label:(placed?'В помещении':'В модуле')+(opened.length?' · фасады '+opened.join(', '):'')};
}
