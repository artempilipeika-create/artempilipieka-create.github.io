import {assistantStamp,prepareAssistantPlan,sameAssistantSpec} from './assistant-model.mjs';
import {buildCarcass} from './carcass-model.mjs';
import {glassVariants,glassCode,glassPlate,glassFitting,thinVariants,hingeProduct,hingeBrand,hingeCatalogue,compatibleHinge,settingFor,internalPullout,plateFits,blumPlates,plateBore,miniHinge,requires86} from './wardrobe-hinge-layout.mjs';
import {fittings} from './shelf-choices.mjs';
import {metalDrawerSystems,fitMetalDrawer} from './workshop-drawer-kits.mjs';
import {drawerMaker} from './drawer-system-cards.mjs';
import {runnerInfo,exact,kitSearchCodes,drawerBoardText} from './mf-supplier.mjs';
import {sinkPlan,sinkTypes} from './sink-drawer.mjs';
import {hardwareReadiness} from './hardware-readiness.mjs';

export const groups=[
 ['hinges','Петли',['Blum','Hettich','BOYARD','AKS','GTV','Grass']],
 ['drawers','Ящики и направляющие',['Blum','Hettich','AKS','Westline']],
 ['glass','Держатели стекла',['Italiana Ferramenta','AKS']]
];
const nameOf=h=>[hingeBrand(h),h.article,h.angle?h.angle+'°':'',h.plate?.sku?'планка '+h.plate.sku:h.mountPlate].filter(Boolean).join(' · ');
const glassBrand=h=>h.name.startsWith('Italiana')?'Italiana Ferramenta':'AKS';
const glassName=h=>[h.name,h.article,h.finish,h.detail].filter(Boolean).join(' · ');
const drawerName=m=>[m.product.name,m.product.finish,m.kit.length+' мм',runnerInfo(m).codes.join(' / '),
 kitSearchCodes(m).filter(s=>/^770[MCF]/.test(s)).map(s=>'царга '+s).join(' / ')].filter(Boolean).join(' · ');
const digits=c=>exact(c).split(/\s/)[0];
const drawerCodes=kit=>[...new Set(kitSearchCodes({kit}).map(digits))];
const selections=(brand,code,list,old)=>list.filter(v=>!code||v.codes.includes(exact(code)))
 .sort((a,b)=>a.score-b.score||a.key.localeCompare(b.key)).find(v=>v.key!==old);
