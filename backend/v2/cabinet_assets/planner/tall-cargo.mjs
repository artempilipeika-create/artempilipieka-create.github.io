import kits from './tall-cargo-kits.json' with {type:'json'};
import {localPoint,worldPoint} from './blank-bindings.mjs';
import {rearClearance} from './panel-machining.mjs';

export const CARGO_STORAGE_MIN=200;
export const CARGO_FRONT_GAP=2;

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

export function cargoStorageClearance(height,t,article){
 const p=kits[article];
 return p?opening(height,t,p).above:0;
}

export function cargoLayout(s){
 const {width:w,depth:d,height:h,thickness:t,workshop:o}=s;
 const p=kits[o.cargo],mode=o.cargoMode,legacy=mode==null,upperModule=s.surround?.upper;
 const layout=p&&opening(h,t,p,legacy);
 const total=h+(mode==='upper'?(upperModule?.height??0):0);
 const clearAbove=cargoStorageClearance(total,t,o.cargo);
 if(!layout||w!==p.width||d-(legacy?0:rearClearance(s))<p.depthMin||layout.height<p.openMin||layout.height>p.openMax||s.shelves)
  throw Error('Для колонны проверьте ширину корпуса, полезную глубину от 520 мм и проём по высоте 1920–2250 мм.');
 if((mode==='shelf'||mode==='upper')&&clearAbove<CARGO_STORAGE_MIN)
  throw Error('Для хранения над колонной нужно от 200 мм в свету.');
 if(mode==='upper'&&upperModule?.height!==Math.floor(clearAbove)+2*t)
  throw Error('Проверьте высоту отдельного верхнего модуля.');
 const seam=mode==='shelf'?layout.upper+t/2:h;
 return {...layout,p,clearAbove,seam,frontGap:mode==='upper'?CARGO_FRONT_GAP:0};
}

export function nativeTallCargo(items){
 const byId=new Map(items.map(it=>[it.item_id,it]));
 return items.flatMap(face=>{
  const g=face.assistant_carcass;
  if(g?.spec.kitchenModel!=='tall-cargo'||face.item_id!==g.group_id+':tall-cargo-face')return [];
  const {p,lower,upper,supported,frontGap,seam}=cargoLayout(g.spec),get=key=>byId.get(g.group_id+':'+key);
  const base=get('bottom'),bottom=supported?get('cargo-lower-support'):base,top=get(supported?'cargo-upper-support':'top');
  const rotation=face.rotation??0,at=localPoint(face,rotation),close=(a,b)=>Math.abs(a-b)<.05;
  if(!base||!bottom||!top||[bottom,top].some(it=>it.rotation!==rotation||it.blank_axis!=='horizontal'||
     !close(localPoint(it,rotation).x,at.x)||it.depth<g.spec.depth-rearClearance(g.spec)-.05||
     !close(localPoint(it,rotation).z+it.depth/2,at.z-face.depth/2-frontGap))||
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
