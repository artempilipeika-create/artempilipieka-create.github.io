import {wardrobeHardware} from './wardrobe-aks-native.mjs';
import {resolvedCoverage} from './wardrobe-niches.mjs';
import {sectionWidths as calculatedWidths,columnSlots} from './wardrobe-layout.mjs';
import {canLight,rodLightRuns} from './wardrobe-lighting.mjs';
import {canMachine,rearClearance} from './panel-machining.mjs';
import {secureDoorShelf} from './wardrobe-door-layout.mjs';
import {settingFor,usesDivider,fitAutomaticHinges,activeLeafKeys,hingeProduct} from './wardrobe-hinge-layout.mjs';
import {fitSwingPads} from './wardrobe-drawers.mjs';
import {fitCoupeReturns} from './coupe-access.mjs';
import {rowFrontMode,refitFrontWidths} from './wardrobe-row-fronts.mjs';
import {footPlan} from './wardrobe-feet.mjs';
import {bodyWidth,lowerBodyHeight,savedTrimExtension} from './wardrobe-trim-layout.mjs';
import {footHeight,deferredFootLift} from './plinth-options.mjs';
import {validateJoints,nativeCarcassJoints,jointOptions,defaultDividerJoints,minimumDividerCamDepth,supportsCarcassJoints} from './carcass-joints.mjs';
import {buildCarcass} from './carcass-model.mjs';
import {shelfSupportPlan} from './sekura.mjs';
import {choice,defaultShelf,designShelfGap,designShelfSetback,shelfRows} from './shelf-choices.mjs';
import {fitNicheBanks,prepareDrawerCovers,secureNicheSupports,widestReveal} from './wardrobe-niches.mjs';
export {sectionWidths} from './carcass-model.mjs';
import {SLIDING_RESERVE} from './modus-ms161.mjs';
export const WARDROBE_STEPS=['Корпус','Полки','Наполнение','Фасады','Материалы'];
// Imported questionnaires may be overlaid on newWardrobe(). Both explicit
// legacy choices (false = layers, true = return) and fitted dimensions take
// priority over a default belonging to a fresh, as-yet-unfitted cabinet.
export const automaticSwingPads=(fields,bank)=>!!bank.swingPads||
 !!(fields.autoSwingPads&&fields.defaultSwingReturn==null&&!bank.swingReturn&&
 !bank.spacerLeftMm&&!bank.spacerRightMm&&!(bank.height!=null&&bank.bottomOffset!=null));
export const newWardrobe=()=>({autoSwingPads:true,width:800,height:2200,depth:577,thickness:18,sections:1,sectionShelves:[0],back:true,
 joints:{top:'confirmat',bottom:'confirmat'},assembly:{dividerTop:'confirmat',dividerBottom:'confirmat'},drawerFixing:'confirmat'});
export function resizeDividerChoices(fields){
 if(!supportsCarcassJoints(fields)||fields.sections<=1){delete fields.dividerJoints;return;}
 fields.dividerJoints=Array.from({length:fields.sections-1},(_,i)=>fields.dividerJoints?.[i]??defaultDividerJoints(fields));
}

// Keep edits transactional. Do not silently substitute default clips,
// machining or LEDs when the new stock is incompatible with a fitting.
function verifyResize(fields){
 const spec=wardrobeSpec(fields),group_id='body-check';
 for(const table of ['lighting','machining','cutouts','partFits'])for(const [key,original] of Object.entries(fields[table]??{})){
  if(original&&(!Array.isArray(original)||original.length)&&!spec[table]?.[key])
   throw Error('Размер несовместим с настройкой детали «'+key+'». Проверьте её перед изменением корпуса.');
 }
 const built=buildCarcass(spec,{idPrefix:group_id});
 const issue=built.drawerIssues?.[0]??built.rodIssues?.[0];
 if(issue)throw Error(issue);
 const parts=built.items.map(i=>({...i,assistant_carcass:{spec,group_id}}));
 nativeCarcassJoints(parts);
 for(const part of parts)if(part.blank_binding){
  const support=shelfSupportPlan(part,parts);
  if(support.error)throw Error(part.name+' · '+support.error);
 }
 return built;
}

