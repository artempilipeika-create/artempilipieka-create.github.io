import {installedProduct} from './modus-install.mjs';
import {fitGaps} from './facade-gaps.mjs';
import {footHeight,supportsFloorDoor} from './plinth-options.mjs';
import {sinkPlan} from './sink-drawer.mjs';
import {dresserLeaves} from './dresser-layout.mjs';
import {isEdgePull} from './wardrobe-edge-pulls.mjs';
import {sectionSpans,sectionWidths,levelOf,isRightBank,panelThickness} from './wardrobe-layout.mjs';
import {nicheOpenings,resolvedCoverage,coverageAnchor} from './wardrobe-niches.mjs';
import {adjustedHingeDoors,middleDivider,usesDivider,hingeProduct,mountKey,insetDepth,insetPanelDepth,leafDepth,settingFor,doorPushGap,rowGap} from './wardrobe-hinge-layout.mjs';
import {rowFrontMode,rowDividerAxes,rowDoorSpans,rowLeafKeys,rowOpening,widthSeams} from './wardrobe-row-fronts.mjs';
import {overlayFronts} from './wardrobe-fronts.mjs';
import {doorZones,drawerSections} from './wardrobe-drawers.mjs';
import {isFacadeProfile,hasFacadeProfiles,planFacadeProfiles} from './wardrobe-facade-profiles.mjs';
export {isFacadeProfile,hasFacadeProfiles,sectionSpans};
import catalogue from './pull-catalogue.mjs';

import {resolveFloor} from './pull-catalogue.mjs';
export const doorHardware=catalogue;
export const surfacePullFinishes=Object.freeze({
  'black':{color:'#343639',roughness:.48,metalness:.38},
  'chrome':{color:'#d8dee4',roughness:.16,metalness:.91},
  'mattChrome':{color:'#c1c7cb',roughness:.36,metalness:.76},
  'steel':{color:'#b9bfbe',roughness:.34,metalness:.80},
  'satin':{color:'#c3beb0',roughness:.42,metalness:.67},
  'brushedGold':{color:'#d8b46c',roughness:.31,metalness:.80},
  'nickel':{color:'#cecac1',roughness:.26,metalness:.81},
  'graphite':{color:'#66666a',roughness:.35,metalness:.63},
  'plastic':{color:'#d3d5d8',roughness:.28,metalness:.48},
});
export const isSurfacePull=part=>part?.mount==='surface';
export const pullHalfWidth=part=>Math.max(...part.bounds.map(point=>Math.abs(point[1])));
export const doorKeyPattern=/^door-(?:(lower|upper|section-[0-3])-)?(left|right)$/;
export const doorSide=key=>doorKeyPattern.exec(key)?.[2];
export const doorLabel=(key,front)=>{
 const [,row,side]=doorKeyPattern.exec(key)??[];
 if(rowFrontMode(front?.swing)&&row?.startsWith('section-')){
  return 'Фасад '+(rowLeafKeys(front).indexOf(key)+1)+' · петли '+(rowOpening(front,key)==='left'?'слева':'справа');
 }
 if(row?.startsWith('section-'))return 'Секция '+(Number(row.slice(8))+1)+' · петли '+(side==='left'?'слева':'справа');
 return (row==='upper'?'Верхняя ':row==='lower'?'Нижняя ':'')+(side==='right'?'правая':'левая')+' дверь';
};
const edges=['left','right','bottom','top'];
const isVertical=edge=>edge==='left'||edge==='right';
const near=(a,b)=>Math.abs(a-b)<.001;

