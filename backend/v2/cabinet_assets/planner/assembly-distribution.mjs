// The PDF uses only persisted quantities against the exact, current BOM.
// No rates, hardware substitutions or operation guesses are made here.
const el=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
const button=(text,action)=>Object.assign(el('button',text),{type:'button',onclick:action});
const unit={pcs:'шт.',set:'компл.',pair:'пар',m:'м',m2:'м²',kg:'кг'};

export function balance(row,quantities){
 if(row.qty==null)return {message:'Уточнить',issue:true,invalid:quantities.some(Boolean)};
 let left=Number(row.qty);
 for(const q of quantities){
  if(!Number.isFinite(q)||q<0||q>1000000||row.whole&&!Number.isInteger(q)||Math.round(q*1000)/1000!==q)
   return {message:row.whole?'Укажите целое число':'До трёх знаков',invalid:true,issue:true};
  left-=q;
 }
 left=Math.round(left*1e8)/1e8;
 return {message:left===0?'Всё назначено':(left<0?'Превышение · ':'')+Math.abs(left).toLocaleString('ru-RU',{maximumFractionDigits:8})+' '+(unit[row.unit]??row.unit),
  invalid:left<0,issue:left!==0};
}

export async function distribute(register,item){
 const {app}=register,{bridge,adapter}=app;
 if(!app.interaction.editable()||!register.staff())return;
 const initial=bridge.payload(),snapshot=JSON.stringify(initial),user=bridge.userId?.(),id=item.item_id;
 const dialog=el('dialog','','mf-price-register mf-bom-allocation');
 const current=()=>dialog.open&&register.active&&register.staff()&&adapter.selected?.item_id===id&&user===bridge.userId?.()&&JSON.stringify(bridge.payload())===snapshot;
 const top=el('header'),info=el('p','Читаем ведомость изделия…'),area=el('section');
 top.append(el('strong','Крепёж по шагам · '+item.name),button('Закрыть',()=>dialog.close()));
 info.setAttribute('role','status');
 dialog.setAttribute('aria-label','Распределение крепежа по шагам');
 dialog.append(top,info,area);document.body.append(dialog);dialog.showModal();
 const watcher=setInterval(()=>{if(!register.active||!register.staff()||user!==bridge.userId?.())dialog.close();},500);
 dialog.onclose=()=>{clearInterval(watcher);dialog.remove();};
 function fail(text){info.textContent=text;info.dataset.warning='';}
 try{
  const result=await bridge.request('/3d-projects/assembly-distribution/preview?item_id='+encodeURIComponent(id),'POST',initial,{timeoutMs:75000});
  if(!current()){fail('Проект изменился. Откройте распределение заново.');return;}
  const {rows,steps,stamp,stale}=result;
  const inputs=[],actions=el('div','','mf-pr-actions'),scroll=el('div','','mf-pr-table');
  const table=el('table'),head=table.createTHead().insertRow(),body=table.createTBody();
  for(const name of ['№ и позиция ведомости','На модуль'])head.append(el('th',name));
  const parts=el('details');parts.append(el('summary','Состав шагов · '+steps.length));
  for(const s of steps){
   const th=el('th','Шаг '+s.step);th.append(el('small',s.title));head.append(th);
   parts.append(el('small',s.step+'. '+s.title+' · '+s.names.join(' / ')));
  }
  head.append(el('th','Не назначено'));
  const saved=new Map(result.shares.map(s=>[s.row+'-'+s.step,s.quantity]));
  for(const row of rows){
   const tr=body.insertRow(),name=tr.insertCell();
   name.textContent=row.row+' · '+row.name;
   if(row.article)name.append(el('small',row.article));
   tr.insertCell().textContent=row.installed;
   const values=steps.map(s=>{
    const f=el('input');f.type='number';f.min=0;f.max=row.qty??0;f.step=row.whole?1:.001;
    f.disabled=row.qty==null;f.placeholder='—';f.value=saved.get(row.row+'-'+s.step)??'';
    f.setAttribute('aria-label','Поз. '+row.row+' · шаг '+s.step);f.oninput=update;
    tr.insertCell().append(f);return f;
   });
   inputs.push({tr,row,values,left:tr.insertCell()});
  }
  let shares=[];
  const apply=button('Применить к модулю',()=>{
   update();if(apply.disabled)return;
   if(!current()){fail('Проект изменился. Откройте распределение заново.');return;}
   register.edit('Распределение крепежа по шагам',()=>{
    const copy={...adapter.selected};
    if(shares.length)copy.assembly_distribution={stamp,shares};else delete copy.assembly_distribution;
    return [copy];
   });
   const now=adapter.items.find(it=>it.item_id===id);
   if(JSON.stringify(now?.assembly_distribution)===JSON.stringify(shares.length?{stamp,shares}:undefined))dialog.close();
   else fail(register.message.textContent||'Не удалось применить распределение.');
  });
  const only=el('input');only.type='checkbox';only.onchange=update;
  const filter=el('label');filter.append(only,' Только с остатком');
  const query=el('input');query.type='search';query.placeholder='Позиция или артикул';query.setAttribute('aria-label',query.placeholder);query.oninput=update;
  function update(){
   let invalid=0,pending=0;shares=[];
   for(const {tr,row,values,left} of inputs){
    const quantities=values.map(f=>f.value===''&&!f.validity.badInput?0:f.valueAsNumber);
    const status=balance(row,quantities);
    if(status.invalid)invalid++;
    if(status.issue){pending++;tr.dataset.warning='';}else delete tr.dataset.warning;
    left.textContent=status.message;
    tr.hidden=!tr.contains(document.activeElement)&&((only.checked&&!status.issue)||!tr.cells[0].textContent.toLowerCase().includes(query.value.toLowerCase().trim()));
    quantities.forEach((quantity,i)=>{if(quantity>0)shares.push({row:row.row,step:steps[i].step,quantity});});
   }
   apply.disabled=invalid>0||shares.length>1500||!shares.length&&!item.assembly_distribution;
   info.textContent='Строк с остатком или без количества · '+pending+' из '+rows.length+'. '+(invalid?'Исправьте количество в '+invalid+' строках.':'')+
    (shares.length>1500?'Можно назначить до 1500 позиций.':'');
   if(invalid||shares.length>1500)info.dataset.warning='';else delete info.dataset.warning;
  }
  actions.append(query,filter,button('Очистить поля',()=>{for(const r of inputs)for(const f of r.values)f.value='';update();}),apply);
  if(stale)area.append(el('small','Состав изменился. Прежние назначения не используются. Сверьте ведомость и распределите заново.'));
  area.append(el('small','Назначьте количество на каждый шаг. Пустая ячейка оставляет крепёж в общем остатке. Суммы попадут в «06 · Сборка по шагам · А4» после сохранения проекта. Закупка, смета и присадка не меняются.'),parts,actions,scroll);
  scroll.append(table);update();
 }catch(e){fail(e.status===403?'Нужен доступ к сборочным чертежам.':e.message);}
}
