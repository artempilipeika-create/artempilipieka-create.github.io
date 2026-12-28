import {anchoredShelf,isFacadeProfile} from './wardrobe-door-layout.mjs';
import {activeLeafKeys,nominalSide,hingeProduct} from './wardrobe-hinge-layout.mjs';
import {rowFrontMode,setFrontWidths} from './wardrobe-row-fronts.mjs';
import {sectionSpans} from './wardrobe-layout.mjs';
import {nicheOpenings} from './wardrobe-niches.mjs';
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
 return d.axisMm??(anchoredShelf(s).y+s.thickness/2+
  (d.above==='open'?s.thickness/2:d.below==='open'?-s.thickness/2:0));
}
export function frontRegions(s,side){
 const edges=sectionSpans(s);
 const left=side==='left',i=left?0:s.sections-1;
 const options=[];
 for(const [index,p] of (left?edges:[...edges].reverse()).entries()){
  const span=left?p.right:s.width-p.left;
  if(span>603)break;
  const range=index?Math.min(i+1,i+1+(left?index:-index))+'–'+Math.max(i+1,i+1+(left?index:-index)):String(i+1);
  const name=index?'Секции '+range:'Секция '+range;
  options.push({name,span,low:0,high:s.height,followSections:index+1});
  if(!index)for(const [n,b] of nicheOpenings(s,i).entries()){
   if(b.overlayBottom===0&&b.overlayTop===s.height)continue;
   options.push({name:name+' · ниша '+(n+1),span,low:b.overlayBottom,high:b.overlayTop,followSections:1,followLevel:n});
  }
 }
 return options;
}
export function coveredFront(fields,side,{span,low,high,followSections,followLevel}){
 const draft=structuredClone(fields);
 draft.front??={swing:side,offset:90};
 if(draft.front.swing!==side||draft.front.division)throw Error('Сначала выберите одну дверь с петлями на нужной боковине.');
 draft.front.coverage={span,low,high};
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
 return draft;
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
 for(const map of [f.hinges,f.handles,f.reveals,f.leafMaterials]){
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
// One operation in the undo stack. Width and height are seam coordinates,
// measured from the outside faces, independently of the visible edge gaps.
export function sizedFrontDivision(fields,built,key,{columns,rows,x,y},keys){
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
 }
 if(columns===2)setFrontWidths(draft,'manual',rows===2?
  {'door-lower-left':x-3,'door-upper-left':x-3}:{'door-left':x-3});
 const result=build(draft);
 if(result.doors.length!==rows*columns)throw Error('Для одной из створок нет места.');
 return {fields:draft,sourceKeys,focus:'door-'+(rows===2?'lower-':'')+side};
}

export function rekeyBand(fields,mode,value,width,mirror,keys){
 const draft=structuredClone(fields),f=draft.front,d=f.division,sourceKeys=keys&&new Map(keys);
 const row=mode==='above'?'upper':'lower',before=d[mode];
 if(d.scope!=='all'||!['left','right'].includes(before)||!['left','right'].includes(value)||before===value)
  throw Error('Выберите одиночную дверь в ряду.');
 const from='door-'+row+'-'+before,to='door-'+row+'-'+value;
 for(const map of [f.hinges,f.handles,f.reveals,f.edgeProfiles,f.leafMaterials,draft.doorFittings,draft.machining,draft.cutouts,draft.lighting,draft.partFits]){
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
