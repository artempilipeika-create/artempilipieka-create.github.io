import {innerWidth,panelThickness} from './wardrobe-layout.mjs';

export const cutTitles={groove:'Паз в пласти',rabbet:'Четверть',miter:'Запил под 45°'};
export const edgeLabels={
 side:['Задний','Передний','Нижний','Верхний'],horizontal:['Задний','Передний','Левый','Правый'],
 front:['Левый','Правый','Нижний','Верхний'],back:['Верхний','Нижний','Левый','Правый']
};
export const faceLabels={side:['Правая','Левая'],horizontal:['Нижняя','Верхняя'],front:['Внутренняя','Лицевая'],back:['Задняя','Передняя']};
export const panelEdges=['x0','x1','y0','y1'];
export function canMachine(item){
 return item.blank_thickness_mm>=10&&(!item.blank_shelf||item.blank_shelf.startsWith('board/'));
}
export function defaultCut(kind,edge='x0',face=1){
 if(kind==='miter')return {kind,edge,face,land:0};
 if(kind==='rabbet')return {kind,edge,face,width:4,depth:8};
 return {kind,edge,face,width:4,depth:5,offset:18};
}

// Kept verbatim in the standalone BAZIS script. X is blank width, Y its length,
// Z its thickness. Counterclockwise travel puts the material on the left.
export function panelMachiningPlan(op,W,L,T){
 const {kind,edge,face}=op;
 const inset=op.offset??0,start=op.start??0,end=op.end??0;
 const alongY=edge==='x0'||edge==='x1',span=alongY?L:W,across=alongY?W:L;
 if(!['x0','x1','y0','y1'].includes(edge)||![0,1].includes(face)||
    ![start,end].every(v=>Number.isFinite(v)&&v>=0)||start+end>=span)
  throw Error('Проверьте торец, пласть и длину обработки.');
 const line={x0:[0,L-end,0,start],x1:[W,start,W,L-end],y0:[start,0,W-end,0],y1:[W-end,L,start,L]}[edge];
 const surface=face?T:0;
 let profile,name;
 if(kind==='miter'){
  const land=op.land,run=T-land;
  if(!Number.isFinite(land)||land<0||land>=T||run>=across)throw Error('Остаток у края должен быть от 0 до толщины детали.');
  profile=[[0,surface],[run,surface],[0,face?land:T-land]];
  name='Запил 45°';
 }else{
  if(!['groove','rabbet'].includes(kind)||!Number.isFinite(inset)||inset<0||
     !Number.isFinite(op.width)||op.width<=0||inset+op.width>=across||
     !Number.isFinite(op.depth)||op.depth<=0||op.depth>=T||kind==='rabbet'&&inset!==0)
   throw Error('Выборка должна помещаться в пласти, а её глубина должна быть меньше толщины детали.');
  const stop=face?T-op.depth:op.depth;
  profile=[[inset,surface],[inset+op.width,surface],[inset+op.width,stop],[inset,stop]];
  name=kind==='groove'?'Паз в пласти':'Четверть';
 }
 return {name,line,profile};
}
export function machiningError(item){
 const cuts=item.blank_machining;
 if(!cuts)return '';
 if(!Array.isArray(cuts)||cuts.length>32||!canMachine(item))return 'Обработку можно задать на детали из плиты.';
 try{
  for(const op of cuts){
   panelMachiningPlan(op,item.blank_width_mm,item.blank_length_mm,item.blank_thickness_mm);
   const occupied={left:'x0',right:'x1',bottom:'y0',top:'y1'}[item.blank_edge_pull?.edge];
   if(occupied===op.edge&&op.kind==='miter')throw Error('Этот торец занят врезной ручкой. Выберите другой торец для запила.');
  }
 }catch(error){return error.message;}
 return '';
}

