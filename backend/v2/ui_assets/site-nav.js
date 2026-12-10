'use strict';

function showAccess(user) {
  globalThis.MF_I18N?.applyAccount(user);
  for (const picker of document.querySelectorAll('.mf-language-picker')) picker.hidden=Boolean(user);
  for (const link of document.querySelectorAll('[data-account-link]')) {
    link.textContent = user ? 'Личный кабинет' : 'Войти';
    link.href = user ? '/account' : '/login';
  }
  for (const card of document.querySelectorAll('[data-tool-access]')) {
    const allowed = user?.capabilities?.[card.dataset.toolAccess] === true;
    const unavailable = Boolean(user) && !allowed;
    const link = card.querySelector('a');
    link.href = allowed ? card.dataset.toolUrl : '/login?from=tools';
    link.textContent = allowed ? 'Открыть' : 'Войти';
    link.hidden = unavailable;
    card.querySelector('.mf-tool-status').hidden = !unavailable;
  }
}

function refreshAccess() {
  fetch('/api/v2/auth/me', {credentials:'same-origin', cache:'no-store'})
    .then(response => response.ok ? response.json() : null)
    .then(showAccess)
    .catch(() => showAccess(null));
}

refreshAccess();
window.addEventListener('pageshow', event => { if (event.persisted) refreshAccess(); });
document.querySelectorAll('.mf-menu').forEach(menu=>{menu.addEventListener('keydown',e=>{if(e.key==='Escape'){menu.open=false;menu.querySelector('summary').focus();}});});

const quickForm=document.querySelector('.mf-home-quick');
if(quickForm){
  const product=quickForm.elements.quick,message=quickForm.querySelector('.mf-quick-error');
  const dimensions=[...quickForm.querySelectorAll('[data-quick-size]')];
  function syncQuickForm(){
    for(const group of dimensions)group.disabled=group.hidden=group.dataset.quickSize!==product.value;
    message.hidden=true;
  }
  product.addEventListener('change',syncQuickForm);
  window.addEventListener('pageshow',syncQuickForm);
  quickForm.addEventListener('input',()=>{message.hidden=true;});
  quickForm.addEventListener('submit',event=>{
    if(product.value!=='wardrobe')return;
    const known=Object.entries(Object.fromEntries(new FormData(quickForm))).filter(([key,value])=>key!=='quick'&&value);
    if(known.length>=2)return;
    event.preventDefault();message.textContent='Укажите два известных габарита шкафа.';message.hidden=false;
    dimensions.find(group=>!group.hidden).querySelector('input:placeholder-shown,input').focus();
  });
  syncQuickForm();
}
