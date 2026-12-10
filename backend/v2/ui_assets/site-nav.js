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
