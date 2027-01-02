import {validSetup} from './modus-options.mjs';
import {frameInfo} from './modus-frame.mjs';
import cornerHinges from './kitchen-corner-hinges.json' with {type:'json'};
import catalogue from './wardrobe-prime-hinges.json' with {type:'json'};
import {sectionOf} from './wardrobe-layout.mjs';
import applications from './blum-applications.json' with {type:'json'};
import z1 from './wardrobe-z1-data.json' with {type:'json'};
import pulls from './pull-catalogue.mjs';
import {sectionWidths,panelThickness} from './wardrobe-layout.mjs';
import {rowFrontMode,rowLeafKeys,rowOpening,rowInnerHinge,rowSupport,rowDoorSpans,rowMount} from './wardrobe-row-fronts.mjs';

export const hingeCatalogue=Object.fromEntries([...catalogue,...cornerHinges,...z1.boardHinges,...z1.hinges,...applications.hinges].map(p=>[p.article,p]));
export const requires86=(article,plate)=>article==='71B3690'||
 (['71B3650','71B3650-ONS'].includes(article)&&['174H7100E','177H3100E'].includes(plate));
export const specialApplications=applications.special;
export const thinVariants={'71B453T':applications.special.thin,...applications.thinVariants};
export const glassVariants=applications.glassVariants;
export const glassPlate=p=>p.reversePlate??p.glassPlate??'175H3100';
export const glassCode=p=>p.reversePlate?'71B9750':p.glassArticle??'71B4500C';
export function glassFitting(v){
 const fit=glassVariants[v.glassArticle],sku=glassPlate(v);
 if(!fit||v.kind!=='glass'||v.material!=='glass'||v.thickness!==6||!v.production||
   !['175H3100','175H3130'].includes(sku)||sku==='175H3130'&&fit.kind==='inset')
  throw Error('Стекло 6 мм · для 75T4100 и 75T4200 нужна прямая планка H0 или H3, для 75T4300 только H0.');
 const plate=blumPlates.find(p=>p.sku===sku&&p.finish==='NI');
 return {...fit,plate,plateSpan:plate.plateSpan,plateReach:plate.plateReach,plateDepth:plate.plateDepth,
  armSpan:[fit.armSpan[0]+plate.height,...fit.armSpan.slice(1)],cupReach:fit.cupReach+plate.height,
  cupFromHostMm:fit.cupFromHostMm+plate.height,relief:plate.height};
}
export function reverseFitting(v){
 const plate=blumPlates.find(p=>p.onGlass&&p.sku===v.reversePlate);
 if(!plate||!v.production||v.thickness!==6||!['glass','mirror'].includes(v.kind)||v.material!==v.kind||v.glassArticle||v.glassPlate)
  throw Error('Для обратной установки нужны 71B9750, клеевая планка и стекло или зеркало 6 мм.');
 return {...hingeCatalogue['71B9750'],reverse:true,kind:'overlay',plate,backGap:plate.faceGap,plateSpan:plate.plateSpan,
  plateDepth:45,plateReach:68.5,armSpan:[68.5,28.5,28.5],armDepth:45,cupDiameter:0,cupDepth:0,cupFromHostMm:0,cupReach:68.5,
  drillLabel:'Боковина 18 мм · Ø35 × 13 и два Ø2 × 10 мм · клеевая планка на фасаде без сверления'};
}
export const specialHinge=v=>v?.reversePlate?{...hingeCatalogue['71B9750'],plate:v.reversePlate}:v?.glassArticle?glassVariants[v.glassArticle]:v?.kind==='thin'?thinVariants[v.thinArticle??'71B453T']:applications.special[v?.kind];
export const blumPlates=[...z1.plates,...applications.plates];
export const endMount=sku=>['175L6000.21MPL','175L6030.21MPL'].includes(sku);
export const miniHinge=sku=>['71T0550','71T0650','71T0750'].includes(sku);
export const plateFits=(fit,plate)=>plate.finish===fit.finish&&
 (applications.mounts[fit.article]??['173H7100','175H3100']).includes(plate.sku)&&
 blumPlates.some(p=>p.sku===plate.sku&&p.finish===plate.finish);
