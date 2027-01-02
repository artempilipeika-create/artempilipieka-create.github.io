import {checkHinge,fitIssue} from './hardware-fit.mjs';
import {articleChoices} from './article-picker.mjs';
import {chooseHinge,compatibleHinge} from './wardrobe-push-ui.mjs';
import {requires86,plateFits,applicationHinge,hingeCatalogue,blumPlates,hingeBrand,hingeKinds,closingNames,meetingGap,hingeProduct,settingFor,nominalSide,installedSide,onDivider,dividerAxes,middleDivider,mountKey,activeLeafKeys} from './wardrobe-hinge-layout.mjs';
import {rowFrontMode,rowInnerHinge} from './wardrobe-row-fronts.mjs';
import {hingePhotoCard} from './hardware-photos.mjs';
import {wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {miniHinge,plateBore,specialHinge} from './wardrobe-hinge-layout.mjs';
import {buildCarcass} from './carcass-model.mjs';

const el=(tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;return node;};
const button=(text,action)=>{const b=el('button',text);b.type='button';b.onclick=action;return b;};
export function plateControls(section,fit,choose){
 const current=fit.plate,options=el('div');options.className='wardrobe-prime-cards';
 section.append(el('strong','Ответная планка на стойке'));
 options.setAttribute('role','group');options.setAttribute('aria-label','Ответная планка Blum');
 for(const plate of blumPlates.filter(p=>plateFits(fit,p))){
  const name=(plate.endMount?'В торец лицевой стойки 50 × 18 мм':plate.shape==='cross'?'Крестообразная':'Прямая')+' H'+plate.height+' · '+plate.sku+' · '+plate.finish+' · '+plateBore(plate);
  const card=button('',()=>choose(plate.sku)),figure=el('figure'),img=el('img');
  card.dataset.plateArticle=plate.sku;card.setAttribute('aria-pressed',String(plate.sku===current.sku));
  figure.className='fitting-card';img.src=plate.photo;img.alt=name;img.loading='lazy';
  figure.append(img,el('figcaption',name));card.append(figure);options.append(card);
 }
 if(current.endMount)section.append(el('p','На стороне петель добавляется лицевая стойка 50 × 18 мм. Сверление в торец на расстоянии 9,5 мм от передней кромки, шаг 32 мм. Крепление рамы к корпусу согласуйте отдельно.'));
 section.append(options,el('small','Чашка входит в петлю. На каждую точку крепления устанавливаются одна петля и одна отдельная планка.'));
}
export function withHingeLock(front,key,index,mm){
 const current=settingFor(front,key),value={...current},locks=[...(current.lockedAxes??[])];
 while(locks.length<=index)locks.push(null);
 locks[index]=mm;
 while(locks.length&&locks.at(-1)==null)locks.pop();
 if(locks.length)value.lockedAxes=locks;else delete value.lockedAxes;
 return {...front,hinges:{...front.hinges,[key]:value}};
}
export function lockVisibleHinges(fields,axes,key){
 const own=axes.filter(h=>h.key===key);
 if(!own.length)throw Error('Для этой двери нет рассчитанных осей петель.');
 const draft=structuredClone(fields);
 for(const axis of own){
  if(!Number.isFinite(axis.fromBottom))throw Error('Проверьте положение оси.');
  draft.front=withHingeLock(draft.front,key,axis.index,Number(axis.fromBottom.toFixed(3)));
 }
 const built=buildCarcass(wardrobeSpec(draft),{idPrefix:'locked-hinges'});
 if(built.drawerIssues.length)throw Error(built.drawerIssues[0]);
 if(own.some(axis=>!built.hingeLocations.some(h=>h.key===key&&h.index===axis.index&&Math.abs(h.fromBottom-axis.fromBottom)<.001)))
  throw Error('Расстановка петель изменилась. Проверьте чертёж.');
 return draft;
}
function setHingeLock(ui,key,index,mm){
 const front=withHingeLock(ui.fields.front,key,index,mm);
 if(mm!=null)try{
  const built=buildCarcass(wardrobeSpec({...ui.fields,front}),{idPrefix:'hinge-fit'});
  if(built.drawerIssues.length)throw Error(built.drawerIssues[0]);
  const actual=built.hingeLocations.find(h=>h.key===key&&h.index===index);
  if(!actual||Math.abs(actual.fromBottom-mm)>.001)throw Error('Для этой петли положение задано производителем.');
 }catch(error){ui.output.textContent=error.message;return false;}
 ui.fields.front=front;ui.selectedDoor=key;ui.changed(true);return true;
}
export function wireHingeDrag(ui){
 const host=ui.drawing;
 host.addEventListener('pointerdown',event=>{
  const target=event.target.closest?.('[data-hinge-index]');
  if(!target||ui.busy||event.button!==0)return;
  const {hingeKey:key,hingeIndex,scale}=target.dataset,index=Number(hingeIndex);
  const axis=ui.previewBuilt?.hingeLocations.find(h=>h.key===key&&h.index===index);
  const matrix=target.ownerSVGElement?.getScreenCTM();if(!axis||!matrix)return;
  const inverse=matrix.inverse(),y=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(inverse).y;
  const start=y(event),height=axis.fromBottom+axis.fromTop;
  event.preventDefault();event.stopPropagation();host.setPointerCapture(event.pointerId);
  let newY=null;
  const move=e=>{
   if(e.pointerId!==event.pointerId)return;
   newY=Math.round((axis.fromBottom-(y(e)-start)/Number(scale))*2)/2;
   target.setAttribute('transform','translate(0 '+((axis.fromBottom-newY)*Number(scale))+')');
   ui.output.textContent='Петля '+(index+1)+' · снизу '+newY+' мм · сверху '+Number((height-newY).toFixed(3))+' мм';
  };
  const finish=e=>{
   if(e.pointerId!==event.pointerId)return;
   host.removeEventListener('pointermove',move);host.removeEventListener('pointerup',finish);host.removeEventListener('pointercancel',finish);
   target.removeAttribute('transform');
   ui.suppressDiagramClick=true;setTimeout(()=>ui.suppressDiagramClick=false,0);
   if(e.type==='pointercancel'){ui.output.textContent='';return;}
   if(newY!=null)setHingeLock(ui,key,index,newY);
   else setHingeLock(ui,key,index,axis.locked?null:Number(axis.fromBottom.toFixed(3)));
  };
  host.addEventListener('pointermove',move);host.addEventListener('pointerup',finish);host.addEventListener('pointercancel',finish);
 });
}
export function hingeControls(ui,box,s,leaf,clearHandle){
 const f=ui.fields.front,key=leaf.key,current=settingFor(f,key),product=hingeProduct(f,key);
 const section=el('fieldset');section.className='wardrobe-hinge-editor';section.append(el('legend','Петли выбранной двери'));box.append(section);
 function set(value){
  const assignments=f.hinges??={};
  assignments[key]=current.lockedAxes?{...value,lockedAxes:current.lockedAxes}:value;
  if(!rowFrontMode(f.swing)&&!Object.keys(assignments).some(k=>onDivider(f,k)))delete f.hingeDivider;
  ui.changed(true);
 }
 const axes=ui.previewBuilt?.hingeLocations?.filter(h=>h.key===key)??[];
 if(!product.factory&&!ui.fields.kitchenModel&&(axes.length||current.lockedAxes)){
  const panel=el('details');panel.append(el('summary','Положение и фиксация петель'));
  panel.open=!!current.lockedAxes;
  panel.append(el('small','Введите расстояние от нижнего или верхнего края. На чертеже секций ось можно перетащить, щелчок меняет фиксацию.'));
  for(const axis of axes){
   const label=el('label','Петля '+(axis.index+1)+' · сверху '+Number(axis.fromTop.toFixed(3))+' мм · снизу, мм');
   const input=el('input');input.type='number';input.step='any';input.min='1';input.max=String(leaf.height-1);
   input.value=String(Number(axis.fromBottom.toFixed(3)));
   input.onchange=()=>{if(!input.value||!input.reportValidity()||!setHingeLock(ui,key,axis.index,input.valueAsNumber))input.value=String(Number(axis.fromBottom.toFixed(3)));};
   input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();input.blur();}};
   label.append(input);
   const topLabel=el('label','Петля '+(axis.index+1)+' · от верха, мм'),top=el('input');
   Object.assign(top,{type:'number',step:'any',min:'1',max:String(leaf.height-1),value:Number(axis.fromTop.toFixed(3))});
   top.onchange=()=>{
    const mm=Number((leaf.height-top.valueAsNumber).toFixed(3));
    if(!top.value||!top.reportValidity()||!setHingeLock(ui,key,axis.index,mm))top.value=String(Number(axis.fromTop.toFixed(3)));
   };
   top.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();top.blur();}};
   topLabel.append(top);panel.append(label,topLabel,button(axis.locked?'🔒 Снять фиксацию':'🔓 Зафиксировать',()=>setHingeLock(ui,key,axis.index,axis.locked?null:input.valueAsNumber)));
  }
  if(axes.some(axis=>!axis.locked))panel.append(button('Зафиксировать все петли этой двери',()=>{
   try{ui.fields=lockVisibleHinges(ui.fields,axes,key);ui.selectedDoor=key;ui.changed(true);}
   catch(e){ui.output.textContent=e.message;}
  }));
  if(current.lockedAxes)panel.append(button('Снять фиксацию всех петель этой двери',()=>{
   const {lockedAxes,...next}=current;(f.hinges??={})[key]=next;ui.changed(true);
  }));
  section.append(panel);
 }
 const candidate=fit=>({article:fit.article,manual:true,...(current.lockedAxes?{lockedAxes:current.lockedAxes}:{}),...(current.push?{push:current.push}:{}),
   ...(current.recess!=null?{recess:current.recess}:{}),...(current.central?{central:true}:{}),
   ...(fit.brand==='Blum'&&current.plate&&plateFits(fit,{sku:current.plate,finish:fit.finish})?{plate:current.plate}:{})});
 const available=Object.values(hingeCatalogue).filter(p=>p.frame===product.frame&&p.kind===product.kind&&compatibleHinge(p,current.push)&&
  (p.article===current.article||!fitIssue(()=>checkHinge(ui,key,candidate(p)))));
 const brands=el('div');brands.className='wardrobe-subsections';brands.setAttribute('role','group');brands.setAttribute('aria-label','Производитель петель');
 for(const brand of new Set(['AKS','Blum',...available.map(hingeBrand)])){
  const selected=hingeBrand(product)===brand;
  if(!selected&&!available.some(p=>hingeBrand(p)===brand))continue;
  const b=button(brand==='Blum'?'Blum · премиум':brand,()=>{
   if(selected)return;
   const preferred=chooseHinge(product.kind,current.push,current.article,product.frame??'board',brand);
   const fit=available.includes(preferred)?preferred:available.find(p=>hingeBrand(p)===brand);
   if(!fit)return;
   const article=fit.article==='71B3550'?applicationHinge({...s,front:f},key):fit.article;
   if(!available.some(p=>p.article===article))return set(candidate(fit));
   set({article,...(current.push?{push:current.push}:{}),...(current.recess!=null?{recess:current.recess}:{}),...(current.central?{central:true}:{})});
  });
  b.dataset.hingeBrand=brand;b.disabled=Boolean(product.frame&&brand==='AKS');b.setAttribute('aria-pressed',String(selected));brands.append(b);
 }
 section.append(brands);
 const tabs=el('div');tabs.className='wardrobe-subsections';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Тип петли');
 for(const [kind,label] of Object.entries(hingeKinds)){
  if(f.coverage&&kind!==(f.coverage.supportDivider==null?'overlay':'half'))continue;
  if(rowFrontMode(f.swing)&&kind!=='inset'&&kind!==(rowInnerHinge(f,key)?'half':'overlay'))continue;
  const next=chooseHinge(kind,current.push,product.brand==='Blum'?current.article:({overlay:'112595',half:'112644',inset:'112650'})[kind]);
  const tab=button(label,()=>{
   if(next&&product.kind!==kind){set({article:next.article,...(current.push?{push:current.push}:{}),...(current.plate&&next.brand==='Blum'&&plateFits(next,{sku:current.plate,finish:next.finish})?{plate:current.plate}:{})});}
  });
  tab.dataset.hingeKind=kind;tab.setAttribute('aria-pressed',String(product.kind===kind));
  if(!next||kind==='half'&&s.sections<2)continue;
  tabs.append(tab);
 }
 section.append(tabs);
 if(product.kind==='inset'){
  const label=el('label','Утопление фасада, мм'),input=el('input');
  input.type='number';input.step='1';input.min='0';input.max=String(s.depth-60);input.required=true;input.value=current.recess??2;input.dataset.hingeRecess='';
  input.onchange=()=>{if(input.reportValidity())set({...current,recess:input.valueAsNumber});};label.append(input);section.append(label);
  if(s.sections>1&&!rowFrontMode(f.swing))ui.select(section,'Стойка для вкладной петли',[['side','Боковая стойка'],['center','Общая перегородка']],current.central?'center':'side',v=>{
   const value={...current};if(v==='center')value.central=true;else delete value.central;set(value);
  });
 }
 const row=rowFrontMode(f.swing),mounted=onDivider(f,key),side=row?installedSide(f,key):nominalSide(key);
 if(mounted&&s.sections>1&&!row&&!f.coverage){
  const axes=dividerAxes(s);ui.select(section,'Общая стойка',axes.map((x,i)=>[i,'Перегородка '+(i+1)+' · '+x+' мм от левого края']),middleDivider(s).index,v=>{f.hingeDivider=Number(v);ui.changed(true);});
 }
 section.append(el('small',product.kind==='inset'&&product.mini?'Со стороны петли зазор 3,5 мм, по остальным краям 1,5 мм.':product.kind==='inset'?'По 1,5 мм между фасадом и стойками, глубина от переднего торца до лица двери.':
  product.kind==='half'?'Петли на перегородке '+(row?Number(mountKey(s,key).slice(8))+1:middleDivider(s).index+1)+' · заход '+((s.thickness-meetingGap(f,key,s))/2-(product.relief??0))+' мм.':
  'Петли на '+(side==='left'?'левой':'правой')+' боковине · заход '+(s.thickness-(s.facadeGaps?.side??1.5)-(product.relief??0))+' мм.'));
 if(s.sections<2)section.append(el('small','Для полунакладной петли добавьте перегородку в разделе «Полки».'));
 if(product.mini){
  const label=el('label','Ширина стойки рамки, мм'),input=el('input');
  Object.assign(input,{type:'number',min:35,max:600,step:1,required:true,value:current.railWidth??''});
  input.onchange=()=>{if(input.reportValidity())set({...current,railWidth:input.valueAsNumber});};
  label.append(input);section.append(label,el('small','MINI 94° · Ø26 × 12,5 мм. На ширине 35 мм и более нужно сплошное основание.'));
 }
 if(product.brand==='Blum'&&product.kind==='overlay'&&!product.frame&&!current.push){
  const automatic=applicationHinge({...s,front:f},key);
  const pick=(title,choices,value,fn)=>{
   const wrap=el('label',title),select=el('select');select.setAttribute('aria-label',title);
   for(const [id,label] of choices)select.add(new Option(label,id));
   select.value=value;select.onchange=()=>fn(select.value);wrap.append(select);section.append(wrap);
  };
  const measure=(title,value,fn)=>{
   const wrap=el('label',title),input=el('input');input.type='number';input.min=1;input.step=1;input.value=value??'';
   input.onchange=()=>{if(input.reportValidity())fn(input.valueAsNumber);};input.required=true;
   wrap.append(input);section.append(wrap);
  };
  const special=current.special;
  pick('Применение петли',[
   ['auto','Авто · '+(automatic==='71B7550'?'155° · внутреннее выдвижение':'110° · распашной фасад')],
   ['manual','Выбрать петлю вручную'],['mini','Узкая рамка · MINI Ø26'],
   ['glass','Стекло без рамки · CRISTALLO или Ø26'],['mirror','Зеркало · CRISTALLO'],
   ['thin','Тонкий фасад · EXPANDO T'],['fold','Складные двери · 60°']
  ],special?.kind??(miniHinge(current.article)?'mini':current.manual||!['71B3550','71B7550'].includes(current.article)?'manual':'auto'),kind=>{
   if(kind==='auto')return set({article:automatic,...(automatic==='71B7550'?{automatic:true}:{})});
   if(kind==='manual')return set({article:current.article,manual:true});
   if(kind==='mini')return set({article:'71T0550',manual:true});
   const glass=['glass','mirror'].includes(kind);
   if(!s.kitchenModel)clearHandle(key);
   set({article:'71B3550',manual:true,special:{kind,material:glass?kind:kind==='thin'?'mdf':'chipboard',thickness:glass?6:kind==='thin'?12:18,main:'71B7550',
    ...(!s.kitchenModel?{production:true,...(kind==='fold'?{returnWidth:300}:{})}:{})}});
  });
  if(special){
   const sample=specialHinge(special),code=sample.article;
   const change=patch=>{
    const v={...special,...patch};
    if(v.production&&(v.kind==='thin'&&(v.material!=='mdf'||v.thickness!==12)||['glass','mirror'].includes(v.kind)&&v.thickness!==6))delete v.production;
    if(!v.production){delete v.glassArticle;delete v.glassPlate;delete v.reversePlate;}
    set({...current,special:v});
   };
   const fig=el('figure');fig.className='fitting-card';const image=el('img');
   image.src=sample.photo;image.alt=code;image.loading='lazy';
   fig.append(image,el('figcaption','Blum · '+code+' · '+(sample.finish==='ONS'?'чёрный оникс':'никель')+(special.production?'':' · эскиз')));section.append(fig);
   if(['glass','mirror'].includes(special.kind)&&special.production){
    const reversed=special.reversePlate;
    pick('Установка CRISTALLO',[
     ['base','Обычная · планка на стойке'],['175M4C20N','175M4C20N · 71B9750 · планка на фасаде'],
     ['175M4C20','175M4C20 · 71B9750 · планка на фасаде']
    ],reversed??'base',plate=>{
     const v={...special};delete v.glassArticle;delete v.glassPlate;delete v.reversePlate;
     if(plate!=='base')v.reversePlate=plate;
     set({...current,special:v});
    });
    if(reversed){
     const pr=blumPlates.find(p=>p.sku===reversed),card=el('figure');card.className='fitting-card';
     const photo=el('img');photo.src=pr.photo;photo.alt=reversed;
     card.append(photo,el('figcaption',pr.sku+' · наклеить на фасад, отступ '+(16.5+pr.edgeOffset)+' мм'));
     section.append(card,el('p','Чашка Ø35 × 13 в боковине. Ось '+String(24.5-pr.faceGap).replace('.',',')+' мм от передней кромки, два Ø2 × 10 мм. Стекло или зеркало 6 мм без сверления. Клей и обработку согласуйте со стекольщиком.'));
     return;
    }
   }
   if(special.kind==='glass'&&special.production){
    const glass=special.glassArticle??'71B4500C';
    pick('Петля для стекла 6 мм',[
     ['71B4500C','71B4500C · CRISTALLO · приклейка'],['75T4100','75T4100 · накладная · Ø26'],
     ['75T4200','75T4200 · полунакладная на перегородку · Ø26'],['75T4300','75T4300 · вкладная · Ø26']
    ],glass,id=>{
     const v={...special};delete v.glassArticle;delete v.glassPlate;
     if(id!=='71B4500C'){v.glassArticle=id;v.glassPlate=id==='75T4300'?'175H3100':special.glassPlate??'175H3100';}
     set({...current,special:v});
    });
    if(['75T4100','75T4200'].includes(glass))pick('Прямая планка',[['175H3100','175H3100 · H0'],['175H3130','175H3130 · H3']],
     special.glassPlate??'175H3100',glassPlate=>change({glassPlate}));
   }
   if(special.kind==='thin')pick('Петля EXPANDO T',[
    ['71B453T','71B453T · никель · BLUMOTION'],['71B453T-ONS','71B453T · оникс · BLUMOTION'],
    ['70T453T.TLMB','70T453T.TL · никель · без пружины']
   ],special.thinArticle??'71B453T',thinArticle=>change({thinArticle}));
   if(special.kind==='thin')pick('Материал тонкого фасада',[['mdf','МДФ'],['chipboard','ЛДСП'],['compact','Компакт-плита'],['other','Другой материал']],special.material,material=>change({material}));
   if(special.kind==='fold')pick('Основная петля',[['71B7550','155° · 71B7550'],['170','170° · 71T6550']],special.main??'71B7550',main=>change({main}));
   if(special.kind==='fold'&&special.production)measure('Ширина второй створки, мм',special.returnWidth,returnWidth=>change({returnWidth}));
   if(special.kind!=='fold'||!special.production)measure('Толщина фасада, мм',special.thickness,thickness=>change({thickness}));
   const detail={thin:'EXPANDO T · 8–14 мм. По образцу два отверстия Ø10 × 6 мм. Уточните прочность материала.',
    glass:'CRISTALLO · площадка под стекло 70T4568C V25SMNI. Без сверления стекла.',
    mirror:'CRISTALLO · площадка под зеркало 70T4568C 500SANI. Уточните покрытие зеркала.',
    fold:'Межфасадная петля 79T8500 и планка 173L6100. В 3D показан габарит первой двери, кинематика сгиба не проверена.'};
   if(special.production){
    if(special.kind==='fold')detail.fold='Две створки ЛДСП 18 мм под прямым углом. Одинарная основная дверь с выносом 50 мм за боковину для петли 79T8500. На второй створке шириной 160–600 мм планка 173L6100. Сгиб до 60°. Размеры задайте с учётом выноса.';
    else if(special.kind==='thin')detail.thin='МДФ 12 мм без ПВХ · EXPANDO T. Два Ø10 × 6 мм на петлю. В смете отдельно указаны площади окраски и длина торцов. Проверьте плотность МДФ.';
    else if(special.glassArticle)detail.glass='Закалённое стекло 6 мм. Полировка и сквозное Ø26 до закалки. Колпачок 84.4140, два винта 605.1100 на петлю. При смене типа крепления потребуется новое стекло.';
    else detail[special.kind]+=' Стекло или зеркало 6 мм, раскрой и полировка по периметру. Приклейка входит в сборку. Цены ориентировочные.';
    section.append(el('p',detail[special.kind]),el('small','Выгрузка с петлями Blum · '+code+' · планка '+(special.glassPlate??sample.plate)));
    return;
   }
   if(!s.kitchenModel)section.append(button('Применить производственную схему',()=>{
    clearHandle(key);
    const kind=special.kind;
    change({production:true,thickness:kind==='thin'?12:kind==='fold'?18:6,material:kind==='thin'?'mdf':kind==='fold'?'chipboard':kind,...(kind==='fold'?{returnWidth:300}:{})});
   }));
   if(s.kitchenModel){
    if(['glass','mirror'].includes(special.kind)&&special.thickness===6)
     detail[special.kind]+=' Смета учитывает площадь, раскрой и полировку по периметру. Приклейка входит в сборку. Цены ориентировочные.';
    if(special.kind==='thin'&&special.thickness===12&&special.material==='mdf')
     detail.thin+=' МДФ 12 мм без окраски. Для отделки плоскостей и торцов укажите цену в смете.';
    if(special.kind==='fold')detail.fold+=' В смете согласуйте комплект обеих створок с обработкой.';
   }
   section.append(el('p',detail[special.kind]),el('small','Эскиз для предварительной сметы. Выпуск заблокирован до проверки фасада и присадки.'));
   return;
  }
  if(miniHinge(current.article)){
   measure('Ширина стойки рамки, мм',current.railWidth,railWidth=>set({...current,railWidth}));
   section.append(el('small','MINI 94° · '+current.article+' · чашка Ø26 × 12,5 мм. Требуется сплошное основание в зоне крепления.'));
  }
  function accessory(label,prop){
   const wrap=el('label',label),input=el('input');input.type='checkbox';input.checked=Boolean(current[prop]);
   input.onchange=()=>{const v={...current,manual:true};delete v.automatic;if(input.checked)v[prop]=true;else delete v[prop];set(v);};
   wrap.className='hinge-option';wrap.prepend(input);section.append(wrap);
  }
  if(['71B3550','71B7550'].includes(current.article))accessory('Заглушка чашки на каждую петлю','cover');
  if(current.article==='71B7550')accessory('Ограничитель до 92° · 70T7553.09','limiter');
 }
 const options=el('div');options.className='wardrobe-prime-cards';options.setAttribute('role','group');options.setAttribute('aria-label','Модели петель');
 function pick(fit){
   if(fit.article!==current.article)set(candidate(fit));
 }
 articleChoices(section,available.map(fit=>{
  const value=candidate(fit);
  const next=hingeProduct({...f,hinges:{...f.hinges,[key]:value}},key);
  const describe=h=>[hingeBrand(h),h.article,h.angle?h.angle+'°':'',h.plate?.sku?'планка '+h.plate.sku:h.mountPlate||'',h.drillLabel].filter(Boolean).join(' · ');
  return [fit.article,hingeBrand(fit)+' · '+fit.series+' · '+fit.article+(fit.searchSku?' / '+fit.searchSku:'')+' · '+closingNames[fit.closing],()=>{
   if(current.article===fit.article||confirm('Заменить петлю и пересчитать присадку?\n'+describe(product)+' → '+describe(next)))pick(fit);
  },{brand:hingeBrand(fit),kind:'Петли'}];
 }));
 for(const fit of available.filter(p=>hingeBrand(p)===hingeBrand(product))){
  const card=button('',()=>pick(fit));
  card.dataset.hingeArticle=fit.article;
  card.setAttribute('aria-label',fit.series+' '+fit.article+' '+closingNames[fit.closing]+' '+(fit.fixing==='inserta'?'INSERTA':fit.fixing==='press'?'запрессовка':fit.fixing==='euro'?'еврошурупы':'саморезы'));
  card.setAttribute('aria-pressed',String(fit.article===current.article));card.append(hingePhotoCard(fit.article));options.append(card);
 }
 section.append(options);
 if(product.fridge)section.append(el('small','Только для фасада встроенного холодильника с планкой 194K6100E. Проверьте зазор по паспорту прибора.'));
 if(product.plate)plateControls(section,product,plate=>set({...current,plate,manual:true}));
 if(product.relief)section.append(el('small','Отступ со стороны петли увеличен на '+product.relief+' мм. Ширина фасада пересчитана.'));
 if(product.widePlate)section.append(el('small','Усиленное крепление планки · три самореза. Оси 20 / 42,5 / 52 мм.'));
 if(requires86(current.article,current.plate))section.append(el('small','На общей стойке добавлен ограничитель 70T3553 на каждую петлю. Открывание до 86°.'));
 const other=key.replace(/(left|right)$/,nominalSide(key)==='left'?'right':'left');
 if(activeLeafKeys(f).includes(other)&&(!rowFrontMode(f.swing)||product.kind===hingeProduct(f,other).kind)){
  const applyLabel=product.frame!==hingeProduct(f,other).frame?'Применить фасад и петли к парной двери':'Применить к парной двери';
  section.append(button(applyLabel,()=>{if(current.push)clearHandle(other);else if(product.frame&&f.handles?.[other]&&!['118124','118129'].includes(f.handles[other].article))delete f.handles[other];(f.hinges??={})[other]=structuredClone(current);set({...current});}));
 }
}
