import catalog from './modus-options.json' with {type:'json'};
import blum from './modus-frames.json' with {type:'json'};
import factory from './modus-factory.json' with {type:'json'};
const frames={...blum,...factory};
export const factoryInfo=code=>Object.hasOwn(factory,code)?factory[code]:null;
export const factoryCodes=Object.keys(factory);
export const allowedGlass=(code,id)=>code==='MF 70'?id==='tempered':id!=='tempered';

export const {colors,glass}=catalog;
// Display pitch for the vertical flutes, independent of the cutting dimensions.
export const REED_PITCH_MM=12.5;
export const isReeded=id=>id==='reeded'||id?.startsWith('reeded-');
// Miniatures, frame details and the wardrobe drawing use the same pane type.
export function drawPane(box,x,y,w,h,id){
 box(x,y,w,h,glass[id][1]);
 if(!isReeded(id))return;
 const pitch=Math.max(10,w/12);
 for(let i=pitch/2;i<w;i+=pitch)box(x+i,y,Math.min(w-i,pitch*.2),h,'#ffffff8c');
}
export const choicesFor=it=>it.assistant_carcass?.spec?.front?.hinges?.[it.item_id?.split(':').at(-1)]?.modusOptions;
export const finishes=(code,handle)=>(catalog.profiles[code]??[]).filter(f=>!handle?.divs||catalog.accessories.includes(f));
export const mountNames={overlay:'Накладная · боковина',half:'Полунакладная · перегородка',
 inset:'Вкладная · боковина',inner:'Вкладная · перегородка'};
const kinds=code=>catalog.hinges[frames[code].article];
export const panelCount=handle=>(handle?.divs?.length??0)+1;

// UI transitions only. Never repair an incompatible stored hinge or silently
// substitute material while issuing a manufacturing document.
export function adaptOptions(code,handle,previous={},mount=previous.mount??'overlay'){
 const allowed=finishes(code,handle);
 const finish=allowed.includes(previous.finish)?previous.finish:allowed[0];
 const glass=Array.from({length:panelCount(handle)},(_,i)=>{
  const prior=previous.glass?.[i]??previous.glass?.at(-1)??'clear';
  return allowedGlass(code,prior)?prior:code==='MF 70'?'tempered':'clear';
 });
 if(factoryInfo(code))mount='overlay';
 return {finish,glass,mount};
}

export function selection(code,handle,options){
 if(!Object.hasOwn(frames,code))throw Error('Выберите профиль Modus.');
 const selected=options??adaptOptions(code,handle);
 const {finish,mount,glass:panes}=selected;
 if(!finishes(code,handle).includes(finish))throw Error('Отделка недоступна для выбранного профиля и разделителей.');
 if(!Array.isArray(panes)||panes.length!==panelCount(handle)||panes.some(id=>!Object.hasOwn(glass,id)))
  throw Error('Укажите заполнение 4 мм для каждой вставки.');
 const def=factoryInfo(code);
 if(panes.some(id=>!allowedGlass(code,id)))throw Error('Для MF 70 требуется закалённое стекло 4 мм.');
 if(def){
  if(mount!=='overlay'||handle)throw Error('Для '+code+' требуется накладной фасад без разделителей.');
  return {...selected,article:def.article,black:finish==='A25'||finish==='A26'};
 }
 const base=kinds(code)[mount==='inner'?'inset':mount];
 if(!Object.hasOwn(mountNames,mount)||!base)throw Error(code+' · с этой посадкой нет совместимой петли Blum.');
 const black=finish==='A25'||finish==='A26';
 const article=base+(black&&catalog.onyx.includes(base)?'-ONS':'');
 return {...selected,article,black};
}

export function validSetup(s){
 const {article,mount}=selection(s.modusFrame,s.modusHandle,s.modusOptions);
 return article===s.article&&(factoryInfo(s.modusFrame)?s.plate==null:s.plate==='175H3100')&&!!s.central===(mount==='inner')&&!s.push&&!s.special;
}

export function optionsFor(it){
 return selection(it.blank_front_frame,it.assistant_carcass?.spec?.front?.hinges?.[it.item_id?.split(':').at(-1)]?.modusHandle,choicesFor(it));
}

// Distribute equal glass blanks, including the 5 mm seat on each side of MZS.
export function resolveAxes(code,H,option){
 if(!option?.even)return option;
 if(!option.divs?.length)throw Error('Для равных вставок нужен разделитель.');
 const dy=frames[code].dy,n=option.divs.length;
 const step=(H-dy+10)/(n+1);
 return {...option,divs:option.divs.map((_,i)=>Math.round((dy/2-5+(i+1)*step)*1000)/1000)};
}
