import {applyAssistantPlan,prepareAssistantPlan} from './assistant-model.mjs';
import {DEFAULT_MATERIALS} from './furniture-core.mjs';
import {applyKitchenLayout,quickKitchenLayouts} from './kitchen-layouts.mjs?v=20261212-smart-wall';
import {startKitchenPlanning,currentKitchenSetup} from './kitchen-planning.mjs';
import {kitchenRowSpace} from './kitchen-row-space.mjs';
import {shelfCapacity} from './shelf-levels.mjs';
import {resizePhotoBody} from './photo-dimensions.mjs';
import {roomError,roomReady} from './room-plan.mjs';
import {newWardrobe,wardrobeSpec} from './wardrobe-questionnaire.mjs';
import {kitchenWallRange,readQuickIntake,wardrobeRanges} from './quick-intake.mjs';

const fields=[
  ['width','Ширина',...wardrobeRanges.width],
  ['height','Высота',...wardrobeRanges.height],
  ['depth','Глубина',...wardrobeRanges.depth]
];
const node=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const button=(text,handler)=>Object.assign(node('button',text),{type:'button',onclick:handler});
function layoutLabel(plan){
  if(plan.lower[0].tall)return 'С пеналом · Шуфляды '+plan.lower.find(m=>m.hob).width+' мм';
  if(plan.key.startsWith('working-'))return 'Рабочая · Посудомойка '+plan.lower.find(m=>m.id==='base-dishwasher').width+' мм';
  return plan.title;
}
function showLayout(root,plan){
  root.replaceChildren();
  if(!plan)return;
  const rows=node('div');rows.className='quick-layout-rows';
  rows.classList.toggle('long',plan.lower.length>6);
  rows.append(node('small','Слева направо'),node('strong','Верхний ряд'),node('strong','Нижний ряд'));
  for(const [index,units] of [plan.upper,plan.lower].entries()){
    const band=node('div');band.className='kitchen-layout-band';
    band.setAttribute('aria-label',index?'Нижний ряд':'Верхний ряд');
    units.forEach((unit,i)=>{
      const cell=node('span',unit?unit.label:plan.lower[i].hob?'Вытяжка':'Пенал');
      cell.style.flexGrow=plan.lower[i].width;cell.classList.toggle('empty',!unit);
      if(unit)cell.append(node('b',String(unit.width)));
      band.append(cell);
    });
    rows.append(band);
  }
  root.append(rows,node('small','Доборы слева и справа · '+plan.left+' и '+plan.right+' мм'));
}
function size(label,min,max){
  const input=Object.assign(node('input'),{type:'number',min,max,step:1});
  const wrap=node('label',label+' в мм');wrap.append(input);
  return {input,wrap};
}

export function quickWardrobeDimensions(measured){
  const defaults=newWardrobe();
  const missing=fields.find(([key])=>measured[key]==null);
  const dimensions=Object.fromEntries(fields.map(([key])=>[key,measured[key]??defaults[key]]));
  const sections=Math.ceil(dimensions.width/1000);
  const body=resizePhotoBody(defaults,dimensions,'finished');
  const count=Math.min(3,shelfCapacity(body.height-2*defaults.thickness,defaults.thickness));
  const spec=wardrobeSpec({...defaults,...body,sections,sectionShelves:Array(sections).fill(count),clearLayout:true});
  return {spec,dimensions,assumption:missing?missing[1]+' '+dimensions[missing[0]]+' мм':''};
}

