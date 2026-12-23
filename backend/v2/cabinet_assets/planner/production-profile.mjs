export const products=Object.freeze({
 kitchen:'Кухни',wardrobe:'Распашные шкафы',coupe:'Шкафы-купе',
 dresser:'Комоды',bedside:'Прикроватные тумбы',desk:'Письменные столы'
});
export const categories=['case','joints','hardware'];
export const profileUrl=(product,part='production')=>'/constructor-presets?product='+encodeURIComponent(product)+'&part='+part;
export const accountLink=product=>'/account#production-'+product;
export function prefer(rows,product){
 const mine=rows?.filter(r=>r.product===product&&r.part!=='modus')??[];
 const whole=mine.find(r=>r.part==='production');
 return whole?[whole]:mine;
}
export function notifyPreferences(product,part,rows){
 const old=(globalThis.MF_CASE_DEFAULTS??[]).filter(r=>r.product!==product||r.part!==part);
 globalThis.MF_CASE_DEFAULTS=old.concat(rows.filter(r=>r.preferred).map(({settings})=>({product,part,settings:structuredClone(settings)})));
}
function node(tag,text){const e=document.createElement(tag);if(text)e.textContent=text;return e;}
function button(text,run){const b=node('button',text);b.type='button';b.onclick=run;return b;}
export function profilePicker(parent,bridge,product,apply){
 const block=node('div'),action=button('Мои варианты',open);
 block.className='production-choose';action.dataset.production=product;
 const hint=node('small',product==='kitchen'?'Изменения действуют только в этой кухне.':'Изменения действуют только в этом изделии.');
 const a=node('a','Моё производство ↗');a.href=accountLink(product);a.target='_blank';a.rel='noopener';
 block.append(action,a,hint);parent.append(block);
 async function open(){
  const dialog=node('dialog'),title=node('h2','Мои варианты · '+products[product]),msg=node('p','Загружаем варианты…');
  dialog.className='case-picker production-picker';dialog.setAttribute('aria-label',title.textContent);msg.setAttribute('role','status');
  const list=node('div'),close=button('Закрыть',()=>dialog.close());
  dialog.append(title,msg,list,close);
  document.body.append(dialog);dialog.onclose=()=>dialog.remove();dialog.showModal();
  try{
   const {items}=await bridge.request(profileUrl(product));
   if(!dialog.open||!parent.isConnected)return;
   notifyPreferences(product,'production',items);
   msg.textContent=items.length?'Применится копия настроек. Размеры проекта сохранятся.':'Сохраните первый вариант в личном кабинете. Затем снова откройте список.';
   if(!items.length)list.append(a.cloneNode(true));
   for(const p of items){
    const select=button(p.name+(p.preferred?' · по умолчанию':''),()=>{
     if(!dialog.open||!parent.isConnected)return;
     try{apply('production',structuredClone(p.settings),p.name);dialog.close();}
     catch(e){msg.textContent=e.message;}
    });
    select.style.width='100%';select.style.whiteSpace='normal';select.style.overflowWrap='anywhere';list.append(select);
   }
  }catch{msg.textContent='Не удалось загрузить ваши варианты. Проверьте доступ к конструктору.';}
 }
}
