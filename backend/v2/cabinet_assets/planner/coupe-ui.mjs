import {accessText,coupeReport,mmLabel,safeGap,returnMinimum} from './coupe-access.mjs';
import {evaluateLayout,sectionAccess,setPads,installedPads,suggestions} from './coupe-options.mjs';
import {levelOf,bankColumn} from './wardrobe-layout.mjs';
import {msCabinetPlan} from './modus-ms161.mjs';
import {isVento} from './vento-preview.mjs';
import {straightModel} from './pullout-view.mjs';

const node=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const button=(text,action)=>Object.assign(node('button',text),{type:'button',onclick:action});
const option=(text,value)=>Object.assign(node('option',text),{value});
// Top view, with the door travel shown at scale. The section detail below
// enlarges the two types of spacer so the manager can see how they attach.
function scheme(f,row){
 const plan=msCabinetPlan(f),scale=400/plan.B;
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 const {coupeLeft:left,coupeRight:right,coupeReturn:mode}=f.drawerBanks?.[row.slot]??{};
 const pads=left||right,hit=row.status==='error',ink=hit?'#ad321c':'#136546';
 function draw(tag,attrs,label){
   const el=document.createElementNS(svg.namespaceURI,tag);
   for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
   if(label)el.textContent=label;
   svg.append(el);
 }
 const rect=(x,y,width,height,fill)=>draw('rect',{x,y,width,height,fill,rx:1});
 const caption=(x,y,label,fill='#33483e')=>draw('text',{x,y,fill,'font-size':11,'text-anchor':'middle'},label);
 svg.setAttribute('viewBox','0 0 420 '+(pads?178:95));
 svg.setAttribute('role','img');svg.setAttribute('aria-label','Вид сверху. Двери в положении для выдвижения. '+accessText(row));
 rect(10+row.left*scale,5,(row.right-row.left)*scale,68,hit?'#f8d3c8':'#c6eadc');
 rect(10+row.left*scale,6,(row.right-row.left)*scale,6,ink);
 for(const [i,l] of plan.leaves.entries()){
   const x=10+(l.x+row.shift[i])*scale,y=21+l.lane*22;
   rect(x,y,plan.W*scale-1,18,row.contacts.some(c=>c.i===i)?'#a6331f':'#485e58');
   caption(x+plan.W*scale/2,y+13,String(i+1),'#fff');
 }
 caption(210,87,'Вид сверху · '+(hit?'красным отмечены препятствия':'зелёным отмечен проход'),ink);
 if(pads){
   const detail=n=>Math.min(n||0,114);
   for(const [n,rtl] of [[left,false],[right,true]]){
     const isReturn=mode?.[rtl?'right':'left']!=null,w=detail(n);
     const bar=(x,y,w,h,fill)=>rect(rtl?410-x-w:10+x,y,w,h,fill);
     bar(0,98,18,57,'#586b64');
     if(n===18)bar(19,104,18,50,'#c69553');
     if(isReturn){
       bar(19,143,w,12,'#ba8341');bar(w+1,98,18,44,'#dfad69');
     }else if(n===50){
       bar(19,98,50,12,'#ba8341');bar(51,111,18,31,'#dfad69');bar(19,143,50,12,'#ba8341');
     }
     bar(w+20,113,6,28,'#425650');
     caption(rtl?354:66,171,n?(isReturn?'Г · ':'')+n+' мм':'Без проставки');
   }
   rect(39+detail(left),111,342-detail(left)-detail(right),30,'#c6eadc');
   caption(210,130,'Шуфляда');caption(210,171,'Передний край');
 }
 return svg;
}
function selectDrawer(ui,row){
 ui.activeSection=row.section;ui.nicheIndex=levelOf(row.slot);ui.column=bankColumn(row.slot);
 ui.gapIndex=ui.fields.drawerBanks[row.slot].columnOpening??0;
 ui.interior='drawer';ui.wholeWidth=false;
}
function fixes(ui,box,row,rows,spec){
 const choices=suggestions(ui.fields,row,rows);
 const select=node('select'),info=node('p'),manual=node('div'),view=node('div');
 view.className='coupe-plan';
 select.setAttribute('aria-label','Вариант исправления');
 choices.forEach((v,i)=>select.append(option(v.title,i)));
 const pads=spec.drawerBanks?.[row.slot];
 const controls=[];
 if(pads?.kind==='internal'){
   select.append(option('Выбрать проставки вручную','manual'));
   for(const [side,key,text] of [['left','coupeLeft','Слева'],['right','coupeRight','Справа']]){
     const label=node('label',text+' '),control=node('select');
     control.setAttribute('aria-label',text);
     control.append(option('Без проставки',0),option('18 мм плашмя',18));
     const mode=pads.coupeReturn?.[side];
     if(pads.layout)control.append(option('Г-образная · авто','auto'),option('Г-образная · вручную','custom'));
     if(pads[key]===50&&!mode)control.append(option('50 мм в торец · сохранённая',50));
     control.value=mode==='auto'?'auto':mode?'custom':String(pads[key]??0);
     const title='Ширина '+text.toLowerCase()+', мм',width=node('label',title);
     const input=Object.assign(node('input'),{type:'number',min:returnMinimum,max:1200,step:1,value:mode?pads[key]:returnMinimum});
     input.setAttribute('aria-label',title);
     label.append(control);width.append(input);
     const group=node('div');group.className='coupe-pad-side';group.append(label,width);manual.append(group);
     controls.push({control,input,width,key});
   }
   manual.append(node('small','Г-образная проставка от '+returnMinimum+' мм · лицевая планка и опора 18 мм на всю длину направляющей. Авто учитывает профиль и ограничители хода. Запас до двери от '+safeGap+' мм.'));
 }
 if(row.status!=='ok'&&!choices.length)box.append(node('p','Автоматической замены нет. Проверьте разделение на секции, ход дверей и расположение наполнения.'));
 if(!select.options.length)return;
 let pending=null;
 const apply=button('Применить',()=>{
   if(!pending||ui.busy)return;
   ui.fields=pending.fields;
   if(pending.after.slot!=null)selectDrawer(ui,pending.after);
   ui.shelfDrafts={};ui.changed(true);
 });
 function review(){
   pending=null;apply.disabled=true;manual.hidden=select.value!=='manual';view.replaceChildren();
   try{
     if(!manual.hidden){
       const fields=setPads(ui.fields,row.slot,...controls.map(({control,input,width})=>{
         const v=control.value;
         width.hidden=v!=='custom';
         return v==='custom'?{width:input.valueAsNumber}:v==='auto'?{width:v}:Number(v);
       }));
       const {built,rows:next}=evaluateLayout(fields);
       const after=next.filter(r=>r.slot===row.slot).sort((a,b)=>a.gap-b.gap)[0];
       const bank=built.drawerBanks[row.slot];
       const face=bank.faces[after.index];
       for(const {control,input,key} of controls)if(control.value==='auto')input.value=built.spec.drawerBanks[row.slot][key];
       info.textContent=accessText(after)+' Проём '+mmLabel(bank.mountWidth)+(face.metal?'':' · фасад '+mmLabel(face.width))+
         ' · направляющая '+mmLabel(face.metal?.kit.length??bank.rail.length)+'.';
       pending={fields:installedPads(fields,built.spec,row.slot),spec:built.spec,after};
     }else{
       pending=choices[Number(select.value)];info.textContent=pending.info;
     }
     view.append(scheme(pending.spec,pending.after));
     if(pending.spec.drawerBanks?.[pending.after.slot]?.coupeReturn&&pending.after.status!=='ok'){
       info.textContent+=' Для выдвижения нужен запас '+safeGap+' мм. Измените ширину, сторону проставки или ход дверей.';
       pending=null;return;
     }
     apply.disabled=false;
   }catch(e){pending=null;info.textContent=e.message;}
 }
 info.setAttribute('aria-live','polite');
 select.onchange=review;for(const c of controls){c.control.onchange=review;c.input.oninput=review;}
 const settings=node('div');
 select.hidden=select.options.length===1&&select.value==='manual';
 box.className='coupe-review';
 settings.append(select,manual,info,apply);
 box.append(settings,view);review();
}
export function renderAccess(ui,built){
 const panel=ui.coupePanel;
 panel.replaceChildren();panel.hidden=true;
 if(!built?.spec?.coupeMS161)return;
 const spec=built.spec,rows=coupeReport(spec,built.items,built.fittings);
 if(!rows.length&&ui.step!==2)return;
 panel.hidden=false;
 const bad=rows.filter(r=>r.status==='error').length,near=rows.filter(r=>r.status==='warning').length;
 const head=node('strong',bad?'Двери мешают выдвижению':near?'Малый зазор у профиля':'Ход дверей MS '+(spec.coupeMS161.profile??'161'));
 head.setAttribute('role','status');
 panel.dataset.result=bad?'error':near?'warning':'ok';
 panel.append(head);
 if(bad)panel.append(node('span','Можно сохранить черновик. До исправления недоступны производство и БАЗИС.'));
 if(ui.step===2&&ui.interior==='drawer'&&!rows.some(r=>r.section===ui.activeSection&&r.slot!=null)){
   const line=node('p','Для новой шуфляды во всю ширину без проставок ');
   sectionAccess(spec).forEach(({status},i)=>{
     const hint=node('span','Секция '+(i+1)+' · '+({ok:'проходит',warning:'малый зазор',error:'упор'})[status]);
     hint.dataset.fit=status;line.append(hint);
   });
   panel.append(line);
 }
 const groups=new Map();
 for(const r of rows){
   const id=r.slot??r.key;
   if(!groups.has(id))groups.set(id,[]);
   groups.get(id).push(r);
 }
 for(const list of groups.values()){
   const row=[...list].sort((a,b)=>a.gap-b.gap)[0],block=node('div');
   block.className='coupe-bank';block.dataset.fit=row.status;
   const identical=list.every(r=>r.status===row.status&&r.gap===row.gap);
   const report=identical&&list.length>1?accessText({...row,label:row.label.replace(/шуфляда \d+$/,'шуфляды 1–'+list.length)}):
     list.map(accessText).join(' ');
   block.append(node('span',report));
   if(row.slot!=null){
     const bank=spec.drawerBanks[row.slot];
     block.dataset.bankSlot=row.slot;
     if(bank.coupeLeft||bank.coupeRight)block.append(node('span','Проставки слева / справа · '+(bank.coupeLeft||0)+' / '+(bank.coupeRight||0)+' мм'));
     if(bank.coupeReturn)for(const [side,label] of [['left','слева'],['right','справа']]){
       const mode=bank.coupeReturn[side];
       if(mode!=null)block.append(node('span','Г-образная '+label+' · '+(mode==='auto'?'авто':'вручную')));
     }
     block.append(button('Проверить в 3D',()=>{
       selectDrawer(ui,row);ui.go(2);
       if(ui.step===2&&!ui.livePreview.root.hidden){
         ui.livePreview.showDrawer(row.key);ui.livePreview.root.scrollIntoView({block:'nearest'});
       }
     }));
   }
   if(row.slot==null){
     const fitting=spec.fittings?.find(f=>f.id===row.key);
     if(isVento(fitting)||straightModel(fitting)){
       if(!isVento(fitting)&&!fitting.travelMm){
         block.append(node('small','Для проверки в 3D укажите ход по паспорту в настройках механизма.'));
       }else{
         const check=button('Проверить механизм в 3D',()=>{
          const p=ui.livePreview;
          p.coupe?.choose('doors');p.tour.start(row.key);
          p.root.scrollIntoView({block:'nearest'});
         });
         check.dataset.coupeHardware=row.key;block.append(check);
       }
     }
   }
   if(row.slot!=null||row.status!=='ok'){
     const more=node('div');more.hidden=true;
     const open=button(row.status==='ok'?'Проставки':'Предложить исправление',()=>{
       if(!more.childElementCount)fixes(ui,more,row,rows,spec);
       more.hidden=!more.hidden;open.setAttribute('aria-expanded',String(!more.hidden));
     });
     open.dataset.padOptions='';
     open.setAttribute('aria-expanded','false');
     block.append(open,more);
   }
   panel.append(block);
 }
 const note=node('small','Рекомендуемый запас от профиля '+safeGap+' мм. Ограничения хода задаются на шаге «Фасады».');
 if(spec.coupeMS161.closer!=='off'&&!spec.coupeMS161.travel?.some(p=>p.some(n=>n!=null)))
   note.textContent+=' Проверьте ход с доводчиками. Сейчас расчёт до края направляющей.';
 panel.append(note);
}
