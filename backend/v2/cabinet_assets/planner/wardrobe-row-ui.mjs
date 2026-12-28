import {PlacementUI} from './furniture-placement-ui.mjs';
import {rowToeControls} from './wardrobe-row-toe-ui.mjs';
import {rowCapControls} from './wardrobe-row-cap-ui.mjs';
import {applyAssistantPlan} from './assistant-model.mjs';
import {readWardrobeRow,remainingWidth,appendWardrobe,equalWardrobes,prepareWardrobeRow,rowWalls,wallLength} from './wardrobe-row.mjs';
import {alignmentControls,validateAlignment} from './wardrobe-shelf-alignment.mjs';
import {backFitControls} from './wardrobe-back.mjs';
import {resizeRowCabinet,alignWardrobes,rowPulls,alignRowPulls} from './wardrobe-row.mjs';
import {setRowFront,shelfLayouts,divisionPreset,doorSettings,rowControls,frontWidthControls} from './wardrobe-door-ui.mjs';
import {lowerBodyHeight} from './wardrobe-trim-layout.mjs';
import {trimAllowance,trimWidth} from './plinth-options.mjs';
import {surroundLayout} from './wardrobe-surround.mjs';
import {rowFrontMode} from './wardrobe-row-fronts.mjs';
import {doorShelfOptions,baseWardrobeDoors,doorLabel} from './wardrobe-door-layout.mjs';
import {setSectionShelfCount} from './wardrobe-cells.mjs';

const node=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
const button=(label,fn)=>{const b=node('button',label);b.type='button';b.onclick=fn;return b;};
const layouts=[['none','Открытый шкаф'],['left','Одна · петли слева'],['right','Одна · петли справа'],['pair','Две в ряд'],
 ['triple','Три в ряд'],['four','Четыре в ряд'],...shelfLayouts.map(([id,,,label])=>[id,label])];
const frontMode=f=>!f?'none':!f.division?f.swing:f.division.scope==='all'?divisionPreset(f.division)??'custom':'custom';
const rowSpec=f=>({...f,shelves:Math.max(...f.sectionShelves)});