export class QuickEstimate {
  constructor(app){
    this.app=app;
    const dialog=this.dialog=node('dialog');
    dialog.className='kitchen-row-dialog quick-estimate-dialog';
    dialog.setAttribute('aria-labelledby','quick-estimate-title');
    const head=node('header'),title=node('h2','Быстрый расчёт');
    title.id='quick-estimate-title';
    head.append(title,button('Закрыть',()=>dialog.close()));
    const form=node('form'),product=node('select');
    product.add(new Option('Прямая кухня','kitchen'));
    product.add(new Option('Шкаф','wardrobe'));
    const productLabel=node('label','Что рассчитываем');productLabel.append(product);
    const wall=size('Длина стены A',...kitchenWallRange);
    const layout=node('section'),layoutLabelNode=node('label','Планировка'),choice=node('select'),preview=node('div');
    layout.className='quick-layout';preview.setAttribute('aria-live','polite');
    layoutLabelNode.append(choice);layout.append(layoutLabelNode,preview);
    let selectedPlan=null,chosenKey='';
    const wardrobe=node('fieldset');
    wardrobe.append(node('legend','Укажите хотя бы два габарита шкафа'));
    const dimensions=fields.map(([key,label,min,max])=>{
      const {input,wrap}=size(label,min,max);wardrobe.append(wrap);return [key,input];
    });
    const assumptions=node('p'),status=node('p'),submit=node('button','Создать черновик');
    status.setAttribute('role','alert');submit.type='submit';
    const updateLayout=()=>{
      const plans=quickKitchenLayouts(wall.input.valueAsNumber,selectedPlan,currentKitchenSetup(app.adapter)?.standards?.step);
      layout.hidden=product.value!=='kitchen'||!plans.length;
      if(layout.hidden)return;
      const current=chosenKey?plans.find(p=>p.key===chosenKey):plans[0];
      choice.replaceChildren(...plans.map(p=>new Option(layoutLabel(p),p.key)));
      if(!current)choice.prepend(new Option('Выберите другую планировку',''));
      choice.value=current?.key??'';
      if(current)selectedPlan=current;
      else status.textContent='Выбранная планировка не помещается. Измените длину стены или выберите другой вариант.';
      showLayout(preview,current);
    };
    choice.onchange=()=>{chosenKey=choice.value;status.textContent='';updateLayout();};
    wall.input.oninput=()=>{status.textContent='';updateLayout();};
    const refresh=()=>{
      const kitchen=product.value==='kitchen',room=app.adapter.room;
      wall.wrap.hidden=!kitchen;wall.input.disabled=!kitchen;wall.input.required=kitchen;
      wardrobe.hidden=kitchen;wardrobe.disabled=kitchen;
      updateLayout();
      const missing=dimensions.filter(([,input])=>!input.value);
      const defaultSize=missing.length===1?fields.find(([key])=>key===missing[0][0]):null;
      assumptions.textContent=kitchen?
        'Уточнить после замера: технику, коммуникации и материалы.'+
          (roomReady(room)?'':' Глубина помещения '+room.depth+' мм, потолок '+room.height+' мм взяты для черновика.'):
        (defaultSize?'Уточнить: '+defaultSize[1]+' '+newWardrobe()[defaultSize[0]]+' мм. ':
          missing.length?'Пропущенный габарит возьмём из стандартов. ':'')+'Наполнение, фасады и материалы можно уточнить в проекте.';
    };
    product.onchange=()=>{status.textContent='';refresh();};
    wardrobe.oninput=()=>{status.textContent='';refresh();};
    form.onsubmit=event=>{
      event.preventDefault();
      status.textContent='';
      try{
        const values=Object.fromEntries(dimensions.filter(([,input])=>input.value!=='').map(([key,input])=>[key,input.valueAsNumber]));
        if(product.value==='wardrobe'&&Object.keys(values).length<2)throw Error('Укажите хотя бы два габарита шкафа.');
        if(product.value==='kitchen'&&chosenKey&&!choice.value)throw Error('Выберите другую планировку');
        this.create(product.value,wall.input.valueAsNumber,values,this.fromHomepage,selectedPlan);
      }catch(error){status.textContent=error.message;}
    };
    form.append(productLabel,wall.wrap,layout,wardrobe,assumptions,status,submit);
    dialog.append(head,form);document.body.append(dialog);
    this.open=initial=>{
      this.fromHomepage=Boolean(initial);
      selectedPlan=null;chosenKey='';
      product.value=initial?.product??'kitchen';
      wall.input.value=initial?.values.wall??'';
      dimensions.forEach(([key,input])=>{input.value=initial?.values[key]??'';});
      status.textContent='';refresh();dialog.showModal();
    };
    dialog.addEventListener('close',()=>{this.fromHomepage=false;});
    this.buttons=[
      ['studio-first-module','studio-quick-estimate'],
      ['room-setup-apply','room-quick-estimate']
    ].map(([anchor,id])=>{
      const control=button('Быстрый расчёт',()=>this.open());
      control.id=id;control.className='secondary';
      document.getElementById(anchor).before(control);
      return control;
    });
    refresh();
  }
  sync(){
    const {app}=this,enabled=app.bridge.quickEstimateAccess()&&!app.adapter.items.length&&!app.workspace.isClient();
    for(const button of this.buttons)button.hidden=!enabled;
    if(!enabled&&this.dialog.open&&(!this.fromHomepage||app.adapter.items.length||!app.bridge.estimateAccess()))this.dialog.close();
  }
  async openHomepageDraft(){
    const intake=readQuickIntake(location.search),{app}=this;
    if(!intake||!app.bridge.estimateAccess())return;
    if(app.bridge.projectId()||app.adapter.items.length)await app.bridge.newProject();
    if(app.bridge.projectId()||app.adapter.items.length)return;
    const url=new URL(location.href);
    for(const key of ['quick','wall',...Object.keys(wardrobeRanges)])url.searchParams.delete(key);
    history.replaceState(history.state,'',url);
    this.open(intake);
  }
  dispose(){this.dialog.remove();this.buttons.forEach(button=>button.remove());}
  create(product,length,values,fromHomepage=false,selectedPlan=null){
    const {app}=this,a=app.adapter;
    const allowed=fromHomepage?app.bridge.estimateAccess():app.bridge.quickEstimateAccess()&&!app.workspace.isClient();
    if(a.items.length||!allowed)throw Error('Откройте пустой проект для быстрого расчёта.');
    const previous=a.room,measured=roomReady(previous),room={...previous,setup_complete:true};
    let draft,plans;
    const notes=['Черновик быстрого расчёта'];
    if(product==='kitchen'){
      plans=quickKitchenLayouts(length,null,currentKitchenSetup(a)?.standards?.step);
      if(!plans.length)throw Error('Укажите длину стены от 1600 до 6000 мм.');
      if(selectedPlan){
        if(selectedPlan.length!==length)throw Error('Проверьте длину стены.');
        plans=[selectedPlan];
      }
      if(previous.features?.length&&length!==previous.width)throw Error('Сначала скорректируйте длину стены в разделе «Комната», чтобы сохранить привязки.');
      room.width=length;
      if(!measured)notes.push('Уточнить глубину помещения '+room.depth+' мм и высоту потолка '+room.height+' мм.');
      notes.push('Уточнить модели техники, коммуникации и материалы.');
    }else{
      draft=quickWardrobeDimensions(values);
      if(!measured)room.height=Math.max(room.height,draft.dimensions.height);
      notes.push('Уточнить: '+[draft.assumption,'наполнение, фасады и материалы'].filter(Boolean).join(', ')+'.');
    }
    const error=roomError(room);if(error)throw Error(error);
    app.history.run('Черновик быстрого расчёта',()=>{
      a.state.room=room;
      a.state.production_note=[a.state.production_note,...notes].filter(Boolean).join('\n').slice(0,2500);
      if(plans){
        startKitchenPlanning(a);
        const row=kitchenRowSpace(a.items,room,'A','base');
        let error;
        for(const layout of plans){
          try{applyKitchenLayout(a,row,layout);return;}
          catch(failure){error=failure;}
        }
        throw error;
      }else{
        const proposal=prepareAssistantPlan(a,{action:'create',spec:draft.spec},
          {bodyMaterialId:DEFAULT_MATERIALS.body_variant_id});
        applyAssistantPlan(a,proposal);
      }
    });
    this.dialog.close();app.roomSetup.dialog.close();
    app.sync();app.scene.fit(plans?'kitchen':'selected');
    app.estimate.open();
  }
}
