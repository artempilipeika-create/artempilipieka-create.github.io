import {floorControls} from './wardrobe-floor-ui.mjs';
import {canGrain} from './part-grain.mjs';
import {doorLeaves} from './door-swing.mjs';
import {freeFrontAllowed,frontAxis,frontTarget,adjustedFront,frontSplitOptions,splitSelectedFront,sizedFrontDivision,supportedRowPlan,rekeyBand,frontRegions,coveredFront,mirrorBankPads} from './wardrobe-front-edit.mjs';
import {preferredFrame,fitSample} from './modus-templates.mjs';
import {hingeCatalogue} from './wardrobe-hinge-layout.mjs';
import {flagPullOverride,groupControls,handleAxes,pairFor,selectFace,selectedFaces,selectedPullDraft} from './handle-groups.mjs';
import {wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {buildCarcass} from './carcass-model.mjs';
import {fitIssue,fitNotice,requireFit} from './hardware-fit.mjs';
import {framePicker,checkMirror,mirrorKey,fittingFrames} from './modus-frame-ui.mjs';
import {adaptOptions} from './modus-options.mjs';
import {frameSetting} from './modus-frame.mjs';
import {pushControls} from './wardrobe-push-ui.mjs';
import {hingeControls} from './wardrobe-hinge-ui.mjs';
import {activeLeafKeys,nominalSide,installedSide,hingeProduct,selectLeafFrame,settingFor,chooseHinge} from './wardrobe-hinge-layout.mjs';
import {isEdgePull,gripCut,verticalEdge,validateEdgePull} from './wardrobe-edge-pulls.mjs';
import {fitNicheBanks,coverageAnchor,resolvedCoverage} from './wardrobe-niches.mjs';
import {profileEdges} from './wardrobe-facade-profiles.mjs';
import {drawerSections} from './wardrobe-drawers.mjs';
import {sectionSpans,sectionWidths} from './wardrobe-layout.mjs';
import {alignmentControls,validateAlignment} from './wardrobe-shelf-alignment.mjs';
import {resizeSections} from './wardrobe-cells.mjs';
import {rowFrontMode,rowLeafKeys,rowInnerHinge,rowDividerAxes,rowSupport,rowDoorSpans,rowMount,widthBands,widthPlan,setFrontWidths} from './wardrobe-row-fronts.mjs';
import {doorHardware,doorLabel,baseWardrobeDoors,doorShelfOptions,isFacadeProfile,isSurfacePull,pullHalfWidth,usesProfileEdge,wardrobeDoors,drawerFacadeKey,drawerFacades,orientHandle,mirrorHandle,handlePlacement,pullHeight,setPullHeight} from './wardrobe-door-layout.mjs';
import {footHeight,supportsFloorDoor} from './plinth-options.mjs';
import {leafRevealDraft,revealKeys} from './facade-gaps.mjs';
import photos from './door-photos/sources.json' with {type:'json'};

const el=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
const btn=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=fn;return b;};
export const shelfLayouts=[
 ['stack',1,1,'1 сверху + 1 снизу'],['quad',2,2,'2 сверху + 2 снизу'],
 ['oneOverTwo',1,2,'1 сверху + 2 снизу'],['twoOverOne',2,1,'2 сверху + 1 снизу'],
 ['openTop',0,null,'Открытый верх'],['openBottom',null,0,'Открытый низ']
];
const presets=[['none','Открытый шкаф'],['left','Одна дверь · петли слева'],['right','Одна дверь · петли справа'],['pair','Две двери рядом'],['triple','Три двери в ряд'],['four','Четыре двери в ряд'],...shelfLayouts.map(([id,,,label])=>[id,label])];
const countOf=mode=>mode==='pair'?2:mode==='open'?0:1;
export function divisionPreset(d){
 if(!d)return null;
 return shelfLayouts.find(([,top,bottom])=>(top==null||top===countOf(d.above))&&(bottom==null||bottom===countOf(d.below)))?.[0];
}
const swings=[['left','Одна · петли слева'],['right','Одна · петли справа'],['pair','Две двери рядом'],['open','Открытая ниша']];
import {doorFittingControls} from './wardrobe-fitting-ui.mjs';

function formSpec(ui){return {...ui.fields,shelves:Math.max(...ui.fields.sectionShelves)};}
function shelves(ui,scope){try{return doorShelfOptions(formSpec(ui),scope);}catch{return [];}}
const families=[
 ['ak700','Скоба AK700','116550'],['monblan','Торцевая MONBLAN','92253'],
 ['insetL','Врезная L','67698'],['insetC','Врезная C','75975'],
 ['golaL','Gola L','118124'],['golaC','Gola S (C)','118129']
];
const photosByArticle=Object.fromEntries(Object.values(photos).map(p=>[p.pictured_article,p]));
const familyOf=h=>h?.article==='118124'?'golaL':h?.article==='118129'?'golaC':doorHardware[h?.article]?.family??'none';
function productImage(p,alt=p.model){
 const img=el('img');img.src='/account/planner/door-photos/'+p.file;img.alt=alt;img.width=225;img.height=130;return img;
}
const categories=[
 ['rail','Рейлинговые ручки AKS',['rail']],['surface','Скобы',['ak700','cobra','grafitti','margarita','ps15']],['edge','Торцевые',['monblan']],
 ['inset','Врезные',['insetL','insetC']],['gola','Gola',['golaL','golaC']]
];
const bracketSeries=[['ak700','AK700'],['cobra','COBRA'],['grafitti','GRAFITTI'],['margarita','MARGARITA'],['ps15','PS15/C15']];

function cataloguePullCards(ui,panel,setting,family,choose,fits){
 const products=Object.entries(doorHardware).filter(([id,p])=>p.family===family&&fits(id));
 if(!products.length){fitNotice(panel,'Для этой створки нет подходящих размеров ручки в серии.');return;}
 const pitches=[...new Set(products.map(([,p])=>p.pitch))].sort((a,b)=>a-b);
 const product=doorHardware[setting?.article];
 const pitch=pitches.includes(ui.pullPitch)?ui.pullPitch:(product?.family===family&&pitches.includes(product.pitch)?product.pitch:pitches.includes(128)?128:pitches[0]);
 if(pitches.length>1)ui.select(panel,'Межосевое расстояние',pitches.map(mm=>[mm,mm+' мм']),pitch,v=>{ui.pullPitch=Number(v);ui.render();});
 const grid=el('div');grid.className='wardrobe-prime-cards';grid.setAttribute('role','group');grid.setAttribute('aria-label','Артикулы ручек');
 for(const [article,p] of products.filter(([,row])=>row.pitch===pitch).sort((a,b)=>a[1].length-b[1].length||a[1].finish.localeCompare(b[1].finish,'ru'))){
  const photo=photosByArticle[article],name=p.model+' · '+p.finish+' · AKS '+article;
  const card=btn('',()=>choose(family,article));card.dataset.pullArticle=article;
  card.setAttribute('aria-pressed',String(setting?.article===article));
  const figure=el('figure'),caption=el('figcaption',name),img=productImage(photo,name);
  figure.className='fitting-card';img.loading='lazy';
  const size='Межосевое '+p.pitch+' мм · длина '+p.length+' мм'+(p.hollow?' · полая сталь':'');
  caption.append(el('br'),el('small',size+(photo.shared_image_articles?.length>1?' · фото серии':'')));
  figure.append(img,caption);card.append(figure);
  grid.append(card);
 }
 panel.append(grid);
}

