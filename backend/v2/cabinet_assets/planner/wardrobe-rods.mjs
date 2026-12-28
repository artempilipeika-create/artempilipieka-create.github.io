import {rearClearance,backTrim} from './panel-machining.mjs';
import {individualStock} from './wardrobe-layout.mjs';
import {verifiedRod,mountRows} from './rod-mounts.mjs';
import {mezzanineGeometry,upperLayout,upperShelfLevels} from './wardrobe-surround.mjs';
import {upperLeaves,upperLiftPlan,upperLiftNote,planLoftHardware} from './kitchen-loft-hardware.mjs';
import {bridgeTag,supportBay,nestedBay} from './wardrobe-hardware-bays.mjs';
import catalogue from './wardrobe-rods.json' with {type:'json'};
import {columnWidths,nicheSlot,sectionWidths,splitAt,dividerKey,panelThickness} from './wardrobe-layout.mjs';
import {footHeight} from './plinth-options.mjs';
import {measuredRooms,installedShelfLevels} from './wardrobe-gola-shelves.mjs';
import {localPoint,worldPoint} from './blank-bindings.mjs';

export {catalogue as rodCatalogue};
export const rodFinish={chrome:'Хром',black:'Чёрная',white:'Белая'};
export function rodLabel(article){
 const p=catalogue[article];
 return (p.family==='round'?'Круглая Ø25':'Овальная 30×15')+' · '+rodFinish[p.finish]+' · '+String(p.wallMm).replace('.',',')+' мм';
}
export function sameRodCell(a,b){
 return a.section===b.section&&a.level===b.level&&(a.nested??null)===(b.nested??null)&&(a.bridge??null)===(b.bridge??null)&&(a.column??null)===(b.column??null)&&(a.column==null||(a.opening??0)===(b.opening??0));
}
import {SLIDING_RESERVE} from './modus-ms161.mjs';
export function rodRoom(s,cell,levels){
 const {section,level}=cell,widths=sectionWidths(s);
 if(!Number.isInteger(section)||section<0||section>=s.sections)throw Error('Выберите секцию для штанги.');
 const base=measuredRooms(s,section,level,null,levels)[level],zone=splitAt(s,section,level);
 if(!base)throw Error('Выберите существующую нишу для штанги.');
 let bay=supportBay(zone,base,cell,s.thickness);
 const old=s.drawerBanks?.[nicheSlot(section,0)];
 if(old&&!old.layout)throw Error('Сначала привяжите блок шуфляд этой секции к нише.');
 const bank=s.drawerBanks?.[nicheSlot(section,level,cell.column??0)];
 if(zone?.kind==='drawers'||bank&&(bank.columnOpening==null||bank.columnOpening===(cell.opening??0)))
   throw Error('Эту нишу занимают шуфляды. Выберите проём над ними.');
 let left=-s.width/2+panelThickness(s,'left')+widths.slice(0,section).reduce((x,w)=>x+w+s.thickness,0);
 let width=widths[section],low=base.bottom,high=base.top;
 let lhs=section===0?'left':'divider-'+(section-1),rhs=section===s.sections-1?'right':'divider-'+section;
 const sub=nestedBay(zone,base,cell,s.thickness,width,lhs,rhs);
 if(sub){
   left+=sub.left;
   ({width,low,high,lhs,rhs}=sub);
   bay=sub;
 }else if(zone){
   const column=zone.columns?.[cell.column];
   if(!column)throw Error('Выберите проём слева или справа от перегородки.');
   const room=cell.bridge?bay:measuredRooms(s,section,level,cell.column,levels)[cell.opening??0];
   if(!room)throw Error('Выберите существующий проём колонки.');
   const halves=columnWidths(zone,width),a=bay?.left??cell.column,b=bay?.right??cell.column+1;
   width=halves.slice(a,b).reduce((sum,w)=>sum+w+(zone.postStock??18),-(zone.postStock??18));low=room.bottom;high=room.top;
   if(a>0)lhs=dividerKey(zone,a-1);
   if(b<halves.length)rhs=dividerKey(zone,b-1);
   left+=halves.slice(0,a).reduce((total,span)=>total+span+(zone.postStock??18),0);
 }else if(cell.column!=null)throw Error('Для этой штанги нужна перегородка в выбранной нише.');
 const innerRear=rearClearance(s)+(s.bottomFit==='none'&&s.sections>1?s.thickness:0);
 const frontSetback=s.coupeMS161?SLIDING_RESERVE:zone?(s.dividerSetback??s.shelfSetback??1):s.sections>1?(s.dividerSetback??1):0;
 return {left,width,low,high,lhs,rhs,rear:-s.depth/2+innerRear,usableDepth:s.depth-innerRear-frontSetback,
   ...(bay?{topMount:bay.topMount,bottomMount:bay.bottomMount}:{}),...(sub?{columnBoard:sub.columnBoard}:{})};
}
export function rodLimits(room,article,anchor){
 const [minY,maxY,minZ,maxZ]=catalogue[article].bounds;
 const fromTop=anchor==='top',span=room.high-room.low;
 return {min:Math.ceil(fromTop?maxY:-minY),max:Math.floor(span-(fromTop?-minY:maxY)),
   near:Math.ceil(-minZ),far:Math.floor(room.usableDepth-maxZ-(room.frontKeepout??0))};
}
export function newRod(cell,room){
 const limit=rodLimits(room,'22109','top');
 return {id:crypto.randomUUID(),section:cell.section,level:cell.level,
   ...(cell.column!=null?{column:cell.column,opening:cell.opening??0,...bridgeTag(cell)}:{}),
   article:'22109',anchor:'top',offset:Math.min(limit.max,Math.max(limit.min,100))};
}
export function rodDatums(s,room){
 return {floor:(s.elevation??0)+footHeight(s)+room.low,roof:s.height-panelThickness(s,'top')-room.high,
  front:s.depth/2-room.rear};
}
export function resolvedRod(s,rod,room){
 const {floor,roof,front}=rodDatums(s,room),result={...rod};
 if(rod.floorMm!=null)result.offset=rod.floorMm-floor;
 if(rod.roofMm!=null)result.offset=rod.roofMm-roof;
 if(rod.frontMm!=null)result.fromBack=front-rod.frontMm;
 return result;
}
export function upperRodRoom(s,cell){
 const u=s.surround?.upper;
 if(s.gluedPanels?.length||s.partFits?.top||s.partFits?.left||s.partFits?.right)
  throw Error('Для штанги антресоли нужны штатные боковины и крыша без склейки и индивидуальных отступов.');
 if(!u||s.kitchenModel||(!u.openFront&&u.projection!=null))
  throw Error('Для штанги выберите открытую антресоль или фасад без выноса.');
 if(!u.openFront&&u.opening==='lift'){
   if(!u.push||u.frame||u.handle)throw Error('Для штанги нужна подъёмная антресоль с типоном и фасадом ЛДСП.');
   for(const leaf of upperLeaves(s.width,u))
    if(leaf.width<160||leaf.width>1200||!upperLiftPlan(u,leaf.width))
     throw Error('Подъёмная антресоль · '+(leaf.width<160||leaf.width>1200?'ширина створки 160–1200 мм.':upperLiftNote(u,s.width)));
 }
 const b=upperLayout(s).bays[cell.section],levels=upperShelfLevels(u,cell.section),i=cell.level;
 if(b&&!Number.isInteger(b.width))throw Error('Для штанги нужна целая ширина в мм. Задайте ось стойки антресоли вручную.');
 if(!b||b.width<100||!Number.isInteger(i)||i<0||i>levels.length||!Number.isInteger(cell.section))
  throw Error('Для штанги антресоли выберите существующую секцию и проём.');
 const base=s.height+18,inner=u.groove?Math.ceil(u.groove.offset+u.groove.width):s.back?rearClearance(s):18;
 return {upper:true,left:b.x-b.width/2,width:b.width,lhs:b.leftId,rhs:b.rightId,
  low:base+(i?levels[i-1]+18:0),high:base+(levels[i]??u.height-36),rear:-s.depth/2+inner,
  usableDepth:mezzanineGeometry(s).depth-inner,frontKeepout:!u.openFront||u.sharedFront?120:0};
}
export const hasRods=s=>Boolean(s?.rods?.length||s?.surround?.upper?.rods?.length);
export const assembledRods=(s,levels)=>[...planRods(s,levels),...planRods(s,null,true)];
export function planRods(spec,levels,upper=false){
 const ids=new Set(upper?(spec.rods??[]).map(r=>r.id):[]);
 return ((upper?spec.surround?.upper?.rods:spec.rods)??[]).map(raw=>{
   const room=upper?upperRodRoom(spec,raw):rodRoom(spec,raw,levels),rod=upper?raw:resolvedRod(spec,raw,room);
   const product=catalogue[rod.article];
   if(!product||!['top','bottom'].includes(rod.anchor)||typeof rod.id!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(rod.id)||ids.has(rod.id))throw Error('Проверьте модель и обозначение штанги.');
   ids.add(rod.id);
   const limit=rodLimits(room,rod.article,rod.anchor);
   if(!Number.isInteger(rod.offset)||rod.offset<limit.min||rod.offset>limit.max)throw Error('Штанга в секции '+(rod.section+1)+': до оси допустимо '+limit.min+'–'+limit.max+' мм.');
   const at=rod.fromBack??room.usableDepth/2;
   if(!Number.isFinite(at)||at<limit.near||at>limit.far){
    if(upper&&!spec.surround.upper.openFront&&spec.surround.upper.opening==='lift'){
     const issue=limit.far<limit.near?'Увеличьте глубину минимум на '+(limit.near-limit.far)+' мм.':
      'Допустимый отступ оси от задней стенки '+limit.near+'–'+limit.far+' мм.';
     throw Error('Штанга выходит за глубину стойки. Оставьте 120 мм перед держателем для газлифта и петель. '+issue);
    }
    throw Error('Штанга выходит за глубину стойки. Проверьте отступ от заднего края.');
   }
   return {...rod,...room,product,y:rod.anchor==='top'?room.high-rod.offset:room.low+rod.offset,z:room.rear+at,cut:room.width-product.cutAllowance};
 });
}
export function rodWarnings(rods,thickness){
 const warnings=new Set();
 for(let i=0;i<rods.length;i++)for(let j=i+1;j<rods.length;j++){
   const a=rods[i],b=rods[j],opposite=a.rhs===b.lhs||b.rhs===a.lhs;
   const shared=a.rhs===b.lhs?a.rhs:b.rhs===a.lhs?b.rhs:null;
   if(opposite&&(shared.endsWith('-divider')?18:thickness)>=32)continue;
   if(!opposite&&a.lhs!==b.lhs&&a.rhs!==b.rhs)continue;
   const clashes=a.product.holes.some(([y,z])=>b.product.holes.some(([yy,zz])=>Math.hypot(a.y+y-b.y-yy,a.z+z-b.z-zz)<3.5));
   const sameSpace=a.lhs===b.lhs&&a.rhs===b.rhs&&Math.abs(a.y-b.y)<(a.product.family==='round'?12.5:15)+(b.product.family==='round'?12.5:15)&&Math.abs(a.z-b.z)<(a.product.family==='round'?12.5:7.5)+(b.product.family==='round'?12.5:7.5);
   if(clashes||sameSpace)warnings.add('Штанги '+a.article+' (секция '+(a.section+1)+') и '+b.article+' (секция '+(b.section+1)+')'+(sameSpace?' пересекаются.':' имеют совпадающие отверстия держателей.')+' Измените высоту или глубину одной штанги.');
 }
 return [...warnings];
}

