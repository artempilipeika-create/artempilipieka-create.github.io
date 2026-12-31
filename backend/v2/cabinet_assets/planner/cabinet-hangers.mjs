import {backPieces} from './wardrobe-back.mjs';
import catalogue from './cabinet-hangers.json' with {type:'json'};
import {localPoint,worldPoint} from './blank-bindings.mjs';
import {backPanel,backSideTrim} from './panel-machining.mjs';

export const hangerCodes=['123813','123814','126030','126032','126028','126029','63467','66754','105590','117919','73641','84457'];
export const dresserCodes=['116404','106040'];
export const hangerProduct=article=>Object.hasOwn(catalogue,article)?catalogue[article]:null;
export function hangerCode(s){
 if(!s?.hanger)return null; // Existing projects retain the original hardware until edited.
 if(s.hanger!=='auto')return s.hanger;
 return s.dresser?.installation==='wall'?'116404':s.backMount?.kind==='groove'&&s.backMount.offset>=18?'63467':'123813';
}
export const hangerCost=article=>{
 const p=hangerProduct(article);
 if(p?.price==null)return null;
 return p.price*p.qty/p.pack+(p.mount==='rail'?2*catalogue['123728'].price:0);
};
export function hangerBack(mount,choice){
 const inset=choice==='66754'?16:18;
 return mount?.kind==='groove'&&['auto','63467','66754'].includes(choice)&&mount.offset<inset?
  {...mount,offset:inset}:mount;
}
export function checkHanger(s){
 const article=hangerCode(s);
 if(!article)return;
 const dresser=s.dresser?.installation==='wall';
 if(!s.back||s.backThickness||!(dresser?article==='116404':s.kitchenModel?.startsWith('wall-')&&hangerCodes.includes(article)))
  throw Error('Выберите навес для этого корпуса с задней стенкой ХДФ.');
 const p=catalogue[article],groove=s.backMount?.kind==='groove';
 if(['63467','66754'].includes(article)){
  const min=article==='66754'?16:18;
  if(!groove)throw Error(p.label+' · выберите ХДФ в пазу или автоматический подбор навеса.');
  if(s.backMount.offset<min)throw Error(p.label+' · до паза не хватает '+(min-s.backMount.offset)+' мм. Задайте отступ от '+min+' мм.');
 }
 if(article==='84457'&&s.backMount)throw Error('Для ПКМ-01 выберите накладную ХДФ или другой навес.');
 if(dresser&&s.thickness<18)throw Error('VOLAT INSIDE · выберите боковину 18 мм. Не хватает '+(18-s.thickness)+' мм.');
 const minimum=article==='66754'?210:article==='116404'?144:120;
 const h=Math.min(s.height,s.surround?.upper?.height??Infinity);
 if(h<minimum)throw Error(p.label+' · увеличьте высоту на '+(minimum-h)+' мм или выберите другой навес.');
 const room=s.depth-((s.backMount?.offset??0)+(s.backMount?.width??0));
 if(dresser&&s.depth-room+62>95)throw Error('VOLAT INSIDE · уменьшите утопление задней стенки на '+(s.depth-room-33)+' мм для выборки до 95 мм.');
 const needed=article==='116404'?97:article==='66754'?0:Math.max(...p.drills.map(r=>r[1]))+12;
 if(room<needed)throw Error(p.label+' · не хватает '+(needed-room)+' мм по глубине. Уменьшите отступ задней стенки.');
}