function familyCards(ui,panel,h,set,edges,key,frame,fits){
 const available=frame?categories.filter(([id])=>id==='gola'):categories;
 const selected=familyOf(h);
 if(ui.handleCategoryKey!==key){
  ui.handleCategoryKey=key;
  ui.handleCategory=categories.find(([,label,ids])=>ids.includes(selected))?.[0]??'rail';
  ui.bracketSeries=bracketSeries.some(([id])=>id===selected)?selected:'ak700';ui.pullPitch=null;
 }
 if(!available.some(([id])=>id===ui.handleCategory))ui.handleCategory=available[0][0];
 const tabs=el('div');tabs.className='wardrobe-subsections';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Тип ручки');
 for(const [id,label] of available){
  const tab=btn(label,()=>{ui.handleCategory=id;ui.pullPitch=null;ui.render();});tab.dataset.handleCategory=id;
  tab.setAttribute('aria-pressed',String(ui.handleCategory===id));tabs.append(tab);
 }
 panel.append(tabs);
 let visible=categories.find(([id])=>id===ui.handleCategory)[2];
 if(ui.handleCategory==='surface'){
  ui.select(panel,'Серия скобы',bracketSeries,ui.bracketSeries,v=>{ui.bracketSeries=v;ui.pullPitch=null;ui.render();});
  visible=[ui.bracketSeries];
 }
 if(ui.handleCategory==='rail'||ui.handleCategory==='surface'&&ui.bracketSeries!=='ak700'){
  cataloguePullCards(ui,panel,h,visible[0],set,fits);return;
 }
 const grid=el('div');grid.className='wardrobe-handle-cards';grid.setAttribute('role','group');grid.setAttribute('aria-label','Модели ручек');
 for(const [family,label,article] of families){
  if(!visible.includes(family)||family==='golaC'&&!edges.length)continue;
  const valid=fits(article)?article:Object.keys(doorHardware).find(id=>doorHardware[id].family===family&&fits(id));
  if(!valid)continue;
  const chosen=family===selected,product=photosByArticle[chosen?h.article:valid];
  const card=btn('',()=>set(family,valid));card.dataset.handleFamily=family;card.setAttribute('aria-pressed',String(chosen));
  card.append(productImage(product),el('span',label),el('small','AKS '+product.pictured_article));
  grid.append(card);
 }
 panel.append(grid);
}
function num(ui,box,label,value,change){const l=el('label',label),i=el('input');i.type='number';i.min='0';i.max='3000';i.step='0.5';i.value=value;i.setAttribute('aria-label',label);i.required=true;i.oninput=()=>{if(i.value!==''&&i.checkValidity()){change(i.valueAsNumber);ui.changed();}};l.append(i);box.append(l);}
function defaultHandle(leaf,article){
 if(leaf.slot!=null)return {article,edge:'top',from:'center',offset:0,inset:50,...(isSurfacePull(doorHardware[article])?{centerHeight:true}:{})};
 const edge=leaf.side==='left'?'right':'left';
 return {article,edge,from:'center',offset:50,inset:50};
}
export function setDoorShelf(ui,value){
 const [section,shelf]=value.split(':').map(Number),d=ui.fields.front?.division;if(!d)return;
 const xray=ui.drawing?.querySelector('svg[data-shelf-xray]');
 if(d.axisMm!=null||xray){
  try{
   const draft=structuredClone(ui.fields);
   delete draft.front.division.axisMm;Object.assign(draft.front.division,{section,shelf});
   requireFit(buildCarcass(wardrobeSpec(draft),{idPrefix:'snap-front'}));
   if(xray)showShelfXray(ui,false);
   ui.fields=draft;
  }catch(e){ui.render();ui.output.textContent=e.message;return;}
 }else Object.assign(d,{section,shelf});
 ui.inspectInternalFronts=false;
 const keys=activeLeafKeys(ui.fields.front);
 ui.selectedDoor=keys.find(k=>k==='door-lower-'+(nominalSide(ui.selectedDoor)??'left'))??keys.find(k=>k.startsWith('door-lower-'))??keys[0];
 ui.changed(true);
 ui.form.querySelector('[aria-label="Под перегородкой"]')?.focus({preventScroll:true});
}
function clearRowOptions(f){
 clearWidths(f);
 delete f.pairSide;delete f.rowOpenings;
}
function clearWidths(f){delete f.widthMode;delete f.leafWidths;}
function fitRowHinges(fields){
 const f=fields.front,spans=rowDoorSpans(fields),hinges={};
 for(const leaf of spans){
  if(f.rowOpenings?.[leaf.key]&&!rowMount(fields,leaf))delete f.rowOpenings[leaf.key];
  const current=settingFor(f,leaf.key),product=hingeProduct(f,leaf.key);
  const kind=rowInnerHinge(f,leaf.key)?'half':'overlay';
  if(current.modusFrame){
   const opt=adaptOptions(current.modusFrame,current.modusHandle,current.modusOptions,product.kind==='inset'?'inset':kind);
   hinges[leaf.key]=frameSetting(current.modusFrame,current.modusHandle,opt);
   continue;
  }
  const fit=product.kind==='inset'?product:chooseHinge(kind,current.push,current.article);
  if(!fit)throw Error('Для этой стороны открывания нет подходящей петли с выбранным фасадом и толкателем.');
  hinges[leaf.key]={...current,article:fit.article};
  delete hinges[leaf.key].central;
 }
 f.hinges=hinges;
 if(f.rowOpenings){
  for(const key of Object.keys(f.rowOpenings))if(!hinges[key])delete f.rowOpenings[key];
  if(!Object.keys(f.rowOpenings).length)delete f.rowOpenings;
 }
}
export function setRowFront(fields,mode){
 const f=fields.front??{offset:90};
 delete f.coverage;
 const prev=f.swing;
 if(prev!==mode)clearRowOptions(f);
 delete f.division;
 if(fields.sections===1){
  resizeSections(fields,2);
  fields.sectionShelves[1]=fields.sectionShelves[0];
  for(const key of ['shelfChoices','shelfLevels','gapLocks','topGaps']){
   if(fields[key])fields[key][1]=structuredClone(fields[key][0]);
  }
 }
 f.swing=mode;fields.front=f;
 if(mode==='triple'&&prev!==mode){
  const axes=rowDividerAxes(fields);
  if(axes.length>1&&f.hingeDivider==null){
   const span=x=>Math.max(Math.min(x,fields.width-x),Math.max(x,fields.width-x)/2);
   f.hingeDivider=axes.reduce((best,x,i)=>span(x)<span(axes[best])?i:best,0);
  }
  if(rowSupport(fields).x<fields.width/2)f.pairSide='right';
 }
 const keys=rowLeafKeys(f);
 for(const [source,target] of [['door-left',keys[0]],['door-right',keys.at(-1)]]){
  const hinge=f.hinges?.[source];
  if(hinge&&!hinge.central&&hingeProduct(f,source).kind!=='half')f.hinges[target]??=hinge;
  for(const map of [f.handles,f.edgeProfiles,f.leafMaterials,f.leafGrain,fields.doorFittings])if(map?.[source])map[target]??=map[source];
 }
 fitRowHinges(fields);
 for(const map of [f.handles,f.edgeProfiles,f.leafMaterials,f.leafGrain,fields.doorFittings])if(map)for(const key of Object.keys(map))if(!keys.includes(key))delete map[key];
}
function updateRow(ui,edit){
 const draft=structuredClone(ui.fields);
 try{
  edit(draft);
  setRowFront(draft,draft.front.swing);
 }catch(error){ui.render();ui.output.textContent=error.message;return;}
 ui.fields=draft;
 ui.changed(true);
}
export function rowControls(ui,f,box){
 const fields=ui.fields,axes=rowDividerAxes(fields);
 if(!axes.length)return;
 const {index,x}=rowSupport(fields);
 if(f.swing==='triple'){
  ui.select(box,'Два фасада в секции',[['left','Слева · 2 + 1'],['right','Справа · 1 + 2']],f.pairSide??'left',side=>updateRow(ui,draft=>{
   draft.dividerPositions??=axes.map(axis=>axis-1.5*fields.thickness);
   clearWidths(draft.front);
   Object.assign(draft.front,{pairSide:side,hingeDivider:index});
  }));
  const sectionSize=span=>span.toLocaleString('ru');
  box.append(el('small','От края шкафа до оси стойки: слева '+sectionSize(x)+' мм, справа '+sectionSize(fields.width-x)+' мм.'));
 }
 if(axes.length>1)ui.select(box,'Стойка между группами фасадов',axes.map((axis,i)=>[i,'Стойка '+(i+1)+' · '+axis+' мм от левого края']),index,value=>updateRow(ui,draft=>{
  clearWidths(draft.front);draft.front.hingeDivider=Number(value);
 }));
}
function startDivision(ui,scope,below,above){
 const f=ui.fields.front??{swing:'pair',offset:90},list=shelves(ui,scope),old=f.division;
 const anchor=list.find(a=>a.matches.some(q=>q.section===old?.section&&q.shelf===old?.shelf))??list[0];
 if(!anchor){
  const align=ui.form.querySelector('.wardrobe-align-shelves');
  if(align&&scope==='all'){
   ui.pendingDivision={scope,below,above};align.open=true;
   align.scrollIntoView({block:'nearest'});
   ui.output.textContent='Выберите высоту и подтвердите выравнивание полок для этой схемы.';
  }else ui.output.textContent='Для этого стыка добавьте полку на шаге «Полки». В нескольких секциях полки должны быть на одной высоте.';
  return false;
 }
 const {section,shelf}=anchor.matches[0];
 clearRowOptions(f);
 delete f.coverage;
 f.division={scope,below,above,section,shelf};f.swing=scope!=='all'||below==='pair'||above==='pair'?'pair':below==='open'?above:below;
 ui.fields.front=f;ui.selectedDoor=null;return true;
}
function selectPreset(ui,value){
 delete ui.pendingDivision;
 const old=ui.fields.front,f=old??{offset:ui.fields.drawerBanks?.some(Boolean)?130:90};
 if(value==='none')delete ui.fields.front;
 else if(old?.coverage&&['left','right'].includes(value)){
  try{
   if(installedSide(old,'door-'+old.swing)!==value)
    applyFrontEdit(ui,reverseCoveredFront(ui.fields,ui.sourceKeys,ui.previewBuilt?.doors?.[0]?.width));
  }catch(error){ui.render();ui.output.textContent=error.message;}
  return;
 }
 else if(old&&!old.division&&['left','right'].includes(old.swing)&&['left','right'].includes(value)&&old.swing!==value){
  // Changing the hand of one physical leaf keeps its settings. This is
  // independent of copying a handle to another existing leaf.
  const from='door-'+old.swing,to='door-'+value;
  const draft=structuredClone(ui.fields);
  try{
   const leaf=baseWardrobeDoors(formSpec(ui),ui.previewBuilt?.drawerBanks??[]).find(p=>p.key===from);
   reverseSingleLeaf(draft,value,leaf?.width);
   requireFit(buildCarcass(wardrobeSpec(draft),{idPrefix:'change-hand'}));
  }catch(error){ui.render();ui.output.textContent=error.message;return;}
  if(ui.sourceKeys?.has(from)){
   const keys=new Map(ui.sourceKeys);
   keys.set(to,keys.get(from));keys.delete(from);ui.sourceKeys=keys;
  }
  ui.fields=draft;selectFace(ui,to);
 }
 else if(rowFrontMode(value)){
  const draft=structuredClone(ui.fields);
  try{setRowFront(draft,value);}catch(error){ui.output.textContent=error.message;ui.render();return;}
  ui.fields=draft;ui.selectedDoor=null;
 }
 else if(shelfLayouts.some(([id])=>id===value)){
  const [,top,bottom]=shelfLayouts.find(([id])=>id===value);
  const single=ui.selectedDoor?.endsWith('right')?'right':'left';
  const mode=n=>n===0?'open':n===2||n==null&&ui.fields.width>603?'pair':single;
  if(!startDivision(ui,'all',mode(bottom),mode(top))){ui.form.querySelector('[aria-label="Исполнение фасада"]').value=divisionPreset(old?.division)??old?.swing??'none';return;}
 }else{delete f.division;delete f.coverage;clearRowOptions(f);f.swing=value;ui.fields.front=f;ui.selectedDoor=null;}
 ui.changed(true);
}
export function doorSettings(ui,f,box){
 const d=f.division;if(!d)return;
 const opts=shelves(ui,d.scope),floor=(ui.fields.elevation??0)+footHeight(ui.fields);
 const label=(row)=>{const p=row.matches[0],bottom=ui.previewBuilt?.installedLevels?.get('shelf-'+p.section+'-'+p.shelf)?.bottom??row.y;return 'Полка '+(p.shelf+1)+' · '+(bottom+floor)+' мм от пола до низа';};
 const options=opts.map(r=>[r.matches[0].section+':'+r.matches[0].shelf,label(r)]);
 if(d.axisMm!=null||freeFrontAllowed(ui.fields))options.push(['free','Свободный стык без привязки']);
 const select=ui.select(box,'Перегородка на стыке',options,d.axisMm!=null?'free':d.section+':'+d.shelf,value=>{
  if(value!=='free')return setDoorShelf(ui,value);
  try{commitFrontAxis(ui,frontAxis(formSpec(ui)),{free:true});}catch(e){ui.render();ui.output.textContent=e.message;}
 });select.dataset.doorShelf='';
 if(d.axisMm!=null||freeFrontAllowed(ui.fields)&&ui.previewBuilt?.spec?.front?.division)
  frontAxisControls(ui,box,d.axisMm??frontAxis(ui.previewBuilt.spec));
 for(const [key,title] of [['below','Под перегородкой'],['above','Над перегородкой']]){
  ui.select(box,title,swings.filter(([v])=>d.scope==='all'||[d.scope,'open'].includes(v)),d[key],value=>{
   if(d[key]!==value&&[value,d[key]].every(v=>v==='left'||v==='right')){
    const old='door-'+(key==='above'?'upper-':'lower-')+d[key];
    try{
     applyFrontEdit(ui,rekeyBand(ui.fields,key,value,ui.previewBuilt?.doors?.find(p=>p.key===old)?.width,reversedPull,ui.sourceKeys));
    }catch(error){ui.render();ui.output.textContent=error.message;}
    return;
   }
   if(d.axisMm!=null&&value==='open'&&d[key==='below'?'above':'below']==='open'&&d.scope!=='all'){
    ui.render();ui.output.textContent='Для свободного стыка оставьте хотя бы одну дверь.';return;
   }
   if(d[key]!==value)clearWidths(f);
   d[key]=value;if(d.below==='open'&&d.above==='open'&&d.scope==='all'){delete ui.fields.front;}else if(value==='open'){delete d.gola;}
   ui.selectedDoor=null;ui.changed(true);
  });
 }
}
export function frontWidthControls(ui,f,box){
 const bands=widthBands(f);
 if(!bands.length||ui.isDresser||ui.isDesk)return;
 const panel=el('fieldset');panel.className='wardrobe-door-editor wardrobe-widths';
 panel.append(el('legend','Ширина фасадов'));box.append(panel);
 const modes=el('div');modes.className='wardrobe-subsections';
 const detail=el('div'),hint=el('small');hint.setAttribute('aria-live','polite');
 const mode=f.widthMode??'sections';
 panel.append(modes,detail,hint);
 function show(choice){
  for(const b of modes.children)b.setAttribute('aria-pressed',String(b.dataset.widthMode===choice));
  detail.replaceChildren();hint.textContent='';delete panel.dataset.pendingWidths;
  const manual=choice==='manual',values={},last=[];
  for(const {keys,label} of bands){
   const line=el('div');line.className='wardrobe-width-row';
   if(label)detail.append(el('strong',label));
   const current=ui.previewBuilt?.doors??[];
   let fallback;
   try{fallback=widthPlan(ui.fields,keys,'equal').widths;}catch(e){hint.textContent=e.message;return;}
   keys.forEach((key,i)=>{
    const title=(label?label+' · ':'')+'Фасад '+(i+1)+', мм';
    const wrap=el('label',title),input=el('input');
    input.type='number';input.step='0.5';input.min='0.5';input.max='600';
    input.setAttribute('aria-label',title);
    input.value=choice==='equal'?fallback[i]:(f.leafWidths?.[key]??current.find(d=>d.key===key)?.width??fallback[i]);
    input.readOnly=!manual||i===keys.length-1;
    if(manual&&!input.readOnly){
     values[key]=input.valueAsNumber;
     input.oninput=()=>{values[key]=input.valueAsNumber;preview();};
    }
    if(manual&&i===keys.length-1)last.push({input,keys});
    wrap.append(input);line.append(wrap);
   });
   detail.append(line);
  }
  const apply=btn('Применить ширины',()=>{
   try{
    const draft=prepare();
    if(rowFrontMode(draft.front.swing)){
     for(const span of rowDoorSpans(draft))if(!rowMount(draft,span))throw Error('Для выбранной стороны открывания нужна стойка у края фасада.');
    }
    const spec=formSpec({fields:draft});
    baseWardrobeDoors(spec);
    ui.fields=draft;ui.changed(true);
   }catch(e){hint.textContent=e.message;}
  });
  function prepare(){
   const draft=structuredClone(ui.fields);setFrontWidths(draft,choice,values);return draft;
  }
  function preview(){
   const pending=choice!==mode||manual&&Object.entries(values).some(([k,w])=>f.leafWidths?.[k]!==w);
   panel.toggleAttribute('data-pending-widths',pending);
   try{
    for(const {input,keys} of last){
     const w=widthPlan(ui.fields,keys,'manual',values).widths.at(-1);
     input.value=Number.isFinite(w)?w:'';
    }
    const draft=prepare();
    const axes=rowDividerAxes(draft),old=rowDividerAxes(ui.fields);
    const changed=axes.findIndex((a,i)=>a!==old[i]);
    hint.textContent=changed>=0?'При применении ось стойки '+(changed+1)+' переместится с '+old[changed]+' на '+axes[changed]+' мм от левого края. Проверьте наполнение.':
     manual?'Готовые размеры с кромкой. Последняя ширина считается по остатку с учётом зазоров.':
     choice==='equal'?'Размеры округлены до 0,5 мм с учётом стойки и зазоров.':'Размеры зависят от расположения стоек.';
    apply.disabled=false;
   }catch(e){hint.textContent=e.message;apply.disabled=true;}
   apply.hidden=!pending&&!f.widthMode;
  }
  detail.append(apply);preview();
 }
 for(const [id,title] of [['sections','По секциям'],['equal','Одинаковые'],['manual','Индивидуальные']]){
  const button=btn(title,()=>show(id));button.dataset.widthMode=id;modes.append(button);
 }
 show(mode);
}
function cleanHandles(f,leaves){
 const ids=new Set(leaves.map(d=>d.key));
 for(const field of ['handles','edgeProfiles','reveals'])if(f[field]){
  for(const key of Object.keys(f[field]))if(!ids.has(key))delete f[field][key];
  if(!Object.keys(f[field]).length)delete f[field];
 }
}
function storedProfiles(f,key){
 const result=[];
 if(f.division?.gola&&/^door-(upper|lower)-/.test(key))result.push({article:'118129',edge:key.includes('upper-')?'bottom':'top',cutHeight:f.division.cutHeight??74});
 if(f.topProfile&&!key.startsWith('door-lower-'))result.push({article:'118124',edge:'top'});
 return result;
}
function localizeProfiles(f,doors,edited){
 // Historic assignments applied to a complete line. Keep every other door's grip,
 // including original projects that had a pull and two independent profile edges.
 for(const other of doors.filter(p=>p.slot==null&&p.key!==edited))for(const h of storedProfiles(f,other.key)){
  const handles=f.handles??={};
  if(!handles[other.key])handles[other.key]=h;
  else if(handles[other.key].article!==h.article||handles[other.key].edge!==h.edge){
   const extra=f.edgeProfiles??={};(extra[other.key]??=[]).push(h);
  }
 }
 delete f.topProfile;
 if(f.division){delete f.division.gola;delete f.division.cutHeight;}
}
function clearLeafHandle(f,leaves,key){
 if(f.topProfile||f.division?.gola)localizeProfiles(f,leaves,key);
 for(const field of ['handles','edgeProfiles'])if(f[field]){delete f[field][key];if(!Object.keys(f[field]).length)delete f[field];}
}
function applyFrame(fields,leaves,key,setting){
 clearLeafHandle(fields.front,leaves,key);
 (fields.front.hinges??={})[key]=setting;
 const fittings=fields.doorFittings;
 if(fittings){delete fittings[key];if(!Object.keys(fittings).length)delete fields.doorFittings;}
}

