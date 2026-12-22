import {installedProduct,pitches} from './modus-install.mjs';
import aks from './wardrobe-handle-catalogue.json' with {type:'json'};
import modus from './modus-pulls.json' with {type:'json'};

export default Object.freeze({...aks,...modus});
export const brandOf=sku=>Object.hasOwn(modus,sku)?'Modus':'AKS';
export const modusPulls=Object.entries(modus);
// An unselected catalogue entry lists the available holes. An installed handle
// has just one pitch (null means the original default in older projects).
export function modusLabel(sku,install){
 const p=modus[sku];
 const cut=p.series.startsWith('RP ')&&install?.kind==='cut';
 const name=cut?p.series+' × '+install.length+' мм из хлыста':p.modus;
 const step=install===undefined?pitches(p).join(' / '):install?.pitch??p.pitch;
 const fit=p.series==='RT'?' · шаг '+step+' мм':
  install?.kind==='inner'?' · вырез '+install.length+' мм':
  install?.kind==='outer'?' · на весь торец':'';
 return 'Modus '+name+' · '+p.finish+' '+p.color+fit;
}
export function pullCaption(h){
 return modus[h.article]?modusLabel(h.article,h.install??null):'AKS '+h.article;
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
