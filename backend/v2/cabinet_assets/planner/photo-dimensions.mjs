import {syncDresser} from './dresser-layout.mjs';
import {rearProjection} from './panel-machining.mjs';
import {footHeight} from './plinth-options.mjs';
import {surroundLayout} from './wardrobe-surround.mjs';

export const measureAxes=['width','height','depth'];
const mm=value=>Math.round(value*1000)/1000;

export function furnitureMeasures(spec,box=surroundLayout(spec)){
 const body={width:spec.width,height:spec.height,depth:spec.depth};
 const finished={width:box.width,height:box.height-box.minY,depth:box.depth};
 const addition=Object.fromEntries(measureAxes.map(key=>[key,mm(finished[key]-body[key])]));
 const rear=rearProjection(spec),feet=footHeight(spec);
 return {body,finished,addition,parts:[
  ...(feet?[['Опоры',feet]]:[]),
  ...(rear?[['Задняя стенка',rear]]:[]),
  ...(addition.depth>rear?[['Фасады и передние выступы',mm(addition.depth-rear)]]:[])
 ]};
}

export function photoMeasures(fields){
 const spec=fields.dresser?syncDresser(structuredClone(fields)):fields.desk&&fields.desk!=='straight'?
  {...fields,drawerBanks:[{kind:'external'}]}:fields;
 return furnitureMeasures(spec);
}

export function resizePhotoBody(fields,dimensions,basis){
 if(basis==='carcass')return {...dimensions};
 const {addition}=photoMeasures(fields);
 return Object.fromEntries(measureAxes.filter(key=>dimensions[key]!=null).map(key=>[key,mm(dimensions[key]-addition[key])]));
}

export const sizeLine=sizes=>measureAxes.map(key=>sizes[key].toLocaleString('ru-RU',{useGrouping:false})).join(' × ')+' мм';

export function sizeLines(measures){
 const {body,finished,addition,parts}=measures;
 return ['Готовое изделие · '+sizeLine(finished),'Корпус · '+sizeLine(body),
  ...(measureAxes.some(key=>addition[key])?['Прибавки к корпусу · '+measureAxes.filter(key=>addition[key]).map(key=>
   ({width:'Ш',height:'В',depth:'Г'}[key])+' +'+addition[key].toLocaleString('ru-RU')+' мм').join(' · ')]:[]),
  ...(parts.length?[parts.map(([name,value])=>name+' +'+value.toLocaleString('ru-RU')+' мм').join(' · ')]:[])];
}