const otherSide=side=>side==='left'?'right':'left';
// The nominal key may stay the same when a hinge moves from a side panel
// to an internal post. Mirror the handle by actual hand, never by key.
export function mountedFront(fields,side,region,keys,width){
 const draft=structuredClone(fields),sourceKeys=keys&&new Map(keys);
 const f=draft.front??={swing:side,offset:90};
 if(!['left','right'].includes(side)||!['left','right'].includes(f.swing)||f.division)
  throw Error('Для области выберите одну дверь.');
 const inside=region.supportDivider!=null,nominal=inside?otherSide(side):side;
 const from='door-'+f.swing,to='door-'+nominal,hand=installedSide(f,from);
 const setting=settingFor(f,from),kind=inside?'half':'overlay';
 if(setting.special||hingeProduct(f,from).frame||hingeProduct(f,from).kind==='inset')
  throw Error('Для области выберите глухую накладную дверь.');
 if(hand!==side&&f.handles?.[from])f.handles[from]=reversedPull(f.handles[from],width);
 if(from!==to){
  for(const map of [f.hinges,f.handles,f.edgeProfiles,f.reveals,f.leafMaterials,f.leafGrain,draft.doorFittings,draft.machining,draft.lighting,draft.cutouts,draft.partFits]){
   if(map?.[from]==null)continue;
   map[to]=map[from];delete map[from];
  }
  for(const group of Object.values(draft.handleGroups??{}))if(group?.manual)
   group.manual=group.manual.map(key=>key===from?to:key);
  if(sourceKeys?.has(from)){sourceKeys.set(to,sourceKeys.get(from));sourceKeys.delete(from);}
 }
 if(inside)f.hingeDivider=region.supportDivider;else delete f.hingeDivider;
 if(inside||f.hinges?.[to]){
  const preferred=(!setting.manual&&!setting.push&&draft.savedHinges?.[kind])||setting.article;
  const product=chooseHinge(kind,setting.push,preferred);
  if(!product)throw Error('Для этой опоры нет совместимой петли выбранной серии.');
  const next={...setting,article:product.article};delete next.central;
  (f.hinges??={})[to]=next;
 }
 f.swing=nominal;
 return {fields:coveredFront(draft,nominal,region),focus:to,sourceKeys};
}
export function reverseCoveredFront(fields,keys,width){
 const f=fields.front,region=resolvedCoverage(fields),hand=installedSide(f,'door-'+f.swing);
 const {x,step}=coverageAnchor(fields,hand,region.supportDivider);
 const opposite=x+step*region.span,axes=rowDividerAxes(fields);
 const next={...region};
 if(opposite===0||opposite===fields.width)delete next.supportDivider;
 else{
  next.supportDivider=axes.indexOf(opposite);
  if(next.supportDivider<0)throw Error('Напротив петель нет стойки. Уточните ширину области или выберите другую опору.');
 }
 return mountedFront(fields,otherSide(hand),next,keys,width);
}

function regionControls(ui,box){
 const s=ui.fields,f=s.front,region=f?.coverage;
 if(ui.isDesk||ui.isDresser||ui.isCoupe||s.kitchenModel||s.liftFront||f?.division||
    f&&!['left','right'].includes(f.swing)||!region&&(s.drawerBanks?.some(Boolean)||s.feet?.floorGap||f&&!freeFrontAllowed(s)))return;
 const panel=el('details');panel.className='production-gaps';panel.dataset.frontRegion='';panel.open=!!region;
 panel.append(el('summary','Одна дверь на секцию или нишу'));
 const grid=el('div');grid.className='wardrobe-width-row';
 const inputs={};
 for(const [key,name] of [['span','Ширина области, мм'],['low','Низ от корпуса, мм'],['high','Верх от корпуса, мм']]){
  const label=el('label',name),input=el('input');input.type='number';input.step='any';input.setAttribute('aria-label',name);
  label.append(input);grid.append(label);inputs[key]=input;
 }
 let side=f?installedSide(f,'door-'+f.swing):'left',selected=null,divider=region?.supportDivider;
 const scopes=el('div'),note=el('small');note.setAttribute('role','status');
 const follow=el('input'),label=el('label');follow.type='checkbox';follow.checked=region?!!region.followSections:true;
 label.append(follow,el('span','Привязать к полкам и перегородкам'));
 const fill=values=>{for(const [key,input] of Object.entries(inputs))input.value=values[key];};
 function choices(){
  scopes.replaceChildren();
  let zones=[];
  try{zones=frontRegions(formSpec(ui),side,divider);}catch{ /* Manual dimensions remain available. */ }
  const options=zones.map((r,i)=>[i,r.name+' · '+r.span+' × '+(r.high-r.low)+' мм']);
  const initial=region?zones.findIndex(r=>region.followSections?
    r.followSections===region.followSections&&r.followLevel===region.followLevel:
    r.span===region.span&&r.low===region.low&&r.high===region.high):zones.length?0:-1;
  const choose=v=>{
   selected=zones[v];follow.disabled=!selected;
   if(selected)fill(selected);
  };
  const sel=ui.select(scopes,'Границы двери',[...options,[-1,'Свои размеры']],initial,choose);
  for(const input of Object.values(inputs))input.oninput=()=>{sel.value='-1';choose(-1);};
  fill(region??{span:Math.min(603,s.width),low:0,high:s.height});choose(initial);
 }
 const supports=[['left','Левая боковина'],['right','Правая боковина']];
 if(s.thickness===18)for(let i=0;i<s.sections-1;i++){
  supports.push(['left-'+i,'Стойка '+(i+1)+' · петли слева, дверь справа'],['right-'+i,'Стойка '+(i+1)+' · петли справа, дверь слева']);
 }
 ui.select(panel,'Опора двери',supports,side+(divider==null?'':'-'+divider),v=>{
  const [hand,post]=v.split('-');side=hand;divider=post==null?undefined:Number(post);
  choices();
 });
 choices();
 const apply=btn('Применить область',()=>{
  try{
   const next=selected&&follow.checked?selected:Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.valueAsNumber]));
   applyFrontEdit(ui,mountedFront(s,side,{...next,supportDivider:divider},ui.sourceKeys,ui.previewBuilt?.doors?.[0]?.width));
  }catch(e){note.textContent=e.message;}
 });
 apply.dataset.setFrontRegion='';
 panel.append(scopes,label,grid,el('small','Ширина до вычета зазоров от наружного края боковины или оси выбранной стойки. Высоты и номера ниш отсчитываются снизу. Ручной ввод фиксирует размеры.'),apply,note);
 if(region)panel.append(btn('Сменить сторону петель в этой области',()=>{
  try{applyFrontEdit(ui,reverseCoveredFront(s,ui.sourceKeys,ui.previewBuilt?.doors?.[0]?.width));}
  catch(e){note.textContent=e.message;}
 }));
 if(region)panel.append(btn('Убрать границы области',()=>{delete f.coverage;ui.changed(true);}));
 box.append(panel);
}

export const facadeLabels={layout:'Схема',sizes:'Размеры',type:'Тип фасада',opening:'Петли и открывание',handles:'Ручки'};
// Only the questionnaire's main hinged fronts use these pages. Drawer faces
// remain accessible even when there are no hinged doors or all use push latches.
export function facadeSequence(fields){
 const f=fields.front,keys=activeLeafKeys(f),drawers=fields.drawerBanks?.some(bank=>bank?.faces?.length);
 const pages=['layout'];
 if(keys.length)pages.push('sizes');
 if(keys.length||drawers)pages.push('type');
 if(keys.length)pages.push('opening');
 if(drawers||keys.some(key=>!f.hinges?.[key]?.push))pages.push('handles');
 return pages;
}
function layoutControls(ui,f,d,box){
 if(f?.hingeDivider!=null&&f.hingeDivider>=ui.fields.sections-1)delete f.hingeDivider;
 const preset=!f?'none':f.coverage?installedSide(f,'door-'+f.swing):!d?f.swing:divisionPreset(d);
 ui.select(box,'Исполнение фасада',presets,preset,value=>selectPreset(ui,value));
 const cards=el('div');cards.className='wardrobe-layout-cards';cards.setAttribute('aria-label','Схемы фасадов');
 const autoCount=ui.fields.width>603?2:1;
 for(const [mode,top,bottom,label] of [['pair',2,undefined,'2 в ряд'],['triple',3,undefined,'3 в ряд'],['four',4,undefined,'4 в ряд'],...shelfLayouts]){
  const card=btn('',()=>selectPreset(ui,mode)),art=el('span');
  card.dataset.doorLayout=mode;card.setAttribute('aria-pressed',String(preset===mode));art.className='wardrobe-layout-icon';
  art.setAttribute('aria-hidden','true');
  const rows=bottom===undefined?[top]:[top??(preset===mode?countOf(d.above):autoCount),bottom??(preset===mode?countOf(d.below):autoCount)];
  art.style.gridTemplateRows='repeat('+rows.length+',1fr)';
  for(const count of rows){
   const band=el('span');band.style.gridTemplateColumns='repeat('+Math.max(1,count)+',1fr)';
   if(!count)band.className='wardrobe-open-band';
   for(let i=0;i<count;i++)band.append(el('i'));
   art.append(band);
  }
  if(rows.includes(1)&&ui.fields.width>603)card.title='Одна накладная створка получится шире 600 мм. Выберите две створки в этом ряду.';
  card.append(art,el('span',label));cards.append(card);
 }
 box.append(cards);
 regionControls(ui,box);
 delete ui.pendingDivision;
 if(!ui.isDresser&&!ui.isDesk)alignmentControls(box,ui.fields,({fields,section,shelf})=>{
  if(ui.pendingDivision){
   const {above,below}=ui.pendingDivision;
   const front=fields.front??{offset:90};clearRowOptions(front);delete front.coverage;
   front.swing=below==='pair'||above==='pair'?'pair':below==='open'?above:below;
   front.division={...ui.pendingDivision,section,shelf};fields.front=front;
  }
  ui.fields=validateAlignment(fields);ui.selectedDoor=null;ui.changed(true);
 });
 if(rowFrontMode(f?.swing))rowControls(ui,f,box);
}
function dimensionControls(ui,f,d,box){
 if(f)floorControls(ui);
 if(d){
  const canDrag=freeFrontAllowed(ui.fields),hasShelves=shelves(ui,d.scope).length>0;
  if(hasShelves&&!ui.inspectInternalFronts&&!ui.isDresser&&!ui.isDesk&&!ui.isCoupe){
   const toggle=btn('Рентген',()=>toggleShelfXray(ui));
   toggle.dataset.shelfXrayToggle='';toggle.setAttribute('aria-pressed','false');
   box.append(toggle);
  }
  const hint=d.axisMm==null?'Потяните ↕ к нужной полке или нажмите на стрелку и выберите полку. При вводе высоты полка сдвинется.':
   hasShelves?'Потяните ↕ к полке для привязки или нажмите на стрелку для выбора полки.':'Потяните ↕ или введите высоту стыка.';
  box.append(el('p',canDrag?hint+(hasShelves?' Alt при перетаскивании — без привязки.':''):
   'Выберите полку на схеме или в списке. На стыке нужна закреплённая полка из ЛДСП во всех секциях на одной высоте.'));
 }
 if(d?.scope==='all'&&ui.fields.width>603&&[d.above,d.below].some(m=>countOf(m)===1))
  box.append(el('small','Одна накладная створка получится шириной '+(ui.fields.width-3)+' мм при пределе 600 мм. Выберите две двери в этом ряду или уменьшите ширину шкафа.'));
 if(d)doorSettings(ui,f,box);
 frontWidthControls(ui,f,box);
}
export function doorControls(ui,page=null){
 const f=ui.fields.front,d=f?.division,box=ui.form;
 if(!page||page==='layout')layoutControls(ui,f,d,box);
 if(!page||page==='sizes')dimensionControls(ui,f,d,box);
 if(f?.hinges){
  const keys=activeLeafKeys(f);
  for(const k of Object.keys(f.hinges))if(!keys.includes(k))delete f.hinges[k];
  if(!Object.keys(f.hinges).length){delete f.hinges;delete f.hingeDivider;}
 }
 if(ui.fields.doorFittings){
  const valid=new Set(activeLeafKeys(f));
  for(const key of Object.keys(ui.fields.doorFittings))if(!valid.has(key))delete ui.fields.doorFittings[key];
  if(!Object.keys(ui.fields.doorFittings).length)delete ui.fields.doorFittings;
 }
 facadeHandleControls(ui,null,box,page);
}
function reversedPull(handle,width){
 if(isFacadeProfile(handle))return structuredClone(handle);
 const value=mirrorHandle(handle);
 if(value.install?.kind==='inner'&&!verticalEdge(value.edge)){
  if(!Number.isFinite(width))throw Error('Для смены стороны проверьте ширину фасада.');
  value.install={...value.install,offset:width-value.install.length-value.install.offset};
 }
 return value;
}
export function reverseSingleLeaf(fields,side,width){
 const f=fields.front;
 if(!f||f.division||!['left','right'].includes(f.swing)||!['left','right'].includes(side)||side===f.swing)
  throw Error('Выберите отдельную распашную дверь.');
 const from='door-'+f.swing,to='door-'+side;
 for(const map of [f.hinges,f.handles,f.edgeProfiles,f.reveals,f.leafMaterials,f.leafGrain,fields.doorFittings,fields.machining,fields.lighting,fields.cutouts,fields.partFits]){
  if(map?.[from]==null)continue;
  map[to]=map===f.handles?reversedPull(map[from],width):map[from];
  delete map[from];
 }
 for(const group of Object.values(fields.handleGroups??{}))if(group?.manual)group.manual=group.manual.map(key=>key===from?to:key);
 if(fields.sections===1)mirrorBankPads(fields,0);
 clearRowOptions(f);f.swing=side;
}

