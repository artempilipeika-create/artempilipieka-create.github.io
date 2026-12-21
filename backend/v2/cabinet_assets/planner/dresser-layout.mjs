import {divideParts,halfMm} from './part-size.mjs';
import {nicheSlot,panelThickness,sectionSpans,sectionWidths} from './wardrobe-layout.mjs';
import {nicheOpenings} from './wardrobe-niches.mjs';
import {isEdgePull} from './wardrobe-edge-pulls.mjs';
import {defaultShelf} from './shelf-choices.mjs';
import handles from './wardrobe-handle-catalogue.json' with {type:'json'};

export const dresserSteps=['Корпус','Секции','Наполнение','Фасады и ручки','Материалы'];
export const defaultDresserOverhang=20;
export const bayNames={drawers:'Шуфляды',shelves:'Полки за дверцей',mixed:'Шуфляды снизу, полки за дверцей',open:'Открытые полки',media:'Открытая ниша для техники'};
export const dresserPresets=[
 {id:'classic',name:'Три шуфляды',kinds:['drawers']},
 {id:'side',name:'Шуфляды и полки',kinds:['drawers','shelves']},
 {id:'media',name:'Комод с нишей для техники',kinds:['drawers','media','shelves']},
 {id:'center',name:'Две дверцы и шуфляды по центру',kinds:['shelves','drawers','shelves'],singleDoors:true},
 {id:'three',name:'Три дверцы',kinds:['shelves','shelves','shelves'],singleDoors:true},
 {id:'four',name:'Четыре дверцы',kinds:['shelves','shelves','shelves','shelves'],singleDoors:true}
];
export const dresserTemplates={
 'drawers-3':{title:'Комод на 3 шуфляды',name:'Комод',width:1000,height:750,depth:450,sections:1,drawers:3},
 'drawers-4':{title:'Комод на 4 шуфляды',name:'Комод',width:1000,height:750,depth:450,sections:1,drawers:4},
 bedside:{title:'Прикроватная тумба',name:'Прикроватная тумба',width:450,height:450,depth:450,sections:1,drawers:2},
 hanging:{title:'Навесная тумба',name:'Навесная тумба',width:800,height:200,depth:370,sections:2,drawers:1,elevation:300}
};
export const hasDrawers=b=>['drawers','mixed'].includes(b.kind);
export const hasDoor=b=>['shelves','mixed'].includes(b.kind);
export const hasShelves=b=>hasDoor(b)||b.kind==='open';
export const hasPartition=b=>b.kind==='mixed'||b.kind==='media'&&b.clearHeight!=null;
export const defaultDresserFoot=()=>({article:'86502',front:80,rear:50});
export function newBay(kind,count){
 const bay={kind};
 if(hasDrawers(bay))bay.drawers=count??(kind==='mixed'?2:3);
 if(hasShelves(bay))bay.shelves=kind==='mixed'?1:2;
 return bay;
}
export function newDresser(preset){
 const f={width:1000,height:750,depth:450,thickness:18,topFit:'overlay',back:true,elevation:0,feet:defaultDresserFoot(),
   sections:1,sectionShelves:[0],clearLayout:true,joints:{top:'cam_dowel',bottom:'confirmat'},assembly:{dividerTop:'cam_dowel',dividerBottom:'confirmat'},
   dresser:{installation:'floor',topOverhang:defaultDresserOverhang,bays:[newBay('drawers')]}};
 const template=Object.hasOwn(dresserTemplates,preset)?dresserTemplates[preset]:null;
 if(template){
   const {width,height,depth,sections,drawers,elevation}=template;
   Object.assign(f,{width,height,depth,sectionShelves:Array(sections).fill(0)});
   setDresserLayout(f,Array(sections).fill('drawers'),drawers);
   if(elevation){
     f.dresser.installation='wall';f.hanger='116404';f.elevation=elevation;delete f.feet;
   }
 }
 return f;
}
export function setDresserLayout(f,kinds,count,singleDoors=false){
 if(kinds.length!==f.sections)delete f.dividerPositions;
 f.dresser.bays=kinds.map((kind,i)=>{
   const bay=newBay(kind,count);
   if(singleDoors&&hasDoor(bay))bay.swing=i<kinds.length/2?'left':'right';
   return bay;
 });
 f.sections=kinds.length;
 delete f.drawerBanks;delete f.front;
}
export function resizeDresser(f,n){
 if(!Number.isInteger(n)||n<1||n>4)throw Error('Выберите от одной до четырёх секций.');
 if(n===f.sections)return;
 f.dresser.bays=Array.from({length:n},(_,i)=>f.dresser.bays[i]??newBay('shelves'));
 f.sections=n;delete f.dividerPositions;
}
export function setDresserWidth(f,index,mm){
 const widths=sectionWidths(f),partner=index===widths.length-1?index-1:index+1;
 if(partner<0||!Number.isInteger(mm)||mm<100||widths[partner]+widths[index]-mm<100)throw Error('Оставьте в обеих секциях минимум 100 мм в свету.');
 widths[partner]+=widths[index]-mm;widths[index]=mm;
 let end=0;f.dividerPositions=widths.slice(0,-1).map((w,i)=>(end+=w+(i?f.thickness:0)));
}
export function dresserSwing(bay,section,width,total){
 if(bay.swing&&bay.swing!=='auto')return bay.swing;
 return width-3>600?'pair':section<total/2?'left':'right';
}
export const dresserDoorKey=(section,side)=>'door-section-'+section+'-'+side;
const edgeHandle=(pull,edge)=>pull?.edge===edge&&(isEdgePull(pull)||handles[pull.article]?.family==='monblan');
export function dresserLeaves(s,spans,banks){
 if(!s.front)return [];
 return s.dresser.bays.flatMap((bay,i)=>{
   if(!hasDoor(bay))return [];
   const span=spans[i],swing=dresserSwing(bay,i,span.right-span.left,s.sections);
   const sides=swing==='pair'?['left','right']:[swing];
   const pulls=s.front.handles??{},leftPull=pulls[dresserDoorKey(i,'left')],rightPull=pulls[dresserDoorKey(i,'right')];
   const gap=sides.length===2&&edgeHandle(leftPull,'right')&&edgeHandle(rightPull,'left')?4:3;
   const width=(span.right-span.left-3-gap*(sides.length-1))/sides.length;
   const bank=banks[nicheSlot(i,0)],bottom=bank?bank.top+1.5:bay.kind==='mixed'?nicheOpenings(s,i)[0].overlayTop+1.5:1.5;
   const roof=s.height-(s.dresser.topOverhang!=null?panelThickness(s,'top'):0);
   return sides.map((side,j)=>({key:dresserDoorKey(i,side),side,section:i,left:span.left+1.5+j*(width+gap),
     bottom,width,height:roof-1.5-bottom,faceOffset:18,
     hostKey:side==='left'?(i===0?'left':'divider-'+(i-1)):(i===s.sections-1?'right':'divider-'+i)}));
 });
}
function handle(article,side){
 if(!article)return undefined;
 return side?{article,edge:side==='left'?'right':'left',from:'end',offset:34,inset:40}:
   {article,edge:'top',from:'center',offset:0,inset:30,centerHeight:true};
}
function makeBank(f,b,i){
 const n=b.drawers,room=nicheOpenings(f,i)[0],gap=halfMm(b.gap??3);
 if(!Number.isInteger(n)||n<1||n>24)throw Error('Проверьте количество шуфляд в секции '+(i+1)+'.');
 const bank={kind:'external',layout:'equal',gap,faces:Array.from({length:n},()=>({height:null}))};
 if(b.drawerSystem)bank.faces.forEach(face=>{face.system=b.drawerSystem;});
 else if(b.rail&&b.rail!=='ball')Object.assign(bank,{railFamily:'concealed',opening:b.rail,faceFixing:'cam'});
 const pull=handle(b.drawerPull);
 if(pull)bank.faces.forEach(face=>{face.handle={...pull};});
 const fixed=b.heights??[];
 if(fixed.some(v=>v!=null)){
   const heights=Array.from({length:n},(_,j)=>fixed[j]==null?null:halfMm(fixed[j]));
   const usable=room.overlayTop-room.overlayBottom-3-gap*(n-1);
   const remainder=usable-heights.reduce((sum,v)=>sum+(v??0),0),free=heights.filter(v=>v==null).length;
   if(!free&&Math.abs(remainder)>.001)throw Error('Оставьте один фасад по остатку или укажите высоты на весь проём.');
   if(free&&remainder/free<100)throw Error('На каждый оставшийся фасад нужно минимум 100 мм.');
   const last=free?heights.lastIndexOf(null):n-1;
   const sizes=free?divideParts(remainder,free):[];
   let index=0;
   bank.layout='manual';
   bank.faces.forEach((face,j)=>{face.height=j===last?null:heights[j]??sizes[index++];});
 }
 return bank;
}
// Only the production fields derived from a bay are rebuilt. Carcass dimensions,
// materials, mounting, rear machining and the saved assembly identity stay independent.
export function syncDresser(f){
 const bays=f.dresser.bays,t=f.thickness,previousFront=f.front,previousBanks=f.drawerBanks,previousShelves=f.shelfChoices;
 f.dresser.topOverhang??=defaultDresserOverhang;
 if(!Number.isInteger(f.dresser.topOverhang)||f.dresser.topOverhang<1||f.dresser.topOverhang>200)
   throw Error('Выступ крыши комода задаётся в целых мм от 1 до 200.');
 f.topFit='overlay';
 f.sections=bays.length;
 f.sectionShelves=bays.map(b=>(hasShelves(b)?b.shelves:0)+Number(hasPartition(b)));
 f.shelfChoices=bays.map((b,i)=>Array.from({length:f.sectionShelves[i]},(_,j)=>{
   if(j!==0||!hasPartition(b))return b.fixing??defaultShelf;
   const existing=previousShelves?.[i]?.[j];
   return 'board/'+(b.partitionFixing??(existing==='board/confirmat'?'confirmat':'cam_dowel'));
 }));
 f.shelfLevels=bays.map((b,i)=>Array.from({length:f.sectionShelves[i]},(_,j)=>{
   if(j===0&&hasPartition(b)){
     const mm=b.clearHeight??Math.round((f.height-3*t)*.53);
     return {mode:'gap',mm};
   }
   const gap=b.shelfGaps?.[j-(b.kind==='mixed'?1:0)];return gap!=null?{mode:'gap',mm:gap}:null;
 }));
 const spans=sectionSpans(f),front={swing:'pair',offset:90,autoHinges:true,hinges:{}},banks=Array(f.sections).fill(null);
 delete f.front;delete f.drawerBanks;delete f.drawerFixing;
 bays.forEach((b,i)=>{
   if(hasDrawers(b)){
     const slot=nicheSlot(i,0),bank=makeBank(f,b,i);
     bank.faces.forEach((face,j)=>{
       const saved=previousBanks?.[slot]?.faces[j]?.handle;
       if(saved)face.handle=saved;
     });
     banks[slot]=bank;
   }
   delete b.drawerPull;
   if(!hasDoor(b))return;
   const swing=dresserSwing(b,i,spans[i].right-spans[i].left,f.sections);
   for(const side of swing==='pair'?['left','right']:[swing]){
     const key=dresserDoorKey(i,side),outer=side==='left'?i===0:i===f.sections-1;
     front.hinges[key]={article:outer?'112595':'112644'};
     const pull=previousFront?.handles?.[key]??handle(b.doorPull,side);if(pull)(front.handles??={})[key]=pull;
   }
   delete b.doorPull;
 });
 if(Object.keys(front.hinges).length)f.front=front;
 if(banks.some(Boolean))f.drawerBanks=Array.from(banks,v=>v??null);
 return f;
}
export function dresserCableMarks(s){
 if(!s.dresser||!s.back)return [];
 const widths=sectionWidths(s);let start=panelThickness(s,'left');
 return s.dresser.bays.flatMap((b,i)=>{
   const left=start;start+=widths[i]+s.thickness;
   if(b.kind!=='media'||!b.cable)return [];
   const x=left+(b.cable==='left'?50:b.cable==='right'?widths[i]-50:widths[i]/2);
   const room=nicheOpenings(s,i)[0];
   return [{section:i,x,y:Math.round((room.top+room.bottom)/2)}];
 });
}
