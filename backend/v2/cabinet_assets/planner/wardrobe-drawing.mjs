import {postGrips,postMiddle,drawerTargets,insertPoint} from './wardrobe-sheet-art.mjs';
import {drawerMoveHandle} from './wardrobe-bank-drag.mjs';
import {freeFrontAllowed,frontAxis,frontSplitOptions} from './wardrobe-front-edit.mjs';
import {fameAxisDrop} from './wardrobe-fitting-motion.mjs';
import {bridgeHits} from './wardrobe-hardware-bays.mjs';
import {selection as frameSelection,colors as frameColors,glass as insertGlass,REED_PITCH_MM} from './modus-options.mjs';
import {framePlan} from './modus-frame.mjs';
import {installedSide} from './wardrobe-hinge-layout.mjs';
import {canLight} from './wardrobe-lighting.mjs';
import {lightPlacement} from './wardrobe-lira-native.mjs';
import {backMountLabel,canMachine} from './panel-machining.mjs';
import {openingPoints} from './panel-openings.mjs';
import {isEdgePull,verticalEdge} from './wardrobe-edge-pulls.mjs';
import hardware from './pull-catalogue.mjs';
import {doorLabel,doorShelfOptions,baseWardrobeDoors,drawerFacades,handlePlacement,isFacadeProfile,surfacePullFinishes} from './wardrobe-door-layout.mjs';
import {mm,mmText} from './wardrobe-niches.mjs';
import {sectionWidths} from './carcass-model.mjs';
import {seamNails} from './wardrobe-back.mjs';
import {backRows} from './carcass-joints.mjs';
import {footPlan,feetCatalogue,footKeys,customFeetAllowed} from './wardrobe-feet.mjs';
import {surroundDrawing} from './wardrobe-surround-drawing.mjs';
import {surroundPart} from './wardrobe-surround.mjs';
import {footHeight,deferredFootLift,plinthPanel,plinthBoards,plinthReturns,plinthRear,plinthGap,plinthHeight,floorSide,plinthExtension} from './plinth-options.mjs';
import {turn} from './decor-feet.mjs';
import {doorLeaves,swingNames} from './door-swing.mjs';
import {widthBands} from './wardrobe-row-fronts.mjs';

import {liftDrawing} from './opening-envelope.mjs';
export const drawingTitles={surround:'Фальшпланки и антресоль','upper-fronts':'Фасады антресоли',lighting:'Подсветка',machining:'Выбор детали',body:'Корпус',sections:'Секции и полки',feet:'Опоры',plinth:'Цоколь',back:'Задняя стенка',fronts:'Фасады'};
const edge='#495b54',accent='#19664f',wood='#e6dcc9',end='#c4b8a2';
import {measuredRooms} from './wardrobe-gola-shelves.mjs';
import {openingSlot,branchLayout,branchSlot} from './wardrobe-layout.mjs';
import {openingBase,splitAt,columnWidths,fittedPanelKey,postLayout,panelThickness,sectionSpans} from './wardrobe-layout.mjs';
const num=n=>Number(n.toFixed(2));
const points=p=>p.map(([x,y])=>num(x)+','+num(y)).join(' ');
const polygon=(p,fill)=>'<polygon points="'+points(p)+'" fill="'+fill+'" stroke="'+edge+'" stroke-width=".9" stroke-linejoin="round"/>';
const label=(x,y,s)=>'<text x="'+num(x)+'" y="'+num(y)+'" text-anchor="middle" fill="'+edge+'" font-size="12">'+s+'</text>';
const line=(x,y,a,b,style='')=>'<path d="M'+num(x)+' '+num(y)+' L'+num(a)+' '+num(b)+'" fill="none" stroke="'+edge+'" '+style+'/>';
const rect=(x,y,w,h,color,stroke=edge)=>'<rect x="'+num(x)+'" y="'+num(y)+'" width="'+num(w)+'" height="'+num(h)+'" fill="'+color+'" stroke="'+stroke+'" stroke-width=".9"/>';
const circle=(x,y,r,fill,stroke=accent)=>'<circle cx="'+num(x)+'" cy="'+num(y)+'" r="'+num(r)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1"/>';
const sheet=(view,body,box='0 0 400 324')=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+box+'" role="'+(['sections','fronts','machining','lighting','feet'].includes(view)?'group':'img')+'" aria-label="'+drawingTitles[view]+'" data-view="'+view+'">'+body+'</svg>';