export function checkUpperRodMachining(s,rods,parts){
 for(const r of rods){
  const [y0,y1,z0,z1]=r.product.bounds;
  for(const key of [r.lhs,r.rhs]){
   const p=parts.find(p=>p.key===key)?.item;
   if(!p)throw Error('Не найдена опора штанги антресоли.');
   const axisY=(s.elevation??0)+footHeight(s)+r.y-p.elevation_mm;
   const axisZ=r.z-p.z+p.depth/2;
   for(const cut of p.blank_machining??[]){
    if(!['groove','rabbet'].includes(cut.kind)||!['x0','x1'].includes(cut.edge))continue;
    const z=cut.edge==='x0'?cut.offset??0:p.depth-(cut.offset??0)-cut.width;
    if(axisZ+z1>z&&axisZ+z0<z+cut.width&&axisY+y1>(cut.start??0)&&axisY+y0<p.height-(cut.end??0))
     throw Error('Держатель штанги антресоли попадает в паз стойки. Измените отступ штанги или положение паза.');
   }
  }
 }
}

export function fitRodDepth(spec,rod,room,placed){
 const {near,far}=rodLimits(room,rod.article,rod.anchor);
 const center=rod.fromBack??room.usableDepth/2;
 for(const shift of rod.lockDepth||rod.frontMm!=null?[0]:[0,8,-8,16,-16]){
   const depth=shift?Math.round(center)+shift:center;
   if(depth<near||depth>far)continue;
   const candidate=shift?{...rod,fromBack:depth}:rod;
   const [fitted]=planRods({...spec,rods:[candidate]});
   if(!placed.some(other=>rodWarnings([other,fitted],spec.thickness).length))return {rod:candidate,fitted};
 }
 return null;
}

