// Selectable sizes belong to a specific fitting. Open bearing pads have no upper jaw.
const board=[16,18,25], glass=[4,6,8];
const chrome='хром', nickel='никель', black='чёрный матовый';
export const fittings=[
 ['1 61210 10 YA','Italiana Ferramenta GRACE',nickel,'glass',[8],'под саморез · Ø3 × 1'],
 ['1 61210 10 KB','Italiana Ferramenta GRACE',chrome,'glass',[8],'под саморез · Ø3 × 1'],
 ['1 61210 10 YQ','Italiana Ferramenta GRACE','чёрный никель','glass',[8],'под саморез · Ø3 × 1'],
 ['16121030YA','Italiana Ferramenta GRACE',nickel,'glass',[8],'со штоком · Ø5 × 8,2'],
 ['1 61210 30 KB','Italiana Ferramenta GRACE',chrome,'glass',[8],'со штоком · Ø5 × 8,2'],
 ['1 61210 30 YQ','Italiana Ferramenta GRACE','чёрный никель','glass',[8],'со штоком · Ø5 × 8,2'],
 ['1 61200 10 YA','Italiana Ferramenta GRACE',nickel,'glass',[6],'под саморез · Ø3 × 1'],
 ['1 61200 10 KB','Italiana Ferramenta GRACE',chrome,'glass',[6],'под саморез · Ø3 × 1'],
 ['1 61200 10 YQ','Italiana Ferramenta GRACE','чёрный никель','glass',[6],'под саморез · Ø3 × 1'],
 ['1 61200 30 YA','Italiana Ferramenta GRACE',nickel,'glass',[6],'со штоком · Ø5 × 8,2'],
 ['1 61200 30 KB','Italiana Ferramenta GRACE',chrome,'glass',[6],'со штоком · Ø5 × 8,2'],
 ['1 61200 30 YQ','Italiana Ferramenta GRACE','чёрный никель','glass',[6],'со штоком · Ø5 × 8,2'],
 ['95388','SEKURA 2',nickel,'board',board],
 ['70245','SEKURA 6',nickel,'board',board,'50 шт./уп.'],
 ['60714','SEKURA 6',nickel,'board',board,'1000 шт./уп.'],
 ['134286','Casper','скрытый','board',[16,18]],
 ['134762','MYSTI','тёмный никель','board',[16,18,25],'12 × 22 мм · монтаж снизу'],
 ['134763','MYSTI','тёмный никель','board',[16,18,25],'14 × 16 мм'],
 ['13110','GS04',chrome,'board',[],'Декоративный держатель'],
 ['48846','SEKURA 0.8',nickel,'glass',glass,'20 шт./уп.'],
 ['48848','SEKURA 0.8',nickel,'glass',glass,'100 шт./уп.'],
 ['39544','SEKURA 0.8',nickel,'glass',glass,'1000 шт./уп.'],
 ['48862','L-003B',chrome,'glass',glass,'20 шт./уп.'],
 ['39543','L-003B',chrome,'glass',glass,'1000 шт./уп.'],
 ['80936','АК133',chrome,'glass',[6,8],'6–8 мм'],
 ['103819','АК133',black,'glass',[6,8],'6–8 мм'],
 ['103816','АК104',chrome,'glass',[6,8],'6–8 мм'],
 ['103817','АК104',black,'glass',[6,8],'6–8 мм'],
 ['64145','АК104',chrome,'glass',[8],'8–10 мм'],
 ['103818','АК104',black,'glass',[8],'8–10 мм'],
 ['103814','306',chrome,'glass',[6,8],'6–8 мм'],
 ['80054','MV-09',nickel,'glass',[]],
 ['103820','MV-09',chrome,'glass',[]],
 ['38334','WP2710',chrome,'glass',[]],
 ['39653','WZH-006',chrome,'glass',[]],
 ['64149','АК045',chrome,'glass',[]]
].map(([article,name,finish,kind,sizes,detail=''])=>({article,name,finish,kind,sizes,detail}));
export const defaultShelf='board/95388';
// Measured to the finished front edge. The actual bored push host is fitted
// after the doors and supports exist, never by changing the entire section.
export const SHELF_SETBACK=5, BORED_PUSH_SETBACK=1;
export function designShelfSetback(s){
 if(s.kitchenSample==='microwave')return 0;
 if(s.liftFront)return Math.max(52,s.workRules?.shelf?.setback??0);
 if(s.kitchenModel==='wall-loft')return Math.max(50,s.workRules?.shelf?.setback??0); // gas spring
 if(s.kitchenModel==='wall-corner'&&s.workshop?.cornerFinish!=='vmud'||
    s.kitchenModel==='base-corner'&&!(s.kitchenStandard>=4))return Math.max(66,s.workRules?.shelf?.setback??0); // internal corner brace
 return s.workRules?.shelf?.setback??SHELF_SETBACK;
}
// Side clearances refer to the finished, edged shelf. A saved zero is kept
// when reconstructing an existing scene, upgraded only when designing a wardrobe.
export function designShelfGap(s){
 if(s.workRules?.shelf)return s.workRules.shelf.gap;
 const gap=s.shelfGap??0;
 if(s.kitchenModel||s.workshop||s.desk||s.dresser||!['shelves','divided'].includes(s.recipe??'shelves'))return gap;
 return gap===0?1:gap;
}
export const hiddenHolder=h=>h.name==='Casper'||h.name==='MYSTI';
export function shelfSideGap(s,c,legacyGlassGap=false){
 if(c.scheme||hiddenHolder(c.hardware))return 0;
 const minGlass=c.kind!=='glass'?0:s.kitchenStandard>=2?4:legacyGlassGap?0:1;
 return Math.max(s.shelfGap,minGlass,fittingGap(c.hardware.article));
}
export function choice(value,boardThickness){
 const [size,article]=String(value).split('/');
 const scheme=size==='board' && ['confirmat','cam_dowel','confirmat_dowel'].includes(article) ? article : null;
 if(scheme && board.includes(boardThickness) && value==='board/'+scheme){
   const name=scheme==='confirmat'?'Конфирмат 7×50':scheme==='confirmat_dowel'?'Конфирмат + шкант':'Эксцентрик + шкант';
   return {kind:'board',thickness:boardThickness,scheme,hardware:{name,article:scheme}};
 }
 const hardware=fittings.find(f=>f.article===article);
 const kind=size==='board'?'board':'glass';
 const thickness=kind==='board'?boardThickness:Number(size);
 if(!hardware || hardware.kind!==kind || value!==size+'/'+article ||
    (article!=='95388'&&!hardware.sizes.includes(thickness)) ||
    (kind==='glass'&&!['4','6','8'].includes(size)))throw Error('Выберите держатель для материала и толщины полки.');
 return {kind,thickness,hardware};
}
export function shelfRows(fields){
 return fields.sectionShelves.map((count,section)=>Array.from({length:count},(_,i)=>fields.shelfChoices?.[section]?.[i]||(fields.workRules?.shelf?.fixing&&fields.workRules.shelf.fixing!=='module'?'board/'+fields.workRules.shelf.fixing:defaultShelf)));
}
export function fittingGap(article){
 if(/^1612[01]0/.test(article.replaceAll(' ','')))return 4;
 // Minimum whole-mm clearance to the back of the slot, measured in each FR3D.
 if(['80936','103819'].includes(article))return 8;
 if(['103814','103816','103817','64145','103818'].includes(article))return 3;
 return 0;
}

export function fixedShelfScheme(it){
 const value=it?.blank_shelf;
 if(value==='board/confirmat_dowel')return 'confirmat_dowel';
 if(value==='board/confirmat')return 'confirmat';
 if(value==='board/cam_dowel')return 'cam_dowel';
 return null;
}
export function shelfDescription(c,n){
 if(c.scheme==='cam_dowel')return 'Эксцентрики × '+(4*n)+' · шканты × '+(4*n);
 if(c.scheme==='confirmat_dowel')return 'Конфирматы 7×50 × '+(4*n)+' · шканты × '+(4*n)+' · шаг пары 32 мм';
 if(c.scheme==='confirmat')return 'Конфирматы 7×50 × '+(4*n);
 return c.hardware.name+' · арт. '+c.hardware.article+' × '+(4*n)+' шт.'+(c.kind==='board'?' · ПВХ по четырём торцам':'');
}
