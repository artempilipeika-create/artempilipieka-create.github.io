import {kitchenSamples} from './kitchen-samples.mjs';

const element=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const action=(text,onclick)=>Object.assign(element('button',text),{type:'button',onclick});

// Coordinates are measured from the two walls. These are envelopes, not a cut list.
// Offsets of the actual hinge axes must come from the folded pair in the workshop sample.
export function foldPlan({a=900,b=900,top=600,rear=50,hand='a'}={}){
 if(![a,b,top,rear].every(Number.isInteger)||a>1200||b>1200||top<400||top>750||rear<0||rear>150||
    !['a','b'].includes(hand)||Math.min(a,b)<top+200)
  throw Error('Оставьте не менее 200 мм за углом столешницы по обеим стенам. Проверьте размеры.');
 const side=top-rear-40,front=rear+side,outside=front+18;
 const contour=(x,y)=>[[rear,rear],[a,rear],[a,y],[x,y],[x,b],[rear,b]];
 return {a,b,top,rear,side,front,outside,hand,base:contour(front,front),
  worktop:[[0,0],[a,0],[a,top],[top,top],[top,b],[0,b]],
  reach:[a-outside,b-outside],pivot:hand==='a'?[a,front]:[front,b]};
}

export function foldDrawing(p){
 const {a,b,front:f,outside:o,top:t,hand,pivot,base,worktop}=p;
 const points=arr=>arr.map(x=>x.join(',')).join(' ');
 const path=(d,c,w)=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" fill="none"/>';
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-35 -35 '+(a+70)+' '+(b+70)+'">'+
  '<polygon points="'+points(worktop)+'" fill="#efe9de" stroke="#ae9874" stroke-width="4"/>'+
  '<polygon points="'+points(base)+'" fill="#daebe0" stroke="#265948" stroke-width="7"/>'+
  path('M0 '+b+'V0H'+a,'#36443f',14)+
  path('M'+a+' '+(f+9)+' H'+(o+2),hand==='a'?'#146e51':'#af6725',18)+
  path('M'+(f+9)+' '+b+' V'+(o+2),hand==='b'?'#146e51':'#af6725',18)+
  '<circle cx="'+o+'" cy="'+o+'" r="20" fill="#af6725"/>'+
  '<circle cx="'+pivot[0]+'" cy="'+pivot[1]+'" r="20" fill="#146e51"/>'+
  '<g fill="#204839" font-family="Arial,sans-serif" font-size="54" text-anchor="middle">'+
  '<text x="'+a/2+'" y="140">A · '+a+'</text><text transform="translate(135 '+b/2+') rotate(-90)">Б · '+b+'</text>'+
  '<text x="'+(t/2+45)+'" y="'+(t/2+25)+'">'+p.side+'</text></g></svg>';
}
export function sampleDrawing(key){
 if(key==='fold')return foldDrawing(foldPlan());
 const pantry=key==='pantry',micro=key==='microwave';
 const board=(x,y,w,h,fill='#deebe3')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'"/>';
 const pattern=pantry?[21,41,61].map(y=>board(33,y,42,3)).join('')+[68,81,94].map(y=>board(34,y,40,11,'#adc8b7')).join(''):
  micro?board(14,12,80,40)+board(17,58,74,45,'#485953')+board(21,62,54,37,'#e4ece8')+board(81,66,5,5,'#fff'):
  board(14,12,80,23)+board(14,38,38.5,65)+board(55.5,38,38.5,65)+board(44,23,20,2,'#204839')+
   board(45,45,2,13,'#204839')+board(60,45,2,13,'#204839');
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 116"><g stroke="#265948" stroke-width="1.2">'+
   (pantry?board(30,5,48,103,'#f8f6f1'):board(12,10,84,95,'#f8f6f1'))+pattern+'</g></svg>';
}
function setDrawing(host,markup){
 const svg=new DOMParser().parseFromString(markup,'image/svg+xml').documentElement;
 svg.setAttribute('width','100%');svg.setAttribute('height','100%');
 host.replaceChildren(document.importNode(svg,true));
}

