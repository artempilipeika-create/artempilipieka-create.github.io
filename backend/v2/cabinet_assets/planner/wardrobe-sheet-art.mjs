import {isFittedRod} from './wardrobe-fittings.mjs';
import {sectionOf,levelOf,bankColumn,splitAt,openingSlot} from './wardrobe-layout.mjs';

// Preview the joint on the current SVG without committing intermediate
// dimensions to the project or to undo history.
export function supportPreview(ui,section,index,target){
 if(!ui.sheetActions||index<0)return;
 const root=ui.drawing;
 const board=root.querySelector('[data-layout-panel="shelf-'+section+'-'+index+'"]');
 if(!board)return;
 const posts=[],moving=[board];
 const hit=root.querySelector('.shelf-target[data-section="'+section+'"][data-shelf-index="'+index+'"]:not([data-column])');
 if(hit&&hit!==target)moving.push(hit);
 for(const [level,end] of [[index,'top'],[index+1,'bottom']]){
  const zone=splitAt(ui.fields,section,level);
  if(zone?.columns?.length!==2||zone.postRanges)continue;
  const node=root.querySelector('[data-layout-panel="niche-'+section+'-'+level+'-divider"] rect');
  if(!node)continue;
  posts.push({node,top:end==='top',y:Number(node.getAttribute('y')),h:Number(node.getAttribute('height'))});
  const grip=root.querySelector('[data-post-end="'+end+'"][data-section="'+section+'"][data-niche="'+level+'"]:not([data-main-post])');
  if(grip&&grip!==target)moving.push(grip);
 }
 if(!posts.length)return;
 return dy=>{
  for(const n of moving)if(dy)n.setAttribute('transform','translate(0 '+dy+')');else n.removeAttribute('transform');
  for(const {node,top,y,h} of posts){
   node.setAttribute('y',top?y+dy:y);
   node.setAttribute('height',Math.max(0,h+(top?-dy:dy)));
  }
 };
}
import {footHeight} from './plinth-options.mjs';
const n=v=>Math.round(v*100)/100;
export function arrow(x,y,vertical,r=5,both=false){
 return '<circle cx="'+n(x)+'" cy="'+n(y)+'" r="'+n(r)+'" fill="#126348" stroke="white" stroke-width=".85"/>'+
  '<path transform="translate('+n(x)+' '+n(y)+') rotate('+(vertical?90:0)+') scale('+n(r/5)+')" d="M-2.6 0h5.2m-1.6 -1.6 1.6 1.6 -1.6 1.6M-1 -1.6l-1.6 1.6 1.6 1.6'+(both?'M0 -2.6v5.2m-1.6 -1.6L0 2.6 1.6 1M-1.6 -1 0 -2.6 1.6 -1':'')+'" fill="none" stroke="white" stroke-linecap="round" stroke-linejoin="round" stroke-width=".8"/>';
}
export function postGrips(section,level,x,high,low,local,column,multi,k,nestedIndex=null){
 const r=Math.min(5.35,Math.max(2.4,(low-high)/6.7));
 const extra=nestedIndex!=null?' data-nested-index="'+nestedIndex+'" data-column="'+column+'"':
  !local?' data-main-post=""':multi?' data-post-index="'+column+'"':'';
 const name=nestedIndex!=null?'вложенной перегородки '+(nestedIndex+1):'перегородки'+(multi?' '+(column+1):'');
 return ['top','bottom'].map((end,i)=>{
  const y=i?low-r:high+r,title=(i?'Низ':'Верх')+' '+name+' · высота '+Math.round((low-high)/k)+' мм · потяните или нажмите';
  return '<g role="button" class="mf-partition-end" tabindex="0" aria-label="'+title+'" data-post-end="'+end+'"'+extra+
   ' data-section="'+section+'" data-niche="'+level+'" data-scale="'+k+'" data-bound="'+n(i?low:high)+'"><title>'+title+'</title>'+
   '<circle cx="'+n(x)+'" cy="'+n(y)+'" r="'+n(r+1)+'" fill="transparent"/>'+arrow(x,y,true,r)+'</g>';
 }).join('');
}
export const postMiddle=(x,y,h)=>h<23?'':arrow(x,y,false,Math.min(5,h/7));
export function insertPoint(s,section,level,column,opening,x,y,w,h){
 if(h<12||w<12)return '';
 const zone=splitAt(s,section,level),b=s.drawerBanks?.[openingSlot(s,section,level,column??0,opening)];
 if(b&&(b.columnOpening==null||b.columnOpening===opening)||zone?.kind==='drawers'||
   zone?.branches?.some(v=>v.column===column&&v.opening===opening&&v.parent==null))return '';
 const here=item=>item.section===section&&item.level===level&&(item.column??null)===column&&(item.opening??0)===opening;
 if(s.nichePanels?.some(here)||s.fittings?.some(item=>here(item)&&!isFittedRod(item)))return '';
 // Keep a centred rail draggable. The add button sits above the rail hit area.
 if(s.rods?.some(here)||s.fittings?.some(here)){
  x+=Math.max(0,Math.min(w/4,w/2-6));y+=Math.max(0,Math.min(h/4,h/2-6));
 }
 const attrs=column==null?'':' data-column="'+column+'" data-opening="'+opening+'"';
 const title='Добавить в нишу '+(level+1)+' · секция '+(section+1);
 return '<g data-sheet-add="" data-section="'+section+'" data-niche="'+level+'"'+attrs+' transform="translate('+n(x)+' '+n(y)+')" tabindex="0" role="button" aria-label="'+title+'">'+
  '<title>'+title+'</title><circle r="5" fill="#fff" stroke="#b6d2c4" stroke-width=".55"/><path d="M-2 0h4M0 -2v4" stroke="#126348" stroke-width=".7" stroke-linecap="round"/></g>';
}
export function drawerTargets(built,X,Y,k,active){
 const s=built.spec,base=footHeight(s);let out='';
 for(const [slot,bank] of (built.drawerBanks??[]).entries()){
  if(!bank||!s.drawerBanks[slot]?.layout)continue;
  const sec=sectionOf(slot),level=levelOf(slot),zone=splitAt(s,sec,level),c=bankColumn(slot);

  for(const [i,face] of bank.faces.entries()){
   const x=X(face.x-face.width/2),w=face.width*k,y=Y(base+face.y+face.height),h=face.height*k,m=x+w/2,cy=y+h/2;
   const name='Шуфляда '+(i+1)+' · высота '+face.height+' мм';
   const picked=active?.slot===slot&&active.index===i;
   out+='<g data-sheet-drawer="'+slot+'" data-row="'+i+'" data-scale="'+k+'" tabindex="0" role="button" aria-pressed="'+picked+'" aria-label="'+name+'">'+
    '<title>'+name+' · тяните за фасад для переноса или за край для изменения размера</title>'+
    '<rect x="'+n(x)+'" y="'+n(y)+'" width="'+n(w)+'" height="'+n(h)+'" rx=".7" fill="'+(picked?'#d8ede1':'#f3f0e7')+'" stroke="'+(picked?'#0c6749':'#859988')+'" stroke-width="'+(picked?1.15:.55)+'"/>'+
    '<path d="M'+n(m-2.4)+' '+n(cy-.7)+'h4.8m-4.8 1.4h4.8" stroke="#759584" stroke-width=".7" pointer-events="none"/>';
   for(const dir of [-1,1]){
    const across=zone?c===(dir<0?1:0):dir<0?sec>0:sec<s.sections-1;
    const dx=dir<0?x+4:x+w-4;
    out+='<g data-row-width="'+dir+'" data-across="'+across+'" cursor="ew-resize"><title>'+(across?'Потяните через перегородку до боковины':'Изменить ширину шуфляды')+'</title>'+
      '<rect x="'+n(dx-3.5)+'" y="'+n(y)+'" width="7" height="'+n(h)+'" fill="transparent"/>'+arrow(dx,cy,false,Math.min(3.35,h/2))+'</g>';
   }
   // A lower edge is adjustable only against another face in the same bank.
   const span=Math.max(4,w-16),grip=Math.min(5.5,h*.28);
   for(const bottom of i?[false,true]:[false]){
    const attr=bottom?'data-row-bottom':'data-row-height';
    out+='<g '+attr+'="" cursor="ns-resize"><title>'+(bottom?'Нижний':'Верхний')+' край · изменить высоту</title>'+
     '<rect x="'+n(m-span/2)+'" y="'+n(bottom?y+h-grip:y-.5)+'" width="'+n(span)+'" height="'+n(grip+.5)+'" fill="transparent"/>'+
     '<rect x="'+n(m-3.5)+'" y="'+n(bottom?y+h-2.2:y+.5)+'" width="7" height="1.7" rx=".85" fill="#17664e"/></g>';
   }
   out+='</g>';
  }
 }
 return out;
}
