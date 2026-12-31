'use strict';
// All dimensions are local demonstration values, in millimetres.
const StudioDesign = (()=>{
 const presets={
  ward:{height:2200,depth:600,width:[1000,1000,1000],minimum:[600,600,600],titles:['Длинная одежда','Полки и ящики','Две штанги'],product:'dressing'},
  kit:{height:820,depth:510,width:[900,1000,1100],minimum:[600,650,900],titles:['Тумба с полкой','Три ящика','Под мойку'],product:'kitchen'}
 };
 const tex=[
  ['cashmere.webp','Кашемир серый','U702 PM'],['oak.webp','Дуб Каселла','H1385 ST40'],['warmia.webp','Орех Вармия','H1307 ST19'],['green.webp','Зелёный камень','U665 PM'],['black.webp','Графит чёрный','U961 PM']
 ];
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const round=n=>Math.round(n/10)*10;
 const clone=s=>JSON.parse(JSON.stringify(s));
 const label=v=>String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g,' ');
 function initial(type){
  const k=type==='kit';
  return {type,sections:presets[type].width.map((w,id)=>({id,w,show:k,mat:k?-1:0})),selected:1};
 }
 function limits(s,id){
  const others=s.sections.filter(o=>o.id!==id), mins=presets[s.type].minimum;
  return [Math.max(mins[id],3000-2*1200),Math.min(1200,3000-others.reduce((a,x)=>a+mins[x.id],0))];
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
 return {presets,tex,clamp,round,clone,label,initial,limits,width,seam,canMove,move};
})();
if(typeof module!=='undefined')module.exports=StudioDesign;