function divisionSpan(s,scope){
 const middle=usesDivider(s.front)?middleDivider(s).x:s.sections===2?sectionSpans(s)[0].right:s.width/2;
 return {left:scope==='right'?middle:0,right:scope==='left'?middle:s.width};
}
export function doorShelfOptions(s,scope='all'){
 const span=divisionSpan(s,scope),sections=sectionSpans(s);
 const active=sections.map((bounds,i)=>({...bounds,i})).filter(b=>b.left<span.right&&b.right>span.left);
 if(!active.length)return [];
 const boards=active.map(({i})=>nicheOpenings(s,i).slice(0,-1).map((r,j)=>{
   const isBoard=(s.shelfChoices?.[i]?.[j]??'board/95388').startsWith('board/');
   return isBoard?{section:i,shelf:j,y:r.top}:null;
 }).filter(Boolean));
 return boards[0].flatMap(first=>{
   const matches=boards.map(row=>row.find(b=>near(b.y,first.y)));
   return matches.every(Boolean)?[{...span,y:first.y,matches}]:[];
 });
}
export function doorAnchorIndex(s,section){
 const d=s.front?.division;if(!d||d.axisMm!=null)return -1;
 if(d.section===section)return d.shelf;
 const span=divisionSpan(s,d.scope),bay=sectionSpans(s)[section];
 if(!bay||bay.left>=span.right||bay.right<=span.left)return -1;
 const anchor=nicheOpenings(s,d.section)[d.shelf];
 if(!anchor)return -1;
 return nicheOpenings(s,section).slice(0,-1).findIndex(r=>near(r.top,anchor.top));
}
export function anchoredShelf(s){
 const d=s.front?.division;if(!d)return null;
 if(d.axisMm!=null){
  const f=s.front;
  if(d.section!=null||d.shelf!=null||!Number.isInteger(2*d.axisMm)||d.axisMm<30||d.axisMm>s.height-30||d.below==='open'&&d.above==='open')
   throw Error('Укажите высоту стыка внутри корпуса с шагом 0,5 мм и оставьте хотя бы одну дверь.');
  if(s.kitchenModel||s.dresser||s.desk||s.coupeMS161||d.gola||d.cutHeight||f.topProfile||
     Object.keys(f.edgeProfiles??{}).length||Object.values(f.handles??{}).some(isFacadeProfile)||
     Object.keys(f.hinges??{}).some(key=>f.hinges[key].special||hingeProduct(f,key).frame||hingeProduct(f,key).kind!=='overlay'))
   throw Error('Для свободного стыка нужны накладные двери с боковыми петлями без профиля Gola.');
  // Layout and drawer code express a seam as the bottom of its supporting shelf.
  // An empty match list is intentional. A free axis never creates or fixes a board.
  return {...divisionSpan(s,d.scope),y:d.axisMm-s.thickness/2,matches:[]};
 }
 const selected=doorShelfOptions(s,d.scope).find(row=>row.matches.some(b=>b.section===d.section&&b.shelf===d.shelf));
 if(!selected)throw Error('Для стыка выберите полку из ЛДСП на одной высоте по всей ширине этих дверей.');
 return selected;
}
export function secureDoorShelf(s){
 const d=s.front?.division;if(!d)return;
 const selected=anchoredShelf(s);
 if(!selected.matches.length)return;
 const rows=Array.from({length:s.sections},(_,i)=>Array.from({length:s.sectionShelves?.[i]??s.shelves},(_,j)=>s.shelfChoices?.[i]?.[j]??'board/95388'));
 for(const {section,shelf} of selected.matches)if(!['board/confirmat','board/cam_dowel','board/confirmat_dowel'].includes(rows[section][shelf]))rows[section][shelf]='board/'+(s.drawerFixing??'cam_dowel');
 s.shelfChoices=rows;
}
import {workshopLeaves,workshopProfiles} from './kitchen-workshop.mjs?v=20261211-constructive-fixes';
import {basketProduct,basketMidProfiles} from './kitchen-baskets.mjs';
import {lowerRuns,verticalFront} from './kitchen-installed.mjs';
function legacyProfiles(s){
 const f=s.front;if(!f)return [];
 const installed=workshopProfiles(s);if(installed)return installed;
 const profiles=basketMidProfiles(s);
 if(s.sinkDrawer){
  const mid=sinkPlan(s).seam;
  profiles.push({article:'118129',left:0,right:s.width,top:mid+36.5,cutTop:mid+37,cutBottom:mid-37,kind:'S'});
 }
 if(f.topProfile)profiles.push({article:'118124',left:0,right:s.width,top:s.height,cutTop:s.height,cutBottom:s.height-57,kind:'L'});
 if(f.division?.gola){
  const d=f.division,anchor=anchoredShelf(s);
  if(d.above==='open'||d.below==='open')throw Error('Для профиля S выберите фасады сверху и снизу.');
  if(d.scope!=='all'&&!sectionSpans(s).slice(0,-1).some(b=>near(b.right,d.scope==='left'?anchor.right:anchor.left)))throw Error('Для окончания профиля S внутри шкафа нужна опорная стойка на стыке дверей.');
  const mid=anchor.y+s.thickness/2,height=d.cutHeight??74;
  if(![73,74].includes(height))throw Error('Высота выреза среднего профиля должна быть 73 или 74 мм.');
  profiles.push({article:'118129',left:anchor.left,right:anchor.right,top:mid+36.5,cutTop:mid+height/2,cutBottom:mid-height/2,kind:'S'});
 }
 return profiles;
}
export function usesProfileEdge(f,key,edge,kitchenModel){
 if(f?.topProfile&&edge==='top'&&(kitchenModel==='tall-appliance'?key.startsWith('door-lower-'):!key.startsWith('door-lower-')))return true;
 return !!f?.division?.gola&&(key.startsWith('door-lower-')&&edge==='top'||key.startsWith('door-upper-')&&edge==='bottom');
}
const meetingEdge=(f,key,edge)=>catalogue[f.handles?.[key]?.article]?.family==='monblan'&&f.handles[key].edge===edge;
function bandLeaves(f,row,swing,a,b,low,high,center){
 const key=side=>'door-'+(row?row+'-':'')+side;
 if(swing==='open')return [];
 if(swing!=='pair')return [{key:key(swing),side:swing,left:a,right:b,low,high,row}];
 const gap=meetingEdge(f,key('left'),'right')&&meetingEdge(f,key('right'),'left')?4:3;
 return [{key:key('left'),side:'left',left:a,right:center-gap/2,low,high,row},
         {key:key('right'),side:'right',left:center+gap/2,right:b,low,high,row}];
}
import {leafFloorGap} from './plinth-options.mjs';
export function baseWardrobeDoors(s,banks=[]){
 // A raised plate translates the hinge, including its cup, towards the opening.
 // Apply this after the user's reveals so their reference edges remain unchanged.
 const doors=fitGaps(s,initialLeaves(s,banks)).map(d=>{
  if(!s.front?.hinges?.[d.key])return d;
  const relief=hingeProduct(s.front,d.key).relief;
  if(!relief)return d;
  if(d.width-relief<100)throw Error('Для этой планки нужна более широкая створка.');
  return {...d,left:d.left+(d.side==='left'?relief:0),width:d.width-relief};
 });
 const gap=s.feet?.floorGap;
 if(gap!=null&&(!Number.isInteger(gap)||gap<1||gap>footHeight(s)))
  throw Error('Укажите зазор от пола от 1 до '+footHeight(s)+' мм.');
 for(const d of doors){
  const custom=s.front?.reveals?.[d.key]?.floorGap;
  if(custom!=null&&(!supportsFloorDoor(s)||d.key.startsWith('door-upper-')||d.bottom>10))
   throw Error('Индивидуальный зазор от пола доступен только для нижней створки шкафа на опорах.');
 }
 if(s.front&&(gap!=null||doors.some(d=>leafFloorGap(s,d.key)>0))){
  let count=0;
  const fitted=doors.map(d=>{
   const distance=leafFloorGap(s,d.key);
   if(distance==null||distance===0)return d;
   if(!supportsFloorDoor(s)||!Number.isInteger(distance)||distance<1||distance>footHeight(s)||
      s.feet.article==='118779'&&gap==null)
    throw Error('Укажите зазор от пола от 1 до '+footHeight(s)+' мм. Для опор М6 сначала включите фасад в пол.');
   const y=distance-footHeight(s);
   // Keep the boundary of external drawers and all intermediate shelves.
   if(d.key.startsWith('door-upper-')||d.bottom>10+(s.thickness??18))return d;
   const fit=hingeProduct(s.front,d.key);
   if(fit.kind==='inset'||d.faceOffset<=0)
    throw Error('Для фасада в пол выберите накладные петли. Вкладная дверь пересечёт дно.');
   if(['MF 10','MF 20'].includes(fit.factory))
    throw Error('Скрытые петли '+fit.factory+' крепятся к дну. Выберите боковое крепление или низ по корпусу.');
   if(d.bottom>10)return d;
   count++;
   return {...d,bottom:y,height:d.height+d.bottom-y};
  });
  if(!count&&!doors.some(d=>d.bottom<=10&&!d.key.startsWith('door-upper-')&&leafFloorGap(s,d.key)===0))
   throw Error('Для фасада в пол нужна распашная дверь до низа корпуса. Проверьте открытый низ и внешние шуфляды.');
  return fitted;
 }
 if(!['KB 81','KB 82'].includes(s.kitchenModusFit?.sku))return doors;
 return doors.map(d=>{
   const fit=verticalFront(s,d.left,d.width);
   if(d.side===s.kitchenModusFit.side&&fit.width<d.width-.001)
     throw Error('Для KB 81 и 82 выберите профиль со стороны открывания, напротив петель.');
   return {...d,...fit};
 });
}
import {sampleLeaves} from './kitchen-samples.mjs';
function initialLeaves(s,banks){
 const sample=sampleLeaves(s);
 if(sample)return adjustedHingeDoors(s,sample);
 const original=workshopLeaves(s);if(original)return original.length?adjustedHingeDoors(s,original):original;
 if(basketProduct(s.kitchenBasket)?.attached)return [];
 const f=s.front;if(!f)return [];
 if(s.dresser)return dresserLeaves(s,sectionSpans(s),banks);
 const divisions=f.division;
 if(f.coverage){
  const {span,low,high,supportDivider}=resolvedCoverage(s),key='door-'+f.swing;
  const inner=supportDivider!=null,side=inner?(f.swing==='left'?'right':'left'):f.swing;
  const {x}=coverageAnchor(s,side,supportDivider);
  if(inner&&(f.hingeDivider!==supportDivider||s.thickness!==18))
   throw Error('Укажите для полунакладной петли ту же опорную стойку 18 мм, что и у двери.');
  if(!['left','right'].includes(f.swing)||divisions||f.widthMode||s.kitchenModel||s.dresser||s.desk||s.coupeMS161||
     s.drawerBanks?.some(Boolean)||s.feet?.floorGap||f.topProfile||Object.keys(f.edgeProfiles??{}).length||
     Object.values(f.handles??{}).some(isFacadeProfile)||f.hinges?.[key]?.special||hingeProduct(f,key).frame||hingeProduct(f,key).kind!==(inner?'half':'overlay'))
   throw Error('Для выбранной области нужна одна накладная дверь без профиля Gola, шуфляд и продления до пола.');
  if(![span,low,high].every(n=>Number.isFinite(n)&&Number.isInteger(2*n))||span<103||span>Math.min(s.width,603)||
     low<0||low>0&&low<30||high<=low||high>s.height||high!==s.height&&high>s.height-30)
   throw Error('Проверьте границы области. Ширина 103–603 мм, открытые участки по высоте от 30 мм.');
  const left=(side==='left'?x:x-span)+1.5;
  if(left<1.5||left+span-1.5>s.width)throw Error('Область двери выходит за границы шкафа. Проверьте ширину от опоры.');
  return adjustedHingeDoors(s,[{key,side,left,width:span-3,bottom:low+1.5,height:high-low-3}]);
 }
 const upper=s.surround?.upper;
 const roof=s.sinkDrawer?sinkPlan(s).seam-15:f.topProfile?s.height-30:s.height-1.5+(upper?.sharedFront?upper.height:0);
 if(rowFrontMode(f.swing)){
  if(divisions)throw Error('Выберите фасады в один ряд или разделение по полке.');
  const spans=rowDoorSpans(s),axes=rowDividerAxes(s);
  const gap=i=>rowGap(f,spans[i]?.key,spans[i+1]?.key)/2;
  const leaves=spans.map(({key,left,right,side},i)=>{
   const fit=hingeProduct(f,key),inset=fit.kind==='inset',hostKey=mountKey(s,key),inner=hostKey.startsWith('divider-');
   if(!inset&&fit.kind!==(inner?'half':'overlay'))throw Error('Петля должна соответствовать стойке выбранной двери.');
   const a=left+(inset&&axes.includes(left)?s.thickness/2+1.5:gap(i-1)+(inset&&left===0?panelThickness(s,'left'):0));
   const b=right-(inset&&axes.includes(right)?s.thickness/2+1.5:gap(i)+(inset&&right===s.width?panelThickness(s,'right'):0));
   if(b-a>600)throw Error('Фасад '+(i+1)+' шире 600 мм. Поставьте два фасада на широкую секцию или измените положение стойки.');
   const bottom=1.5+(inset&&s.bottomFit!=='none'?panelThickness(s,'bottom'):0);
   return {key,side,left:a,width:b-a,bottom,height:roof-bottom-(inset&&!f.topProfile?panelThickness(s,'top'):0),
    frame:fit.frame,faceOffset:inset?leafDepth(f,key)-insetPanelDepth(f,key)-insetDepth(f,key):leafDepth(f,key)+(fit.backGap??0)+(settingFor(f,key).push?doorPushGap:0),
    hostKey,label:doorLabel(key,f)};
  });
  return doorZones(s,leaves,banks).filter(leaf=>leaf.height>0);
 }
 if(!divisions){
  const sides=f.swing==='pair'?['left','right']:[f.swing];
  let panels=overlayFronts(s,sides.length);
  if(sides.length===2&&(f.widthMode||usesDivider(f)||f.hinges&&s.sections===2)){
   const x=f.widthMode?widthSeams(s,['door-left','door-right'])[1]:middleDivider(s).x;
   panels=panels.map((p,i)=>({...p,left:i?x+1.5:1.5,width:(i?s.width-x:x)-3}));
  }else if(sides.length===1&&usesDivider(f)){
   const x=middleDivider(s).x,left=sides[0]==='left';
   panels=[{...panels[0],left:left?1.5:x+1.5,width:(left?x:s.width-x)-3}];
  }
  const rows=doorZones(s,panels,banks);
  const enlarged=sides.length===2&&meetingEdge(f,'door-left','right')&&meetingEdge(f,'door-right','left');
  return adjustedHingeDoors(s,rows.map((l,i)=>({...l,key:'door-'+sides[i],side:sides[i],left:l.left+(enlarged&&i===1?.5:0),width:l.width-(enlarged?.5:0),height:l.height-(s.height-1.5-roof)})).filter(l=>l.height>0));
 }
 const d=divisions,anchor=anchoredShelf(s),mid=anchor.y+s.thickness/2,partial=d.scope!=='all';
 if(partial&&[d.below,d.above].some(mode=>mode!=='open'&&mode!==d.scope))throw Error('Для разделённой створки выберите петли у наружной боковины.');
 const center=usesDivider(f)?middleDivider(s).x:s.sections===2?sectionSpans(s)[0].right:s.width/2;
 const a=anchor.left+1.5,b=anchor.right-1.5;
 const seam=(row,mode)=>mode==='pair'&&f.widthMode?widthSeams(s,['door-'+row+'-left','door-'+row+'-right'])[1]:center;
 const below=bandLeaves(f,'lower',d.below,a,b,1.5,mid,seam('lower',d.below));
 const above=bandLeaves(f,'upper',d.above,a,b,mid,roof,seam('upper',d.above));
 const overlap=(p,q)=>p.left<q.right&&q.left<p.right;
 for(const [band,other,edge,opposite] of [[below,above,'top','bottom'],[above,below,'bottom','top']])for(const p of band){
  const covered=other.filter(q=>overlap(q,p));
  const both=meetingEdge(f,p.key,edge)&&covered.some(q=>meetingEdge(f,q.key,opposite));
  const clearance=d.gola?15:covered.length||d.axisMm!=null?(both?2:1.5):-(s.thickness/2-1.5);
  if(edge==='top')p.high=mid-clearance;else p.low=mid+clearance;
 }
 const other=d.scope==='left'?'right':'left';
 const full=partial?bandLeaves(f,'',other,other==='left'?1.5:center+1.5,other==='left'?center-1.5:s.width-1.5,1.5,roof,center):[];
 if(partial){
  const tall=full[0],edge=other==='left'?'right':'left',opposite=other;
  if(meetingEdge(f,tall.key,edge)&&[...below,...above].some(p=>meetingEdge(f,p.key,opposite))){
   if(other==='left')tall.right-=.5;else tall.left+=.5;
   for(const p of [...below,...above]){if(other==='left')p.left+=.5;else p.right-=.5;}
  }
 }
 return adjustedHingeDoors(s,[...below,...above,...full].map(p=>{
   if(d.axisMm!=null&&p.row&&banks.some(bank=>bank&&bank.left+s.width/2<p.right&&bank.right+s.width/2>p.left&&
     bank.top>mid&&(bank.base<mid||!bank.internal&&d.above!=='open')))
    throw Error('Перенесите свободный стык за пределы блока шуфляд.');
   const ext=banks.filter(bank=>bank&&!bank.internal&&bank.left+s.width/2<p.right&&bank.right+s.width/2>p.left&&bank.base<p.high&&bank.top>p.low);
   const bottom=Math.max(p.low,...ext.map(bank=>bank.top+1.5));
   if(d.axisMm!=null&&bottom>=p.high)throw Error('Для фасада нет места. Перенесите свободный стык.');
   return {key:p.key,side:p.side,left:p.left,bottom,width:p.right-p.left,height:p.high-bottom};
 }).filter(p=>p.height>0),anchor);
}

