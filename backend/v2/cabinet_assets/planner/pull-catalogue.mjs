import {installedProduct} from './modus-install.mjs';
import aks from './wardrobe-handle-catalogue.json' with {type:'json'};
import modus from './modus-pulls.json' with {type:'json'};

export default Object.freeze({...aks,...modus});
export const brandOf=sku=>Object.hasOwn(modus,sku)?'Modus':'AKS';
export const modusPulls=Object.entries(modus);
export function modusLabel(sku){
 const p=modus[sku];
 return 'Modus '+p.modus+' · '+p.finish+' '+p.color+(p.pitch&&p.mount==='surface'?' · шаг '+p.pitch+' мм':'');
}
export const upright=edge=>edge==='left'||edge==='right';
export const floorAllowed=(p,edge)=>p?.mount==='surface'||p?.family==='monblan'&&upright(edge);
export function resolveFloor(door,setting,base=door.elevation_mm??door.bottom??0){
 if(setting?.floorHeight==null)return setting;
 const p=installedProduct(aks[setting.article]??modus[setting.article],setting.install),vertical=upright(setting.edge);
 if(!floorAllowed(p,setting.edge))throw Error('Для этой ручки высоту задаёт торец. Выберите боковую установку или накладную ручку.');
 const margin=vertical?p.length/2:Math.max(6,...p.bounds.map(point=>Math.abs(point[1])));
 const y=setting.floorHeight-base;
 if(!Number.isFinite(y)||y<margin-.001||y>door.height-margin+.001){
  const down=Math.ceil(base+margin),up=Math.floor(base+door.height-margin);
  throw Error((door.label||door.name||'Фасад')+' · '+(down>up?'выберите ручку короче.':'центр ручки от пола должен быть в пределах '+down+'–'+up+' мм.'));
 }
 const {floorHeight,centerHeight,...result}=setting;
 return vertical?{...result,from:'start',offset:y-(p.mount==='surface'?p.pitch:p.length)/2}:
  {...result,inset:setting.edge==='bottom'?y:door.height-y};
}
