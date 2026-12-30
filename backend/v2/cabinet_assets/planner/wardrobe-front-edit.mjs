import {anchoredShelf,doorShelfOptions,isFacadeProfile} from './wardrobe-door-layout.mjs';
import {activeLeafKeys,nominalSide,hingeProduct,chooseHinge,settingFor} from './wardrobe-hinge-layout.mjs';
import {rowFrontMode,setFrontWidths,rowLeafKeys,rowInnerHinge,rowDividerAxes} from './wardrobe-row-fronts.mjs';
import {panelThickness,sectionOf,levelOf,splitAt,nicheSlot} from './wardrobe-layout.mjs';
import {resizeSections,heightLimits,setClearHeight} from './wardrobe-cells.mjs';
import {nicheOpenings,coverageAnchor} from './wardrobe-niches.mjs';
import {buildCarcass} from './carcass-model.mjs';
import {wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {requireFit} from './hardware-fit.mjs';

const near=(a,b)=>Math.abs(a-b)<.001;
const build=fields=>requireFit(buildCarcass(wardrobeSpec(fields),{idPrefix:'front-edit'}));
const bandOf=key=>key.startsWith('door-upper-')?'above':key.startsWith('door-lower-')?'below':null;
const overlay=(f,key)=>hingeProduct(f,key).kind==='overlay'&&!hingeProduct(f,key).frame&&!f.hinges?.[key]?.special;
export function freeFrontAllowed(s){
 const f=s.front;
 return !!f&&!f.coverage&&!s.surround?.upper?.sharedFront&&!s.liftFront&&!s.dresser&&!s.desk&&!s.kitchenModel&&!s.coupeMS161&&!rowFrontMode(f.swing)&&
  !f.topProfile&&!f.division?.gola&&!f.division?.cutHeight&&!Object.keys(f.edgeProfiles??{}).length&&
  !Object.values(f.handles??{}).some(isFacadeProfile)&&activeLeafKeys(f).every(key=>overlay(f,key));
}
export function frontAxis(s){
 const d=s.front.division;
 // At an open niche, the shelf-bound leaf overlaps half the shelf.
 // Keep the finished edge in place when detaching it.
 return d.axisMm??shelfAxis(s,anchoredShelf(s));
}
function shelfAxis(s,row){
 const d=s.front.division;
 return row.y+(d.above==='open'?s.thickness:d.below==='open'?0:s.thickness/2);
}
function closestSupport(s,mm,tolerance){
 const rows=doorShelfOptions(s,s.front.division.scope);
 let best;
 for(const row of rows){
  const axis=shelfAxis(s,row),distance=Math.abs(mm-axis);
  if(distance<=tolerance&&(!best||distance<best.distance))best={axis,distance,row};
 }
 return best;
}
function attach(d,row){
 const {section,shelf}=row.matches[0];
 delete d.axisMm;Object.assign(d,{section,shelf});
}
// The pointer preview and the dimension fields resolve the same physical seam.
// Only free seams can jump to another board. A locked opening must never be
// silently released when a linked seam reaches its travel limit.
export function frontTarget(fields,s,mm,{free=false,drag=false,tolerance=8}={}){
 if(!Number.isFinite(mm)||!Number.isInteger(2*mm))throw Error('Задайте высоту стыка с шагом 0,5 мм.');
 if(free)return {axis:mm};
 if(s.front.division.axisMm!=null)return closestSupport(s,mm,tolerance)??{axis:mm};
 const row=anchoredShelf(s),origin=frontAxis(s),moves=[];
 let delta=mm-origin,lo=-Infinity,hi=Infinity;
 if(drag)delta=Math.round(delta);
 if(!Number.isInteger(delta))throw Error('Для стыка с полкой меняйте высоту с шагом 1 мм.');
 for(const {section,shelf:level} of row.matches){
  const cell={section,level},limits=heightLimits(fields,cell);
  if(limits.reason)throw Error(limits.reason);
  if(fields.drawerBanks?.[nicheSlot(section,level)])throw Error('Эта полка ограничивает блок шуфляд.');
  const size=limits.sizes[limits.index];
  lo=Math.max(lo,limits.min-size);hi=Math.min(hi,limits.max-size);
  moves.push({cell,size});
 }
 if(drag)delta=Math.max(lo,Math.min(hi,delta));
 return {axis:origin+delta,row,moves,delta};
}
export function adjustedFront(fields,built,mm,options){
 if(!fields.front?.division||!freeFrontAllowed(fields)||!built?.spec?.front?.division)
  throw Error('Для этой схемы нужен стык по полке.');
 const target=frontTarget(fields,built.spec,mm,options);
 if(!target.row)return positionedFront(fields,built,target.axis);
 const draft=structuredClone(fields);
 if(target.moves){
  for(const {cell,size} of target.moves)setClearHeight(draft,cell,size+target.delta);
 }else attach(draft.front.division,target.row);
 const next=build(draft);
 if(!near(frontAxis(next.spec),target.axis))throw Error('Не удалось совместить полку со стыком. Проверьте высоты ниш.');
 checkFrontEdges(built,next,target.axis);
 return draft;
}
export function frontRegions(s,side,supportDivider){
 const {edges,i,x,step}=coverageAnchor(s,side,supportDivider),left=step===1;
 const mount=supportDivider==null?{}:{supportDivider};
 const options=[];
 for(const [index,p] of (left?edges.slice(i):edges.slice(0,i+1).reverse()).entries()){
  const span=left?p.right-x:x-p.left;
  if(span>603)break;
  const range=index?Math.min(i+1,i+1+(left?index:-index))+'–'+Math.max(i+1,i+1+(left?index:-index)):String(i+1);
  const name=index?'Секции '+range:'Секция '+range;
  options.push({...mount,name,span,low:0,high:s.height,followSections:index+1});
  if(!index)for(const [n,b] of nicheOpenings(s,i).entries()){
   if(b.overlayBottom===0&&b.overlayTop===s.height)continue;
   options.push({...mount,name:name+' · ниша '+(n+1),span,low:b.overlayBottom,high:b.overlayTop,followSections:1,followLevel:n});
  }
 }
 return options;
}
export function coveredFront(fields,side,{span,low,high,followSections,followLevel,supportDivider}){
 const draft=structuredClone(fields);
 draft.front??={swing:side,offset:90};
 if(draft.front.swing!==side||draft.front.division)throw Error('Сначала выберите одну дверь с петлями на нужной боковине.');
 draft.front.coverage={span,low,high};
 if(supportDivider!=null)draft.front.coverage.supportDivider=supportDivider;
 if(followSections!=null)draft.front.coverage.followSections=followSections;
 if(followLevel!=null)draft.front.coverage.followLevel=followLevel;
 build(draft);
 return draft;
}
export function positionedFront(fields,built,mm){
 if(!fields.front?.division||!freeFrontAllowed(fields))throw Error('Для этой схемы нужен стык по полке.');
 if(!Number.isFinite(mm)||!Number.isInteger(2*mm))throw Error('Задайте высоту стыка с шагом 0,5 мм.');
 const draft=structuredClone(fields),d=draft.front.division;
 delete d.shelf;delete d.section;d.axisMm=mm;
 const next=build(draft);
 checkFrontEdges(built,next,mm);
 return draft;
}
function checkFrontEdges(built,next,mm){
 if(built?.spec?.front?.division){
  const delta=mm-frontAxis(built.spec);
  for(const a of built.doors){
   const b=next.doors.find(p=>p.key===a.key),band=bandOf(a.key);
   if(!b||!near(b.left,a.left)||!near(b.width,a.width)||
      !near(b.bottom,a.bottom+(band==='above'?delta:0))||
      !near(b.bottom+b.height,a.bottom+a.height+(band==='below'?delta:0)))
    throw Error('При этой высоте меняются другие границы фасада. Проверьте шуфляды, зазоры и петли.');
  }
 }
}

export function frontSplitOptions(s,key){
 if(!freeFrontAllowed(s)||!activeLeafKeys(s.front).includes(key))return [];
 const f=s.front,d=f.division,band=bandOf(key),side=nominalSide(key);
 if(d)return d.scope==='all'&&band&&d[band]===side?['vertical']:[];
 return f.swing==='pair'?[...(!f.widthMode?['horizontal']:[]),'rows']:['horizontal','vertical'];
}
function splitCopies(draft,from,to,vertical,sourceKeys){
 const f=draft.front;
 if([draft.machining,draft.lighting,draft.cutouts,draft.partFits,draft.doorFittings].some(map=>map?.[from]!=null))
  throw Error('На выбранной двери есть индивидуальная обработка или выравниватель. Проверьте их перед делением.');
 const oldReveal=f.reveals?.[from];
 for(const map of [f.hinges,f.handles,f.reveals,f.leafMaterials,f.leafGrain]){
  if(map?.[from]==null)continue;
  const original=map[from];delete map[from];
  for(const key of to){
   // A second vertical handle is intentionally left to the explicit mirror command.
   if(vertical&&map===f.handles&&key!==from)continue;
   map[key]=structuredClone(original);
  }
 }
 if(oldReveal){
  for(const key of to){
   const reveal=f.reveals[key];
   if(vertical)delete reveal[nominalSide(key)==='left'?'right':'left'];
   else if(bandOf(key)==='above'){delete reveal.bottom;delete reveal.floorGap;}
   else delete reveal.top;
   if(!Object.keys(reveal).length)delete f.reveals[key];
  }
  if(!Object.keys(f.reveals).length)delete f.reveals;
 }
 if(!vertical)for(const group of Object.values(draft.handleGroups??{}))
  if(group?.manual)group.manual=group.manual.flatMap(key=>key===from?to:[key]);
 if(sourceKeys?.has(from)){
  const prev=sourceKeys.get(from);sourceKeys.delete(from);
  for(const key of to)sourceKeys.set(key,prev);
 }
}

// Operate on a complete disposable questionnaire. Only return it if the
// manufacturer layout, drilling and both resulting doors can be built.
export function splitSelectedFront(fields,built,key,direction,keys,anchor){
 const selected=built?.doors.find(p=>p.key===key);
 if(!selected||!frontSplitOptions(fields,key).includes(direction))throw Error('Выберите отдельную накладную дверь.');
 const draft=structuredClone(fields),f=draft.front,sourceKeys=keys&&new Map(keys);
 let focus=key;
 if(direction==='vertical'){
  const band=bandOf(key),base=key.slice(0,key.lastIndexOf('-')+1);
  splitCopies(draft,key,[base+'left',base+'right'],true,sourceKeys);
  if(band)f.division[band]='pair';
  f.swing='pair';
  if(f.widthMode==='manual'){
   // The other band keeps its previous width.
   f.leafWidths[base+'left']=Math.round(draft.width-6)/2;
  }
 }else{
  const side=nominalSide(key),all=direction==='rows',mode=all?'pair':side;
  const scope=all||f.swing!=='pair'?'all':side;
  const members=all?['left','right']:[side];
  for(const hand of members)
   splitCopies(draft,'door-'+hand,['door-lower-'+hand,'door-upper-'+hand],false,sourceKeys);
  if(f.widthMode==='manual'){
   const width=f.leafWidths['door-left'];
   f.leafWidths={'door-lower-left':width,'door-upper-left':width};
  }
  const place=anchor?{section:anchor.section,shelf:anchor.shelf}:{axisMm:Math.round(2*selected.bottom+selected.height)/2};
  f.division={scope,above:mode,below:mode,...place};
  focus='door-lower-'+side;
 }
 const next=build(draft);
 if(activeLeafKeys(f).some(id=>!next.doors.some(p=>p.key===id)))throw Error('Для одной из створок нет места.');
 if(direction!=='vertical'){
  for(const leaf of next.doors){
   const original=built.doors.find(p=>p.key==='door-'+nominalSide(leaf.key));
   if(!original||!near(leaf.left,original.left)||!near(leaf.width,original.width))
    throw Error('При делении меняется ширина. Проверьте ширину по секциям и торцевые ручки.');
  }
 }
 return {fields:draft,sourceKeys,focus};
}
// A row needs a supporting post at the seam carrying the inner hinges.
// The remaining seams can be anywhere within their own side of that post.
export function supportedRowPlan(s,columns,pairSide='left',divider=0){
 if(![3,4].includes(columns)||!['left','right'].includes(pairSide))throw Error('Выберите три или четыре двери в ряд.');
 const pivot=columns===3&&pairSide==='right'?1:2;
 const axes=rowDividerAxes(s);
 const x=axes.length?axes[divider]:Math.round(s.width*pivot/columns);
 if(!Number.isFinite(x))throw Error('Выберите опорную стойку для стыка.');
 return {pivot,x,seams:[...(pivot===2?[Math.round(x)/2]:[]),x,...(columns-pivot===2?[Math.round(s.width+x)/2]:[])]};
}

function splitSupportedRow(fields,key,{columns,rows,pairSide='left',divider=0,seams,addPost},keys){
 const current=fields.front;
 if(rows!==1||!freeFrontAllowed(fields)||current.division||!activeLeafKeys(current).includes(key)||fields.drawerBanks?.some(Boolean))
  throw Error('Выберите одну дверь или пару накладных дверей без шуфляд.');
 const draft=structuredClone(fields),f=draft.front,sourceKeys=keys&&new Map(keys);
 const plan=supportedRowPlan(fields,columns,pairSide,divider),joints=seams??plan.seams;
 if(!Array.isArray(joints)||joints.length!==columns-1||joints.some(n=>!Number.isFinite(n)||!Number.isInteger(2*n)))
  throw Error('Укажите все стыки в миллиметрах с шагом 0,5 мм.');
 const x=joints[plan.pivot-1];
 if(fields.sections===1){
  if(!addPost||fields.sectionShelves[0]||fields.nicheSplits?.length||fields.rods?.length||fields.fittings?.length||
    fields.nichePanels?.length||fields.builtIn||fields.backPanels||fields.widthLocks?.some(v=>v!=null))
   throw Error('Для этой разбивки сначала установите опорную стойку на шаге «Полки». Автоматически стойка добавляется только в пустую секцию.');
  resizeSections(draft,2);
  draft.dividerPositions=[x-panelThickness(draft,'left')-draft.thickness/2];
  divider=0;
 }else if(!near(plan.x,x))
  throw Error('Стык с внутренними петлями должен совпасть с осью стойки. Передвиньте стойку на шаге «Полки».');
 const axes=rowDividerAxes(draft);
 const original=activeLeafKeys(current);
 for(const from of original)if([draft.machining,draft.lighting,draft.cutouts,draft.partFits,draft.doorFittings].some(map=>map?.[from]!=null))
  throw Error('Перед делением проверьте индивидуальную обработку и выравниватели на дверях.');
 delete f.widthMode;delete f.leafWidths;delete f.rowOpenings;delete f.pairSide;
 f.swing=columns===3?'triple':'four';
 if(columns===3)f.pairSide=pairSide;
 f.hingeDivider=divider;
 const targets=rowLeafKeys(f),outer=source=>source.endsWith('left')?targets[0]:targets.at(-1);
 for(const name of ['hinges','leafMaterials','leafGrain','handles','reveals'])delete f[name];
 for(const [i,target] of targets.entries()){
  const from=original.length===1?key:original[Number(i>=plan.pivot)],keep=outer(from)===target;
  const inner=rowInnerHinge(f,target),kind=inner?'half':'overlay',old=settingFor(current,from);
  const preferred=(!old.manual&&!old.push&&draft.savedHinges?.[kind])||old.article;
  const product=chooseHinge(kind,old.push,preferred);
  if(!product)throw Error('Не найдена подходящая петля для выбранной опоры.');
  const hinge={...old,article:product.article};delete hinge.central;
  (f.hinges??={})[target]=hinge;
  if(current.leafMaterials?.[from])(f.leafMaterials??={})[target]=current.leafMaterials[from];
  if(current.leafGrain?.[from])(f.leafGrain??={})[target]=current.leafGrain[from];
  if(current.handles?.[from]&&keep)(f.handles??={})[target]=structuredClone(current.handles[from]);
  const reveal={...current.reveals?.[from]};
  if(i)delete reveal.left;
  if(i<targets.length-1)delete reveal.right;
  if(Object.keys(reveal).length)(f.reveals??={})[target]=reveal;
  if(sourceKeys?.has(from))sourceKeys.set(target,sourceKeys.get(from));
 }
 for(const from of original)sourceKeys?.delete(from);
 for(const group of Object.values(draft.handleGroups??{}))if(group?.manual)
  group.manual=group.manual.map(old=>original.includes(old)?outer(old):old);
 const widths=Object.fromEntries(joints.map((v,i)=>[targets[i],v-(joints[i-1]??0)-3]));
 // A triple preset normally redistributes an unfixed divider. Preserve the
 // exact axes the manager saw before choosing the count.
 draft.dividerPositions=axes.map(v=>v-panelThickness(draft,'left')-draft.thickness/2);
 setFrontWidths(draft,'manual',widths);
 if(rowDividerAxes(draft).some((v,i)=>!near(v,axes[i])))throw Error('При делении смещается опорная стойка.');
 const result=build(draft);
 if(result.doors.length!==columns||result.doors.some(d=>d.width<100))
  throw Error('Для каждой створки оставьте не менее 100 мм с учётом зазоров.');
 return {fields:draft,sourceKeys,focus:outer(key)};
}

// One operation in the undo stack. Width and height are seam coordinates,
// measured from the outside faces, independently of the visible edge gaps.
export function sizedFrontDivision(fields,built,key,options,keys){
 const {columns,rows,x,y}=options;
 if([3,4].includes(columns))return splitSupportedRow(fields,key,options,keys);
 const f=fields.front;
 if(!f||f.division||!freeFrontAllowed(fields)||!activeLeafKeys(f).includes(key)||
    ![1,2].includes(rows)||![1,2].includes(columns)||rows*columns===1||
    f.swing==='pair'&&(columns!==2||rows!==2))
  throw Error('Выберите целую накладную дверь или пару для деления.');
 if([...(columns===2?[x]:[]),...(rows===2?[y]:[])].some(n=>!Number.isFinite(n)||!Number.isInteger(2*n)))
  throw Error('Укажите положение стыка с шагом 0,5 мм.');
 const draft=structuredClone(fields),next=draft.front,sourceKeys=keys&&new Map(keys);
 const side=nominalSide(key);
 if(columns===2&&f.swing!=='pair'){
  splitCopies(draft,key,['door-left','door-right'],true,sourceKeys);
  next.swing='pair';
 }
 if(rows===2){
  for(const hand of columns===2?['left','right']:[side])
   splitCopies(draft,'door-'+hand,['door-lower-'+hand,'door-upper-'+hand],false,sourceKeys);
  next.division={scope:'all',above:next.swing,below:next.swing,axisMm:y};
  const snap=closestSupport({...built.spec,front:next},y,8);
  if(snap)attach(next.division,snap.row);
 }
 if(columns===2)setFrontWidths(draft,'manual',rows===2?
  {'door-lower-left':x-3,'door-upper-left':x-3}:{'door-left':x-3});
 const result=build(draft);
 if(result.doors.length!==rows*columns)throw Error('Для одной из створок нет места.');
 return {fields:draft,sourceKeys,focus:'door-'+(rows===2?'lower-':'')+side};
}

// Swap only a physical bank staying behind a single reversed leaf. When a
// hinge changes sections, each unrelated bank retains its own manual choices.
export function mirrorBankPads(fields,section,accept=()=>true){
 if(fields.coupeMS161)return;
 for(const [slot,bank] of (fields.drawerBanks??[]).entries()){
  if(bank?.kind!=='internal'||sectionOf(slot)!==section||splitAt(fields,section,levelOf(slot))||!accept(slot))continue;
  for(const pads of [bank.swingPads,bank.swingReturn]){
   if(!pads||typeof pads!=='object')continue;
   for(const suffix of ['','Width','Depth']){
    const a='left'+suffix,b='right'+suffix,left=pads[a],right=pads[b];
    if(right==null)delete pads[a];else pads[a]=right;
    if(left==null)delete pads[b];else pads[b]=left;
   }
  }
 }
}

export function rekeyBand(fields,mode,value,width,mirror,keys){
 const draft=structuredClone(fields),f=draft.front,d=f.division,sourceKeys=keys&&new Map(keys);
 const row=mode==='above'?'upper':'lower',before=d[mode];
 if(d.scope!=='all'||!['left','right'].includes(before)||!['left','right'].includes(value)||before===value)
  throw Error('Выберите одиночную дверь в ряду.');
 const from='door-'+row+'-'+before,to='door-'+row+'-'+value;
 if(fields.sections===1&&fields.drawerBanks?.some(b=>b?.kind==='internal')){
  const spec=build(fields).spec,cut=anchoredShelf(spec);
  mirrorBankPads(draft,0,slot=>(spec.thickness+(spec.drawerBanks[slot].bottomOffset??0)>=cut.y)===(mode==='above'));
 }
 for(const map of [f.hinges,f.handles,f.reveals,f.edgeProfiles,f.leafMaterials,f.leafGrain,draft.doorFittings,draft.machining,draft.cutouts,draft.lighting,draft.partFits]){
  if(map?.[from]==null)continue;
  map[to]=map===f.handles?mirror(map[from],width):map[from];
  delete map[from];
 }
 for(const group of Object.values(draft.handleGroups??{}))if(group?.manual)group.manual=group.manual.map(key=>key===from?to:key);
 if(sourceKeys?.has(from)){sourceKeys.set(to,sourceKeys.get(from));sourceKeys.delete(from);}
 d[mode]=value;
 if(f.swing!=='pair')f.swing=d.below==='open'?d.above:d.below;
 build(draft);
 return {fields:draft,sourceKeys,focus:to};
}
