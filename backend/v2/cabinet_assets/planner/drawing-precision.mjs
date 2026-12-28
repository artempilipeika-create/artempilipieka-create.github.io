// UI preference only. Manufacturing dimensions still follow the panel schema.
export const drawingSteps=[.1,.5,1,5,10];
const storageKey='mf.wardrobe.move-step.v1';
let memoryStep;
export function readStep(fallback=1){
 if(memoryStep)return memoryStep;
 try{
  const value=Number(localStorage.getItem(storageKey));
  if(drawingSteps.includes(value))return value;
 }catch{}
 return fallback;
}
export function storeStep(step){
 if(!drawingSteps.includes(step))return;
 memoryStep=step;
 try{localStorage.setItem(storageKey,String(step));}catch{}
}
export function quantize(value,step,minimum=1){
 const n=Math.max(minimum,drawingSteps.includes(step)?step:minimum);
 return Math.round(Math.round(value/n)*n*10)/10;
}
export function enteredDistance(text,direction,decimal=false){
 if(!/^[+-]?\d+(?:[.,]\d+)?$/.test(text))return null;
 const n=Number(text.replace(',','.'));
 if(!Number.isSafeInteger(decimal?n*10:n))return null;
 return /^[+-]/.test(text)?n:n*(direction<0?-1:1);
}
export function stepPicker(fallback,onchange){
 const step=document.createElement('select');
 step.setAttribute('aria-label','Шаг перемещения мышью, мм');
 for(const mm of drawingSteps)step.append(new Option(mm.toLocaleString('ru-RU')+' мм',String(mm)));
 step.value=String(readStep(fallback));
 step.onchange=()=>{const n=Number(step.value);storeStep(n);onchange?.(n);};
 return step;
}
