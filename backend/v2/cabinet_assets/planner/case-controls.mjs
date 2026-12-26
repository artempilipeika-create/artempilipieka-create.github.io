import {element as node,personalBar,productOf,useSettings,collectSettings} from './case-settings.mjs';
import {jointOptions,jointRows} from './carcass-joints.mjs';
import {endMethod,makeRows,paired,usesCam} from './case-fasteners.mjs';
import {gapControls,customGaps} from './facade-gaps.mjs';
import {jointPhotos} from './hardware-photos.mjs';

const choices=Object.entries(jointOptions).filter(([id])=>id!=='none');
const label=(box,text,ctrl)=>{
 const wrap=node('label',text);ctrl.setAttribute('aria-label',text);wrap.append(ctrl);box.append(wrap);return ctrl;
};
function dropdown(box,title,rows,key,change){
 const s=label(box,title,node('select'));
 for(const [v,t] of rows)s.add(new Option(t,v));s.value=key;
 s.onchange=()=>change(s.value);
 return s;
}
export function assemblyOptions(parent,initial={},options={}){
 const b=node('details');b.className='case-joints';b.append(node('summary',options.title??'Крепёж корпуса и видимые стойки'));
 const v={...(options.fit?{top:'confirmat',bottom:'confirmat'}:{}),...structuredClone(initial)};
 function update(){
  hint.replaceChildren();
  const scheme=key=>endMethod(vSpec(),v[key]??'confirmat',v.visibleLeft?'left':'right');
  const top=scheme('top'),depth=options.depth||500,rail=options.rails;
  try{
   const marks=rail?makeRows(top,80,20,null,true):jointRows(top,depth,false,false,!!options.dresser&&depth<276,v);
   const length=rail?80:depth;
   const preview=node('div');preview.className='case-plan';
   const cap=node('div');cap.className='case-cap';
   cap.dataset.top=v.topFit??'inset';cap.dataset.bottom=v.bottomFit??options.base??'inset';
   for(const side of ['left','right']){
    const upright=node('span');upright.className=side;
    upright.dataset.hidden=String(!!v[side==='left'?'visibleLeft':'visibleRight']);cap.append(upright);
   }
   for(const key of ['top','bottom'])cap.append(Object.assign(node('i'),{className:key}));
   const axis=node('div');axis.className='case-axes';
   for(const p of marks){
    const dot=node('i');dot.className=p.kind;dot.style.left=(50-p.z*100/length)+'%';axis.append(dot);
   }
   const sides=['left','right'].map(k=>jointOptions[endMethod(vSpec(),v.top??'confirmat',k)]);
   const desc=node('small','Слева — '+sides[0]+'. Справа — '+sides[1]+'.');
   const pos=node('small',(rail?'Царга 80 мм':'Пример крыши глубиной '+length+' мм')+' · оси от переднего края '+marks.map(r=>length/2-r.z).sort((a,b)=>a-b).join(' / ')+' мм');
   preview.append(cap,desc);hint.append(preview,axis,pos);
   if(paired(top))hint.append(node('small','Между осями крепежа и шканта 32 мм.'));
   if(top!=='none')hint.append(jointPhotos(top));
  }catch(error){hint.append(node('small',error.message));}
 }
 const vSpec=()=>({assembly:v});
 function changed(batch=false){
  update();
  options.change?.(structuredClone(v),batch);
 }
 if(options.fit){
  if(options.fit.bottom)dropdown(b,'Дно',[['inset','Между боковинами'],['overlay','Под боковинами']],v.bottomFit??options.base??'inset',x=>{v.bottomFit=x;changed();});
  if(options.fit.top)dropdown(b,'Крыша',[['inset','Между боковинами'],['overlay','Над боковинами']],v.topFit??'inset',x=>{v.topFit=x;changed();});
 }
 const all=dropdown(b,'Общий крепёж',[['','Раздельно по соединениям'],...choices],'',x=>{
  if(!x)return;
  v.top=v.bottom=v.fixed=v.dividerTop=v.dividerBottom=x;
  for(const s of b.querySelectorAll('select[data-end]'))s.value=x;
  changed(true);
 });
 function end(title,key,methods,standard){
  const c=dropdown(b,title,methods,v[key]??standard,x=>{if(x)v[key]=x;else delete v[key];all.value='';changed();});
  c.dataset.end=key;
 }
 const perEnd=options.fit?choices:Object.entries(jointOptions);
 end(options.rails?'Царги · крепление':options.desk?'Столешница · крепление':'Крыша · крепление','top',perEnd,'confirmat');
 if(!options.desk&&v.bottomFit!=='none')end('Дно · крепление','bottom',perEnd,'confirmat');
 end('Жёсткие полки','fixed',[['','По настройке полки'],...choices],'');
 if(!options.fit&&!options.desk)for(const [key,title] of [['dividerTop','Новые перегородки · верх'],['dividerBottom','Новые перегородки · низ']])
  end(title,key,choices,'confirmat');
 for(const [key,name] of [['visibleLeft','Видимая левая стойка'],['visibleRight','Видимая правая стойка']]){
  const check=label(b,name,node('input'));check.type='checkbox';check.checked=!!v[key];check.dataset.postVisibility=key;
  check.onchange=()=>{v[key]=check.checked;changed();};
 }
 b.append(node('small','Видимая стойка получает эксцентрики со шкантами. Съёмные полки сохраняют держатели.'));
 if(options.ceiling)b.append(node('small','При автоматической длине закладной отмеченные стойки поднимаются до потолка, если помещаются на листе.'));
 const extra=node('details');extra.append(node('summary','Оси крепежа по глубине'));b.append(extra);
 for(const [key,title,min,max] of [['front','От переднего края, мм',20,500],['rear','От заднего края, мм',20,500],['count','Точек на торец',2,6]]){
  const n=label(extra,title,node('input'));Object.assign(n,{type:'number',step:1,min,max,placeholder:'Авто',value:v[key]??''});
  n.onchange=()=>{if(!n.checkValidity()){n.reportValidity();return;}if(n.value==='')delete v[key];else v[key]=n.valueAsNumber;changed();};
 }
 extra.append(node('small','Пустое поле оставляет стандартный отступ. У коротких царг своя схема.'));
 const hint=node('div');hint.className='case-joint-note';b.append(hint);
 parent.append(b);update();return ()=>structuredClone(v);
}
export function productControls(ui){
 const f=ui.fields,product=productOf(ui);
 personalBar(ui.form,ui.app.bridge,product,part=>collectSettings(f,part),(part,data)=>{
  const candidate=useSettings(f,part,data);
  ui.fields=candidate;
  try{ui.spec();}
  catch(e){ui.fields=f;throw e;}
  for(const key of ['body','back']){
   const thick=key==='body'?candidate.thickness:candidate.backThickness??3;
   if(ui.materials[key]&&Number(ui.materials[key].thickness)!==thick){
    ui.serial[key]++;ui.materials[key]=null;ui.materialChanged[key]=true;
   }
  }
  ui.changed(true);
 });
 if(product==='wardrobe')gapControls(ui.form,'Зазоры фасадов',f.facadeGaps,g=>{f.facadeGaps=customGaps(g);ui.changed();});
 const defaultJoints=ui.isDesk?{top:'cam_dowel',bottom:'none'}:{top:'confirmat',bottom:'confirmat'};
 assemblyOptions(ui.form,{...f.assembly,...(f.joints??defaultJoints),topFit:f.topFit,bottomFit:f.bottomFit},{
  depth:f.depth,desk:ui.isDesk,dresser:ui.isDresser,ceiling:Boolean(f.surround?.cap),change:(value,batch)=>{
   const {top,bottom,topFit,bottomFit,...assembly}=value;
   f.assembly=assembly;
   f.joints={top,bottom:ui.isDesk?'none':bottom};
   if(batch){
    f.dividerJoints=Array.from({length:f.sections-1},()=>({...f.joints}));
    if(!f.dividerJoints.length)delete f.dividerJoints;
    f.drawerFixing=usesCam(top)?'cam_dowel':'confirmat';
   }
   for(const input of ui.form.querySelectorAll('[data-surround-visibility]')){
    input.checked=Boolean(assembly[input.dataset.surroundVisibility]);
   }
   ui.changed();
  }
 });
}
