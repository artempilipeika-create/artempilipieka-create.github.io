// R04 presentation controls only. All positions are derived from the scene in millimetres.
export const windowLight=Object.freeze({
 day:{sky:'#fcfaff',ground:'#c1b6a8',hemi:1.03,exposure:1.055,key:'#fff4e6',sun:1.75,fill:'#e0eaff',fillPower:.63,environment:.78},
 studio:{sky:'#ffffff',ground:'#d8d1c5',hemi:1.22,exposure:1.09,key:'#fffef7',sun:1.15,fill:'#f3f5ff',fillPower:.49,environment:.81},
 dusk:{sky:'#b6c8ef',ground:'#99714b',hemi:.66,exposure:1.16,key:'#ffdab8',sun:.68,fill:'#baceff',fillPower:.52,environment:.44}
});
const defaults={mode:'day',shadow:54,power:0,kelvin:3500,exposure:100};
const tones={2700:'#ffbf77',3500:'#ffdaa5',4000:'#ffead2'};
export function strips(items,elevation){
 const spans=[];
 for(const item of items){
  const model=item.assistant_carcass?.spec?.kitchenModel;
  if(model==='wall-loft'||!(item.module_type==='wall_cabinet'||model?.startsWith('wall-')))continue;
  const y=elevation(item),angle=(item.rotation||0)*Math.PI/180;
  if(y<1000||item.width<=0)continue;
  const c=Math.round(Math.cos(angle)),s=Math.round(Math.sin(angle));
  const x=item.x*c+item.z*s,z=-item.x*s+item.z*c+item.depth/2-55;
  spans.push({c,s,y,z,start:x-item.width/2,end:x+item.width/2});
 }
 // Do not bridge gaps such as a window or a tall appliance.
 const runs=[];
 spans.sort((a,b)=>a.start-b.start);
 for(const a of spans){
  const r=runs.find(b=>b.c===a.c&&b.s===a.s&&Math.abs(b.y-a.y)<2&&Math.abs(b.z-a.z)<3&&a.start<=b.end+3);
  if(r)r.end=Math.max(r.end,a.end);else runs.push(a);
 }
 return runs;
}
export function workLights(T,root,items,setting,layer,elevation,scale){
 const enabled=layer==='all'&&setting?.power>0;
 const runs=enabled?strips(items,elevation):[];
 const key=JSON.stringify([runs,setting?.kelvin,setting?.power]);
 if(root.userData.key===key)return;
 root.userData.key=key;
 for(const light of root.children)light.dispose?.();
 root.clear();
 if(!runs.length)return;
 // Bounded number of downlights, one reusable shader configuration per count.
 const budget=6,total=runs.reduce((v,r)=>v+r.end-r.start,0);
 let remaining=budget;
 runs.sort((a,b)=>(b.end-b.start)-(a.end-a.start));
 for(const [index,r] of runs.entries()){
  if(!remaining)break;
  const length=r.end-r.start;
  const count=Math.max(1,Math.min(remaining-(runs.length-index-1),Math.ceil(length/670),Math.round(length/total*budget)));
  for(let i=0;i<count;i++){
   const t=r.start+length*(i+.5)/count;
   const x=(t*r.c-r.z*r.s)*scale,z=(t*r.s+r.z*r.c)*scale;
   const y=(r.y-16)*scale;
   const light=new T.SpotLight(tones[setting.kelvin],setting.power*.007*Math.min(1.3,length/count/550),1.35,1.14,.86,1.35);
   light.position.set(x,y,z);light.target.position.set(x,y-.7,z);
   root.add(light,light.target);
  }
  remaining-=count;
 }
}

export function lightPanel(app){
 const node=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
 const launch=node('button','☼'),panel=node('section'),camera=document.querySelector('.studio-camera');
 launch.type='button';launch.title='Свет и материалы';launch.setAttribute('aria-label',launch.title);launch.id='forest-sun';
 panel.id='forest-light';panel.setAttribute('popover','auto');panel.setAttribute('aria-label',launch.title);
 camera.append(launch);document.body.append(panel);
 const heading=node('div'),close=node('button','×');
 close.type='button';close.setAttribute('aria-label','Закрыть свет и материалы');
 heading.append(node('strong',launch.title),close);panel.append(heading);
 const fields={},note=node('small'),peek=node('div'),material=document.getElementById('material-appearance'),marker=document.createComment('material-control');
 const state=()=>app.adapter.state.displaySettings?.forestLight;
 function update(delta){
  if(app.workspace.isReadOnlyClient())return;
  app.history.run('Освещение сцены',()=>{
   const a=app.adapter,display={...a.state.displaySettings};
   if(delta)display.forestLight={...defaults,...state(),...delta};else delete display.forestLight;
   a.state.displaySettings=display;a.notify();
  });
  sync();
 }
 function choose(key,title,choices){
  const label=node('label',title),select=node('select');
  for(const [id,value] of choices)select.add(new Option(value,id));
  select.setAttribute('aria-label',title);fields[key]=select;label.append(select);panel.append(label);
  select.onchange=()=>update(key==='mode'?(select.value?{mode:select.value}:null):{[key]:Number(select.value)});
 }
 choose('mode','Освещение',[['','Как в комнате'],['day','Дневной свет'],['studio','Студия'],['dusk','Вечер']]);
 const readouts={};
 function range(key,title,min,max){
  const label=node('label',title),val=node('span'),input=node('input');input.type='range';input.min=min;input.max=max;
  input.setAttribute('aria-label',title);label.append(val,input);panel.append(label);
  fields[key]=input;readouts[key]=val;
  input.oninput=()=>{val.textContent=input.value+' %';};
  input.onchange=()=>update({[key]:Number(input.value)});
 }
 range('exposure','Экспозиция',70,140);range('shadow','Плотность теней',0,100);
 range('power','Подсветка под верхними шкафами',0,100);
 choose('kelvin','Температура подсветки',[[2700,'2700 К · тёплая'],[3500,'3500 К · мягкая'],[4000,'4000 К · нейтральная']]);
 const reset=node('button','Вернуть освещение комнаты');reset.type='button';reset.onclick=()=>update(null);
 panel.append(note,reset,peek);
 function sync(){
  launch.hidden=!!app.scene?.isFallback||app.workspace.isReadOnlyClient();
  if(launch.hidden&&panel.matches(':popover-open'))panel.hidePopover();
  if(!panel.matches(':popover-open'))return;
  const v=state()??{...defaults,mode:''};
  for(const [key,input] of Object.entries(fields)){
   if(document.activeElement!==input||input.type!=='range')input.value=v[key];
   if(readouts[key])readouts[key].textContent=input.value+' %';
  }
  note.textContent='Подсветка видна под навесными модулями в режиме «Все модули». В смету она не добавляется.';
  if(material){
   if(!peek.contains(material)){material.before(marker);peek.append(material);}
   material.open=true;app.materialAppearance.sync();
  }
 }
 launch.onclick=()=>{panel.togglePopover();sync();};
 close.onclick=()=>panel.hidePopover();
 panel.ontoggle=()=>{
  if(!panel.matches(':popover-open')&&marker.isConnected)marker.replaceWith(material);
 };
 return {sync,dispose(){if(marker.isConnected)marker.replaceWith(material);launch.remove();panel.remove();}};
}

