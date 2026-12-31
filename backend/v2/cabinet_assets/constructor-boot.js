'use strict';
// A template keeps both the parser and the preload scanner from fetching the 3D
// catalogue before the account check. Ordered scripts depend on earlier globals.
(async () => {
  const status=document.getElementById('constructor-start');
  const template=document.getElementById('constructor-assets');
  try {
    const response=await fetch('/api/v2/auth/me',{credentials:'same-origin',cache:'no-store'});
    if(response.status===401 || response.status===403){
      let login='/login';
      if(new URLSearchParams(location.search).has('quick')){
        const {readQuickIntake,quickIntakeQuery}=await import('/account/planner/quick-intake.mjs');
        const intake=readQuickIntake(location.search);
        if(intake)login+='?'+quickIntakeQuery(intake);
      }
      const product=new URLSearchParams(location.search).get('product');
      if(login==='/login'&&['kitchen','wardrobe','coupe','dressing'].includes(product))login+='?product='+product;
      location.replace(login);
      return;
    }
    if(!response.ok)throw Error('Account unavailable');
    const account=await response.json();
    if(account.capabilities?.constructor_edit===false){
      location.replace('/account#constructor-access');
      return;
    }
    const resources=[];
    for(const source of template.content.children){
      if(source.localName==='link'){
        resources.push(source.cloneNode());
      }else if(source.localName==='script'){
        const script=document.createElement('script');
        script.async=false;
        if(source.type)script.type=source.type;
        script.src=source.getAttribute('src');
        if(source.hasAttribute('data-account')||new URL(script.src).pathname==='/account/3d.js')script.initialAccount=account;
        resources.push(script);
      }
    }
    const styles=resources.filter(el=>el.rel==='stylesheet').map(link=>
      new Promise(resolve=>{link.onload=link.onerror=resolve;}));
    template.replaceWith(...resources);
    await Promise.all(styles);
    status.remove();
  } catch {
    const retry=document.createElement('button');
    retry.type='button';
    retry.textContent='Повторить';
    retry.onclick=()=>location.reload();
    status.replaceChildren('Не удалось открыть конструктор. ',retry);
  }
})();
