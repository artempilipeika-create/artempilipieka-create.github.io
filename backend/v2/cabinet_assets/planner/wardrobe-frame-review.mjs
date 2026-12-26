import {framePlan} from './modus-frame.mjs';

export const needsReview=(s,key)=>{
 const h=s?.front?.hinges?.[key];
 return !s?.kitchenModel&&!s?.desk&&!s?.dresser&&h?.modusFrame==='MF 60'&&
  (h.modusOptions?.glass?.includes('fluted')||s.feet?.floorGapMm!=null&&!key.startsWith('door-upper-'));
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
 if(kg!=null&&(!Number.isFinite(kg)||kg<load.glassKg))throw Error('Полная масса створки не может быть меньше массы стекла.');
 const long=glass==='fluted'&&(panel.height>2000||panel.width>1650);
 return {plan,kg,long,recorded:!!recorded,glass,finish,article:h.article,
  note:[glass==='fluted'?'Рифлёное стекло (Moru / Flutes), 4 мм. Рёбра вертикально.':'',
   long?'Не входит в лист Moru 1650 × 2000 мм. Подтвердите длинный лист Flutes, рисунок и закалку.':'',
   kg==null?'Взвесьте собранную створку.':'Измеренная масса '+kg+' кг.',
   'Требуется проверка технолога. Уточнить паз, уплотнение и карту петли Ø35 на MF 62. Количество петель и присадка не выпущены.'].filter(Boolean).join(' ')};
}