// A saved assembly and its blanks share the same spec. Cache only the installation runs;
// the questionnaire computes a fresh layout whenever an input changes.
const installedRuns=new WeakMap();
export function facadeLayout(s,banks){
 const doors=baseWardrobeDoors(s,banks),legacy=legacyProfiles(s);
 if(['KB 81','KB 82'].includes(s.kitchenModusFit?.sku)){
  banks=banks.map(b=>!b||b.internal?b:{...b,faces:b.faces.map(f=>{
    const a=verticalFront(s,f.x+(s.width-f.width)/2,f.width);
    return {...f,width:a.width,x:a.left+(a.width-s.width)/2};
  })});
 }
 if(!hasFacadeProfiles(s))return {doors,banks,runs:legacy};
 const {runs,bounds,boxLimits}=planFacadeProfiles(s,doors,drawerFacades(s,banks),banks,sectionSpans(s),legacy);
 const adjusted=doors.map(d=>{
  const b=bounds.get(d.key);if(!b)return d;
  if(leafFloorGap(s,d.key)>0&&d.bottom<=0&&b.bottom!=null&&b.bottom!==d.bottom)
   throw Error('Нижний профиль несовместим с фасадом в пол. Измените профиль или положение двери.');
  const bottom=b.bottom??d.bottom;return {...d,bottom,height:(b.top??(d.bottom+d.height))-bottom};
 });
 const fitted=banks.map(bank=>bank&&({...bank,faces:bank.faces.map((f,i)=>{
  const key='drawer-'+bank.slot+'-'+i+'-face',b=bounds.get(key),box=boxLimits.get(key);
  if(!b&&!box)return f;
  const y=b?.bottom??f.y;
  return {...f,y,height:Math.round(((b?.top??(f.y+f.height))-y)*1000)/1000,
   ...(box!=null?{boxTop:box}:{})};
 })}));
 installedRuns.set(s,{stamp:JSON.stringify(s),runs});return {doors:adjusted,banks:fitted,runs};
}
export function physicalProfiles(s){
 if(!hasFacadeProfiles(s))return lowerRuns(s,legacyProfiles(s));
 const cached=installedRuns.get(s);
 return cached?.stamp===JSON.stringify(s)?cached.runs:facadeLayout(s,drawerSections(s,sectionWidths(s))).runs;
}
export function wardrobeDoors(s,banks=[]){
 return hasFacadeProfiles(s)?facadeLayout(s,drawerSections(s,sectionWidths(s))).doors:baseWardrobeDoors(s,banks);
}

