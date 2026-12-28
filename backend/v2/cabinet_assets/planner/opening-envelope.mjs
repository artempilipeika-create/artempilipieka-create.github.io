import {upperLeaves,upperLiftPlan,liftSides,upperLiftComparison} from './kitchen-loft-hardware.mjs';

const r=v=>Math.round(v*100)/100;
const display=n=>r(n).toLocaleString('ru-RU',{useGrouping:false});
const ceil=n=>Math.ceil(n-1e-8);
const rad=Math.PI/180;
// Coordinates in the hinge plane. The front top corner stays fixed during
// the upward motion, exactly as in hingePose. All distances are in mm.
export function liftEnvelope(height,thickness,degrees){
 if(![height,thickness,degrees].every(Number.isFinite)||height<=0||thickness<=0||degrees<0||degrees>90)
  throw Error('Проверьте высоту, толщину фасада и угол до 90°.');
 const a=degrees*rad,s=Math.sin(a),c=Math.cos(a);
 const corners=[[0,0],[height*s,height*c],[height*s-thickness*c,height*c+thickness*s],[-thickness*c,thickness*s]];
 const drop=height*c+thickness*s;
 // The rear bottom corner descends briefly before the front rises.
 const lowest=a>=Math.atan2(thickness,height)?Math.hypot(height,thickness):drop;
 return {corners,degrees,reach:ceil(height*s),drop:ceil(drop),below:ceil((lowest-height)*10)/10};
}
export function liftSketch(height,thickness,degrees,down=false){
 const {corners,reach,drop,below}=liftEnvelope(height,thickness,degrees),scale=90/Math.max(height,thickness);
 const xy=([z,y])=>r(24+z*scale)+','+r(22+y*scale);
 const tip=xy(corners[1]);
 const way=down?'вниз':'вверх',towards=down?'вверх':'вниз';
 const note='Открывание '+way+' на '+display(degrees)+'°. Перед фасадом нужно '+display(reach)+' мм.';
 return '<svg data-lift-diagram="" width="100%" viewBox="0 0 345 133" role="img" aria-label="'+note+'" xmlns="http://www.w3.org/2000/svg">'+
  '<rect x="1" y="1" width="343" height="131" rx="8" fill="#f3f6f3" stroke="#cfdbd6"/>'+
  (down?'<g transform="translate(0 134) scale(1 -1)">':'')+
  '<g fill="none" stroke="#66827b" stroke-dasharray="3 2"><path d="M24 22v90h-'+r(thickness*scale)+'V22Z"/>'+
  '<path d="M24 112A90 90 0 0 0 '+tip+'"/></g>'+
  '<polygon points="'+corners.map(xy).join(' ')+'" fill="#a5d5c6" stroke="#226650"/><circle cx="24" cy="22" r="2" fill="#226650"/>'+
  (down?'</g>':'')+
  '<g font-family="sans-serif" font-size="11.5" fill="#274b41"><text x="134" y="25" font-weight="600">Вид сбоку · '+display(degrees)+'°</text>'+
  '<text x="134" y="47">Спереди ≥ '+display(reach)+' мм</text>'+
  '<text x="134" y="66">От оси '+towards+' '+display(drop)+' мм</text>'+
  '<text x="134" y="85">Заход '+towards+' до '+display(below)+' мм</text>'+
  '<text x="134" y="108" font-size="10">По габариту полотна без ручки</text></g></svg>';
}
export function springRows(u,width){
 return upperLeaves(width,u).map(leaf=>{
  const plan=upperLiftPlan(u,leaf.width);
  if(!plan)throw Error('Нет подходящего газлифта для створки № '+(leaf.index+1)+'.');
  const sides=liftSides(u,leaf,plan);
  const title=sides.length===2?'с двух сторон':sides[0]==='left'?'слева':'справа';
  return {key:leaf.key,sides,article:plan.article,count:sides.length,
   text:'№ '+(leaf.index+1)+' · '+display(leaf.width)+' мм · '+sides.length+' × '+plan.article+' · '+plan.spring.force+' Н · '+title};
 });
}
export function liftDetails(parent,u,width,select=null){
 const note=document.createElement('div');note.className='surround-section';note.dataset.liftDetails='';
 try{
  note.innerHTML=liftSketch(u.height-3,18,u.liftAngle??90);
  for(const plan of springRows(u,width)){
   const row=document.createElement('div');row.textContent=plan.text;note.append(row);
  }
  const help=document.createElement('small');
  help.textContent='Угол задаёт положение для проверки в 3D. В паспорте AKS уточните рабочий ход и необходимость ограничителя.';
  note.append(help);
 }catch(e){note.textContent=e.message;}
 parent.append(note);
 const compare=document.createElement('details'),head=document.createElement('summary');
 head.textContent='Сравнить газлифты по створкам';compare.append(head);
 try{
  const info=document.createElement('small');
  info.textContent='Свободная высота '+(u.height-36)+' мм. Для каждой створки показаны масса и расчётное усилие на один газлифт. Сверьте выбор с паспортом изготовителя.';
  compare.append(info);
  for(const plan of upperLiftComparison(u,width)){
   const block=document.createElement('div'),label=document.createElement('strong');
   block.className='surround-section';block.dataset.liftOption=plan.article;
   label.textContent='AKS '+plan.article+' · '+plan.force+' Н'+(plan.short?' · короткий':'');
   block.append(label);
   for(const r of plan.rows){
    const text=document.createElement('small');
    const kg=(Math.round(r.mass*1000)/1000).toLocaleString('ru-RU',{maximumFractionDigits:3});
    const mount=r.sides.length===2?'с двух сторон':r.sides[0]==='left'?'слева':'справа';
    text.textContent='№ '+(r.index+1)+' · '+display(r.width)+' мм · '+kg+' кг · '+r.count+' × минимум '+r.needed+' Н · '+(r.issue||mount);
    block.append(text);
   }
   if(plan.valid&&select){
    const use=document.createElement('button');use.type='button';use.disabled=u.spring===plan.article;
    use.textContent=use.disabled?'Выбран AKS '+plan.article:'Выбрать AKS '+plan.article;
    use.onclick=()=>select(plan.article);block.append(use);
   }
   compare.append(block);
  }
 }catch(error){compare.append(document.createTextNode(error.message));}
 parent.append(compare);
}
export function liftDrawing(built,base){
 const s=built.spec,u=s.liftFront??s.surround?.upper;
 if(u?.opening!=='lift'||u.openFront||!base?.svg)return base;
 try{
  const plans=springRows(u,s.width),sketch=liftSketch(u.height-3,18,u.liftAngle??90);
  const view=/viewBox="0 0 (\d+) (\d+)"/.exec(base.svg);
  if(!view)return base;
  const w=Number(view[1]),h=Number(view[2]),x=(w-345)/2;
  let graphic=sketch.replace('width="100%"','x="'+x+'" y="'+h+'" width="345" height="133"');
  for(const [i,p] of plans.entries())graphic+='<text x="'+(w/2)+'" y="'+(h+149+i*15)+'" text-anchor="middle" fill="#274b41" font-size="12">'+p.text+'</text>';
  const svg=base.svg.replace(view[0],'viewBox="0 0 '+w+' '+(h+147+plans.length*15)+'"').replace(/<\/svg>$/,graphic+'</svg>');
  return {...base,svg};
 }catch{return base;}
}