function openCabinet(built,pick=null){
 const s=built.spec,H=built.envelope.height-built.envelope.minY,D=built.envelope.depth,W=built.width;
 const scale=Math.min(326/(W+.46*D),270/(H+.2*D));
 const point=(x,y,z)=>[200+(x-built.envelope.centerX-.46*(z-built.envelope.centerZ))*scale,160+((H/2+built.envelope.minY-y)+.20*(z-built.envelope.centerZ))*scale];
 const order=({key,item})=>pick&&item.blank_axis==='front'?3e5:(key==='back'||key==='mezz-back')?-1e5:key==='right'?1e5:key==='top'?2e5:key==='left'?-1e4:item.elevation_mm;
 const panels=built.parts.filter(p=>p.item.blank_axis!=='front'||(pick?(!pick.lighting&&pick.showFronts):p.key.startsWith('drawer-'))).sort((a,b)=>order(a)-order(b));
 return panels.map(({key,item:i,label:partName})=>{
   const x=i.x-i.width/2,X=x+i.width,y=i.elevation_mm-s.elevation+(/^(trim|mezz)-/.test(key)?0:deferredFootLift(s)),Y=y+i.height;
   const z=i.z-i.depth/2,Z=z+i.depth,glass=i.blank_shelf&&!i.blank_shelf.startsWith('board/');
   const name=String(partName).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
   const hit=pick&&(pick.lighting?canLight({key,item:i}):canMachine(i)||fittedPanelKey(key)&&!s.coupeMS161&&!s.desk&&!s.dresser)?' data-cut-part="'+key+'" role="button" tabindex="0" aria-label="Выбрать деталь '+name+'"':'';
   let lights='';
   for(const op of i.blank_cutouts??[]){
    const contour=openingPoints(op,i.blank_width_mm,i.blank_length_mm).map(([a,b])=>
      i.blank_axis==='side'?point(X,y+b,z+a):i.blank_axis==='horizontal'?point(x+b,Y,z+a):
      i.blank_axis==='back'?point(x+b,Y-a,Z):point(x+a,y+b,Z));
    lights+='<polygon data-through-cut="" points="'+points(contour)+'" fill="#ffffff" stroke="#a04725" stroke-width="1.25" pointer-events="none"/>';
   }
   let lightIndex=0;
   if(pick?.lighting)for(const op of i.blank_machining??[]){
    if(!op.lightSystem)continue;
    const m=lightPlacement(i,op),index=lightIndex++,selected=pick.partKey===key&&(pick.lightIndex??0)===index;
    const from=point(i.x+m.x,y+m.y,i.z+m.z),to=point(i.x+m.x+(m.vertical?0:m.span),y+m.y+(m.vertical?m.span:0),i.z+m.z);
    const run='M'+points([from,to]);
    lights+='<g data-light-row="'+index+'" role="button" tabindex="0" aria-label="Подсветка '+(index+1)+' · '+name+'">'+
     '<path d="'+run+'" stroke="'+(selected?'#bf6011':'#d49626')+'" stroke-width="3" fill="none"/>'+
     '<path d="'+run+'" stroke="transparent" stroke-width="7" fill="none" pointer-events="stroke"/></g>';
    if(selected){
     const angle=m.vertical?(m.sign>0?0:180):m.back?(m.sign>0?156:-24):m.sign>0?-90:90;
     lights+='<path data-light-arrow="" transform="translate('+num((from[0]+to[0])/2)+' '+num((from[1]+to[1])/2)+') rotate('+angle+')" d="M2 0H19M14 -4L19 0L14 4" stroke="#925019" stroke-width="1.8" fill="none" pointer-events="none"/>';
    }
   }
   return '<g data-panel="'+key+'"'+hit+(pick?.partKey===key?' class="cut-selected"':'')+'>'+polygon([point(x,Y,z),point(X,Y,z),point(X,Y,Z),point(x,Y,Z)],glass?'#d2e7e3':'#f3ebdd')+
     polygon([point(X,y,z),point(X,Y,z),point(X,Y,Z),point(X,y,Z)],glass?'#c0d6d0':end)+
     polygon([point(x,y,Z),point(X,y,Z),point(X,Y,Z),point(x,Y,Z)],glass?'#d6e7e0':(key==='back'||key==='mezz-back')?'#dedbcc':wood)+lights+'</g>';
 }).join('');
}
import {msCabinetPlan,finishes} from './modus-ms161.mjs';
function elevationView(built,view,section,front,selectedShelf,selection){
 const s=built.spec,H=built.height+footHeight(s),W=s.width;
 const zoom=view==='plinth',height=zoom?Math.min(H,Math.max(240,footHeight(s)+W*.22)):H;
 const facade=view==='fronts';
 const k=Math.min(328/built.width,(zoom?200:facade?224:258)/height),bottom=zoom?238:facade?253:289;
 const X=x=>200+(x-built.envelope.centerX)*k,Y=y=>bottom-y*k;
 const panel=i=>({x:i.x-i.width/2,y:i.elevation_mm-s.elevation+(surroundPart(i.item_id.split(':').at(-1))?0:deferredFootLift(s)),w:i.width,h:i.height});
 let drawing='',selectedOutline='',dimensions='',handles='',ends='';
 const editor=view==='sections'&&selection?.editor;
 const sheetEditor=editor&&selection.bodySizing;
 const actions=editor&&selection.sheetActions,outer=actions&&selection.dimensionMode!=='inside';
 const hidden=actions&&selection.dimensionMode==='hidden';
 const outerX=side=>side*(W/2+42/k);
 function highlight(left,low,width,high,id){
   return '<rect data-selected-niche="'+id+'" x="'+num(X(left))+'" y="'+num(Y(high))+'" width="'+num(width*k)+'" height="'+num((high-low)*k)+'" fill="none" stroke="#1769b5" stroke-width="1.65" pointer-events="none"/>';
 }
 function widthDimension(sec,x,w,y,zone=null,column=null){
   const center=X(x+w/2),a=X(x),b=X(x+w);
   const more=zone==null?'':' data-split-section="'+zone+'" data-column="'+column+'"';
   const ty=y-4;
   return '<g role="button" tabindex="0" data-section="'+sec+'" data-clear-width=""'+more+' aria-label="Ширина в свету '+w+' мм">'+
     '<title>Ширина в свету '+w+' мм</title><path d="M'+num(a)+' '+num(y)+'H'+num(b)+'m-3 -2l3 2 -3 2M'+num(a+3)+' '+num(y-2)+'l-3 2 3 2" fill="none" stroke="#52758a"/>'+
     '<rect x="'+num(center-10)+'" y="'+num(ty-8)+'" width="20" height="12" rx="2" fill="#f9faf6"/>'+
     '<text x="'+num(center)+'" y="'+num(ty)+'" text-anchor="middle" fill="#254e66" font-size="8">'+w+'</text></g>';
 }
 function dividerHandle(sec,level,x,low,high,local,column=0){
   const attrs=local?' data-split-section="'+level+'" data-column="'+column+'"':'';
   return '<g class="divider-handle" role="button" tabindex="0" data-section="'+sec+'" data-niche="'+level+'" data-clear-width="" data-drag-mm="width" data-scale="'+k+'"'+attrs+' aria-label="Переместить перегородку">'+
     '<rect x="'+num(X(x)-3)+'" y="'+num(Y(high))+'" width="6" height="'+num((high-low)*k)+'" fill="transparent"/>'+
      (actions?postMiddle(X(x),Y((low+high)/2),(high-low)*k):'')+'</g>';
 }

 function measure(section,level,low,high,x,column=null,zone=null){
   const a=Y(high),b=Y(low),px=X(x),value=mm(high-low);
   const half=sheetEditor?Math.max(10,mmText(value).length*2.35+2):18;
   const extra=zone==null?'':' data-split-section="'+zone+'" data-column="'+column+'"';
   const edge=X(x<0?-W/2:W/2),leader=outer?
     '<path d="M'+num(edge)+' '+num(a)+'H'+num(px)+'M'+num(edge)+' '+num(b)+'H'+num(px)+'" fill="none" stroke="#afc7cd" opacity=".65" pointer-events="none"/>':'';
    const desc='Чистая высота '+mmText(value)+' мм';
   return '<g role="button" tabindex="0" data-section="'+section+'" data-clear-level="'+level+'"'+extra+' aria-label="'+desc+'"><title>'+desc+'</title>'+leader+
    '<path d="M'+num(px)+' '+num(a)+'V'+num(b)+'m-2 -3l2 3 2 -3M'+num(px-2)+' '+num(a+3)+'l2 -3 2 3" fill="none" stroke="#275d87"/>'+
    '<rect x="'+num(px-half)+'" y="'+num((a+b)/2-6)+'" width="'+num(2*half)+'" height="12" rx="2" fill="#fff" fill-opacity=".9"/>'+
    '<text x="'+num(px)+'" y="'+num((a+b)/2+3)+'" text-anchor="middle" fill="#204f77" font-size="9">'+mmText(value)+'</text></g>';
 }
 function handleDrawing(leaf,setting,title){
   if(!setting)return '';
   if(isEdgePull(setting)){
     const rise=hardware[setting.article].edgeRise,e=setting.edge,vertical=verticalEdge(e);
     const inset=setting.install?.kind==='inner'?setting.install:null;
     const x=X(leaf.left-W/2+(e==='right'?leaf.width-rise:0)+(!vertical&&inset?inset.offset:0));
     const y=Y(footHeight(s)+leaf.bottom+(e==='bottom'?rise:vertical&&inset?inset.offset+inset.length:leaf.height));
     const drag=inset?' data-drag-handle="'+leaf.key+'" data-scale="'+k+'"':'';
     return '<rect data-inset-handle="'+leaf.key+'" data-door-id="'+leaf.key+'"'+drag+' x="'+num(x)+'" y="'+num(y)+'" width="'+num(k*(vertical?rise:inset?.length??leaf.width))+'" height="'+num(k*(vertical?inset?.length??leaf.height:rise))+'" fill="#363a39"><title>Врезная ручка '+(hardware[setting.article].modus?'Modus ':'AKS ')+setting.article+'</title></rect>';
   }
   if(isFacadeProfile(setting)){
     const y=Y(footHeight(s)+leaf.bottom+(setting.edge==='top'?leaf.height:0)),x=X(leaf.left-W/2);
     return '<path data-profile-edge="'+leaf.key+'" pointer-events="none" d="M'+num(x)+' '+num(y)+'h'+num(leaf.width*k)+'" stroke="#293630" stroke-width="3"/>';
   }
   let h;try{h=handlePlacement(leaf,setting,(s.elevation??0)+footHeight(s)+leaf.bottom);}catch{return '';}
   const cx=X(leaf.left-W/2+h.x),cy=Y(footHeight(s)+leaf.bottom+h.y);
   const half=h.part.length*k/2,dx=h.vertical?0:half,dy=h.vertical?half:0;
   const path='M'+num(cx-dx)+' '+num(cy-dy)+'L'+num(cx+dx)+' '+num(cy+dy);
   const paint=h.part.outline
     ? '<path d="'+h.part.outline+'" transform="translate('+num(cx)+' '+num(cy)+') scale('+k+') rotate('+(-h.angle)+')" fill="'+surfacePullFinishes[h.part.finishKey].color+'" fill-rule="evenodd" stroke="#343936" stroke-width=".65" vector-effect="non-scaling-stroke"/>'
     : '<path d="'+path+'" stroke="#282b29" stroke-width="'+Math.max(2,(h.back?4:12)*k)+'" stroke-linecap="round"/>';
   const axes=selection?.door===leaf.key&&!h.back&&Number.isFinite(h.part.pitch)?[...new Set([-h.part.pitch/2,h.part.pitch/2])].map(offset=>
    '<circle data-pull-axis="'+num(offset)+'" cx="'+num(cx+(h.vertical?0:offset*k))+'" cy="'+num(cy-(h.vertical?offset*k:0))+'" r="1.75" stroke="#1b5286" stroke-width=".75" fill="#fff"/>').join(''):'';
   return '<g data-drag-handle="'+leaf.key+'" data-door-id="'+leaf.key+'" data-scale="'+k+'" role="button" tabindex="0" aria-label="Переместить ручку · '+title+'"><title>Ручка '+(hardware[setting.article]?.modus?'Modus ':'AKS ')+setting.article+'</title>'+paint+axes+'<path d="'+path+'" stroke="transparent" stroke-width="12"/></g>';
 }
 const ordered=built.parts.filter(p=>p.item.blank_axis!=='front'||p.key.startsWith('drawer-')).sort((a,b)=>panelOrder(a)-panelOrder(b));
 function panelOrder(p){return (p.key==='back'||p.key==='mezz-back'||p.key.startsWith('back-'))?-3:p.key.endsWith('-face')?3:p.key.startsWith('plinth')?2:0;}
 for(const {key,item} of ordered){
   const q=panel(item);if(q.y>=height)continue;
   const grey=(key==='back'||key==='mezz-back')?'#edece5':wood;
   const pad=/^drawer-(\d+)-spacer-(left|right)(?:-layer-[234]|-nose)?$/.exec(key);
   const piece=rect(X(q.x),Y(Math.min(height,q.y+q.h)),q.w*k,(Math.min(height,q.y+q.h)-q.y)*k,key.startsWith('plinth')&&zoom?'#bed9cd':pad?'#c3d6d1':grey);
   if(pad){
    const bank=built.drawerBanks[pad[1]],left=pad[2]==='left';
    drawing+='<g data-spacer="'+key+'"><title>Проставка '+(left?'слева':'справа')+' · '+(left?bank.spacerL:bank.spacerR)+' мм</title>'+piece+'</g>';
   }else if(view==='sections'&&(selection?.bodySizing||selection?.bodyParts)&&/^(left|right|bottom|top|divider-\d+|niche-\d+-\d+(?:-\d+)?-divider)$/.test(key)){
     const drag=selection.bodySizing&&['left','right','bottom','top'].includes(key);
     const dir=key==='left'||key==='right'?'ew-resize':'ns-resize';
     const attrs=drag?' data-body-drag="'+key+'" data-scale="'+k+'"':'';
     drawing+='<g data-layout-panel="'+key+'" data-body-part="'+key+'"'+attrs+' tabindex="0" role="button" aria-label="Настроить деталь '+item.name.replace(/[&<>"']/g,' ')+'" cursor="'+(drag?dir:'pointer')+'"><title>'+(drag?'Потяните для изменения размера. Щелчок откроет настройки детали.':'Глубина, материал, кромка и обработка')+'</title>'+piece+'</g>';
   }else drawing+=['sections','fronts'].includes(view)&&/^[a-z0-9:-]+$/.test(key)?'<g data-layout-panel="'+key+'">'+piece+'</g>':piece;
 }
 if(facade)for(const face of drawerFacades(s,built.drawerBanks??[])){
   const title=face.label,x=X(face.left-W/2),y=Y(footHeight(s)+face.bottom+face.height);
   drawing+='<g data-door-id="'+face.key+'" role="button" tabindex="0" aria-label="'+title+'">'+rect(x,y,face.width*k,face.height*k,selection?.door===face.key?'#c2dcf4':selection?.doors?.includes(face.key)?'#dcecfb':wood)+'</g>';
   drawing+=handleDrawing(face,s.drawerBanks?.[face.slot]?.faces[face.index]?.handle,title);
 }
 if(facade&&s.liftFront){
  for(const {item} of built.parts.filter(p=>p.key.startsWith('mezz-door-'))){
   const x=X(item.x),y=Y(item.height/2+1.5);
   drawing+='<g data-independent-lift="">'+rect(X(item.x-item.width/2),Y(item.height+1.5),item.width*k,item.height*k,wood)+
    line(x-7,y+4,x,y-4)+line(x,y-4,x+7,y+4)+label(x,y+20,item.width+' × '+item.height)+'</g>';
  }
 }
 if(facade&&front&&!selection?.internalFronts){
   const legal=built.spec.front;
   let leaves=[];
   try{leaves=legal?built.doors??baseWardrobeDoors({...s,front},built.drawerBanks):baseWardrobeDoors({...s,front},built.drawerBanks);}
   catch{ /* An invalidated anchor can be chosen again on this drawing. */ }
   const y0=Y(footHeight(s)),x0=X(-W/2);
   drawing+=doorLeaves(s,front.swing,x0,y0,k,front.division?11:40,leaves,selection);
   const selected=leaves.find(l=>l.key===selection?.door);
   if(selected?.hostKey){
    const support=built.parts.find(p=>p.key===selected.hostKey)?.item;
    if(support){drawing+='<rect pointer-events="none" x="'+num(X(support.x-support.width/2))+'" y="'+num(Y(support.elevation_mm-s.elevation+support.height))+'" width="'+num(support.width*k)+'" height="'+num(support.height*k)+'" fill="#277958" opacity=".32"/>';}
   }
   for(const leaf of leaves){
    const setting=front.hinges?.[leaf.key];
    if(setting?.modusFrame){
     const side=installedSide(front,leaf.key)==='right';
     let plan;
     try{plan=framePlan(setting.modusFrame,leaf.width,leaf.height,side,null,setting.modusHandle);}
     catch{continue;} // Invalid dimensions are explained alongside the editor.
     const x=X(leaf.left-W/2),y=Y(footHeight(s)+leaf.bottom);
     const mark=(left,bottom,w,h,fill)=>'<rect x="'+num(x+k*left)+'" y="'+num(y-k*(bottom+h))+
      '" width="'+num(w*k)+'" height="'+num(h*k)+'" fill="'+fill+'"/>';
     const attr=plan.pull||plan.handle?'data-modus-grip':'data-modus-outline';
     drawing+='<g pointer-events="none" '+attr+'="'+leaf.key+'">';
     const selected=frameSelection(setting.modusFrame,setting.modusHandle,setting.modusOptions);
     const tone=frameColors[selected.finish][1];
     drawing+='<g opacity="0.62">';
     drawing+=mark(0,0,leaf.width,leaf.height,tone);
     for(const [i,p] of plan.panes.entries()){
      const id=selected.glass[i];
      drawing+=mark(p.x,p.y,p.width,p.height,insertGlass[id][1]);
      if(id.startsWith('reeded')){
       drawing+='<g data-reeded="'+id+'" opacity=".65">';
       for(let x=0;x<p.width;x+=Math.max(REED_PITCH_MM,3/k))drawing+=mark(p.x+x,p.y,Math.min(p.width-x,1/k),p.height,'#f3fafb');
       drawing+='</g>';
      }
     }
     drawing+='</g>';
     for(const rail of plan.rails)if(rail.sku==='MZS 01')drawing+=mark(0,rail.y,leaf.width,19.3,tone);
     const {pull,handle}=plan;
     if(pull)drawing+=mark(pull.x,pull.y-15,80,30,'#c45b12');
     if(handle)drawing+=mark(side?0:leaf.width-45,Math.min(handle.y,handle.y+handle.v*250),45,250,'#c45b12');
     drawing+='</g>';
    }
    drawing+=handleDrawing(leaf,front.handles?.[leaf.key],leaf.label??doorLabel(leaf.key));
   }
   const editFronts=selection&&selection.editFronts!==false&&!s.kitchenModel&&!s.dresser&&!s.desk&&!s.coupeMS161;
   if(legal&&editFronts){
    for(const {keys} of widthBands(front))for(let i=1;i<keys.length;i++){
     const a=leaves.find(p=>p.key===keys[i-1]),b=leaves.find(p=>p.key===keys[i]);
     if(!a||!b)continue;
     const lo=Math.max(a.bottom,b.bottom),hi=Math.min(a.bottom+a.height,b.bottom+b.height);
     if((hi-lo)*k<22)continue;
     const x=X((a.left+a.width+b.left-W)/2),y=Y(footHeight(s)+hi-(hi-lo)*.23);
     drawing+='<g data-front-seam="'+a.key+'" data-scale="'+k+'" tabindex="0" role="button" aria-label="Переместить стык фасадов '+i+' и '+(i+1)+'">'+
      '<title>Перетащите стык · ширины '+mmText(a.width)+' и '+mmText(b.width)+' мм</title>'+
      '<rect x="'+num(x-11)+'" y="'+num(y-7)+'" width="22" height="14" rx="6" fill="#24689c" stroke="white" stroke-width="1"/>'+
      '<path d="M'+num(x-6)+' '+num(y)+'h12m-3 -3 3 3 -3 3m-6 -6 -3 3 3 3" fill="none" stroke="white" stroke-width="1.5"/></g>';
    }
   }
   const d=front.division;
   if(d&&selection?.editFronts!==false){
    for(const opt of doorShelfOptions(s,d.scope)){
     const selected=opt.matches.some(a=>a.section===d.section&&a.shelf===d.shelf),p=opt.matches[0],bottom=built.installedLevels?.get('shelf-'+p.section+'-'+p.shelf)?.bottom??opt.y,y=Y(footHeight(s)+bottom+s.thickness/2);
     const ax=X(opt.right-W/2),ink=selected?'#22604c':'#597182';
     const start=X(opt.left-W/2),slot=p.section+':'+p.shelf;
     drawing+='<g class="wardrobe-seam-pick" data-door-shelf-pick="'+slot+'" role="button" tabindex="0" aria-pressed="'+selected+'" aria-label="Выбрать двери под полкой '+(p.shelf+1)+'"><title>Выбрать полку и двери под ней</title><path d="M'+num(start)+' '+num(y)+'H'+num(ax)+'" stroke="'+ink+'" stroke-width="'+(selected?2:1)+'" stroke-dasharray="'+(selected?'none':'4 3')+'"/><rect x="'+num(start)+'" y="'+num(y-6)+'" width="'+num(ax-start)+'" height="12" fill="transparent" pointer-events="all"/></g>';
     drawing+='<g data-door-shelf-pick="'+slot+'" role="button" tabindex="0" aria-label="Полка '+(p.shelf+1)+', до низа от пола '+(bottom+footHeight(s)+s.elevation)+' мм"><title>До низа перегородки от пола</title><path d="M'+num(ax)+' '+num(y)+'h7" stroke="'+ink+'"/><rect x="'+num(ax+6)+'" y="'+num(y-8)+'" width="34" height="15" rx="3" fill="'+(selected?'#deece5':'#f6f8f7')+'"/><text x="'+num(ax+23)+'" y="'+num(y+3)+'" fill="'+ink+'" text-anchor="middle" font-size="9">'+(bottom+footHeight(s)+s.elevation)+'</text><text class="wardrobe-shelf-number" x="'+num(ax+23)+'" y="'+num(y+3)+'" text-anchor="middle" font-size="10" font-weight="bold" display="none">№ '+(p.shelf+1)+'</text></g>';
    }
   }
   if(legal&&editFronts&&freeFrontAllowed(s)&&leaves.length){
    if(d){
     const parts=leaves.filter(p=>/^door-(lower|upper)-/.test(p.key));
     if(parts.length){
      const axis=frontAxis(s),left=Math.min(...parts.map(p=>p.left)),right=Math.max(...parts.map(p=>p.left+p.width));
      const x=X((left+right-W)/2),y=Y(footHeight(s)+axis);
      drawing+='<g data-front-height-seam="'+axis+'" data-scale="'+k+'" tabindex="0" role="slider" aria-orientation="vertical" aria-label="Высота стыка фасадов от низа корпуса" aria-valuenow="'+axis+'" aria-valuemin="30" aria-valuemax="'+(s.height-30)+'">'+
       '<title>Стык '+mmText(axis)+' мм от низа корпуса · перетащите к полке или нажмите для рентгена · Alt — без привязки</title>'+
       '<path d="M'+num(X(left-W/2))+' '+num(y)+'H'+num(X(right-W/2))+'" fill="none" stroke="'+(d.axisMm==null?'#22604c':'#bc5615')+'" stroke-width="1.6" pointer-events="none"/>'+
       '<path d="M'+num(x)+' '+num(y-5)+'v10" stroke="transparent" stroke-width="26" stroke-linecap="round" pointer-events="stroke"/>'+
       '<rect x="'+num(x-7)+'" y="'+num(y-12)+'" width="14" height="24" rx="6" fill="#bc5615" stroke="white" stroke-width="1"/>'+
       '<path d="M'+num(x)+' '+num(y-7)+'v14m-3 -3 3 3 3 -3m-6 -8 3 -3 3 3" fill="none" stroke="white" stroke-width="1.5"/></g>';
     }
    }
    if(selected&&!(selection.doors?.length>1)&&selected.height*k>=42&&selected.width*k>=21){
     const cuts=frontSplitOptions(s,selected.key).filter(mode=>mode!=='rows');
     if(!s.front?.division&&freeFrontAllowed(s)&&!s.drawerBanks?.some(Boolean)&&selected.height*k>=76)cuts.push('sizes');
     for(const [index,mode] of cuts.entries()){
      const vertical=mode==='vertical',text=mode==='sizes'?'Задать количество и размеры створок':'Разделить выбранный фасад по '+(vertical?'вертикали':'горизонтали');
      const x=X(selected.left+selected.width/2-W/2),y=Y(footHeight(s)+selected.bottom+selected.height*.65)+(index-(cuts.length-1)/2)*17;
      drawing+='<g data-front-cut="'+mode+'" data-front-key="'+selected.key+'" tabindex="0" role="button" aria-label="'+text+'" transform="translate('+num(x)+' '+num(y)+')"><title>'+text+'</title>'+
       '<rect x="-9" y="-7" width="18" height="14" rx="3" fill="#f3f8fe" stroke="#1b5286" stroke-width=".65"/>'+
       '<path d="M-5 -4h10v8h-10z'+(mode==='sizes'?'M-2 -4v8M2 -4v8':vertical?'M0 -4v8':'M-5 0h10')+'" fill="none" stroke="#1b5286" stroke-width="1"/></g>';
     }
    }
   }
   drawing+=label(200,312,legal?(d?leaves.length+' ств. · '+(d.axisMm!=null?'свободный стык '+mmText(d.axisMm)+' мм':'стык по перегородке'):front.hinges?leaves.length+' ств. · выберите дверь на схеме':swingNames[front.swing]):'Проверьте параметры створки');
 }
 if(view==='sections'){
   const widths=sectionWidths(s);section=Math.max(0,Math.min(widths.length-1,section));
   const left=-W/2+panelThickness(s,'left')+widths.slice(0,section).reduce((sum,w)=>sum+w+s.thickness,0);
   const y=footHeight(s)+(s.bottomFit==='none'?0:panelThickness(s,'bottom')),ceiling=H-panelThickness(s,'top');
   if(!actions&&selection?.level==null&&selectedShelf==null)drawing+='<rect x="'+num(X(left))+'" y="'+num(Y(ceiling))+'" width="'+num(widths[section]*k)+'" height="'+num((ceiling-y)*k)+'" fill="#316bb0" fill-opacity=".07" stroke="#316bb0" stroke-width="1.8" pointer-events="none"/>';
   let start=-W/2+panelThickness(s,'left');
   for(const [sec,width] of widths.entries()){
     const shelves=built.parts.filter(p=>p.key.startsWith('shelf-'+sec+'-')).map(p=>panel(p.item));
     let base=footHeight(s)+openingBase(s,sec);
     if(editor){
       dimensions+=widthDimension(sec,start,width,Y(H)-(sheetEditor?10:5)-(sec%2&&width*k<38?13:0));
       if(sec<widths.length-1){
         const x=start+width+s.thickness/2;
         handles+=dividerHandle(sec,0,x,base,ceiling,false);
         if(actions)ends+=postGrips(sec,0,X(x),Y(ceiling),Y(base),false,0,false,k);
        }
     }
     for(let level=0;level<=shelves.length;level++){
       const top=shelves[level]?.y??ceiling,active=selection?.level===level&&sec===section;
       const zone=splitAt(s,sec,level);
       const columnRooms=c=>measuredRooms(s,sec,level,c,built.installedLevels).map(r=>({bottom:r.bottom+footHeight(s),top:r.top+footHeight(s)}));
       const title='Секция '+(sec+1)+', ниша '+(level+1);
       let outerBank=false;
       if(active||actions&&!zone){
         if(active&&!(actions&&s.drawerBanks?.[openingSlot(s,sec,level,selection.column??0,selection.opening??0)]))selectedOutline=highlight(start,base,width,top,sec+'-'+level);
         const side=zone?selection.column??0:0,slot=openingSlot(s,sec,level,side,selection?.opening??0);
         const bank=built.drawerBanks?.[slot],sub=built.spec.drawerBanks?.[slot]?.columnOpening;
         if(bank){
           outerBank=sheetEditor&&(outer||!actions&&selection.drawerDetail)&&!zone&&(sec===widths.length-1||sec===0);
           const faces=bank.faces,at=footHeight(s),last=faces.at(-1);
            const editable=!actions&&selection?.drawerDetail&&!s.kitchenModel&&!s.dresser&&!s.desk&&!s.coupeMS161&&s.drawerBanks[slot].layout;
            if(editable&&(sub==null||sub===(selection.opening??0)))ends+=drawerMoveHandle(slot,X(bank.left),X(bank.right),Y(at+last.y+last.height),Y(at+faces[0].y),k,side);
            if(editable&&sub==null){
             const x=X(side?bank.left+(bank.right-bank.left)*.28:bank.right-(bank.right-bank.left)*.28);
             for(const [i,face] of faces.entries()){
              const y=Y(at+face.y+face.height/2);
              ends+='<g data-drawer-band="'+slot+'" data-row="'+i+'" data-left="'+X(bank.left)+'" data-scale="'+k+'" data-row-box="'+[X(bank.left),Y(at+face.y+face.height),X(bank.right),Y(at+face.y)].join(' ')+'" role="button" tabindex="0" aria-label="Изменить ширину шуфляды '+(i+1)+'">'+
               '<title>Потяните вбок для изменения ширины или по вертикали для обмена рядами</title>'+
               '<rect x="'+num(x-7)+'" y="'+num(y-4)+'" width="14" height="8" rx="2" fill="#eff7ff" stroke="#1b5286" stroke-width=".6"/>'+
               '<path d="M'+num(x-5)+' '+num(y)+'h10m-3 -2 3 2 -3 2m-4 -4 -3 2 3 2" fill="none" stroke="#1b5286" stroke-width="1"/></g>';
             }
            }
           function dimension(type,low,high,x,side,show){
             const a=Y(high),b=Y(low),px=X(x),value=mm(high-low),ink='#1d5284';
             const tick=(y)=>'M'+num(px-3)+' '+num(y+1.5)+'l6 -3';
             const title=(type==='cover'?'До полки':'Между фасадами')+' '+mmText(value)+' мм';
             if(outerBank){
               // Keep the gap callouts between the side panel and the vertical opening dimension.
               const dir=sec===0&&widths.length>1?-1:1,edge=X(dir*W/2),tip=edge+dir*(actions?10:19),mid=(a+b)/2;
               return '<g data-drawer-dimension="'+type+'" data-mm="'+value+'" aria-label="'+title+'" pointer-events="none"><title>'+title+'</title>'+
                '<path d="M'+num(edge)+' '+num(mid)+'H'+num(tip)+'" fill="none" stroke="#719384" stroke-width=".6"/>'+
                '<circle cx="'+num(edge)+'" cy="'+num(mid)+'" r="1.15" fill="#277458"/>'+
                (show?'<text x="'+num(tip+dir*2)+'" y="'+num(mid+2.7)+'" text-anchor="'+(dir<0?'end':'start')+'" font-size="8" fill="#226149">'+mmText(value)+(actions?'':' мм')+'</text>':'')+'</g>';
             }
             return '<g data-drawer-dimension="'+type+'" data-mm="'+value+'" aria-label="'+title+'" pointer-events="none"><title>'+title+'</title>'+
               '<path d="M'+num(px)+' '+num(a)+'V'+num(b)+' '+tick(a)+' '+tick(b)+'" fill="none" stroke="'+ink+'" stroke-width="1"/>'+
               (show?'<text x="'+num(px+side*6)+'" y="'+num((a+b)/2+3)+'" text-anchor="'+(side<0?'end':'start')+'" fill="'+ink+'" stroke="#fbfcf7" stroke-width="3" paint-order="stroke" font-size="11">'+mmText(value)+(actions?'':' мм')+'</text>':'')+'</g>';
           }
           const centre=(bank.left+bank.right)/2,bankWidth=bank.right-bank.left,leftSide=X(centre)<200?-1:1;
           const cap=sub!=null?columnRooms(side)[sub]?.top:shelves[level]?top:null;
           if(!hidden&&bank.internal&&cap!=null)drawing+=dimension('cover',at+last.y+last.height,cap,centre+leftSide*bankWidth*.37,leftSide,true);
           if(!hidden)for(let j=1;j<faces.length;j++)drawing+=dimension('between',at+faces[j-1].y+faces[j-1].height,at+faces[j].y,centre-leftSide*bankWidth*.37,-leftSide,j===1);
         }
       }
       drawing+='<g class="niche-target" role="button" tabindex="0" data-section="'+sec+'" data-niche="'+level+'" aria-label="'+title+'"><title>'+title+'</title>'+
         '<rect x="'+num(X(start))+'" y="'+num(Y(top))+'" width="'+num(width*k)+'" height="'+num(Math.max(0,top-base)*k)+'" fill="'+(active&&!(editor&&zone)?'#2672bd':'transparent')+'" fill-opacity="'+(active?'.09':'1')+'" stroke="'+(active&&!(editor&&zone)?'#2672bd':'none')+'" stroke-width="1.8"/></g>';
       if(actions&&!zone)ends+=insertPoint(s,sec,level,null,0,X(start+width/2),Y((top+base)/2),width*k,(top-base)*k);
       if(!zone&&selection?.dimensions&&(sec===section||editor&&widths.length<=2)){
         const outerSide=sec===0&&widths.length>1?-1:1;
         dimensions+=measure(sec,level,base,top,outer?outerX(outerSide):outerBank?outerSide*(W/2+63/k):start+width*.62);
       }
       if(editor&&zone){
         let l=start;
         const spans=columnWidths(zone,width),stock=zone.postStock??18;
         const stepped=zone.postRanges?postLayout(zone,{top,bottom:base},s.thickness):null;
         for(const b of stepped?.bridges??[]){
           const x=start+spans.slice(0,b.left).reduce((a,v)=>a+v+stock,0);
           const w=spans.slice(b.left,b.right).reduce((a,v)=>a+v+stock,-stock);
           const label='Полки '+(b.end==='top'?'над':'под')+' перегородкой '+(b.owner+1)+' · проём '+(b.to-b.from)+' мм';
           if(!selection?.hardwareMode)for(const [i,shelf] of b.shelves.entries()){
             const title='Полка '+(i+1)+(b.end==='top'?' над':' под')+' перегородкой '+(b.owner+1)+' · просвет '+b.gaps[i]+' мм';
             handles+='<g role="button" tabindex="0" cursor="ns-resize" data-section="'+sec+'" data-niche="'+level+'" data-bridge-gap="'+i+'" data-support-index="'+b.owner+'" data-support-end="'+b.end+'" data-scale="'+k+'" data-branch-value="'+b.gaps[i]+'" aria-label="'+title+'"><title>'+title+' · тяните вверх или вниз</title>'+
               rect(X(x),Y(shelf.y+s.thickness/2)-3,w*k,6,'transparent','none')+'</g>';
           }
           for(const bay of bridgeHits(b,s.thickness)){
             const title=label+' · проём '+(bay.opening+1)+' · '+(bay.top-bay.bottom)+' мм';
             const chosen=selection?.hardwareBridge;
             const activeBay=chosen?.section===sec&&chosen.level===level&&chosen.column===b.owner&&chosen.bridge===b.end&&chosen.opening===bay.opening;
             drawing+='<g class="mf-rod-bay" tabindex="0" role="button" data-section="'+sec+'" data-niche="'+level+'" data-bridge-slot="'+b.owner+'-'+b.end+'" data-opening="'+bay.opening+'" aria-label="'+title+'" cursor="pointer"><title>'+title+'</title>'+
              rect(X(x),Y(bay.top),w*k,(bay.top-bay.bottom)*k,activeBay?'rgba(38,114,189,.12)':'transparent',activeBay?'#1769b5':'none')+'</g>';
           }
         }
         for(const [c,w] of spans.entries()){
           const col=zone.columns?.[c],rooms=col?columnRooms(c):[{bottom:base,top}];
           for(const [j,r] of rooms.entries()){
             const attrs=' data-section="'+sec+'" data-niche="'+level+'" data-split-section="'+level+'" data-column="'+c+'" data-opening="'+j+'"';
             const selected=active&&!selection.hardwareBridge&&selection.column===c&&(selection.opening??0)===j;
             const caption=title+(spans.length>2?', колонка '+(c+1):c?' справа':' слева')+', проём '+(j+1);
             drawing+='<g class="niche-target" role="button" tabindex="0"'+attrs+' aria-label="'+caption+'"><title>'+caption+'</title>'+
               rect(X(l),Y(r.top),w*k,(r.top-r.bottom)*k,selected?'rgba(38,114,189,.12)':'transparent','none')+'</g>';
             if(actions&&col)ends+=insertPoint(s,sec,level,c,j,X(l+w/2),Y((r.bottom+r.top)/2),w*k,(r.top-r.bottom)*k);
             if(selected&&!(actions&&s.drawerBanks?.[openingSlot(s,sec,level,c,j)]?.columnOpening===j))selectedOutline=highlight(l,r.bottom,w,r.top,sec+'-'+level+'-'+c+'-'+j);
             if(col&&(outer&&widths.length===1&&spans.length===2||active&&selection.column===c))
              dimensions+=measure(sec,j,r.bottom,r.top,outer?outerX(widths.length===1?(c?1:-1):sec===0?-1:1):l+w*.63,c,level);
             if(col&&j<rooms.length-1){
               const cy=Y((r.top+rooms[j+1].bottom)/2);
               handles+='<g class="shelf-target" role="button" tabindex="0"'+attrs+' data-shelf-index="'+j+'" data-drag-mm="height" data-scale="'+k+'" aria-label="Переместить полку колонки"><rect x="'+num(X(l))+'" y="'+num(cy-3)+'" width="'+num(w*k)+'" height="6" fill="transparent"/></g>';
             }
           }
           if(active||outer&&base===y)dimensions+=widthDimension(sec,l,w,outer?Y(0)+14:Y(top)+12,level,c);
           if(c<spans.length-1){
             const post=stepped?.posts[c]??{bottom:base,top};
             handles+=dividerHandle(sec,level,l+w+stock/2,post.bottom,post.top,true,c);
             if(actions&&zone.kind==='shelves'){
               ends+=postGrips(sec,level,X(l+w+stock/2),Y(post.top),Y(post.bottom),true,c,spans.length>2||!!stepped||!!zone.branches?.length,k);
             }else if(zone.kind==='shelves'&&(active||selection.level==null)){
               const x=X(l+w+stock/2),r=Math.max(2,Math.min(4,(post.top-post.bottom)*k/5));
               for(const [end,y] of [['top',post.top],['bottom',post.bottom]]){
                 const title=(end==='top'?'Верх':'Низ')+' перегородки'+(spans.length>2?' '+(c+1)+' · высота '+(post.top-post.bottom)+' мм':'')+' · потяните по высоте';
                 const attrs=spans.length>2?' data-post-index="'+c+'"':'';
                 ends+='<g role="button" class="mf-partition-end" tabindex="0" aria-label="'+title+'" data-post-end="'+end+'"'+attrs+' data-section="'+sec+'" data-niche="'+level+'" data-scale="'+k+'"><title>'+title+'</title>'+
                   '<circle cx="'+num(x)+'" cy="'+num(Y(y))+'" r="'+num(r+2)+'" fill="transparent"/>'+
                   '<circle cx="'+num(x)+'" cy="'+num(Y(y))+'" r="'+num(r)+'" fill="#1769b5" stroke="white" stroke-width="1"/>'+
                   '<path d="M'+num(x-2)+' '+num(Y(y))+'h4" stroke="white" stroke-width="1.2"/></g>';
               }
             }
           }
           l+=w+(zone.postStock??18);
         }
         if(zone.branches?.length){
           const tree=branchLayout(zone,{top,bottom:base},s.thickness,width);
           for(const {b,root,axis,bottom,top:upper,widths:branchWidths} of tree.nodes){
             const label='Настроить вложенную нишу '+(b.id+1)+' · высота '+(upper-bottom)+' мм';
             if(actions)ends+=postGrips(sec,level,X(start+axis),Y(upper),Y(bottom),true,root,false,k,b.id);
             const attrs=' data-section="'+sec+'" data-niche="'+level+'" data-column="'+root+'" data-nested-index="'+b.id+'"';
             handles+='<g role="button" tabindex="0" cursor="ew-resize"'+attrs+' data-branch-move="width" data-scale="'+k+'" data-branch-value="'+branchWidths[0]+'" aria-label="'+label+'"><title>'+label+' · потяните влево или вправо</title>'+
               rect(X(start+axis)-4,Y(upper),8,(upper-bottom)*k,'transparent','none')+
               '<circle cx="'+num(X(start+axis))+'" cy="'+num(Y((bottom+upper)/2))+'" r="3" fill="#1769b5" stroke="white"/></g>';
             for(const side of [0,1]){
               const part=tree.cells.get(branchSlot(b.id,side));
               if(selection?.hardwareMode||selection?.hardwareBridge?.nested!=null||selection?.drawerDetail&&!zone.postStock){
                const nested=branchSlot(b.id,side);
                for(const [j,gap] of part.rooms.entries()){
                 if(tree.nodes.some(n=>n.slot===nested&&n.b.opening===j))continue;
                 const chosen=selection.hardwareBridge;
                 const hit=chosen?.section===sec&&chosen.level===level&&chosen.nested===nested&&chosen.opening===j;
                 const label='Вложенная ниша '+(b.id+1)+(side?' справа':' слева')+' · проём '+(j+1)+' · '+part.w+' × '+(gap.top-gap.bottom)+' мм';
                 drawing+='<g class="mf-rod-bay" role="button" tabindex="0" data-section="'+sec+'" data-niche="'+level+'" data-column="'+root+'" data-bridge-slot="nested-'+nested+'" data-opening="'+j+'" aria-label="'+label+'" cursor="pointer"><title>'+label+'</title>'+
                  rect(X(start+part.x),Y(gap.top),part.w*k,(gap.top-gap.bottom)*k,hit?'rgba(38,114,189,.12)':'transparent',hit?'#1769b5':'none')+'</g>';
                }
               }
               for(const [j,r] of part.rooms.slice(0,-1).entries())
                 handles+='<g role="button" tabindex="0" cursor="ns-resize"'+attrs+' data-branch-move="height" data-branch-side="'+side+'" data-branch-level="'+j+'" data-scale="'+k+'" data-branch-value="'+(r.top-r.bottom)+'" aria-label="Полка '+(j+1)+' · '+label+'"><title>'+label+' · потяните полку по высоте</title>'+
                  rect(X(start+part.x),Y((r.top+part.rooms[j+1].bottom)/2)-3,part.w*k,6,'transparent','none')+'</g>';
             }
           }
         }
       }
       if(!editor&&zone&&sec===section&&selection?.splitLevel===level){
         const halves=columnWidths(zone,width);
         let l=start;
         for(const [c,w] of halves.entries()){
           const cx=l+w/2,attrs='data-split-section="'+level+'" data-section="'+sec+'" data-column="'+c+'"';
           dimensions+='<g '+attrs+' role="button" tabindex="0" aria-label="Чистая ширина '+w+' мм">'+
             '<path d="M'+num(X(l))+' '+num(Y(top)+7)+'h'+num(w*k)+'m-3 -2l3 2 -3 2M'+num(X(l)+3)+' '+num(Y(top)+5)+'l-3 2 3 2" fill="none" stroke="#275d87"/>'+
             '<text x="'+num(X(cx))+'" y="'+num(Y(top)+6)+'" text-anchor="middle" fill="#204f77" stroke="white" stroke-width="2" paint-order="stroke" font-size="9">'+w+'</text></g>';
           if(zone.columns&&c===(selection.column??0))for(const [j,r] of columnRooms(c).entries())dimensions+=measure(sec,j,r.bottom,r.top,cx,c,level);
           l+=w+(zone.postStock??18);
         }
       }
       if(shelves[level])base=top+shelves[level].h;
     }
     start+=width+s.thickness;
   }
   for(const {key,item} of built.parts){
     const match=/^shelf-(\d+)-(\d+)$/.exec(key);if(!match)continue;
     const q=panel(item),sec=Number(match[1]),index=Number(match[2]),cy=Y(q.y+q.h/2);
     const selected=section===sec&&selectedShelf===index;
     drawing+='<g class="shelf-target" role="button" tabindex="0" data-section="'+sec+'" data-shelf-index="'+index+'"'+(editor?' data-drag-mm="height" data-scale="'+k+'"':'')+' aria-label="Секция '+(sec+1)+', полка '+(index+1)+'"><title>Полка '+(index+1)+'</title>'+
       (selected?rect(X(q.x),Y(q.y+q.h),q.w*k,Math.max(2,q.h*k),'#9bc7f1','#2468a6'):'')+
       '<rect x="'+num(X(q.x))+'" y="'+num(cy-5)+'" width="'+num(q.w*k)+'" height="10" fill="transparent"/></g>';
   }
   for(const f of built.fittings??[]){
     const [a,b]=f.box,x=X(a[0]),y=Y(footHeight(s)+b[1]),w=(b[0]-a[0])*k,h=(b[1]-a[1])*k;
     const isRod=f.p.category==='rods';
     if(isRod&&selection?.fameId===f.id){
       const drop=fameAxisDrop(f.p.mount),value=f.offset+drop,ink=f.lockHeight?'#a45614':'#1769b5';
       const axis=Y(footHeight(s)+f.y-drop),edge=Y(footHeight(s)+f.room.high),px=x+w*.25;
       dimensions+='<g pointer-events="none" data-fame-dimension="'+f.id+'"><path d="M'+num(px)+' '+num(edge)+'V'+num(axis)+'m-3 0h6M'+num(px-3)+' '+num(edge)+'h6" stroke="'+ink+'" fill="none"/>'+
        '<text x="'+num(px+5)+'" y="'+num((edge+axis)/2+3)+'" font-size="10" fill="'+ink+'" stroke="#fff" stroke-width="3" paint-order="stroke">'+mmText(value)+'</text></g>';
     }
     drawing+='<g pointer-events="none" data-fitted-article="'+f.p.article+'" data-fitting-key="'+f.id+'"><title>'+f.p.name+' · AKS '+f.p.article+'</title><rect x="'+num(x)+'" y="'+num(y)+'" width="'+num(w)+'" height="'+num(h)+'" rx="1" fill="'+(isRod?'#746c61':'#719d8a')+'" fill-opacity="'+(isRod?'.85':'.20')+'" stroke="#3c7565" stroke-width=".8"/>'+
       (w>33&&h>10?'<text x="'+num(x+w/2)+'" y="'+num(y+h/2+3)+'" text-anchor="middle" font-size="9" fill="#244e45">'+f.p.article+'</text>':'')+'</g>';
     if(editor){
       const hitHeight=Math.min(14,Math.max(h,6));
       const local=f.column!=null?' data-column="'+f.column+'" data-opening="'+f.opening+'"':'';
       handles+='<g role="button" tabindex="0" data-niche="'+f.level+'" data-section="'+f.section+'"'+local+' data-fitting-id="'+f.id+'" data-scale="'+k+'" data-bounds="'+[x,y,w,h].map(num).join(' ')+'" aria-label="'+f.p.name+' · '+f.p.article+'"><title>'+f.p.name+' · потяните для переноса, Ctrl для копии</title><rect x="'+num(x)+'" y="'+num(y+(h-hitHeight)/2)+'" width="'+num(Math.max(w,5))+'" height="'+num(hitHeight)+'" fill="transparent"/></g>';
     }
   }
   for(const r of built.rods??[]){
     const y=Y(footHeight(s)+r.y),l=X(r.left),right=X(r.left+r.width),h=Math.max(2.6,k*(r.product.family==='round'?25:30));
     const active=selection?.rodId===r.id,fill={chrome:'#aebbbd',black:'#42484a',white:'#f2f1eb'}[r.product.finish];
     if(active){
       const edgeY=Y(footHeight(s)+(r.anchor==='top'?r.high:r.low)),px=l+(right-l)*.24,mid=(y+edgeY)/2;
       dimensions+='<g pointer-events="none" data-rod-dimension="'+r.id+'"><path d="M'+num(px)+' '+num(edgeY)+'V'+num(y)+'m-3 0h6 M'+num(px-3)+' '+num(edgeY)+'h6" stroke="#1769b5" fill="none"/>'+
        '<text x="'+num(px-4)+'" y="'+num(mid+3)+'" text-anchor="end" font-size="10" fill="#174c80" stroke="#fff" stroke-width="3" paint-order="stroke">'+r.offset+'</text></g>';
     }
     const local=r.column!=null?' data-column="'+r.column+'" data-opening="'+r.opening+'"':'';
     handles+='<g class="rod-target" role="button" tabindex="0" data-section="'+r.section+'" data-niche="'+r.level+'"'+local+' data-rod-id="'+r.id+'" data-scale="'+k+'" aria-label="Штанга AKS '+r.article+', секция '+(r.section+1)+'"><title>Штанга '+r.article+' · '+r.offset+' мм '+(r.anchor==='top'?'от верха':'от низа')+' ниши</title>'+
        '<rect x="'+num(l)+'" y="'+num(y-7)+'" width="'+num(right-l)+'" height="14" fill="transparent"/>'+
        rect(l,y-h/2,right-l,h,fill,active?'#1769b5':edge)+line(l+2,y-h*.2,right-2,y-h*.2,'opacity=".35"')+
        rect(l,y-h/2-1.4,2.5,h+2.8,fill)+rect(right-2.5,y-h/2-1.4,2.5,h+2.8,fill)+'</g>';
   }
   if(!s.kitchenModel||built.drawerBanks.some(b=>b?.internal))for(const hinge of built.hingeLocations??[]){
     const px=X(hinge.x),py=Y(hinge.y-s.elevation+deferredFootLift(s)),dx=hinge.side==='left'?5:-5;
     const drag=!s.kitchenModel&&hinge.key?' data-hinge-key="'+hinge.key+'" data-hinge-index="'+hinge.index+'" data-scale="'+k+'"':'';
     drawing+='<g data-hinge-article="'+hinge.article+'"'+drag+' role="img"><title>Петля '+hinge.article+' · снизу '+num(hinge.fromBottom)+' мм · сверху '+num(hinge.fromTop)+' мм'+(hinge.locked?' · зафиксирована':'')+'</title>'+
      '<circle cx="'+num(px)+'" cy="'+num(py)+'" r="5" fill="'+(hinge.locked?'#ffe4b2':'transparent')+'"/>'+
      '<path d="M'+num(px)+' '+num(py-3)+'v6m0 -3h'+dx+'" stroke="'+(hinge.locked?'#ac500d':'#276783')+'" stroke-width="1.5" fill="none"/></g>';
   }
   if(!editor)drawing+=label(200,313,'Секция '+(section+1)+' · '+widths[section]+' мм');
 }
 if(view==='fronts'||view==='sections'){
   for(const conflict of built.hingeConflicts??[]){
     const px=X(conflict.x??(conflict.side==='left'?-1:1)*(W/2-s.thickness/2)),py=Y(conflict.y-s.elevation+deferredFootLift(s));
     drawing+='<g role="img" aria-label="Конфликт петель · секция '+(conflict.section+1)+'">'+circle(px,py,7,'#fff0eb','#b53d2a')+
       '<text x="'+num(px)+'" y="'+num(py+4)+'" text-anchor="middle" fill="#8b2515" font-size="12">!</text></g>';
   }
 }
 if(zoom){
   drawing+=line(X(built.envelope.minX)-10,Y(0)+1,X(built.envelope.maxX)+10,Y(0)+1);
   for(const [key,sign] of [['left',-1],['right',1]]){
     const extra=plinthExtension(s,key),x=X(sign*(W/2+extra));
     const text=extra?'До стены · +'+extra+' мм':plinthPanel(s)?floorSide(s,key)?'Стойка в пол':'До края / стены':'Без цоколя';
     drawing+=line(x,Y(0)+2,x,257)+line(x,257,200+sign*98,257)+label(200+sign*98,279,text);
   }
 }
 if(facade&&s.coupeMS161){
   const plan=msCabinetPlan(s),color=finishes[plan.finish][1],openingTop=H-s.thickness;
   for(const leaf of [...plan.leaves].sort((a,b)=>a.lane-b.lane)){
     const x=X(-plan.B/2+leaf.x);
     for(const p of leaf.pieces){
       const tint={wood:'#cfaa83',board:'#f3f1e9',mirror:'#a4b7c6',glass:'#d9eae9'}[p.kind];
       drawing+=rect(x,Y(openingTop-plan.T+15+p.y+p.h),plan.W*k,p.h*k,tint,color);
     }
   }
   drawing+=label(200,279,'MS '+plan.series.sku+' · '+plan.n+' ств. · '+plan.B+' × '+plan.T+' мм');
 }
 if(editor&&selection.bodySizing){
   const mid=X(0),cy=Y(H/2),top=Y(H),low=Y(footHeight(s));
   const bottom=Y(0),x1=X(-W/2),x2=X(W/2),dimY=bottom+(outer&&s.nicheSplits?.length?25:16);
   const dimX=outer?x1-72:selection.drawerDetail&&section===0&&s.sections>1?x2+25:x1-25;
   const side=dimX<x1?x1:x2;
   const tag=(x,y,n,angle=0)=>'<g transform="translate('+num(x)+' '+num(y)+') rotate('+angle+')">'+
    '<rect x="-15" y="-6" width="30" height="12" rx="3" fill="#e1efe8"/>'+
    '<text text-anchor="middle" y="2.8" font-size="8.5" font-weight="600" fill="#14513e">'+mmText(n)+'</text></g>';
   dimensions+='<g data-case-dimensions="" pointer-events="none" aria-hidden="true">'+
    '<path d="M'+num(side)+' '+num(top)+'H'+num(dimX)+'V'+num(bottom)+'H'+num(side)+
    'M'+num(x1)+' '+num(bottom)+'V'+num(dimY)+'H'+num(x2)+'V'+num(bottom)+'" stroke="#839e90" stroke-width=".6" fill="none"/>'+
    [[dimX,top],[dimX,bottom],[x1,dimY],[x2,dimY]].map(([x,y])=>'<path d="M'+num(x-2)+' '+num(y+2)+'l4 -4" stroke="#246149" stroke-width=".9"/>').join('')+
    tag(dimX,cy,H,-90)+tag(mid,dimY,W)+'</g>';
   const grip=(edge,x,y,vertical,value,label)=>{
    return '<g data-body-edge="'+edge+'" data-scale="'+k+'" tabindex="0" role="button" aria-label="'+label+' · '+value+' мм" cursor="'+(vertical?'ns':'ew')+'-resize">'+
     '<title>'+label+'. Потяните за край или нажмите для точного ввода.</title>'+
     '<rect x="'+num(x-7)+'" y="'+num(y-7)+'" width="14" height="14" fill="transparent"/>'+
     '<circle cx="'+num(x)+'" cy="'+num(y)+'" r="5.6" fill="#22634e" stroke="white" stroke-width=".75"/>'+
     '<path transform="translate('+num(x)+' '+num(y)+') rotate('+(vertical?90:0)+')" d="M-3.1 0h6.2m-2 -2 2 2 -2 2M-1.1 -2l-2 2 2 2" fill="none" stroke="white" stroke-linecap="round" stroke-linejoin="round" stroke-width=".85"/>'+
     '<text x="'+num(x)+'" y="'+num(y+(edge==='top'?15:-9))+'" text-anchor="middle" pointer-events="none" font-size="9" font-weight="600" fill="#134d3b" paint-order="stroke" stroke="#fff" stroke-width="2">'+value+'</text></g>';
   };
   ends+=grip('left',x1-8,actions?Y(H*.68):cy,false,W,'Ширина корпуса · левая боковина');
   ends+=grip('right',x2+8,actions?Y(H*.68):cy,false,W,'Ширина корпуса · правая боковина');
   const bodyX=actions&&(s.sections>1||s.nicheSplits?.length)?x1+(x2-x1)*.12:mid;
   ends+=grip('top',bodyX,top,true,s.height,'Высота корпуса · крыша');
   if(s.bottomFit!=='none')ends+=grip('bottom',bodyX,low,true,s.height,'Высота корпуса · дно');
 }
 if(editor)for(const p of s.nichePanels??[]){
   const item=built.parts.find(part=>part.key==='custom-'+p.id)?.item;
   if(!item||!/^[a-f0-9]{10}$/.test(p.id))continue;
   const q=panel(item),x=X(q.x),y=Y(q.y+q.h),w=q.w*k,h=q.h*k;
   const edge=(a,b,c,d,dir)=>'<path d="M'+num(a)+' '+num(b)+'L'+num(c)+' '+num(d)+'" data-own-resize="'+dir+'" stroke="transparent" stroke-width="2.6" fill="none" pointer-events="stroke" cursor="'+(dir==='left'||dir==='right'?'ew':'ns')+'-resize"/>';
   const ends=(p.axis!=='side'&&w>9?edge(x+w,y,x+w,y+h,'right')+(p.positionLocked?'':edge(x,y,x,y+h,'left')):'')+
     (p.axis!=='horizontal'&&h>9?edge(x,y,x+w,y,'top')+(p.positionLocked?'':edge(x,y+h,x+w,y+h,'bottom')):'');
   handles+='<g role="button" aria-label="Собственная деталь '+p.length+' × '+p.width+' мм'+(p.positionLocked?' · положение зафиксировано':'')+'" aria-pressed="false" tabindex="0" data-own-panel="'+p.id+'" data-scale="'+k+'" cursor="'+(p.positionLocked?'default':'move')+'"><title>'+(p.positionLocked?'Положение зафиксировано. ':'')+'Двойной щелчок для размеров. Потяните за край или угол для изменения размера</title>'+
    '<rect x="'+num(x)+'" y="'+num(y)+'" width="'+num(w)+'" height="'+num(h)+'" fill="transparent" pointer-events="all"/>'+
    ends+
    '<circle data-own-resize="" cx="'+num(x+w)+'" cy="'+num(y)+'" r="2" fill="#326e89" pointer-events="all" cursor="'+(p.axis==='side'?'ns':p.axis==='horizontal'?'ew':'nesw')+'-resize"/></g>';
 }
 if(view==='sections'&&s.builtIn){
  const x1=X(-s.width/2),x2=X(s.width/2),y1=Y(0),y2=Y(s.height);
  const borders={left:[x1,y1,x1,y2],right:[x2,y1,x2,y2],top:[x1,y2,x2,y2],bottom:[x1,y1,x2,y1]};
  for(const key of s.builtIn.omit){
   const [x,y,a,b]=borders[key];
   drawing+='<path data-opening-edge="'+key+'" d="M'+num(x)+' '+num(y)+'L'+num(a)+' '+num(b)+'" stroke="#a65427" stroke-width="1.5" stroke-dasharray="4 3" pointer-events="none"><title>Граница проёма без панели</title></path>';
  }
  for(const {item,key} of built.parts){
   const m=/^shelf-(\d+)-\d+$/.exec(key);
   if(!m||item.blank_binding)continue;
   const y=Y(item.elevation_mm-s.elevation);
   for(const [side,x,sign] of [['left',x1,1],['right',x2,-1]]){
    if(!s.builtIn.omit.includes(side)||Number(m[1])!==(side==='left'?0:s.sections-1))continue;
    drawing+='<path data-wall-support="'+key+'" d="M'+num(x)+' '+num(y)+'v5l'+(sign*6)+' -5Z" fill="#a65427" pointer-events="none"><title>Монтаж к стене · низ полки от пола '+num(item.elevation_mm)+' мм</title></path>';
   }
  }
 }
 if(actions)handles=drawerTargets(built,X,Y,k,selection.activeDrawer)+handles;
 if(hidden)dimensions='';
 return view==='sections'?'<g data-cabinet-art="">'+drawing+'<g data-measurements="">'+dimensions+'</g>'+handles+ends+'</g>'+selectedOutline:drawing;
}
function underside(s,envelope,selection){
 const k=Math.min(318/envelope.width,222/s.depth),L=200-(s.width/2+envelope.centerX)*k,T=162-s.depth*k/2;
 const X=x=>200+(x-envelope.centerX)*k,Y=z=>162+z*k;
 let d=rect(L,T,s.width*k,s.depth*k,wood),t=s.thickness*k;
 for(const side of ['left','right']){
  const stock=(s.partFits?.[side]?.stock??s.thickness)*k;
  d+=rect(side==='left'?L:L+s.width*k-stock,T,stock,s.depth*k,end);
 }
 d='<g data-assembly-layer="body">'+d+'</g><g data-assembly-layer="plinth">';
 for(const board of [...plinthBoards(s),...plinthRear(s)])d+=rect(X(board.x-board.width/2),Y(board.z-s.thickness/2),board.width*k,t,'#c2d2c8');
 for(const panel of plinthReturns(s))d+=rect(X(panel.x-panel.width/2),Y(panel.z-panel.depth/2),panel.width*k,panel.depth*k,'#bb8251');
 const fitting=feetCatalogue.find(f=>f.article===s.feet?.article);
 d+='</g><g data-assembly-layer="feet">';
 const editable=selection?.editFeet&&customFeetAllowed(s),keys=editable?footKeys(s):[];
 const selected=keys.includes(selection?.footKey)?selection.footKey:keys[0];
 for(const [i,f] of footPlan(s).entries()){
   const x=X(f.x),y=Y(f.z),r=Math.max(4,(fitting?.radius??12)*k);
   if(editable)d+='<g data-move-foot="'+keys[i]+'" data-scale="'+k+'" tabindex="0" role="button" aria-label="Опора '+(i+1)+'" aria-pressed="'+(keys[i]===selected)+'" cursor="grab"><title>Опора '+(i+1)+'. Перетащите или выберите для ввода координат.</title>';
   if(fitting?.hull&&!f.centre)d+=polygon(fitting.hull.map(v=>{const [a,b]=turn(v,f.yaw);return [X(f.x+a),Y(f.z+b)];}),'#bdd8cd');
   d+=circle(x,y,r,'#d3e6dc')+circle(x,y,Math.max(2,r*.42),accent);
   if(editable)d+='<circle cx="'+num(x)+'" cy="'+num(y)+'" r="'+num(Math.max(8,r+1))+'" fill="transparent" stroke="'+(keys[i]===selected?'#aa4b18':'transparent')+'" stroke-width="2"/></g>';
 }
 return d+'</g>'+label(200,T-12,'Задний край')+label(200,T+s.depth*k+22,'Передний край');
}
function rear(built){
 const s=built.spec,W=s.width,H=s.height+footHeight(s),k=Math.min(320/W,263/H);
 const X=x=>200-x*k,Y=y=>294-y*k;
 let d='<g data-assembly-layer="body">'+rect(X(W/2),Y(H),W*k,s.height*k,wood)+'</g>';
 const rearParts=built.parts.filter(p=>/^back(?:-grid-[0-5]-[0-5]|-section-[0-3]|-right)?$/.test(p.key));
 function contours(){
  return rearParts.map(({item:i})=>(i.blank_cutouts??[]).map(op=>{
   const y=i.elevation_mm-s.elevation+deferredFootLift(s);
   const pts=openingPoints(op,i.blank_width_mm,i.blank_length_mm).map(([a,b])=>
    num(X(i.x-i.width/2+b))+','+num(Y(y+i.height-a))).join(' ');
   return '<g data-assembly-layer="back"><polygon points="'+pts+'" fill="#fff" stroke="'+accent+'" stroke-width="1"/></g>';
  }).join('')).join('');
 }
 if(s.backGrid||s.backPanels){
  if(s.backPanels)d=openBack();
  for(const {item:i,key} of rearParts){
   const y=i.elevation_mm-s.elevation+deferredFootLift(s);
   d+='<g data-layout-panel="'+key+'">'+rect(X(i.x+i.width/2),Y(y+i.height),i.width*k,i.height*k,i.blank_thickness_mm<10?'#f5f4ee':'#ede3cf');
   if(i.width*k>=52&&i.height*k>=14)d+='<text x="'+num(X(i.x))+'" y="'+num(Y(y+i.height/2))+'" text-anchor="middle" fill="'+edge+'" font-size="8">'+i.width+' × '+i.height+'</text>';
   d+='</g>';
  }
  if(s.backPanels){
   for(const [i,span] of sectionSpans(s).entries()){
    const type=s.backPanels[i],x=X(span.right-W/2),w=k*(span.right-span.left);
    const title=type==='open'?'Без стенки':type==='hdf'?'ХДФ 3':'ЛДСП '+s.thickness;
    const note='Секция '+(i+1)+' · '+title;
    d+='<g data-back-choice-target="'+i+'" role="button" aria-label="'+note+'" tabindex="0" cursor="pointer"><title>'+note+'</title>'+
     '<rect x="'+num(x)+'" y="'+num(Y(H))+'" width="'+num(w)+'" height="'+num(s.height*k)+'" fill="transparent" stroke="#437665" stroke-width=".6"/>'+
     '<rect x="'+num(x+1)+'" y="'+num(Y(H)+4)+'" width="'+num(Math.max(1,w-2))+'" height="14" rx="2" fill="#e1f3eb"/>'+
     '<text x="'+num(x+w/2)+'" y="'+num(Y(H)+14)+'" font-size="8" text-anchor="middle" fill="#1c4939">'+(w>=56?(i+1)+' · '+title:i+1)+'</text></g>';
   }
  }
  return d+contours();
 }
 const p=built.parts.find(p=>p.key==='back')?.item;
 if(!p)return openBack();
 const y=p.elevation_mm-s.elevation+deferredFootLift(s);
 d+='<g data-layout-panel="back">'+rect(X(p.x+p.width/2),Y(y+p.height),p.width*k,p.height*k,s.backThickness?'#ede3cf':'#f5f4ee')+'</g>';
 const second=built.parts.find(p=>p.key==='back-right')?.item;
 if(second){
  d+='<g data-layout-panel="back-right">'+rect(X(second.x+second.width/2),Y(y+second.height),second.width*k,second.height*k,'#f5f4ee')+'</g>';
  const seam=p.x+p.width/2;
  for(const [side,levels] of seamNails(s).entries())for(const h of levels)
   d+='<g data-assembly-layer="fixing">'+circle(X(seam+(side?1:-1)*s.thickness/4),Y(h+footHeight(s)),1.1,accent)+'</g>';
 }
 const meta={spec:s,group_id:p.item_id.slice(0,-5)};
 const rows=backRows({...p,assistant_carcass:meta});
 for(const r of rows){
   const cam=r.kind==='cam',inset=cam?34:14;
   d+='<g data-assembly-layer="fixing">'+circle(X(r.x+r.dx*inset),Y(y+r.y+r.dy*inset),cam?2.9:1.75,cam?accent:'#fff')+'</g>';
 }
 return d+contours();
 function openBack(){
   return built.parts.filter(({item:i})=>i.blank_axis!=='front'&& !/^back($|-)/.test(i.item_id.split(':').at(-1))).map(({item:i,key})=>{
     const y=i.elevation_mm-s.elevation+deferredFootLift(s);
     return '<g data-layout-panel="'+key+'">'+rect(X(i.x+i.width/2),Y(y+i.height),i.width*k,i.height*k,wood)+'</g>';
   }).join('');
 }
}
export function wardrobeDrawing(built,view='body',section=0,front=built.spec.front,selectedShelf=null,selection=null){
 if(view==='surround'||view==='upper-fronts'){
  const base=surroundDrawing(built,view,selection);
  return view==='upper-fronts'?liftDrawing(built,base):base;
 }
 const s=built.spec,feet=footPlan(s),shelves=(s.sectionShelves??Array(s.sections).fill(s.shelves)).reduce((a,b)=>a+b,0);
 const art=view==='machining'||view==='lighting'?openCabinet(built,selection??{}):view==='body'?openCabinet(built):view==='back'?rear(built):view==='feet'?underside(s,built.envelope,selection):elevationView(built,view,section,front,selectedShelf,selection);
 const notes={lighting:'Выберите деталь или линию подсветки. Стрелка показывает направление света.',machining:'Нажмите на деталь шкафа или выберите её в списке.',body:s.sections+' секц. · полок '+shelves+' · плита '+s.thickness+' мм',sections:'Вид спереди · чистая ширина выделенной секции',
   feet:feet.length?'Установлено опор: '+feet.length+' · арт. '+s.feet.article:'Опоры не выбраны',
   plinth:plinthPanel(s)||s.feet?.toeSkipFront&&s.feet.toeMode!=='none'?'Планка '+plinthHeight(s)+' мм · верхний зазор '+plinthGap(s)+' мм':'Цоколь для этого исполнения отсутствует',
   back:s.backPanels?'Вид сзади. Нажмите на секцию для выбора стенки.':s.backThickness?'ЛДСП '+s.backThickness+' мм · ● эксцентрик   ○ шкант':s.backMount?backMountLabel(s.backMount):s.back?'Накладная ЛХДФ 3 мм':'Открытый корпус без задней стенки',
   fronts:s.liftFront?'Подъёмные фасады антресоли. Открывание вверх на газлифтах AKS.':s.coupeMS161?'Двери купе в проёме между боковинами, крышей и нижней направляющей.':front?(front.division?.gola?'Профиль S · между фасадами 30 мм. ':front.topProfile?'Верхний профиль L · 30 мм. ':'')+(Object.values(front.hinges??{}).some(s=>s.modusFrame)?
    'Выберите дверь на схеме. Ручка Modus настраивается в параметрах рамки.':'Выберите дверь на схеме. Ручку можно перетащить.'):'Открытый шкаф'};
 let box;
 if(view==='fronts'&&selection?.editFronts&&front?.division&&art.includes('data-front-height-seam=')){
   // Keep the grip and numbered shelves legible in the narrow side-by-side pane.
   const span=Math.max(210,built.width*Math.min(328/built.width,224/(built.height+footHeight(s)))+96);
   box=[num(200-span/2),0,num(span),324].join(' ');
 }
 if(view==='sections'&&selection?.editor){
   const scale=Math.min(328/built.width,258/(built.height+footHeight(s)));
   const span=Math.max(146,built.width*scale+(selection.sheetActions?170:selection.bodySizing&&selection.drawerDetail?162:66));
   box=[num(200-span/2),selection.sheetActions?4:selection.bodySizing?-10:-8,num(span),selection.sheetActions?320:selection.bodySizing?327:311].join(' ');
 }
 const output={svg:sheet(view,art,box),caption:notes[view]};
 return view==='fronts'&&s.liftFront?liftDrawing(built,output):output;
}