// Installation datums are the actual inside faces. VMUD has a stepped side,
// a rebated back can be asymmetric and the mezzanine is a separate box.
export function hangerPlan(it){
 const g=it.assistant_carcass,s=g?.spec,article=hangerCode(s);
 if(!article)return null;
 const key=it.item_id.slice(g.group_id.length+1),extra=key.startsWith('mezz-');
 if(!/^(mezz-)?(left|right|back|top)$/.test(key))return null;
 const p=catalogue[article],t=extra?18:s.thickness;
 const side=key.endsWith('left')?'left':key.endsWith('right')?'right':null;
 const step=!extra&&!s.backMount&&s.workshop?.cornerFinish==='vmud'?s.front.swing:null;
 const left=-s.width/2+t+(step==='left'?10:0),right=s.width/2-t-(step==='right'?10:0);
 const box=extra?{...s,height:s.surround.upper.height,kitchenModel:'wall-loft',bottom:'inset'}:s;
 // The microwave bay is open. Measure cut-outs from the shortened sheet,
 // while the roof and the side drilling retain the carcass datum.
 const full=backPanel(box);
 const back=!extra&&s.kitchenSample==='microwave'?backPieces(box,full)[0]:full;
 const inset=back.z+back.thickness/2+s.depth/2;
 const outside=article==='84457',titan=article==='66754';
 const duct=s.kitchenVent?.runs.find(r=>r.tier===(extra?'mezz':'body')&&r.cover==='horizon'&&r.exit!=='top');
 const drop=duct?box.height-t-Math.floor(duct.y-duct.diameter/2-8-t):0;
 const top=(box.topFit==='overlay'&&!extra?0:t)-(outside?t:0)+drop;
 const x0=left-(outside?t:0),x1=right+(outside?t:0);
 const fromRear=inset-(outside||titan?3:0)-backSideTrim(box.backMount,side??'left');
 // The PKM hooks are on the outside rear face, not on the side planes.
 const holes=outside?[]:p.drills.map(([down,z,diameter,depth])=>({down:top+down,fromRear:titan?inset-3-z:fromRear+z,diameter,depth}));
 const plane=box.height-drop-t,offset=back.length/2-back.x;
 const windows=outside?[]:[left,right].map((x,i)=>{
  const edge=offset+x,high=plane-back.y;
  if(titan)return {x:edge+(i?-17:17),y:high-72,r:12.5};
  if(article==='73641')return {x:edge+(i?-30:30),y:high-20,r:2.5};
  const [w,h]=p.window,drop=article==='116404'?30:article==='105590'?20:article==='106040'?32:0;
  return {x:edge-(i?w:0),y:high-drop-h,w,h};
 });
 return {p,article,side,extra,top,holes,windows,span:x1-x0,fromRear,external:outside,
   originX:side==='right'?(-it.width/2+(outside?t:0)):(it.width/2-(outside?t:0))};
}

export function hangerMachining(it){
 const a=hangerPlan(it);if(!a)return {};
 if(a.external&&it.item_id.endsWith('back'))return {hanger_rear_pilots:a.p.drills.flatMap(([down,x,diameter,depth])=>[x,it.width-x].map(at=>({x:at,down,diameter,depth})))};
 if(a.side&&a.external)return {};
 if(a.side)return {hanger:{article:a.article,side:a.side,holes:a.holes,
  ...(a.article==='116404'?{pocket:{depth:9,run:Math.min(95,a.fromRear+77),down:a.top+26,height:37,reference:'AKS 116404'}}:{})}};
 if(it.item_id.endsWith('back')&&a.windows.length)return {hanger_windows:a.windows};
 return {};
}
export function nativeHangers(items){
 const ids=new Map(items.map(it=>[it.item_id,it])),rows=[];
 for(const it of items){
  if(!/:(mezz-)?left$/.test(it.item_id))continue;
  const a=hangerPlan(it);if(!a)continue;
  checkHanger(it.assistant_carcass.spec);
  const base=it.item_id.slice(0,-4),right=ids.get(base+'right'),back=ids.get(base+'back'),roof=ids.get(base+'top');
  const rotation=it.rotation??0,at=localPoint(it,rotation);
  if(!right||!roof||!back||[back,roof,right].some(i=>(i.rotation??0)!==rotation))throw Error('Для навесов нужны обе боковины, крыша и задняя стенка одного корпуса.');
  const ra=localPoint(right,rotation),rear=localPoint(back,rotation);
  const x=at.x+a.originX,end=ra.x+hangerPlan(right).originX;
  if(Math.abs(end-x-a.span)>.1)throw Error('Изменилась ширина проёма под навесы. Пересоберите шкаф.');
  const p=a.p;
  rows.push({name:'Навесы AKS · '+p.label,article:a.article,source_file:p.file,source_sha256:p.sha,
   wardrobe_fitting:'hanger-'+a.article,fitting_id:'cabinet-hanger',rotation,elastic_resize:false,
   host_blank_id:it.item_id,joined_panel_id:right.item_id,back_blank_id:back.item_id,span_mm:a.span,
   hanger_rail:p.mount==='rail'?'123728':null,
   ...(p.mount==='rail'?{hanger_rails:aksRailPair(a.article,a.span,a.fromRear-p.dz)}:{}),
   position:{...worldPoint({x,z:rear.z+(a.external||a.article==='66754'?-1:1)*back.depth/2-p.dz},rotation),
    y:roof.elevation_mm+(a.external?roof.height:0)-p.dy}});
 }
 return rows;
}

