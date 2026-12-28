export const paired=method=>method==='cam_dowel'||method==='confirmat_dowel';
export const usesCam=method=>method==='cam'||method==='cam_dowel';
export const fixedMethod=(spec,method,key)=>method&&key&&spec?.partFits?.[key]?.shelfFixing===method?method:method&&spec?.assembly?.fixed||method;

export function endMethod(spec,method,side){
 if(!method||method==='none')return method;
 return (side==='left'&&spec?.assembly?.visibleLeft||side==='right'&&spec?.assembly?.visibleRight)?'cam_dowel':method;
}

// The direction is local to the panel. Keep pairs 32 mm apart even on a rotated cabinet.
export function makeRows(method,depth,edge,custom,rail=false,single=false){
 if(!method||method==='none')return [];
 const kind=usesCam(method)?'cam':'confirmat',pair=paired(method),out=[];
 const put=(z,dir)=>{
  out.push({kind,z});
  if(pair)out.push({kind:'dowel',z:z+32*dir});
 };
 if(rail){
  if(pair){
   if(depth<56)throw Error('Для пары со шкантом нужна царга от 56 мм.');
   put(-16,1);
  }else if(single)put(0,1);
  else {put(20-depth/2,1);put(depth/2-20,-1);}
  return out;
 }
 const front=custom?.front??edge,rear=custom?.rear??edge,count=custom?.count??2;
 if(!Number.isInteger(count)||count<2||count>6||![front,rear].every(n=>Number.isFinite(n)&&n>=20&&n<=500))
  throw Error('Проверьте отступы крепежа и количество точек на торце.');
 // Distribute pairs by their centres, keeping the two outer screws at the requested offsets.
 const half=pair?16:0;
 for(let i=count-1;i>=0;i--){
  const dir=i*2<count-1?-1:1;
  const centre=depth/2-front-half-Math.round(i*(depth-front-rear-2*half)/(count-1)*100)/100;
  put(centre-dir*half,dir);
 }
 const sorted=out.slice().sort((a,b)=>a.z-b.z);
 if(sorted.some((p,i)=>Math.abs(p.z)>depth/2-12||i&&p.z-sorted[i-1].z<11.999)||
    depth-front-rear<12*(count-1)||pair&&depth-front-rear<76+44*(count-2))
  throw Error('Крепёж не помещается на торце '+depth+' мм. Уменьшите отступы или количество точек.');
 return out;
}

export const standardBuild=()=>({top:'confirmat',bottom:'confirmat'});
export function kitchenBuild(spec){
 return {...standardBuild(),...spec?.joints,...spec?.assembly,
  ...(spec?.topFit?{topFit:spec.topFit}:{}),...(spec?.bottomFit?{bottomFit:spec.bottomFit}:{})};
}
export function fitsFor(id){
 return {top:['wall-swing','wall-vitrine','tall-appliance','tall-cargo','tall-fridge'].includes(id),
  bottom:['base-swing','base-vitrine','base-drawer-unit','wall-swing','wall-vitrine','tall-appliance','tall-cargo','tall-fridge'].includes(id)};
}
export function applyKitchenBuild(s,build){
 if(!build)return;
 const {top,bottom,topFit,bottomFit,...settings}=build,allowed=fitsFor(s.kitchenModel);
 if(topFit&&allowed.top)s.topFit=topFit==='overlay'?'overlay':undefined;
 if(bottomFit&&allowed.bottom){
  if(s.recipe==='base'||s.kitchenModel.startsWith('tall-'))s.bottomFit=bottomFit;
  else if(bottomFit==='overlay')s.bottomFit='overlay';
  else delete s.bottomFit;
 }
 s.joints={top:top??'confirmat',bottom:bottom??'confirmat'};
 if(Object.keys(settings).length)s.assembly=structuredClone(settings);
}
