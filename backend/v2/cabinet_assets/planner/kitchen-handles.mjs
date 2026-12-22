import catalogue from './pull-catalogue.mjs';

import {modusPulls,modusLabel} from './pull-catalogue.mjs';
export const kitchenHandleFamilies={
 gola:'Профиль Gola',rail:'Рейлинговые AKS',surface:'Ручки-скобы',monblan:'Торцевые MONBLAN',inset:'Врезные AKS L и C'
};
export const kitchenHandleCategories=Object.freeze({
 none:'Без ручки',applied:'Накладные',monblan:'Торцевые MONBLAN',inset:'Врезные в торец AKS',gola:'Профиль Gola',
});
export function kitchenHandleCategory(product){
 const type=kitchenHandleFamily(product);
 return type==='surface'||type==='rail'?'applied':type??'none';
}
export function kitchenHandleFamily(product){
 if(product?.family==='rail'||product?.family==='monblan')return product.family;
 if(product?.mount==='surface')return 'surface';
 if(['insetL','insetC','insetTW'].includes(product?.family))return 'inset';
 if(product?.family==='golaL')return 'gola';
 return null;
}
export const kitchenPulls=Object.entries(catalogue).filter(([,p])=>!p.modus&&kitchenHandleFamily(p))
 .sort(([,a],[,b])=>a.family.localeCompare(b.family)||(a.pitch??0)-(b.pitch??0)||(a.finish??'').localeCompare(b.finish??'','ru'));
export const selectablePulls=[...kitchenPulls,...modusPulls];
export const kitchenRails=kitchenPulls.filter(([,p])=>p.family==='rail');
export const appliedKitchenPull=p=>p?.mount==='surface'||p?.family==='monblan';
export const penalLowerArticle=fields=>fields.penalLowerHandle?.article??fields.handle;

export function kitchenHandleLabel(article,photo,install){
 const p=catalogue[article],family=kitchenHandleFamily(p);
 if(p?.modus)return modusLabel(article,install);
 if(family==='gola')return 'Gola L · 118124 · по ширине корпуса';
 const series=family==='inset'?'Врезная AKS '+(p.family==='insetL'?'L':'C'):
  family==='monblan'?'MONBLAN':family==='rail'?'Рейлинг AKS':'Скоба '+(p.model??'AK700');
 const size=p.pitch?' · '+p.pitch+' мм между отверстиями · длина '+p.length+' мм':'';
 const finish=p.finish??photo?.finish;
 return series+' · '+article+size+(finish?' · '+finish:'');
}

export function positionKitchenPull(pull,position){
 if(position?.install)pull={...pull,install:{...position.install}};
 if(position?.edge!=='free'&&position?.edge&&kitchenHandleFamily(catalogue[pull.article])==='inset')
  return {...pull,edge:position.edge};
 if(!position||!appliedKitchenPull(catalogue[pull.article]))return pull;
 const {edge,from,offset,inset}=position;
 return {...pull,...(position.floorHeight!=null?{floorHeight:position.floorHeight}:{}),edge:edge==='free'?pull.edge:edge,from,offset,inset:catalogue[pull.article].family==='monblan'?0:inset};
}

// A saved leaf exception always uses the same calculation as the row preset.
export function localPull(preset,automatic){
 if(!preset||preset.article==='none')return null;
 const p=catalogue[preset.article];
 if(!p||kitchenHandleFamily(p)==='gola')throw Error('Выберите ручку для этой створки.');
 const edge=preset.edge==='free'?automatic:preset.edge;
 return positionKitchenPull({article:preset.article,edge},{...preset,edge});
}

// The original default for drawers is the centre of their upper edge.
export function drawerPullSetting(article,position){
 const p=catalogue[article];
 if(!p||article==='118124')return null;
 const edge={article,edge:'top'};
 const pull=appliedKitchenPull(p)?{...edge,from:'center',offset:0,inset:p.mount==='surface'?50:0}:edge;
 return positionKitchenPull(pull,position);
}
