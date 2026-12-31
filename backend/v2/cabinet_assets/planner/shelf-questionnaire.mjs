import {rearClearance} from './panel-machining.mjs';
import {choice,defaultShelf,designShelfGap,designShelfSetback,fittings,shelfRows,shelfDescription,shelfSideGap} from './shelf-choices.mjs';
import {nicheSlot} from './wardrobe-niches.mjs';
import {sectionWidths,supportsNicheDivider} from './wardrobe-layout.mjs';
import {fittingImage,jointPhotos} from './hardware-photos.mjs';
import {jointRows,jointOptions} from './carcass-joints.mjs';
import {endMethod,fixedMethod} from './case-fasteners.mjs';
import {articleChoices} from './article-picker.mjs';
const element=(tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;return node;};
export function shelfQuestionnaire(ui,parent,section){
 const f=ui.fields,count=f.sectionShelves[section],rows=shelfRows(f),row=rows[section];
 const scope=ui.shelfScopes[section]??'all';
 const protectedCover=i=>[i,i+1].some(level=>f.drawerBanks?.[nicheSlot(section,level)]?.layout);
 const indexes=row.map((_,i)=>i).filter(i=>!protectedCover(i)&&(scope==='all'||(scope==='top2'?i>=count-2:i===Number(scope))));
 const supportsDivider=indexes.some(i=>supportsNicheDivider(f,section,i));
 const values=indexes.map(i=>row[i]),sample=choice(values[0]||defaultShelf,f.thickness);
 const selected=indexes.map(i=>ui.previewBuilt?.parts?.find(p=>p.key==='shelf-'+section+'-'+i)?.item);
 const depths=new Set(selected.map(p=>p?.depth));
 const insets=new Set(selected.filter(Boolean).map(p=>f.depth/2-p.z-p.depth/2));
 if(insets.size===1&&depths.size===1){
   parent.append(element('p','Глубина '+selected[0].depth+' мм · отступ спереди '+[...insets][0]+' мм'));
 }else if(insets.size>1||depths.size>1){
   parent.append(element('p','Глубина полок различается. Выберите отдельную полку для просмотра её размеров и присадки.'));
 }
 const mixed=values.some(value=>value!==values[0]);
 const draft=supportsDivider?'board':ui.shelfDrafts[section]??(sample.kind==='board'?'board':String(sample.thickness));
 ui.select(parent,'Какие полки изменить',[['all','Все полки секции'],...(count>2?[['top2','Две верхние']]:[]),
   ...row.map((_,i)=>[i,'Полка '+(i+1)+(i===0?' · нижняя':i===count-1?' · верхняя':'')])],scope,v=>{
    ui.shelfScopes[section]=v;delete ui.shelfDrafts[section];ui.render();
 });
 if(row.some((_,i)=>protectedCover(i))){
   const note=element('p','Крепёж у шуфляд можно задать для шкафа или выбрать отдельно на чертеже.');parent.append(note);
   if(!indexes.length){
     const edit=element('button','Крепление полки над шуфлядами');edit.type='button';
     edit.onclick=()=>{ui.form.querySelector('[aria-label="Крепёж полок у шуфляд и заднего ребра"]')?.focus();};parent.append(edit);return;
   }
 }
 if(supportsDivider)parent.append(element('p','Полку, которая держит перегородку, крепим к стойкам.'));
 ui.select(parent,'Материал и толщина полки',[['board','ЛДСП · '+f.thickness+' мм'],...[4,6,8].map(n=>[n,'Стекло · '+n+' мм',supportsDivider])],draft,v=>{
   if(supportsDivider)return;
   ui.shelfDrafts[section]=v;
   const first=v==='board'?'95388':'48846';
   set(v+'/'+first);
 });
 function set(value){
   const next=shelfRows(f);
   for(const index of indexes)next[section][index]=value;
   f.shelfChoices=next;ui.changed(true);
 }
 const kind=draft==='board'?'board':'glass',thickness=kind==='board'?f.thickness:Number(draft);
 if(kind==='board' && [16,18,25].includes(thickness)){
   const methods=element('div');methods.className='shelf-options';methods.setAttribute('aria-label','Крепление полки '+thickness+' мм');
   for(const [code,label] of [['holder','Полкодержатели'],['confirmat','Конфирматы 7×50'],['cam_dowel','Эксцентрики + шканты'],['confirmat_dowel','Конфирмат + шкант']]){
     const b=element('button');b.type='button';b.setAttribute('aria-label',label);
     b.setAttribute('aria-pressed',String(!mixed&&(sample.scheme??'holder')===code));
     b.disabled=supportsDivider&&code==='holder';
     b.append(jointPhotos(code),element('strong',label),element('small',code==='holder'?'Съёмная полка':code==='confirmat_dowel'?'Между осями 32 мм':'Фиксированная полка'));
     b.onclick=()=>set('board/'+(code==='holder'?(sample.kind==='board'&&!sample.scheme?sample.hardware.article:'95388'):code));methods.append(b);
   }
   parent.append(methods);
   if(sample.scheme && !mixed && depths.size===1){
     const depth=selected[0]?.depth??(f.depth-designShelfSetback(f)-rearClearance(f));
     const methods=['left','right'].map((side,i)=>endMethod(f,fixedMethod(f,sample.scheme,'shelf-'+section+'-'+indexes[0]),section===(i?f.sections-1:0)?side:null));
     let sides;
     try{sides=methods.map(method=>jointRows(method,depth,true,false,true,f.assembly).sort((a,b)=>b.z-a.z));}
     catch(e){parent.append(element('p',e.message));return;}
     const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
     svg.setAttribute('viewBox','0 0 400 72');svg.setAttribute('role','img');svg.setAttribute('aria-label','Расположение крепежа на обоих торцах полки, вид снизу');
     const shape=(tag,attrs)=>{const n=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);svg.append(n);};
     shape('rect',{x:8,y:8,width:384,height:56,fill:'#efe2cd',stroke:'#7a6958'});
     for(const [i,y] of [8,64].entries())for(const {kind,z} of sides[i]){
       const x=8+384*(depth/2-z)/depth;
       shape('line',{x1:x,x2:x,y1:y-5,y2:y+5,stroke:kind==='dowel'?'#a26f3d':'#315e4d','stroke-width':4});
       if(kind==='cam')shape('circle',{cx:x,cy:y===8?16:56,r:4,fill:'#315e4d'});
     }
     parent.append(svg);
     for(const [i,points] of sides.entries()){
       if(i&&methods[0]===methods[1])break;
       const side=methods[0]===methods[1]?'Оба торца':i?'Справа':'Слева';
       parent.append(element('p',side+' · '+jointOptions[methods[i]]+' · оси от переднего края, мм '+points.map(p=>Math.round((depth/2-p.z)*100)/100).join(' · ')));
     }
   }
 }
 const grid=element('div');grid.className='shelf-options';grid.setAttribute('role','group');grid.setAttribute('aria-label','Полкодержатели');
 const relevant=fittings.filter(h=>h.kind===kind&&(h.sizes.includes(thickness)||h.article==='95388'));
 const families=new Map();
 for(const h of relevant){if(!families.has(h.name))families.set(h.name,[]);families.get(h.name).push(h);}
 for(const [family,variants] of families){
   const selected=variants.find(h=>h.article===sample.hardware.article);
   const h=selected??variants[0],active=!mixed&&Boolean(selected);
   const card=element('div'),b=element('button');b.type='button';b.setAttribute('aria-pressed',String(active));
   articleChoices(card,variants.map(p=>[p.article,[family,p.finish,p.detail].filter(Boolean).join(' · '),()=>set(draft+'/'+p.article),{brand:family.startsWith('Italiana')?'Italiana Ferramenta':'AKS',kind:'Полкодержатели'}]));
   b.setAttribute('aria-label',family+' · '+h.finish+' · '+h.article);
   const grace=family.startsWith('Italiana'),img=grace?element('img'):fittingImage(h.article,family+' · '+h.finish+' · '+h.article);
   if(grace){
    const pin=h.detail.startsWith('со штоком');
    img.src='data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 78"><path fill="#dec7a6" d="M0 0h40v78H0z"/><rect x="48" y="28" width="72" height="16" fill="#acd2d1"/><path fill="#627078" d="M40 23h21v5H48v16h13v6H40z"/>${pin?'<rect x="24" y="32" width="19" height="10" fill="#627078"/>':'<path d="M18 37l27-4v8z" fill="#627078"/>'}<text x="46" y="68" font-size="11" font-family="Arial">${pin?'Ø5 × 8,2':'Ø3 × 1'}</text></svg>`);
    img.alt=h.detail;
   }
   b.append(img,element('strong',family),element('small',h.finish+' · '+h.article));b.onclick=()=>set(draft+'/'+h.article);card.append(b);
   if(active&&variants.length>1)ui.select(card,'Исполнение '+family,variants.map(v=>[v.article,[v.finish,v.detail,v.article].filter(Boolean).join(' · ')]),h.article,v=>set(draft+'/'+v));
   if(active&&family==='Casper')card.append(element('small','Плита '+thickness+' мм · левый и правый фрагменты'));
   grid.append(card);
 }
 if(!supportsDivider&&(!sample.scheme||mixed))parent.append(grid);
 if(mixed)parent.append(element('p','У выбранных полок разные держатели. Нажмите карточку, чтобы назначить один для всех выбранных полок.'));
 const others=fittings.filter(h=>h.kind===kind&&!h.sizes.length);
 if(!supportsDivider&&others.length&&(!sample.scheme||mixed)){const panel=element('details');panel.append(element('summary','Ещё в каталоге · требуется сверка установки'));
  const otherGrid=element('div');otherGrid.className='shelf-options';
  for(const h of others){const card=element('div');card.append(fittingImage(h.article,h.name),element('small',h.name+' · '+h.finish+' · '+h.article));otherGrid.append(card);}
  panel.append(otherGrid);parent.append(panel);}
 const list=element('ul');list.className='shelf-schedule';
 const grouped=new Map();
 for(const value of row)grouped.set(value,(grouped.get(value)||0)+1);
 const opening=sectionWidths(f)[section],shelfGap=designShelfGap(f);
 for(const [value,n] of grouped){
   const c=choice(value,f.thickness),gap=shelfSideGap({shelfGap},c);
   const fit=' · готовая ширина '+(opening-2*gap)+' мм · '+(gap?'по '+gap+' мм с каждой стороны':'без боковых зазоров');
   list.append(element('li',(c.kind==='board'?'ЛДСП':'Стекло')+' '+c.thickness+' мм × '+n+' · '+shelfDescription(c,n)+fit));
 }
 parent.append(list);
}