export function foldDialog(){
 const dialog=element('dialog'),close=action('Закрыть',()=>dialog.close());
 dialog.style.cssText='max-width:min(620px,96vw);max-height:90vh;padding:24px;color:#213e35;background:white;border:1px solid #c9d6ce;border-radius:16px;overflow:auto';
 const controls=element('div'),image=element('div'),description=element('p'),inputs={};
 image.setAttribute('role','img');image.setAttribute('aria-label','Г-образное дно, две створки и опорная петля в плане');
 image.style.cssText='display:block;width:min(320px,75vw);margin:16px auto';
 controls.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px';
 dialog.append(element('h2','Угловая тумба с книжкой'),element('p','Примерка в плане · все размеры в мм'),controls,image,description);
 function update(){
  try{
   const p=foldPlan(Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,k==='hand'?i.value:i.valueAsNumber])));
   setDrawing(image,foldDrawing(p));image.hidden=false;
   description.textContent='Боковины '+p.side+' мм. От угла фасадов до краёв корпуса по стенам А и Б остаётся '+p.reach.join(' и ')+
    ' мм. Это место под створки до вычета зазоров. Зелёная точка — основная петля BLUM 71B7550. Рыжая — сгиб 79T8500 с планкой 173L6100.';
  }catch(error){image.hidden=true;description.textContent=error.message;}
 }
 for(const [key,name,value,min,max] of [['a','Стена А',900,600,1200],['b','Стена Б',900,600,1200],['top','Столешница',600,400,750],['rear','Задний отступ',50,0,150],['hand','Основная петля']]){
  const label=element('label',name),input=inputs[key]=element(key==='hand'?'select':'input');
  if(key==='hand')input.append(new Option('На стороне А','a'),new Option('На стороне Б','b'));
  else Object.assign(input,{type:'number',value,min,max,step:1});
  input.style.cssText='display:block;width:100%;padding:7px;box-sizing:border-box;font:inherit';input.oninput=update;
  label.append(input);controls.append(label);
 }
 close.style.cssText='background:#215b44;color:white;padding:10px 24px;border:0;border-radius:8px;cursor:pointer';
 dialog.append(element('p','Эскиз для фасадов 18 мм. До сверки присадки и траектории на образце не добавляется в заказ и БАЗИС.'),close);
 dialog.onclose=()=>dialog.remove();document.body.append(dialog);update();dialog.showModal();
}
export function sampleCards(sections,choose){
 const fold={model:'base-corner',title:'Г-образная тумба с книжкой',detail:'Эскиз · 900 × 900 · BLUM 79T8500'};
 for(const [key,card] of Object.entries({...kitchenSamples,fold})){
  const category=card.model.split('-')[0],section=sections.get(category);
  if(!section)continue;
  const b=action('',()=>key==='fold'?foldDialog():choose(key));
  b.className='mf3d-module';b.setAttribute('aria-label',card.title);
  Object.assign(b.dataset,{category,catalogueScope:'kitchen',tags:'ai '+category,kitchenSample:key,
   width:key==='fold'?'900':'600',search:(card.title+' '+card.detail+(key==='pantry'?' blum aks slimbox':key==='drawer-doors'?' blum westline aq linebox aks slimbox':'')).toLowerCase()});
  const visual=element('span'),img=element('span'),copy=element('span');
  visual.className='studio-card-visual';img.setAttribute('aria-hidden','true');img.className='studio-preview';img.style.display='block';
  setDrawing(img,sampleDrawing(key));visual.append(img);copy.className='mf3d-module-copy';
  copy.append(element('strong',card.title),element('span',(key==='fold'?'':'Образец · ')+card.detail));
  b.append(visual,copy);section.append(b);
 }
}
