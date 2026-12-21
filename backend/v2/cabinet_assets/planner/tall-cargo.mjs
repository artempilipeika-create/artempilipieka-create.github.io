import {verticalFront} from './kitchen-installed.mjs';
import kits from './tall-cargo-kits.json' with {type:'json'};
import {localPoint,worldPoint} from './blank-bindings.mjs';
import {rearClearance} from './panel-machining.mjs';
import {SHELF_SETBACK} from './shelf-choices.mjs';

export const CARGO_STORAGE_MIN=200;
export const CARGO_FRONT_GAP=2;
export function cargoCenterOffset(s){
 const a=verticalFront(s,1.5,s.width-3);
 return s.width/2-a.left-a.width/2;
}

// The two floating supports leave equal spaces between their outside faces
// and the roof/floor. With less than two panel thicknesses to spare, the
// stock rails fit directly to the roof and floor within the factory range.
function opening(height,t,p,legacy=false){
 const spare=height-2*t-p.openMin;
 const supported=!legacy&&spare>=2*t;
 const margin=supported?spare/2:0;
 const lower=t+margin,upper=supported?lower+p.openMin:height-t;
 return {lower,upper,supported,above:supported?margin-t:0,height:upper-lower};
}

export function cargoStorageClearance(height,t,article,mode='shelf',floor=false){
 const p=kits[article];
 if(!p)return 0;
 return floor?Math.max(0,height-p.openMin-(mode==='upper'?4:3)*t):opening(height,t,p).above;
}

export function cargoStorageFits(height,t,article,mode,floor){
 const clear=cargoStorageClearance(height,t,article,mode,floor);
 return floor?clear>CARGO_STORAGE_MIN:clear>=CARGO_STORAGE_MIN;
}

export function cargoLayout(s){
 const {width:w,depth:d,height:h,thickness:t,workshop:o}=s;
 const p=kits[o.cargo],mode=o.cargoMode,legacy=mode==null,upperModule=s.surround?.upper;
 const shelf=o.cargoFloor&&mode==='shelf';
 const layout=p&&(o.cargoFloor?{lower:t,upper:shelf?t+p.openMin:h-t,supported:false,
  height:shelf?p.openMin:h-2*t}:opening(h,t,p,legacy));
 const total=h+(mode==='upper'?(upperModule?.height??0):0);
 const clearAbove=cargoStorageClearance(total,t,o.cargo,mode,o.cargoFloor);
 if(!layout||w!==p.width||d-(legacy?0:rearClearance(s))<p.depthMin||layout.height<p.openMin||layout.height>p.openMax||s.shelves)
  throw Error('Для колонны проверьте ширину корпуса, полезную глубину от 520 мм и проём по высоте 1920–2250 мм.');
 if((mode==='shelf'||mode==='upper')&&!cargoStorageFits(total,t,o.cargo,mode,o.cargoFloor))
  throw Error(o.cargoFloor?'Для хранения над колонной нужно больше 200 мм в свету.':'Для хранения над колонной нужно от 200 мм в свету.');
 if(mode==='upper'&&upperModule?.height!==Math.floor(clearAbove)+2*t)
  throw Error('Проверьте высоту отдельного верхнего модуля.');
 const seam=mode==='shelf'?layout.upper+t/2:h;
 // depthMin applies to the opening. The guide keeps its facade datum.
 const shelfSetback=mode==='shelf'&&s.shelfSetback===SHELF_SETBACK?SHELF_SETBACK:0;
 return {...layout,p,upperSupport:layout.supported||shelf,clearAbove,seam,shelfSetback,frontGap:mode==='upper'?CARGO_FRONT_GAP:0};
}

export function nativeTallCargo(items){
 const byId=new Map(items.map(it=>[it.item_id,it]));
 return items.flatMap(face=>{
  const g=face.assistant_carcass;
  if(g?.spec.kitchenModel!=='tall-cargo'||face.item_id!==g.group_id+':tall-cargo-face')return [];
  const {p,lower,upper,supported,upperSupport,frontGap,seam,shelfSetback}=cargoLayout(g.spec),get=key=>byId.get(g.group_id+':'+key);
  const base=get('bottom'),bottom=supported?get('cargo-lower-support'):base,top=get(upperSupport?'cargo-upper-support':'top');
  const rotation=face.rotation??0,at=localPoint(face,rotation),close=(a,b)=>Math.abs(a-b)<.05;
  const offset=cargoCenterOffset(g.spec);
  if(offset)at.x+=offset;
  if(!base||!bottom||!top||[bottom,top].some(it=>it.rotation!==rotation||it.blank_axis!=='horizontal'||
     !close(localPoint(it,rotation).x,at.x)||it.depth<g.spec.depth-rearClearance(g.spec)-(it===top?shelfSetback:0)-.05||
     !close(localPoint(it,rotation).z+it.depth/2,at.z-face.depth/2-frontGap-(it===top?shelfSetback:0)))||
     !close(bottom.elevation_mm+bottom.height,base.elevation_mm+lower)||
     !close(top.elevation_mm,base.elevation_mm+upper)||
     !close(face.elevation_mm,base.elevation_mm+1.5)||!close(face.elevation_mm+face.height,base.elevation_mm+seam-1.5))
   throw Error(g.name+' · проверьте опоры и фасад выдвижной колонны.');
  return [{name:p.name+' · '+p.article,article:p.article,wardrobe_fitting:'tall-cargo-'+p.article,
   fitting_id:'tall-cargo',source_file:p.file,source_sha256:p.sha,cargo_opening_mm:upper-lower,cargo_face_id:face.item_id,
   host_blank_id:bottom.item_id,joined_panel_id:top.item_id,rotation,
   position:{...worldPoint({x:at.x,z:at.z-face.depth/2},rotation),y:bottom.elevation_mm+bottom.height}}];
 });
}