export function drawerFacadeKey(key){
 const m=/^drawer-(\d+)-(\d+)-face$/.exec(key);
 return m?{slot:Number(m[1]),index:Number(m[2])}:null;
}
export function drawerFacades(s,banks){
 return banks.flatMap(bank=>bank?bank.faces.map((face,index)=>({
  key:'drawer-'+bank.slot+'-'+index+'-face',slot:bank.slot,index,
  label:'Шуфляда '+(index+1)+' · секция '+(bank.section+1)+' · ниша '+(levelOf(bank.slot)+1)+(isRightBank(bank.slot)?' справа':''),
  left:face.x+s.width/2-face.width/2,bottom:face.y,width:face.width,height:face.height,internal:bank.internal
 })):[]);
}
export function checkDrawerHandle(face,h,leaves){
 const placement=handlePlacement(face,h);
 if(!placement||!face.internal)return;
 const cx=face.left+placement.x,cy=face.bottom+placement.y,half=placement.part.length/2;
 const across=placement.back?16.9:pullHalfWidth(placement.part),x=placement.vertical?across:half,y=placement.vertical?half:across;
 if(leaves.some(d=>cx+x>d.left&&cx-x<d.left+d.width&&cy+y>d.bottom&&cy-y<d.bottom+d.height)){
  throw Error('Ручка внутренней шуфляды упирается в закрытую дверь. Выберите «Без отдельной ручки» или открытый проём.');
 }
}