export const reinforcedPlate=(fit,sku)=>sku==='175H3100'&&fit?.widePlate?applications.widePlates[fit.finish]:null;
export const plateBore=plate=>(plate.fixing==='expando'?'EXPANDO ':plate.fixing==='euro'?'евровинт ':'саморез ')+
 'Ø'+(plate.pilotDiameter??2)+' × '+(plate.pilotDepth??10)+' мм';
export function internalPullout(s,key){
 const side=installedSide(s.front,key);
 const section=side==='right'?s.sections-1:0;
 if(s.kitchenBasket&&!s.kitchenModel?.includes('cargo')&&s.kitchenModel!=='base-geo')return true;
 return s.drawerBanks?.some((bank,i)=>bank?.kind==='internal'&&(s.sections===1||sectionOf(i)===section))??false;
}
export function applicationHinge(s,key){
 return internalPullout(s,key)?'71B7550':'71B3550';
}
export function fitAutomaticHinges(s){
 if(!s.front?.hinges)return;
 const hinges={...s.front.hinges};let changed=false;
 for(const [key,h] of Object.entries(hinges)){
  if(h.modusFrame||!['71B3550','71B7550'].includes(h.article)||h.manual||h.push||h.special||h.cover||h.limiter)continue;
  const article=applicationHinge(s,key);
  if(article===h.article||h.article==='71B7550'&&!h.automatic)continue;
  hinges[key]={article,...(article==='71B7550'?{automatic:true}:{}),...(h.lockedAxes?{lockedAxes:h.lockedAxes}:{})};changed=true;
 }
 if(changed)s.front={...s.front,hinges};
}
export const kitchenZ1Default=Object.freeze({article:'71T950A-ONS',plate:'175H3100'});
export const hingeBrand=fit=>fit?.brand??'AKS';
export function lowerBlindHinge(lowerHinge){
 return lowerHinge==='71B3550'?'79B9550':'18845';
}
export function withMountingPlate(fit,selection){
 // This FR3D already carries the H3 cross plate and both sets of pilots.
 if(fit?.kind==='blind'){
  if(selection!=null)throw Error('Фальшпетля поставляется со своей ответной планкой.');
  return fit;
 }
 if(hingeBrand(fit)!=='Blum')return fit;
 const sku=selection??fit.defaultPlate??(fit.frame?'175H3100':'173H7100');
 const standard=blumPlates.find(p=>p.sku===sku&&plateFits(fit,p));
 if(!standard)throw Error('Выберите совместимую планку для '+fit.article+' в отделке '+fit.finish+'.');
 const plate={...standard,...reinforcedPlate(fit,sku)},spacing=plate.height;
 const [reach,low,high]=fit.armSpan;
 return {...fit,plate,plateSpan:plate.plateSpan,plateReach:plate.plateReach,plateDepth:plate.plateDepth,
  armSpan:[reach+spacing,low,high],cupReach:fit.cupReach+spacing,cupFromHostMm:fit.cupFromHostMm+spacing,
  ...(plate.endMount?{backGap:19.5}:{}),relief:spacing+(plate.endMount?32:fit.extraReveal??0)};
}
export const closingNames={standard:'с пружиной',soft:'с доводчиком',springless:'без пружины',reverse:'с пружиной обратного действия'};
export const doorPushGap=2;
export const hingeKinds={overlay:'Накладная',half:'Полунакладная',inset:'Вкладная'};
export function hingeName(article){
 const p=hingeCatalogue[article];
 if(p?.kind==='blind')return 'Фальшпетля '+p.label+' · '+p.article;
 return p?'Петля '+(p.brand?p.brand+' ':'')+p.series+(p.angle?' '+p.angle+'° ':' ')+hingeKinds[p.kind].toLowerCase()+' '+closingNames[p.closing]+' · '+(p.fixing==='inserta'?'INSERTA':p.fixing==='press'?'запрессовка':p.fixing==='euro'?'еврошурупы':'саморезы'):'';
}
export const frameDepth=20.5;
export function productionFront(f,key){
 const p=f?.hinges?.[key]?.special;
 if(p?.glassArticle)glassFitting(p);
 if(p?.reversePlate)reverseFitting(p);
 if(!p?.production)return null;
 if(p.kind==='thin'&&p.material==='mdf'&&p.thickness===12||
    ['glass','mirror'].includes(p.kind)&&p.material===p.kind&&p.thickness===6||
    p.kind==='fold'&&p.material==='chipboard'&&p.thickness===18&&Number.isInteger(p.returnWidth)&&p.returnWidth>=160&&p.returnWidth<=600)return p;
 throw Error('Проверьте материал, толщину фасада и ширину второй створки.');
}
export const foldExtension=50;
export function specialMass(p,w,h){
 if(!p)return undefined;
 if(p.kind==='fold')return (w+p.returnWidth)*h*18*700/1e9;
 return w*h*p.thickness*(p.kind==='thin'?800:2500)/1e9;
}
export const leafDepth=(f,key)=>frameInfo(settingFor(f,key).modusFrame)?.depth??productionFront(f,key)?.thickness??(hingeCatalogue[settingFor(f,key).article]?.frame==='Z1'?frameDepth:18);
export function selectLeafFrame(front,key,frame){
 const current=settingFor(front,key),product=hingeProduct(front,key);
 if(current.modusFrame){
  front.hinges[key]=frame==='Z1'?{...kitchenZ1Default}:{...defaultSetting};
  return true;
 }
 const next=chooseHinge(product.kind,current.push,current.article,frame);
 if(!next)return false;
 const setting={...current,article:next.article};
 if(next.brand!=='Blum')delete setting.plate;
 (front.hinges??={})[key]=setting;
 if(frame==='Z1'&&front.handles?.[key]&&!['118124','118129'].includes(front.handles[key].article)){
  delete front.handles[key];
  if(!Object.keys(front.handles).length)delete front.handles;
 }
 return true;
}
const defaultSetting={article:'112595'};
export const nominalSide=key=>/^door-(?:(?:lower|upper|section-[0-3])-)?(left|right)$/.exec(key)?.[1];
export const compatibleHinge=(hinge,push)=>!push||hinge.closing==='springless';
export function chooseHinge(kind,push,preferred,frame=hingeCatalogue[preferred]?.frame??'board',brand=frame==='Z1'?'Blum':hingeCatalogue[preferred]?.frame?'AKS':hingeBrand(hingeCatalogue[preferred])){
 const current=hingeCatalogue[preferred];
 if(hingeBrand(current)===brand&&current?.kind===kind&&(current.frame??'board')===frame&&compatibleHinge(current,push))return current;
 const score=p=>Number(Boolean(p.defaultPlate))*16+Number(p.fixing!==(current?.fixing??'screw'))*8+Number(p.closing!==(push?'springless':current?.closing??'soft'))*4+Number(p.series!==current?.series)*2+Number(p.finish==='ONS');
 return Object.values(hingeCatalogue).filter(p=>!p.fridge&&!p.mini&&hingeBrand(p)===brand&&(p.frame??'board')===frame&&p.kind===kind&&compatibleHinge(p,push))
  .sort((a,b)=>score(a)-score(b)||a.article.localeCompare(b.article))[0];
}
export function settingFor(front,key){
 const setting=front?.hinges?.[key]??(rowFrontMode(front?.swing)&&rowInnerHinge(front,key)?{article:'112644'}:defaultSetting),product=hingeCatalogue[setting.article];
 if(setting.push&&product?.closing==='reverse')return {...setting,article:chooseHinge(product.kind,setting.push,setting.article).article};
 return setting;
}
export function hingeProduct(f,key){
 const setting=settingFor(f,key),p=hingeCatalogue[setting.article];
 const def=frameInfo(setting.modusFrame);
 if(def?.factory){
  if(!validSetup(setting))throw Error('Проверьте комплект петель Modus.');
  return {brand:'Modus',kind:'overlay',frame:setting.modusFrame,factory:def.factory,article:def.article,
   angle:def.angle,series:def.factory,closing:'soft',backGap:def.gap,armDepth:0,armSpan:0};
 }
 if(!p)throw Error('Выберите петлю из каталога для этого фасада.');
 if(!compatibleHinge(p,setting.push))throw Error('Для открывания нажатием выберите петлю без пружины.');
 if(setting.modusFrame){
  const frame=frameInfo(setting.modusFrame);
  if(!frame||!validSetup(setting))
   throw Error('Проверьте профиль и комплект Blum для рамки Modus.');
  return {...withMountingPlate(p,setting.plate),frame:setting.modusFrame,backGap:frame.gap};
 }
 if(setting.special?.reversePlate)return reverseFitting(setting.special);
 if(setting.special?.glassArticle)return glassFitting(setting.special);
 const extra=specialHinge(setting.special);
 if(extra){
  if(setting.special.kind==='fold')return withMountingPlate(hingeCatalogue[setting.special.main==='170'?'71T6550':'71B7550'],'175H3100');
  return {...withMountingPlate(extra.finish==='ONS'?hingeCatalogue['71B3550-ONS']:p,extra.plate),armSpan:extra.armSpan,armDepth:extra.armDepth,
   ...(setting.special.production?{cupDepth:setting.special.kind==='thin'?6:0,cupDiameter:setting.special.kind==='thin'?10:0}:{})};
 }
 return withMountingPlate(p,setting.plate);
}
export const onDivider=(f,key)=>rowFrontMode(f?.swing)?rowInnerHinge(f,key):hingeProduct(f,key).kind==='half'||settingFor(f,key).central===true;
export const installedSide=(f,key)=>rowFrontMode(f?.swing)?rowOpening(f,key):key.startsWith('door-section-')?nominalSide(key):onDivider(f,key)?(nominalSide(key)==='left'?'right':'left'):nominalSide(key);
// The inset is measured to the face of the frame, excluding projecting pulls.
export const insetPanelDepth=(f,key)=>frameInfo(settingFor(f,key).modusFrame)?.hingeStile.depth??leafDepth(f,key);
export const insetDepth=(f,key)=>settingFor(f,key).special?.glassArticle==='75T4300'?5.5:settingFor(f,key).recess??2;
export const usesDivider=f=>Object.keys(f?.hinges??{}).some(key=>onDivider(f,key));
export function dividerAxes(s){
 let x=s.partFits?.left?.stock??s.thickness;
 return sectionWidths(s).slice(0,-1).map(w=>{x+=w+s.thickness;return x-s.thickness/2;});
}
export function middleDivider(s){
 if(rowFrontMode(s.front?.swing))return rowSupport(s);
 const axes=dividerAxes(s);
 const index=s.front?.hingeDivider??axes.reduce((best,x,i)=>Math.abs(x-s.width/2)<Math.abs(axes[best]-s.width/2)?i:best,0);
 if(axes[index]==null)throw Error('Для петель на общей стойке добавьте перегородку в разделе «Полки» и выберите её в фасадах.');
 return {index,x:axes[index]};
}
export function mountKey(s,key){
 if(endMount(s.front?.hinges?.[key]?.plate))return 'hinge-stile-'+installedSide(s.front,key);
 if(s.kitchenModel==='base-corner'&&s.kitchenStandard>=4||s.kitchenModel==='wall-corner'&&s.workshop?.cornerFinish==='vmud')return 'corner-filler';
 if(rowFrontMode(s.front?.swing)){
   const span=rowDoorSpans(s).find(leaf=>leaf.key===key),host=rowMount(s,span);
   if(!host)throw Error('Для петель у выбранного края фасада нужна стойка.');
   return host;
 }
 if(s.dresser&&key.startsWith('door-section-')){
   const i=Number(key.split('-')[2]);
   return nominalSide(key)==='left'?(i===0?'left':'divider-'+(i-1)):(i===s.sections-1?'right':'divider-'+i);
 }
 return onDivider(s.front,key)?'divider-'+middleDivider(s).index:installedSide(s.front,key);}
