'use strict';
// UI state (active row/tab) is deliberately kept separate from saved dimensions.
function studioEditor({currentState,opt,edit,refresh,stopDemo,note}){
 const D=StudioDesign,$=id=>document.getElementById(id);
 let tab='parts',lastType='',customSupplier=false;
 const selected=s=>s.sections.find(o=>o.id===s.selected);
 const upper=s=>s.plan.upper.find(o=>o.id===opt.upperId);
 const button=(action,text,value='',active=null,disabled=false,title='')=>
  '<button type="button" data-do="'+action+'" data-value="'+value+'"'+(active==null?'':' aria-pressed="'+active+'"')+(disabled?' disabled':'')+(title?' title="'+title+'" aria-label="'+title+'"':'')+'>'+text+'</button>';
 const chips=t=>'<div class="picks">'+t+'</div>';
 const field=(title,text)=>'<label class="planField"><span>'+title+'</span>'+text+'</label>';
 const number=(prop,n,min,max,step=1)=>'<input data-prop="'+prop+'" type="number" step="'+step+'" min="'+min+'" max="'+max+'" inputmode="numeric" value="'+n+'">';
 const select=(key,values,v)=>'<select data-prop="'+key+'">'+values.map((name,i)=>'<option value="'+i+'"'+(v===i?' selected':'')+'>'+name+'</option>').join('')+'</select>';
 const palette=(key,v)=>'<div class="planColors">'+D.tex.slice(0,5).map(([file],i)=>button(key,'<img alt="" src="/ui/studio/'+file+'">',i,v===i,false,Furniture.material(i))).join('')+'</div><small>'+Furniture.material(v)+'</small>';
 const set=(id,html)=>{const a=$(id);if(a._html!==html){a.innerHTML=html;a._html=html}a.hidden=!html};
 function changeTab(next){
  const s=currentState();tab=next;
  if(s.type==='slide'&&['parts','faces'].includes(tab))opt.inside=tab==='parts';
 }
 function reset(s){
  opt.upperId=null;tab=s.type==='slide'&&!opt.inside?'faces':'parts';
  lastType=s.type;customSupplier=!D.supplierNames.includes(s.plan.supplier);
 }
 function profile(s,u,top){
  const kit=s.type==='kit',gas=D.isGas(s,s.selected),row=top?s.plan.upper:s.sections,i=row.findIndex(v=>v.id===u.id);
  let html='';
  if(top){
   const p=s.plan;
   html+=chips(row.map((a,j)=>button('pickTop',a.w,a.id,i===j,false,'Верхний шкаф '+(j+1)+' · '+a.w+' мм')).join(''));
   html+=field('Ширина шкафа, мм',number('topWidth',u.w,300,1200,10));
   html+='<div class="triplet">'+field('Высота',number('upperH',p.upperH,400,1100))+field('Глубина',number('upperD',p.upperD,250,450))+field('Между рядами',number('gap',p.gap,400,1000))+'</div>';
   html+=chips(button('moveTop','‹ Влево',-1,null,!i)+button('moveTop','Вправо ›',1,null,i===row.length-1));
  }
  html+=chips(button('add','＋ '+(kit?'Шкаф':'Секция'),'',null,row.length>=(top?6:5)+(top?0:Number(row.some(a=>a.id===5))))+
   (kit&&!top&&!row.some(v=>v.id===5)?button('gas','＋ Газовая плита'):'')+
   button('remove','Убрать','',null,!top&&(row.length<=2||kit&&u.id===2),gas?'Убрать плиту':'Убрать секцию'));
  if(gas&&!top)return html+'<small>Проём 600 мм. Техника в цену мебели не входит.</small>';
  const items=u.items;
  html+='<div class="partTitle"><strong>Наполнение</strong><small>от низа, мм</small></div>';
  html+=chips(button('shelf','＋ Полка')+(top?'':button('drawer','＋ Ящик'))+(kit?'':button('rail','＋ Штанга')));
  const [lo,hi]=D.range(s,top);
  const transfers=row.map((a,j)=>a.id===u.id||!top&&D.isGas(s,a.id)?'':'<option value="'+a.id+'">В секцию '+(j+1)+'</option>').join('');
  for(let j=items.length-1;j>=0;j--){
   const a=items[j],title=D.partNames[a.k];
   html+='<div class="partLine" data-index="'+j+'"><span>'+title+'</span><label>'+number('place',a.y,lo,hi-a.h)+'</label>'+
    button('order','↑',1,null,j===items.length-1,'Поднять')+button('order','↓',-1,null,!j,'Опустить')+
    (transfers?'<select data-prop="transfer" title="Перенести в другую секцию" aria-label="Перенести в другую секцию"><option value="">⇄</option>'+transfers+'</select>':'')+
    button('delete','×','',null,false,'Убрать элемент')+'</div>';
  }
  html+='<div class="partTitle"><strong>Подсветка</strong>'+(u.light?select('temp',D.tempNames,u.temp):'')+'</div>';
  html+=chips(button('light','Слева',1,!!(u.light&1))+button('light','Справа',2,!!(u.light&2)));
  return html;
 }
 function sync(s,doors){
  if(lastType!==s.type)reset(s);
  const kit=s.type==='kit',p=s.plan,top=upper(s),a=top||D.lower(s,s.selected);
  if(!top)opt.upperId=null;
  if(s.type==='slide'&&['faces','parts'].includes(tab))tab=doors?'faces':'parts';
  const faceTab=s.type!=='rack';
  const options=[['parts','Секции'],['case','Корпус'],...(faceTab?[['faces','Фасады']]:[]),['gear','Фурнитура']];
  set('editTabs',options.map(([key,title])=>button('tab',title,key,tab===key)).join(''));
  const expanded=tab==='parts',faces=tab==='faces',gas=!top&&D.isGas(s,s.selected);
  set('editRow',kit&&(expanded||faces)?chips(button('bottom','Нижние','',!top)+button('upper',p.upper.length?'Верхние':'＋ Верхний шкаф','',!!top)):'');
  if(top){
   $('position').textContent='Верхний шкаф '+(p.upper.indexOf(top)+1)+' из '+p.upper.length+' · '+D.total(s)+' × '+D.fullHeight(s)+' мм';
   $('name').textContent=top.show?'Навесной шкаф':'Открытый шкаф';
  }
  $('interior').hidden=!expanded||!!top||doors;
  $('doorTabs').hidden=true;
  $('doorSettings').hidden=!doors||!faces;
  $('clearance').hidden=!expanded||doors||s.type!=='slide';
  document.querySelector('.finishes').hidden=!!top||gas||!(faces||expanded&&s.type!=='slide');
  set('contents',expanded&&!top&&!doors?profile(s,a,false):'');
  let out='';
  if(expanded&&top)out=profile(s,a,true);
  if(faces&&top)out=chips(p.upper.map((x,j)=>button('pickTop',x.w,x.id,x===top)).join(''))+
    chips(button('visible',a.show?'Убрать фасады':'Добавить фасады'))+palette('upperMat',a.mat);
  if(faces&&!top&&!doors){
   out=chips(s.sections.map((x,j)=>button('pick',D.isGas(s,x.id)?'Плита':x.w,x.id,x.id===s.selected)).join(''));
   if(gas)out+='<small>Выберите шкаф для настройки фасадов.</small>';
  }
  if(tab==='case'){
   out='<strong>Материал корпуса</strong>'+palette('body',p.body)+field('Задняя стенка',select('back',['Без стенки','ДВП · 4 мм','ДСП · 18 мм'],[0,4,18].indexOf(p.back)));
   if(p.back)out+='<strong>Цвет задней стенки</strong>'+palette('rear',p.rear);
   if(kit)out+='<small>Тумба под мойку остаётся открытой сзади.</small>';
  }
  if(tab==='gear'){
   const i=D.supplierNames.indexOf(p.supplier);
   out=field('Поставщик',select('supplier',[...D.supplierNames,'＋ Свой поставщик'],customSupplier||i<0?D.supplierNames.length:i));
   if(customSupplier||i<0)out+=field('Название','<input data-prop="custom" maxlength="48" placeholder="Поставщик">');
   out+=field('Направляющие',select('runner',D.runnerNames,p.runner))+field('Ручки',select('handle',D.handles,p.handle))+field('Отделка',select('metal',D.hardwareColors,p.metal))+
    chips(button('soft','Доводчик · '+(p.soft?'вкл.':'выкл.'),'',p.soft))+'<small>Поставщик попадёт в спецификацию. Стоимость механизмов рассчитывается по демонстрационным ставкам.</small>';
  }
  set('partEditor',out);
  const input=$('partEditor').querySelector('[data-prop=custom]');
  if(input&&document.activeElement!==input)input.value=D.supplierNames.includes(p.supplier)?'':p.supplier;
  document.querySelectorAll('.partLine input').forEach(el=>el.setAttribute('aria-label',el.closest('.partLine').firstElementChild.textContent+' · отметка, мм'));
 }
 function action(el,key,v){
  stopDemo();
  const s=currentState(),p=s.plan,top=upper(s),u=top||D.lower(s,s.selected),row=top?p.upper:s.sections;
  const j=Number(el.closest('[data-index]')?.dataset.index),n=Number(v);
  if(key==='tab'){changeTab(v);refresh();return}
  if(key==='bottom'||key==='pick'){opt.upperId=null;if(key==='pick')s.selected=n;refresh();return}
  if(key==='upper'&&p.upper.length||key==='pickTop'){opt.upperId=key==='upper'?p.upper[0].id:n;refresh();return}
  if(key==='supplier'){
   customSupplier=n===D.supplierNames.length;
   if(customSupplier){refresh();$('partEditor').querySelector('[data-prop=custom]').focus();return}
  }
  if(el.type==='number'&&(!el.value||!el.checkValidity())){
   note('Введите размер от '+el.min+' до '+el.max+' мм. Шаг '+el.step+' мм.');el.value=el.defaultValue;return;
  }
  edit(()=>{
   const fail=()=>note('Недостаточно места. Измените размеры или уберите элемент.',3100);
   if(['add','remove','upper','gas'].includes(key)){
    if(top||key==='upper'){
     if(key==='remove'){
      row.splice(row.indexOf(u),1);opt.upperId=row[0]?.id??null;
     }else{
      if(p.upper.length>=6||(p.upper.length+1)*300>D.total(s))return fail();
      const id=[0,1,2,3,4,5].find(i=>!p.upper.some(a=>a.id===i));
      p.upper.push({...D.section(id,[{k:'shelf',y:Math.round(p.upperH/2)-9,h:18}]),w:600,mat:1,show:true});
      opt.upperId=id;
     }
     D.alignUpper(s);
    }else if(!D.changeSections(s,key))fail();
   }else if(key==='moveTop'){
    const i=row.indexOf(top);row.splice(i+n,0,row.splice(i,1)[0]);
   }else if(key==='topWidth')D.setUpperWidth(s,row.indexOf(top),n);
   else if(key==='upperH'){
    const next=D.clone(row);
    for(const a of next){
     for(const q of a.items)q.y=Math.round(q.y*n/p.upperH);
     if(!D.fit(a.items,20,n-20)){el.value=p.upperH;return fail()}
    }
    p.upper=next;p.upperH=n;
   }else if(key==='visible')top.show=!top.show;
   else if(key==='upperMat'){top.mat=n;top.show=true}
   else if(key==='light')u.light^=n;
   else if(key==='temp')u.temp=n;
   else if(key==='back')p.back=[0,4,18][n];
   else if(key==='supplier')p.supplier=D.supplierNames[n];
   else if(key==='custom'){
    if(v.trim()&&!/[<>\p{Cc}]/u.test(v))p.supplier=v.trim();
    else {note('Проверьте название поставщика.');el.value=p.supplier}
   }else if(key==='soft')p.soft=!p.soft;
   else if(['body','rear','runner','metal','handle','upperD','gap'].includes(key)){
    p[key]=n;
    if(key==='body'&&s.type==='rack')s.sections.forEach(x=>x.mat=n);
   }else{
    if(key==='transfer'){
     const target=top?p.upper.find(x=>x.id===n):D.lower(s,n);
     if(v===''||!target||!D.changePart(s,target,'transfer',0,u.items[j],!!top)){el.value='';return fail()}
     u.items.splice(j,1);
     if(top){opt.upperId=n;target.show=false}else{s.selected=n;selected(s).show=false}
    }else{
     const add=Object.hasOwn(D.partNames,key);
     if(!D.changePart(s,u,add?'add':key==='delete'?'remove':key,j,add?key:key==='order'?j+n:n,!!top))return fail();
     if(top)top.show=false;
     else if(s.type!=='kit'||!u.items.length||!u.items.every(a=>a.k==='drawer'))selected(s).show=false;
    }
   }
  });
 }
 for(const id of ['editTabs','editRow','contents','partEditor']){
  const box=$(id);
  box.addEventListener('click',e=>{const el=e.target.closest('button[data-do]');if(el)action(el,el.dataset.do,el.dataset.value)});
  box.addEventListener('change',e=>{if(e.target.dataset.prop)action(e.target,e.target.dataset.prop,e.target.value)});
  box.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('input'))e.target.blur()});
 }
 return {sync,reset,changeTab};
}