export function resizeInstalledDepth(fields,depth){
 if(!Number.isFinite(depth)||depth<=0)throw Error('Введите готовую глубину шкафа в миллиметрах.');
 const f=structuredClone(fields);
 let installed=buildCarcass(wardrobeSpec(f),{idPrefix:'depth-check'}).envelope.depth;
 for(let i=0;i<3;i++){
  const delta=Math.round(depth-installed);
  if(!delta)break;
  f.depth+=delta;
  installed=verifyResize(f).envelope.depth;
 }
 if(Math.abs(depth-installed)>.001)throw Error('Проверьте выступы и толщину фасадов. Глубина ЛДСП задаётся в целых миллиметрах.');
 return f;
}

export function canFollowBodyStock(f,z){
 return z.kind==='shelves'&&!f.desk&&!f.dresser&&!f.kitchenModel&&!f.coupeMS161&&!f.front?.topProfile&&!f.front?.division?.gola&&
  !z.columns?.some((_,c)=>columnSlots(f,z.section,z.level,c).length);
}
export function resizeWardrobeStock(fields,thickness,{includePartitions=false}={}){
 if(![16,18,25].includes(thickness))throw Error('Выберите толщину плиты 16, 18 или 25 мм.');
 const f=structuredClone(fields),from=f.thickness;
 if(thickness===from)return f;
 let before;
 try{before=buildCarcass(wardrobeSpec(f),{idPrefix:'stock-before'}).envelope;}catch{/* An invalid draft can be repaired by selecting the required stock. */}
 f.thickness=thickness;
 for(const z of f.nicheSplits??[])if(z.kind==='shelves'){
  if(includePartitions&&thickness===16&&canFollowBodyStock(f,z))z.postStock=16;
  else if(thickness!==16)delete z.postStock;
 }
 resizeDividerChoices(f);
 for(const [section,row] of shelfRows(f).entries())for(const [level,value] of row.entries()){
  try{choice(value,thickness);}catch{
   throw Error('Секция '+(section+1)+' · полка '+(level+1)+' · выбранный держатель не подходит для '+thickness+' мм. Сначала выберите другой держатель.');
  }
 }
 if(f.backPanels?.includes('body'))f.depth+=from-thickness;
 refitFrontWidths(f);
 const built=verifyResize(f),after=built.envelope;
 if(before&&['width','depth','height'].some(k=>Math.abs(before[k]-after[k])>.001))
  throw Error('При изменении толщины изменится общий габарит. Проверьте обрамление и заднюю стенку.');
 if(f.widthLocks?.some(n=>n!=null))f.dividerPositions=[...built.spec.dividerPositions];
 return f;
}
function hingesInGaps(built,bank){
 const zero=built.spec.elevation+(footHeight(built.spec)-deferredFootLift(built.spec));
 return built.hingeLocations.filter(h=>{
  const edge=h.side==='left'?bank.left:bank.right;
  return Math.abs(h.x-edge)<.01&&bank.faces.some((f,i)=>i&&h.y-zero>bank.faces[i-1].y+bank.faces[i-1].height&&h.y-zero<f.y);
 }).length;
}

// If an entire set of axes was forced outside a bank by narrow reveals,
// try one more stock layer. Keep it only if the physical fit improves.
function fitNarrowReveals(spec,build,original){
 if(original.drawerIssues.length)return original;
 let fitted=original;
 const zero=spec.elevation+(footHeight(spec)-deferredFootLift(spec));
 for(const [slot,bank] of (spec.drawerBanks??[]).entries()){
  if(bank?.kind!=='internal'||bank.swingPads||bank.swingReturn||!bank.layout||bank.gap>=18||bank.faces.length<2||bank.faces.some(f=>f.system))continue;
  const b=fitted.drawerBanks[slot],trial={...bank};
  const missed=['left','right'].filter(side=>{
   const pad=side==='left'?b.spacerL:b.spacerR,edge=side==='left'?b.left:b.right;
   if(!pad||pad>=72||b.hingeAxes?.[side]?.length)return false;
   if(!fitted.hingeLocations.some(h=>h.side===side&&Math.abs(h.x-edge)<.01&&h.target-zero>=b.base&&h.target-zero<=b.top))return false;
   trial[side==='left'?'spacerLeftMm':'spacerRightMm']=pad+18;
   return true;
  });
  if(!missed.length)continue;
  spec.drawerBanks[slot]=trial;
  try{
   const candidate=build(),row=candidate.drawerBanks[slot];
   if(!candidate.drawerIssues.length&&hingesInGaps(candidate,row)>hingesInGaps(fitted,b)&&
      missed.every(side=>row.hingeAxes?.[side]?.length)){
    fitted=candidate;
    continue;
   }
  }catch{
   // A selected guide, fixed face width or narrow opening can rule out the extra layer.
  }
  spec.drawerBanks[slot]=bank;
 }
 return fitted;
}

