import pulls from './modus-pulls.json' with {type:'json'};
import {modusLabel} from './pull-catalogue.mjs';
import {pitches,installNote,installedProduct,carryInstall} from './modus-install.mjs';

// Keep this state inside the card. Only the card's explicit apply saves a setting.
export function fittingEditor(parent,initial={},onchange=()=>{},model){
 let active;
 let previous=initial?.article,value=initial?.install&&{...initial.install};
 const group=document.createElement('fieldset');
 group.className='mp-fitting';
 parent.append(group);
 function show(article){
  if(active)active.textContent=modusLabel(active.value);
  active=model?.value===article&&pulls[article]?model.selectedOptions[0]:null;
  if(previous!==article)value=carryInstall(previous,article,value)??(pulls[article]?.series==='TW 06'?{kind:'outer'}:undefined);
  previous=article;
  const p=pulls[article],rt=p?.series==='RT',rp=p?.series.startsWith('RP '),tw=p?.series==='TW 06';
  group.replaceChildren();
  group.hidden=!(rt||rp||tw);
  if(group.hidden)return;
  const legend=document.createElement('legend'),select=document.createElement('select'),line=document.createElement('div');
  legend.textContent='Установка · '+p.series;
  const note=document.createElement('small'),diagram=document.createElement('div');
  note.setAttribute('role','status');
  group.append(legend);
  function add(text,control,to=group){
   const label=document.createElement('label');
   control.setAttribute('aria-label',text);label.append(text,control);to.append(label);
  }
  add(rt?'Межосевое RT, мм':rp?'Длина RP':'Установка TW 06',select);
  const items=rt?pitches(p).map((x,i)=>[String(x),(i?'B':'A')+' · '+x+' мм']):
   rp?[['standard','Серийная · '+p.length+' мм'],['cut','Отрезок из хлыста 3100 мм']]:
   [['outer','На весь торец с заглушками'],['inner','В вырез с заглушками'],['standard','Без заглушек · прежняя посадка']];
  for(const [key,label] of items)select.add(new Option(label,key));
  select.value=rt?String(value?.pitch??p.pitch):value?.kind??'standard';
  group.append(line,diagram,note);
  function preview(){
   diagram.replaceChildren();
   try{
    const part=installedProduct(p,value);
    if(active)active.textContent=modusLabel(article,value??null);
    note.textContent=(rt||rp?'Цеховая проба · ':'')+(installNote(article,value)||
     (rt?'Шаг '+p.pitch+' мм · сквозное Ø5 мм под М4':rp?'Ø3 × 3 мм с тыла':'Вычет 28 мм · паз 3 × 10 мм'));
    const bar=document.createElement('div');
    bar.style.cssText='position:relative;margin:10px 6px;height:16px;background:#d6e4da;border:1px solid #47725d;border-radius:3px';
    const mark=(left,width,round)=>{
     const d=document.createElement('span');
     d.style.cssText='position:absolute;background:#174937;top:3px;height:8px;left:'+left+'%;width:'+width+(round?';border-radius:50%;transform:translateX(-50%)':'');
     bar.append(d);
    };
    if(tw){
     if(value?.kind==='inner'){
      // Presets have no associated board yet. Show the offset relative to the cut.
      const sketch=value.offset+value.length+50;
      mark(100*value.offset/sketch,100*value.length/sketch+'%',false);
      diagram.append(Object.assign(document.createElement('small'),{textContent:'Схема от начала торца · отступ '+value.offset+' мм · вырез '+value.length+' мм'}));
     }else mark(0,'100%',false);
    }else for(const x of part.fix)mark(100*x/part.length,'7px',true);
    diagram.append(bar);
   }catch(e){note.textContent=e.message;}
  }
  function inputs(){
   line.replaceChildren();
   const field=(k,title,min,max)=>{
    const el=Object.assign(document.createElement('input'),{type:'number',step:.5,min,max,value:value[k]});
    el.oninput=()=>{value[k]=el.valueAsNumber;preview();};
    el.onchange=()=>onchange(value);
    add(title,el,line);
   };
   if(value?.kind==='cut'){
    field('length','Длина отрезка, мм',60,3100);
    field('end','До крайних осей, мм',8,200);
    field('step','Максимальный шаг, мм',32,500);
   }
   if(value?.kind==='inner'){
    field('length','Длина выреза, мм',40,5000);
    field('offset','От левого или нижнего края, мм',1,5000);
   }
   preview();
  }
  select.onchange=()=>{
   value=rt?{kind:'pitch',pitch:Number(select.value)}:select.value==='cut'?{kind:'cut',length:p.length,end:22,step:250}:
    select.value==='inner'?{kind:'inner',length:200,offset:50}:select.value==='outer'?{kind:'outer'}:undefined;
   inputs();onchange(value);
  };
  inputs();
 }
 return {show,read(){
  installedProduct(pulls[previous],value);
  return value?{install:{...value}}:{};
 }};
}
