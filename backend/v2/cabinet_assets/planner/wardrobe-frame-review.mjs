import {framePlan} from './modus-frame.mjs';

import {isFluted,glass as glassCatalog} from './modus-options.mjs';

// No mandatory 2 mm reveal is specified on the MF 60 drawing. A project
// may carry a separate installation card for the overlay system.
export const mf60Overlay=(s,h)=>!s.kitchenModel&&!s.desk&&!s.dresser&&!s.coupeMS161&&
 h?.modusFrame==='MF 60'&&(h.modusOptions?.mount??'overlay')==='overlay';
export function profileGap(s,key){
 const h=s.front?.hinges?.[key];
 return mf60Overlay(s,h)&&s.front.mf60GapMm===2?2:null;
}
// Used only inside the isolated server-side QA renderer. This flag is
// object-local and cannot be switched on by a saved project field.
const reviewSpecs=new WeakSet();
export const reviewMf60Geometry=spec=>reviewSpecs.add(spec);
export const needsReview=(s,key)=>{
 const h=s?.front?.hinges?.[key];
 return !s?.kitchenModel&&!s?.desk&&!s?.dresser&&h?.modusFrame==='MF 60'&&
  (reviewSpecs.has(s)||h.modusOptions?.glass?.some(isFluted)||profileGap(s,key)!=null||s.feet?.floorGapMm!=null&&!key.startsWith('door-upper-'));
};
export function frameReview(s,key,width,height,right=false){
 if(!needsReview(s,key))return null;
 const h=s.front.hinges[key],glass=h.modusOptions?.glass?.[0]??'clear';
 const finish=h.modusOptions?.finish??'A25';
 const recorded=s.front.leafWeights?.[key];
 const kg=recorded&&recorded.width===width&&recorded.height===height&&recorded.glass===glass&&
  recorded.finish===finish&&recorded.article===h.article?recorded.kg:null;
 const plan=framePlan('MF 60',width,height,right,Math.max(s.front.massKg??0,kg??0));
 const {glass:panel,load}=plan;
 const build={width,height,article:h.article,finish,glass},offer=s.front.mf60Offer;
 const rates=offer&&Object.entries(build).every(([k,v])=>v===offer[k])?offer.rates:null;
 if(kg!=null&&(!Number.isFinite(kg)||kg<load.glassKg))throw Error('Полная масса створки не может быть меньше массы стекла.');
 const long=isFluted(glass)&&(panel.height>2000||panel.width>1650);
 return {plan,kg,long,build,rates,recorded:!!recorded,glass,finish,article:h.article,
  gap:profileGap(s,key),light:s.front.mf60Light??90,
  note:[isFluted(glass)?glassCatalog[glass][0]+', 4 мм. Рёбра вертикально.':'',
   profileGap(s,key)?'По карте проекта зазоры 2 мм с каждой стороны.':'',
   long?'Не входит в лист Moru 1650 × 2000 мм. Подтвердите длинный лист Flutes, рисунок и закалку.':'',
   kg==null?'Взвесьте собранную створку.':'Измеренная масса '+kg+' кг.',
   'Требуется проверка технолога. Паз 5,3 мм. Проверить посадку стекла с уплотнением и карту петли Ø35 на MF 62. Количество петель и присадка не выпущены.'].filter(Boolean).join(' ')};
}