function fitCupClearance(spec,build,original){
 const candidates=[];
 for(const [i,bank] of (spec.drawerBanks??[]).entries()){
  if(!bank)continue;
  if(spec.front&&!bank.swingReturn&&bank.kind==='internal'&&widestReveal(bank)>=18)candidates.push(i);
 }
 if(!candidates.length)return original;
 for(const i of candidates)spec.drawerBanks[i].hingeClearanceMm=5;
 try{
  const trial=build();
  let retained=0;
  for(const i of candidates){
   const bank=trial.drawerBanks[i];
   if(bank.hingeSetback&&hingesInGaps(trial,bank)>hingesInGaps(original,original.drawerBanks[i]))retained++;
   else delete spec.drawerBanks[i].hingeClearanceMm;
  }
  if(!retained)return original;
  const fitted=retained===candidates.length?trial:build();
  if(fitted.hingeConflicts.length<=original.hingeConflicts.length)return fitted;
 }catch{
  // Only the trial depth failed (e.g. adjacent fitted hardware). The original
  // assembly above was already built and checked with its full guide length.
 }
 for(const i of candidates)delete spec.drawerBanks[i].hingeClearanceMm;
 return original;
}

// Choose stock guides and verify the assembled fittings before changing a
// bank. A bank that cannot be recessed safely keeps its fitted spacer reliefs.
function fitDrawerHingeDepths(spec,group_id){
 const build=()=>buildCarcass(spec,{idPrefix:group_id});
 for(const bank of spec.drawerBanks??[])if(bank){
  delete bank.hingeDepthFit;delete bank.hingeClearanceMm;
 }
 if(spec.coupeMS161)fitCoupeReturns(spec,build);
 let fitted=fitCupClearance(spec,build,build());
 if(!spec.front)return fitted;
 // First let the hinge solver try every usable reveal. Only the unsupported
 // side of that bank changes if the hinges cannot fit between the fronts.
 const forced=new Set(),base=spec.elevation+footHeight(spec)-deferredFootLift(spec);
 for(let pass=0;pass<(spec.drawerBanks?.length??0)*2;pass++){
  const before=forced.size;
  for(const b of fitted.drawerBanks.filter(b=>b?.swingPads)){
   const misses=new Set(b.missedSides);
   for(const hit of fitted.hingeConflicts)if(hit.slot===b.slot||hit.section===b.section&&hit.y>=b.base+base&&hit.y<=b.top+base)misses.add(hit.side);
   for(const side of misses){
    if(!b.swingPads[side]&&b.mirrorSide!==side&&(side==='left'?b.spacerL:b.spacerR)===18)forced.add(b.slot+':'+side);
   }
  }
  if(before===forced.size)break;
  fitSwingPads(spec,forced);
  for(const bank of spec.drawerBanks)if(bank?.swingReturn)delete bank.hingeClearanceMm;
  fitted=build();
 }
 const cuts=bank=>(bank.cuts?.left?.length??0)+(bank.cuts?.right?.length??0);
 const zero=spec.elevation+(footHeight(spec)-deferredFootLift(spec));
 const drift=(model,bank)=>model.hingeLocations.filter(h=>Math.abs(h.x-(h.side==='left'?bank.left:bank.right))<.01&&
  Math.min(h.target,h.y)<=zero+bank.top&&Math.max(h.target,h.y)>=zero+bank.base)
  .reduce((sum,h)=>sum+(h.y-h.target)**2,0);
 for(const [slot,bank] of (spec.drawerBanks??[]).entries()){
  if(bank?.kind!=='internal'||bank.swingReturn||bank.swingPads||bank.faces.some(face=>face.system))continue;
  const current=fitted.drawerBanks[slot];
  if(!current.spacerL&&!current.spacerR)continue;
  const misplaced=drift(fitted,current),notches=cuts(current),issues=fitted.drawerIssues.length;
  if(!notches&&!misplaced&&!fitted.hingeConflicts.some(p=>p.section===current.section))continue;
  bank.hingeDepthFit='recessed';
  try{
   const trial=build(),recessed=trial.drawerBanks[slot];
   if(recessed.hingeSetback>0&&!cuts(recessed)&&
       trial.drawerIssues.every(issue=>fitted.drawerIssues.includes(issue))&&
       (trial.drawerIssues.length<issues||hingesInGaps(trial,recessed)>=hingesInGaps(fitted,current)&&
        drift(trial,recessed)<=misplaced&&(notches||drift(trial,recessed)<misplaced))){
    delete bank.hingeClearanceMm;
    fitted=trial;
    continue;
   }
  }catch{
   // There may be no shorter guide in the chosen series.
  }
  delete bank.hingeDepthFit;
 }
 return fitNarrowReveals(spec,build,fitted);
}

