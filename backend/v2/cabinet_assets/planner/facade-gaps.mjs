// Finished overlay faces. Fixed machining datums (Gola, appliances, frames, inset fronts) take precedence.
export const standardGaps=Object.freeze({side:1.5,top:1.5,bottom:1.5,between:3});
export function checkedGaps(value){
 const g={...standardGaps,...value};
 if(!['side','top','bottom'].every(k=>Number.isInteger(2*g[k])&&g[k]>=1&&g[k]<=10)||
    !Number.isInteger(g.between)||g.between<2||g.between>12)
  throw Error('Для внешних зазоров укажите 1–10 мм с шагом 0,5 мм, между фасадами 2–12 мм целым числом.');
 return g;
}
export function customGaps(value){
 if(!value)return;
 const g=checkedGaps(value);
 if(Object.keys(standardGaps).some(k=>g[k]!==standardGaps[k]))return g;
}
export function gapControls(parent,title,value,change){
 const g=checkedGaps(value),details=document.createElement('details'),head=document.createElement('summary');
 head.textContent=title;details.append(head);parent.append(details);details.className='production-gaps';
 const grid=document.createElement('div'),fields={},note=document.createElement('small');
 grid.className='production-gap-grid';details.append(grid);
 const drawing=document.createElement('canvas');drawing.width=320;drawing.height=140;
 drawing.setAttribute('role','img');drawing.style.maxWidth='100%';
 for(const [k,name] of Object.entries({side:'Слева и справа',top:'Сверху',bottom:'Снизу',between:'Между фасадами'})){
  const l=document.createElement('label'),input=document.createElement('input');
  Object.assign(input,{type:'number',min:k==='between'?2:1,max:k==='between'?12:10,step:k==='between'?1:.5,required:true,value:g[k]});
  l.textContent=name+', мм';input.setAttribute('aria-label',title+' · '+l.textContent);
  fields[k]=input;l.append(input);grid.append(l);
 }
 const read=()=>checkedGaps(Object.fromEntries(Object.entries(fields).map(([k,i])=>[k,i.valueAsNumber])));
 function draw(){
  const p=read(),ctx=drawing.getContext('2d');
  ctx.clearRect(0,0,320,140);ctx.fillStyle='#153f33';ctx.fillRect(44,23,232,93);
  ctx.fillStyle='#ecdfc7';
  const w=116-p.side*2-p.between;
  for(const x of [44+2*p.side,160+p.between])ctx.fillRect(x,23+2*p.top,w,93-2*(p.top+p.bottom));
  ctx.fillStyle='#153f33';ctx.font='bold 14px sans-serif';ctx.textAlign='center';
  for(const [key,x,y] of [['top',160,16],['bottom',160,133],['side',20,73],['side',300,73],['between',160,73]]){
   if(key==='between'){ctx.fillStyle='white';ctx.fillRect(140,56,40,25);ctx.fillStyle='#153f33';}
   ctx.fillText(String(p[key]).replace('.',','),x,y);
  }
  drawing.setAttribute('aria-label','Зазоры в мм. Сбоку '+p.side+', сверху '+p.top+', снизу '+p.bottom+', между фасадами '+p.between);
 }
 note.textContent='Для накладных фасадов. Монтажные размеры профилей, техники и вкладных дверей сохраняются.';
 details.append(drawing,note);draw();
 grid.addEventListener('change',()=>{if(Object.values(fields).every(i=>i.validity.valid)){draw();change?.(read());}});
 return read;
}
const near=(a,b)=>Math.abs(a-b)<.001;
export const revealKeys=['left','right','top','bottom'];
// The individual value is an inset from the cabinet outline or from
// the joint centre. The two adjacent insets form the finished reveal.
export function leafRevealDraft(fields,keys,change){
 if(!fields.front||!keys.length)throw Error('Сначала выберите распашные двери.');
 const draft=structuredClone(fields),map=draft.front.reveals??={};
 for(const key of keys){
  if(!key.startsWith('door-'))throw Error('Выберите только распашные двери.');
  const entry={...map[key]};
  for(const [side,value] of Object.entries(change)){
   if(![...revealKeys,'floorGap'].includes(side))throw Error('Проверьте сторону фасада.');
   if(value==null)delete entry[side];
   else{
    const valid=side==='floorGap'?Number.isInteger(value)&&value>=0&&value<=300:
     Number.isInteger(value*2)&&value>=1&&value<=10;
    if(!valid)throw Error('Укажите зазор от 1 до 10 мм с шагом 0,5 мм. Отступ от пола задаётся целыми миллиметрами.');
    entry[side]=value;
   }
  }
  if(Object.keys(entry).length)map[key]=entry;else delete map[key];
 }
 if(!Object.keys(map).length)delete draft.front.reveals;
 return draft;
}
export function fitGaps(s,rows){
 const custom=customGaps(s.facadeGaps);
 if(!custom&&!s.front?.reveals||!rows.length||s.coupeMS161||s.dresser)return rows;
 const g=custom??standardGaps;
 const overlap=(low,high,start,end)=>Math.max(low,start)<Math.min(high,end)-.01;
 return rows.map(p=>{
  const fit=s.front?.hinges?.[p.key],adjust=s.front?.reveals?.[p.key];
  if(adjust&&(p.frame||fit?.special||fit?.modusFrame||p.faceOffset<=0||s.kitchenModel||s.front.topProfile||
      s.front.division?.gola||s.front.edgeProfiles?.[p.key]?.length||s.desk))
   throw Error('Уберите индивидуальные отступы перед установкой рамки, вкладной двери или профильной системы.');
  if(p.frame||fit?.special||fit?.modusFrame||p.faceOffset<=0)return p;
  const left=p.left,right=left+p.width,low=p.bottom,high=low+p.height;
  const seam=(a,b)=>near(a,b+3)?(g.between-3)/2:near(a,b+4)?Math.max(0,(g.between-4)/2):0;
  let l=near(left,1.5)?g.side-1.5:0,r=near(right,s.width-1.5)?g.side-1.5:0;
  let b=near(low,1.5)?g.bottom-1.5:0,t=near(high,s.height-1.5)?g.top-1.5:0;
  for(const q of rows){
   if(q===p||q.frame)continue;
   if(overlap(low,high,q.bottom,q.bottom+q.height)){
    l=seam(left,q.left+q.width)||l;r=seam(q.left,right)||r;
   }
   if(overlap(left,right,q.left,q.left+q.width)){
    b=seam(low,q.bottom+q.height)||b;t=seam(q.bottom,high)||t;
   }
  }
  if(adjust){
   for(const k of revealKeys)if(adjust[k]!=null&&(!Number.isInteger(adjust[k]*2)||adjust[k]<1||adjust[k]>10))
    throw Error('Проверьте зазор выбранной створки. Допустимо от 1 до 10 мм с шагом 0,5 мм.');
   if(adjust.left!=null)l=adjust.left-1.5;
   if(adjust.right!=null)r=adjust.right-1.5;
   if(adjust.top!=null)t=adjust.top-1.5;
   if(adjust.bottom!=null)b=adjust.bottom-1.5;
  }
  if(p.width-l-r<40||p.height-b-t<40)throw Error('Проверьте зазоры фасадов. Недостаточно места для створки.');
  const width=p.width-l-r,height=p.height-b-t;
  return {...p,left:left+l,width,bottom:low+b,height,...(p.cut?{cut:{...p.cut,length:height,width}}:{})};
 });
}
export function drawerGaps(s){
 const g=customGaps(s.facadeGaps);
 return g&&s.kitchenModel==='base-drawer-unit'&&!s.front?.topProfile&&!s.workshop?.alignment?.lowerFaces&&!s.drawerBanks?.[0]?.layout?g:null;
}
