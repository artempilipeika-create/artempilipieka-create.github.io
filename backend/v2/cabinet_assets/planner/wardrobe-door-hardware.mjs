import {installNote} from './modus-install.mjs';
import {halfMm} from './part-size.mjs';
import {assembledWorktopMember,cornerReturnPlacement,flushCorner} from './furniture-core.mjs';
import {cornerBodyFront} from './kitchen-workshop.mjs';
import {drawerPullSetting} from './kitchen-handles.mjs';
import {isEdgePull,installedEdgePull} from './wardrobe-edge-pulls.mjs';
import {localPoint,worldPoint} from './blank-bindings.mjs';
import {doorHardware,doorSide,drawerFacadeKey,handlePlacement,hasFacadeProfiles,physicalProfiles,sectionSpans} from './wardrobe-door-layout.mjs';
import {deskHutchComponent} from './desk-layout.mjs';

export function doorHandle(item){
 if(item.blank_axis!=='front')return null;
 if(isEdgePull(item.blank_edge_pull))return installedEdgePull(item,item.blank_edge_pull);
 const group=deskHutchComponent(item).assistant_carcass;
 if(!group)return null;
 const key=item.item_id.slice(group.group_id.length+1);
 if(key.startsWith('mezz-door-')&&group.spec.surround?.upper?.handle)return handlePlacement(item,group.spec.surround.upper.handle);
 if(key.startsWith('basket-face-')&&group.spec.kitchenBasket?.pull){
  const article=group.spec.kitchenBasket.pull;
  return handlePlacement(item,drawerPullSetting(article,group.spec.kitchenHandlePosition));
 }
 const face=drawerFacadeKey(key);
 const appliancePull=['dishwasher-face','fridge-lower','fridge-upper','tall-cargo-face'].includes(key)&&group.spec.workshop?.pull;
 if(appliancePull)return handlePlacement(item,drawerPullSetting(appliancePull,group.spec.kitchenHandlePosition));
 const setting=face?group.spec.drawerBanks?.[face.slot]?.faces[face.index]?.handle:doorSide(key)&&group.spec.front?.handles?.[key];
 return isEdgePull(setting)?installedEdgePull(item,setting):handlePlacement(item,setting);
}
import {lowerLayout,tallLayout,twLayout,twLoss,kbTall,isTW} from './kitchen-installed.mjs';
const profileCarrier=s=>s.kitchenModel==='base-dishwasher'?'dishwasher-face':s.kitchenModel?.startsWith('base-')?'bottom':'top';
function cabinetFrame(item,items){
 const g=item.assistant_carcass,s=g?.spec;
 if(!s||!s.front?.topProfile&&!s.front?.division?.gola&&!hasFacadeProfiles(s))return null;
 const key=profileCarrier(s),left=items.find(p=>p.item_id===g.group_id+':left'),carrier=items.find(p=>p.item_id===g.group_id+':'+key);
 if(s.kitchenModel==='base-dishwasher'&&carrier){const p=localPoint(carrier,item.rotation);return {x:p.x-s.width/2,y:carrier.elevation_mm-2,z:p.z-carrier.depth/2,s};}
 if(!left||!carrier)return null;
 const at=localPoint(left,item.rotation),y=key==='bottom'?carrier.elevation_mm:carrier.elevation_mm-s.height+s.thickness;
 return {x:at.x-left.width/2,y,z:at.z+left.depth/2,s};
}
// Resolve mating profiles from the installed bodies. Dragging a cabinet away releases the mitre.
function cornerGolaJoint(g,items){
 if(!g?.spec.front?.topProfile||!g.spec.kitchenModel?.startsWith('base-'))return null;
 const carriers=items.filter(it=>it.assistant_carcass?.spec.front?.topProfile&&
   it.item_id===it.assistant_carcass.group_id+':'+profileCarrier(it.assistant_carcass.spec));
 const corners=carriers.filter(it=>flushCorner(it.assistant_carcass.spec));
 if(!corners.length)return null;
 for(const carrier of corners){
  const root=carrier.assistant_carcass;
  const corner=assembledWorktopMember(carrier,items);if(!corner)continue;
  for(const other of carriers){
   const mate=other.assistant_carcass;
   if(root===mate||root.group_id===mate.group_id||g.group_id!==root.group_id&&g.group_id!==mate.group_id)continue;
   const body=assembledWorktopMember(other,items);
   if(!body||Math.abs(corner.elevation_mm+corner.height-body.elevation_mm-body.height)>.01)continue;
   const at=cornerReturnPlacement(corner,body);
   if(at&&at.rotation===body.rotation&&Math.hypot(at.x-body.x,at.z-body.z)<.6)
    return {main:g.group_id===root.group_id,left:root.spec.front.swing==='left',bridge:2*root.spec.thickness};
  }
 }
 return null;
}
export function cornerFaceStep(item,items){
 const g=item.assistant_carcass;
 if(!flushCorner(g?.spec)||!g.spec.front.topProfile)return null;
 const key=item.item_id.slice(g.group_id.length+1);
 if(key!=='corner-filler'&&key!=='corner-strip-edge-face')return null;
 if(!cornerGolaJoint(g,items)?.main)return null;
 const s=g.spec,turn=cornerBodyFront(s);
 const end=key==='corner-filler'?s.workshop.blind:s.workshop.blind-20+.5;
 const cut=turn-(end-item.width);
 return cut>0&&cut<item.width?{side:s.front.swing,width:cut,height:27}:null;
}
export function cornerStepOutline(w,h,step){
 const a=step.width,b=h-step.height;
 return step.side==='left'?[[0,0],[w,0],[w,h],[a,h],[a,b],[0,b]]:
  [[0,0],[w,0],[w,b],[w-a,b],[w-a,h],[0,h]];
}
export function panelProfiles(item,items){
 const g=item.assistant_carcass;
 if(!g||item.item_id!==g.group_id+':'+profileCarrier(g.spec))return [];
 const frame=cabinetFrame(item,items);if(!frame)return [];
 const roof=localPoint(item,item.rotation),joint=cornerGolaJoint(g,items);
 return physicalProfiles(frame.s).map(run=>{
  const t=frame.s.thickness,main=flushCorner(frame.s)&&run.kind==='L';
  let x=frame.x+run.left-roof.x,span=run.right-run.left,mitre=null;
  const left=run.leftMargin??(run.left===0?t:t/2),right=run.rightMargin??(run.right===frame.s.width?t:t/2);
  // Brackets stay on their original supports. Only the aluminium crosses the two trim boards.
  const mountX=main?frame.x-roof.x+t:x+left,mountSpan=main?frame.s.width-2*t:span-left-right;
  if(joint&&run.kind==='L'&&run.top===frame.s.height){
   mitre=joint.main===joint.left?'left':'right';
   const extra=(run.kb?26:26.8)+(joint.main?0:joint.bridge);
   // 26.8 is the exact section depth. Keep the two 45° mitres coincident:
   // absorb only the off-grid remainder at the free, square end.
   const exact=span+extra;
   span=halfMm(exact);
   x+=mitre==='left'?-extra:exact-span;
  }
  const kb=run.kb?lowerLayout(frame.s,run,span,mitre):null;
  if(kb){
    span=kb.fit.cut;x+=kb.fit.start;
    const ends=kb.fit.ops.filter(o=>o.type==='mitre');
    mitre=ends.length===2?'both':ends[0]?.at??null;
  }
  return {...run,...(kb?{installedKB:kb}:{}),...(main?{leftKey:'left',rightKey:'right'}:{}),mitre,x,y:frame.y+run.top-item.elevation_mm,z:frame.z-roof.z-(run.inset??0),span,
   mountX,mountSpan,mountDepth:run.kind==='L'?26.8:26.899};
 });
}
export function boardProfileCuts(item,items){
 const g=item.assistant_carcass;
 if(item.blank_axis!=='side'||!g||! /^(?:left|right|divider-\d+|niche-\d+-\d+(?:-\d+)?-divider)$/.test(item.item_id.slice(g.group_id.length+1)))return [];
 const frame=cabinetFrame(item,items);if(!frame)return [];
 const p=localPoint(item,item.rotation),x=p.x-frame.x;
 const cuts=[];
 for(const run of physicalProfiles(frame.s)){
  const depth=(run.kbDepth??27)+(run.inset??0)-(frame.z-p.z-item.depth/2);
  if(depth<=0||x+item.width/2<=run.left||x-item.width/2>=run.right)continue;
  // The cut can be shorter than the clearance used to place the drawer hardware.
  const cutInset=run.sideCutHeight==null?0:(run.cutTop-run.cutBottom-run.sideCutHeight)/2;
  const rawHigh=frame.y+run.cutTop-item.elevation_mm-cutInset,rawLow=frame.y+run.cutBottom-item.elevation_mm+cutInset;
  if(rawHigh<=0||rawLow>=item.height)continue;
  const low=Math.max(0,rawLow),high=Math.min(item.height,rawHigh);
  cuts.push({kind:run.kind,low,high,rawLow,rawHigh,depth,roundLow:low===rawLow&&low>0,roundHigh:run.kind==='S'&&high===rawHigh&&high<item.height});
 }
 return cuts.sort((a,b)=>a.low-b.low);
}
// Front edge traced from bottom to top. x is local depth from the back of the panel.
export function ceilingStepOutline(W,L,step,cuts){
 const {projection:p,height:h}=step;
 if(!Number.isFinite(p)||p<=0||p>100||!Number.isInteger(10*p)||W-p<40||
    !Number.isInteger(h)||h<40||h>1200||h>=L)throw Error('Проверьте верхний выступ боковины.');
 // Cut from the full-width blank. The short ledge continues the bottom
 // edge and both vertical front segments share the front PVC setting.
 const shoulder=L-h,outline=golaOutline(W-p,shoulder,cuts);
 const start=outline[outline.length-2].line[0];
 outline.splice(-2,2,{line:[start,shoulder,W,shoulder],edge:2},
  {line:[W,shoulder,W,L],edge:0},{line:[W,L,0,L],edge:3},{line:[0,L,0,0],edge:1});
 return outline;
}
export function golaOutline(width,height,cuts){
 const outline=[],radius=5;
 const line=(x,y,a,b,edge=-1)=>{
  if(Math.hypot(a-x,b-y)>1e-8)outline.push({line:[x,y,a,b],edge});
 };
 const vertical=(x,low,high,edge=-1)=>{
  const a=Math.max(0,low),b=Math.min(height,high);
  if(b>a)line(x,a,x,b,edge);
 };
 const horizontal=(x,a,y)=>{if(y>0&&y<height)line(x,y,a,y);};
 const fillet=(cx,cy,lo,hi)=>{
  const a=Math.max(lo,0),b=Math.min(hi,height);if(b<=a)return;
  const angle=y=>Math.asin(Math.max(-1,Math.min(1,(y-cy)/radius)));
  const point=t=>[cx-radius*Math.cos(t),cy+radius*Math.sin(t)];
  const start=angle(a),end=angle(b);
  outline.push({arc:[...point(start),...point((start+end)/2),...point(end)],edge:-1});
 };
 let last=-Infinity;
 for(const c of cuts){
  const {depth,rawLow:lo,rawHigh:hi,kind}=c;
  if(![depth,lo,hi].every(Number.isFinite)||depth<=0||depth>=width||
     !(kind==='S'&&[73,74].includes(hi-lo)||kind==='L'&&hi-lo===57||depth<=25&&(kind==='S'&&[72,74.5].includes(hi-lo)||kind==='L'&&hi-lo===57.5))||lo<last)throw Error('Проверьте вырезы Gola на стойке.');
  const back=width-depth,cx=back+radius;
  const offset=depth<radius?radius-Math.sqrt(radius*radius-(radius-depth)**2):0;
  vertical(width,last,lo+offset,0);
  horizontal(width,Math.min(cx,width),lo);
  fillet(cx,lo+radius,lo+offset,lo+radius);
  if(kind==='S'){
   vertical(back,lo+radius,hi-radius);
   fillet(cx,hi-radius,hi-radius,hi-offset);
   horizontal(Math.min(cx,width),width,hi);
   last=hi-offset;
  }else{
   vertical(back,lo+radius,hi);horizontal(back,width,hi);last=hi;
  }
 }
 vertical(width,last,height,0);
 const values=s=>s.line??s.arc;
 const first=values(outline[0]),end=values(outline[outline.length-1]);
 outline.unshift({line:[0,0,first[0],first[1]],edge:2});
 line(end[end.length-2],end[end.length-1],0,height,3);line(0,height,0,0,1);
 return outline;
}
function shelfGripCuts(runs,left,width,depth,front,low,height){
 const areas=[];
 for(const r of runs){
  if(low>=r.cutTop||low+height<=r.cutBottom)continue;
  const a=Math.max(0,r.left-left),b=Math.min(width,r.right-left);
  if(b<=a)continue;
  const mount=(r.faces||r.kind==='S')&&low<r.top-31&&low+height>r.top-43;
  const recess=front+(r.inset??0)+(mount?74:27);
  if(recess>0)areas.push({a,b,depth:recess});
 }
 const stops=[...new Set(areas.flatMap(p=>[p.a,p.b]))].sort((a,b)=>a-b),result=[];
 for(let i=1;i<stops.length;i++){
  const a=stops[i-1],b=stops[i],recess=Math.max(0,...areas.filter(p=>p.a<b&&p.b>a).map(p=>p.depth));
  if(!recess)continue;
  if(recess>=depth)throw Error('Полке не хватает глубины за профилем Gola.');
  const previous=result.at(-1);
  if(previous?.depth===recess&&previous.b===a)previous.b=b;else result.push({a,b,depth:recess});
 }
 return result;
}
export function horizontalProfileCuts(item,items){
 const g=item.assistant_carcass;
 if(item.blank_binding?.gola_flush||item.blank_axis!=='horizontal'||!g||! /^(?:top|bottom|shelf-.+)$/.test(item.item_id.slice(g.group_id.length+1)))return [];
 const frame=cabinetFrame(item,items);if(!frame)return [];
 const at=localPoint(item,item.rotation);
 return shelfGripCuts(physicalProfiles(frame.s),at.x-frame.x-item.width/2,item.width,item.depth,
  at.z+item.depth/2-frame.z,item.elevation_mm-frame.y,item.height);
}
export function gripShelfOutline(depth,width,cuts){
 const points=[[0,0]];
 let end=0;
 for(const c of cuts){
  if(![c.a,c.b,c.depth].every(Number.isFinite)||c.a<end||c.b<=c.a||c.b>width||c.depth<=0||c.depth>=depth)throw Error('Вырез Gola выходит за границы полки.');
  if(c.a>end){points.push([depth,end],[depth,c.a]);}
  points.push([depth-c.depth,c.a],[depth-c.depth,c.b]);end=c.b;
 }
 if(end<width)points.push([depth,end],[depth,width]);
 points.push([0,width]);
 return points.flatMap(([x,y],i)=>{
  const [a,b]=points[(i+1)%points.length];if(x===a&&y===b)return [];
  return [{line:[x,y,a,b],edge:x===depth&&a===depth?0:x===0&&a===0?1:y===0&&b===0?2:y===width&&b===width?3:-1}];
 });
}
export function clearProfileShelves(s,parts,legHeight){
 const runs=physicalProfiles(s);if(!runs.length)return;
 for(const {item} of parts){
  if(item.blank_axis!=='horizontal'||item.blank_binding?.gola_flush)continue;
  const y=item.elevation_mm-s.elevation-legHeight,x=item.x+s.width/2;
  const front=item.z+item.depth/2,back=item.z-item.depth/2;
  const cuts=shelfGripCuts(runs,x-item.width/2,item.width,item.depth,front-s.depth/2,y,item.height);
  if(!cuts.length)continue;
  const rectangular=cuts.length===1&&cuts[0].a===0&&cuts[0].b===item.width;
  if(!rectangular&&(!item.blank_shelf||item.blank_shelf.startsWith('board/')))continue;
  const limit=front-Math.max(...cuts.map(c=>c.depth));
  if(front<=limit)continue;
  if(item.blank_shelf&&/board\/(cam_dowel|confirmat)/.test(item.blank_shelf)){
   const minimum=item.blank_shelf==='board/cam_dowel'?216:152;
   if(limit-back<minimum)throw Error('Полка за Gola слишком короткая по глубине для выбранного крепежа.');
  }
  item.depth=item.blank_width_mm=limit-back;
  item.z=(limit+back)/2;
  if(item.blank_binding)item.blank_binding.depth_offset_mm+=(limit-front)/2;
 }
}
// Inspect the actual support blanks, including short posts and 18 mm spacers.
export function verifyProfileSupports(s,parts,runs,floor){
 for(const r of runs){
  if(!r.leftKey)continue;
  const y=floor+r.top-31,z=s.depth/2-(r.inset??0)-(r.kind==='L'?26.8:26.899);
  for(const key of [r.leftKey,r.rightKey]){
   const host=parts.find(p=>p.key===key)?.item;
   if(!host||host.elevation_mm>y-12||host.elevation_mm+host.height<y||
      host.z-host.depth/2>z-47||host.z+host.depth/2<z-9)
    throw Error('Уголок Gola выходит за опорную стойку. Выберите другую кромку или продолжите стойку до линии профиля.');
  }
 }
}
export function nativeDoorHardware(items){
 const result=[];
 for(const item of items){
  const g=item.assistant_carcass;if(!g?.spec&&!item.blank_edge_pull)continue;
  const rotation=item.rotation||0,p=localPoint(item,rotation);
  const hardware=doorHandle(item);
  if(hardware){
   const h=hardware,at={x:p.x-item.width/2+h.x,z:p.z+(h.back?-1:1)*item.depth/2};
   const label=h.part.modus?'Ручка Modus '+h.article:h.part.model?(h.part.family==='rail'?'Рейлинговая ручка':'Ручка-скоба '+h.part.model)+' · '+h.part.finish+' · AKS '+h.article:
    h.edgePull?'Врезная ручка-профиль AKS '+h.article:h.back?'Торцевая ручка MONBLAN':'Ручка-скоба AK700';
   const install=h.part.install;
   result.push({name:label+' · '+item.name,wardrobe_handle:true,...(install?{modus_install:install,
    production_note:installNote(h.article,install,h.vertical?item.height:item.width)}:{}),...(h.part.modus?{modus_pull:true}:{}),...(h.part.model?{wardrobe_catalogue_pull:true}:{}),...(h.edgePull?{wardrobe_edge_pull:true,span_mm:h.span}:{}),article:h.article,source_file:h.part.file,source_sha256:h.part.sha,
    host_blank_id:item.item_id,joined_panel_id:item.item_id,rotation,handle_roll_deg:h.angle,edge:h.edge,position:{...worldPoint(at,rotation),y:item.elevation_mm+h.y},elastic_resize:false});
  }
  for(const run of panelProfiles(item,items)){
   if(run.installedKB)continue;
   const product=doorHardware[run.article],bracket=doorHardware['118236'];
   const supports=sectionSpans(g.spec).slice(0,-1);
   const divider=x=>':divider-'+supports.findIndex(s=>Math.abs(s.right-x)<.001);
   const host_blank_id=g.spec.kitchenModel==='base-dishwasher'?item.item_id:g.group_id+(run.leftKey?':'+run.leftKey:run.left===0?':left':divider(run.left));
   const joined_panel_id=g.spec.kitchenModel==='base-dishwasher'?item.item_id:g.group_id+(run.rightKey?':'+run.rightKey:run.right===g.spec.width?':right':divider(run.right));
   result.push({name:'Профиль Gola '+run.kind+' · '+run.span+' мм',wardrobe_profile:true,article:run.article,source_file:product.file,source_sha256:product.sha,
    host_blank_id,joined_panel_id,rotation,span_mm:run.span,...(run.mitre?{mitre_end:run.mitre}:{}),position:{...worldPoint({x:p.x+run.x,z:p.z+run.z},rotation),y:item.elevation_mm+run.y},elastic_resize:false});
   result.push({name:'Два уголка крепления профиля Gola '+run.kind+' · AKS 118236',wardrobe_gola_mount:true,article:'118236',source_file:bracket.file,source_sha256:bracket.sha,
    host_blank_id,joined_panel_id,rotation,span_mm:run.mountSpan,position:{...worldPoint({x:p.x+run.mountX,z:p.z+run.z-run.mountDepth},rotation),y:item.elevation_mm+run.y-31},elastic_resize:false});
  }
 }
 return result;
}

