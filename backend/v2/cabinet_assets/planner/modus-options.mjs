import catalog from './modus-options.json' with {type:'json'};
import frames from './modus-frames.json' with {type:'json'};

export const {colors,glass}=catalog;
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
 const glass=Array.from({length:panelCount(handle)},(_,i)=>previous.glass?.[i]??previous.glass?.at(-1)??'clear');
 return {finish,glass,mount};
}

export function selection(code,handle,options){
 if(!Object.hasOwn(frames,code))throw Error('Выберите профиль Modus.');
 const selected=options??adaptOptions(code,handle);
 const {finish,mount,glass:panes}=selected;
 if(!finishes(code,handle).includes(finish))throw Error('Отделка недоступна для выбранного профиля и разделителей.');
 if(!Array.isArray(panes)||panes.length!==panelCount(handle)||panes.some(id=>!Object.hasOwn(glass,id)))
  throw Error('Укажите заполнение 4 мм для каждой вставки.');
 const base=kinds(code)[mount==='inner'?'inset':mount];
 if(!Object.hasOwn(mountNames,mount)||!base)throw Error(code+' · с этой посадкой нет совместимой петли Blum.');
 const black=finish==='A25'||finish==='A26';
 const article=base+(black&&catalog.onyx.includes(base)?'-ONS':'');
 return {...selected,article,black};
}

export function validSetup(s){
 const {article,mount}=selection(s.modusFrame,s.modusHandle,s.modusOptions);
 return article===s.article&&s.plate==='175H3100'&&!!s.central===(mount==='inner')&&!s.push&&!s.special;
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