export function handlePlacement(door,setting,base){
 setting=resolveFloor(door,setting,base);
 if(!setting||isFacadeProfile(setting)||isEdgePull(setting))return null;
 const part=installedProduct(catalogue[setting.article],setting.install);
 const surface=isSurfacePull(part);
 if((!surface&&part?.family!=='monblan')||!edges.includes(setting.edge)||!['center','start','end'].includes(setting.from))throw Error('Проверьте артикул и положение ручки.');
 const edge=setting.edge,vertical=isVertical(edge);
 const span=vertical?door.height:door.width,other=vertical?door.width:door.height;
 if(setting.centerHeight&&(!surface||vertical))throw Error('Центр по высоте задан для другой ориентации ручки.');
 const offset=setting.offset??0,inset=surface?(setting.centerHeight?other/2:setting.inset??50):0;
 if(![offset,inset].every(v=>Number.isFinite(v)&&v>=0&&v<=3000))throw Error('Проверьте отступы ручки в миллиметрах.');
 const half=(surface?part.pitch:part.length)/2;
 let along=setting.from==='center'?span/2:offset+half;
 if(setting.from==='end')along=span-along;
 const margin=surface?Math.max(6,pullHalfWidth(part)):0;
 if(along-part.length/2<-.001||along+part.length/2>span+.001||(surface&&(inset<margin||inset>other-margin)))throw Error('Ручка выходит за край фасада. Уменьшите длину или измените отступ.');
 const x=vertical?(edge==='left'?inset:door.width-inset):along;
 const y=vertical?along:(edge==='bottom'?inset:door.height-inset);
 const angle=surface?(vertical?90:0):({top:0,bottom:180,left:90,right:-90})[edge];
 return {x,y,angle,back:!surface,edge,vertical,part,article:setting.article};
}
export function pullHeight(placement){
 if(isVertical(placement.edge))return {start:'bottom',end:'top',center:'center'}[placement.from];
 return placement.centerHeight?'center':placement.edge;
}
export function setPullHeight(placement,anchor){
 const next={...placement},vertical=isVertical(next.edge);
 if(vertical){
  next.from={bottom:'start',top:'end',center:'center'}[anchor];
  if(anchor!=='center'&&placement.from==='center')next.offset=50;
 }else if(anchor==='center')next.centerHeight=true;
 else{next.edge=anchor;if(placement.centerHeight)next.inset=50;delete next.centerHeight;}
 return next;
}
export function mirrorHandle(setting){
 const flip={left:'right',right:'left',top:'top',bottom:'bottom'};
 if(isEdgePull(setting))return {...setting,edge:flip[setting.edge]};
 const from=!isVertical(setting.edge)?({start:'end',end:'start',center:'center'})[setting.from]:setting.from;
 return {...setting,edge:flip[setting.edge],from};
}