function setLayout(entry,mode){
 delete entry.pendingLayout;
 const f=structuredClone(entry.fields);
 if(rowFrontMode(mode))setRowFront(f,mode);
 else if(mode==='none'){delete f.front;delete f.doorFittings;}
 else{
  const front={swing:mode,offset:f.front?.offset??90};
  if(frontMode(f.front)===mode)return;
  const preset=shelfLayouts.find(([id])=>id===mode);
  if(preset){
   if(f.sectionShelves.every(n=>n===0))for(let i=0;i<f.sections;i++)setSectionShelfCount(f,i,1);
   const options=doorShelfOptions(rowSpec(f),'all'),old=f.front?.division;
   const shelf=(options.find(o=>o.matches.some(m=>m.section===old?.section&&m.shelf===old?.shelf))??options[0])?.matches[0];
   if(!shelf){entry.pendingLayout=mode;throw Error('Для этой схемы сначала выровняйте полки на общей высоте.');}
   const swing=n=>n===0?'open':n===2||n==null&&f.width>603?'pair':'left';
   const above=swing(preset[1]),below=swing(preset[2]);
   front.swing=[above,below].includes('pair')?'pair':'left';
   front.division={section:shelf.section,shelf:shelf.shelf,scope:'all',above,below};
  }
  f.front=front;delete f.doorFittings;
 }
 surroundLayout(f);
 entry.fields=f;entry.autoFront=false;
}
function diagram(row,room,selected,choose){
 const band=node('div');band.className='wardrobe-row-diagram';band.setAttribute('aria-label','Расположение шкафов вдоль стены');
 const span=wallLength(room,row.wall);
 const gap=(n,cls)=>{if(n<=0)return;const g=node('span');g.className=cls;g.style.flexGrow=n/span;band.append(g);};
 gap(row.left,'row-allowance');
 for(const [i,c] of row.cabinets.entries()){
  const part=button('',()=>choose(i)),mode=frontMode(c.fields.front);
  const total=c.fields.width+trimAllowance(c.fields),offset=trimWidth(c.fields.surround?.left);
  part.style.flexGrow=total/span;part.setAttribute('aria-label',c.name??'Шкаф '+(i+1));part.setAttribute('aria-pressed',String(i===selected));
  part.style.position='relative';
  try{
   const {height}=c.fields;
   for(const door of mode==='none'?[]:baseWardrobeDoors(rowSpec(c.fields))){
    const leaf=node('i');
    Object.assign(leaf.style,{position:'absolute',left:100*(offset+door.left)/total+'%',bottom:100*door.bottom/height+'%',
      width:100*door.width/total+'%',height:100*door.height/height+'%'});
    part.append(leaf);
   }
  }catch(e){part.title=e.message;}
  band.append(part);
 }
 gap(remainingWidth(room,row),'row-free');gap(row.right,'row-allowance');
 return band;
}
function rowPullControls(ui,editor){
 const details=node('details'),body=node('div');
 details.className='production-gaps';details.append(node('summary','Общая высота ручек в ряду'),body);
 details.ontoggle=()=>{
  if(!details.open||body.childElementCount)return;
  const row=ui.row;
  try{
   const pulls=rowPulls(row);
   if(!pulls.length){body.append(node('small','Сначала установите накладные ручки на двери или наружные шуфляды.'));return;}
   const all=node('div'),target=node('input'),label=node('label','Ось ручек от пола, мм');
   Object.assign(target,{type:'number',min:0,max:8000,required:true,step:'any',value:Number((pulls.find(p=>p.index===ui.selected)??pulls[0]).height.toFixed(3))});
   label.append(target);
   const choices=[];
   for(const p of pulls){
    const rowBox=node('div'),wrap=node('label'),check=node('input');
    const owner=row.cabinets[p.index],title=p.leaf.label||doorLabel(p.leaf.key,owner.fields.front);
    check.type='checkbox';check.checked=p.index===ui.selected;check.style.width='auto';
    wrap.className='surround-toggle';wrap.append(check,node('span','Шкаф '+(p.index+1)+' · '+title+' · арт. '+p.article));
    const source=button('По этой · '+Number(p.height.toFixed(3))+' мм',()=>{target.value=String(Number(p.height.toFixed(3)));});
    rowBox.className='wardrobe-row-actions';rowBox.append(wrap,source);all.append(rowBox);choices.push({check,id:p.id});
   }
   const mark=checked=>{for(const r of choices)r.check.checked=checked;};
   const actions=node('div');actions.className='wardrobe-row-actions';
   actions.append(button('Выделить все ручки',()=>mark(true)),button('Снять выделение',()=>mark(false)));
   body.append(node('small','Отметьте ручки и укажите высоту центра от пола. Модели и ориентация сохранятся. Изменения попадут в проект при применении ряда.'),actions,all,label,
    button('Выровнять выбранные ручки',()=>{
     if(!target.reportValidity())return;
     const ids=choices.filter(r=>r.check.checked).map(r=>r.id),height=target.valueAsNumber;
     ui.action(()=>alignRowPulls(row,ids,height));
     if(!ui.status.textContent)ui.status.textContent='Ручек на оси '+height+' мм · '+ids.length+'.';
    }));
  }catch(e){body.append(node('small',e.message));}
 };
 editor.append(details);
}
export class WardrobeRowUI{
 constructor(wizard){
  this.wizard=wizard;this.app=wizard.app;
  this.dialog=node('dialog');this.dialog.id='wardrobe-row-dialog';this.dialog.className='assistant-wizard wardrobe-row-dialog';
  this.dialog.setAttribute('aria-labelledby','wardrobe-row-title');document.body.append(this.dialog);
  this.launch=button('Шкафы вдоль стены',()=>this.open());this.launch.className='secondary';this.launch.id='planner-wardrobe-row';
  wizard.photoButton.before(this.launch);this.placement=new PlacementUI(this);
 }
 open(seed){
  if(!this.app.interaction.editable()){this.app.adapter.status('Сначала задайте размеры помещения.');return;}
  const selected=this.app.adapter.selected?.assistant_carcass;
  const wall=selected?.row?.wall??Object.keys(rowWalls).find(w=>rowWalls[w]===selected?.position.rotation)??'A';
  try{
   this.row=readWardrobeRow(this.app.adapter,wall,seed);this.drafts=new Map([[wall,this.row]]);
   this.selected=seed&&!seed.id?this.row.cabinets.length-1:Math.max(0,this.row.cabinets.findIndex(c=>c.id===(seed?.id??selected?.group_id)));
  }
  catch(e){this.app.adapter.status(e.message);return;}
  if(this.wizard.dialog.open)this.wizard.dialog.close();
  this.render();this.dialog.showModal();
 }
 action(fn,input,previous){
  if(this.dialog.querySelector('[data-pending-widths]')){
   if(input)input.value=String(previous);
   this.status.textContent='Нажмите «Применить ширины» или верните прежний режим ширины фасадов.';
   return;
  }
  try{fn();if(this.dialog.open)this.render();}catch(error){this.render();this.status.textContent=error.message;}
 }
 render(){
  const {row,dialog}=this,room=this.app.adapter.room,previousScroll=dialog.scrollTop;
  dialog.replaceChildren();
  const header=node('div');header.className='assistant-head';const title=node('h2','Шкафы вдоль стены');title.id='wardrobe-row-title';
  header.append(title,button('Закрыть',()=>dialog.close()));dialog.append(header);
  const body=node('div');body.className='wardrobe-row-body';dialog.append(body);
  const placement=node('div');placement.className='wardrobe-row-fields';body.append(placement);
  const select=(parent,label,values,value,change)=>{
   const wrap=node('label',label),input=node('select');input.setAttribute('aria-label',label);
   for(const [key,title] of values)input.append(new Option(title,String(key)));
   input.value=String(value);input.onchange=()=>this.action(()=>change(input.value),input,value);wrap.append(input);parent.append(wrap);return input;
  };
  const number=(parent,label,value,min,max,change)=>{
   const wrap=node('label',label),input=node('input');input.type='number';input.min=min;input.max=max;input.step=label==='До оси опор, мм'?.5:1;input.required=true;
   input.setAttribute('aria-label',label);input.value=value;
   input.onchange=()=>{if(!input.reportValidity()){input.value=value;return;}this.action(()=>change(input.valueAsNumber),input,value);};
   wrap.append(input);parent.append(wrap);
  };
  select(placement,'Стена',Object.keys(rowWalls).map(w=>[w,'Стена '+w+' · '+wallLength(room,w)+' мм']),row.wall,w=>{
   this.row=this.drafts.get(w)??readWardrobeRow(this.app.adapter,w);this.drafts.set(w,this.row);this.selected=0;
  });
  const wall=wallLength(room,row.wall);
  for(const [key,label] of [['left','Отступ слева, мм'],['right','Отступ справа, мм']])number(placement,label,row[key],0,wall,n=>{
   if(n+row[key==='left'?'right':'left']>wall)throw Error('Сумма отступов больше длины стены.');
   row[key]=n;
  });
  body.append(node('small','Боковые планки из анкеты уже входят в габарит шкафа. Отступы оставляют дополнительное место у стен.'));
  const choose=i=>this.action(()=>{this.selected=i;});
  body.append(diagram(row,room,this.selected,choose));
  const free=remainingWidth(room,row),balance=node('output',free<0?'Не хватает '+(-free)+' мм':'Свободно '+free+' мм');
  balance.dataset.rowRemaining='';balance.setAttribute('aria-live','polite');body.append(balance);
  const actions=node('div');actions.className='wardrobe-row-actions';
  const add=button(row.cabinets.length?'Добавить шкаф справа':'Добавить первый шкаф',()=>this.action(()=>{
   appendWardrobe(room,row);this.selected=row.cabinets.length-1;
  }));add.disabled=free<200;
  actions.append(add,button('Разделить проём поровну',()=>this.action(()=>{
   equalWardrobes(room,row);this.selected=Math.max(0,Math.min(this.selected,row.cabinets.length-1));
  })));body.append(actions);
  rowToeControls(this,body,select,number);
  rowCapControls(this,body,select,number);
  const c=row.cabinets[this.selected];
  if(c){
   const editor=node('fieldset'),fields=node('div');fields.className='wardrobe-row-fields';
   editor.append(node('legend','Параметры шкафа'),fields);body.append(editor);
   select(fields,'Выбранный шкаф',row.cabinets.map((cab,i)=>[i,(cab.name??'Шкаф '+(i+1))+' · '+(cab.fields.width+trimAllowance(cab.fields))+' мм']),this.selected,i=>{this.selected=Number(i);});
   const trim=trimAllowance(c.fields);
   number(fields,'Ширина шкафа, мм',c.fields.width+trim,200+trim,2400+trim,n=>resizeRowCabinet(c,n-trim));
   const f=c.fields,box=surroundLayout(f);
   number(fields,'Высота от пола, мм',box.height+(f.elevation??0),200,room.height,n=>{
    const draft={...f,overallHeight:n};draft.height=lowerBodyHeight(draft);
    if(draft.height<200||draft.height>3000)throw Error('Проверьте высоту корпуса с учётом опор и антресоли.');
    surroundLayout(draft);c.fields=draft;
   });
   number(fields,'Глубина ЛДСП, мм',f.depth,200,1200,n=>{surroundLayout({...f,depth:n});f.depth=n;});
   if(row.cabinets.length>1){
    const tools=node('div');tools.className='wardrobe-row-actions';
    tools.append(node('small','По выбранному шкафу · верх '+(box.height+(f.elevation??0))+' мм, общая глубина '+box.depth+' мм'));
    for(const [key,title] of [['height','Выровнять ряд по высоте'],['depth','Выровнять ряд по глубине']])
     tools.append(button(title,()=>this.action(()=>alignWardrobes(row,this.selected,key))));
    editor.append(tools);
   }
   const mode=frontMode(c.fields.front);
   select(fields,'Раскладка фасадов',mode==='custom'?[...layouts,['custom','По выбранной полке']]:layouts,mode,v=>setLayout(c,v));
   if(f.front){
    const settings=node('div'),warning=node('small');settings.className='wardrobe-row-fields';
    const ui={fields:f,form:editor,select,output:warning,render:()=>{},changed:()=>{
     c.fields=ui.fields;c.autoFront=false;this.render();
    }};
    editor.append(settings,warning);
    try{
     if(rowFrontMode(mode))rowControls(ui,f.front,settings);
     if(f.front.division)doorSettings(ui,f.front,settings);
     ui.previewBuilt={doors:baseWardrobeDoors(rowSpec(f))};
    }catch(error){warning.textContent=error.message;}
    frontWidthControls(ui,f.front,editor);
   }
   const remove=button('Убрать из ряда',()=>this.action(()=>{row.cabinets.splice(this.selected,1);this.selected=Math.max(0,Math.min(this.selected,row.cabinets.length-1));}));
   alignmentControls(editor,f,({fields,section,shelf})=>{
    const draft={...c,fields};
    if(c.pendingLayout)setLayout(draft,c.pendingLayout);
    if(draft.fields.front?.division&&draft.fields.front.division.axisMm==null)Object.assign(draft.fields.front.division,{section,shelf});
    c.fields=validateAlignment(draft.fields);c.autoFront=draft.autoFront;delete c.pendingLayout;this.render();
   });
   const backs=node('section');backs.className='wardrobe-back-fit';
   const id=c.materials?.backMaterialId;
   backFitControls(backs,f,this.app.adapter.material?.(id)??(id?{variant_id:id}:null),index=>this.action(()=>{
    if(index==null)delete f.backDivider;else f.backDivider=index;
   }));
   editor.append(backs,remove);
   rowPullControls(this,editor);
  }
  this.status=node('p');this.status.setAttribute('role','status');body.append(this.status);
  const footer=node('div');footer.className='assistant-footer';
  const apply=button('Применить ряд',()=>this.apply(false)),edit=button('Применить ряд и открыть шкаф',()=>this.apply(true));
  apply.className='assistant-primary';apply.disabled=edit.disabled=!c||free<0;footer.append(apply,edit);dialog.append(footer);
  dialog.scrollTop=previousScroll;
 }
 apply(edit){
  try{
   if(this.dialog.querySelector('[data-pending-widths]'))throw Error('Нажмите «Применить ширины» перед применением ряда.');
   const plan=prepareWardrobeRow(this.app.adapter,this.row,this.row.cabinets[this.selected].id);
   if(!this.app.interaction.change('Ряд шкафов',()=>applyAssistantPlan(this.app.adapter,plan)))return;
   this.dialog.close();this.app.scene.cabinetSelection=plan.items[0].assistant_carcass.group_id;
   this.app.sync();this.app.scene.fit('selected');this.app.adapter.status('Ряд шкафов размещён.');
   if(edit)this.wizard.open('update');
  }catch(error){this.status.textContent=error.message;}
 }
 dispose(){this.placement.dispose();this.dialog.remove();this.launch.remove();}
}