export function defaultBackMount(option){
 if(option==='sides')return {kind:'groove',layout:'sides',width:4,depth:5,offset:6};
 if(option==='perimeter')return {kind:'groove',layout:'perimeter',width:4,depth:5,offset:10};
 if(['left','right','both'].includes(option))return {kind:'rabbet',layout:option,width:4,depth:8};
 return option==='groove'?{kind:'groove',width:4,depth:5,offset:18}:{kind:'rabbet',width:4,depth:8};
}
export function projectBackMount(method,offset){
 if(!method||['module','overlay'].includes(method))return null;
 const mount=defaultBackMount(method==='quarter'?'both':method);
 if(mount.kind==='groove'&&offset!=null)mount.offset=offset;
 return mount;
}
export function backMountLabel(b){
 if(b.layout==='sides')return 'ХДФ в пазах боковин · под гвозди';
 if(b.layout==='perimeter')return 'ХДФ в пазу по кругу';
 if(b.kind==='groove')return 'ХДФ в пазу';
 if(b.layout==='both')return 'ХДФ в четвертях обеих боковин';
 return b.layout==='left'?'ХДФ в левой четверти':'ХДФ в правой четверти';
}
// All machining offsets are measured to the start of the cut. The nailed
// panels meet the inner face of the HDF at the far edge of that cut.
export function backTrim(b){
 if(!b?.layout||b.layout==='perimeter')return 0;
 return (b.offset??0)+b.width;
}
export function backSideTrim(b,side){
 if(b?.kind!=='rabbet')return 0;
 if(!b.layout)return side==='right'?-b.width:0;
 return side===b.layout||b.layout==='both'?0:b.width;
}
export function thinBack(s){
 const t=s.workRules?.rear?.thickness;
 return t===4&&s.kitchenModel!=='tall-appliance'?4:3;
}
export function backEdges(s){
 const b=s.backMount;
 if(!b)return [];
 if(b.kind==='rabbet')return b.layout==='both'?['left','right']:[b.layout??'right'];
 const list=['left','right'];
 if(b.layout!=='sides'){
  list.push('top');
  if(s.bottomFit!=='none'&&s.bottom!=='none')list.push('bottom');
 }
 return list;
}
export function edgeSeat(b,key){
 const {width,depth,offset}=b;
 return {width,depth,...(offset!=null?{offset}:{}),...b.edges?.[key]};
}
export function rearFace(s){
 const b=s.backMount;
 return b.layout?(b.offset??0)+b.width:b.kind==='groove'?b.offset+(b.width+thinBack(s))/2:0;
}
export function changeSeat(s,key,seat){
 const b=structuredClone(s.backMount);
 if(seat){
   if(!backEdges(s).includes(key))throw Error('Эта деталь не участвует в выбранной посадке ХДФ.');
   (b.edges??={})[key]={width:seat.width,depth:seat.depth,...(b.kind==='groove'?{offset:seat.offset}:{})};
 }else if(b.edges){
   delete b.edges[key];if(!Object.keys(b.edges).length)delete b.edges;
 }
 checkBackMount({...s,backMount:b});
 return b;
}
export function checkBackMount(s){
 const b=s.backMount;if(!b)return;
 const layouts=b.kind==='groove'?['sides','perimeter']:['left','right','both'];
 if(!s.back||s.backThickness||!['groove','rabbet'].includes(b.kind)||
   (b.layout!=null&&!layouts.includes(b.layout))||
   ![b.width,b.depth,b.offset??0].every(v=>Number.isFinite(v)&&Number.isInteger(v*2))||
   b.width<thinBack(s)||b.depth<=1||b.depth>=s.thickness||(b.offset??0)<0||
   b.kind==='groove'&&b.offset==null||s.recipe==='base'&&b.layout==='perimeter'&&b.offset+b.width>=80||(b.offset??0)+b.width>=s.depth||b.kind==='rabbet'&&(b.offset??0)!==0)
  throw Error('Проверьте посадку ХДФ, глубину выборки и отступ от заднего торца.');
 if(!b.edges)return;
 if(!b.layout||s.kitchenModel||s.desk||s.dresser||s.coupeMS161||s.hanger||s.surround?.upper?.sharedSides)
   throw Error('Отдельные выборки доступны для шкафа без навеса и общих стоек с антресолью.');
 const face=rearFace(s),sheet=thinBack(s);
 for(const [key,op] of Object.entries(b.edges)){
   const offset=op.offset??0;
   if(!backEdges(s).includes(key)||!Number.isInteger(2*op.width)||!Number.isInteger(2*op.depth)||
      !Number.isInteger(2*offset)||offset<0||op.depth<=1||op.depth>=panelThickness(s,key)||
      op.width<sheet||offset+op.width>=s.depth||(b.kind==='groove')!==(op.offset!=null))
    throw Error('Проверьте выбранную деталь и размеры выборки. Размеры задаются с шагом 0,5 мм.');
   if(offset>face-sheet||offset+op.width<face)
    throw Error('Плоскость ХДФ не входит в выборку. Она занимает от '+(face-sheet)+' до '+face+' мм от заднего торца.');
 }
}
// Platforms are cut back for the appliance service space. Only the
// cupboards above and below them have backs, never the appliance bay.
export const applianceRearOffset=50;
export function applianceUpperBack(o){
 return o?.upperBack==='auto'?(o.upperVitrine?'board':'hdf'):o?.upperBack;
}
export function rearClearance(s,section='lower'){
 if(s.kitchenModel==='tall-appliance'){
  const type=section==='upper'?applianceUpperBack(s.workshop):s.workshop?.lowerBack?'hdf':null;
  return type?applianceRearOffset+(type==='board'?18:4):0;
 }
 const b=s.backMount;
 return b?Math.ceil(b.kind==='groove'?b.offset+b.width:backTrim(b)):s.backThickness??0;
}
export function rearProjection(s){
 if(s.back&&s.backPanels?.includes('body'))return s.thickness;
 if(s.backMount)return s.backMount.kind==='rabbet'&&!s.backMount.layout?s.backMount.width:0;
 return s.back&&!s.backThickness?thinBack(s):0;
}