export function orientHandle(leaf,setting,axis){
 const current=handlePlacement(leaf,setting),vertical=axis==='vertical';
 if(!current||!isSurfacePull(current.part)||current.vertical===vertical)return setting;
 const {width:w,height:h}=leaf,pitch=current.part.pitch;
 let {x,y}=current;
 const centered=leaf.slot!=null;
 const high=!leaf.key?.includes('upper-');
 // A door turns the handle around the fixing nearest its opening corner.
 if(!centered){
  if(current.vertical)y+=(setting.from==='center'?high:setting.from==='end')?pitch/2:-pitch/2;
  else x+=(setting.from==='center'?leaf.side==='left':setting.from==='end')?pitch/2:-pitch/2;
 }
 const edge=vertical?(x<=w/2?'left':'right'):(y<=h/2?'bottom':'top');
 const span=vertical?h:w,along=vertical?y:x;
 const inset=edge==='left'?x:edge==='right'?w-x:edge==='top'?h-y:y;
 const from=along<=span/2?'start':'end';
 const distance=from==='start'?along:span-along;
 const candidate={...setting,edge,inset,from,offset:distance-(centered?pitch/2:0)};
 delete candidate.centerHeight;
 if(pullHeight(setting)==='center'){
  if(vertical){candidate.from='center';candidate.offset=0;}
  else candidate.centerHeight=true;
 }
 if(centered&&Math.abs(along-span/2)<.001){candidate.from='center';candidate.offset=0;}
 if(candidate.offset<0)throw Error('Для этого поворота не хватает места на фасаде. Выберите меньшую скобу или измените её положение.');
 handlePlacement(leaf,candidate);
 return candidate;
}