export function changeRowOpening(fields,key,side){
 const draft=structuredClone(fields),f=draft.front;
 if(!rowFrontMode(f?.swing)||!['left','right'].includes(side))throw Error('Выберите дверь в ряду.');
 const span=rowDoorSpans(draft).find(d=>d.key===key);
 if(!span||!rowMount(draft,span,side))throw Error('Для петель у выбранного края фасада нужна стойка.');
 if(side===span.side)return draft;
 const leaf=baseWardrobeDoors(wardrobeSpec(fields),[]).find(d=>d.key===key);
 const old=settingFor(f,key),product=hingeProduct(f,key);
 const bay=sectionSpans(draft).findIndex(b=>b.left===span.left&&b.right===span.right);
 if(bay>=0)mirrorBankPads(draft,bay);
 (f.rowOpenings??={})[key]=side;
 const inner=rowInnerHinge(f,key),kind=inner?'half':'overlay';
 if(old.modusFrame){
  const mount=product.kind==='inset'?'inset':kind;
  const options=adaptOptions(old.modusFrame,old.modusHandle,old.modusOptions,mount);
  const next=frameSetting(old.modusFrame,old.modusHandle,options);
  if(old.lockedAxes)next.lockedAxes=old.lockedAxes;
  (f.hinges??={})[key]=next;
 }else if(product.kind!=='inset'){
  const article=(!old.manual&&!old.push&&!product.frame&&draft.savedHinges?.[kind])||old.article;
  const fit=chooseHinge(kind,old.push,article);
  if(!fit)throw Error('Для выбранной опоры нет совместимой петли этой серии.');
  (f.hinges??={})[key]={...old,article:fit.article};
 }
 if(f.handles?.[key])f.handles[key]=reversedPull(f.handles[key],leaf.width);
 requireFit(buildCarcass(wardrobeSpec(draft),{idPrefix:'row-opening'}));
 return draft;
}

// Changing an inner showcase back to a solid leaf must retain its mounting
// post. The general single-door default is an outer overlay hinge.
export function changeRowPanel(fields,key,type){
 const draft=structuredClone(fields),f=draft.front;
 if(!rowFrontMode(f?.swing)||!rowLeafKeys(f).includes(key)||!['board','Z1'].includes(type))
  throw Error('Выберите дверь в ряду и её исполнение.');
 const previous=settingFor(f,key),product=hingeProduct(f,key);
 const kind=product.kind==='inset'?'inset':rowInnerHinge(f,key)?'half':'overlay';
 if(!selectLeafFrame(f,key,type))throw Error('Для выбранной опоры нет совместимой петли этой серии.');
 const chosen=f.hinges[key];
 const preferred=type==='board'&&previous.modusFrame&&draft.savedHinges?.[kind]||chosen.article;
 const fit=chooseHinge(kind,chosen.push,preferred,type);
 if(!fit)throw Error('Для выбранной опоры нет совместимой петли этой серии.');
 chosen.article=fit.article;
 if(previous.lockedAxes)chosen.lockedAxes=previous.lockedAxes;
 if(type==='Z1'){
  if(draft.doorFittings?.[key])throw Error('Перед установкой витрины проверьте выравниватель на этой двери.');
  if(f.reveals?.[key])throw Error('Для витрины верните штатные зазоры выбранной двери.');
 }
 requireFit(buildCarcass(wardrobeSpec(draft),{idPrefix:'row-panel'}));
 return draft;
}

function revealControls(ui,picker,selected,leaf){
 const s=ui.fields,f=s.front;
 if(!f||leaf.slot!=null||s.kitchenModel||selected.some(l=>l.slot!=null))return;
 const keys=selected.map(l=>l.key);
 const custom=keys.some(k=>f.reveals?.[k]);
 if(!custom&&(f.topProfile||f.division?.gola||keys.some(k=>{
  const fit=hingeProduct(f,k);
  return fit.frame||fit.kind==='inset'||f.hinges?.[k]?.special||f.edgeProfiles?.[k]?.length;
 })))return;
 const details=el('details');details.className='production-gaps';details.dataset.leafReveals='';
 details.open=ui.openReveals===leaf.key;
 details.ontoggle=()=>{if(details.isConnected)ui.openReveals=details.open?leaf.key:null;};
 const title=keys.length>1?'Зазоры выбранных дверей · '+keys.length:'Зазоры выбранной двери';
 const grid=el('div');grid.className='production-gap-grid';
 const status=el('small');status.setAttribute('role','status');
 details.append(el('summary',title+(custom?' · индивидуальные':'')),
  el('small','От края шкафа или от оси стыка. Зазор на стыке равен сумме отступов соседних створок. Пустое поле оставляет общий размер.'),grid);
 const values=key=>[...new Set(keys.map(k=>f.reveals?.[k]?.[key]))];
 const edits={};
 const field=(key,label,min,max,step)=>{
  const group=values(key),input=el('input'),wrap=el('label',label);
  Object.assign(input,{type:'number',min,max,step,value:group.length===1?group[0]??'':'',placeholder:group.length>1?'Разные':'Общий'});
  input.setAttribute('aria-label',title+' · '+label);
  input.oninput=()=>{edits[key]=input.value===''?null:input.valueAsNumber;};
  wrap.append(input);grid.append(wrap);return input;
 };
 for(const [key,name] of Object.entries({left:'Слева',right:'Справа',top:'Сверху',bottom:'Снизу'}))
  field(key,name+', мм',1,10,.5);
 if(supportsFloorDoor(s)&&selected.every(d=>!d.key.startsWith('door-upper-')&&d.bottom<=10)){
  const group=values('floorGap'),gap=group[0],choices=[['inherit','Как у шкафа'],['body','По корпусу'],['floor','До пола, свой зазор',s.feet.article==='118779'&&s.feet.floorGap==null]];
  if(group.length>1)choices.unshift(['mixed','Разные настройки',true]);
  const mode=group.length>1?'mixed':gap==null?'inherit':gap===0?'body':'floor';
  const input=field('floorGap','До пола, мм',1,footHeight(s),1);
  const show=choice=>{
   input.disabled=choice!=='floor';input.parentElement.hidden=input.disabled;
   if(choice==='floor'&&!(input.valueAsNumber>0))input.value=String(s.feet.floorGap??10);
  };
  ui.select(details,'Перекрытие цоколя',choices,mode,v=>{
   show(v);edits.floorGap=v==='body'?0:v==='floor'?input.valueAsNumber:null;
  });
  show(mode);
 }
 const save=(change,reset=false)=>{
  try{
   if(!reset&&[...grid.querySelectorAll('input')].some(n=>!n.disabled&&!n.reportValidity()))return;
   if(!Object.keys(change).length)throw Error('Выберите сторону и задайте отступ.');
   const draft=leafRevealDraft(s,keys,change);
   if(!reset)requireFit(buildCarcass(wardrobeSpec(draft),{idPrefix:'reveal-check'}));
   ui.fields=draft;ui.openReveals=leaf.key;ui.changed(true);
  }catch(e){status.textContent=e.message;}
 };
 details.append(el('small','Для двери до пола нижний край задаётся расстоянием от пола. Изменяются только заполненные или очищенные вручную поля.'),
  btn('Применить отступы',()=>save(edits)),btn('Вернуть общие зазоры',()=>save(Object.fromEntries([...revealKeys,'floorGap'].map(k=>[k,null])),true)),status);
 picker.append(details);
}
// RP and TW 06 reuse their catalogued drilling rules. The two margins
// describe the actual installed span, including the end caps for TW 06.
export function profileMargins(leaf,h,start,end,mode='margins'){
 const product=doorHardware[h.article],tw=product?.series==='TW 06',vertical=verticalEdge(h.edge);
 if(!tw&&!product?.series?.startsWith('RP '))throw Error('Для этой серии нельзя изменить длину.');
 const span=vertical?leaf.height:leaf.width,next=structuredClone(h);
 const length=span-start-end;
 if(![start,end].every(n=>Number.isFinite(n)&&n>=0)||length<=0)throw Error('Проверьте отступы от краёв фасада.');
 if(tw){
  if(mode==='outer')next.install={kind:'outer'};
  else next.install={kind:'inner',length,offset:start};
  const err=validateEdgePull(next,leaf.width,leaf.height,18,leaf.side);
  if(err)throw Error(err);
 }else{
  if(mode==='standard')delete next.install;
  else if(mode!=='center')next.install={...(h.install??{end:22,step:250}),kind:'cut',length};
  next.from=start===end?'center':'start';next.offset=next.from==='center'?0:start;
  delete next.floorHeight;
  handlePlacement(leaf,next);
 }
 return next;
}
function profileLengthControls(ui,picker,leaf,h){
 const product=doorHardware[h.article],tw=product?.series==='TW 06',vertical=verticalEdge(h.edge);
 if(!tw&&!product?.series?.startsWith('RP '))return;
 const span=vertical?leaf.height:leaf.width,inner=h.install?.kind==='inner';
 const length=h.install?.length??(tw?span:product.length);
 let offset=inner?h.install.offset:0;
 if(!tw){
  try{
   const position=handlePlacement(leaf,h,(ui.fields.elevation??0)+footHeight(ui.fields)+leaf.bottom);
   offset=(vertical?position.y:position.x)-length/2;
  }catch{return;}
 }
 const box=el('details');box.className='production-gaps';box.dataset.profileLimits='';
 box.append(el('summary',(tw?'TW 06 · вырез или торец ':'Профиль '+product.series+' · ')+length+' мм'));
 const grid=el('div');grid.className='production-gap-grid';box.append(grid);picker.append(box);
 function field(title,value){
  const label=el('label',title),i=el('input');
  i.type='number';i.value=value;i.step='any';i.setAttribute('aria-label',title);
  label.append(i);grid.append(label);return i;
 }
 const a=field(vertical?'От низа, мм':'От левого края, мм',offset);
 const b=field(vertical?'От верха, мм':'От правого края, мм',span-offset-length);
 const note=el('small'),actions=el('div');actions.className='wardrobe-subsections';
 box.append(note,actions);
 const commit=(start,end,mode)=>{
  try{
   const next=profileMargins(leaf,h,start,end,mode);
   const fields=structuredClone(ui.fields);flagPullOverride(fields,leaf);
   if(leaf.slot!=null)fields.drawerBanks[leaf.slot].faces[leaf.index].handle=next;
   else fields.front.handles[leaf.key]=next;
   requireFit(buildCarcass(wardrobeSpec(fields),{idPrefix:'profile-size'}));
   ui.fields=fields;ui.changed(true);
  }catch(error){note.textContent=error.message;}
 };
 const changed=()=>{
  const n=span-a.valueAsNumber-b.valueAsNumber;
  note.textContent=Number.isFinite(n)&&n>0?(tw?'Вырез с заглушками ':'Отрезок ')+n+' мм':'Проверьте отступы.';
 };
 a.oninput=b.oninput=changed;
 if(tw&&!inner){a.value=b.value='';note.textContent='Для выреза задайте оба отступа.';}
 else changed();
 actions.append(btn('По двум отступам',()=>commit(a.valueAsNumber,b.valueAsNumber)),
  btn('На весь торец',()=>commit(0,0,'outer')));
 const center=(span-length)/2;
 if(!tw)actions.append(btn('По центру торца',()=>commit(center,center,'center')));
 if(!tw){
  const side=(span-product.length)/2;
  actions.append(btn('Серийная · '+product.length+' мм',()=>commit(side,side,'standard')));
  if(h.floorHeight!=null)box.append(el('small','Применение новой длины заменит привязку от пола на положение по торцу.'));
 }
}

function sizedDivisionControls(ui,picker,leaf){
 const s=ui.fields,f=s.front;
 if(!freeFrontAllowed(s)||f.division||s.drawerBanks?.some(Boolean))return;
 const pair=f.swing==='pair',box=el('details');
 box.dataset.sizedDivision='';box.append(el('summary','Задать деление и размеры створок'));
 const field=(title,value,parent=box)=>{
  const label=el('label',title),input=el('input');input.type='number';input.min='0.5';input.step='0.5';
  input.setAttribute('aria-label',title);input.value=value;label.append(input);parent.append(label);return input;
 };
 let layout=pair?'22':'12';
 const x=field('Вертикальный стык от левого края, мм',s.width/2);
 const y=field('Горизонтальный стык от низа, мм',s.height/2);
 const row=el('div'),menu=el('div'),axes=rowDividerAxes(s);
 let divider=0,pairSide='left',seams=[],addPost;
 const notice=el('small');notice.setAttribute('role','status');
 const update=v=>{
  layout=v;notice.textContent='';x.parentElement.hidden=v[0]!=='2';y.parentElement.hidden=v[1]==='1';
  row.replaceChildren();seams=[];addPost=null;
  const count=Number(v[0]);if(count<3)return;
  if(count===3)ui.select(row,'Пара в новом ряду',[['left','2 слева и 1 справа'],['right','1 слева и 2 справа']],pairSide,side=>{
   pairSide=side;update(layout);
  });
  if(axes.length)ui.select(row,'Опорная стойка стыка',axes.map((p,i)=>[i,'Стойка '+(i+1)+' · '+p+' мм']),divider,value=>{
   divider=Number(value);update(layout);
  });
  else{
   const label=el('label');addPost=el('input');addPost.type='checkbox';
   label.append(addPost,el('span','Добавить опорную стойку в пустую секцию'));row.append(label);
  }
  const plan=supportedRowPlan(s,count,pairSide,divider);
  const result=el('small');result.setAttribute('role','status');
  const describe=()=>{
   const mm=[0,...seams.map(node=>node.valueAsNumber),s.width];
   const sizes=mm.slice(1).map((right,i)=>right-mm[i]);
   result.textContent=sizes.every(n=>n>0)?'Ширины до вычета зазоров · '+sizes.join(' / ')+' мм':'Проверьте порядок стыков.';
  };
  seams=plan.seams.map((axis,i)=>{
   const isPost=plan.pivot===i+1;
   const input=field('Стык '+(i+1)+' от левого края, мм'+(isPost?' · ось стойки':''),axis,row);
   input.readOnly=isPost&&!!axes.length;input.oninput=describe;return input;
  });
  row.append(result);describe();
 };
 const options=[...(!pair?[['12','Две · одна над другой'],['21','Две · рядом']]:[]),
  ['22','Четыре · два ряда по две'],['31','Три в ряд · с опорной стойкой'],['41','Четыре в ряд · с опорной стойкой']];
 ui.select(menu,'Количество створок',options,layout,update);
 box.insertBefore(menu,x.parentElement);box.append(row);
 update(layout);
 box.append(el('small','Оси стыков считаются от краёв корпуса. Существующие зазоры сохраняются.'),btn('Применить деление',()=>{
  try{
   if(ui.form.querySelector('[data-pending-widths]'))throw Error('Сначала примените введённые ширины фасадов.');
   applyFrontEdit(ui,sizedFrontDivision(s,ui.previewBuilt,leaf.key,{columns:Number(layout[0]),rows:Number(layout[1]),x:x.valueAsNumber,y:y.valueAsNumber,
     divider,pairSide,seams:seams.map(node=>node.valueAsNumber),addPost:addPost?.checked},ui.sourceKeys));
  }catch(e){notice.textContent=e.message;}
 }),notice);
 picker.append(box);
}