// Finished size and centre in carcass coordinates, shared by each separate box.
export function backPanel(s){
 const {width:w,height:h,depth:d,backMount:b}=s;
 if(!s.back)return null;
 const leftThickness=panelThickness(s,'left'),rightThickness=panelThickness(s,'right');
 const topThickness=panelThickness(s,'top'),bottomThickness=panelThickness(s,'bottom');
 if(s.backThickness){
  const bottom=s.bottom==='none'?0:bottomThickness,thickness=s.backThickness;
  return {length:innerWidth(s),width:h-topThickness-bottom,thickness,x:(leftThickness-rightThickness)/2,y:bottom,z:(thickness-d)/2};
 }
 if(!b&&s.kitchenModel==='wall-corner'&&s.workshop?.cornerFinish==='vmud')
   return {length:w-13,width:h-3,thickness:3,x:s.front.swing==='left'?5:-5,y:1.5,z:-(d+3)/2};
 const sheet=thinBack(s);
 if(!b){const inset=s.kitchenStandard>=2?2:1;return {length:w-2*inset,width:h-2*inset,thickness:sheet,x:0,y:inset,z:-(d+sheet)/2};}
 const grooved=b.kind==='groove',perimeter=grooved&&b.layout!=='sides';
 const bite=k=>b.layout?edgeSeat(b,k).depth-1:Math.floor(b.depth-1);
 const bottom=perimeter&&s.bottom!=='none'?bottomThickness-bite('bottom'):1,top=perimeter?h-topThickness+bite('top'):h-1;
 const left=-w/2+(grooved||b.layout==='left'||b.layout==='both'?leftThickness-bite('left'):1);
 const right=w/2-(b.layout==='left'?1:rightThickness-bite('right'));
 const innerFace=rearFace(s);
 return {length:right-left,width:top-bottom,thickness:sheet,x:(left+right)/2,y:bottom,z:-d/2+innerFace-sheet/2};
}

export function backCut(s,key,legExtension){
 const b=s.backMount;
 if(key==='rail-rear'&&s.top==='rails'&&b?.layout==='perimeter')return {kind:'groove',width:b.width,depth:b.depth,offset:b.offset,edge:'x0',face:0};
 const side=key==='left'||key==='right';
 if(!b||!side&&key!=='bottom'&&key!=='top'||b.layout==='sides'&&!side||
    b.kind==='rabbet'&&(!side||b.layout!=='both'&&key!==(b.layout??'right')))return null;
 const face=key==='right'||key==='bottom'?1:0;
 const op={kind:b.kind,...edgeSeat(b,key),edge:'x0',face};
 if(side&&b.kind==='groove'){
  const base=s.bottom==='inset'?panelThickness(s,'bottom')-edgeSeat(b,'bottom').depth:0;
  const stop=b.layout==='perimeter'?Math.min(panelThickness(s,'bottom')/2,base):base;
  const start=legExtension+(b.layout==='sides'?0:Math.max(0,stop));
  const end=b.layout||s.top==='overlay'?0:Math.max(0,(s.partFits?.top?.stock??s.thickness)-edgeSeat(b,'top').depth);
  if(start)op.start=start;if(end)op.end=end;
 }
 return op;
}