// Occupancy inside the cabinet in millimetres. INSIDE has a 4 mm cover,
// with a wider flange only at the HDF. TITAN and PKM sit behind it.
const envelopes={
 '123813':[45,27,67],'123814':[45,27,67],'126030':[45,26,67],'126032':[45,26,67],
 '126028':[39,19,61],'126029':[39,19,61],'63467':[47,20,79],
 '105590':[71,26,62],'117919':[52,26,62],'116404':[94,4,97],'73641':[39,49,50]
};
export function checkDuctHangers(s,run,ceiling,over){
 const article=hangerCode(s),size=envelopes[article];
 if(!article||run.cover==='horizon'||run.exit==='top')return;
 const drop=size?.[0]??(article==='66754'?85:0);
 // 'over' already contains 8 mm clearance. The nearest point of the
 // duct must still clear the hanger by at least 3 mm.
 if(over-8+3>ceiling-drop)throw Error('Воздуховод попадает на навес '+article+'. Опустите ось или верхний горизонт.');
}
export function checkHangerSpace(s,items,rack){
 const article=hangerCode(s),size=envelopes[article];if(!size)return;
 const [drop,inward,depth]=size;
 const top=items.find(i=>i.item_id.endsWith(':top')),back=items.find(i=>i.item_id.endsWith(':back'));
 if(!top||!back)return;
 const rear=back.z+back.depth/2,low=top.elevation_mm-drop;
 const inner=items.filter(i=>/:(left|right)$/.test(i.item_id)).map(i=>i.x+(i.item_id.endsWith(':left')?1:-1)*i.width/2);
 const label=catalogue[article].label;
 for(const board of items){
  if(!/:(shelf-|drawer-)/.test(board.item_id)||board.elevation_mm>=top.elevation_mm||
     board.z-board.depth/2>=rear+depth||board.z+board.depth/2<=rear)continue;
  const overlap=board.elevation_mm+board.height-low;
  if(overlap<=0||!inner.some(x=>Math.abs(board.x-x)<inward+board.width/2))continue;
  throw Error(label+' · '+board.name+' пересекает навес. Опустите деталь на '+Math.ceil(overlap)+' мм или выберите другое крепление.');
 }
 if(rack){
  for(const h of rack.holes){
   const z=s.depth/2-h.fromFront;
   if(z-h.diameter/2>=rear+depth)continue;
   const overlap=h.y+h.diameter/2+s.elevation-low;
   if(overlap>0)throw Error(label+' · до крепления сушки не хватает '+Math.ceil(overlap)+' мм. Увеличьте высоту шкафа или выберите другую сушку.');
  }
 }
}

// AKS 123728, dimensions in mm. Both pieces face the same wall. Coordinates
// are relative to the pair's mounting origin, before the cabinet is rotated.
// Hook seats are measured in the matching AKS fragments (left/right pair).
function aksRailPair(article,span,wallDistance){
 const seat=({
  '63467':[20.32,-4.5], '123813':[28.2,6.04], '123814':[28.2,6.04],
  '126030':[23.32,-.5], '126032':[23.32,-.5], '126028':[16,8.5], '126029':[16.02,8]
 })[article];
 if(!Array.isArray(seat)||!Number.isFinite(span)||span<116||!Number.isFinite(wallDistance))
  throw Error('Проверьте ширину корпуса и артикул навесов для шины AKS 123728.');
 // Use the rear edge of a recessed back. For overlay backs allow for the
 // projection of the supplied hook. The wall plate itself never stretches.
 const z=-Math.max(wallDistance,seat[1]);
 return [0,span-58].map((x,i)=>({article:'123728',side:i?'right':'left',
  size_mm:[58,30,7.5],thickness_mm:2,origin_mm:{x,y:-27-seat[0],z}}));
}
// Plate face, folded web (extruded along X) and lip with 3 mm end stops.
// The two slots are 17.5 x 5 mm. All openings are in the metal only.
function aksRailSections(){
 return [
  {at:[0,0,0],length:2,outline:[[0,0],[58,0],[58,15],[0,15]],
   openings:[[4.5,22],[26.5,31.5],[36,53.5]]},
  {at:[0,0,7.5],length:58,across:true,outline:[[7.5,15],[5.5,15],[0,16],[0,18.5],[2,18.5],[2,17.65],[7.5,16.65]]},
  {at:[0,0,5.5],length:2,outline:[[0,18.5],[58,18.5],[58,30],[55,30],[55,27],[3,27],[3,30],[0,30]]}
 ];
}
export {aksRailPair,aksRailSections};
