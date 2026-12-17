import {isKitchenPenal,kitchenTrimAnchor,kitchenTrimAnchorId,kitchenTrimDatums,kitchenTrimPieces,putKitchenTrim,sameKitchenTrim} from './kitchen-trims.mjs';
import {sceneCapacity} from './kitchen-workshop.mjs';

const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
function button(text,run){
  const b=el('button',text);b.type='button';b.className='secondary';b.onclick=run;return b;
}

function trimDiagram(side,mount){
  const wall=mount==='wall',left=side==='left',edge=left?100:260;
  const canvas=el('canvas');canvas.width=720;canvas.height=204;canvas.className='ai-span kitchen-trim-diagram';
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label','Вид сверху · '+(wall?'добор между модулем и стеной':'накладная планка вдоль боковины')+' · '+(left?'слева':'справа'));
  const ctx=canvas.getContext('2d');if(!ctx)return canvas;
  ctx.scale(2,2);
  const rect=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
  rect('#edf3ee',100,16,160,63);
  ctx.strokeStyle='#4b6a5a';ctx.strokeRect(100,16,160,63);
  rect('#2b6b50',left?edge-(wall?48:12):edge,wall?67:16,wall?48:12,wall?12:68);
  if(wall){
    rect('#568671',left?edge-48:edge,54,48,12);
    rect('#93b6a4',left?edge-12:edge,18,12,35);
    const at=edge+(left?-48:48);
    rect('#799083',at-(left?3:0),16,3,68);
    ctx.fillStyle='#254638';ctx.font='12px system-ui';ctx.textAlign=left?'right':'left';
    ctx.fillText('Стена',at+(left?-8:8),44);
  }
  ctx.fillStyle='#254638';ctx.font='13px system-ui';ctx.textAlign='center';
  ctx.fillText('Корпус',180,49);ctx.fillText('Фасад',180,96);
  return canvas;
}

