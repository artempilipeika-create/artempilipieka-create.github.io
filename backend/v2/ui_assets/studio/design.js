'use strict';
// All dimensions are local demonstration values, in millimetres.
const StudioDesign = (()=>{
 const presets={
  slide:{name:'Шкаф-купе',height:2200,depth:660,width:[1000,1000,1000],minimum:[600,600,600],titles:['Длинная одежда','Полки и ящики','Две штанги'],product:'coupe'},
  rack:{name:'Гардеробная система',height:2200,depth:500,width:[1000,1000,1000],minimum:[600,600,600],titles:['Длинная одежда','Полки и ящики','Две штанги'],product:'dressing'},
  ward:{name:'Распашной шкаф',height:2200,depth:600,width:[1000,1000,1000],minimum:[600,600,600],titles:['Длинная одежда','Полки и ящики','Две штанги'],product:'wardrobe'},
  kit:{name:'Кухня · нижний ряд',height:858,depth:600,width:[900,1000,1100],minimum:[600,650,900],titles:['Тумба с полкой','Три ящика','Под мойку'],product:'kitchen'}
 };
 const tex=[
  ['cashmere.png','Кашемир серый','U702 PM'],['oak.jpg','Дуб Каселла','H1385 ST40'],['warmia.jpg','Орех Вармия','H1307 ST19'],['green.png','Зелёный камень','U665 PM'],['black.jpg','Графит чёрный','U961 PM'],['coupe.webp','Зеркало','Бронза']
 ];
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const round=n=>Math.round(n/10)*10;
 const clone=s=>JSON.parse(JSON.stringify(s));
 const label=v=>String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g,' ');
 function initial(type){
  const k=type==='kit',r=type==='rack',wrd=type==='ward';
  const sections=presets[type].width.map((w,id)=>({id,w,show:k||wrd&&id!==1,mat:k?3:r?1:0}));
  return {type,height:presets[type].height,depth:presets[type].depth,sections,selected:1,...(type==='slide'?{doors:[2,5,0],offset:[0,992,1984],pick:1}:{})};
 }
 const total=s=>s.sections.reduce((t,x)=>t+x.w,0);
 const adjustable=s=>Object.hasOwn(presets,s.type);
 function dimensions(s){
  const p=presets[s.type];
  return {width:total(s),height:s.height??p.height,depth:s.depth??p.depth};
 }
 function bounds(s){
  const min=presets[s.type].minimum.reduce((n,x)=>n+x,0);
  return {width:[min,3600],height:s.type==='kit'?[758,1008]:[1800,2700],
   depth:{kit:[500,800],rack:[400,700],ward:[500,800],slide:[550,850]}[s.type]};
 }
 function setDimension(s,axis,value){
  if(!['height','depth','width'].includes(axis)||!Number.isFinite(value))return;
  if(axis==='width')resize(s,value);
  else s[axis]=clamp(Math.round(value),...bounds(s)[axis]);
  return dimensions(s)[axis];
 }
 // Distribute 10 mm increments as evenly as possible, keeping each section in range.
 function resize(s,value){
  if(!adjustable(s)||!Number.isFinite(value))return;
  const min=presets[s.type].minimum,target=clamp(round(value),...bounds(s).width);
  let diff=target-total(s);
  if(!diff||diff%10||s.sections.some(a=>a.w<min[a.id]||a.w>1200||a.w%10))return;
  const step=Math.sign(diff)*10;
  for(let pass=0;diff&&pass<60;pass++){
   for(const i of [1,0,2]){
    const a=s.sections[i];
    if(diff&&a.w+step>=min[a.id]&&a.w+step<=1200){a.w+=step;diff-=step}
   }
  }
  if(s.type==='slide')s.offset=tracks(s).home;
 }
 function tracks(s){
  const w=total(s),leaf=Math.ceil((w+48)/3),end=w-leaf;
  return {leaf,end,free:w-2*leaf,home:[0,Math.round(end/2),end]};
 }
 function limits(s,id){
  const others=s.sections.filter(o=>o.id!==id), mins=presets[s.type].minimum;
  return [Math.max(mins[id],total(s)-2*1200),Math.min(1200,total(s)-others.reduce((a,x)=>a+mins[x.id],0))];
 }
 function width(s,value){
  let idx=s.sections.findIndex(x=>x.id===s.selected);
  let sel=s.sections[idx],min=presets[s.type].minimum;
  const target=clamp(round(Number(value)),...limits(s,sel.id));
  if(!Number.isFinite(target))return;
  let change=target-sel.w;
  const others=idx===1?[s.sections[0],s.sections[2]]:[s.sections[1],s.sections[2-idx]];
  let left=change;
  const give=(o,amt)=>{const prev=o.w;o.w=clamp(o.w-amt,min[o.id],1200);left-=prev-o.w};
  give(others[0],idx===1?round(change/2):change);
  give(others[1],left);
  if(left)give(others[0],left);
  sel.w+=change-left;
 }
 function seam(s,index,px){
  const a=s.sections[index],b=s.sections[index+1],min=presets[s.type].minimum;
  let shift=clamp(round(px),Math.max(min[a.id]-a.w,b.w-1200),Math.min(1200-a.w,b.w-min[b.id]));
  a.w+=shift;b.w-=shift;
 }
 function canMove(s,index,target){return index>=0&&target>=0&&index!==target&&target<s.sections.length&&(s.type!=='kit'||(index!==2&&target!==2))}
 function move(s,index,target){if(!canMove(s,index,target))return false;s.sections.splice(target,0,s.sections.splice(index,1)[0]);return true}
 return {presets,tex,clamp,round,clone,label,initial,limits,width,seam,canMove,move,adjustable,total,resize,tracks,dimensions,bounds,setDimension};
})();
if(typeof module!=='undefined')module.exports=StudioDesign;