const near=(a,b)=>Math.abs(a-b)<.01;
export function activeLeafKeys(f){
 if(!f)return [];
 if(rowFrontMode(f.swing))return rowLeafKeys(f);
 const band=(row,mode)=>(mode==='pair'?['left','right']:mode==='open'?[]:[mode]).map(side=>'door-'+row+side);
 const d=f.division;
 if(!d)return band('',f.swing);
 return [...band('lower-',d.below),...band('upper-',d.above),...(d.scope==='all'?[]:band('',d.scope==='left'?'right':'left'))];
}
export function meetingGap(front,key,spec){
 if(spec&&rowFrontMode(front.swing)){
  const spans=rowDoorSpans(spec),i=spans.findIndex(leaf=>leaf.key===key),side=spans[i].side;
  const peer=spans[i+(side==='left'?-1:1)];
  return rowGap(front,side==='left'?peer?.key:key,side==='left'?key:peer?.key);
 }
 const base=key.replace(/(left|right)$/,'');
 return rowGap(front,base+'left',base+'right');
}
export function rowGap(front,left,right){
 const at=(key,edge)=>{const h=front.handles?.[key];return h?.edge===edge&&pulls[h.article]?.family==='monblan';};
 return at(left,'right')&&at(right,'left')?4:3;
}
export function adjustedHingeDoors(s,rows,anchor){
 const f=s.front;
 if(!f?.hinges)return rows;
 const hasCenter=usesDivider(f),axes=dividerAxes(s);
 const center=hasCenter?middleDivider(s).x:s.sections===2?axes[0]:s.width/2;
 return rows.map(p=>{
  const fit=hingeProduct(f,p.key),side=installedSide(f,p.key),inset=fit.kind==='inset';
  let a=p.left,b=a+p.width,low=p.bottom,high=low+p.height;
  if(fit.factory==='MF 10'){
   if(near(a,1.5))a=2;
   if(near(b,s.width-1.5))b=s.width-2;
   if(near(low,1.5))low=2;
   if(near(high,s.height-1.5))high=s.height-2;
  }
  if(onDivider(f,p.key)){
   const reveal=inset?1.5:meetingGap(f,p.key)/2;
   if(nominalSide(p.key)==='left')b=center-reveal;
   else a=center+reveal;
  }
  if(inset){
   if(near(a,1.5))a+=panelThickness(s,'left');
   else if(axes.some(x=>near(a,x+1.5)||near(a,x+2)))a=Math.max(a,center+s.thickness/2+1.5);
   if(near(b,s.width-1.5))b-=panelThickness(s,'right');
   else if(axes.some(x=>near(b,x-1.5)||near(b,x-2)))b=Math.min(b,center-s.thickness/2-1.5);
   if(near(low,1.5)&&s.bottomFit!=='none')low+=panelThickness(s,'bottom');
   if(near(high,s.height-1.5))high-=panelThickness(s,'top');
   if(anchor&&p.key.includes('upper-'))low=Math.max(low,anchor.y+s.thickness+1.5);
   if(anchor&&p.key.includes('lower-'))high=Math.min(high,anchor.y-1.5);
  }
  if(b<=a||high<=low)throw Error('Недостаточно места для выбранного фасада.');
  return {...p,side,left:a,width:b-a,bottom:low,height:high-low,
   frame:fit.frame,faceOffset:inset?leafDepth(f,p.key)-insetPanelDepth(f,p.key)-insetDepth(f,p.key):leafDepth(f,p.key)+(fit.backGap??0)+(settingFor(f,p.key).push?doorPushGap:0),hostKey:mountKey(s,p.key)};
 });
}
export function bandKey(f,side,above){
 if(!f)return null;
 const d=f.division,inBand=d&&(d.scope==='all'||d.scope===side),mode=inBand?(above?d.above:d.below):f.swing;
 if(mode==='open')return null;
 if(!inBand&&d&&d.scope!=='all')return 'door-'+side;
 if(mode!=='pair'&&mode!==side)return null;
 return 'door-'+(inBand?(above?'upper-':'lower-'):'')+side;
}
// The back of an inset door needs free space in front of the fittings it covers.
export function depthBehindDoor(s,key){
 const setting=settingFor(s.front,key);
 return hingeProduct(s.front,key).kind==='inset'?Math.ceil(insetPanelDepth(s.front,key)+insetDepth(s.front,key)+(setting.push?doorPushGap:1)):0;
}