// One set of mounted profiles for the scene, production schedule and native document.
// Local axes are aligned with the carrier panel's bottom centre.
export function fittedParts(item,items){
 const m=item.assistant_carcass,s=m?.spec,fit=s?.kitchenModusFit;
 if(!fit)return [];
 const key=item.item_id.slice(m.group_id.length+1);
 if(isTW(fit)){
  if(!['door-left','door-right'].includes(key))return [];
  const {fit:r,glassHeight,edge}=twLayout(s,item.width,item.height+twLoss(fit));
  return [{sku:r.sku,color:r.shade,edge,glassHeight,span:item.width,x:-item.width/2,
   y:edge==='top'?item.height:0,z:item.depth/2-(r.sku==='TW 08'?16.35:16.34),note:r.code+
    ' · паз 2 × 10 мм · ось 6,5 мм от лица · стекло 4 мм, '+item.width+' × '+glassHeight+' мм · пробная посадка'}];
 }
 if(kbTall(s.kitchenModel)){
  if(key!=='bottom')return [];
  return tallLayout(s).map(({fit:r,base,side})=>{
    const ref=s.width/2;
    const x=side*(ref+(r.sku==='KB 81'?-18.5:r.sku==='KB 82'?30:-31));
    return {sku:r.sku,color:r.shade,span:r.cut,side,x,y:base,z:item.depth/2+(r.sku==='KB 80'?16.3:12),
      note:r.code+' · '+r.cut+' мм · '+(side===1?'справа':'слева')+(r.sku==='KB 80'?' · у духовки · проверить прилегание на технике':' · зазор 30 мм · Ø4,2, ось 20,5 мм, по месту · проверить соседний фасад')};
  });
 }
 return panelProfiles(item,items).filter(row=>row.installedKB).map(run=>{
   const {fit:r,ends}=run.installedKB;
   const details=r.bom.slice(1).map(l=>l.code+' × '+l.qty+' '+l.unit);
   const op=r.ops.find(o=>o.type==='brackets');
   return {sku:r.sku,color:r.shade,span:run.span,x:run.x,y:run.y,z:run.z-25,ends,light:Boolean(r.light),
      mitre:run.mitre, note:r.code+' · '+r.cut+' мм · вырез '+r.p.recess.slice(0,2).join(' × ')+' R5 · крепление 48 и 66 мм от переднего торца, '+op.fromTop+
       ' мм от верха выборки'+(run.mitre?' · запил 45°':'')+' · '+details.concat(r.warnings).join(' · ')};
 });
}