import {assignHinges} from './case-settings.mjs';
import {refreshPullGroups} from './handle-groups.mjs';
export function wardrobeSpec(f){
 const sections=Number(f.sections),counts=f.sectionShelves;
 if(!Number.isInteger(sections)||sections<1||sections>4||!Array.isArray(counts)||counts.length!==sections)throw Error('Выберите от одной до четырёх секций.');
 if(counts.some(n=>!Number.isInteger(n)||n<0||n>10))throw Error('В секции может быть от 0 до 10 полок.');
 const spec={recipe:sections===1?'shelves':'divided',width:Number(f.width),height:Number(f.height),depth:Number(f.depth),thickness:Number(f.thickness),shelves:Math.max(...counts),sections,sectionShelves:[...counts],back:f.back,elevation:f.elevation??0,shelfSetback:designShelfSetback(f),dividerSetback:1,shelfGap:designShelfGap(f),edgeThickness:f.edgeThickness??1,edgePolicy:f.edgePolicy??'front'};
 if(f.workRules)spec.workRules=structuredClone(f.workRules);
 if(f.builtIn)spec.builtIn=structuredClone(f.builtIn);
 if(f.facadeGaps&&!f.coupeMS161&&!f.desk&&!f.dresser)spec.facadeGaps=structuredClone(f.facadeGaps);
 if(f.handleGroups)spec.handleGroups=structuredClone(f.handleGroups);
 if(f.coupeMS161)spec.coupeMS161=structuredClone(f.coupeMS161);
 if(f.desk)spec.desk=f.desk;
 if(f.edging)spec.edging={...f.edging};
 if(f.dresser)spec.dresser=structuredClone(f.dresser);
 if(f.dresser?.installation==='wall'&&f.hanger)spec.hanger=f.hanger;
 if(f.gluedPanels?.length)spec.gluedPanels=[...f.gluedPanels];
 if(f.glueLayers&&spec.gluedPanels){
   const chosen=Object.entries(f.glueLayers).filter(([key,v])=>spec.gluedPanels.includes(key)&&v&&Object.keys(v).length);
   if(chosen.length)spec.glueLayers=structuredClone(Object.fromEntries(chosen));
 }
 if(f.overallWidth!=null){
  if(!Number.isInteger(f.overallWidth)||f.overallWidth<200||f.overallWidth>4800)throw Error('Общая ширина шкафа должна быть от 200 до 4800 мм.');
  spec.width=bodyWidth(f);
  if(!Number.isInteger(spec.width)||spec.width<200||spec.width>2400)throw Error('На корпус остаётся '+spec.width+' мм. Допустимо от 200 до 2400 мм. Проверьте общую ширину и боковые планки.');
  if(f.surround?.left||f.surround?.right||f.surround?.cap)spec.overallWidth=f.overallWidth;
 }
 if(f.overallHeight!=null){
  if(!Number.isInteger(f.overallHeight)||f.overallHeight<200||f.overallHeight>5000)throw Error('Общая высота от пола должна быть от 200 до 5000 мм.');
  // Older, deliberately taller bespoke trims can project above the ceiling panel.
  if(!savedTrimExtension(f))spec.overallHeight=f.overallHeight;
  spec.height=lowerBodyHeight(f);
  if(spec.height<200||spec.height>3000)throw Error('На основной корпус остаётся '+spec.height+' мм. Допустимо от 200 до 3000 мм. Проверьте общую высоту, опоры, антресоль и закладную.');
 }
 if(f.surround&&Object.values(f.surround).some(Boolean))spec.surround=structuredClone(f.surround);
 if(f.liftFront){
  spec.liftFront={...structuredClone(f.liftFront),height:spec.height};
 }
 // Persist the new automatic joint explicitly. Untouched saved assemblies
 // without a fit value must still reproduce their original cut list.
 const cap=spec.surround?.cap;
 if(cap&&!cap.fit&&cap.length==null&&(f.overallWidth!=null||f.assembly?.visibleLeft||f.assembly?.visibleRight))cap.fit='visible';
 if(cap&&cap.fit!=='visible')delete cap.sheets;
 if(f.machining&&Object.keys(f.machining).length)spec.machining=structuredClone(f.machining);
 if(f.cutouts&&Object.keys(f.cutouts).length)spec.cutouts=structuredClone(f.cutouts);
 if(f.partFits&&Object.keys(f.partFits).length)spec.partFits=structuredClone(f.partFits);
 if(f.back&&f.backMount)spec.backMount=structuredClone(f.backMount);
 if(f.backDivider!=null)spec.backDivider=f.backDivider;
 if(f.backGrid)spec.backGrid=structuredClone(f.backGrid);
 if(f.backPanels&&f.back&&sections>1){
  spec.backPanels=Array.from({length:sections},(_,i)=>f.backPanels[i]??'hdf');
 }
 if(f.lighting&&Object.keys(f.lighting).length)spec.lighting=structuredClone(f.lighting);
 if(f.fittings?.length)spec.fittings=structuredClone(f.fittings);
 if(f.doorFittings&&f.front)spec.doorFittings=structuredClone(f.doorFittings);
 if(f.rods?.length)spec.rods=structuredClone(f.rods);
 if(f.clearLayout)spec.clearLayout=true;
 if(f.drawerFixing||f.bottomFit==='none'||f.nicheSplits?.length)spec.drawerFixing=f.drawerFixing??'cam_dowel';
 if(spec.drawerFixing&&!['cam_dowel','confirmat','confirmat_dowel'].includes(spec.drawerFixing))throw Error('Выберите крепёж полок у шуфляд.');
 if(f.gapLocks?.some(row=>row?.length))spec.gapLocks=counts.map((n,i)=>(f.gapLocks[i]??[]).filter(k=>k<=n));
 if(f.topGaps?.some(n=>n!=null))spec.topGaps=Array.from({length:sections},(_,i)=>f.topGaps[i]??null);
 if(f.nicheSplits?.length)spec.nicheSplits=structuredClone(f.nicheSplits);
 if(f.nichePanels?.length)spec.nichePanels=structuredClone(f.nichePanels);
 if(f.bottomFit==='none'){spec.bottomFit='none';if(f.braceOffset)spec.braceOffset=f.braceOffset;}
 if(f.shelfLevels){
   const levels=counts.map((count,section)=>Array.from({length:count},(_,i)=>f.shelfLevels[section]?.[i]??null));
   if(levels.some(row=>row.some(Boolean)))spec.shelfLevels=levels;
 }
 if(f.front){
   spec.front={...f.front,autoHinges:true};
   if(f.front.hinges)spec.front.hinges=Object.fromEntries(Object.keys(f.front.hinges).map(key=>[key,settingFor(f.front,key)]));
   assignHinges({front:spec.front,savedHinges:f.savedHinges});
   for(const name of ['leafMaterials','leafGrain'])if(spec.front[name]){
    const active=activeLeafKeys(spec.front);
    const entries=Object.entries(spec.front[name]).filter(([key])=>active.includes(key)&&
      !hingeProduct(spec.front,key).frame&&!spec.front.hinges?.[key]?.special);
    if(entries.length)spec.front[name]=Object.fromEntries(entries);
    else delete spec.front[name];
   }
   delete spec.front.fitInternalHinges;
   if(!rowFrontMode(f.front.swing)&&f.drawerBanks?.some(bank=>bank?.kind==='internal')&&usesDivider(f.front))spec.front.fitInternalHinges=true;
 }
 if(f.back&&f.backThickness)spec.backThickness=f.backThickness;
 for(const key of ['topFit','bottomFit'])if(f[key]==='overlay')spec[key]='overlay';
 if(f.feet)spec.feet={layout:'width',article:f.feet.article,front:f.feet.front,rear:f.feet.rear,...(f.feet.left==='side'?{left:'side'}:{}),...(f.feet.right==='side'?{right:'side'}:{})};
 if(f.feet?.positions)spec.feet.positions=structuredClone(f.feet.positions);
 if(spec.front&&f.feet?.floorGap!=null&&!f.desk&&!f.dresser&&!f.coupeMS161)spec.feet.floorGap=f.feet.floorGap;
 if(f.feet?.toeMode&&!f.desk&&!f.coupeMS161)spec.feet.toeMode=f.feet.toeMode;
 if(f.feet&&spec.feet.toeMode!=='none'&&!f.desk&&!f.coupeMS161&&!f.dresser&&!f.kitchenModel){
  if(f.feet.toeGap!=null&&f.feet.toeGap!==3)spec.feet.toeGap=f.feet.toeGap;
  if(f.feet.toeRear)spec.feet.toeRear=true;
  if(f.feet.toeSkipFront)spec.feet.toeSkipFront=true;
 }
 if(f.feet?.toeReturns&&spec.feet.toeMode!=='none'&&!f.desk&&!f.coupeMS161&&!f.dresser){
  spec.feet.toeReturns=f.feet.toeReturns;
  if(f.feet.toeJoint==='sides'&&!spec.feet.toeSkipFront)spec.feet.toeJoint='sides';
 }
 if(f.feet?.plinthMaterial)spec.feet.plinthMaterial=f.feet.plinthMaterial;
 if(f.dividerPositions!=null&&sections>1)spec.dividerPositions=[...f.dividerPositions];
 refitFrontWidths(spec);
 if(f.widthLocks?.some(v=>v!=null)){
   if(spec.front?.widthMode&&spec.dividerPositions)throw Error('Снимите фиксацию секций или верните фасады в режим «По секциям».');
   spec.widthLocks=[...f.widthLocks];let x=0;
   spec.dividerPositions=calculatedWidths(spec).slice(0,-1).map(w=>{x+=w+spec.thickness;return x-spec.thickness;});
 }
 for(const zone of spec.nicheSplits??[])if(zone.lockedRight!=null)zone.leftWidth=calculatedWidths(spec)[zone.section]-(zone.postStock??18)-zone.lockedRight;
 if(f.assembly)spec.assembly=structuredClone(f.assembly);
 if(f.joints)spec.joints={...f.joints,...(spec.bottomFit==='none'?{bottom:'none'}:{})};
 if(sections>1&&supportsCarcassJoints(spec)){
   const settings={...spec,dividerJoints:f.dividerJoints};resizeDividerChoices(settings);
   spec.dividerJoints=settings.dividerJoints.map((row,i)=>{
     for(const scheme of [row.top,row.bottom]){
       if(!Object.hasOwn(jointOptions,scheme))throw Error('Выберите крепёж внутренней стойки '+(i+1)+'.');
       const minimum=minimumDividerCamDepth(spec);
       if(scheme.endsWith('_dowel')&&spec.depth-rearClearance(spec)-(spec.coupeMS161?SLIDING_RESERVE:spec.dividerSetback)<minimum)throw Error('Стойка '+(i+1)+' · для эксцентрика со шкантом нужна глубина стойки от '+minimum+' мм.');
     }
     return {...row};
   });
 }
 validateJoints(spec);footPlan(spec);
 if(f.shelfChoices)spec.shelfChoices=shelfRows(f);
 if(f.drawerBanks?.some(Boolean))spec.drawerBanks=structuredClone(f.drawerBanks);
 if(f.drawerReturns?.length&&spec.drawerBanks){
  const keep=f.drawerReturns.filter(r=>spec.drawerBanks[r.slot]?.faces.length===1);
  if(keep.length)spec.drawerReturns=structuredClone(keep);
 }
 for(const bank of spec.drawerBanks??[])if(bank){
  if(bank.kind!=='internal'||!bank.layout||spec.coupeMS161||spec.dresser||spec.desk||spec.kitchenModel){
   delete bank.swingReturn;delete bank.swingPads;
  }else if(!bank.swingPads&&!bank.swingReturn){
   if(f.defaultSwingReturn)bank.swingReturn={};
   else if(automaticSwingPads(f,bank))bank.swingPads={};
  }
  if(bank.coupeReturn&&(!spec.coupeMS161||bank.kind!=='internal')){
   delete bank.coupeReturn;delete bank.coupeLeft;delete bank.coupeRight;
  }
 }
 prepareDrawerCovers(spec);
 secureDoorShelf(spec);
 secureNicheSupports(spec);
 if(spec.front?.coverage?.followSections)spec.front.coverage=resolvedCoverage(spec);
 const rows=shelfRows(spec);
 for(const row of rows)for(const value of row)choice(value,spec.thickness);
 if(!rows.some(row=>row.some(value=>value!==defaultShelf)))delete spec.shelfChoices;
 if(spec.drawerBanks)spec.drawerBanks=fitNicheBanks(spec,spec.drawerBanks);
 if(spec.drawerBanks){
  fitAutomaticHinges(spec);
  fitSwingPads(spec);
 }
 refreshPullGroups(spec);
 const group_id='questionnaire';
 const built=fitDrawerHingeDepths(spec,group_id);
 for(const placed of built.rods??[]){
   const rod=spec.rods?.find(r=>r.id===placed.id);if(!rod)continue;
   if(rod.floorMm!=null||rod.roofMm!=null)rod.offset=placed.offset;
   if(rod.frontMm!=null)rod.fromBack=placed.fromBack;
 }
 if(spec.overallWidth!=null&&built.width!==spec.overallWidth)throw Error('Деталь выступает за общую ширину шкафа на '+(built.width-spec.overallWidth)+' мм. Проверьте длину закладной и выступ фасада.');
 if(spec.lighting){
   const eligible=new Set(built.parts.filter(canLight).map(p=>p.key));
   spec.lighting=Object.fromEntries(Object.entries(spec.lighting).filter(([key])=>eligible.has(key)));
   if(!Object.keys(spec.lighting).length)delete spec.lighting;
 }
 if(f.lightKit){
   const runs=[...Object.values(spec.lighting??{}).flat(),...rodLightRuns(built)];
   if(runs.length){
     spec.lightKit={control:f.lightKit.control??'touch'};
     if(f.lightKit.circuits)spec.lightKit.circuits=structuredClone(f.lightKit.circuits);
     if(Object.keys(f.lightKit.prices??{}).length)spec.lightKit.prices={...f.lightKit.prices};
     if(f.lightKit.holders!=null&&runs.some(row=>row.system==='lira-17.5x6.5'))spec.lightKit.holders=f.lightKit.holders;
     if(f.lightKit.holders1708!=null&&runs.some(row=>row.system==='lira-1708'))spec.lightKit.holders1708=f.lightKit.holders1708;
   }
 }
 if(spec.machining){
   const panels=new Set(built.parts.filter(p=>canMachine(p.item)).map(p=>p.key));
   spec.machining=Object.fromEntries(Object.entries(spec.machining).filter(([key])=>panels.has(key)));
   if(!Object.keys(spec.machining).length)delete spec.machining;
 }
 const fixedShelves=rows.some(row=>row.includes('board/confirmat')||row.includes('board/cam_dowel')||row.includes('board/confirmat_dowel'));
 const primeDrawers=spec.drawerBanks?.some(b=>b?.railFamily==='concealed'||b?.faces?.some(f=>f.guide?.railFamily==='concealed')||b?.spacerLeftMm||b?.spacerRightMm||b?.coupeReturn);
 if(fixedShelves||primeDrawers||spec.joints||spec.dividerJoints){
  const panels=built.items.map(i=>({...i,assistant_carcass:{spec,group_id}}));
  if(!built.drawerBanks?.some(b=>b?.swingReturn||b?.coupeReturn)&&(fixedShelves||spec.joints||spec.dividerJoints))nativeCarcassJoints(panels);
  if(primeDrawers&&!built.drawerIssues.length)wardrobeHardware(panels);
 }
 return spec;
}
export function questionnaireMaterialError(m,thickness){return !m?.variant_id?'Выберите материал из каталога.':Number(m.thickness)!==thickness?'Нужен материал толщиной '+thickness+' мм.':'';}

export async function searchQuestionnaireMaterials(bridge,query,thickness){
 const result=await bridge.request('/catalogue/materials?q='+encodeURIComponent(query.trim())+'&thickness='+thickness+'&limit=100');
 return result.items.filter(item=>item.variant_id&&Number(item.thickness)===thickness).slice(0,12);
}
