// Nominal reference sizes in mm. Room measurements can override each dimension.
export const REFRIGERATORS=Object.freeze({
  'fridge-freestanding-single':{label:'Холодильник однокамерный',width:600,height:1700,projection:640,elevation:0,doors:1,builtIn:false},
  'fridge-freestanding-double':{label:'Холодильник двухкамерный',width:600,height:1850,projection:650,elevation:0,doors:2,builtIn:false},
  'fridge-integrated-single':{label:'Встраиваемый холодильник однокамерный',width:540,height:1220,projection:545,elevation:0,doors:1,builtIn:true},
  'fridge-integrated-double':{label:'Встраиваемый холодильник двухкамерный',width:540,height:1775,projection:545,elevation:0,doors:2,builtIn:true},
  'fridge-freestanding-side-by-side':{label:'Холодильник Side-by-Side',width:912,height:1780,projection:716,elevation:0,doors:2,builtIn:false,sideBySide:true},
});
export const FRIDGE_KINDS=Object.keys(REFRIGERATORS);
export const fridgeKind=kind=>Object.hasOwn(REFRIGERATORS,kind);
export const floorEquipment=kind=>kind==='gas_cooker'||(fridgeKind(kind)&&!REFRIGERATORS[kind].builtIn);

export function builtInRefrigerator(item,production){
  const native=production?.modern?.family==='fridge'?production.modern:null;
  const group=item.assistant_carcass,spec=group?.spec;
  const generated=spec?.kitchenModel==='tall-fridge'&&item.item_id===group.group_id+':bottom';
  if(!native&&!generated&&item.kitchenModel!=='tall-fridge')return null;
  const kind=native?.fridge_layout==='single'?'fridge-integrated-single':'fridge-integrated-double';
  const nominal=REFRIGERATORS[kind],thickness=generated?spec.thickness:18;
  const width=generated?spec.width:item.width,depth=generated?spec.depth:item.depth;
  const height=generated?spec.height:item.body_height??item.height-(item.base_height??0);
  const niche={width:width-2*thickness,height:height-2*thickness,depth:depth-50};
  if(Object.values(niche).some(size=>size<1))return null;
  const size=item.appliance_details?.refrigerator??{
    width:Math.min(nominal.width,niche.width),height:Math.min(nominal.height,niche.height),depth:Math.min(nominal.projection,niche.depth)
  };
  const bottom=thickness+(generated?0:item.base_height??0);
  return {kind,...size,y:bottom+size.height/2,front:item.depth/2-3,niche};
}
