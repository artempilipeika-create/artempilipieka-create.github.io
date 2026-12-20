// Modus, technical data for sliding wardrobes, tables 1 and 2, pp. 8, 9, 14 and 16.
// The same catalogue is bundled in the BAZIS station. All dimensions in mm.
// https://modusline.by/documents.html
export const profileGroups=[
  ['Узкие',['161','162','163','164','165','165N']],
  ['Классические',['110','120','130','140','145','150','155','160']],
  ['Для ЛДСП 18 мм',['128']]
];
const standard=['A25','A00'],narrowTones=['A25','A00','A21','A11','A18','A19','A59','A06','A29','A16'];
const stile=(overlap,glass,board,shorten,slot,wheel,width,depth,tones=standard)=>
  ({overlap,glass,board,shorten,slot,wheel,width,depth,tones});
export const msProfiles={
  '110':stile(30,50,48,63,16.5,16.5,32,33),
  // Workshop uses the 50 mm deduction in the worked MS 120 example on page 8.
  '120':stile(26,38,35,50,25.56,25.56,26,34,['A25','A00','A06','A11','A16','A19','A21','A29','A59']),
  '130':stile(42,38,35,50,22.45,22.45,41.6,31.6,['A25','A00','A06','A16','A19','A21','A29','A59','A51']),
  '140':stile(25,36,34,48,17,17,25,34),
  '145':stile(20,24,22,38,23.22,23.22,19.6,31.4),
  '150':stile(40,63,61,76,17,17,39,34),
  '155':stile(40,65,62,76,17,17,40,34),
  '160':stile(20,26,23,38,17,17,20,34,['A00']),
  '128':stile(26,null,15,32,20.9,16.04,25.8,33.6,['A00']),
  '161':stile(13,5,3,25,12.835,25.2,17.8,34,[...narrowTones,'A51']),
  '162':stile(13,5,3,25,12.835,25.2,17.8,34,[...narrowTones,'A51']),
  '163':stile(11,6,4,21,12.86,25.2,16,34,narrowTones),
  '164':stile(11,6,4,21,12.8,25.2,16,34,[...narrowTones,'A51']),
  '165':stile(20,24,22,40,12.9,25.2,25.2,34,['A25','A00','A21']),
  '165N':stile(20,26,24,40,12.9,25.2,21,34,['A25','A00','A21'])
};
const bars=(lower,divider,topH,lowH,splitH,slotZ,dividerZ,dia)=>({lower,divider,topH,lowH,splitH,slotZ,dividerZ,dia});
export const msRails={
  '210':bars('220','410',22,57,21.4,7.5,7.3,6),
  '238':bars('248','428',24,57,21.8,11.4,11.4,6),
  '215':bars('225','415',16,51.5,16,6.125,5.5,5),
  '213':bars('223','413',16,46,17,12.5,12.15,5),
  '215N':bars('225N','415N',16,46,10,6.4,6.25,6)
};
export function msSeries(recipe){
  // Saved projects from the original MS 161 editor have neither field.
  const sku=recipe?.profile===undefined?'161':recipe.profile;
  if(typeof sku!=='string'||!Object.hasOwn(msProfiles,sku))throw Error('Выберите вертикальный профиль Modus.');
  const wide=sku==='128',narrow=sku.startsWith('16')&&sku!=='160';
  const rails=wide?['238']:!narrow?['210']:['161','162'].includes(sku)?['215','215N']:['215','213','215N'];
  const upper=recipe?.crossbar===undefined?rails[0]:recipe.crossbar;
  if(!rails.includes(upper))throw Error('Поперечина не подходит для MS '+sku+'.');
  const profile=msProfiles[sku],bar=msRails[upper],inset=20.35-profile.depth/2;
  const mode=narrow||sku==='145'?'узкий':['110','140','150','155','160'].includes(sku)?'симметричный':'асимметричный';
  return {...profile,...bar,sku,narrow,wide,rails,upper,mode,inset,trackZ:Math.min(29.2,inset+profile.wheel)};
}
