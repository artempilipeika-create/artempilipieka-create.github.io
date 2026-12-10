(function(root){
 'use strict';
 // Kitchen covers are studio renders of the individual production models.
 const rows=[
  ["bazis.dadbe9a423b7","tall-gola","ПН-600 Gola","Полки, духовка или духовка + СВЧ","22 исполнения","База 820 / 900"],
  ['bazis.934509b39a14','open-wall-934509b39a14','Верхний открытый','Открытые полки · без подсветки, AQ или LIRA','7 исполнений','ЛДСП 18 мм'],
  ['bazis.8a45c0613aad','waste-standard','Мусорные контейнеры','Сортировка отходов · GEO X','350 / 400 / 450 мм','Ручка / Gola L'],
  ['bazis.0ac4e1b6b2d3','cargo','Карго','Выдвижное хранение · FOCUS, NORWING, ICON','6 исполнений','Обычное / Gola'],
  ['bazis.300138dc82b5','dishwasher','Посудомойка','Встраиваемая техника · модуль с фасадом','450–600 мм','Обычное / Gola','Пример техники'],
  ['bazis.85c150c30ea5','pullout-dryer','Выдвижная сушка','NORWING и FLAT LINE · с нижним ящиком','12 исполнений','Обычное / Gola'],
  ['bazis.0211e4f77fc4','base-single','Нижний · 1 дверь','Полки или мойка · левое и правое открывание','Полки / мойка','Ручки / Gola'],
  ['bazis.3079d0656398','base-double','Нижний · 2 двери','Вместительное хранение или тумба под мойку','Полки / мойка','Ручки / Gola'],
  ['bazis.39f282e08f0c','base-drawers','Шкаф с ящиками','Шариковые, AQ LineBox или Slimbox','2 / 3 ящика','Обычное / Gola'],
  ['bazis.9e77f4333545','base-oven','НШД-600','Ниша 595 мм и небольшая нижняя шуфляда','Ширина 600 мм','На опорах'],
  ['bazis.a310afbf587f','base-corner','Угловой шкаф','Бленда под 90° · полка или мойка','1 / 2 двери','Левый / правый'],
  ['bazis.858266606bc5','wall-single','Верхний · 1 дверь','Полки или сушка · левое и правое открывание','Полки / сушка','3 вида открывания'],
  ['bazis.6c187245284a','wall-double','Верхний · 2 двери','Полки или сушка за двумя фасадами','Полки / сушка','3 вида открывания'],
  ['bazis.1d3c4c663a42','open-tall-none','Открытый пенал','Без подсветки, AQ или LIRA','7 исполнений','ЛДСП 18 мм'],
  ['bazis.1109a1bd41e0','tall-vitrine','Пенал-витрина','Стеклянные полки и чёрная рамка Z1','Стекло','AQ / LIRA'],
  ['bazis.107f19943761','tall-storage','Пенал с полками','Закрытое хранение на всю высоту','База 820 / 900','1 / 2 двери'],
  ['bazis.d9c0c30544f4','tall-appliance','Пенал под технику','Духовка или духовка + СВЧ','База 820 / 900','Дверь / ящик']
 ];
 for(const f of Object.values(root.MF_WALL_SPECIAL?.families||{})){
  if(f.key==='hood'){
   const v=root.MF_WALL_SPECIAL.choice(f.default_id);
   if(v)rows.push([v.id,v.id.replace('bazis.','wall-special-'),f.label,v.description,v.native_frame.size.join(' × ')+' мм','По модели БАЗИС']);
  }else rows.push([f.default_id,f.default_id.replace('bazis.','wall-special-'),f.label,f.key==='corner'?'Левый / правый угол · ручки / без ручек':'Стекло 4 мм · две полки · подсветка',f.key==='corner'?root.MF_WALL_SPECIAL.variants.filter(v=>v.family==='corner').length+' исполнений':f.key==='vitrine1'?'12 исполнений':'6 исполнений','По модели БАЗИС']);
 }
 for(const f of Object.values(root.MF_MODERN_CABINETS?.families||{}))rows.push([f.default_id,'modern-'+f.key,f.label,f.key==='fridge'?'Одна дверь или разделение 820 / 900':f.key==='gaslift'?'Три исполнения · высота 450 мм':'Задняя стенка в пазу · MOUNT / INOX','По модели БАЗИС']);
 root.MF_CATALOGUE_ARTWORK=Object.freeze(Object.fromEntries(rows.map(([id,file,title,description,...badges])=>[id,Object.freeze({file,title,description,badges,source:'native'})])));
})(globalThis);
