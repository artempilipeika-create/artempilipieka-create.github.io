// Workshop trials use the existing carcass, fittings, material and drilling engines.
// The variant is persisted explicitly. Never infer it from the size of an old project.
export const kitchenSamples=Object.freeze({
 'drawer-doors':{model:'base-swing',title:'Шуфляда над двумя дверями',detail:'LEGRABOX M 450 · полка на конфирматах',
   review:'Проверить крепёж полки, ход ящика и присадку петель на образце.'},
 'microwave':{model:'wall-swing',title:'Верхний шкаф под СВЧ',detail:'Bosch BFL524MS0 · ниша 564 × 364 мм',
   review:'Проверить подвесы и нагрузку, выход кабеля, вентиляцию и открывание СВЧ по монтажной карте.'},
 'pantry':{model:'tall-storage',title:'Пенал с внутренними шуфлядами',detail:'3 LEGRABOX M 450 · BLUM 71B7550',
   review:'Проверить ход внутренних ящиков за открытой дверью, проставку и присадку петель.'}
});
// A trial has one runner length and one system for the whole bank.
// Keep external and internal templates separate, including the front hardware.
export function sampleSystems(key){
 // The two AQ H88 inner fragments are for a hidden box above another
 // drawer only. They are not independent drawers behind a hinged door.
 if(key==='pantry')return ['legrabox-inner-m','slimbox-inner'];
 if(key==='drawer-doors')return ['legrabox-m','aq-88','slimbox'];
 return [];
}
export function startSample(fields,key){
 const card=kitchenSamples[key],pantry=key==='pantry',micro=key==='microwave';
 if(!card||card.model!==fields.id)throw Error('Для образца выбран другой тип корпуса.');
 return {...fields,kitchenSample:key,sampleSystem:sampleSystems(key)[0],width:600,depth:micro?317:510,height:pantry?2000:720,bodyThickness:18,
  swing:key==='drawer-doors'?'pair':'left',hinge:pantry?'71B7550':'112595',hingeSettings:null,
  handle:'79080',orientation:'vertical',pullMap:null,autoShelves:false,shelves:pantry?3:1,
  handlePosition:pantry?{edge:'free',from:'center',offset:0,inset:50}:null,
  shelfChoices:pantry?['board/confirmat','board/95388','board/95388']:['board/confirmat'],
  shelfLayout:null,backMount:null,backThickness:null,
  kitchenOverrides:[...new Set([...(fields.kitchenOverrides??[]),'depth','height','handle','hinge','shelf','back','construction','gaps','drawers'])]};
}
export function checkSampleFields(f){
 const key=f.kitchenSample,card=kitchenSamples[key],pantry=key==='pantry',micro=key==='microwave';
 if(!card||card.model!==f.id||f.bodyThickness!=null&&f.bodyThickness!==18||f.kitchenHood||f.kitchenKB||
   f.kitchenModusFit||f.backMount||f.backThickness||f.kitchenVent||f.sinkDrawer||f.basketKey)
  throw Error('Для образца нужен корпус 18 мм с накладной ХДФ и без дополнительного оборудования.');
 if(f.autoShelves||f.shelves!==(pantry?3:1)||f.shelfChoices?.[0]!=='board/confirmat')
  throw Error('Для образца сохраните опорную полку на конфирматах и заданное число полок.');
 if((f.swing==='pair')!==(key==='drawer-doors'))throw Error(key==='drawer-doors'?'Под шуфлядой нужны две двери.':'Выберите одну дверь слева или справа.');
 if(f.handle!=='79080'||f.pullMap&&Object.keys(f.pullMap).length)throw Error('Первый образец рассчитан на ручки 79080.');
 if(micro&&(f.width!==600||f.depth<300||f.height<650))
  throw Error('Для образца Bosch BFL524MS0 задайте ширину 600, глубину от 300 и высоту от 650 мм.');
 if(!micro&&(f.depth<500||f.width<450||pantry&&f.width>600||f.height<(pantry?1600:600)))
  throw Error('Проверьте размер образца. Глубина от 500, ширина от 450, высота от '+(pantry?1600:600)+' мм.');
}
export function applySample(s,key,system=sampleSystems(key)[0]){
 const pantry=key==='pantry',micro=key==='microwave';
 s.kitchenSample=key;
 for(const h of Object.values(s.front.hinges)){
  if(pantry?h.article!=='71B7550':!['112595','71B3550'].includes(h.article))
   throw Error(pantry?'Внутренние ящики рассчитаны на BLUM 71B7550.':'Проверьте петли образца. Выберите 112595 или 71B3550.');
 }
 // Datum is always the clear opening below the fixed shelf, independent of feet and wall height.
 const gap=micro?364:pantry?600:s.height-180-27;
 s.shelfLevels=[[{mode:'gap',mm:gap},...(pantry?[null,null]:[])]];
 delete s.gapLocks;delete s.topGaps;
 if(micro){s.shelfSetback=0;return;}
 if(!sampleSystems(key).includes(system))throw Error('Для этой ниши выберите комплект из списка образца.');
 const box=()=>({height:null,system,guideLength:450});
 if(pantry)s.drawerBanks=[{kind:'internal',layout:'equal',height:600,bottomOffset:0,gap:20,faces:[box(),box(),box()]}];
 else s.drawerBanks=[null,null,null,{kind:'external',layout:'equal',height:180,bottomOffset:s.height-180,gap:3,faces:[{...box(),
   handle:{article:'79080',edge:'top',from:'center',offset:0,inset:50}}]}];
}
export function sampleLeaves(s){
 const edge=1.5;
 if(s.kitchenSample==='microwave'){
  const side=s.front.swing,bottom=18+364+9+edge;
  return [{key:'door-'+side,side,left:edge,width:s.width-3,bottom,height:s.height-bottom-edge}];
 }
 if(s.kitchenSample==='drawer-doors')return ['left','right'].map((side,i)=>({
  key:'door-'+side,side,left:i*s.width/2+edge,width:s.width/2-3,bottom:edge,height:s.height-180-3
 }));
 return null;
}
export function sampleMessage(key){
 const card=kitchenSamples[key];
 return card?'Образец · '+card.title+'. '+card.review:'';
}
