import {element as node,productProfile} from './case-settings.mjs';
import {assemblyOptions} from './case-controls.mjs';
import {newDresser} from './dresser-layout.mjs';
import {newDesk} from './desk-layout.mjs';
import {newWardrobe} from './wardrobe-questionnaire.mjs';
import {edgingControls} from './edging.mjs';
import {projectBackMount} from './panel-machining.mjs';
import {gapControls} from './facade-gaps.mjs';
import {feetCatalogue} from './wardrobe-feet.mjs';
import {gripSelector} from './handle-groups.mjs';
import {hingeCatalogue,hingeName} from './wardrobe-hinge-layout.mjs';
import {hingePhotoCard} from './hardware-photos.mjs';
import {drawerSeriesPhoto} from './drawer-system-cards.mjs';

export function productBase(product){
 if(product==='desk')return {...newDesk(),joints:{top:'cam_dowel',bottom:'none'}};
 if(product==='dresser'||product==='bedside')return newDresser(product);
 return {...newWardrobe(),...(product==='coupe'?{coupeMS161:true}:{})};
}
export function group(parent,title){
 const box=node('details');box.append(node('summary',title));parent.append(box);return box;
}
function field(parent,title,ctrl){
 const l=node('label',title);ctrl.setAttribute('aria-label',title);l.append(ctrl);parent.append(l);return ctrl;
}
export function choose(parent,title,rows,selected){
 const s=field(parent,title,node('select'));
 for(const [k,text] of rows)s.add(new Option(text,k));
 s.value=selected??'';if(s.selectedIndex<0)s.selectedIndex=0;
 return s;
}
export function lengthField(parent,title,value,min,max,step=1){
 return field(parent,title,Object.assign(node('input'),{type:'number',min,max,step,value,required:true}));
}
function bodyFields(parent,f){
 const body=group(parent,'Корпус и задняя стенка');
 const thickness=choose(body,'Плита корпуса',[[16,'16 мм'],[18,'18 мм'],[25,'25 мм']],f.thickness);
 const top=f.dresser?null:choose(body,'Крыша',[['inset','Между боковинами'],['overlay','Над боковинами']],f.topFit);
 const bottom=choose(body,'Дно',[['inset','Между боковинами'],['overlay','Под боковинами'],...(!f.dresser&&!f.coupeMS161?[['none','Без дна']]:[])],f.bottomFit);
 const original=!f.back?'none':f.backThickness?'board':f.backMount?.kind==='rabbet'?'quarter':f.backMount?.layout??'overlay';
 const mount=choose(body,'Задняя стенка',[['overlay','Накладная ХДФ'],['sides','ХДФ в паз боковин'],['perimeter','ХДФ в паз по кругу'],
  ['quarter','ХДФ в четверть обеих боковин'],...(original==='board'?[['board','ЛДСП '+f.backThickness+' мм']]:[]),['none','Без задней стенки']],original);
 const offset=lengthField(body,'От задней кромки до паза, мм',f.backMount?.offset??projectBackMount('perimeter').offset??10,0,1195,.5);
 const drawing=node('canvas');drawing.width=316;drawing.height=100;drawing.setAttribute('role','img');body.append(drawing);
 function draw(){
  offset.disabled=offset.parentNode.hidden=!['sides','perimeter'].includes(mount.value);
  const c=drawing.getContext('2d');c.clearRect(0,0,316,100);
  const above=(top?.value??'overlay')==='overlay',under=bottom.value==='overlay';
  c.fillStyle='#b79869';
  for(const x of [18,116])c.fillRect(x,above?15:7,8,under?54:62);
  c.fillStyle='#214d3d';c.fillRect(above?18:26,7,above?106:90,8);
  if(bottom.value!=='none')c.fillRect(under?18:26,under?69:61,under?106:90,8);
  for(const x of [188,286])c.fillRect(x,13,8,64);
  c.fillStyle='#b79869';
  if(mount.value!=='none')c.fillRect(188,offset.disabled?mount.value==='overlay'?9:14:17+Math.min(50,offset.valueAsNumber||0),106,4);
  c.fillStyle='#274d3d';c.font='12px Arial';c.fillText('Корпус',45,94);c.fillText('Вид сверху',206,94);
  drawing.setAttribute('aria-label','Корпус и задняя стенка · '+mount.selectedOptions[0].text);
 }
 body.addEventListener('input',draw);draw();
 return result=>{
  result.thickness=Number(thickness.value);if(top)result.topFit=top.value;
  result.bottomFit=bottom.value;result.back=mount.value!=='none';
  if(mount.value!=='board')delete result.backThickness;
  if(mount.value!==original||!offset.disabled&&f.backMount?.offset!==offset.valueAsNumber){
   delete result.backMount;
   if(['quarter','sides','perimeter'].includes(mount.value))result.backMount=projectBackMount(mount.value,offset.valueAsNumber);
  }
 };
}
function supports(parent,f){
 const body=group(parent,'Опоры и отступы');
 const feet=choose(body,'Опора',[['','Без опор'],...feetCatalogue.map(v=>[v.article,v.name+' · '+v.height+' мм · '+v.article])],f.feet?.article);
 const front=lengthField(body,'От переднего края, мм',f.feet?.front??80,10,1200,.5);
 const rear=lengthField(body,'От заднего края, мм',f.feet?.rear??50,10,1200,.5);
 feet.onchange=()=>{front.disabled=rear.disabled=!feet.value;};feet.onchange();
 return ()=>feet.value?{...(feet.value===f.feet?.article?f.feet:{}),article:feet.value,front:front.valueAsNumber,rear:rear.valueAsNumber}:null;
}
function doorHardware(parent,f){
 const hinges=group(parent,'Петли для распашных фасадов');
 const hingeFields=Object.entries({overlay:'Накладные',half:'Полунакладные',inset:'Вкладные'}).map(([k,title])=>{
  const choices=Object.values(hingeCatalogue).filter(h=>h.kind===k&&!h.frame&&!h.special);
  const sel=choose(hinges,title,[['','По конструкции'],...choices.map(h=>[h.article,hingeName(h.article)+' · '+h.article])],f.savedHinges?.[k]);
  const preview=node('div');hinges.append(preview);
  sel.onchange=()=>{const image=hingePhotoCard(sel.value);preview.replaceChildren(...(image?[image]:[]));};sel.onchange();
  return [k,sel];
 });
 const groups=group(parent,'Ручки AKS и Modus');
 const handles=Object.entries({doors:'Основные двери',upper:'Антресоли',drawers:'Наружные шуфляды'}).map(([k,title])=>{
  const box=node('fieldset');box.append(node('legend',title));groups.append(box);
  const mode=choose(box,'Назначение · '+title,[['','По изделию'],['set','Выбрать для группы']],f.handleGroups?.[k]?'set':'');
  const area=node('div');box.append(area);
  const read=gripSelector(area,f.handleGroups?.[k],k==='drawers'?'top':k==='upper'?'bottom':'right');
  mode.onchange=()=>{area.hidden=!mode.value;};mode.onchange();
  return [k,mode,read];
 });
 return result=>{
  result.savedHinges=Object.fromEntries(hingeFields.filter(([,s])=>s.value).map(([k,s])=>[k,s.value]));
  result.handleGroups=Object.fromEntries(handles.filter(([,m])=>m.value).map(([k,,read])=>[k,read()]));
 };
}
const runnerOptions={
 external:[['legrabox-m','Blum LEGRABOX M'],['legrabox-c','Blum LEGRABOX C'],['legrabox-f','Blum LEGRABOX F'],
  ['slimbox','Slimbox'],['slimbox-push','Slimbox PUSH'],...[88,120,171,203].map(n=>['aq-'+n,'AQ LineBox '+n])],
 internal:[['legrabox-inner-m','Blum LEGRABOX M'],['legrabox-inner-c','Blum LEGRABOX C'],['slimbox-inner','Slimbox']]
};
import {shelfEditor,rearEditor} from './standards-editor.mjs';
import {mountFromRule} from './workshop-rules.mjs';
export function productChoices(parent,f,product,request){
 const body=f.desk?null:bodyFields(parent,f);
 const shelf=!f.desk?shelfEditor(parent,f.workRules?.shelf):null;
 const rear=!f.desk?rearEditor(parent,f.workRules?.rear,request,'wardrobe'):null;
 const fasten=assemblyOptions(parent,{...f.assembly,...f.joints,topFit:f.topFit,bottomFit:f.bottomFit},
  {desk:!!f.desk,dresser:!!f.dresser,depth:f.depth});
 const edge=edgingControls(parent,f.edging);
 const gaps=product==='wardrobe'?gapControls(parent,'Зазоры фасадов',f.facadeGaps):null;
 const doors=product==='wardrobe'?doorHardware(parent,f):null;
 const drawer=group(parent,'Шуфляды · направляющие и крепёж');
 const methods=choose(drawer,'Крепление шуфляд',[['confirmat','Конфирмат'],['cam_dowel','Эксцентрик со шкантом']],f.drawerFixing);
 const systems=(f.desk||f.dresser?['external']:f.coupeMS161?['internal']:['internal','external']).map(k=>{
  const sel=choose(drawer,k==='internal'?'Внутренние шуфляды':'Наружные шуфляды',[['','По конструкции'],...runnerOptions[k]],f.savedSystems?.[k]??f.deskDrawerSystem);
  const preview=node('img');preview.alt='';preview.loading='lazy';drawer.append(preview);
  sel.onchange=()=>{const url=drawerSeriesPhoto(sel.value);preview.hidden=!sel.value||!url;if(!preview.hidden)preview.src=url;};sel.onchange();
  return [k,sel];
 });
 const feet=f.desk?null:supports(parent,f);
 return ()=>{
  const result=structuredClone(f);
  body?.(result);result.edging=edge();
  const sr=shelf?.(),rr=rear?.();
  if(sr||rr)result.workRules={...(sr?{shelf:sr}:{}),...(rr?{rear:rr}:{})};else delete result.workRules;
  if(rr&&result.back&&result.backMount)result.backMount=mountFromRule(rr,result.backMount);
  const {top,bottom,topFit,bottomFit,...assembly}=fasten();
  result.joints={top,bottom:f.desk||result.bottomFit==='none'?'none':bottom};result.assembly=assembly;
  result.drawerFixing=methods.value;
  if(gaps)result.facadeGaps=gaps();
  if(feet)result.feet=feet();
  doors?.(result);
  result.savedSystems=Object.fromEntries(systems.filter(([,s])=>s.value).map(([k,s])=>[k,s.value]));
  if(f.desk)result.deskDrawerSystem=result.savedSystems.external;
  return productProfile(result);
 };
}
