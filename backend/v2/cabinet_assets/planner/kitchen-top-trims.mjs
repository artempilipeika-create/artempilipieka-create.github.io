import {kitchenKBPlans} from './kitchen-upper-kb.mjs';
import {blankItem} from './blanks-model.mjs';
import {localPoint,worldPoint} from './blank-bindings.mjs';
import {DEFAULT_MATERIALS,kitchenGroup,sourceFrontProjection} from './furniture-core.mjs';
import {KITCHEN_TRIM_SHEET,kitchenTrimAnchorId,kitchenTrimDatums} from './kitchen-trims.mjs';
import {mezzanineGeometry} from './wardrobe-surround.mjs';
import {stockMezzaninePlans} from './kitchen-stock-mezzanine.mjs';

export const DEFAULT_TOP_TRIM=Object.freeze({width:80,projection:20});
export const KITCHEN_CORNICE_THICKNESS=18;
const thickness=KITCHEN_CORNICE_THICKNESS,maxLength=KITCHEN_TRIM_SHEET-20;
// Allow a mounting gap up to the standard 20 mm overhang without moving a cabinet.
const maxMountingGap=DEFAULT_TOP_TRIM.projection;

export function topTrimSettings(settings){
 const {width,projection}={...DEFAULT_TOP_TRIM,...settings};
 if(![width,projection].every(Number.isInteger)||width<40||width>250||projection<0||projection>width-thickness)
  throw Error('Проверьте ширину карниза и выступ. На корпусе должно опираться не меньше 18 мм карниза.');
 if(settings?.style==='straight'){
  const height=settings.height??80;
  if(!Number.isInteger(height)||height<78||height>600)
   throw Error('Для внутренней планки от 40 мм, основания 18 мм и отступа 20 мм требуется карниз от 78 до 600 мм.');
  return {style:'straight',height,width,projection:0};
 }
 return {width,projection};
}

export function corniceHeight(settings){
 return topTrimSettings(settings).height??thickness;
}

function roofs(items,room,straight){
 const datum=straight?v=>Math.round(2*v)/2:Math.round;
 const result=new Map();
 for(const it of items){
  if(it.kitchen_trim)continue;
  const spec=it.assistant_carcass?.spec,id=kitchenTrimAnchorId(it);
  const type=spec?.kitchenModel?.startsWith('wall-')?'upper':spec?.kitchenModel?.startsWith('tall-')?'tall':kitchenGroup(it);
  if(!['upper','tall'].includes(type)||!id||result.has(id))continue;
  if(type==='upper'&&spec?.kitchenOverrides?.includes('top')&&spec.kitchenUpperTop!=='trim')continue;
  const left=kitchenTrimDatums(it,'left',items,room),right=kitchenTrimDatums(it,'right',items,room);
  const {rotation}=left;
  const base=left.y+left.height+(spec?.surround?.upper?.height??it.kitchenMezzanine?.height??0);
  const extension=spec?.surround?.upper?mezzanineGeometry(spec).extension:
   it.kitchenMezzanine?Math.round(sourceFrontProjection(it)+it.kitchenMezzanine.projection-20):0;
  const front=left.z+extension;
  const ends={lo:left.x,hi:right.x};
  for(const panel of items){
   const trim=panel.kitchen_trim;
   if(trim?.cabinet_id!==id||trim.component||trim.part===-1||panel.rotation!==rotation||
      Math.abs(panel.elevation_mm+panel.height-base)>.5)continue;
   const sign=trim.side==='left'?-1:1,key=sign<0?'lo':'hi',x=localPoint(panel,rotation).x;
   if(Math.abs(x-sign*panel.width/2-ends[key])<=.5)ends[key]=x+sign*panel.width/2;
  }
  const points=Object.values(ends).flatMap(x=>[left.rear,front].map(z=>worldPoint({x,z},rotation)));
  const turn=spec?.kitchenModel==='wall-corner'&&spec.workshop.cornerFinish;
  result.set(id,{id,type,rotation,turn:turn&&{end:(spec.front.swing==='right')===(turn!=='vmud')?'lo':'hi',gap:turn==='vmud'?68:turn==='edge'?82:36,face:spec.workshop.blind-(turn==='vmud'?50:65)},lo:datum(ends.lo),hi:datum(ends.hi),face:datum(front),
   facade:datum(left.mezz?left.z+left.mezz.frontOffset:left.front),
   rear:datum(left.rear),bottom:Math.round(left.y),base:Math.round(base),loft:spec?.kitchenModel==='wall-loft',bounds:['x','z'].map(k=>[Math.min(...points.map(p=>p[k])),Math.max(...points.map(p=>p[k]))])});
 }
 const rows=[...result.values()];
 // The return starts beyond the perpendicular filler. Meet at the body lines,
 // not at the hidden end of the blind panel. Do not bridge detached rows.
 for(const a of rows.filter(r=>r.turn))for(const b of rows){
  if(b.type!=='upper'||b.top!==a.top||Math.abs(a.rotation-b.rotation)%180!==90)continue;
  const [x,y]=crossing(a,b,0),end=a.turn.end;
  const side=Math.abs(b.lo-y)<Math.abs(b.hi-y)?'lo':'hi';
  const span=(x-a[end])*(end==='lo'?1:-1);
  if(span<120||Math.abs(span-(a.turn.face-thickness))>5||
     Math.abs((b[side]-y)*(side==='lo'?1:-1)-a.turn.gap)>1)continue;
  a[end]=x;b[side]=y;
  const point=worldPoint({x,z:a.face},a.rotation);
  for(const [i,key] of ['x','z'].entries()){
   b.bounds[i][0]=Math.min(b.bounds[i][0],point[key]);
   b.bounds[i][1]=Math.max(b.bounds[i][1],point[key]);
  }
  break;
 }
 return rows;
}

