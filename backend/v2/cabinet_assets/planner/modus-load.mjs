// Match modus_frames.hinge_count. These are working ranges for a complete
// leaf, never an additive rating in kg per hinge.
const blum=[[750,6],[1500,12],[2000,17],[2500,22]];
export const kg=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2})+' кг';
export function frameLoad(def,height,glassKg,profileKg,declared,installed){
 const calculated=glassKg+profileKg;
 const mass=Math.max(calculated,declared??0);
 if(!Number.isFinite(mass)||mass<=0)throw Error('Проверьте массу и размеры створки.');
 const family=def.factory;
 const band=blum.findIndex(([h,m])=>height<=h&&mass<=m);
 const required=family?(family==='MF 70'?Math.max(2,Math.ceil(height/750)):2):band<0?null:band+2;
 const count=installed??required;
 const hingeLimit=family?null:blum[(count??5)-2][1];
 const limit=family?def.limitKg:Math.min(def.limitKg??Infinity,hingeLimit);
 const profileOver=def.limitKg!=null&&mass>def.limitKg;
 const remaining=limit==null?null:limit-mass;
 const overloaded=required==null||remaining!=null&&remaining<0;
 const insufficient=required!=null&&required>count;
 const state=overloaded||insufficient?'over':!limit?'unknown':mass>=limit*.9?'near':'within';
 const basis=family==='MF 70'?'Ориентир створки':!limit?'Допуск комплекта не подтверждён':
  def.limitKg===limit?'Предел створки':'Рабочий предел Blum';
 let advice;
 if(state==='over'){
  advice=!family&&required&&!profileOver?'Нужно петель Blum — '+required+'. Пересчитайте оси и проверьте отступы от разделителей.':
   'Разделите фасад на две створки или уменьшите его размер. Сверьте массу до присадки.';
 }else if(!family){
  advice=state==='near'?(count<5?'Малый запас. Проверьте вес с фурнитурой и возможность добавить петлю.':'Малый запас. Рассмотрите две створки вместо одной.'):
   'Число петель подобрано по высоте и весу. Проверьте массу с фурнитурой.';
 }else{
  advice=({
   'MF 10':'Усильте крышу и дно плитой 18 мм. Проверьте толщину опоры от 25 мм и склейку до фрезеровки.',
   'MF 20':'Сверьте выборку на MF 20 и опоры в крыше и дне. Для серии действует предел 20 кг.',
   'MF 50':'Взвесьте створку и запросите допустимую массу у Modus. Сохраните два заводских окна MF 52.',
   'MF 70':'Число PIN расчётное. Уточните нагрузку комплекта у Modus. Требуется безопасное стекло.'
  })[family];
  if(state==='near')advice='Малый запас. Уменьшите створку или разделите фасад. '+advice;
 }
 return {glassKg,profileKg,calculated,mass,limit,remaining,basis,state,advice,count,required:profileOver?null:required};
}
export function loadSummary(load){
 const {basis,limit,remaining,state}=load;
 if(limit==null)return basis;
 const gap=remaining<0?'превышение ':state==='near'?'малый запас ':'запас ';
 return basis+' '+kg(limit)+' · '+gap+(Math.abs(remaining)>0&&Math.abs(remaining)<.01?'< 0,01 кг':kg(Math.abs(remaining)));
}
