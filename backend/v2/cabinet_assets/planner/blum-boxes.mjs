import table from './blum-boxes.json' with {type:'json'};

// Each entry is one fixed colour, opening mode, board gauge and side profile.
// A length always resolves to a specific checked native fragment.
export const blumBoxes=Object.fromEntries(Object.entries(table.products).map(([system,{kits,...profile}])=>{
 const variants=kits.map(({fragment,boards,hardware,...kit})=>({...kit,
  fragment:{...fragment,original:fragment.sha},boards:table.boards[boards],
  hardware:hardware.map(index=>table.hardware[index])
 }));
 return [system,{...profile,photoSource:table.photos[profile.photo],
  sizes:[{range:[0,3000],nativeHeight:variants[0].height,kits:variants}]}];
}));

export function blumBoxPreview(view,group,product,kit,width,ghost){
 const floor=kit.boards.bottom,span=width+floor.deduction,front=-floor.z-floor.d/2;
 const col=product.finish.startsWith('Карбон')?'frame':product.finish.startsWith('Белый')?'drawerMetal':'railSteel';
 const tb=product.series==='TANDEMBOX',mb=product.series==='METABOX',h=product.sideHeight;
 const depth=kit.length-10,base=mb?4:tb?8:7,tip=product.inside?5:1;
 function part(name,role,w,H,d,x,y,z){
  const mesh=view.box(group,role,w,H,d,x,y-floor.y,front+z,null,ghost,1);
  Object.assign(mesh.userData,{blumPart:name,visualOnly:true});
  return mesh;
 }
 for(const sign of [-1,1]){
  const off=sign*(span/2-(tb?23:mb?12:11));
  const rail=part('runner','railSteel',8,14,kit.length,sign*(span/2-4),mb?h:10,-kit.length/2);
  Object.assign(rail.userData,{drawerRail:true,railTravel:0,railClosedZ:rail.position.z});
  const body=product.free?67:h;
  part('side',col,tb?28:mb?6:13,body,depth,off,base+body/2,-tip-depth/2);
  if(product.free){
   part('glass','glass',8,h-body,depth-75,off,base+(body+h)/2,-tip-depth/2);
   for(const z of [-19,19-depth])part('post',col,13,h-body,37,off,base+(body+h)/2,z-tip);
  }else if((tb||mb)&&kit.boards.rear.h>h+30){
   const top=kit.boards.rear.h+base-4;
   part('rail',col,12,12,depth,off,top,-tip-depth/2);
   if(product.name.includes('BOXSIDE'))part('boxside',col,6,top-body-base,depth,off,(top+body+base)/2,-tip-depth/2);
   else if(product.name.includes('2 релинга')||tb&&kit.boards.rear.h===239)
    part('rail',col,12,12,depth,off,top-52,-tip-depth/2);
  }
 }
 if(product.innerBoard){
  // The cut front is its own board. Only the two ZIF holders are metal-kit visuals.
  for(const sign of [-1,1])part('holder',col,18,kit.boards.front.h,17,sign*(span/2-23),kit.boards.front.y+kit.boards.front.h/2,-11);
 }else if(product.inside){
  const high=kit.boards.rear.h,low=Math.min(high,85);
  part('front',col,span-18,low,5,0,base+low/2,-2.5);
  if(high>low+12)part('front-top',product.glass?'glass':col,span-18,product.glass?high-low:12,5,0,base+(product.glass?(low+high)/2:high-6),-2.5);
 }
}
