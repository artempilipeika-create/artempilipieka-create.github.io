import catalogue from './wardrobe-light-kit.json' with {type:'json'};
import {lightPlacement} from './wardrobe-lira-native.mjs';
import {rodLightRuns} from './wardrobe-lighting.mjs';
import {wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {buildCarcass} from './carcass-model.mjs';

const boreBoard=({item:i})=>['horizontal','side'].includes(i.blank_axis)&&
 i.blank_thickness_mm>=10&&!i.blank_front_material&&(!i.blank_shelf||i.blank_shelf.startsWith('board/'));
const round=n=>Math.round(n*100)/100;
// Slab clipping in the same unrotated cabinet coordinates as the circuit.
// A route that only grazes a face must never prompt a through hole.
export function wirePassages(path,parts){
 const result=[],eps=.001;
 for(let j=0;j+1<path.length;j++){
  const a=path[j],d=path[j+1].map((x,i)=>x-a[i]),length=Math.hypot(...d);
  if(!(length>eps))continue;
  for(const part of parts){
   const it=part.item,side=it.blank_axis==='side',back=it.blank_axis==='back';
   if(!side&&!back&&it.blank_axis!=='horizontal')continue;
   const axis=side?0:back?2:1;
   const lo=[it.x-it.width/2,it.elevation_mm??0,it.z-it.depth/2],size=[it.width,it.height,it.depth];
   if(!lo.every(Number.isFinite)||!size.every(v=>Number.isFinite(v)&&v>0))continue;
   let start=0,end=1;
   for(let i=0;i<3;i++){
    const min=lo[i]-a[i],max=min+size[i];
    if(Math.abs(d[i])<eps){
     if(min>eps||max< -eps||i!==axis&&(min>=-eps||max<=eps)){end=-1;break;}
     continue;
    }
    start=Math.max(start,Math.min(min/d[i],max/d[i]));
    end=Math.min(end,Math.max(min/d[i],max/d[i]));
   }
   if((end-start)*length<=eps)continue;
   const point=t=>a.map((v,i)=>v+d[i]*t);
   const local=p=>[back?lo[1]+size[1]-p[1]:p[2]-lo[2],side?p[1]-lo[1]:p[0]-lo[0]];
   const from=local(point(start)),to=local(point(end));
   const world=point((start+end)/2),[x,y]=local(world);
   const cross=Math.abs(d[axis]*(end-start));
   const full=cross>=size[axis]-eps,along=Math.hypot(to[0]-from[0],to[1]-from[1]);
   const clear=(it.blank_cutouts??[]).some(c=>{
    const left=c.fromX?it.blank_width_mm-c.x-c.w:c.x,bottom=c.fromY?it.blank_length_mm-c.y-c.h:c.y;
    return [from,to].every(([u,v])=>c.kind==='circle'?
     Math.hypot(u-left-c.w/2,v-bottom-c.h/2)<c.w/2:
     ['rect','notch','corner'].includes(c.kind)&&u>left&&u<left+c.w&&v>bottom&&v<bottom+c.h);
   });
   if(clear)continue;
   const kind=full?(along<eps?'hole':'oblique'):cross<eps?'groove':'check';
   result.push({part,kind,segment:j,x:round(x),y:round(y),world:world.map(round),from:from.map(round),to:to.map(round),
    bore:kind==='hole'&&boreBoard(part)});
  }
 }
 return result;
}

// Local blank X is depth from the rear. Y is length from the lower / left end.
// The diameter comes from the operator, never from a guessed drill rule.
export function wireBore(fields,part,centerX,centerY,diameter){
 const it=part.item,r=diameter/2;
 if(![centerX,centerY,diameter].every(Number.isFinite)||r<=0||centerX<=r||centerY<=r||
    centerX+r>=it.blank_width_mm||centerY+r>=it.blank_length_mm)
   throw Error('Укажите диаметр и координаты центра внутри плиты.');
 const x=centerX-r,y=centerY-r;
 for(const cut of it.blank_machining??[]){
   if(!['groove','rabbet'].includes(cut.kind))continue;
   const across=cut.edge.startsWith('x'),w=across?it.blank_width_mm:it.blank_length_mm;
   const edge=cut.edge.endsWith('0')?cut.offset??0:w-(cut.offset??0)-cut.width;
   const a=across?centerX:centerY,b=across?centerY:centerX;
   if(a+r>=edge&&a-r<=edge+cut.width&&b+r>=(cut.start??0)&&b-r<=(across?it.blank_length_mm:it.blank_width_mm)-(cut.end??0))
     throw Error('Отверстие попадает в паз или четверть. Сместите центр.');
 }
 const next=structuredClone(fields);
 const cuts=((next.cutouts??={})[part.key]??=[]);
 if(cuts.length>=16)throw Error('На детали уже 16 вырезов.');
 cuts.push({kind:'circle',x,y,w:diameter,h:diameter,fromX:false,fromY:false});
 const checked=buildCarcass(wardrobeSpec(next),{idPrefix:'light-bore'});
 const actual=checked.parts.find(p=>p.key===part.key)?.item.blank_cutouts??[];
 if(!actual.some(c=>c.kind==='circle'&&c.x===x&&c.y===y&&c.w===diameter&&!c.fromX&&!c.fromY))
  throw Error('Для этой детали не удалось построить сквозное отверстие. Проверьте обработку детали.');
 const side=it.blank_axis==='side';
 return {next,point:[it.x+(side?0:centerY-it.blank_length_mm/2),it.elevation_mm+(side?centerY:it.height/2),it.z+centerX-it.blank_width_mm/2]};
}

const controls = {touch:'Сенсорная кнопка',wave:'Взмах руки',motion:'Датчик движения',door:'Открытие двери',external:'Внешнее управление заказчика'};
const places={roof:'На крыше',upper:'В антресоли',back:'За шкафом',niche:'В нише',external:'Вне шкафа'};
function circuitPanel(ui,out,quote){
 const panel=el('details'),kit=ui.fields.lightKit,lines=ui.wireLines;
 panel.open=!!ui.wireOpen;panel.ontoggle=()=>{if(panel.isConnected)ui.wireOpen=panel.open;};
 panel.append(el('summary','Группы и провода'));out.append(panel);
 const refresh=()=>{ui.wireOpen=true;ui.kitOpen=true;ui.changed(true);};
 const options=Array.from({length:8},(_,i)=>['g'+(i+1),'Группа '+(i+1)]);
 lines.forEach(({row,part},i)=>{
  if(!row)return;
  ui.select(panel,(i+1)+'. '+part.label,[['','Авто'],...options],row.circuit??'',v=>{
   if(v){
    const config=(ui.fields.lightKit??={});
    (config.circuits??={})[v]??={control:config.control??'touch'};
    row.circuit=v;
   }else delete row.circuit;
   refresh();
  });
 });
 const sheet=el('article');
 sheet.append(el('h2','Подсветка мебели · 12 В'),el('p','Эскиз соединений, не проект сетевой проводки. Длина по точкам без запаса. Проверить проходы и врезки по месту.'));
 const format=p=>p?p.map(num).join(' / '):'не задано';
 const button=(box,title,fn)=>{const b=el('button',title);b.type='button';b.onclick=fn;box.append(b);};
 const axes='Координаты X / Y / Z в мм в системе модели шкафа. Y — высота.';
 sheet.append(el('p',axes));
 const parts=(ui.previewBuilt?.parts??[]).map(p=>p.item).filter(i=>Number.isFinite(i.x)&&i.width>0&&i.height>0);
 const left=Math.min(...parts.map(i=>i.x-i.width/2)),right=Math.max(...parts.map(i=>i.x+i.width/2));
 const top=Math.max(...parts.map(i=>(i.elevation_mm??0)+i.height));
 function diagram(box){
  if(!parts.length||!(top>0))return;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox',[left-60,-60,right-left+120,top+120].join(' '));
  svg.setAttribute('width','100%');svg.setAttribute('height','300');
  const draw=(name,attrs)=>{
   const node=document.createElementNS(svg.namespaceURI,name);
   for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
   svg.append(node);
  };
  draw('rect',{x:left-60,y:-60,width:right-left+120,height:top+120,fill:'#fff'});
  for(const i of parts)draw('rect',{x:i.x-i.width/2,y:top-(i.elevation_mm??0)-i.height,width:i.width,height:i.height,stroke:'#8797a0','stroke-width':4,fill:'none'});
  box.append(svg);
  return svg;
 }
 let sketch;
 function bore(box,label,initial,store,suggestion){
  const choices=(ui.previewBuilt?.parts??[]).filter(p=>boreBoard(p)&&(!suggestion||p.key===initial));
  if(!choices.length)return;
  const group=el('details');group.append(el('summary',label));box.append(group);
  let part=choices.find(p=>p.key===initial)??choices[0];
  const caption=el('small'),diagram=document.createElementNS('http://www.w3.org/2000/svg','svg');
  diagram.setAttribute('width','100%');diagram.setAttribute('height','170');diagram.style.cursor='crosshair';
  function draw(){
   const w=part.item.blank_width_mm,h=part.item.blank_length_mm;
   caption.textContent='Вид на пласть · '+w+' × '+h+' мм. Слева задний торец. Выберите центр щелчком.';
   diagram.setAttribute('viewBox','0 0 '+w+' '+h);
   const cx=inputs[0].valueAsNumber,cy=inputs[1].valueAsNumber;
   diagram.innerHTML='<rect width="'+w+'" height="'+h+'" fill="#e1d7bc" stroke="#675f47" stroke-width="3"/>'+
     (Number.isFinite(cx)&&Number.isFinite(cy)?'<circle cx="'+cx+'" cy="'+(h-cy)+'" r="'+(inputs[2].valueAsNumber/2||9)+'" stroke="#155f60" stroke-width="4" fill="white"/>':'');
  }
  ui.select(group,'Деталь для отверстия',choices.map(p=>[p.key,p.label]),part.key,key=>{
   part=choices.find(p=>p.key===key);inputs[0].value='';inputs[1].value='';draw();
  });
  group.append(caption,diagram);
  const inputs=['От заднего торца, мм','От нижнего или левого торца, мм','Диаметр по модели, мм'].map(name=>{
   const wrap=el('label',name),input=el('input');Object.assign(input,{type:'number',step:'any',min:0,max:3000});
   input.oninput=draw;wrap.append(input);group.append(wrap);return input;
  });
  if(suggestion){inputs[0].value=suggestion.x;inputs[1].value=suggestion.y;}
  diagram.onclick=e=>{
   const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(diagram.getScreenCTM().inverse());
   inputs[0].value=Math.round(p.x);inputs[1].value=Math.round(part.item.blank_length_mm-p.y);draw();
  };
  const message=el('p');message.setAttribute('role','status');
  group.append(el('small','Сквозное отверстие сохранится как отдельный вырез. При переносе точки отредактируйте его в обработке детали.'),message);
  button(group,'Создать отверстие и привязать точку',()=>{
   try{
    const {next,point}=wireBore(ui.fields,part,...inputs.map(x=>x.valueAsNumber));
    store(next,point);ui.fields=next;refresh();
   }catch(error){message.textContent=error.message;}
  });draw();
 }
 function point(box,label,p,save){
  const field=el('fieldset');field.append(el('legend',label));box.append(field);
  const inputs=['X','Y','Z'].map((name,i)=>{
   const wrap=el('label',name),input=el('input');input.type='number';input.min='-10000';input.max='10000';input.step='any';input.required=false;
   input.value=p?.[i]??'';wrap.append(input);field.append(wrap);return input;
  });
  if(sketch)button(field,'Указать X и Y на виде спереди',()=>{
   sketch.onclick=e=>{
    const loc=new DOMPoint(e.clientX,e.clientY).matrixTransform(sketch.getScreenCTM().inverse());
    inputs[0].value=Math.round(loc.x);inputs[1].value=Math.round(top-loc.y);
    sketch.onclick=null;inputs[2].focus();
   };
   sketch.scrollIntoView({block:'center'});
  });
  button(field,'Задать точку',()=>{
   if(inputs.some(a=>!a.reportValidity()||!Number.isFinite(a.valueAsNumber))){field.append(el('small','Заполните все три координаты.'));return;}
   save(inputs.map(a=>a.valueAsNumber));refresh();
  });
  if(p)button(field,'Убрать точку',()=>{save(null);refresh();});
 }
 let active=false;
 for(const [id,title] of options){
  const cfg=kit?.circuits?.[id];
  if(!cfg||!lines.some(l=>l.row?.circuit===id))continue;
  active=true;
  const box=el('fieldset');box.append(el('legend',title));panel.append(box);
  const choose=(label,choices,k)=>ui.select(box,label,choices,cfg[k]??'',v=>{if(v)cfg[k]=v;else delete cfg[k];refresh();});
  choose('Управление · '+title,Object.entries(controls),'control');
  choose('Размещение блока',[['','Не задано'],...Object.entries(places)],'place');
  choose('Блок питания',[['','Авто'],...catalogue.supplies.map(s=>[s.article,s.watts+' Вт · '+s.article])],'supply');
  box.append(el('p',axes));
  sketch=diagram(box);
  box.append(el('small','Выберите точку кнопкой ниже, щёлкните на виде спереди, введите глубину Z и нажмите «Задать точку».'));
  function mark(p,color){
   if(!p||!sketch)return;
   const dot=document.createElementNS(sketch.namespaceURI,'circle');
   dot.setAttribute('cx',p[0]);dot.setAttribute('cy',top-p[1]);dot.setAttribute('r',22);dot.setAttribute('fill',color);sketch.append(dot);
  }
  mark(cfg.power,'#005799');if(cfg.control!=='external')mark(cfg.sensor,'#9b37a0');
  for(const [k,name] of [['power','Блок питания'],['sensor','Датчик или кнопка']]){
   if(k==='sensor'&&cfg.control==='external')continue;
   point(box,name,cfg[k],p=>{if(p)cfg[k]=p;else delete cfg[k];});
   if(k==='sensor')bore(box,'Отверстие под датчик или кнопку','left',(next,p)=>{next.lightKit.circuits[id].sensor=p;});
  }
  sheet.append(el('h3',title+' · '+controls[cfg.control]),el('p','БП · '+(places[cfg.place]??'без размещения')+' · '+format(cfg.power)+(cfg.control==='external'?'':' · датчик '+format(cfg.sensor))));
  for(const g of quote.groups.filter(g=>g.circuit===id)){
   sheet.append(el('p','БП '+g.supply+' · '+g.rated+' Вт → '+(g.control??'внешнее управление')+(g.lines.length>1?' → 78715':'')+' → линии '+g.lines.map(i=>i+1).join(', ')));
  }
  lines.forEach(({row,part,cut},i)=>{
   if(row?.circuit!==id)return;
   if(!cut){
    const text='Линия '+(i+1)+' · '+part.label+'. Выход кабеля и трассу уточнить по комплекту штанги.';
    box.append(el('small',text));sheet.append(el('p',text));return;
   }
   const item=part.item,m=lightPlacement(item,cut),span=row.exitEnd?m.span:0;
   const start=[item.x+m.x+(m.vertical?0:span),(item.elevation_mm??0)+m.y+(m.vertical?span:0),item.z+m.z];
   ui.select(box,'Выход · линия '+(i+1),[['start',m.vertical?'Снизу':'Начало паза'],['end',m.vertical?'Сверху':'Конец паза']],row.exitEnd?'end':'start',v=>{row.exitEnd=v==='end';refresh();});
   const path=[start,...row.route??[]];
   if(cfg.power)path.push(cfg.power);
   if(sketch){
    const wire=document.createElementNS(sketch.namespaceURI,'polyline');
    wire.setAttribute('points',path.map(p=>[p[0],top-p[1]].join(',')).join(' '));
    wire.setAttribute('fill','none');wire.setAttribute('stroke','#c76a00');wire.setAttribute('stroke-width',9);sketch.append(wire);
    mark(start,'#c76a00');
   }
   const distance=path.slice(1).reduce((total,p,j)=>total+Math.hypot(...p.map((a,k)=>a-path[j][k])),0);
   const text=(i+1)+'. '+part.label+' · '+path.map(format).join(' → ')+' · '+(cfg.power&&Number.isFinite(distance)?num(Math.ceil(distance))+' мм':'задайте точку блока');
   box.append(el('p',text));sheet.append(el('p',text));
   const hits=wirePassages(path,ui.previewBuilt?.parts??[]);
   if(hits.length){
    const report=el('details');report.dataset.wirePassages='';
    report.append(el('summary','Проверить проходы провода · '+hits.length),
     el('small','По оси провода, без припуска и диаметра. Отверстия и пазы требуют проверки перед изготовлением.'));
    box.append(report);
    for(const hit of hits){
     const advice=hit.kind==='hole'?'Проверьте сквозное отверстие':hit.kind==='oblique'?'Косой проход. Добавьте поворот под прямым углом':
      hit.kind==='groove'?'Проверьте паз по пласти от '+format(hit.from)+' до '+format(hit.to)+' мм':'Точка внутри детали. Проверьте выход и вырез';
     const note='Участок '+(hit.segment+1)+' · '+hit.part.label+' · '+advice+' · XYZ '+format(hit.world)+' мм';
     report.append(el('p',note));sheet.append(el('p','Проверка · '+note));mark(hit.world,'#bc3127');
     if(hit.bore&&(row.route?.length??0)<24)bore(report,'Указать диаметр · '+hit.part.label,hit.part.key,(next,p)=>{
      const target=next.lighting[part.key][ui.fields.lighting[part.key].indexOf(row)];
      (target.route??=[]).splice(hit.segment,0,p);
     },hit);
    }
   }
   (row.route??[]).forEach((p,j)=>point(box,'Поворот '+(j+1),p,v=>{if(v)row.route[j]=v;else row.route.splice(j,1);}));
   if((row.route?.length??0)<24)point(box,'Добавить поворот',null,v=>(row.route??=[]).push(v));
   if((row.route?.length??0)<24)bore(box,'Проход провода · линия '+(i+1),part.key,(next,p)=>{
    const target=next.lighting[part.key][ui.fields.lighting[part.key].indexOf(row)];
    (target.route??=[]).unshift(p);
   });
  });
  if(sketch)sheet.append(sketch.cloneNode(true),el('p','Синий — блок питания, фиолетовый — датчик, оранжевый — выход и маршрут провода, красный — проверить проход.'));
 }
 if(active)button(panel,'Скачать лист подсветки для печати',()=>{
  const link=el('a');link.download='lighting.html';link.href=URL.createObjectURL(new Blob(['<!doctype html><meta charset="utf-8"><title>Подсветка</title>',sheet.outerHTML],{type:'text/html'}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
 });
}
const num = value => value.toLocaleString('ru-RU',{maximumFractionDigits:2});
const money = value => value.toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2});
function el(tag,text){
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  return node;
}

export function lightKitControls(ui){
  const rodRuns=rodLightRuns(ui.previewBuilt);
  if(!rodRuns.length&&!Object.values(ui.fields.lighting??{}).some(list=>list.length))return;
  const section=el('details');section.className='wardrobe-kit';
  section.open=Boolean(ui.kitOpen);
  section.ontoggle=()=>{if(section.isConnected)ui.kitOpen=section.open;};
  section.append(el('summary','Комплект и смета подсветки'));
  const selected=ui.fields.lightKit?.control??'touch';
  ui.select(section,'Управление подсветкой',Object.entries(controls),selected,value=>{
    ui.kitOpen=section.open;(ui.fields.lightKit??={}).control=value;ui.changed(true);
  });
  for(const [system,series,field] of [['lira-17.5x6.5','LIRA-1707','holders'],['lira-1708','LIRA-1708','holders1708']]){
    if(!rodRuns.some(r=>r.system===system)&&!Object.values(ui.fields.lighting??{}).some(rows=>rows.some(row=>row.system===system)))continue;
    const holderLabel=el('label','Держатели '+series+', шт.'),count=el('input');count.type='number';count.step='1';
    count.min='0';count.max='32000';count.placeholder='Авто · 4 шт. на 2 м';count.value=ui.fields.lightKit?.[field]??'';
    count.setAttribute('aria-label','Количество держателей '+series);
    count.onchange=()=>{
      if(!count.reportValidity())return;
      const settings=ui.fields.lightKit??={};
      if(count.value==='')delete settings[field];else settings[field]=count.valueAsNumber;
      ui.changed();
    };holderLabel.append(count);section.append(holderLabel);
  }
  const article=catalogue.controls[selected];
  if(article){
    const product=catalogue.products[article],figure=el('figure'),img=el('img');
    img.src='/account/planner/light-kit-photos/'+article+'.webp';img.alt=controls[selected];img.width=94;img.height=66;
    figure.append(img,el('figcaption',product.name+' · арт. '+article+'. Установка на месте.'));section.append(figure);
  }
  const quote=el('div');quote.dataset.lightKitQuote='';quote.setAttribute('aria-live','polite');section.append(quote);
  ui.form.append(section);
}

function showQuote(ui,box,quote){
  const pricingWasOpen=box.querySelector('.light-kit-prices')?.open??false;
  const cutsWereOpen=box.querySelector('.light-kit-cuts')?.open??false;
  const output=document.createDocumentFragment();
  output.append(el('strong',(quote.complete?'Итого подсветка':'По известным ценам')+' · '+money(quote.subtotal)+' BYN'));
  for(const [i,group] of quote.groups.entries()){
    const label=group.circuit?'Группа '+group.circuit.slice(1)+' · '+controls[group.mode]+' · ':quote.groups.length>1?'Группа '+(i+1)+' · ':'';
    output.append(el('p',label+group.lines.length+' лин. · '+num(group.watts)+' Вт · блок '+group.rated+' Вт / 12 В'));
  }
  const prices=el('details');prices.className='light-kit-prices';prices.open=pricingWasOpen;
  prices.append(el('summary','Состав и цены в BYN'),el('small','Розничные цены на '+quote.checked.split('-').reverse().join('.')+'. Для этого шкафа можно указать свою цену за единицу.'));
  const table=el('table'),thead=el('thead'),heading=el('tr'),body=el('tbody');
  for(const title of ['Позиция','Кол-во','Цена','Сумма'])heading.append(el('th',title));
  thead.append(heading);table.append(thead,body);
  for(const row of quote.rows){
    const tr=el('tr'),name=el('td'),source=el('a','арт. '+row.article);source.href=row.url;source.target='_blank';source.rel='noopener noreferrer';
    name.append(el('span',row.name),source);
    const value=el('td'),input=el('input');input.type='number';input.min='0';input.max='100000';input.step='.01';
    input.setAttribute('aria-label','Цена за единицу '+row.article+', BYN');
    input.value=ui.fields.lightKit?.prices?.[row.article]??'';
    input.placeholder=catalogue.products[row.article].price===null?'Уточнить':money(catalogue.products[row.article].price);
    input.onchange=()=>{
      if(!input.reportValidity())return;
      const settings=ui.fields.lightKit??={},overrides=settings.prices??={};
      if(input.value==='')delete overrides[row.article];else overrides[row.article]=input.valueAsNumber;
      ui.changed();
    };
    value.append(input);tr.append(name,el('td',String(row.qty)),value,el('td',row.amount===null?'Уточнить':money(row.amount)));body.append(tr);
  }
  prices.append(table);output.append(prices);
  const cuts=el('details');cuts.className='light-kit-cuts';cuts.open=cutsWereOpen;cuts.append(el('summary','Отрезки и подключение'));
  for(const [i,line] of quote.lines.entries())cuts.append(el('p',(i+1)+'. '+line.label+' · паз '+num(line.length)+' мм · лента '+num(line.fitted)+' мм'));
  for(const bar of quote.stock)cuts.append(el('p','Арт. '+bar.article+' · хлыст '+bar.length+' мм · отрезки '+bar.lines.map(i=>num(quote.lines[i].length)).join(' + ')+' мм'));
  for(const [i,g] of quote.groups.entries())cuts.append(el('p','Блок '+(i+1)+' · арт. '+g.supply+' · линии '+g.lines.map(n=>n+1).join(', ')));
  cuts.append(el('small','До 80% мощности блока и до шести линий на группу. Между отрезками одного профиля заложен пропил 4,4 мм.'));
  for(const note of quote.notes)cuts.append(el('p',note));output.append(cuts);
  circuitPanel(ui,output,quote);
  box.replaceChildren(output);
}

export function updateLightQuote(ui,built,issue=''){
  const box=ui.form.querySelector('[data-light-kit-quote]');
  if(!box)return;
  const runs=[];ui.wireLines=[];
  for(const part of built?.parts??[]){
    let index=0;
    for(const cut of part.item.blank_machining??[])if(cut.lightSystem){
      const row=ui.fields.lighting?.[part.key]?.[index++];
      ui.wireLines.push({row,part,cut});
      runs.push({label:part.label,system:cut.lightSystem,circuit:row?.circuit,
      length:part.item.blank_length_mm-(cut.start??0)-(cut.end??0)});
    }
  }
  runs.push(...rodLightRuns(built,(run,placed,upper)=>{
    const source=placed.product?'rods':'fittings';
    const row=(upper?ui.fields.surround?.upper?.rods:ui.fields[source])?.find(v=>v.id===placed.id);
    ui.wireLines.push({row,part:{label:run.label,key:source+'-'+placed.id,item:{x:placed.x??placed.left,z:placed.z,elevation_mm:placed.y}}});
  }));
  if(issue||!runs.length){box.dataset.requestKey='';box.textContent=issue||'Проверьте размеры линий подсветки.';return;}
  const payload={runs,settings:ui.fields.lightKit??{}},key=JSON.stringify([payload,ui.wireLines.map(({part,cut,row})=>[part.key,part.item.x,part.item.z,part.item.elevation_mm,cut,row])]);
  if(box.dataset.requestKey===key)return;
  box.dataset.requestKey=key;
  if(ui.lightKitResult?.key===key){showQuote(ui,box,ui.lightKitResult.result);return;}
  if(!box.children.length)box.textContent='Расчёт комплекта…';
  clearTimeout(ui.lightKitTimer);
  ui.lightKitTimer=setTimeout(async()=>{
    if(!box.isConnected||box.dataset.requestKey!==key)return;
    try{
      const result=await ui.app.bridge.request('/3d-assistant/lighting-estimate','POST',payload);
      if(!box.isConnected||box.dataset.requestKey!==key)return;
      ui.lightKitResult={key,result};showQuote(ui,box,result);
    }catch{
      if(!box.isConnected||box.dataset.requestKey!==key)return;
      const retry=el('button','Повторить расчёт');retry.type='button';
      retry.onclick=()=>{delete box.dataset.requestKey;updateLightQuote(ui,ui.previewBuilt);};
      box.replaceChildren(el('p','Не удалось получить смету подсветки.'),retry);
    }
  },180);
}
