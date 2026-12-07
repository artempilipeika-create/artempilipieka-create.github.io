// Nominal reference sizes in mm. Room measurements can override each dimension.
export const REFRIGERATORS=Object.freeze({
  'fridge-freestanding-single':{label:'Холодильник однокамерный',width:600,height:1700,projection:640,elevation:0,doors:1,builtIn:false},
  'fridge-freestanding-double':{label:'Холодильник двухкамерный',width:600,height:1850,projection:650,elevation:0,doors:2,builtIn:false},
  'fridge-integrated-single':{label:'Встраиваемый холодильник однокамерный',width:540,height:1220,projection:545,elevation:0,doors:1,builtIn:true},
  'fridge-integrated-double':{label:'Встраиваемый холодильник двухкамерный',width:540,height:1775,projection:545,elevation:0,doors:2,builtIn:true},
});
export const FRIDGE_KINDS=Object.keys(REFRIGERATORS);
export const fridgeKind=kind=>Object.hasOwn(REFRIGERATORS,kind);
export const floorEquipment=kind=>kind==='gas_cooker'||(fridgeKind(kind)&&!REFRIGERATORS[kind].builtIn);
