import {blankItem} from './blanks-model.mjs';
import {localPoint,worldPoint} from './blank-bindings.mjs';
import {DEFAULT_MATERIALS,kitchenGroup,sourceFrontProjection} from './furniture-core.mjs';
import {KITCHEN_TRIM_SHEET,kitchenTrimAnchorId,kitchenTrimDatums} from './kitchen-trims.mjs';
import {mezzanineGeometry} from './wardrobe-surround.mjs';
import {stockMezzaninePlans} from './kitchen-stock-mezzanine.mjs';

export const DEFAULT_TOP_TRIM=Object.freeze({height:95,width:80,projection:20});
const thickness=18,maxLength=KITCHEN_TRIM_SHEET-20;

export function topTrimSettings(settings){
 const result={...DEFAULT_TOP_TRIM,...settings};
 const {height,width,projection}=result;
 if(![height,width,projection].every(Number.isInteger)||height<40||height>600||
    width<40||width>250||projection<0||projection>width-18)
  throw Error('Проверьте высоту фальшпланки, ширину карниза и выступ. На корпусе должно опираться не меньше 18 мм карниза.');
 return result;
}

function roofs(items,room){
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
  const points=[...new Set([left.x,right.x])].flatMap(x=>[left.rear,front].map(z=>worldPoint({x,z},rotation)));
  result.set(id,{id,type,rotation,lo:Math.round(left.x),hi:Math.round(right.x),face:Math.round(front),
   rear:Math.round(left.rear),base:Math.round(base),bounds:['x','z'].map(k=>[Math.min(...points.map(p=>p[k])),Math.max(...points.map(p=>p[k]))])});
 }
 return [...result.values()];
}

const adjacent=(a,b,tolerance)=>a.bounds.every(([lo,hi],i)=>lo<=b.bounds[i][1]+tolerance&&hi>=b.bounds[i][0]-tolerance);

function runs(rows,keys){
 const key=row=>keys.map(k=>row[k]).join('/');
 const ordered=[...rows].sort((a,b)=>key(a).localeCompare(key(b))||a.lo-b.lo),result=[];
 for(const row of ordered){
  const last=result.at(-1);
  if(last&&key(row)===key(last)&&Math.abs(last.hi-row.lo)<=1&&row.hi-last.lo<=maxLength){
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
     !a.roofs.some(ra=>b.roofs.some(rb=>adjacent(ra,rb,projection+18))))continue;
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
  j.spans.forEach((s,i)=>{s.corners[j.ends[i]]={outer:j.outer[i],inner:j.inner[i]};});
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
 const {height,width,projection}=topTrimSettings(preferences.upperTrim);
 const material=preferences.frontMaterialId??DEFAULT_MATERIALS.front_variant_id;
 const roofsAt=roofs(items,room);
 const finished=roofsAt.filter(r=>r.type==='upper').map(r=>({...r,top:r.base+height})).sort((a,b)=>a.top-b.top);
 const pending=new Set(roofsAt.filter(r=>r.type==='tall'));
 for(const r of finished)for(const other of pending){
  if(!(r.top===other.base||r.top>=other.base+40&&r.top<=other.base+height)||!adjacent(r,other,projection+18))continue;
  pending.delete(other);finished.push({...other,top:r.top});
 }
 finished.push(...[...pending].map(r=>({...r,top:r.base})));
 const faces=runs(finished.filter(r=>r.top>r.base).map(r=>({...r,roofs:[r]})),['rotation','face','base','top']);
 const strips=finished.map(r=>({...r,roofs:[r]}));
 for(const roof of finished.filter(r=>r.type==='tall'))for(const [side,sign] of [['lo',-1],['hi',1]]){
  const x=roof[side],span=roof.rotation%180?room.depth:room.width;
  if(x*sign+projection>span/2)continue;
  const exposedFrom=Math.round(Math.max(roof.rear,...finished.filter(other=>other!==roof&&other.top===roof.top).flatMap(other=>{
   const points=other.bounds[0].flatMap(x=>other.bounds[1].map(z=>localPoint({x,z},roof.rotation)));
   const spans=points.map(p=>p.x),depths=points.map(p=>p.z),probe=x+sign*2;
   return probe>=Math.min(...spans)-1&&probe<=Math.max(...spans)+1&&Math.min(...depths)<roof.face?depths:[];
  })));
  if(roof.face-exposedFrom<100)continue;
  const rotation=(roof.rotation+(sign<0?90:270))%360;
  const [a,b]=[exposedFrom,roof.face].map(z=>localPoint(worldPoint({x,z},roof.rotation),rotation));
  strips.push({rotation,lo:Math.min(a.x,b.x),hi:Math.max(a.x,b.x),face:a.z,top:roof.top,type:'tall',roofs:[roof]});
 }
 const bands=runs(strips,['rotation','face','top']).map(s=>({...s,corners:{}}));
 closeCorners(bands,width,projection);
 const make=(s,id,name,axis,along,across,bottom,lo,normal,ends=null)=>{
  const center=worldPoint({x:lo+along/2,z:normal},s.rotation);
  const code=axis==='front'?'1111':['1',preferences.edging?.mode==='premium'?'1':'0',ends?.left?'0':'1',ends?.right?'0':'1'].join('');
  const item=blankItem({...center,item_id:id,name,rotation:s.rotation,body_variant_id:material,edging:preferences.edging,
   elevation_mm:bottom,blank_axis:axis,blank_length_mm:axis==='front'?across:along,blank_width_mm:axis==='front'?along:across,
   blank_thickness_mm:thickness,blank_edge_thickness_mm:axis==='front'?2:1,blank_edge_code:code});
  const note=ends?[ends.left?'Запил 45° слева':'',ends.right?'Запил 45° справа':''].filter(Boolean).join(' · '):'';
  return {item:{...item,production_note:note},ends,members:s.roofs.map(r=>r.id),tier:s.roofs.some(r=>r.type==='tall')?'tall':'wall'};
 };
 return [
  ...faces.map((s,i)=>make(s,'kitchen-fascia-'+i,'Верхняя фальшпланка','front',s.hi-s.lo,s.top-s.base,s.base,s.lo,s.face-thickness/2)),
  ...bands.flatMap(s=>{
   const left=s.corners.lo??{outer:s.lo,inner:s.lo},right=s.corners.hi??{outer:s.hi,inner:s.hi};
   const ends={left:left.outer===left.inner?null:left.outer>left.inner?'front':'back',
    right:right.outer===right.inner?null:right.outer<right.inner?'front':'back'};
   const lo=Math.min(left.outer,left.inner),hi=Math.max(right.outer,right.inner);
   const sections=Math.ceil((hi-lo)/maxLength);
   return Array.from({length:sections},(_,i)=>{
    const start=lo+Math.round((hi-lo)*i/sections),stop=lo+Math.round((hi-lo)*(i+1)/sections);
    return {s,start,along:stop-start,ends:{left:i===0?ends.left:null,right:i===sections-1?ends.right:null}};
   });
  }).map(({s,start,along,ends},i)=>make(s,'kitchen-cornice-'+i,'Карниз кухни','horizontal',along,width,s.top,start,s.face+projection-width/2,ends))
 ];
}
export function kitchenUpperAccessoryPlans(items,room,preferences){
 return [...stockMezzaninePlans(items,room),...kitchenTopTrimPlans(items,room,preferences)];
}
