// Modus, catalogue 2026 p.150. https://modusline.by/site/files/1/modus_2026_tehnicheskoe-opisanie-nakladnyh-ruchek-serii-rts.pdf
// A formed return uses a 100 mm board and an 82 mm board. No double-counting at the outside corner.
export const rts={
 'RTS 01':{w:40,h:178,d:7.5,colors:['A00','A21','A26'],label:'Прямоугольная · 178 × 40',fix:'Лента или клей'},
 'RTS 02':{w:100,h:100,d:11.5,colors:['A21','A26'],label:'Круглая · Ø100',fix:'Лента в комплекте'},
 'RTS 03':{w:40,h:204,d:12,colors:['A26'],label:'Скоба · 204 × 40',fix:'Винты',special:true},
 'RTS 04':{w:16,h:200,d:12,colors:['A26'],label:'Планка · 200 × 16',fix:'Лента и винты',special:true}
};
export const rtsColors={A00:'Серебро',A21:'Латунь',A26:'Чёрный матовый'};
const trimName={left:'Слева',right:'Справа',top:'Сверху',bottom:'Снизу'};
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
export function clearOpening(width,height,returns={}){
 const panels=[],offsets={};
 for(const k of Object.keys(returns))check(Object.hasOwn(trimName,k),'Проверьте стороны проёма.');
 for(const side of Object.keys(trimName)){
  const type=returns[side]??'none';
  check(['none','strip','angle'].includes(type),'Выберите форму отбойника.');
  offsets[side]=type==='angle'?100:type==='strip'?18:0;
 }
 const {left,right,top,bottom}=offsets,B=width-left-right,T=height-top-bottom;
 check(B>=500&&T>=500,'После установки отбойников оставьте проём не менее 500 × 500 мм.');
 // Coordinates from the lower left rear of the overall opening. Horizontal trims span the full width.
 for(const [side,amount] of Object.entries(offsets)){
  if(!amount)continue;
  const vertical=side==='left'||side==='right',far=side==='right'||side==='top';
  const dim=vertical?width:height, span=vertical?T:width;
  function put(start,thick,z,depth,face){
   let off=far?dim-start-thick:start;
   const name=trimName[side]+(face?' · лицевая':' · основа');
   const partWidth=face?thick:depth;
   // Long runs are joined at a butt joint, within the usable 2780 mm sheet length.
   const step=Math.ceil(span/Math.ceil(span/2780));
   for(let a=0;a<span;a+=step){
    const len=Math.min(span-a,step);
    panels.push({name,side,face,length:len,partWidth,x:vertical?off:a,y:vertical?bottom+a:off,z,
     w:vertical?thick:len,h:vertical?len:thick,d:depth});
   }
  }
  put(0,18,0,100,false);
  if(amount===100)put(18,82,82,18,true);
 }
 return {B,T,left,right,top,bottom,panels,depth:panels.length?100:80};
}
export function attachPulls(plan,r,series,opening){
 if(!r.pulls)return [];
 check(Array.isArray(r.pulls)&&r.pulls.length===plan.leaves.length,'Проверьте ручки всех створок.');
 const result=[];
 r.pulls.forEach((pull,i)=>{
  if(pull===null)return;
  const label='Створка '+(i+1)+' · ',part=rts[pull.sku];
  check(Object.hasOwn(rts,pull.sku)&&!part.special,label+'RTS 03 и 04 подходят только для TS / TSL.');
  check(part.colors.includes(pull.color)&&['left','right'].includes(pull.side),label+'проверьте сторону и цвет ручки.');
  const leaf=plan.leaves[i],mid=pull.height-opening.bottom-15;
  check(Number.isInteger(pull.height)&&Number.isInteger(pull.offset)&&pull.offset>0,label+'задайте центр ручки в целых мм.');
  const x=pull.side==='left'?pull.offset:plan.W-pull.offset;
  const edge=Math.max(series.width,series.shorten/2,...leaf.pieces.map(b=>b.x));
  check(Math.min(x,plan.W-x)>=edge+part.w/2+2,label+'ручка выходит на стойку. Минимальный отступ центра '+Math.ceil(edge+part.w/2+2)+' мм.');
  const piece=leaf.pieces.find(b=>mid-part.h/2>=b.y&&mid+part.h/2<=b.y+b.h);
  check(piece&&mid-part.h/2>=series.lowH+2&&mid+part.h/2<=plan.H-series.topH-2&&
    leaf.dividers.every(y=>Math.abs(mid-y)>=(part.h+series.splitH)/2+2),label+'сместите ручку с поперечины или стыка вставок.');
  const front=series.slot+piece.t/2;
  check(leaf.lane===1||39.1-front-part.d>=2,label+'ручка заденет переднюю створку. Измените дорожку или ручку.');
  result.push({...pull,i,x:leaf.x+x-part.w/2,y:15+mid-part.h/2,z:leaf.lane*39.1+series.inset+front,...part});
 });
 return result;
}