// One real host for the mesh and hardware schedule, even in a niche without a roof.
export function rodHostKey(s){
 const absent=s.builtIn?.omit??[];
 return ['top','left','right'].find(key=>!absent.includes(key))??'divider-0';
}
export function rodDatum(it,{upper=false,fitting=false}={}){
 const s=it.assistant_carcass.spec,k=rodHostKey(s);
 const left=panelThickness(s,'left'),right=panelThickness(s,'right');
 // The room is measured from the case, while meshes and export use the roof.
 // Side grooves shift a shortened roof by half its rear trim. Keep the
 // original datum of an equal-sided rail even when adding another fitting.
 const u=s.surround?.upper;
 const trimmed=fitting?individualStock(s):left!==right||upper&&u&&!u.openFront&&u.opening==='lift';
 if(k==='top')return {x:s.topFit==='overlay'?0:(left-right)/2,y:s.height-panelThickness(s,'top'),
   z:trimmed?backTrim(s.backMount)/2:0};
 const x=k==='left'?(left-s.width)/2:k==='right'?(s.width-right)/2:-s.width/2+left+sectionWidths(s)[0]+s.thickness/2;
 return {x,y:k==='divider-0'?panelThickness(s,'bottom'):0,z:(it.depth-s.depth)/2};
}

