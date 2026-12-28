import {jointOptions} from './wardrobe-clearance.mjs';
import {jointText} from './joint-path.mjs';

const element=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const button=(text,onclick)=>Object.assign(element('button',text),{type:'button',className:'secondary',onclick});
const percent=n=>Number((n*100).toFixed(2)).toLocaleString('ru-RU')+' %';
export class JointOpening{
 constructor(app){
  this.app=app;this.root=element('details');this.root.className='mf-joint-opening';
  this.root.append(element('summary','Совместное движение'));
  this.area=element('div');this.root.append(this.area);
  this.selected=new Set();
 }
 sync(m,items){
  const scene=this.app.scene,state=m.joint,options=state?.moves??jointOptions(items,m);
  const root=this.area;
  root.replaceChildren();
  this.root.hidden=options.length<2;
  if(this.root.hidden)return;
  scene.onJointProgress=motion=>this.progress(motion);
  if(this.owner!==m.id){
   this.owner=m.id;this.root.open=false;
   const first=options.filter(v=>v.kind!=='door').slice(0,2);
   if(first.length<2)first.push(...options.filter(v=>v.kind==='door').slice(0,2-first.length));
   this.selected=new Set(first.map(row=>row.token));
  }
  if(!state){
   if(m.requested||[...m.vento.values(),...m.pullouts.values()].some(s=>s.target)){
    root.append(element('small','Сначала верните шуфляды и фурнитуру в исходное положение. Двери можно оставить под нужным углом.'));
    return;
   }
   root.append(element('small','Отметьте два или больше движения. Все пройдут одинаковую долю хода и остановятся вместе при первом контакте. Остальные фасады останутся на месте.'));
   const status=element('p');status.setAttribute('role','status');
   for(const option of options){
    const row=element('label'),input=element('input');
    input.type='checkbox';input.checked=this.selected.has(option.token);
    input.dataset.jointKey=option.token;
    input.onchange=()=>{
     if(input.checked)this.selected.add(option.token);else this.selected.delete(option.token);
     status.textContent='';
    };
    row.append(input,element('span',jointText(option,1)));
    root.append(row);
   }
   const run=button('Проверить вместе',()=>{
    try{
     if(!m.open||m.id!==this.owner)return;
     const keys=options.filter(row=>this.selected.has(row.token)).map(row=>row.token);
     const plan=scene.wardrobeChecks().joint(keys);
     m.beginJoint(plan,this.app.adapter.items,this.app.adapter.room);
     scene.onWardrobeChanged?.();scene.invalidate();
    }catch(error){status.textContent=error.message;}
   });
   run.dataset.jointStart='';root.append(run,status);
  }else{
   this.root.open=true;
   const {contact,limit}=state;
   const report=element('p',contact?'Остановка на '+percent(limit)+'. '+contact.moving+' · препятствие «'+contact.obstacle+'».':'По проверенным траекториям доступен весь ход.');
   report.dataset.contact=String(!!contact);report.setAttribute('role','status');
   this.meter=element('strong');
   const slider=element('input');this.range=slider;slider.type='range';slider.min=0;slider.max=limit;slider.step='any';
   slider.disabled=limit===0||!!state.finishing;
   slider.setAttribute('aria-label','Доля совместного движения');
   slider.oninput=()=>{m.seekJoint(slider.valueAsNumber,true);this.progress(m);scene.invalidate();};
   this.lines=options.map(()=>element('small'));
   const play=button('До конца хода',()=>{m.seekJoint(limit);scene.invalidate();});
   const back=button('К началу',()=>{m.seekJoint(0);scene.invalidate();});
   play.disabled=back.disabled=slider.disabled;
   const stop=button('Завершить проверку',()=>{
    m.finishJoint();stop.disabled=slider.disabled=play.disabled=back.disabled=true;scene.invalidate();
   });
   stop.disabled=!!state.finishing;
   root.append(report,this.meter,slider,...this.lines,back,play,stop);
   this.progress(m);
  }
  if(options.some(o=>o.kind==='vento'))root.append(element('small','У VENTO ось поворота оценочная. Сверьте ход по паспорту.'));
  if(options.some(o=>o.kind==='pullout'))root.append(element('small','Выдвижная фурнитура показана полным габаритом. Модели без заданного хода остаются неподвижными.'));
  root.append(element('small','Скорость условная. Проверка не меняет проект и присадку.'));
 }
 progress(m){
  if(!m.joint||!this.range||this.owner!==m.id)return;
  const {current,moves}=m.joint;
  this.meter.textContent='Ход · '+percent(current);
  this.range.value=current;
  this.range.setAttribute('aria-valuetext',percent(current));
  moves.forEach((v,i)=>{if(this.lines[i])this.lines[i].textContent=jointText(v,current);});
 }
}