const adjacent=(a,b,tolerance)=>a.bounds.every(([lo,hi],i)=>lo<=b.bounds[i][1]+tolerance&&hi>=b.bounds[i][0]-tolerance);

function runs(rows,keys){
 const key=row=>keys.map(k=>row[k]).join('/');
 const ordered=[...rows].sort((a,b)=>key(a).localeCompare(key(b))||a.lo-b.lo),result=[];
 for(const row of ordered){
  const last=result.at(-1);
  if(last&&key(row)===key(last)&&row.lo>=last.hi-1&&row.lo-last.hi<=maxMountingGap&&row.hi-last.lo<=maxLength){
   last.hi=row.hi;last.roofs.push(...row.roofs);
  }else result.push({...row,roofs:[...row.roofs]});
 }
 return result;
}

function crossing(a,b,offset){
 const p=worldPoint({x:0,z:a.face+offset},a.rotation);
 const dir=localPoint(worldPoint({x:1,z:0},a.rotation),b.rotation).z;
 const ax=(b.face+offset-localPoint(p,b.rotation).z)/dir;
 const bx=localPoint(worldPoint({x:ax,z:a.face+offset},a.rotation),b.rotation).x;
 return [ax,bx];
}

function closeCorners(spans,width,projection){
 const joints=[],reach=width+projection;
 for(const [i,a] of spans.entries())for(const b of spans.slice(i+1)){
  if(a.top!==b.top||Math.abs(a.rotation-b.rotation)%180!==90||
     !a.roofs.some(ra=>b.roofs.some(rb=>adjacent(ra,rb,Math.max(maxMountingGap,projection+thickness)))))continue;
  const outer=crossing(a,b,projection),inner=crossing(a,b,projection-width);
  const ends=[a,b].map((s,k)=>Math.abs(s.lo-outer[k])<Math.abs(s.hi-outer[k])?'lo':'hi');
  const distances=ends.map((end,k)=>Math.min(Math.abs((k?b:a)[end]-outer[k]),Math.abs((k?b:a)[end]-inner[k])));
  if(distances.some(d=>d>reach))continue;
  joints.push({spans:[a,b],ends,outer,inner,score:distances[0]+distances[1]});
 }
 joints.sort((a,b)=>a.score-b.score);
 for(const j of joints){
  if(j.spans.some((s,i)=>s.corners[j.ends[i]]))continue;
  if(j.spans.some((s,i)=>{
   const end=j.ends[i],opposite=end==='lo'?'hi':'lo',other=s.corners[opposite]??{outer:s[opposite],inner:s[opposite]};
   return Math.max(Math.abs(j.outer[i]-other.outer),Math.abs(j.inner[i]-other.inner))<100||
    Math.sign(j.outer[i]-other.outer)!==(end==='lo'?-1:1)||Math.sign(j.inner[i]-other.inner)!==(end==='lo'?-1:1);
  }))continue;
  // A front covers its side return in either orientation of the kitchen.
  const primary=j.spans.findIndex(s=>!s.isReturn);
  const through=j.spans.filter(s=>!s.isReturn).length===1?primary:j.spans.findIndex(s=>s.rotation%180===0);
  j.spans.forEach((s,i)=>{s.corners[j.ends[i]]={outer:j.outer[i],inner:j.inner[i],through:i===through};});
 }
}

