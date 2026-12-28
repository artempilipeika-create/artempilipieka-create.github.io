import {FEATURES,ORIGINS,wallLength} from './room-plan.mjs';
import {nicheError,renderNiche} from './room-niche.mjs';
import {mountError,renderMounts} from './room-mounts.mjs';

const walls=['a','b','c','d'];
const maxLevels=8,maxOpenings=24;
const integer=(value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max;
const openingFeature=feature=>['door','window'].includes(feature.kind);
const activeWall=row=>row.levels.length||row.openings.length||row.photo||row.niche;

export function surveyContext(room){
  return JSON.stringify([room.width,room.depth,room.height,(room.features||[]).map(feature=>[
    feature.id,feature.kind,feature.wall,feature.offset,feature.elevation,feature.width,feature.height,
    feature.projection,feature.wall_gap,feature.mount_id,feature.mount_face,feature.socket_count,
  ])]);
}

export function reconcileMeasurements(measurements,features){
  const openings=new Map(features.filter(openingFeature).map(feature=>[feature.id,feature.wall]));
  const reassigned=measurements.walls.flatMap(wall=>wall.openings).filter(row=>openings.has(row.feature_id));
  const previous=new Map(measurements.walls.map(row=>[row.wall,row]));
  measurements.walls=walls.map(wall=>({wall,levels:previous.get(wall)?.levels||[],
    ...(previous.get(wall)?.niche?{niche:previous.get(wall).niche}:{}),
    photo:previous.get(wall)?.photo,openings:reassigned.filter(row=>openings.get(row.feature_id)===wall),
  })).filter(activeWall);
  delete measurements.confirmation;
}

export function openingClearSize(opening){
  return {width:Math.min(...opening.widths_mm),height:Math.min(...opening.heights_mm)};
}

export function measurementError(room){
  const survey=room.measurements;
  if(!survey)return '';
  const invalid=mountError(room);
  if(invalid)return invalid;
  const features=new Map((room.features||[]).filter(openingFeature).map(feature=>[feature.id,feature]));
  const seen=new Set();
  for(const entry of survey.walls){
    const span=wallLength(room,entry.wall),caption='Стена '+entry.wall.toUpperCase();
    if(entry.niche){
      const error=nicheError(room,entry.wall,entry.niche);
      if(error)return caption+' · '+error;
    }
    const offsets=entry.levels.map(point=>point.offset_mm);
    if(new Set(offsets).size!==offsets.length||offsets.some(value=>!integer(value,0,span)))
      return caption+' · Укажите разные положения точек в пределах стены.';
    if(entry.levels.some(({floor_delta_mm,ceiling_delta_mm})=>!integer(floor_delta_mm,-1000,1000)||
        !integer(ceiling_delta_mm,-1000,1000)||room.height+ceiling_delta_mm-floor_delta_mm<=0))
      return caption+' · Проверьте отметки пола и потолка.';
    for(const opening of entry.openings){
      const feature=features.get(opening.feature_id);
      if(!feature||feature.wall!==entry.wall||seen.has(feature.id))return caption+' · Проверьте привязку проёма.';
      seen.add(feature.id);
      if(opening.widths_mm.some(value=>!integer(value,1,span))||
          opening.heights_mm.some(value=>!integer(value,1,room.height-feature.elevation)))
        return caption+' · '+(feature.label||FEATURES[feature.kind][0])+' · Заполните все шесть размеров в пределах комнаты.';
    }
  }
  if(survey.confirmation){
    if(!survey.confirmation.measurer.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(survey.confirmation.measured_on))
      return 'Укажите имя замерщика и дату замера.';
    if(!survey.walls.some(wall=>wall.niche||wall.openings.length||wall.levels.length>=2)||survey.walls.some(wall=>wall.levels.length===1))
      return 'Для подтверждения заполните замер ниши, проёма или минимум две отметки перепада на стене.';
  }
  return '';
}

function node(tag,text){const element=document.createElement(tag);if(text!==undefined)element.textContent=text;return element;}
function button(text,action){return Object.assign(node('button',text),{type:'button',onclick:action});}
function field(parent,text,attributes,action){
  const label=node('label',text),field=Object.assign(node('input'),attributes);
  field.oninput=()=>action(field);label.append(field);parent.append(label);return field;
}
function localDate(){
  const date=new Date();
  return [date.getFullYear(),date.getMonth()+1,date.getDate()].map(value=>String(value).padStart(2,'0')).join('-');
}

async function preparePhoto(file){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Выберите JPEG, PNG или WebP.');
  const bitmap=await createImageBitmap(file),canvas=node('canvas');
  try{
    const context=canvas.getContext('2d',{alpha:false});
    for(const limit of [960,720,480,320]){
      const scale=Math.min(1,limit/Math.max(bitmap.width,bitmap.height));
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(bitmap,0,0,canvas.width,canvas.height);
      const photo=canvas.toDataURL('image/jpeg',.76);
      if(photo.startsWith('data:image/jpeg;base64,')&&photo.length<=120000)return photo;
    }
    throw Error('Не удалось подготовить фотографию замера.');
  }finally{bitmap.close();}
}

export class RoomSurveyEditor{
  constructor(setup){
    this.setup=setup;
    this.root=node('details');this.root.id='room-detailed-survey';
    this.root.append(node('summary','Подробный замер стен и проёмов'));
    this.content=node('div');this.root.append(this.content);setup.dimensions.append(this.root);
  }
  open(room){
    this.data=room.measurements||{walls:[]};this.context=surveyContext(room);this.wall=this.data.walls.find(row=>row.niche)?.wall??'a';
    this.confirmed=Boolean(this.data.confirmation);this.measurer=this.data.confirmation?.measurer||'';
    this.date=this.data.confirmation?.measured_on||localDate();this.pending=false;this.photoRequest=0;
    this.root.open=this.data.walls.length>0||!!this.data.mounts?.length;
    this.render();
  }
  update(room){
    const next=surveyContext(room);
    if(next===this.context)return;
    this.context=next;reconcileMeasurements(this.data,room.features||[]);this.changed();this.render();
  }
  changed(){
    this.confirmed=false;
    if(this.confirmInput)this.confirmInput.checked=false;
  }
  collect(){
    if(this.pending)throw Error('Дождитесь загрузки фотографии замера.');
    const values=this.data.walls.filter(activeWall);
    const mounts=this.data.mounts;
    if(!values.length&&!this.confirmed&&!this.data.contour&&!mounts?.length)return undefined;
    return {walls:values,...(mounts?.length?{mounts}:{}),...(this.data.contour?{contour:this.data.contour}:{}),...(this.confirmed?{confirmation:{measurer:this.measurer,measured_on:this.date}}:{})};
  }
  wallData(){
    let data=this.data.walls.find(row=>row.wall===this.wall);
    if(!data){data={wall:this.wall,levels:[],openings:[]};this.data.walls.push(data);}
    return data;
  }
  async attachPhoto(file,wall){
    const request=++this.photoRequest,session=this.data;
    this.pending=true;
    try{
      const photo=await preparePhoto(file);
      if(this.data!==session||request!==this.photoRequest||!this.setup.dialog.open)return;
      let target=session.walls.find(row=>row.wall===wall);
      if(!target){target={wall,levels:[],openings:[]};session.walls.push(target);}
      target.photo=photo;this.changed();this.setup.error('');this.render();
    }catch(error){if(this.data===session&&request===this.photoRequest)this.setup.error(error.message);}
    finally{if(this.data===session&&request===this.photoRequest)this.pending=false;}
  }
  render(){
    const content=this.content,wall=this.wall,room=this.setup.readDimensions(),data=this.wallData();
    content.replaceChildren();
    const label=node('label','Стена замера'),select=node('select');
    for(const wall of walls){const option=node('option','Стена '+wall.toUpperCase());option.value=wall;select.append(option);}
    select.value=this.wall;select.onchange=()=>{this.wall=select.value;this.render();};label.append(select);content.append(label);
    renderNiche(this,content,room,data);
    renderMounts(this,content,{...room,measurements:this.data});
    content.append(node('h4','Перепады пола и потолка'),node('p','Запишите отметки в нескольких точках. Отступ — от '+ORIGINS[wall]+'. Плюс — выше исходного уровня, минус — ниже.'));
    for(const [index,point]of data.levels.entries()){
      const row=node('fieldset');row.className='room-survey-card';row.append(node('legend','Точка '+(index+1)));
      const grid=node('div');grid.className='room-feature-grid';row.append(grid);
      for(const [key,text,min,max]of [['offset_mm','Отступ, мм',0,wallLength(room,wall)],['floor_delta_mm','Отметка пола, мм',-1000,1000],['ceiling_delta_mm','Отметка потолка, мм',-1000,1000]]){
        field(grid,text,{type:'number',step:1,min,max,value:point[key]??''},input=>{point[key]=input.valueAsNumber;this.changed();});
      }
      row.append(button('Удалить точку',()=>{data.levels.splice(index,1);this.changed();this.render();}));content.append(row);
    }
    const addLevel=button('Добавить точку перепада',()=>{
      data.levels.push({offset_mm:null,floor_delta_mm:null,ceiling_delta_mm:null});this.changed();this.render();
    });
    addLevel.disabled=data.levels.length>=maxLevels;content.append(addLevel,node('h4','Проёмы'));
    const openings=room.features.filter(feature=>openingFeature(feature)&&feature.wall===wall);
    for(const feature of openings){
      const row=data.openings.find(opening=>opening.feature_id===feature.id),name=feature.label||FEATURES[feature.kind][0];
      if(!row){
        const add=button('Добавить замер · '+name,()=>{
          data.openings.push({feature_id:feature.id,widths_mm:[null,null,null],heights_mm:[null,null,null]});this.changed();this.render();
        });
        add.disabled=data.openings.length>=maxOpenings;content.append(add);continue;
      }
      const group=node('fieldset');group.className='room-survey-card';group.append(node('legend',name));
      const grid=node('div');grid.className='room-feature-grid';group.append(grid);
      for(const [key,labels,max]of [['widths_mm',['Ширина сверху','Ширина посередине','Ширина снизу'],wallLength(room,wall)],
        ['heights_mm',['Высота слева','Высота посередине','Высота справа'],room.height-feature.elevation]]){
        labels.forEach((text,index)=>field(grid,text+', мм',{type:'number',min:1,max,step:1,value:row[key][index]??''},
          input=>{row[key][index]=input.valueAsNumber;this.changed();updateSize();}));
      }
      const size=node('p'),updateSize=()=>{
        const values=[...row.widths_mm,...row.heights_mm];
        const clear=openingClearSize(row);
        size.textContent=values.every(value=>integer(value,1,12000))?`Минимальный просвет ${clear.width} × ${clear.height} мм`:'';
      };
      updateSize();group.append(size,button('Применить минимальные габариты к плану',()=>{
        const values=[...row.widths_mm,...row.heights_mm],r=this.setup.readDimensions();
        if(!values.every(value=>integer(value,1,12000))){this.setup.error('Сначала заполните все шесть размеров проёма.');return;}
        const clear=openingClearSize(row);
        if(feature.offset+clear.width>wallLength(r,wall)||feature.elevation+clear.height>r.height){
          this.setup.error('Измеренный проём выходит за габарит помещения.');return;
        }
        Object.assign(feature,clear);this.setup.equipment.render(feature.id);this.setup.error('');this.setup.preview();
      }),button('Удалить точки проёма',()=>{data.openings=data.openings.filter(value=>value!==row);this.changed();this.render();}));
      content.append(group);
    }
    if(!openings.length)content.append(node('p','Добавьте окно или дверь на этой стене в разделе «Окна, двери и оборудование».'));
    const photo=field(content,'Фото стены '+wall.toUpperCase(),{type:'file',accept:'image/jpeg,image/png,image/webp'},input=>{
      if(input.files[0])this.attachPhoto(input.files[0],wall);
    });
    if(data.photo){
      const image=Object.assign(node('img'),{src:data.photo,alt:'Фото замера стены '+wall.toUpperCase()});
      photo.parentElement.after(image,button('Убрать фото со стены '+wall.toUpperCase(),()=>{delete data.photo;this.changed();this.render();}));
    }
    content.append(node('h4','Подтверждение замера'));
    const sign=node('div');sign.className='room-feature-grid';content.append(sign);
    field(sign,'Замерщик',{maxLength:120,value:this.measurer},input=>{this.measurer=input.value;this.changed();});
    field(sign,'Дата замера',{type:'date',value:this.date},input=>{this.date=input.value;this.changed();});
    this.confirmInput=field(content,'Замерщик подтвердил размеры',{type:'checkbox',checked:this.confirmed},input=>{this.confirmed=input.checked;});
  }
}