export function nativeRods(items){
 const byId=new Map(items.map(it=>[it.item_id,it])),out=[],groups=new Map();
 for(const {assistant_carcass:meta} of items)if(hasRods(meta?.spec))groups.set(meta.group_id,rodHostKey(meta.spec));
 for(const [id,key] of groups){
   const host=byId.get(id+':'+key);
   if(!hasRods(host?.assistant_carcass?.spec))throw Error('Не найдена несущая деталь шкафа со штангой. Пересоберите шкаф в конструкторе.');
   const meta=host.assistant_carcass;
   const s=meta.spec,rods=assembledRods(s,installedShelfLevels(items,id)),issues=rodWarnings(rods,s.thickness);if(issues.length)throw Error(issues.join(' '));
   const rotation=host.rotation??0,center=localPoint(host,rotation),datum=rodDatum(host);
   const upperZ=center.z-rodDatum(host,{upper:true}).z;
   center.x-=datum.x;center.z-=datum.z;
   const upper=s.surround?.upper;
   if(upper?.rods?.length&&!upper.openFront&&upper.opening==='lift'){
    const d=mezzanineGeometry(s),front=upperZ+d.front-d.door,base=host.elevation_mm-datum.y+s.height;
    const same=(a,b)=>Math.abs(a-b)<.001;
    const upperPanel=(name,axis,x,setback=0)=>{
      const p=byId.get(id+':'+name);
      if(!p||p.blank_axis!==axis||p.rotation!==rotation||p.assistant_carcass?.group_id!==id||
         !same(localPoint(p,rotation).x,center.x+x)||!same(localPoint(p,rotation).z+p.depth/2,front-2-setback))
       throw Error('Проверьте положение опор антресоли перед установкой штанги и газлифтов.');
      return p;
    };
    for(const [name,y] of [['mezz-bottom',base],['mezz-top',base+upper.height-18]]){
      const p=upperPanel(name,'horizontal',0);
      if(!same(p.elevation_mm,y)||p.height!==18||p.width!==s.width-36)
       throw Error('Проверьте стык 18 + 18 мм, дно и крышу антресоли.');
    }
    for(const [section,{leftId,rightId,x,width}] of upperLayout(s).bays.entries()){
      for(const [index,y] of upperShelfLevels(upper,section).entries()){
        const p=upperPanel('mezz-shelf-'+section+'-'+index,'horizontal',x,52);
        if(!same(p.elevation_mm,base+18+y)||p.height!==18||!same(p.width,width-2))
          throw Error('Проверьте полку антресоли. Штанга и газлифт рассчитаны по положению полки в конструкторе.');
      }
      for(const [name,axis] of [[leftId,x-width/2-9],[rightId,x+width/2+9]]){
        const p=upperPanel(name,'side',axis);
        if(p.width!==18||p.elevation_mm>base+18||p.elevation_mm+p.height<base+upper.height-18)
         throw Error('Проверьте высоту и толщину опор антресоли для штанги и газлифтов.');
      }
    }
    for(const leaf of upperLeaves(s.width,upper)){
     const door=byId.get(id+':'+leaf.key);
     if(!door||door.rotation!==rotation||door.depth!==18||door.height!==upper.height-3||
         !same(door.elevation_mm,base+1.5)||Math.abs(door.width-leaf.width)>.001||
         Math.abs(localPoint(door,rotation).z-door.depth/2-front)>.001||
         Math.abs(localPoint(door,rotation).x-center.x-leaf.x)>.001)
      throw Error('Проверьте положение подъёмного фасада антресоли перед установкой штанги.');
     const result=planLoftHardware(door,items),expected=upperLiftPlan(upper,leaf.width);
     if(result.issue||result.parts.filter(p=>p.kitchen_loft_hardware==='spring').length!==expected.count)
      throw Error(result.issue||'Сверьте опоры газлифтов антресоли и обе стойки штанги.');
    }
   }
   for(const r of rods){
     const source=verifiedRod(r),originZ=r.upper?upperZ:center.z;
     const left=byId.get(meta.group_id+':'+r.lhs),right=byId.get(meta.group_id+':'+r.rhs);
     if(!left||!right||left.rotation!==rotation||right.rotation!==rotation)throw Error('Проверьте обе стойки штанги в секции '+(r.section+1)+'.');
     const lx=localPoint(left,rotation).x+left.width/2,rx=localPoint(right,rotation).x-right.width/2;
     if(Math.abs(rx-lx-r.width)>.01||Math.abs(lx-center.x-r.left)>.01)throw Error('Положение стоек штанги изменилось. Проверьте шкаф в конструкторе.');
     const supports=[left,right].map(item=>{
       const pos=localPoint(item,rotation);
       return {key:item.item_id.slice(id.length+1),item:{...item,x:pos.x-center.x,z:pos.z-originZ}};
     });
     mountRows(r,supports,host.elevation_mm-datum.y);
     out.push({name:'Штанга AKS '+rodLabel(r.article)+(r.upper?' · антресоль':'')+' · секция '+(r.section+1),wardrobe_rod:true,article:r.article,
       rod_id:r.id,host_blank_id:left.item_id,joined_panel_id:right.item_id,source_file:source.file,source_sha256:source.sha,
       span_mm:r.width,cut_mm:r.cut,holders_included:2,elastic_resize:true,rotation,
       position:{...worldPoint({x:lx,z:originZ+r.z},rotation),y:host.elevation_mm-datum.y+r.y}});
   }
 }
 return out;
}