export function corniceOutline(width,length,ends){
 const {left,right}=ends;
 if(![left,right].every(end=>[null,'front','back'].includes(end)))
  throw Error('Проверьте стороны запила карниза.');
 const points=[[0,left==='back'?width:0],[width,left==='front'?width:0],
  [width,length-(right==='front'?width:0)],[0,length-(right==='back'?width:0)]];
 if(points[2][1]<=points[1][1]||points[3][1]<=points[0][1])
  throw Error('Карниз слишком короткий для двух запилов.');
 return points.map((a,i)=>({line:[...a,...points[(i+1)%4]],edge:[2,0,3,1][i]}));
}

export function kitchenTopTrimPlans(items,room,preferences){
 if(preferences?.upperTop!=='trim')return [];
 const {width,projection,style,height}=topTrimSettings(preferences.upperTrim);
 const material=preferences.frontMaterialId??DEFAULT_MATERIALS.front_variant_id;
 const roofsAt=roofs(items,room,style==='straight');
 const finished=roofsAt.flatMap(roof=>{
  const above=roofsAt.filter(other=>other.loft&&other.rotation===roof.rotation&&
   other.bottom===roof.base&&other.lo<roof.hi&&other.hi>roof.lo&&adjacent(roof,other,1));
  let exposed=[[roof.lo,roof.hi]];
  for(const other of above)exposed=exposed.flatMap(([lo,hi])=>other.lo>=hi||other.hi<=lo?
   [[lo,hi]]:[[lo,Math.min(hi,other.lo)],[Math.max(lo,other.hi),hi]].filter(([a,b])=>b-a>=100));
  return exposed.map(([lo,hi])=>({...roof,lo,hi,top:roof.base,face:style==='straight'?roof.facade:roof.face}));
 });
 const strips=finished.map(r=>({...r,roofs:[r]}));
 for(const roof of finished.filter(r=>r.type==='tall'))for(const [side,sign] of [['lo',-1],['hi',1]]){
  const x=roof[side],span=roof.rotation%180?room.depth:room.width;
  if(x*sign+projection>span/2||style==='straight'&&x*sign>=span/2-.5)continue;
  const exposedFrom=Math.max(roof.rear,...finished.filter(other=>other!==roof&&other.top===roof.top).flatMap(other=>{
   if(other.rotation===roof.rotation){
    const gap=sign*((sign<0?other.hi:other.lo)-x);
    return gap>=-1&&gap<=maxMountingGap&&other.rear<roof.face&&other.face>roof.rear?[other.face]:[];
   }
   const points=other.bounds[0].flatMap(x=>other.bounds[1].map(z=>localPoint({x,z},roof.rotation)));
   const spans=points.map(p=>p.x),depths=points.map(p=>p.z),probe=x+sign*2;
   return probe>=Math.min(...spans)-1&&probe<=Math.max(...spans)+1&&Math.min(...depths)<roof.face?depths:[];
  }));
  if(roof.face-exposedFrom<100)continue;
  const rotation=(roof.rotation+(sign<0?90:270))%360;
  const [a,b]=[exposedFrom,roof.face].map(z=>localPoint(worldPoint({x,z},roof.rotation),rotation));
  strips.push({rotation,isReturn:true,lo:Math.min(a.x,b.x),hi:Math.max(a.x,b.x),face:a.z,top:roof.top,type:'tall',roofs:[roof]});
 }
 const bands=runs(strips,['rotation','face','top']).map(s=>({...s,corners:{}}));
 if(style==='straight'){
  // At a butt joint each layer meets its counterpart. Terminating all
  // three boards at the same coordinate leaves a hole behind the face.
  const depth=width+thickness;
  closeCorners(bands,depth,0);
  return bands.flatMap((s,i)=>{
   const piece=(key,name,axis,across,offset,rise)=>{
    const limit=side=>{
     const cut=s.corners[side];
     if(!cut)return s[side];
     const half=(axis==='horizontal'?across:thickness)/2;
     const at=d=>cut.outer+(cut.inner-cut.outer)*d/depth;
     const bound=(side==='lo')===cut.through?Math.min:Math.max;
     return bound(at(offset-half),at(offset+half));
    };
    const lo=limit('lo'),hi=limit('hi'),count=Math.ceil((hi-lo)/maxLength);
    if(hi-lo<100)throw Error('Для прямого карниза нужен участок от 100 мм.');
    return Array.from({length:count},(_,j)=>{
     const at=n=>lo+Math.round((hi-lo)*2*n/count)/2;
     const from=at(j),length=at(j+1)-from;
     const center=worldPoint({x:from+length/2,z:s.face-offset},s.rotation);
     const item=blankItem({...center,item_id:'kitchen-straight-'+i+'-'+j+'-'+key,
      name:'Прямой карниз · '+name,rotation:s.rotation,body_variant_id:material,edging:preferences.edging,
      blank_axis:axis,blank_length_mm:length,blank_width_mm:across,blank_thickness_mm:thickness,
      blank_edge_thickness_mm:1,blank_edge_code:'1111',elevation_mm:s.top+rise});
     return {item,ends:{left:null,right:null},members:s.roofs.map(r=>r.id),tier:s.roofs.some(r=>r.type==='tall')?'tall':'wall'};
    });
   };
   return [...piece('face','Лицевая планка','back',height,thickness/2,0),
    ...piece('inner','Внутренняя планка','back',height-thickness-20,1.5*thickness,thickness),
    ...piece('support','Основание','horizontal',width,thickness+width/2,0)];
  });
 }
 closeCorners(bands,width,projection);
 const make=(s,id,along,lo,ends)=>{
  const center=worldPoint({x:lo+along/2,z:s.face+projection-width/2},s.rotation);
  const code=['1',preferences.edging?.mode==='premium'?'1':'0',ends.left?'0':'1',ends.right?'0':'1'].join('');
  const item=blankItem({...center,item_id:id,name:'Карниз кухни',rotation:s.rotation,body_variant_id:material,edging:preferences.edging,
   elevation_mm:s.top,blank_axis:'horizontal',blank_length_mm:along,blank_width_mm:width,
   blank_thickness_mm:thickness,blank_edge_thickness_mm:1,blank_edge_code:code});
  const note=ends?[ends.left?'Запил 45° слева':'',ends.right?'Запил 45° справа':''].filter(Boolean).join(' · '):'';
  return {item:{...item,production_note:note},ends,members:s.roofs.map(r=>r.id),tier:s.roofs.some(r=>r.type==='tall')?'tall':'wall'};
 };
 return bands.flatMap(s=>{
   const left=s.corners.lo??{outer:s.lo,inner:s.lo},right=s.corners.hi??{outer:s.hi,inner:s.hi};
   const ends={left:left.outer===left.inner?null:left.outer>left.inner?'front':'back',
    right:right.outer===right.inner?null:right.outer<right.inner?'front':'back'};
   const lo=Math.min(left.outer,left.inner),hi=Math.max(right.outer,right.inner);
   const sections=Math.ceil((hi-lo)/maxLength);
   return Array.from({length:sections},(_,i)=>{
    const start=lo+Math.round((hi-lo)*i/sections),stop=lo+Math.round((hi-lo)*(i+1)/sections);
    return {s,start,along:stop-start,ends:{left:i===0?ends.left:null,right:i===sections-1?ends.right:null}};
   });
  }).map(({s,start,along,ends},i)=>make(s,'kitchen-cornice-'+i,along,start,ends));
}
// Both 45° cuts and straight ends form convex polygons. Test the actual
// outlines, not the rectangular blanks which overlap at every mitre.
export function corniceConflict(plans){
 const strips=plans.filter(p=>p.ends).map(({item:t,ends})=>{
  const points=corniceOutline(t.depth,t.width,ends).map(({line:[u,v]})=>{
   const p=worldPoint({x:v-t.width/2,z:u-t.depth/2},t.rotation);
   return {x:t.x+p.x,z:t.z+p.z};
  });
  const spans=[p=>p.x,p=>p.z,p=>p.x+p.z,p=>p.x-p.z].map(axis=>{
   const values=points.map(axis);return [Math.min(...values),Math.max(...values)];
  });
  return {t,spans};
 });
 for(const [i,a] of strips.entries())for(const b of strips.slice(i+1)){
  if(Math.min(a.t.elevation_mm+a.t.height,b.t.elevation_mm+b.t.height)<=Math.max(a.t.elevation_mm,b.t.elevation_mm))continue;
  if(a.spans.every(([lo,hi],k)=>Math.min(hi,b.spans[k][1])-Math.max(lo,b.spans[k][0])>.001))
   return 'Пересекаются планки карниза длиной '+a.t.width+' и '+b.t.width+' мм. Проверьте зазор между шкафами и выступ карниза.';
 }
 return null;
}

export function kitchenUpperAccessoryPlans(items,room,preferences){
 return [...stockMezzaninePlans(items,room),...kitchenTopTrimPlans(items,room,preferences),...kitchenKBPlans(items).filter(p=>p.falseBottom)];
}
