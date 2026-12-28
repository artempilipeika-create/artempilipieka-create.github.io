const element=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const action=(text,onclick)=>Object.assign(element('button',text),{type:'button',onclick});

// No mutation on input. Every edit is rebuilt against a clone before applying.
export function editDimension(ui,rect,{value,width=false,locked=false,tools=true,preview,resolve,initial=value,title}){
 const host=ui.dialog,source=ui.fields;
 ui.dismissMeasure?.();
 const panel=element('div');panel.className='mf-measure';panel.setAttribute('role','group');
 const label=title??((width?'Ширина':'Высота')+' в свету, мм');
 panel.setAttribute('aria-label','Правка на чертеже · '+label);
 const input=element('input');input.type='number';input.inputMode='decimal';input.step='any';
 input.setAttribute('aria-label','Новый размер, мм');input.value=String(initial);input.readOnly=locked&&!resolve;
 const feedback=element('div');feedback.setAttribute('aria-live','polite');
 const row=element('div'),choices=element('div');
 const events=new AbortController(),signal=events.signal;
 function close(){
  events.abort();panel.remove();
  if(ui.dismissMeasure===close)delete ui.dismissMeasure;
 }
 ui.dismissMeasure=close;
 function check(type='resize',apply=false){
  if(ui.fields!==source){close();return;}
  try{
   if(type==='resize'&&locked&&(!resolve||input.valueAsNumber===initial)){feedback.textContent='Размер зафиксирован';return;}
   if(type==='resize'&&!Number.isFinite(input.valueAsNumber))throw Error('Введите размер в миллиметрах.');
   const candidate=structuredClone(source);
   const {message,commit}=preview(candidate,type,input.valueAsNumber);
   feedback.textContent=message;delete feedback.dataset.invalid;
   if(apply){close();commit();}
  }catch(e){
   if(type==='resize'&&apply&&Number.isFinite(input.valueAsNumber)&&resolve?.(input.valueAsNumber)){close();return;}
   feedback.dataset.invalid='';feedback.textContent=e.message;
  }
 }
 const apply=action('✓',()=>check('resize',true)),cancel=action('×',close);
 apply.setAttribute('aria-label','Применить размер');cancel.setAttribute('aria-label','Отменить изменение');
 apply.disabled=input.readOnly;row.append(input,apply,cancel);
 if(tools&&!width)choices.append(action(locked?'Снять фиксацию':'Закрепить',()=>check('lock',true)),action('Поровну',()=>check('even',true)));
 panel.append(element('strong',label),row,feedback,choices);
 input.oninput=()=>check();
 panel.onkeydown=e=>{
  e.stopPropagation();
  if(e.key==='Escape'){e.preventDefault();close();}
  if(e.key==='Enter'&&e.target===input){e.preventDefault();check('resize',true);}
 };
 panel.onclick=e=>e.stopPropagation();
 host.append(panel);
 check();
 const w=panel.offsetWidth,h=panel.offsetHeight;
 panel.style.left=Math.max(6,Math.min(innerWidth-w-6,rect.left+rect.width/2-w/2))+'px';
 panel.style.top=Math.max(6,Math.min(innerHeight-h-6,rect.bottom+h+8<innerHeight?rect.bottom+5:rect.top-h-5))+'px';
 document.addEventListener('pointerdown',e=>{if(!panel.contains(e.target))close();},{capture:true,signal});
 document.addEventListener('focusin',e=>{if(!panel.contains(e.target))close();},{signal});
 host.addEventListener('close',close,{signal});
 host.addEventListener('cancel',e=>{e.preventDefault();close();},{signal});
 window.addEventListener('resize',close,{signal});
 input.focus({preventScroll:true});input.select();
}
export const describe=sizes=>'В свету · '+sizes.map(n=>Math.round(n*100)/100).join(' / ')+' мм';
