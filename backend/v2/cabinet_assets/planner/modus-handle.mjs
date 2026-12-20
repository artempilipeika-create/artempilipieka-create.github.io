import {resolveAxes} from './modus-options.mjs';
// Same lower-left datum as the native Modus MZ assembly. B is the full
// extrusion width at the back. E is the visible lip over the glass.
export const dividerSeats={'MZ 01':[19,19],'MZ 02':[19,8],'MZ 04':[50,15],'MZ 13':[45,8]};
export const handleFor=it=>resolveAxes(it.blank_front_frame,it.height,it.assistant_carcass?.spec?.front?.hinges?.[it.item_id?.split(':').at(-1)]?.modusHandle);
const mm=n=>Math.round(n*1000)/1000;

export function handlePlan(code,W,H,right,glass,depth,option){
 const panes=[glass],rails=[];
 if(!option)return {panes,rails,center:H/2};
 const {style,divs,row,center}=resolveAxes(code,H,option);
 for(const y of [...(Array.isArray(divs)?divs:[]),center??0]){
  if(!Number.isFinite(y)||Math.abs(mm(y)-y)>1e-8)throw Error('Высоту задайте с точностью до 0,001 мм.');
 }
 if(style==='MZ 13-01'){
  if(code!==style||divs||row!=null)throw Error('Для встроенной ручки MZ 13-01 нужно цельное стекло.');
  const y=center??H/2,lo=Math.max(170,H-1425),hi=Math.min(H-170,1425);
  if(!Number.isFinite(y)||y<lo||y>hi)throw Error('Центр хвата MZ 13-01 должен быть на высоте '+lo+'–'+hi+' мм от низа.');
  return {panes,rails,center:y};
 }
 if(!['MZR 01','MZR 02','MZS'].includes(style)||!Object.hasOwn(dividerSeats,code)||center!=null)
  throw Error('Для ручки на разделителе выберите MZ 01, 02, 04 или 13.');
 if(!Array.isArray(divs)||!divs.length||divs.length>12||(style==='MZS'?row!=null:!Number.isInteger(row)||row<1||row>divs.length))
  throw Error('Выберите разделитель для ручки, считая снизу.');
 const [B,E]=dividerSeats[code],end=E+(B>19?80:0),start=right?end:W-end-80;
 const back=mm(depth-19.5);
 const rail=(sku,x,y,z,length)=>{
  if(length<0)throw Error('Не хватает места для ручки и накладки. Увеличьте ширину створки.');
  if(length>0)rails.push({sku,x:mm(x),y:mm(y-9.65),z:mm(z),length:mm(length),u:1,v:0,
   width:19.3,depth:sku==='MZS 01'?18.4:4,area:sku==='MZS 01'?78.81767:24.04514});
 };
 panes.length=0;
 let bottom=glass.y;
 for(const [i,y] of divs.entries()){
  if(!Number.isFinite(y)||y<=B+43||y>=H-B-43)throw Error('Разделитель '+(i+1)+' попадает на уголок. Отступите от краёв больше '+(B+43)+' мм.');
  if(i&&y-divs[i-1]<=39)throw Error('Задайте высоты снизу вверх с расстоянием между осями больше 39 мм.');
  rail('MZS 01',B,y,back,W-2*B);
  if(i+1===row){
   rail('MZS 02',E,y,back+15.5,start-E);
   rail('MZS 02',start+80,y,back+15.5,W-E-start-80);
  }else rail('MZS 02',E,y,back+15.5,W-2*E);
  panes.push({...glass,y:bottom,height:mm(y-5-bottom)});
  bottom=mm(y+5);
 }
 panes.push({...glass,y:bottom,height:mm(H-glass.y-bottom)});
 if(style==='MZS')return {rails,panes};
 return {rails,panes,pull:{sku:style,x:mm(start),y:divs[row-1],z:depth,length:80,projection:style==='MZR 01'?28:15}};
}
