import {applyAssistantPlan} from './assistant-model.mjs';
import {readWardrobeRow,remainingWidth,appendWardrobe,equalWardrobes,prepareWardrobeRow,rowWalls,wallLength} from './wardrobe-row.mjs';
import {setRowFront} from './wardrobe-door-ui.mjs';
import {rowFrontMode} from './wardrobe-row-fronts.mjs';
import {doorShelfOptions} from './wardrobe-door-layout.mjs';
import {setSectionShelfCount} from './wardrobe-cells.mjs';

const node=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
const button=(label,fn)=>{const b=node('button',label);b.type='button';b.onclick=fn;return b;};
const layouts=[['none','Открытый шкаф'],['left','Одна · петли слева'],['right','Одна · петли справа'],['pair','Две в ряд'],
 ['triple','Три в ряд'],['four','Четыре в ряд'],['quad','Две сверху + две снизу']];
const frontMode=f=>!f?'none':!f.division?f.swing:f.division.scope==='all'&&f.division.above==='pair'&&f.division.below==='pair'?'quad':'custom';

function setLayout(entry,mode){
 const f=structuredClone(entry.fields);
 if(rowFrontMode(mode))setRowFront(f,mode);
 else if(mode==='none'){delete f.front;delete f.doorFittings;}
 else{
  const front={swing:mode==='quad'?'pair':mode,offset:f.front?.offset??90};
  if(frontMode(f.front)===mode)return;
  if(mode==='quad'){
   if(f.sectionShelves.every(n=>n===0))for(let i=0;i<f.sections;i++)setSectionShelfCount(f,i,1);
   const shelf=doorShelfOptions({...f,shelves:Math.max(...f.sectionShelves)},'all')[0]?.matches[0];
   if(!shelf)throw Error('Для стыка выберите в анкете полки из ЛДСП на общей высоте.');
   front.division={...shelf,scope:'all',above:'pair',below:'pair'};
   delete front.division.y;
  }
  f.front=front;delete f.doorFittings;
 }
 entry.fields=f;entry.autoFront=false;
}
function diagram(row,room,selected,choose){
 const band=node('div');band.className='wardrobe-row-diagram';band.setAttribute('aria-label','Расположение шкафов вдоль стены');
 const span=wallLength(room,row.wall);
 const gap=(n,cls)=>{if(n<=0)return;const g=node('span');g.className=cls;g.style.flexGrow=n/span;band.append(g);};
 gap(row.left,'row-allowance');
 for(const [i,c] of row.cabinets.entries()){
  const part=button('',()=>choose(i)),mode=frontMode(c.fields.front);
  part.style.flexGrow=c.fields.width/span;part.setAttribute('aria-label',c.name??'Шкаф '+(i+1));part.setAttribute('aria-pressed',String(i===selected));
  const cols={none:1,left:1,right:1,pair:2,triple:3,four:4,quad:2,custom:2}[mode]??1;
  const rows=mode==='quad'||mode==='custom'?2:1;
  part.style.gridTemplateColumns='repeat('+cols+',1fr)';part.style.gridTemplateRows='repeat('+rows+',1fr)';
  for(let k=0;k<cols*rows;k++)part.append(node('i'));
  band.append(part);
 }
 gap(remainingWidth(room,row),'row-free');gap(row.right,'row-allowance');
 return band;
}
export class WardrobeRowUI{
 constructor(wizard){
  this.wizard=wizard;this.app=wizard.app;
  this.dialog=node('dialog');this.dialog.id='wardrobe-row-dialog';this.dialog.className='assistant-wizard wardrobe-row-dialog';
  this.dialog.setAttribute('aria-labelledby','wardrobe-row-title');document.body.append(this.dialog);
  this.launch=button('Ряд шкафов',()=>this.open());this.launch.className='secondary';this.launch.id='planner-wardrobe-row';
  wizard.photoButton.before(this.launch);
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
 action(fn){
  try{fn();if(this.dialog.open)this.render();}catch(error){this.render();this.status.textContent=error.message;}
 }
 render(){
  const {row,dialog}=this,room=this.app.adapter.room;
  dialog.replaceChildren();
  const header=node('div');header.className='assistant-head';const title=node('h2','Ряд шкафов');title.id='wardrobe-row-title';
  header.append(title,button('Закрыть',()=>dialog.close()));dialog.append(header);
  const body=node('div');body.className='wardrobe-row-body';dialog.append(body);
  const placement=node('div');placement.className='wardrobe-row-fields';body.append(placement);
  const select=(parent,label,values,value,change)=>{
   const wrap=node('label',label),input=node('select');input.setAttribute('aria-label',label);
   for(const [key,title] of values)input.append(new Option(title,String(key)));
   input.value=String(value);input.onchange=()=>this.action(()=>change(input.value));wrap.append(input);parent.append(wrap);
  };
  const number=(parent,label,value,min,max,change)=>{
   const wrap=node('label',label),input=node('input');input.type='number';input.min=min;input.max=max;input.step=1;input.required=true;
   input.setAttribute('aria-label',label);input.value=value;
   input.onchange=()=>{if(!input.reportValidity()){input.value=value;return;}this.action(()=>change(input.valueAsNumber));};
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
  const choose=i=>{this.selected=i;this.render();};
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
  const c=row.cabinets[this.selected];
  if(c){
   const editor=node('fieldset'),fields=node('div');fields.className='wardrobe-row-fields';
   editor.append(node('legend','Параметры шкафа'),fields);body.append(editor);
   select(fields,'Выбранный шкаф',row.cabinets.map((cab,i)=>[i,(cab.name??'Шкаф '+(i+1))+' · '+cab.fields.width+' мм']),this.selected,i=>{this.selected=Number(i);});
   number(fields,'Ширина шкафа, мм',c.fields.width,200,2400,n=>{
    c.fields.width=n;if(c.autoFront)c.fields.front.swing=n<=603?'left':'pair';
   });
   const mode=frontMode(c.fields.front);
   select(fields,'Раскладка фасадов',mode==='custom'?[...layouts,['custom','По выбранной полке']]:layouts,mode,v=>setLayout(c,v));
   const remove=button('Убрать из ряда',()=>this.action(()=>{row.cabinets.splice(this.selected,1);this.selected=Math.max(0,Math.min(this.selected,row.cabinets.length-1));}));
   editor.append(remove);
  }
  this.status=node('p');this.status.setAttribute('role','status');body.append(this.status);
  const footer=node('div');footer.className='assistant-footer';
  const apply=button('Применить ряд',()=>this.apply(false)),edit=button('Применить ряд и открыть шкаф',()=>this.apply(true));
  apply.className='assistant-primary';apply.disabled=edit.disabled=!c||free<0;footer.append(apply,edit);dialog.append(footer);
 }
 apply(edit){
  try{
   const plan=prepareWardrobeRow(this.app.adapter,this.row,this.row.cabinets[this.selected].id);
   if(!this.app.interaction.change('Ряд шкафов',()=>applyAssistantPlan(this.app.adapter,plan)))return;
   this.dialog.close();this.app.scene.cabinetSelection=plan.items[0].assistant_carcass.group_id;
   this.app.sync();this.app.scene.fit('selected');this.app.adapter.status('Ряд шкафов размещён.');
   if(edit)this.wizard.open('update');
  }catch(error){this.status.textContent=error.message;}
 }
 dispose(){this.dialog.remove();this.launch.remove();}
}