function faceGrainControls(ui,picker,selected){
 if(ui.step!==3||ui.view!=='fronts'||ui.fields.kitchenModel)return;
 const boards=[];
 for(const leaf of selected){
  const part=ui.previewBuilt?.parts?.find(p=>p.key===leaf.key)?.item;
  if(part?.blank_axis!=='front'||!canGrain(part))continue;
  const previous=ui.sourceKeys?.get(leaf.key);
  const old=previous&&ui.current?.items.find(i=>i.item_id===previous);
  if(old?.blank_grain?.grid)continue;
  boards.push({leaf,axis:part.blank_grain?.axis??old?.blank_grain?.axis??'length'});
 }
 if(!boards.length){
  if(selected.some(p=>ui.current?.items.some(i=>i.item_id===ui.sourceKeys?.get(p.key)&&i.blank_grain?.grid)))
   picker.append(el('small','Для общего рисунка измените направление всей группы в списке деталей.'));
  return;
 }
 const panel=el('fieldset');panel.className='wardrobe-door-editor';
 panel.append(el('legend','Направление текстуры'));
 const controls=el('div');controls.className='wardrobe-subsections';
 for(const [axis,text] of [['length','Вертикально'],['width','Горизонтально']]){
  const b=btn(text,()=>{
   if(ui.busy)return;
   if(ui.form.querySelector('[data-pending-widths]')){ui.output.textContent='Сначала примените введённые ширины фасадов.';return;}
   for(const {leaf} of boards){
    if(leaf.slot==null)(ui.fields.front.leafGrain??={})[leaf.key]=axis;
    else ui.fields.drawerBanks[leaf.slot].faces[leaf.index].grain=axis;
   }
   ui.changed(true);
   ui.form.querySelector('[data-face-grain="'+axis+'"]')?.focus({preventScroll:true});
  });
  const icon=el('span',axis==='length'?'↕ ':'↔ ');icon.setAttribute('aria-hidden','true');b.prepend(icon);
  b.setAttribute('aria-label','Текстура '+text.toLowerCase());
  b.dataset.faceGrain=axis;b.setAttribute('aria-pressed',String(boards.every(p=>p.axis===axis)));controls.append(b);
 }
 panel.append(controls);
 if(boards.length!==selected.length)panel.append(el('small','Изменятся только отдельные фасады из плиты · '+boards.length+' из '+selected.length+'.'));
 else if(boards.some(p=>p.axis!==boards[0].axis))panel.append(el('small','У выбранных фасадов разное направление.'));
 picker.append(panel);
}
function faceSelectionControls(ui,picker,choices,leaf,page){
 if(ui.isDesk||ui.isDresser||ui.isCoupe)return;
 if(page==='opening')return;
 const visible=choices.filter(q=>!!q.internal===!!leaf.internal),selected=selectedFaces(ui,visible,leaf);
 const row=el('div');row.className='wardrobe-subsections';row.dataset.faceSelection='';
 const applyKeys=rows=>{
  ui.selectedDoors=[...rows.map(q=>q.key).filter(key=>key!==leaf.key),leaf.key];
  ui.render();
 };
 if(visible.length>1){
  row.append(btn('Выделить все фасады',()=>applyKeys(visible)));
  if(selected.length>1)row.append(btn('Оставить один фасад',()=>applyKeys([leaf])));
  picker.append(row,el('small','Выбрано '+selected.length+' из '+visible.length+'. Shift и щелчок по фасаду меняют выделение. Последний выбранный фасад задаёт ось.'));
 }
 if(!page||page==='type')faceGrainControls(ui,picker,selected);
 if(page==='type')return;
 if(!page||page==='sizes'){
 revealControls(ui,picker,selected,leaf);
 if(leaf.slot==null&&selected.length===1){
  const actions=el('div');actions.className='wardrobe-subsections';
  for(const direction of frontSplitOptions(ui.fields,leaf.key)){
   const b=btn(splitTitles[direction],()=>splitAction(ui,leaf.key,direction));
   b.dataset.splitSelectedFront=direction;actions.append(b);
  }
  if(actions.childElementCount){picker.append(actions);sizedDivisionControls(ui,picker,leaf);}
 }
 if(page==='sizes')return;
 }
 const h=leaf.slot!=null?ui.fields.drawerBanks?.[leaf.slot]?.faces[leaf.index]?.handle:ui.fields.front?.handles?.[leaf.key];
 if(!h||isFacadeProfile(h))return;
 try{
  const text=handleMeasureText(ui.fields,leaf,h);
  if(text){
   const note=el('small',text);note.dataset.handleMeasures='';note.setAttribute('role','status');picker.append(note);
  }
 }catch{ /* The existing fit panel reports invalid hardware. Keep its controls accessible. */ }
 profileLengthControls(ui,picker,leaf,h);
 if(h.install?.kind==='inner'&&isEdgePull(h)){
  const vertical=verticalEdge(h.edge),span=vertical?leaf.height:leaf.width,room=span-h.install.length;
  const commit=offset=>{
   const next={...h,install:{...h.install,offset}};
   const issue=validateEdgePull(next,leaf.width,leaf.height,18,leaf.side);
   if(issue){ui.output.textContent=issue;return;}
   flagPullOverride(ui.fields,leaf);h.install=next.install;ui.changed(true);
  };
  const label=el('label',vertical?'От верха до конца выреза, мм':'От правого края до конца выреза, мм');
  const input=el('input');input.type='number';input.min='1';input.step='.5';input.value=String(room-h.install.offset);
  input.onchange=()=>{if(input.value&&input.reportValidity())commit(room-input.valueAsNumber);};
  label.append(input);picker.append(label,btn('По центру торца',()=>commit(room/2)));
 }
 if(leaf.internal)return;
 const actions=el('div');actions.className='wardrobe-subsections';
 const command=(name,targets,operation)=>{
  const action=btn(name,()=>{
   try{
    const draft=selectedPullDraft(ui.fields,leaf,targets,operation);
    requireFit(buildCarcass(wardrobeSpec(draft),{idPrefix:'pull-selection'}));
    ui.fields=draft;ui.changed(true);
   }catch(error){ui.output.textContent=error.message;}
  });
  actions.append(action);return action;
 };
 if(leaf.slot!=null){
  const block=visible.filter(q=>q.slot===leaf.slot),outer=visible.filter(q=>q.slot!=null&&!q.internal);
  if(block.length>1)command('На все шуфляды блока',block,'copy');
  if(outer.length>block.length)command('На все наружные шуфляды',outer,'copy');
 }else{
  const pair=pairFor(visible,leaf);
  if(pair&&!ui.fields.front.hinges?.[pair.key]?.push&&!hingeProduct(ui.fields.front,pair.key).frame){
   command('Отзеркалить на парную дверь',[pair],'mirror').dataset.handleMirror='';
  }
 }
 if(selected.length>1){
  command('Скопировать ручку на выбранные',selected,'copy');
  if(isSurfacePull(doorHardware[h.article])){
   command('Выровнять по горизонтали',selected,'horizontal');
   command('Выровнять по вертикали',selected,'vertical');
  }
 }
 if(actions.childElementCount)picker.append(actions);
}
export function facadeHandleControls(ui,section=null,box=ui.form,page=null){
 const f=ui.fields.front,d=f?.division;
 if(rowFrontMode(f?.swing)&&ui.fields.sections<2)return;
 let raw=[],rawBanks=[],choices=[],spec;
 try{
  spec=ui.isDesk?ui.deskPreviewSpec:formSpec(ui);
  if(!spec)return;
  // Use uncut rectangles for picking an edge even while a previous choice is invalid.
  if(spec.drawerBanks?.some(b=>b?.layout))spec.drawerBanks=fitNicheBanks(spec,spec.drawerBanks);
  rawBanks=drawerSections(spec,sectionWidths(spec));
  const leaves=baseWardrobeDoors(spec,rawBanks);
  raw=[...leaves,...drawerFacades(spec,rawBanks)];
  if(f&&!ui.isDresser)cleanHandles(f,leaves);
  choices=section==null?raw:raw.filter(row=>row.section===section||
    row.slot!=null&&rawBanks[row.slot]?.section===section);
  }catch{
  if(ui.isDesk||ui.isDresser)return;
  choices=[...activeLeafKeys(f).map(key=>({key,side:installedSide(f,key),left:0,bottom:0,width:spec.width,height:spec.height})),...drawerFacades(spec,ui.previewBuilt?.drawerBanks??[])];
 }
 if(page==='opening'||page==='sizes')choices=choices.filter(p=>p.slot==null);
 if(page==='handles')choices=choices.filter(p=>p.slot!=null||!f?.hinges?.[p.key]?.push);
 const leaf=choices.find(p=>p.key===ui.selectedDoor)||choices.find(p=>p.side===ui.selectedDoor)||choices[0];
 if(!leaf)return;
 if(page&&page!=='layout')ui.inspectInternalFronts=!!leaf.internal;
 ui.selectedDoor=leaf.key;
 if(page==='layout')return;
 const picker=el('div');box.append(picker);
 const panel=el('fieldset');panel.className='wardrobe-door-editor';panel.append(el('legend','Ручки на фасаде'));
 const doorSelect=ui.select(picker,'Выбранный фасад',choices.map(p=>[p.key,p.label??doorLabel(p.key,f)]),leaf.key,v=>{selectFace(ui,v);ui.inspectInternalFronts=!!choices.find(q=>q.key===v)?.internal;ui.render();});doorSelect.dataset.doorPicker='';
 faceSelectionControls(ui,picker,choices,leaf,page);
 if(page==='sizes'){
  if(!d&&f?.swing==='pair')splitByShelfControl(ui,picker,leaf);
  return;
 }
 if(f&&choices.some(q=>q.internal)){
  const inside=btn(ui.inspectInternalFronts?'Показать двери':'Показать внутренние шуфляды',()=>{ui.inspectInternalFronts=!ui.inspectInternalFronts;ui.selectedDoor=choices.find(q=>ui.inspectInternalFronts?q.internal:q.slot==null)?.key;ui.render();});
  inside.setAttribute('aria-pressed',String(!!ui.inspectInternalFronts));(page?picker:panel).append(inside);
 }
 if(!page||page==='handles')groupControls(ui,box,raw,leaf);
 const drawer=leaf.slot==null?null:ui.fields.drawerBanks[leaf.slot].faces[leaf.index];
 if(!drawer&&!ui.isDresser){
  if((!page||page==='opening')&&rowFrontMode(f.swing)){
   let span;
   try{span=rowDoorSpans(spec).find(p=>p.key===leaf.key);}catch{return;}
   const openings=[['left','Петли слева'],['right','Петли справа']].map(([side,label])=>[side,label,!rowMount(spec,span,side)]);
   ui.select(picker,'Сторона открывания',openings,span.side,side=>{
    try{ui.fields=changeRowOpening(ui.fields,leaf.key,side);ui.changed(true);}
    catch(error){ui.render();ui.output.textContent=error.message;}
   });
   if(openings.some(([, ,disabled])=>disabled))picker.append(el('small','Петли можно закрепить у края фасада, где есть стойка.'));
  }
  const clearHandle=key=>clearLeafHandle(f,choices,key);
  const current=hingeProduct(f,leaf.key);
  if(!page||page==='type'){
  const probeFrame=setting=>{
   if(ui.fields.thickness!==18)throw Error('Для Modus нужна стойка 18 мм.');
   const draft=structuredClone(ui.fields);
   for(const key of ui.previewBuilt?.previewOnlyFrames??[])if(key!==leaf.key)delete draft.front.hinges[key];
   applyFrame(draft,choices,leaf.key,setting);
   if(!rowFrontMode(draft.front.swing)&&!Object.values(draft.front.hinges).some(s=>s.central||hingeCatalogue[s.article]?.kind==='half'))delete draft.front.hingeDivider;
   return requireFit(buildCarcass(wardrobeSpec(draft),{idPrefix:'fit'}));
  };
  const setFrame=(code,option,options)=>{
   if(ui.fields.thickness!==18){
    ui.render();
    ui.output.textContent='Для Modus выберите толщину стойки 18 мм.';
    return;
   }
   if(!options&&rowFrontMode(f.swing)&&rowInnerHinge(f,leaf.key))options=adaptOptions(code,option,{},'half');
   const setting=frameSetting(code,option,options);
   const issue=fitIssue(()=>probeFrame(setting));
   if(issue){ui.render();ui.output.textContent=issue;return;}
   applyFrame(ui.fields,choices,leaf.key,setting);
   if(!rowFrontMode(f.swing)&&!Object.values(f.hinges).some(s=>s.central||hingeCatalogue[s.article]?.kind==='half'))delete f.hingeDivider;
   ui.changed(true);
  };
  const type=ui.select(picker,'Тип фасада',[['board','Глухой фасад'],['Z1','Витрина · алюминиевая рамка Z1'],['Modus','Витрина · Modus']],current.backGap?'Modus':current.frame??'board',v=>{
   if(v!=='board'&&(f.coverage||f.division?.axisMm!=null)){
    type.value=current.backGap?'Modus':current.frame??'board';
    ui.output.textContent='Для витрины сначала уберите границы области или привяжите стык к полке.';return;
   }
   if(v==='Modus'){
    const choice=preferredFrame('wardrobe'),row=rowFrontMode(f.swing);
    const mounts=row&&rowInnerHinge(f,leaf.key)?['half','inset']:
     !row&&ui.fields.sections>1&&mirrorKey(f,leaf.key)?['overlay','half','inset','inner']:['overlay','inset'];
    let fit;
    const reason=choice&&fitIssue(()=>{
     const sample=fitSample(choice,leaf,mounts,f.massKg);
     probeFrame(sample);fit=sample;
    });
    fit??=fittingFrames(f,leaf,probeFrame).values().next().value;
    if(!fit){
     type.value=current.frame??'board';
     picker.querySelector('[data-fit-notice]')?.remove();
     fitNotice(picker,ui.fields.thickness!==18?'Для Modus нужна стойка 18 мм.':
      'Для створки '+leaf.width+' × '+leaf.height+' мм нет подходящей рамки Modus. Проверьте размер, массу и крепление. Попробуйте изменить число створок.');
     return;
    }
    setFrame(fit.modusFrame,fit.modusHandle,fit.modusOptions);
    if(reason)ui.output.textContent='Основная рамка не подошла. '+reason+' Выбрана '+fit.modusFrame+'.';
    return;
   }
   if(rowFrontMode(f.swing)){
    try{ui.fields=changeRowPanel(ui.fields,leaf.key,v);ui.changed(true);}
    catch(error){type.value=current.backGap?'Modus':current.frame??'board';ui.output.textContent=error.message;}
    return;
   }
   if(selectLeafFrame(f,leaf.key,v)){
    if(v==='Z1'&&ui.fields.doorFittings){delete ui.fields.doorFittings[leaf.key];if(!Object.keys(ui.fields.doorFittings).length)delete ui.fields.doorFittings;}
    ui.changed(true);return;
   }
   ui.output.textContent='Для рамки Z1 с TIP-ON есть накладная беспружинная петля. Выберите накладную посадку или открывание рукой.';
   type.value=current.frame??'board';
  });type.dataset.doorFrame='';
  if(current.backGap){
   framePicker(ui,box,current.frame,setFrame,leaf,false,ui.isDesk?null:{leaves:raw,apply:(target,setting)=>{
    if(box.querySelector('[data-pending-widths]'))throw Error('Сначала нажмите «Применить ширины».');
    const draft=structuredClone(ui.fields);
    applyFrame(draft,raw,target.key,setting);
    checkMirror(buildCarcass(wardrobeSpec(draft)),leaf,target);
    ui.fields=draft;ui.selectedDoor=target.key;ui.changed(true);
   }},ui.isDesk?undefined:probeFrame);
   if(panel.querySelector('button'))box.append(panel.querySelector('button'));
   return;
  }
  if(!current.frame&&!f.hinges?.[leaf.key]?.special&&!ui.isDesk&&!ui.isCoupe&&!ui.fields.kitchenModel&&ui.materialPicker){
   const detail=el('details'),role='leaf-'+leaf.key,id=f.leafMaterials?.[leaf.key];
   const stock=id?ui.app.bridge.material(id):ui.materials.front;
   detail.append(el('summary',id?'Материал створки · '+(stock?.name??'индивидуальный'):'Материал створки · общий'));
   detail.dataset.leafMaterial=leaf.key;
   ui.materialPicker(role,'Материал выбранной створки',18,detail,m=>{
    (f.leafMaterials??={})[leaf.key]=m.variant_id;
    delete ui.materials[role];
   },stock??null);
   if(id)detail.append(btn('Вернуть общий материал',()=>{
    delete f.leafMaterials[leaf.key];
    if(!Object.keys(f.leafMaterials).length)delete f.leafMaterials;
    ui.changed(true);
   }));
   box.append(detail);
  }
  }
  if(page==='type')return;
  if(current.backGap){
   box.append(el('small','Для этой витрины фурнитуру выбирают вместе с рамкой Modus.'),btn('К настройке рамки',()=>ui.go(3,'type')));
   return;
  }
  if(!page||page==='opening'){
   doorFittingControls(ui,box,leaf,Boolean(current.frame));
   pushControls(ui,box,leaf,clearHandle);
   hingeControls(ui,box,spec,leaf,clearHandle);
   if(page==='opening'){
    if(f.hinges?.[leaf.key]?.push)box.append(el('small','Дверь открывается нажатием. Ручка не требуется.'));
    return;
   }
  }
  if(f.hinges?.[leaf.key]?.push){if(panel.querySelector('button'))box.append(panel.querySelector('button'));return;}
 }
 if(page==='type')return;
 box.append(panel);
 const own=drawer?drawer.handle:f?.handles?.[leaf.key];
 const stored=!drawer?storedProfiles(f,leaf.key):[],inherited=stored[0];
 const supplemental=f?.edgeProfiles?.[leaf.key]??[],h=own??inherited??supplemental[0],edges=profileEdges(leaf,raw);
 const built=ui.previewBuilt,drawn=built?[...(built.doors??[]),...drawerFacades(spec,built.drawerBanks??[])]:[];
 function sharedProfile(key,edge){
  const r=drawn.find(p=>p.key===key);if(!r)return null;
  const y=r.bottom+(edge==='top'?r.height:0);
  return built.profiles?.find(p=>p.kind==='S'&&(p.inset??0)===(r.internal?21:0)&&p.left<r.left+r.width&&p.right>r.left&&
   Math.abs(y-(p.top-36.5+(edge==='top'?-15:15)))<.001);
 }
 function commonCut(edge,fallback=74){
  const run=sharedProfile(leaf.key,edge);
  return run?run.cutTop-run.cutBottom:fallback;
 }
 function changeCut(height){
  const run=sharedProfile(leaf.key,h.edge);
  if(run)for(const row of raw){
   const individual=row.slot==null?f?.handles?.[row.key]:ui.fields.drawerBanks[row.slot].faces[row.index].handle;
   for(const value of [individual,...(f?.edgeProfiles?.[row.key]??[])])if(value?.article==='118129'&&sharedProfile(row.key,value.edge)===run)value.cutHeight=height;
   if(row.slot==null&&f.division?.gola&&storedProfiles(f,row.key).some(v=>v.article==='118129'&&sharedProfile(row.key,v.edge)===run))f.division.cutHeight=height;
  }
  apply({...h,cutHeight:height});
 }
 const apply=value=>{
  flagPullOverride(ui.fields,leaf);
  if(!drawer&&(f.topProfile||f.division?.gola))localizeProfiles(f,raw,leaf.key);
  if(!drawer&&f.edgeProfiles){delete f.edgeProfiles[leaf.key];if(!Object.keys(f.edgeProfiles).length)delete f.edgeProfiles;}
  const target=drawer??(f.handles??={}),key=drawer?'handle':leaf.key;
  if(value)target[key]=value;else delete target[key];
  if(f?.handles&&!Object.keys(f.handles).length)delete f.handles;
  ui.changed(true);
 };
 function clearLine(line){
  if(line?.article==='118124')delete f.topProfile;
  if(line?.article==='118129'){delete f.division.gola;delete f.division.cutHeight;}
 }
 for(const line of stored){
  const old=el('div');old.className='wardrobe-stored-profile';
  old.append(el('span','Сохранённый общий профиль '+(line.article==='118124'?'Gola L':'Gola S')+' на этой линии.'),btn('Убрать общий профиль',()=>{clearLine(line);ui.changed(true);}));panel.append(old);
 }
 for(const line of supplemental){
  const old=el('div');old.className='wardrobe-stored-profile';
  old.append(el('span','Профиль '+(line.article==='118124'?'L':'S')+' · '+(line.edge==='top'?'сверху':'снизу')),
   btn('Снять с этой кромки',()=>{const extra=f.edgeProfiles;extra[leaf.key]=supplemental.filter(v=>v!==line);if(!extra[leaf.key].length)delete extra[leaf.key];if(!Object.keys(extra).length)delete f.edgeProfiles;ui.changed(true);}));panel.append(old);
 }
 function choose(family,article){
  if(own&&(own.article===article||familyOf(own)===family&&!doorHardware[article]?.model))return;
  if(!drawer&&['golaL','golaC'].includes(family)&&(f.coverage||d?.axisMm!=null)){
   ui.output.textContent='Для Gola сначала уберите границы области или привяжите стык к полке.';return;
  }
  if(family==='golaC'&&!edges.length){ui.output.textContent='Gola S устанавливается между двумя фасадами. Выберите шуфляду или дверь на общем стыке.';return;}
  let value=null;
  if(family==='golaL')value={article,edge:'top'};
  else if(family==='golaC'){
   const edge=edges.find(e=>sharedProfile(leaf.key,e))??edges[0];value={article,edge,cutHeight:commonCut(edge)};
  }
  else if(isEdgePull({article}))value={article,edge:drawer?'top':leaf.side==='left'?'right':'left'};
  else if(family!=='none'){
   value=!modern&&isSurfacePull(doorHardware[own?.article])&&isSurfacePull(doorHardware[article])?{...own,article}:defaultHandle(leaf,article);
   try{handlePlacement(leaf,value);}catch(error){ui.output.textContent=error.message;return;}
  }
  apply(value);
 }
 const modern=Boolean(doorHardware[h?.article]?.modus||h?.floorHeight!=null);
 if(modern)panel.querySelector('legend').textContent='Другие варианты AKS и Gola';
 const fits=article=>{
  if(article==='118124'||article==='118129')return article==='118124'||edges.length>0;
  if(isEdgePull({article}))return !validateEdgePull({article,edge:drawer?'top':leaf.side==='left'?'right':'left'},leaf.width,leaf.height,18,leaf.side);
  const placement=!modern&&isSurfacePull(doorHardware[own?.article])&&isSurfacePull(doorHardware[article])?{...own,article}:defaultHandle(leaf,article);
  return !fitIssue(()=>handlePlacement(leaf,placement));
 };
 familyCards(ui,panel,modern?null:h,choose,edges,leaf.key,!drawer&&hingeProduct(f,leaf.key).frame,fits);
 const none=btn('Без отдельной ручки',()=>choose('none'));none.dataset.handleFamily='none';none.setAttribute('aria-pressed',String(!h));none.className='wardrobe-handle-none';panel.append(none);
 if(h&&!modern&&categories.find(([,label,ids])=>ids.includes(familyOf(h)))?.[0]===ui.handleCategory&&
    (ui.handleCategory!=='surface'||ui.bracketSeries===familyOf(h))){
  if(isFacadeProfile(h)){
   if(own){
    const positions=h.article==='118124'?['top']:[...new Set([...edges,h.edge])];
    ui.select(panel,'Линия установки профиля',positions.map(e=>[e,e==='top'?'Верхняя':'Нижняя']),h.edge,v=>apply(h.article==='118129'?{...h,edge:v,cutHeight:commonCut(v,h.cutHeight)}:{...h,edge:v})).dataset.handleEdge='';
    if(h.article==='118129')ui.select(panel,'Вырез в стойках под S',[[74,'27 × 74 мм · АКС'],[73,'27 × 73 мм · по кухонному модулю']],h.cutHeight??74,v=>changeCut(Number(v)));
   }
   panel.append(el('small',h.article==='118124'?'От верхней кромки фасада до верха профиля — 30 мм.':'Между кромками фасадов — 30 мм. На общем стыке устанавливается один профиль.'));
  }else if(isEdgePull(h)){
   const allowed=[['top','Верхняя'],['bottom','Нижняя'],['left','Левая'],['right','Правая']].filter(([v])=>drawer||v!==leaf.side);
   ui.select(panel,'Торец установки',allowed,h.edge,v=>apply({...h,edge:v})).dataset.handleEdge='';
   insetDetails(panel,h,leaf);
  }else{
   const product=doorHardware[h.article],surface=isSurfacePull(product);
   if(product.model){
    const selected=el('strong','На фасаде · '+product.model+' · '+product.finish+' · AKS '+h.article);
    selected.className='wardrobe-pull-selected';panel.append(selected);
   }else{
    const products=Object.entries(doorHardware).filter(([id,p])=>!p.modus&&p.family===familyOf(h)&&(h.article===id||!fitIssue(()=>handlePlacement(leaf,{...h,article:id})))).sort(([,a],[,b])=>a.pitch-b.pitch);
    ui.select(panel,'Размер ручки',products.map(([article,p])=>[article,(surface?p.pitch:p.pitch+' / '+p.length)+' мм · '+article]),h.article,article=>apply({...h,article})).dataset.handleArticle='';
   }
   if(!surface)ui.select(panel,'Торец установки',[['left','Левая'],['right','Правая'],['top','Верхняя'],['bottom','Нижняя']].filter(([e])=>drawer||!usesProfileEdge(f,leaf.key,e)),h.edge,v=>apply({...h,edge:v})).dataset.handleEdge='';
   if(surface){
    const controls=el('div');controls.className='wardrobe-handle-axes';controls.setAttribute('role','group');controls.setAttribute('aria-label','Поворот ручки');
    for(const [axis,label] of [['vertical','Вертикально'],['horizontal','Горизонтально']]){
     const button=btn(label,()=>{try{apply(orientHandle(leaf,h,axis));}catch(error){ui.output.textContent=error.message;}});
     button.dataset.handleAxis=axis;button.setAttribute('aria-pressed',String(verticalEdge(h.edge)===(axis==='vertical')));controls.append(button);
    }
    panel.append(controls);
   }
   const upright=['left','right'].includes(h.edge);
   if(surface){
    const anchor=pullHeight(h);
    ui.select(panel,'По высоте фасада',[['center','По центру'],['bottom','От низа фасада'],['top','От верха фасада']],anchor,v=>apply(setPullHeight(h,v)));
    if(anchor!=='center')num(ui,panel,'От '+(anchor==='top'?'верха':'низа')+' до ближайшего отверстия, мм',upright?h.offset:h.inset,v=>{h[upright?'offset':'inset']=v;});
    if(upright){
     ui.select(panel,'По ширине фасада',[['left','От левого края'],['right','От правого края']],h.edge,v=>apply({...h,edge:v}));
     num(ui,panel,'До оси отверстий по ширине, мм',h.inset??50,v=>{h.inset=v;});
    }else{
     ui.select(panel,'По ширине фасада',[['center','По центру'],['start','От левого края'],['end','От правого края']],h.from,v=>apply({...h,from:v,offset:v==='center'?0:h.offset||50}));
     if(h.from!=='center')num(ui,panel,'До ближайшего отверстия по ширине, мм',h.offset??50,v=>{h.offset=v;});
    }
   }else{
    ui.select(panel,'Положение вдоль кромки',[['center','По центру'],['start',upright?'От низа':'От левого края'],['end',upright?'От верха':'От правого края']],h.from,v=>apply({...h,from:v}));
    if(h.from!=='center')num(ui,panel,'До торца ручки, мм',h.offset??0,v=>{h.offset=v;});
   }
  }
  if(drawer&&(ui.isDesk||ui.isDresser)&&own&&!isFacadeProfile(h)&&rawBanks[leaf.slot]?.faces.length>1){
   panel.append(btn('Такая же ручка на всех шуфлядах тумбы',()=>{
    try{
     if(!isEdgePull(h))for(const face of raw.filter(row=>row.slot===leaf.slot))handlePlacement(face,h);
     for(const face of ui.fields.drawerBanks[leaf.slot].faces)face.handle={...h};
     ui.changed(true);
    }catch(error){ui.output.textContent=error.message;}
   }));
  }
  const p=photosByArticle[h.article],source=el('a','АКС · арт. '+h.article);
  source.href=p.source_url;source.target='_blank';source.rel='noopener noreferrer';source.className='wardrobe-handle-source';panel.append(source);
  const pair=!drawer&&own&&(isFacadeProfile(h)||ui.isDresser||ui.isDesk)&&raw.find(q=>q.slot==null&&q.side!==leaf.side&&q.key.replace(/(left|right)$/,'')===leaf.key.replace(/(left|right)$/,''));
  if(pair&&!f.hinges?.[pair.key]?.push&&(!hingeProduct(f,pair.key).frame||isFacadeProfile(h))){
   const mirror=btn('Зеркально на парную дверь',()=>{
    const placement=isFacadeProfile(h)?{...h}:mirrorHandle(h);
    if(isSurfacePull(doorHardware[h.article])){
     try{handlePlacement(pair,placement);}catch(error){ui.output.textContent=error.message;return;}
    }
    flagPullOverride(ui.fields,pair);f.handles[pair.key]=placement;ui.changed(true);
   });
   mirror.dataset.handleMirror='';panel.append(mirror);
  }
 }
 if(!page&&!drawer&&!ui.isDresser&&!d&&f?.swing==='pair')splitByShelfControl(ui,panel,leaf);
}
function splitByShelfControl(ui,panel,leaf){
 panel.append(btn('Разделить выбранную дверь по полке',()=>{
  const side=nominalSide(leaf.key),anchor=shelves(ui,side)[0]?.matches[0];
  if(anchor&&ui.previewBuilt?.spec?.front&&frontSplitOptions(ui.fields,leaf.key).includes('horizontal')){
   splitAction(ui,leaf.key,'horizontal',anchor);return;
  }
  if(startDivision(ui,side,side,side))ui.changed(true);
 }));
}
export function handleMeasureText(s,leaf,h){
 const mm=n=>Number(n.toFixed(3)).toLocaleString('ru-RU',{maximumFractionDigits:3});
 if(h.install?.kind==='inner'&&isEdgePull(h)){
  const vertical=verticalEdge(h.edge),span=vertical?leaf.height:leaf.width;
  return 'Вырез '+mm(h.install.length)+' мм · '+(vertical?'снизу ':'слева ')+mm(h.install.offset)+' мм · '+(vertical?'сверху ':'справа ')+mm(span-h.install.offset-h.install.length)+' мм';
 }
 const axes=handleAxes(s,leaf,h);if(!axes)return '';
 return 'Оси крепления от левого и нижнего края, мм · '+axes.holes.map(p=>mm(p.x)+' × '+mm(p.y)).join(' и ')+' · центр от пола '+mm(axes.height)+' мм';
}
const splitTitles={horizontal:'Разделить по горизонтали',vertical:'Разделить по вертикали',rows:'Разделить обе двери по высоте'};
function applyFrontEdit(ui,{fields,sourceKeys,focus}){
 ui.fields=fields;
 if(sourceKeys)ui.sourceKeys=sourceKeys;
 selectFace(ui,focus);ui.changed(true);
}
function splitAction(ui,key,direction,anchor){
 if(ui.busy)return;
 try{
  if(ui.form.querySelector('[data-pending-widths]'))throw Error('Сначала примените введённые ширины фасадов.');
  applyFrontEdit(ui,splitSelectedFront(ui.fields,ui.previewBuilt,key,direction,ui.sourceKeys,anchor));
 }catch(e){ui.output.textContent=e.message;}
}
const editingFronts=ui=>ui.step===3&&ui.view==='fronts'&&!ui.busy;
function commitFrontAxis(ui,mm,options){
 if(!editingFronts(ui))return;
 if(ui.form.querySelector('[data-pending-widths]'))throw Error('Сначала примените введённые ширины фасадов.');
 ui.fields=adjustedFront(ui.fields,ui.previewBuilt,mm,options);
 ui.changed(true);
}
function frontAxisControls(ui,box,axis){
 const panel=el('div');panel.className='wardrobe-width-row';panel.dataset.frontHeight='';
 const leaves=ui.previewBuilt?.spec?.front?.division?ui.previewBuilt.doors:[];
 const linked=ui.fields.front.division.axisMm==null;
 const input=(title,current,sign)=>{
  const label=el('label',title),i=el('input');i.type='number';i.min=linked?(current%1||1):0.5;i.max='5000';i.step=linked?1:0.5;i.value=current;
  i.setAttribute('aria-label',title);
  const commit=()=>{
   if(i.valueAsNumber===current)return;
   try{
    if(!i.value||!i.reportValidity())throw Error('Укажите высоту с шагом '+(linked?'1':'0,5')+' мм.');
    commitFrontAxis(ui,axis+(i.valueAsNumber-current)*sign);
   }catch(error){i.value=current;ui.output.textContent=error.message;}
  };
  i.onchange=commit;i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();commit();}};
  label.append(i);panel.append(label);
 };
 input('Стык от низа корпуса, мм',axis,1);
 for(const [row,title,sign] of [['lower','Нижняя дверь, мм',1],['upper','Верхняя дверь, мм',-1]]){
  const group=leaves.filter(p=>p.key.startsWith('door-'+row+'-'));
  const leaf=group.find(p=>p.key===ui.selectedDoor)??group[0];
  if(leaf)input(title,leaf.height,sign);
 }
 box.append(panel);
}
// Draw a disposable outline in the same coordinate system as the real doors.
// Only commit the validated sizes on release, so cancelling leaves no changes.
function seamPreview(ui,joint,leaves){
 const root=joint.ownerSVGElement,scale=Number(joint.dataset.scale),s=ui.previewBuilt.spec;
 const targets=leaves.map(leaf=>{
  const node=root.querySelector('g[data-hinge][data-door-id="'+leaf.key+'"]');
  if(!node||node.hasAttribute('data-layer-hidden'))return null;
  const pivot=node.transform.baseVal.getItem(0).matrix;
  const left=pivot.e-(leaf.left+(leaf.side==='right'?leaf.width:0))*scale;
  const bottom=pivot.f+leaf.bottom*scale;
  const preview=document.createElementNS(root.namespaceURI,'g');
  preview.setAttribute('pointer-events','none');
  return {node,preview,leaf,left,bottom};
 }).filter(Boolean);
 return resize=>{
  for(const {node,preview,leaf,left,bottom} of targets){
   if(!resize){preview.remove();node.removeAttribute('visibility');continue;}
   const next=resize(leaf);
   if(next.height<=0||next.width<=0)continue;
   preview.innerHTML=doorLeaves(s,s.front.swing,left,bottom,scale,s.front.division?11:40,[next],{door:ui.selectedDoor,doors:ui.selectedDoors});
   node.setAttribute('visibility','hidden');
   if(!preview.parentNode)node.after(preview);
  }
 };
}
// X-ray is transient drawing state. It never enters the saved cabinet.
function showShelfXray(ui,on,slot){
 const svg=ui.drawing.querySelector('svg');
 if(!svg)return;
 const current=slot??svg.querySelector('.wardrobe-seam-pick[aria-pressed="true"]')?.dataset.doorShelfPick;
 svg.toggleAttribute('data-shelf-xray',on);
 for(const pick of svg.querySelectorAll('[data-door-shelf-pick]'))
  pick.toggleAttribute('data-snap-target',on&&pick.dataset.doorShelfPick===current);
 ui.form.querySelector('[data-shelf-xray-toggle]')?.setAttribute('aria-pressed',String(on));
}
function toggleShelfXray(ui){
 if(!editingFronts(ui))return;
 const host=ui.drawing;
 if(!host.querySelector('[data-door-shelf-pick]'))return;
 const open=!host.querySelector('svg[data-shelf-xray]');
 if(open&&ui.cabinetPreview&&!['both','drawing'].includes(ui.cabinetPreview.mode))ui.cabinetPreview.choose('drawing',true);
 showShelfXray(ui,open);
}
function wireFrontHeight(ui){
 const host=ui.drawing;
 let cancelDrag=null;
 // Some touch browsers ignore touch-action on an SVG group. Keep scrolling
 // available everywhere except a gesture that starts on this grip.
 host.addEventListener('touchstart',e=>{
  if(e.cancelable&&editingFronts(ui)&&e.target.closest?.('[data-front-height-seam]'))e.preventDefault();
 },{passive:false});
 (ui.dialog??host).addEventListener('keydown',e=>{
  if(e.key!=='Escape'||(!cancelDrag&&!host.querySelector('svg[data-shelf-xray]')))return;
  e.preventDefault();e.stopPropagation();
  if(cancelDrag)cancelDrag();
  showShelfXray(ui,false);
  host.querySelector('[data-front-height-seam]')?.focus({preventScroll:true});
 },true);
 host.addEventListener('click',e=>{
  if(e.target.closest?.('[data-front-height-seam]')){
   if(e.detail===0&&!e.pointerType)toggleShelfXray(ui);
  }else if(!e.target.closest?.('[data-door-shelf-pick]')&&host.querySelector('svg[data-shelf-xray]')){
   // The captured pointer's synthetic click is addressed to the host.
   if(e.target!==host)showShelfXray(ui,false);
  }
 },true);
 const action=e=>{
  const split=e.target.closest?.('[data-front-cut]');
  if(!split||!editingFronts(ui))return;
  e.preventDefault();e.stopPropagation();
  if(split.dataset.frontCut==='sizes'){
   if(ui.frontPages&&ui.frontPage!=='sizes')ui.go(3,'sizes');
   const detail=ui.form.querySelector('[data-sized-division]');
   if(detail){
    detail.open=true;detail.scrollIntoView({block:'nearest'});
    detail.querySelector('select')?.focus({preventScroll:true});
   }
   return;
  }
  splitAction(ui,split.dataset.frontKey,split.dataset.frontCut);
 };
 host.addEventListener('click',action);
 host.addEventListener('keydown',e=>{
  const joint=e.target.closest?.('[data-front-height-seam]');
  if(e.key==='Enter'||e.key===' '){
   if(joint){e.preventDefault();e.stopPropagation();toggleShelfXray(ui);}
   else action(e);
   return;
  }
  if(!joint||!editingFronts(ui)||!['ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();e.stopPropagation();
  const axis=Number(joint.dataset.frontHeightSeam)+(e.key==='ArrowUp'?1:-1)*(e.shiftKey?10:e.altKey?.5:1);
  try{commitFrontAxis(ui,axis,{free:e.altKey});}catch(err){ui.output.textContent=err.message;}
  host.querySelector('[data-front-height-seam]')?.focus({preventScroll:true});
 });
 host.addEventListener('pointerdown',e=>{
  const joint=e.target.closest?.('[data-front-height-seam]');
  if(!joint||!editingFronts(ui)||e.button!==0||!e.isPrimary||cancelDrag||!ui.previewBuilt)return;
  const inverse=joint.ownerSVGElement.getScreenCTM().inverse();
  const y=p=>new DOMPoint(p.clientX,p.clientY).matrixTransform(inverse).y;
  const start=y(e),scale=Number(joint.dataset.scale),axis=Number(joint.dataset.frontHeightSeam);
  const leaves=ui.previewBuilt.doors,a=leaves.find(p=>p.key.startsWith('door-lower-')),
        b=leaves.find(p=>p.key.startsWith('door-upper-')&&(!a||p.left<a.left+a.width&&a.left<p.left+p.width));
  const built=ui.previewBuilt,fields=ui.fields;
  const preview=seamPreview(ui,joint,leaves.filter(l=>/^door-(lower|upper)-/.test(l.key)));
  const linked=built.spec.front.division.axisMm==null;
  const hasShelves=!!host.querySelector('[data-door-shelf-pick]');
  const wasOpen=joint.ownerSVGElement.hasAttribute('data-shelf-xray');
  const tolerance=Math.min(50,9*Math.hypot(inverse.b,inverse.d)/scale);
  let moved=false,request,options,target;
  e.preventDefault();e.stopPropagation();host.setPointerCapture(e.pointerId);
  if(hasShelves&&!e.altKey)showShelfXray(ui,true);
  const move=p=>{
   if(p.pointerId!==e.pointerId)return;
   if(!moved&&Math.abs(p.clientY-e.clientY)<4)return;
   moved=true;
   request=axis+Math.round(2*(start-y(p))/scale)/2;
   options={drag:true,free:p.altKey,tolerance};
   try{target=frontTarget(fields,built.spec,request,options);}
   catch(err){request=null;preview();joint.removeAttribute('transform');ui.output.textContent=err.message;return;}
   const anchor=target.row?.matches[0],delta=target.axis-axis;
   if(hasShelves)showShelfXray(ui,!p.altKey,anchor?anchor.section+':'+anchor.shelf:'');
   // Let the grip follow the pointer between supports. Highlight the actual
   // destination throughout, then settle the joint exactly on release.
   const drawn=linked&&anchor&&target.distance>tolerance?Math.max(30,Math.min(built.spec.height-30,request))-axis:delta;
   preview(l=>l.key.startsWith('door-upper-')?{...l,bottom:l.bottom+drawn,height:l.height-drawn}:{...l,height:l.height+drawn});
   joint.setAttribute('transform','translate(0 '+(-drawn*scale)+')');
   ui.output.textContent=(target.row?'Полка '+(target.row.matches[0].shelf+1)+' · ':'Свободный стык · ')+(axis+delta)+' мм от низа корпуса'+
    (a?' · низ '+(a.height+delta)+' мм':'')+(b?' · верх '+(b.height-delta)+' мм':'')+
    (a&&b?' · зазор '+Number((b.bottom-a.bottom-a.height).toFixed(3))+' мм':'');
  };
  const end=p=>{
   if(p.pointerId!==e.pointerId)return;
   const apply=p.type==='pointerup'&&fields===ui.fields&&built===ui.previewBuilt&&host.contains(joint)&&editingFronts(ui);
   if(apply)move(p);
   host.removeEventListener('pointermove',move);host.removeEventListener('pointerup',end);
   host.removeEventListener('pointercancel',end);host.removeEventListener('lostpointercapture',end);
   window.removeEventListener('blur',cancelDrag);cancelDrag=null;
   if(host.hasPointerCapture(e.pointerId))host.releasePointerCapture(e.pointerId);
   preview();joint.removeAttribute('transform');
   if(hasShelves&&host.contains(joint))showShelfXray(ui,apply&&!moved&&!p.altKey&&!wasOpen);
   if(!moved||request==null)return;
   ui.output.textContent='';
   if(!apply||target.axis===axis&&linked===!!target.row)return;
   try{commitFrontAxis(ui,request,options);}catch(err){ui.output.textContent=err.message;}
  };
  cancelDrag=()=>end({pointerId:e.pointerId,type:'pointercancel'});
  window.addEventListener('blur',cancelDrag);
  host.addEventListener('pointermove',move);host.addEventListener('pointerup',end);
  host.addEventListener('pointercancel',end);host.addEventListener('lostpointercapture',end);
 });
}

// Only the two leaves at the chosen joint may change size.
export function shiftedFrontSeam(fields,built,key,delta){
 const bands=widthBands(fields.front),values={},leaves=built.doors;
 const band=bands.find(b=>b.keys.slice(0,-1).includes(key));
 if(!band)throw Error('Для этого ряда нет свободного стыка.');
 const right=band.keys[band.keys.indexOf(key)+1],draft=structuredClone(fields);
 const shifts=new Map([[key,delta],[right,-delta]]);
 // Width plans use nominal joints. Undo the final reveals once so dragging
 // with custom gaps doesn't count the same inset twice.
 const nominal=built.spec&&(built.spec.front?.reveals||built.spec.facadeGaps)?
  baseWardrobeDoors({...built.spec,front:{...built.spec.front,reveals:undefined},facadeGaps:undefined},built.drawerBanks):leaves;
 for(const {keys} of bands)for(const id of keys.slice(0,-1)){
  const leaf=nominal.find(l=>l.key===id);
  if(!leaf)throw Error('Проверьте выбранный ряд фасадов.');
  values[id]=leaf.width+(shifts.get(id)??0);
 }
 setFrontWidths(draft,'manual',values);
 const next=requireFit(buildCarcass(wardrobeSpec(draft),{idPrefix:'seam-check'}));
 for(const leaf of leaves){
  const changed=next.doors.find(d=>d.key===leaf.key);
  if(!changed||Math.abs(changed.width-leaf.width-(shifts.get(leaf.key)??0))>.001||
     Math.abs(changed.left-leaf.left-(leaf.key===right?delta:0))>.001)
   throw Error('При этих зазорах нельзя сдвинуть только выбранный стык. Проверьте ширины фасадов.');
 }
 return draft;
}
function wireFrontSeam(ui){
 const host=ui.drawing;
 function apply(key,delta){
  if(!delta||!editingFronts(ui))return;
  try{
   if(ui.form.querySelector('[data-pending-widths]'))throw Error('Сначала примените введённые ширины фасадов.');
   ui.fields=shiftedFrontSeam(ui.fields,ui.previewBuilt,key,delta);
   ui.changed(true);
  }catch(error){ui.output.textContent=error.message;}
 }
 host.addEventListener('keydown',e=>{
  const joint=e.target.closest?.('[data-front-seam]');
  if(!joint||!editingFronts(ui)||!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();e.stopPropagation();
  const key=joint.dataset.frontSeam;
  apply(key,(e.key==='ArrowRight'?1:-1)*(e.shiftKey?10:1));
  host.querySelector('[data-front-seam="'+key+'"]')?.focus({preventScroll:true});
 });
 host.addEventListener('pointerdown',e=>{
  const joint=e.target.closest?.('[data-front-seam]');
  if(!joint||!editingFronts(ui)||e.button!==0||!ui.previewBuilt)return;
  const {frontSeam:key,scale}=joint.dataset;
  const inverse=joint.ownerSVGElement.getScreenCTM().inverse();
  const x=p=>new DOMPoint(p.clientX,p.clientY).matrixTransform(inverse).x;
  const start=x(e),row=widthBands(ui.fields.front).find(b=>b.keys.includes(key));
  if(!row)return;
  const at=row.keys.indexOf(key);
  const [a,b]=row.keys.slice(at,at+2).map(k=>ui.previewBuilt.doors.find(d=>d.key===k));
  if(!a||!b)return;
  const step=widthPlan(ui.fields,row.keys,'equal').pivot===at+1?1:.5;
  const preview=seamPreview(ui,joint,[a,b]);
  let delta=0;
  e.preventDefault();e.stopPropagation();host.setPointerCapture(e.pointerId);
  const move=p=>{
   if(e.pointerId!==p.pointerId)return;
   delta=Math.round((x(p)-start)/Number(scale)/step)*step;
   preview(l=>l===a?{...l,width:l.width+delta}:{...l,left:l.left+delta,width:l.width-delta});
   joint.setAttribute('transform','translate('+(delta*Number(scale))+' 0)');
   ui.output.textContent='Ширина фасадов · '+(a.width+delta)+' и '+(b.width-delta)+' мм · зазор '+Number((b.left-a.left-a.width).toFixed(3))+' мм';
  };
  const end=p=>{
   if(e.pointerId!==p.pointerId)return;
   host.removeEventListener('pointermove',move);host.removeEventListener('pointerup',end);host.removeEventListener('pointercancel',end);
   host.removeEventListener('lostpointercapture',end);
   preview();joint.removeAttribute('transform');ui.output.textContent='';
   if(p.type==='pointerup'&&joint.isConnected)apply(key,delta);
  };
  host.addEventListener('pointermove',move);host.addEventListener('pointerup',end);host.addEventListener('pointercancel',end);
  host.addEventListener('lostpointercapture',end);
 });
}
// Dragging writes the same edge offsets used by the numeric controls and the native export.
export function wireHandleDrag(ui){
 const host=ui.drawing;
 if(!host)return;
 wireFrontSeam(ui);
 wireFrontHeight(ui);
 host.addEventListener('pointerdown',event=>{
  const hit=event.target.closest?.('[data-drag-handle]');if(!hit||ui.busy||event.shiftKey||event.button!==0)return;
  const key=hit.dataset.dragHandle,face=drawerFacadeKey(key),banks=ui.previewBuilt?.drawerBanks??[];
  const h=face?ui.fields.drawerBanks?.[face.slot]?.faces[face.index]?.handle:ui.fields.front?.handles?.[key];if(!h)return;
  const leaf=(face?drawerFacades(formSpec(ui),banks):wardrobeDoors(formSpec(ui),banks)).find(l=>l.key===key);if(!leaf)return;
  const base=(ui.fields.elevation??0)+footHeight(ui.fields)+leaf.bottom;
  const pos=handlePlacement(leaf,h,base),svg=hit.ownerSVGElement,scale=Number(hit.dataset.scale);
  const cut=h.install?.kind==='inner'&&isEdgePull(h)?{...h.install}:null;
  if(!pos&&!cut)return;
  const original=structuredClone(h),groups=ui.fields.handleGroups&&structuredClone(ui.fields.handleGroups);
  const inv=svg.getScreenCTM().inverse(),pt=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(inv);
  const start=pt(event);
  event.preventDefault();event.stopPropagation();host.setPointerCapture(event.pointerId);
  const move=e=>{
   if(e.pointerId!==event.pointerId)return;
   const p=pt(e);
   const draw=()=>{
    flagPullOverride(ui.fields,leaf);ui.invalidate();ui.draw();
    const text=handleMeasureText(ui.fields,leaf,h);
    if(text){
     ui.description.textContent=text;
     const note=ui.form.querySelector('[data-handle-measures]');if(note)note.textContent=text;
    }
   };
   if(cut){
    const delta=verticalEdge(h.edge)?start.y-p.y:p.x-start.x;
    const install={...cut,offset:Math.round((cut.offset+delta/scale)*2)/2};
    if(install.offset<1||validateEdgePull({...h,install},leaf.width,leaf.height,18,leaf.side))return;
    h.install=install;draw();return;
   }
   const x=pos.x+(p.x-start.x)/scale,y=pos.y-(p.y-start.y)/scale;
   const span=pos.vertical?leaf.height:leaf.width,along=pos.vertical?y:x,surface=isSurfacePull(pos.part);
   const center=Math.max(pos.part.length/2,Math.min(span-pos.part.length/2,along));
   if(h.from!=='center'||Math.abs(center-span/2)>.25){
    if(h.from==='center')h.from=center<span/2?'start':'end';
    const distance=h.from==='end'?span-center:center;
    h.offset=Math.round((distance-(surface?pos.part.pitch:pos.part.length)/2)*2)/2;
   }
   if(surface&&!(h.centerHeight&&Math.abs(y-leaf.height/2)<=.25)){
    if(h.centerHeight){delete h.centerHeight;h.edge=y<leaf.height/2?'bottom':'top';}
    const inset=h.edge==='left'?x:h.edge==='right'?leaf.width-x:h.edge==='top'?leaf.height-y:y;
    const margin=Math.max(6,pullHalfWidth(pos.part));
    h.inset=Math.max(margin,Math.min((pos.vertical?leaf.width:leaf.height)-margin,Math.round(inset*2)/2));
   }
   if(h.floorHeight!=null){
    const horizontalY=h.edge==='top'?leaf.height-h.inset:h.inset;
    h.floorHeight=base+(pos.vertical?center:horizontalY);
   }
   draw();
  };
  const done=e=>{
   if(e.pointerId!==event.pointerId)return;
   host.removeEventListener('pointermove',move);host.removeEventListener('pointerup',done);host.removeEventListener('pointercancel',done);
   if(e.type==='pointercancel'){
    for(const k of Object.keys(h))delete h[k];
    Object.assign(h,original);if(groups)ui.fields.handleGroups=groups;
   }else if(!ui.selectedDoors?.includes(key))selectFace(ui,key);
   else ui.selectedDoor=key;
   ui.suppressDiagramClick=true;ui.changed(true);setTimeout(()=>ui.suppressDiagramClick=false,0);
  };
  host.addEventListener('pointermove',move);host.addEventListener('pointerup',done);host.addEventListener('pointercancel',done);
 });
}


function insetDetails(panel,h,leaf){
 const product=doorHardware[h.article],photo=photosByArticle[h.article],edgeLength=verticalEdge(h.edge)?leaf.height:leaf.width;
 panel.append(el('small','Длина ручки '+edgeLength+' мм · фасад 18 мм · профиль занимает '+product.edgeRise+' мм от готового габарита.'));
 const install=el('details');install.className='wardrobe-handle-details';install.append(el('summary','Схема установки'));
 for(const [file,label] of [[photo.installation_file,'Посадка в фасад 18 мм'],[photo.section_file,'Чертёж профиля АКС']]){
  const fig=el('figure'),img=el('img');img.src='/account/planner/door-photos/'+file;img.alt=label+' · AKS '+h.article;img.loading='lazy';
  fig.append(img,el('figcaption',label));install.append(fig);
 }
 panel.append(install);
 const cut=gripCut(h);
 panel.append(el('p','Торцевой паз '+cut.grooveWidth.toLocaleString('ru-RU')+' × '+cut.grooveDepth.toLocaleString('ru-RU')+' мм · ось 9 мм. На новом фасаде под ручкой ПВХ 1 мм. Глубина паза указана от готового торца.'),el('small',h.grooveWidth!=null?'Сохранённая посадка этого фасада.':'Расчётная посадка. Перед серией проверьте на обрезке с этой ручкой.'));
}