export class KitchenTrimUI{
  constructor(app){
    this.app=app;this.dialog=el('dialog');this.dialog.id='kitchen-trim-dialog';this.dialog.setAttribute('aria-labelledby','kitchen-trim-title');
    const header=el('header'),title=el('h2','Торцевые планки');title.id='kitchen-trim-title';
    header.append(title,button('Закрыть',()=>this.dialog.close()));
    this.form=el('form');this.form.onsubmit=e=>{e.preventDefault();this.apply();};
    this.side=el('select');this.side.add(new Option('Слева','left'));this.side.add(new Option('Справа','right'));
    const label=el('label','Сторона при взгляде на фасад');label.append(this.side);this.form.append(label);
    this.side.onchange=()=>this.load();
    this.fields=el('div');this.fields.className='ai-kitchen-grid';this.form.append(this.fields);
    this.status=el('p');this.status.setAttribute('role','status');
    const footer=el('footer'),save=el('button','Применить');save.type='submit';save.className='primary';
    this.removeButton=button('Удалить планку',()=>this.remove());footer.append(save,this.removeButton);
    this.form.append(this.status,footer);this.dialog.append(header,this.form);document.body.append(this.dialog);
    this.openButton=button('Фальшпланка слева',()=>this.open('left'));this.openButton.id='kitchen-trim-open';
    this.rightButton=button('Фальшпланка справа',()=>this.open('right'));this.rightButton.id='kitchen-trim-open-right';
    this.actions=el('div');this.actions.className='kitchen-trim-actions';
    this.actions.append(this.openButton,this.rightButton);
    document.getElementById('item-title').after(this.actions);
  }
  get adapter(){return this.app.adapter;}
  get anchor(){return kitchenTrimAnchor(this.adapter.items,this.id);}
  sync(){this.actions.hidden=!kitchenTrimAnchorId(this.adapter.selected);}
  open(side){
    const selected=this.adapter.selected;
    this.id=kitchenTrimAnchorId(selected);if(!this.anchor)return;
    this.tier=selected.kitchen_trim?.tier??(isKitchenPenal(this.anchor)?'tall':'body');
    this.side.value=side??selected.kitchen_trim?.side??'left';this.load();if(!this.dialog.open)this.dialog.showModal();
  }
  load(){
    const key={cabinet_id:this.id,side:this.side.value,tier:this.tier};
    const saved=this.adapter.items.find(it=>it.kitchen_trim&&!it.kitchen_trim.component&&sameKitchenTrim(it.kitchen_trim,key)&&(it.kitchen_trim.part??0)===0);
    this.saved=saved;
    const anchor=this.anchor,datum=kitchenTrimDatums(anchor,this.side.value,this.adapter.items,this.adapter.room);
    this.settings={...key,mount:'overlay',height_mm:null,width_mm:50,projection_mm:18,start:'plinth',...saved?.kitchen_trim,tier:this.tier};
    this.joints=(saved?.kitchen_trim?.joints_mm??[]).join(', ');
    this.style={blank_thickness_mm:saved?.blank_thickness_mm??18,blank_edge_thickness_mm:saved?.blank_edge_thickness_mm??1,
      blank_edge_code:saved?.blank_edge_code??'1111',
      body_variant_id:saved?.body_variant_id??anchor.assistant_carcass?.spec.kitchenMaterials?.body??anchor.body_variant_id??globalThis.MF_FURNITURE_CORE.DEFAULT_MATERIALS.body_variant_id};
    this.fullGap=this.settings.width_mm===null;this.width=this.settings.width_mm??50;
    this.status.textContent='';this.datum=datum;this.render();
  }
  render(){
    const s=this.settings,style=this.style,g=this.fields;g.replaceChildren();this.removeButton.hidden=!this.saved;
    const field=(title,input)=>{const label=el('label',title);label.append(input);g.append(label);return label;};
    const choice=(title,name,values,value,change)=>{
      const input=el('select');input.name=name;
      for(const [key,text]of values)input.add(new Option(text,key));
      input.value=value;input.onchange=()=>change(input.value);field(title,input);return input;
    };
    const number=(title,name,value,min,max,step,change)=>{
      const input=el('input');Object.assign(input,{type:'number',name,value,min,max,step});
      input.oninput=()=>change(input.value===''?null:input.valueAsNumber);field(title,input);return input;
    };
    choice('Установка','mount',[['overlay','На боковину'],['wall','Двойной добор до стены']],s.mount,v=>{s.mount=v;this.render();});
    if(isKitchenPenal(this.anchor)||this.datum.mezz){
      const tiers=[['body','По корпусу'],...(isKitchenPenal(this.anchor)?[['tall','На всю высоту пенала']]:[]),
        ...(this.datum.mezz?[['mezzanine','По антресоли']]:[])];
      choice('Участок планки','tier',tiers,this.tier,v=>{this.tier=v;this.load();});
    }
    if(s.tier==='tall'){
      const preview=el('output');preview.setAttribute('aria-live','polite');
      const showPieces=()=>{
        const bottom=Math.round(this.datum.floor+(s.start==='floor'?0:this.datum.plinth)),top=Math.round(this.datum.top);
        try{preview.textContent=kitchenTrimPieces(bottom,top,this.jointNumbers(),this.datum.mezz?Math.round(this.datum.bodyTop):null)
          .map(({height})=>height+' мм').join(' + ');}
        catch(error){preview.textContent=error.message;}
      };
      choice('Начало планки','start',[['plinth','От верха цоколя'],['floor','От чистового пола']],s.start??'plinth',v=>{s.start=v;showPieces();});
      const joints=el('input');Object.assign(joints,{type:'text',name:'joints',value:this.joints,placeholder:'Автоматически'});
      joints.oninput=()=>{this.joints=joints.value;showPieces();};
      field('Отметки стыков от пола, мм (через запятую)',joints);g.append(preview);showPieces();
    }else{
      const height=number('Высота, мм','height',s.height_mm??'',100,3000,1,n=>s.height_mm=n);
      height.placeholder=String(s.tier==='mezzanine'?this.datum.mezz.height:this.datum.height);
    }
    g.append(trimDiagram(s.side,s.mount));
    if(s.mount==='wall'){
      const note=el('small','Две планки по '+style.blank_thickness_mm+' мм одна за другой. Стойка глубиной 80 мм примыкает к боковине.');note.className='ai-span';g.append(note);
      const fit=el('input');fit.type='checkbox';fit.checked=this.fullGap;fit.name='fitToWall';
      fit.onchange=()=>{this.fullGap=fit.checked;this.render();};
      field('По зазору до стены ('+Math.max(0,Math.floor(this.datum.gap*2)/2)+' мм)',fit);
      const width=number('Ширина добора, мм','width',this.width,40,1200,.5,n=>this.width=n);
      width.disabled=this.fullGap;width.required=!this.fullGap;
    }else{
      number('Выступ за передний торец корпуса, мм','projection',s.projection_mm,0,300,1,n=>s.projection_mm=n).required=true;
    }
    choice('Толщина плиты, мм','thickness',[16,18,19,22,25].map(n=>[n,n]),style.blank_thickness_mm,v=>{
      style.blank_thickness_mm=Number(v);style.body_variant_id=null;this.render();
    });
    choice('Толщина ПВХ, мм','edgeThickness',[.4,.8,1,2,3].map(n=>[n,n]),style.blank_edge_thickness_mm,v=>style.blank_edge_thickness_mm=Number(v));
    const edges=el('fieldset');edges.className='mf-blank-edges ai-span';edges.append(el('legend','Кромка по торцам'));
    for(const [index,title]of [s.mount==='wall'?'Правый':'Передний',s.mount==='wall'?'Левый':'Задний','Нижний','Верхний'].entries()){
      const input=el('input');input.type='checkbox';input.checked=style.blank_edge_code[index]==='1';
      const label=el('label');label.append(input,el('span',title));edges.append(label);
      input.onchange=()=>{const bits=style.blank_edge_code.split('');bits[index]=input.checked?'1':'0';style.blank_edge_code=bits.join('');};
    }
    g.append(edges);
    this.app.aiKitchen.picker(g,'Материал планки',style.body_variant_id,style.blank_thickness_mm,
      id=>style.body_variant_id=id,()=>this.render(),'Выберите материал');
  }
  jointNumbers(){return this.joints.trim()?this.joints.trim().split(/[\s,;]+/).map(Number):[];}
  apply(){
    if(!this.form.reportValidity())return;
    const s=this.settings,{part,...values}=s,settings={...values,width_mm:s.mount==='wall'&&!this.fullGap?this.width:null,projection_mm:s.mount==='wall'?0:s.projection_mm,
      ...(s.tier==='tall'?{joints_mm:this.jointNumbers(),height_mm:null}:{joints_mm:null,start:null})};
    try{
      const {item,next}=putKitchenTrim(this.adapter,settings,this.style);
      if(!sceneCapacity(next))throw Error('Достигнут предел деталей и модулей проекта.');
      if(this.app.interaction.change('Кухонная планка',()=>{
        this.adapter.state.items=next;this.adapter.select(item.item_id);this.adapter.notify();
      })){
        this.dialog.close();this.app.workspace.panel('right',true);
      }
    }catch(error){this.status.textContent=error.message;}
  }
  remove(){
    if(!this.saved)return;
    if(this.app.interaction.change('Удалить кухонную планку',()=>this.adapter.remove(this.saved.item_id)))this.dialog.close();
  }
  dispose(){this.actions.remove();this.dialog.remove();}
}
