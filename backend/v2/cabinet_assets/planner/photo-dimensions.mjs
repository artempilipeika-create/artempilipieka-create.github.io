import {syncDresser} from './dresser-layout.mjs';
import {rearProjection} from './panel-machining.mjs';
import {footHeight} from './plinth-options.mjs';
import {surroundLayout} from './wardrobe-surround.mjs';
import {buildCarcass} from './carcass-model.mjs';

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

export const assembledMeasures=spec=>furnitureMeasures(spec,buildCarcass(spec).envelope);

export function fitFinishedSize(fields,dimensions,toSpec){
 if(!measureAxes.every(axis=>Number.isInteger(dimensions[axis])&&dimensions[axis]>0))
  throw Error('Введите три положительных габарита готового изделия в целых мм.');
 const next=structuredClone(fields);
 let measured=assembledMeasures(toSpec(next));
 for(let attempt=0;attempt<3;attempt++){
  const delta=Object.fromEntries(measureAxes.map(axis=>[axis,mm(dimensions[axis]-measured.finished[axis])]));
  if(measureAxes.every(axis=>Math.abs(delta[axis])<=.001))return {fields:next,...measured};
  next.width+=Math.round(delta.width);
  if(next.overallWidth!=null)next.overallWidth+=Math.round(delta.width);
  next.depth+=Math.round(delta.depth);
  if(next.overallHeight==null)next.height+=Math.round(delta.height);
  else next.overallHeight+=Math.round(delta.height);
  measured=assembledMeasures(toSpec(next));
 }
 throw Error('Проверьте выступы и привязки деталей. В текущем исполнении корпус нельзя точно вписать в заданный габарит.');
}

export const sizeLine=sizes=>measureAxes.map(key=>sizes[key].toLocaleString('ru-RU',{useGrouping:false})).join(' × ')+' мм';

export function sizeLines(measures){
 const {body,finished,addition,parts}=measures;
 return ['Готовое изделие · '+sizeLine(finished),'Корпус · '+sizeLine(body),
  ...(measureAxes.some(key=>addition[key])?['Прибавки к корпусу · '+measureAxes.filter(key=>addition[key]).map(key=>
   ({width:'Ш',height:'В',depth:'Г'}[key])+' +'+addition[key].toLocaleString('ru-RU')+' мм').join(' · ')]:[]),
  ...(parts.length?[parts.map(([name,value])=>name+' +'+value.toLocaleString('ru-RU')+' мм').join(' · ')]:[])];
}