export function articleOptions(kind,brand){
 if(kind==='hinges'){
  const choices=Object.values(hingeCatalogue).filter(h=>hingeBrand(h)===brand&&!h.frame&&(h.kind!=='blind'||h.blindPlate)&&!miniHinge(h.article)&&!h.fridge)
   .map(h=>[h.article,h.blindPlate?'Фальшпанель · '+h.label:[h.series,h.angle?h.angle+'°':'',h.searchSku].filter(Boolean).join(' · ')]);
  if(brand==='Blum')for(const [id,p] of Object.entries(thinVariants))choices.push([id,'МДФ 12 мм · '+p.series]);
  if(brand==='Blum')choices.push(['71B4500C','Стекло 6 мм · CRISTALLO'],...Object.keys(glassVariants).map((sku,i)=>[sku,'Стекло 6 мм · Ø26 · '+['накладная','полунакладная','вкладная'][i]]));
  return choices;
 }
 if(kind==='glass')return fittings.filter(h=>h.kind==='glass'&&h.sizes.length&&glassBrand(h)===brand).map(h=>[h.article,h.name+' · '+h.finish]);
 const out=new Map();
 for(const [key,p] of Object.entries(metalDrawerSystems))if(drawerMaker(key)===brand&&!p.shelf)
  for(const size of p.sizes)for(const kit of size.kits)if(!kit.missing)
   for(const sku of drawerCodes(kit))out.set(sku,(p.box?p.series+' · ':p.stock===18?sku.slice(0,4)+' · ':'')+kit.length+' мм'+(/^770[MCF]/.test(sku)?' · LEGRABOX · царга '+sku[3]:''));
 return [...out].sort(([a],[b])=>a.localeCompare(b));
}
export const projectPlates=blumPlates.filter(p=>!['173L6100','194K6100E'].includes(p.sku));
function drillText(next){
 const plate=next.plate;
 if(plate?.endMount)return 'Стойка лицевой рамы 50 × 18 мм · '+plate.sku+' H'+plate.height+' · в торец Ø2 × 10 мм · шаг 32 мм, 9,5 мм от передней кромки';
 if(plate&&(next.maxBore||plate.file.startsWith('MF131_'))){
  const pos=plate.shape==='cross'?'37 мм, шаг 32 мм':plate.pilots.map(p=>String(p[0]).replace('.',',')).join(' / ')+' мм';
  return (next.drillLabel??'Чашка Ø35 × 13 мм · шаг 45 мм')+
   ' · '+plate.sku+' H'+plate.height+' · '+plateBore(plate)+' · '+pos+(next.kind==='inset'?' от монтажной базы':' от передней кромки');
 }
 if(!plate||!/^71B3[567][59]0$/.test(next.sku))return next.drillLabel||'Присадка чашки и планки по монтажному комплекту';
 const points=plate.shape==='cross'?'37 мм от передней кромки, шаг 32 мм':'20 и 52 мм от передней кромки';
 return (next.fixing==='inserta'?next.drillLabel:'Чашка Ø35 × 13 мм · два отверстия Ø2 × 10 мм · шаг 45 мм')+
  ' · '+plate.sku+' · '+(plate.fixing==='expando'?'EXPANDO Ø5 × 12 мм':'под саморез Ø2 × 10 мм')+' · '+
  (next.kind==='inset'?points.replace('от передней кромки','от монтажной базы'):points);
}
function changeHinges(s,built,brand,code,rows,skip,wantedPlate){
 const target=brand==='Blum'?exact(wantedPlate):'';
 if(brand==='Blum'&&code)code=Object.values(hingeCatalogue).find(q=>q.searchSku&&q.searchSku===exact(code))?.article??code;
 const f=s.front;
 if(brand==='Blum'&&exact(code)==='70T453T.TL')code='70T453T.TLMB';
 if(brand==='Blum'&&exact(code)==='78T9550.TL')code='78T9550.TLMB';
 for(const key of new Set(built.hingeLocations.map(h=>h.key))){
  const h=settingFor(f,key),p=hingeProduct(f,key);
  const title='Петли · '+(key.endsWith('left')?'левая дверь':key.endsWith('right')?'правая дверь':'дверь')+' · '+built.hingeLocations.filter(x=>x.key===key).length+' шт.';
  if(brand==='Blum'&&['glass','mirror'].includes(h.special?.kind)&&h.special.production&&
   (['175M4C20N','175M4C20'].includes(target)||exact(code)==='71B9750'||h.special.reversePlate&&target==='175H3100'&&!code)){
   const v=h.special,from=glassCode(v),old=glassPlate(v);
   const id=target||v.reversePlate||'175M4C20N',back=id==='175H3100';
   if((code&&exact(code)!==(back?'71B4500C':'71B9750'))||!['175M4C20N','175M4C20','175H3100'].includes(id)||from==='75T4200'||h.central){
    skip.push(title+' · для клеевой планки на фасаде нужна обратная 71B9750 на наружной стойке.');continue;
   }
   if(id===old)continue;
   const next={...v};delete next.glassArticle;delete next.glassPlate;delete next.reversePlate;
   if(!back)next.reversePlate=id;
   const sku=glassCode(next),plate=blumPlates.find(p=>p.sku===id&&p.finish==='NI');
   f.hinges[key]={...h,special:next};
   rows.push({kind:'hinges',title,from:from+' · '+old,to:sku+' · '+id,sku,key,glassDoor:true,plate:id,
    photo:plate.photo,note:back?'Клеевая площадка на фасаде · прямая планка на боковине. Пересверлить боковину.':
    'Новое крепление · на боковине Ø35 × 13 мм, ось '+String(24.5-plate.faceGap).replace('.',',')+' мм от кромки, два Ø2 × 10 мм. На фасад без сверления приклеить планку с отступом '+(16.5+plate.edgeOffset)+' мм.'});
   continue;
  }
  if(brand==='Blum'&&h.special?.kind==='glass'&&h.special.production&&
   (exact(code)==='71B4500C'||Object.hasOwn(glassVariants,exact(code))||!code&&target)){
   const v=h.special,from=glassCode(v),sku=exact(code)||from,oldPlate=glassPlate(v);
   const id=target||(v.reversePlate||['71B4500C','75T4300'].includes(sku)?'175H3100':oldPlate);
   if(sku===from&&id===oldPlate)continue;
   const next={...v};
   delete next.glassArticle;delete next.glassPlate;delete next.reversePlate;
   if(sku!=='71B4500C'){next.glassArticle=sku;next.glassPlate=id;}
   try{
    if(next.glassArticle)glassFitting(next);
    else if(id!=='175H3100')throw Error('Для CRISTALLO нужна планка 175H3100.');
   }catch(e){skip.push(title+' · '+e.message);continue;}
   if((from==='75T4200'||!!h.central)!==(sku==='75T4200')){
    skip.push(title+' · 75T4200 предназначена для общей перегородки.');continue;
   }
   f.hinges[key]={...h,special:next};
   rows.push({kind:'hinges',title,from:from+' · '+oldPlate,to:sku+' · '+id,sku,key,glassDoor:true,plate:id,
    photo:glassVariants[sku]?.photo,note:'Проверить новое стекло 6 мм · '+(next.glassArticle?
     'Ø26 насквозь до закалки, колпачок 84.4140 и винты 605.1100':'CRISTALLO · площадка 70T4568C без сверления')});
   continue;
  }
  if(brand==='Blum'&&h.special?.kind==='thin'&&h.special.production&&Object.hasOwn(thinVariants,exact(code))){
   const sku=exact(code),source=thinVariants[sku],from=h.special.thinArticle??'71B453T';
   if(target&&target!=='175H3100'&&!(target==='175H3100-ONS'&&source.finish==='ONS')){
    skip.push(title+' · для тонкой двери нужна прямая планка 175H3100.');continue;
   }
   if(sku===from)continue;
   f.hinges[key]={...h,special:{...h.special,thinArticle:sku}};
   rows.push({kind:'hinges',title,from,to:sku+' · 175H3100 · '+(source.finish??'NI'),sku,key,thin:true,
    photo:source.photo,note:'МДФ 12 мм · EXPANDO T · два Ø10 × 6 мм · шаг 32 мм'});
   continue;
  }
  if(brand==='Blum'&&p.kind==='blind'&&code){
   const q=hingeCatalogue[exact(code)];
   if(!q?.blindPlate||target&&target!==q.blindPlate.article||h.push||s.workshop?.magicCorner){
    skip.push(title+' · под фальшпанель нужен совместимый комплект с собственной планкой. Проверьте угол и выдвижную корзину.');continue;
   }
   if(q.article===p.article)continue;
   f.hinges[key]={...h,article:q.article};
   rows.push({kind:'hinges',title,from:nameOf(p),to:nameOf(q)+' · '+q.blindPlate.article+' NI',sku:q.article,key,photo:q.photo,
    note:q.drillLabel??'Чашка Ø35 × 13 мм · планка H3 · отступ 21,5 мм от края фальшпанели'});
   continue;
  }
  const keep=hingeBrand(p)===brand&&(!code||exact(code)===exact(p.article));
  if(keep&&(!target||target===exact(p.plate?.sku)||target===exact(p.plate?.article)))continue;
  if(target&&!code&&hingeBrand(p)!=='Blum'){
   skip.push(title+' · для смены марки укажите также артикул петли Blum.');continue;
  }
  if(h.special||h.modusFrame||h.cover||h.limiter||h.railWidth||p.frame||p.factory||p.kind==='blind'||miniHinge(p.article)||p.fridge){
   skip.push(title+' · специальное крепление или аксессуар, нужен ручной подбор.');continue;
  }
  const pullout=internalPullout(s,key);
  const options=Object.values(hingeCatalogue).filter(q=>hingeBrand(q)===brand&&!q.frame&&q.kind===p.kind&&
    compatibleHinge(q,h.push)&&(q.closing===p.closing||code&&brand==='Blum'&&!h.push)&&!miniHinge(q.article)&&!q.fridge&&
    (!pullout||q.zeroProtrusion||q.article==='71T6550')&&(!(p.angle>=150)||q.angle>=150||code&&!pullout)&&(!q.sideGapMm||s.facadeGaps?.side===q.sideGapMm))
    .map(q=>({key:q.article,codes:[q.article],score:(q.angle>=150&&!pullout&&!(p.angle>=150)?1000:0)+
      (p.fixing===q.fixing?0:30)+Math.abs((p.angle||110)-(q.angle||110))+(q.finish==='ONS'?50:0)+(q.defaultPlate?5:0)}));
  const match=keep?{key:p.article}:selections(brand,code,options,p.article);
  if(!match){skip.push(title+' · '+p.article+' · нет аналога с тем же наложением, открыванием и зазором.');continue;}
  const {automatic,plate,...rest}=h;
  const fit=hingeCatalogue[match.key];
  const choice=target||plate;
  const compatible=choice&&brand==='Blum'&&blumPlates.find(q=>
   (exact(q.sku)===exact(choice)||exact(q.article)===exact(choice)||q.searchSku===exact(choice))&&plateFits(fit,q));
  if((target||plate&&brand==='Blum')&&!compatible){
   skip.push(title+' · '+fit.article+' и '+choice+' несовместимы по креплению или отделке.');continue;
  }
  (f.hinges??={})[key]={...rest,article:match.key,manual:true,...(compatible?{plate:compatible.sku}:{})};
  const next=hingeProduct(f,key);
  rows.push({kind:'hinges',title,from:nameOf(p),to:nameOf(next),sku:next.article,key,
    plate:next.plate?.article,photo:next.photo,note:drillText(next)+(requires86(next.article,next.plate?.sku)?' · ограничитель 70T3553 на каждую петлю, открывание до 86°':'')});
 }
}
function changeGlass(s,brand,code,rows,skip){
 for(const [i,section] of (s.shelfChoices??[]).entries())for(const [j,value] of (section??[]).entries()){
  const [thick,article]=String(value).split('/'),old=fittings.find(h=>h.article===article);
  if(!old||old.kind!=='glass'||glassBrand(old)===brand&&(!code||exact(code)===exact(article)))continue;
  const title='Стекло '+thick+' мм · секция '+(i+1)+' · полка '+(j+1);
  const fits=fittings.filter(h=>h.kind==='glass'&&glassBrand(h)===brand&&h.sizes.includes(+thick)&&(!code||exact(h.article)===exact(code)));
  const next=fits.find(h=>h.finish===old.finish)??fits[0];
  if(!next){skip.push(title+' · нет крепления этой толщины.');continue;}
  section[j]=thick+'/'+next.article;
  rows.push({kind:'glass',title,from:glassName(old),to:glassName(next),sku:next.article,note:'Проверить зазор и положение опор'});
 }
}
function drawerOptions(s,bank,m,brand,code,touch,system){
 const variants=[],len=m.kit.length;
 const kitchen=bank.kind==='external'&&['base-drawer-unit','tall-appliance'].includes(s.kitchenModel);
 for(const [id,p] of Object.entries(metalDrawerSystems)){
  if(system&&id!==system||drawerMaker(id)!==brand||p.inside!==m.product.inside||p.shelf||p.hiddenOnly||
     (id==='slimbox-push')!==(m.system==='slimbox-push')||
     (touch!=null?Boolean(p.touch)!==touch:Boolean(p.touch)!==Boolean(m.product.touch)&&(!code||id.startsWith('blum-movento'))))continue;
  for(const size of p.sizes){
   const boxHeight=kitchen&&id==='slimbox'?size.nativeHeight:undefined;
   const kits=size.kits.filter(k=>!k.missing&&(code?drawerCodes(k).includes(exact(code)):k.length===len));
   for(const kit of kits)try{
    const fit=fitMetalDrawer(id,{clearDepth:m.availableDepth,mountWidth:m.mountWidth,inside:p.inside,
     facadeHeight:m.facadeHeight,guideLength:kit.length,boxHeight});
    if(fit.kit!==kit||fit.kit.height>m.facadeHeight)continue;
    const score=(p.box&&!system?(p.stock===(m.product.stock??16)?0:120)+(p.series===m.product.series?-60:0)+(id.endsWith('-p')?25:0):0)+(Boolean(p.touch)===Boolean(m.product.touch)?0:2000)+Math.abs(kit.height-m.kit.height)+(id.startsWith('ht-')!==m.system.startsWith('ht-')?500:0)+
     (p.finish.split(' · ')[0]===m.product.finish.split(' · ')[0]?0:5)+(id.includes('-il')?60:0)+(id===m.system?-50:0);
    variants.push({key:id+'@'+kit.length,codes:drawerCodes(kit),score,fit,boxHeight,kitchen});
   }catch{/* This length, side height or mounting space does not fit. */}
  }
 }
 return selections(brand,code,variants,m.system+'@'+len);
}
function changeDrawers(s,built,brand,code,rows,skip,touch,system){
 const onlySink=system?.startsWith('sink:'),q=s.sinkDrawer;
 if(onlySink&&(!q||!system.startsWith('sink:'+q.model+'-'+q.finish+'-'))){
  skip.push('Выбран комплект для другой модели или цвета мойки.');return;
 }
 if(q&&(q.model.startsWith('tb')||['c','strip'].includes(q.model))){
  if(!code||brand!=='Blum'||system&&!onlySink||touch!=null){
   skip.push('Мойка · укажите направляющую без фильтра обычных ящиков.');return;
  }
  const old=sinkPlan(s),tb=q.model.startsWith('tb');
  const sku=n=>tb?'578.'+n+'1M':'750.'+n+'1S';
  const length=[450,500].find(n=>exact(sku(n))===exact(code));
  if(!length||onlySink&&system!=='sink:'+q.model+'-'+q.finish+'-'+length){
   skip.push('Для этой мойки проверьте артикулы '+sku(450)+' и '+sku(500)+' и доступные длины в карточке.');return;
  }
  if(length===old.nl)return;
  if(!q.measured)throw Error('Для мойки сначала подтвердите размеры чаши и труб в карточке.');
  q.guide=length;
  const next=sinkPlan(s),current=old.kits[0].source,kit=next.kits[0].source;
  if(!tb){
   const depth=p=>p.cut?'глубина выреза '+p.cut.cutout_depth:'глубина двух секций '+p.boards[0].h;
   const holes=k=>Object.values(k.holes).reduce((a,b)=>a+b,0);
   rows.push({kind:'sink',title:sinkTypes[q.model]+' · под мойку',from:sku(old.nl)+' · '+old.nl+' мм',
    to:sku(length)+' · '+length+' мм',sku:sku(length),length,note:'Дно '+old.boards[0].h+' → '+next.boards[0].h+
     ' мм · '+depth(old)+' → '+depth(next)+' мм · отверстий '+holes(current)+' → '+holes(kit)});
   return;
  }
  const axes=k=>k.pilots.map(v=>v-k.gap).join(', ');
  rows.push({kind:'sink',title:sinkTypes[q.model]+' · под мойку',from:current.article+' · '+old.nl+' мм',
    to:kit.article+' · '+next.nl+' мм',sku:kit.article,length,
    note:'Дно '+old.span+' × '+old.boards[0].h+' → '+next.span+' × '+next.boards[0].h+' мм · глубина выреза '+
    old.cut.cutout_depth+' → '+next.cut.cutout_depth+' мм · оси от торца стойки '+axes(current)+' → '+axes(kit)+' мм'});
  return;
 }
 for(const [slot,bank] of (s.drawerBanks??[]).entries()){
  if(!bank)continue;
  if(bank.hidden||s.sinkDrawer){skip.push('Скрытый ящик или мойка · проверьте связанный комплект отдельно.');continue;}
  for(const [index,face] of bank.faces.entries()){
   const title='Секция '+(built.drawerBanks[slot].section+1)+' · ящик '+(index+1);
   const m=built.drawerBanks[slot].faces[index].metal;
   if(!m||m.product.shelf||face.dryer){skip.push(title+' · отдельная конструкция, нужен ручной подбор.');continue;}
   if((!system||system===m.system)&&(touch==null||Boolean(m.product.touch)===touch)&&drawerMaker(m.system)===brand&&(!code||drawerCodes(m.kit).includes(exact(code))))continue;
   const pick=drawerOptions(s,bank,m,brand,code,touch,system);
   if(!pick){skip.push(title+' · нет совместимого комплекта для этого проёма и открывания'+(code?' по артикулу '+code:' длиной '+m.kit.length+' мм')+'.');continue;}
   const {fit,boxHeight,kitchen}=pick;
   delete face.boxHeight;
   face.system=fit.system;
   if(kitchen)face.manualBox=true;
   if(kitchen||bank.layout&&!s.kitchenModel)face.guideLength=fit.kit.length;
   if(boxHeight)face.boxHeight=boxHeight;
   rows.push({kind:'drawers',title,from:drawerName(m),to:drawerName(fit),sku:fit.system,slot,index,length:fit.kit.length,
    code:code?exact(code):'',before:drawerBoardText(m),note:''});
  }
 }
}

