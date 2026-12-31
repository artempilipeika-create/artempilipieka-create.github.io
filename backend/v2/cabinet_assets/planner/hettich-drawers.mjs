import table from './hettich-drawers.json' with {type:'json'};

// Each length references measured boards, purchase items and immutable BAZIS sources.
// The same dictionary is expanded in assistant_model.py for save and specification.
export const hettichDrawers=Object.fromEntries(Object.entries(table.products).map(([system,{kits,photo,...details}])=>{
 const variants=kits.map(({hardware,boards,fragment,...kit})=>({...kit,
  boards:table.boards[boards],hardware:hardware.map(index=>table.hardware[index]),
  fragment:{...fragment,...(fragment.guide==null?{}:{guide:table.guides[fragment.guide]})}
 }));
 return [system,{...details,photo,photoSource:table.photos[photo],
  sizes:[{range:[0,3000],nativeHeight:variants[0].height,kits:variants}]}];
}));

// Visual fittings follow the moving bottom. Only the cabinet stages stay in place.
// All machining comes from the pinned native assemblies.
export function hettichPreview(view,group,system,product,kit,width,ghost){
 const floor=kit.boards.bottom,span=width+floor.deduction,front=-floor.z-floor.d/2;
 const colour=product.finish.startsWith('Антрацит')?'frame':product.finish.startsWith('Белый')?'drawerMetal':'railSteel';
 const sideHeight=Number(system.split('-')[1]),nl=kit.length;
 function part(name,role,w,h,d,x,y,z){
  const mesh=view.box(group,role,w,h,d,x,y-floor.y,front+z,null,ghost,1);
  Object.assign(mesh.userData,{hettichPart:name,visualOnly:true});
  return mesh;
 }
 for(const sign of [-1,1]){
  const offset=product.wooden&&product.inside?18:0;
  for(const [role,w,h,x,travel] of [['railSteel',8,20,5,0],['slideSteel',8,14,13,1]]){
   const rail=part('runner',role,w,h,nl,sign*(span/2-x),floor.y-11,-offset-nl/2);
   Object.assign(rail.userData,{drawerRail:true,railTravel:travel,railClosedZ:rail.position.z});
  }
  if(product.wooden)continue;
  const x=sign*(span/2-13.2),nose=product.inside?-7.5:1.5;
  const h=product.sideGlass?57:sideHeight;
  part('side',colour,12,h,nl-10,x,1+h/2,nose-(nl-10)/2);
  if(product.sideGlass){
   const back=product.inside?-nl+60:-nl+69;
   part('side-inlay','glass',10,130,nl-123,x,123,back+(nl-123)/2);
   part('post',colour,12,130,54,x,123,nose-27);
   part('post',colour,12,130,56,x,123,back-28);
  }
 }
 if(!product.inside||product.wooden)return;
 if(product.frontGlass){
  part('front-inlay','glass',span-66,130,10,0,123.75,-8.75);
  part('front-rail',colour,span-12,54.25,12,0,31.625,-7.5);
  for(const sign of [-1,1])part('front-post',colour,27,130,12,sign*(span/2-19.5),123.75,-7.5);
 }else{
  const h=sideHeight===187?187.5:sideHeight;
  part('front',colour,span-12,h,6,0,4.5+h/2,-4.5);
 }
}
