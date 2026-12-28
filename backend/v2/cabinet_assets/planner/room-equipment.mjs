import {FEATURES,WALLS,ORIGINS,dimensionsError,wallLength} from './room-plan.mjs';
import {reconcileSurvey} from './socket-editor.mjs';
import {REFRIGERATORS,floorEquipment} from './refrigerators.mjs';
const measured={
  sill:[1200,36,260,850],power_panel:[400,520,120,1100],pipe:[60,0,60,0],
  beam:[1200,250,300,-1],baseboard:[1200,80,18,0],coving:[1200,60,60,-1],
  stretch_ceiling:[1200,65,1200,-1],curtain_rail:[1200,80,150,-1],curtain:[1200,1900,160,50],
  switch:[82,82,12,900],column:[420,0,260,0]
};

// Presentation envelopes, editable to match the measured appliance or opening.
export const EQUIPMENT=Object.freeze({
  window:{width:1400,height:1300,projection:180,elevation:900},
  door:{width:900,height:2100,projection:0,elevation:0},
  radiator:{width:1000,height:600,projection:100,elevation:150},
  gas_cooker:{width:600,height:850,projection:600,elevation:0},
  gas_boiler:{width:420,height:720,projection:320,elevation:1400},
  water_heater:{width:450,height:850,projection:450,elevation:1300},
  ...Object.fromEntries(Object.entries(REFRIGERATORS).map(([kind,{width,height,projection,elevation}])=>[kind,{width,height,projection,elevation}]))
});
export function newEquipment(room,kind,id){
  if(!Object.hasOwn(EQUIPMENT,kind)&&!Object.hasOwn(measured,kind))throw Error('Unknown room equipment');
  const last=(room.features||[]).filter(f=>f.kind===kind).at(-1),wall=last?.wall||'a';
  if(Object.hasOwn(measured,kind)){
    const [width,h,projection,y]=measured[kind],height=h||room.height,ceiling=kind==='stretch_ceiling';
    const span=wallLength(room,wall);
    return {id,kind,wall,offset:0,width:ceiling?span:width,height,
      projection:ceiling?(['a','c'].includes(wall)?room.depth:room.width):projection,
      elevation:y<0?room.height-height:y,label:FEATURES[kind][0],notes:''};
  }
  const size={...EQUIPMENT[kind]};
  if(kind==='door')size.height=Math.min(size.height,room.height);
  size.elevation=Math.min(size.elevation,room.height-size.height);
  const next=last?last.offset+last.width+100:300;
  const offset=next+size.width<=wallLength(room,wall)?next:0;
  return {id,kind,wall,offset,...size,label:FEATURES[kind][0],notes:''};
}
const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
export class EquipmentEditor{
  constructor(setup){
    this.setup=setup;this.root=el('section');this.root.id='room-equipment';
    this.root.append(el('h3','Окна, двери и оборудование'),el('p','Укажите размеры по замеру. Ширина идёт вдоль выбранной стены, глубина — в комнату, высота от пола — до нижнего края.'));
    const choices=el('div');choices.className='room-equipment-choices';
    for(const kind of Object.keys(EQUIPMENT)){const add=el('button','＋ '+FEATURES[kind][0]);add.type='button';add.setAttribute('aria-label','Добавить в комнату: '+FEATURES[kind][0]);add.onclick=()=>this.add(kind);choices.append(add);}
    const extra=el('details'),buttons=el('div');buttons.className='room-equipment-choices';
    extra.append(el('summary','Дополнительные объекты по замеру'),buttons);
    for(const kind of Object.keys(measured)){
      const add=el('button','＋ '+FEATURES[kind][0]);add.type='button';
      add.setAttribute('aria-label','Добавить в комнату: '+FEATURES[kind][0]);add.onclick=()=>this.add(kind);buttons.append(add);
    }
    this.root.append(choices,extra);this.list=el('div');this.root.append(this.list);setup.dimensions.append(this.root);
  }
  add(kind){
    const s=this.setup,r=s.readDimensions(),error=dimensionsError(r);if(error){s.error(error);return;}
    if(r.features.length>=100){s.error('В комнате поддерживается до 100 объектов.');return;}
    const f=newEquipment(r,kind,kind+'-'+crypto.randomUUID());s.draft.features.push(f);reconcileSurvey(s.draft);
    s.error('');this.render(f.id);s.preview();this.list.lastElementChild?.scrollIntoView({block:'nearest'});
  }
  render(openId){
    this.list.replaceChildren();const s=this.setup,features=s.draft.features.filter(f=>Object.hasOwn(EQUIPMENT,f.kind)||Object.hasOwn(measured,f.kind));
    if(!features.length)this.list.append(el('p','Окна, двери и оборудование ещё не добавлены.'));
    for(const [index,f]of features.entries()){
      const label=FEATURES[f.kind][0],card=el('details');card.className='room-socket-card room-equipment-card';card.open=f.id===openId;
      const title=el('summary'),updateTitle=()=>title.textContent=`${index+1}. ${f.label||label} · стена ${f.wall.toUpperCase()}`;updateTitle();card.append(title);
      const grid=el('div');grid.className='room-feature-grid';card.append(grid);
      const wallLabel=el('label','Стена'),wall=el('select');wall.setAttribute('aria-label',`Стена, ${label} ${index+1}`);
      for(const [value,text]of Object.entries(WALLS)){const option=el('option',text);option.value=value;wall.append(option);}wall.value=f.wall;wallLabel.append(wall);grid.append(wallLabel);
      const nameLabel=el('label','Название'),name=el('input');name.value=f.label||'';name.maxLength=100;name.setAttribute('aria-label',`Название, ${label} ${index+1}`);name.oninput=()=>{f.label=name.value;updateTitle();};nameLabel.append(name);grid.append(nameLabel);
      let offsetCaption,offsetInput;
      if(f.kind==='door'){
        const label=el('label','Полотно двери'),choice=el('select');
        for(const [value,title] of [['','Только проём'],['start','Петли в начале проёма'],['end','Петли в конце проёма']])choice.add(new Option(title,value));
        choice.value=f.door_leaf?.hinge??'';
        choice.onchange=()=>{
          if(!choice.value)delete f.door_leaf;
          else f.door_leaf={angle:0,thickness:40,...f.door_leaf,hinge:choice.value};
          this.render(f.id);s.preview();
        };
        label.append(choice);grid.append(label);
        if(f.door_leaf)for(const [key,caption,min,max] of [['angle','Угол внутрь комнаты, °',0,180],['thickness','Толщина полотна, мм',1,300]]){
          const wrap=el('label',caption),input=Object.assign(el('input'),{type:'number',step:'1',min,max,value:f.door_leaf[key]});
          input.oninput=()=>{f.door_leaf[key]=input.valueAsNumber;s.preview();};
          wrap.append(input);grid.append(wrap);
        }
      }
      if(f.kind==='pipe'){
        const gap=el('label','Отступ трубы от стены, мм'),input=el('input');
        Object.assign(input,{type:'number',min:'0',max:'12000',step:'1',value:String(f.wall_gap??0)});
        input.oninput=()=>{f.wall_gap=input.valueAsNumber;s.preview();};
        gap.append(input);grid.append(gap);
      }
      for(const [key,text,min,max]of [['offset','Отступ от '+ORIGINS[f.wall],0,12000],['elevation','Высота нижнего края от пола',0,5000],['width','Ширина',1,12000],['height','Высота',1,5000],['projection',f.kind==='window'?'Выступ подоконника':'Глубина',f.kind==='window'?0:1,3000]]){
        if(f.kind==='door'&&key==='projection')continue;
        const l=el('label'),caption=el('span',text),input=el('input');if(key==='offset'){offsetCaption=caption;offsetInput=input;}
        Object.assign(input,{type:'number',min:String(min),max:String(key==='projection'&&f.kind==='stretch_ceiling'?12000:max),step:'1',value:String(f[key])});input.setAttribute('aria-label',`${text}, ${label} ${index+1}`);
        if(key==='elevation'&&(f.kind==='door'||floorEquipment(f.kind)))input.disabled=true;
        input.oninput=()=>{f[key]=input.value===''?NaN:Number(input.value);s.preview();};l.append(caption,input);grid.append(l);
      }
      wall.onchange=()=>{f.wall=wall.value;offsetCaption.textContent='Отступ от '+ORIGINS[f.wall];offsetInput.setAttribute('aria-label',`${offsetCaption.textContent}, ${label} ${index+1}`);updateTitle();s.preview();};
      const noteLabel=el('label','Примечание'),note=el('textarea');note.value=f.notes||'';note.maxLength=500;note.setAttribute('aria-label',`Примечание, ${label} ${index+1}`);note.oninput=()=>f.notes=note.value;noteLabel.append(note);card.append(noteLabel);
      const remove=el('button','Удалить: '+label);remove.type='button';remove.className='room-socket-remove';remove.onclick=()=>{
        if(s.draft.features.some(x=>x.mount_id===f.id)){s.error('Сначала перенесите или удалите розетки с этой колонны.');return;}
        s.draft.features=s.draft.features.filter(x=>x.id!==f.id);reconcileSurvey(s.draft);this.render();s.preview();
      };card.append(remove);this.list.append(card);
    }
  }
}