const stamp=a=>JSON.stringify([assistantStamp(a),a.state?.hardwareBrands]);
const adapterFor=(a,items,selected)=>({
 projectId:a.projectId,room:a.room,selected,items,state:{...a.state,items},
 material:id=>a.material?.(id),validate:(...args)=>a.validate(...args)
});
function verify(before,after,rows,parts,old){
 // A projecting door moves the envelope centre. The cabinet itself must stay in place.
 const fixed=key=>{const id=before.group_id+':'+key,prev=old.find(p=>p.item_id===id),leaf=parts.find(p=>p.item_id===id);
  return !!prev&&!!leaf&&['x','z','elevation_mm','rotation','width','depth','height'].every(n=>Math.abs(leaf[n]-prev[n])<.001);
 };
 const resized=rows.some(r=>r.kind==='hinges'&&(r.glassDoor||['79B9950','175L6000.21MPL','175L6030.21MPL'].some(sku=>
   [r.sku,r.plate,before.spec.front?.hinges?.[r.key]?.article,before.spec.front?.hinges?.[r.key]?.plate].includes(sku))));
 if(!sameAssistantSpec(before.row,after.row)||(!sameAssistantSpec(before.position,after.position)&&
   !(resized&&fixed('left')&&fixed('right')&&fixed('bottom'))))
  throw Error('Изменится положение шкафа. Проверьте ряд вручную.');
 for(const item of old){
  const next=parts.find(p=>p.item_id===item.item_id);
  if(!next&&(item.production_note||item.part_label||item.blank_machining?.length||item.blank_grain))
   throw Error('Деталь с ручной обработкой или заметкой требует отдельной проверки.');
  if(next&&item.blank_thickness_mm===next.blank_thickness_mm&&item.body_variant_id&&item.body_variant_id!==next.body_variant_id)
   throw Error('Проверьте материал детали «'+item.name+'».');
 }
 const built=buildCarcass(after.spec,{idPrefix:before.group_id});
 if(built.drawerIssues.length)throw Error(built.drawerIssues.join(' '));
 for(const r of rows){
  if(r.kind==='hinges'){
   const axes=built.hingeLocations.filter(x=>x.key===r.key);
   const id=before.group_id+':'+r.key,prev=old.find(p=>p.item_id===id),leaf=parts.find(p=>p.item_id===id);
   if(!prev||!leaf)throw Error('Не удалось сверить размеры фасада.');
   if(leaf.width!==prev.width||leaf.height!==prev.height){
    if(prev.blank_machining?.length||prev.blank_cutouts?.length)throw Error('Проверьте ручную обработку фасада перед изменением размеров.');
    r.note+=' · фасад '+prev.width+' × '+prev.height+' → '+leaf.width+' × '+leaf.height+' мм';
   }
   if(r.glassDoor){
    const v=settingFor(after.spec.front,r.key).special;
    if(!axes.length||glassCode(v)!==r.sku||glassPlate(v)!==r.plate||axes.some(x=>(v.glassArticle||v.reversePlate)&&x.article!==r.sku))
     throw Error('Проверьте петли для стекла и оси планок.');
    continue;
   }
   if(r.thin){
    if(!axes.length||settingFor(after.spec.front,r.key).special?.thinArticle!==r.sku)throw Error('Проверьте артикул EXPANDO T.');
    continue;
   }
   const fit=hingeCatalogue[r.sku];
   if(!axes.length||axes.some(x=>x.article!==(fit.blindPlate?fit.article:fit.sku??r.sku))||settingFor(after.spec.front,r.key).article!==r.sku||r.plate&&hingeProduct(after.spec.front,r.key).plate?.article!==r.plate)throw Error('Перепроверьте выбор петли и её оси.');
  }
  if(r.kind==='sink'){
   const sink=sinkPlan(after.spec);
   const source=sink.kits[0].source;
   if(sink.nl!==r.length||!source.hardware.some(part=>part.article.split(' ')[0]===r.sku))throw Error('Изменилась сборка под мойку.');
   for(const b of sink.boards){
    const it=parts.find(p=>p.item_id===before.group_id+':'+b.key);
    if(!it||it.blank_length_mm!==b.w||it.blank_width_mm!==b.h||it.blank_thickness_mm!==(sink.stock??16))
     throw Error('Размеры П-образной сборки не подтверждены.');
   }
  }
  if(r.kind==='drawers'){
   const fit=built.drawerBanks[r.slot]?.faces[r.index]?.metal;
   if(fit?.system!==r.sku||fit.kit.length!==r.length)throw Error('После пересчёта изменился комплект ящика.');
   if(r.code&&!drawerCodes(fit.kit).includes(r.code))throw Error('После пересчёта изменился артикул комплекта.');
   const {size,back}=drawerBoardText(fit);
   r.note='Дно '+r.before.size+' → '+size;
   if(fit.product.box){
    r.note+=' · ЛДСП '+fit.product.stock+' мм · оси на стойках '+fit.kit.pilots.join(', ')+' мм';
    if(fit.kit.faceHoles.length)r.note+=' · фасад '+2*fit.kit.faceHoles.length+' отв.';
    if(fit.kit.fragment.faceGap)r.note+=' · зазор '+fit.kit.fragment.faceGap+' мм';
   }else if(fit.product.stock===18){
    r.note+=fit.kit.shop?' · Собирали в цехе':' · Проверено в БАЗИСе · Нужна пробная сборка';
    if(fit.kit.spring)r.note+=' · '+fit.kit.spring;
    if(fit.product.touch)r.note+=' · зазор '+fit.kit.fragment.faceGap+' мм';
   }
   if(fit.product.innerBoard){
    const panel=fit.kit.boards.front;
    r.note+=' · передняя панель '+(fit.mountWidth-panel.deduction)+' × '+panel.h+' × 16 мм с кромкой 1 мм';
   }
   if(back||r.before.back)r.note+=' · Задняя стенка '+(r.before.back||'в комплекте')+' → '+(back||'в комплекте');
  }
 }
}
export function planHardware(a,brands,codes={},excluded=new Set()){
 const pending={stamp:stamp(a),brands:{...brands},next:structuredClone(a.items),cabinets:[],count:0};
 const groups=new Map();
 for(const it of a.items){
  const meta=it.assistant_carcass;
  if(meta)groups.set(meta.group_id,meta);
  else if(it.bazis_file||!['blank','modus_partition','modus_ms161','modus_pa02','blum_case'].includes(it.module_type))
   pending.cabinets.push({name:it.name||'Модуль',skip:[it.bazis_file?'Исходный модуль БАЗИС. Сохраняем заводской комплект.':'Нет параметров для пересборки.'],rows:[]});
 }
 for(const [id,meta] of groups){
  const items=pending.next.filter(i=>i.assistant_carcass?.group_id===id);
  const c={id,name:meta.name||items[0]?.name?.split(' · ')[0]||'Шкаф',rows:[],skip:[]};
  pending.cabinets.push(c);
  if(excluded.has(id)){c.excluded=true;continue;}
  try{
   const spec=structuredClone(meta.spec);
   if(items.some(p=>p.draft_execution||p.bazis_file)||spec.kitchenSample)
    throw Error('Исполнение с исходным комплектом. Проверьте его в карточке изделия.');
   const built=buildCarcass(spec,{idPrefix:id});
   if(brands.hinges)changeHinges(spec,built,brands.hinges,codes.hinges,c.rows,c.skip,codes.plate);
   if(brands.drawers)changeDrawers(spec,built,brands.drawers,codes.drawers,c.rows,c.skip,codes.blumTouch,codes.blumSystem);
   if(brands.glass)changeGlass(spec,brands.glass,codes.glass,c.rows,c.skip);
   if(!c.rows.length)continue;
   const stock=items.find(p=>p.drawer_kit&&p.blank_thickness_mm===16)?.body_variant_id??spec.kitchenMaterials?.drawer;
   const temp=adapterFor(a,pending.next,items[0]);
   const result=prepareAssistantPlan(temp,{action:'update',spec},stock?{metalMaterialId:stock}:{});
   const parts=result.next.filter(p=>p.assistant_carcass?.group_id===id);
   if(a.material&&c.rows.some(r=>r.kind==='drawers'&&metalDrawerSystems[r.sku]?.box)){
    for(const it of parts.filter(p=>p.drawer_kit&&metalDrawerSystems[p.drawer_kit.system]?.box)){
     const rear=parts.find(p=>p.item_id===it.item_id.replace(/-bottom$/,'-rear'));
     if([it,rear].some(p=>!p?.body_variant_id||Number(a.material(p.body_variant_id)?.thickness)!==p.blank_thickness_mm))
      throw Error('Для комплекта Blum выберите ЛДСП '+it.blank_thickness_mm+' мм в материалах шкафа.');
    }
   }
   verify(meta,parts[0].assistant_carcass,c.rows,parts,items);
   const report=hardwareReadiness({...temp.state,items:result.next});
   const issue=report.issues.find(x=>parts.some(p=>p.item_id===x.itemId)&&
    (x.severity==='error'||x.code.startsWith('opening')));
   if(issue)throw Error(issue.message);
   const other=x=>x.filter(p=>p.assistant_carcass?.group_id!==id);
   if(!sameAssistantSpec(other(pending.next),other(result.next))){
    const tidy=list=>list.map(it=>{
     const x=structuredClone(it);
     if(x.assistant_carcass)delete x.assistant_carcass.name;
     if(x.body_variant_id==null)delete x.body_variant_id;
     return x;
    }).sort((a,b)=>a.item_id.localeCompare(b.item_id));
    if(!sameAssistantSpec(tidy(other(pending.next)),tidy(other(result.next))))throw Error('Изменятся соседние детали. Проверьте стыки в редакторе ряда.');
   }
   const first=pending.next.indexOf(items[0]);
   pending.next=other(pending.next);
   pending.next.splice(first,0,...parts);
   pending.count+=c.rows.length;
  }catch(e){c.error=e.message;c.rows=[];}
 }
 return pending;
}
export function applyHardware(app,plan){
 const a=app.adapter;
 if(stamp(a)!==plan.stamp)throw Error('Проект изменился. Подготовьте список ещё раз.');
 if(app.workspace?.isReadOnlyClient())throw Error('Вернитесь в режим редактирования.');
 if(plan.count)for(const p of plan.next){
  const issue=a.validate(p,plan.next,{checkMaterial:false});
  if(issue)throw Error(p.name+' · '+issue);
 }
 app.history.run('Фурнитура проекта',()=>{
  if(plan.count)a.state.items=structuredClone(plan.next);
  if(Object.keys(plan.brands).length)a.state.hardwareBrands={...plan.brands};
  else delete a.state.hardwareBrands;
  if(a.selected&&!a.items.some(p=>p.item_id===a.selected.item_id))a.select(a.items[0]?.item_id);
  a.notify();
 });
}
