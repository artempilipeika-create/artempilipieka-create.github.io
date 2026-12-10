'use strict';
(() => {
  const path = location.pathname.replace(/\/$/, '');
  const section = /^(\/constructor(?:[.\-]|$)|\/3d-view(?:\.|$))/.test(path) ? 'constructor'
    : ['/staff', '/admin.html'].includes(path) ? 'staff'
    : ['/account', '/account.html', '/editor', '/order.html', '/commercial-cut'].includes(path) ? 'account'
    : 'site';
  const interval = 60000, idle = 120000;
  let lastInput = Date.now(), lastSent = 0, pending = false;

  function report(route, body) {
    return fetch('/api/v2/activity/' + route, {
      method:'POST', credentials:'same-origin', headers:{'Content-Type':'application/json'},
      body:JSON.stringify(body),
    }).catch(() => null);
  }

  function pulse() {
    const now = Date.now();
    if (document.visibilityState !== 'visible' || document.prerendering || pending
        || now - lastInput >= idle || now - lastSent < interval) return;
    lastSent = now;
    pending = true;
    report('presence', {section}).finally(() => { pending = false; });
  }

  for (const event of ['pointerdown', 'keydown', 'wheel', 'touchstart']) {
    document.addEventListener(event, e => {
      if (e.isTrusted) lastInput = Date.now();
    }, {capture:true, passive:true});
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') lastInput = Date.now();
  });
  window.setInterval(pulse, 10000);
  window.MF_ACTIVITY = {
    bazis(projectId) {
      if (projectId) return report('bazis/' + encodeURIComponent(projectId), {});
    },
  };
})();
